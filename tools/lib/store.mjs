// Shared helpers for the tools that change answer lists after they are built
// (tools/process-rejects.mjs and tools/review.mjs).
import fs from 'node:fs';
import { todayKey } from '../../js/daily.js';

export const root = new URL('../..', import.meta.url).pathname;
const readJSON = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const writeJSON = (f, v) => { fs.mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 1) + '\n'); };

export const addDays = (key, n) => new Date(Date.parse(key + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const tomorrow = () => addDays(todayKey(), 1);

export const loadData = (game) => readJSON(`${root}data/${game}/prompts.json`, null);
export const saveData = (game, d) => writeJSON(`${root}data/${game}/prompts.json`, d);
export const loadSchedule = (game) => readJSON(`${root}data/${game}/schedule.json`, { days: {} });
export const loadFlags = (game, kind) => readJSON(`${root}tools/flags/${game}.${kind}.json`, []);
export const saveFlags = (game, kind, v) => writeJSON(`${root}tools/flags/${game}.${kind}.json`, v);
export const loadOverrides = (game) => readJSON(`${root}tools/overrides/${game}.json`, {});
export const saveOverrides = (game, v) => writeJSON(`${root}tools/overrides/${game}.json`, v);

// A prompt may be shown in review only once a day it was played on has ended (Hawaii time).
// `extraDate` is the date a rejected answer was logged, which is also a day the prompt was played.
export function playedBefore(schedule, promptId, extraDate) {
  const today = todayKey();
  if (extraDate && extraDate < today) return true;
  return Object.entries(schedule.days || {}).some(([day, ids]) => day < today && ids.includes(promptId));
}

// Another name for an answer already on a list, learned from players. Kept in
// tools/overrides/<game>.json as { promptId: { normalizedName: { aliases: [...] } } } so builds keep it.
export function learnAlias(overrides, promptId, key, alias) {
  const o = ((overrides[promptId] ||= {})[key] ||= {});
  o.aliases ||= [];
  if (o.aliases.includes(alias)) return false;
  o.aliases.push(alias);
  return true;
}

// Copy learned aliases into the built data, except for prompts in `skipIds` (today's game,
// which never changes while it is being played). Returns how many were added.
export function applyAliases(data, overrides, skipIds, normalize) {
  let n = 0;
  for (const p of data.prompts) {
    const ov = overrides[p.id];
    if (!ov || skipIds.has(p.id)) continue;
    for (const a of p.answers) {
      const want = ov[normalize(a.name)]?.aliases;
      if (!want) continue;
      const have = new Set([a.name, ...(a.aliases || [])].map(normalize));
      for (const al of want) if (!have.has(normalize(al))) { (a.aliases ||= []).push(al); have.add(normalize(al)); n++; }
    }
  }
  return n;
}

// Add a validated answer. It takes effect from tomorrow so today's game does not change.
// Answers that only turn up after players type them are, by definition, ones the list
// did not predict, so they go in at tier 4 unless a tier is given.
export function addAnswer(data, promptId, { name, aliases = [], tier = 4 }) {
  const p = data.prompts.find((x) => x.id === promptId);
  if (!p) return false;
  const a = { name, tier, since: tomorrow(), added: true };
  const al = [...new Set(aliases.filter((x) => x && x !== name))];
  if (al.length) a.aliases = al;
  p.answers.push(a);
  return true;
}
