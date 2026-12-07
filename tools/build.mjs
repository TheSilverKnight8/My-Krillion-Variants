// Turn a seed file (tools/seeds/<game>.json) into the game's answer lists (data/<game>/prompts.json).
//
// Seed answers are listed most-commonly-guessed first: that order is the simulated crowd
// (written by hand or by a model, or a generator's popularity order). Where an answer has a Wikipedia
// article, a year of pageviews is the popularity proxy. The two are blended into a score;
// tiers are cut by percentile. Answers where the two disagree strongly are flagged for review.
//
// Prompt options: proxyWeight, wikiAuto, wikiFormat, strict, cat, rankCuts (see the tier code).
//
// Usage: node tools/build.mjs <game> [--offline]
import fs from 'node:fs';
import { resolveTitles, pageviews } from './lib/wiki.mjs';
import { normalize } from '../js/match.js';
import { todayKey } from '../js/daily.js';

// Share of each list (most common first) that lands in each tier.
const CUTS = [0.10, 0.22, 0.42, 0.64, 0.86, 1.0];

const game = process.argv[2];
const offline = process.argv.includes('--offline');
if (!game) { console.error('usage: node tools/build.mjs <game> [--offline]'); process.exit(1); }
const root = new URL('..', import.meta.url).pathname;
const seed = JSON.parse(fs.readFileSync(`${root}tools/seeds/${game}.json`, 'utf8'));

function asAnswer(a) {
  if (typeof a === 'string') return { name: a, aliases: [] };
  if (Array.isArray(a)) return { name: a[0], aliases: a.slice(1) };
  return { aliases: [], ...a };
}

// Merge duplicates (same normalized name or alias) into the earlier entry.
function merge(list) {
  const out = [], seen = new Map();
  for (const a of list) {
    const forms = [a.name, ...a.aliases].map((s) => normalize(s).replace(/ /g, ""));
    const hit = forms.map((f) => seen.get(f)).find(Boolean);
    if (hit) { for (const al of [a.name, ...a.aliases]) if (!hit.aliases.includes(al) && al !== hit.name) hit.aliases.push(al); continue; }
    out.push(a); forms.forEach((f) => seen.set(f, a));
  }
  return out;
}

const pct = (arr) => { // value -> percentile in [0,1], 1 = highest
  const s = [...arr].sort((a, b) => a - b);
  return (v) => s.length < 2 ? 0.5 : s.lastIndexOf(v) / (s.length - 1);
};

// Decisions made in tools/review.mjs and learned names from tools/process-rejects.mjs:
// { promptId: { normalizedName: { tier?, remove?, aliases? } } }
const ovFile = `${root}tools/overrides/${game}.json`;
const overrides = fs.existsSync(ovFile) ? JSON.parse(fs.readFileSync(ovFile, 'utf8')) : {};
const ovOf = (p, a) => overrides[p.id]?.[normalize(a.name)];

// other names learned from players (tools/process-rejects.mjs) are added as aliases
const withLearned = (p, a) => {
  const extra = (ovOf(p, a)?.aliases || []).filter((x) => x !== a.name && !a.aliases.includes(x));
  return extra.length ? { ...a, aliases: [...a.aliases, ...extra] } : a;
};
const prompts = seed.prompts.map((p) => ({ ...p, answers: merge(p.answers.map(asAnswer)).filter((a) => !ovOf(p, a)?.remove).map((a) => withLearned(p, a)) }));

// popularity proxy
const titleOf = (p, a) => a.wiki === false ? null : a.wiki || (p.wikiAuto ? (p.wikiFormat || '%s').replace('%s', a.name) : null);
let views = new Map(), resolved = new Map();
if (!offline) {
  const titles = [...new Set(prompts.flatMap((p) => p.answers.map((a) => titleOf(p, a)).filter(Boolean)))];
  if (titles.length) {
    console.error(`${game}: resolving ${titles.length} Wikipedia titles`);
    resolved = await resolveTitles(titles);
    views = await pageviews([...new Set([...resolved.values()].filter(Boolean))]);
  }
}

const flags = [];
const out = prompts.map((p) => {
  const n = p.answers.length;
  const rows = p.answers.map((a, i) => {
    const t = titleOf(p, a);
    const canon = t ? resolved.get(t) : null;
    const v = canon ? views.get(canon) : null;
    if (t && !offline && v == null && !ovOf(p, a)) flags.push({ promptId: p.id, answer: a.name, reason: `no Wikipedia pageviews for "${t}"` });
    return { a, crowd: n < 2 ? 0.5 : 1 - i / (n - 1), views: v ?? null };
  });
  const withViews = rows.filter((r) => r.views != null);
  const vp = pct(withViews.map((r) => Math.log10(1 + r.views)));
  const w = p.proxyWeight ?? seed.proxyWeight ?? 0.5;
  for (const r of rows) {
    r.pop = r.views != null && withViews.length >= 3 ? vp(Math.log10(1 + r.views)) : null;
    r.score = r.pop == null ? r.crowd : (1 - w) * r.crowd + w * r.pop;
    if (r.pop != null && w > 0 && w < 1 && Math.abs(r.crowd - r.pop) > 0.6 && !ovOf(p, r.a))
      flags.push({ promptId: p.id, answer: r.a.name, reason: `crowd rank ${r.crowd.toFixed(2)} vs pageviews ${r.pop.toFixed(2)}` });
  }
  const ranked = [...rows].sort((x, y) => y.score - x.score);
  // Short lists cannot have truly one-in-a-million answers: cap the top tier by list size.
  const maxTier = Math.min(5, Math.floor(Math.log2(Math.max(n, 1))) + 1);
  ranked.forEach((r, i) => {
    const q = i / ranked.length; // share of the list ranked above this answer
    let t = Math.round(CUTS.findIndex((c) => q < c) * maxTier / 5);
    // rankCuts (optional, for long-tailed lists): the answer at rank i is at least as rare as
    // the number of cuts it is past, however long the list is
    if (p.rankCuts) t = Math.max(t, p.rankCuts.filter((c) => i >= c).length);
    r.tier = ovOf(p, r.a)?.tier ?? r.a.tier ?? t; // explicit tier in the seed = hand-tuned
  });
  const answers = ranked.map((r) => {
    const o = { name: r.a.name, tier: r.tier };
    if (r.a.aliases.length) o.aliases = r.a.aliases;
    if (r.a.since) o.since = r.a.since;
    return o;
  });
  const o = { id: p.id, text: p.text, answers };
  if (p.cat) o.cat = p.cat;
  if (p.strict) o.strict = true;
  return o;
});

// Never change a game in progress: prompts scheduled for today keep their current answers and tiers.
const schedFile = `${root}data/${game}/schedule.json`;
const todayIds = new Set(fs.existsSync(schedFile) ? JSON.parse(fs.readFileSync(schedFile, 'utf8')).days?.[todayKey()] || [] : []);

// keep answers that were added later by tools/process-rejects.mjs (they live only in data/)
const dataFile = `${root}data/${game}/prompts.json`;
if (fs.existsSync(dataFile)) {
  const old = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  const byId = new Map(old.prompts.map((p) => [p.id, p]));
  for (let i = 0; i < out.length; i++) {
    const p = out[i], prev = byId.get(p.id); if (!prev) continue;
    if (todayIds.has(p.id)) { out[i] = prev; continue; }
    const have = new Set(p.answers.map((a) => normalize(a.name)));
    for (const a of prev.answers) if (a.added && !have.has(normalize(a.name))) p.answers.push(a);
  }
}

fs.mkdirSync(`${root}data/${game}`, { recursive: true });
fs.writeFileSync(dataFile, JSON.stringify({ game, ...(seed.note ? { note: seed.note } : {}), ...(seed.vocab ? { vocab: seed.vocab } : {}), prompts: out }, null, 1) + '\n');
fs.mkdirSync(`${root}tools/flags`, { recursive: true });
fs.writeFileSync(`${root}tools/flags/${game}.build.json`, JSON.stringify(flags, null, 1) + '\n');
// Deliberately quiet: no prompt text is printed, so building does not spoil upcoming games.
console.error(`${game}: ${out.length} prompts, ${out.reduce((s, p) => s + p.answers.length, 0)} answers, ${flags.length} flags held for review`);
