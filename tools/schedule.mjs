// Picks each day's prompts ahead of time and writes them to data/<game>/schedule.json.
// Past days and today are never changed. Nothing about the prompts is printed, so running this
// does not spoil upcoming games.
//
// Method: least-recently-used rotation. For each new day, the prompts that have gone longest
// without being played are eligible; among those, picks are random but spread across categories,
// so a day does not get seven of the same kind of prompt.
//
// Usage: node tools/schedule.mjs [game|all] [--days 60] [--refill]
//   --refill  re-pick every future day (today is kept), e.g. after adding prompts
import fs from 'node:fs';
import { todayKey, hash } from '../js/daily.js';
import { GAMES } from '../js/config.js';

const root = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const which = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const refill = args.includes('--refill');
const daysAhead = args.includes('--days') ? Number(args[args.indexOf('--days') + 1]) || 60 : 60;

const addDays = (key, n) => new Date(Date.parse(key + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296); }

for (const game of GAMES.filter((g) => which === 'all' || g.id === which)) {
  const dataFile = `${root}data/${game.id}/prompts.json`;
  if (!fs.existsSync(dataFile)) continue;
  const pool = JSON.parse(fs.readFileSync(dataFile, 'utf8')).prompts.filter((p) => p.answers?.length);
  const file = `${root}data/${game.id}/schedule.json`;
  const sched = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { days: {} };
  if (pool.length < game.prompts) { console.error(`${game.id}: only ${pool.length} prompts, need ${game.prompts}; skipped`); continue; }

  const today = todayKey();
  const ids = new Set(pool.map((p) => p.id));
  // Drop future days that reference prompts no longer in the pool, or (with --refill) all future
  // days, e.g. after adding prompts, so new ones enter the rotation now. They are re-picked below.
  for (const k of Object.keys(sched.days)) if (k > today && (refill || !sched.days[k].every((id) => ids.has(id)))) delete sched.days[k];
  const lastUsed = new Map(pool.map((p) => [p.id, -Infinity]));
  for (const k of Object.keys(sched.days).sort()) sched.days[k].forEach((id) => lastUsed.has(id) && lastUsed.set(id, Date.parse(k)));

  let added = 0;
  for (let d = 0; d <= daysAhead; d++) {
    const key = addDays(today, d);
    if (sched.days[key]) continue;
    const r = rng(hash(game.id + key));
    const byAge = [...pool].sort((a, b) => (lastUsed.get(a.id) - lastUsed.get(b.id)) || (r() - 0.5));
    // eligible: the least recently used half of the pool (at least the day's count)
    const eligible = byAge.slice(0, Math.max(game.prompts, Math.ceil(pool.length / 2)));
    for (let i = eligible.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [eligible[i], eligible[j]] = [eligible[j], eligible[i]]; }
    const picks = [], cats = new Map();
    const maxPerCat = Math.max(2, Math.ceil(game.prompts / Math.max(1, new Set(pool.map((p) => p.cat)).size)) + 1);
    for (const p of eligible) { if (picks.length === game.prompts) break; if ((cats.get(p.cat) || 0) < maxPerCat) { picks.push(p); cats.set(p.cat, (cats.get(p.cat) || 0) + 1); } }
    for (const p of eligible) { if (picks.length === game.prompts) break; if (!picks.includes(p)) picks.push(p); }
    sched.days[key] = picks.map((p) => p.id);
    picks.forEach((p) => lastUsed.set(p.id, Date.parse(key)));
    added++;
  }
  sched.days = Object.fromEntries(Object.entries(sched.days).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(file, JSON.stringify(sched, null, 0) + '\n');
  console.error(`${game.id}: ${added} days added, scheduled through ${Object.keys(sched.days).at(-1)}`);
}
