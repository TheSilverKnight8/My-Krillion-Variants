// Review held items without spoiling games you have not played yet.
//
// Shows only flags whose prompt has already been played on a day that has ended (Hawaii time).
// Everything else stays hidden and is shown only as a count.
//
//   build flags   answers where the crowd order and Wikipedia pageviews disagree, or with no
//                 pageviews (tools/flags/<game>.build.json, from tools/build.mjs)
//   held rejects  player answers the validator was unsure about
//                 (tools/flags/<game>.rejects.json, from tools/process-rejects.mjs)
//
// Usage: node tools/review.mjs [game|all] [--list]
//   --list  print what is reviewable and exit without asking anything
//
// Decisions on build flags go in tools/overrides/<game>.json, which tools/build.mjs applies on
// every rebuild. They are also applied to data/ right away, except to a prompt in today's game.
import readline from 'node:readline/promises';
import { GAMES, TIERS } from '../js/config.js';
import { normalize } from '../js/match.js';
import { todayKey } from '../js/daily.js';
import { loadData, saveData, loadSchedule, loadFlags, saveFlags, loadOverrides, saveOverrides, playedBefore, addAnswer } from './lib/store.mjs';

const args = process.argv.slice(2);
const which = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const listOnly = args.includes('--list') || !process.stdin.isTTY;
const rl = listOnly ? null : readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q) => (await rl.question(q)).trim().toLowerCase();
const tierName = (t) => `${t} ${TIERS[t]?.name ?? ''}`;

for (const game of GAMES.filter((g) => which === 'all' || g.id === which)) {
  const data = loadData(game.id);
  if (!data) continue;
  const sched = loadSchedule(game.id);
  const todays = new Set(sched.days?.[todayKey()] || []);
  const promptOf = (id) => data.prompts.find((p) => p.id === id);
  const build = loadFlags(game.id, 'build');
  const rejects = loadFlags(game.id, 'rejects');
  const overrides = loadOverrides(game.id);
  const decided = (f) => overrides[f.promptId]?.[normalize(f.answer)];

  const buildOpen = build.filter((f) => !decided(f) && promptOf(f.promptId));
  const heldOpen = rejects.filter((f) => f.status === 'held' && promptOf(f.promptId));
  const buildShow = buildOpen.filter((f) => playedBefore(sched, f.promptId));
  const heldShow = heldOpen.filter((f) => playedBefore(sched, f.promptId, f.dates?.[0]));
  const hidden = buildOpen.length - buildShow.length + heldOpen.length - heldShow.length;
  console.log(`\n== ${game.name}: ${buildShow.length + heldShow.length} to review, ${hidden} hidden until their prompt has been played ==`);

  let changedData = false;
  for (const f of buildShow) {
    const p = promptOf(f.promptId);
    const a = p.answers.find((x) => normalize(x.name) === normalize(f.answer));
    console.log(`\n${p.text}\n  ${f.answer}  (now tier ${a ? tierName(a.tier) : '?'})  ${f.reason}`);
    if (listOnly) continue;
    const r = await ask('  [k]eep tier, [0-5] set tier, [r]emove as wrong, [s]kip, [q]uit: ');
    if (r === 'q') break;
    let dec = null;
    if (r === 'k' && a) dec = { tier: a.tier };
    else if (/^[0-5]$/.test(r)) dec = { tier: Number(r) };
    else if (r === 'r') dec = { remove: true };
    if (!dec) continue;
    (overrides[f.promptId] ||= {})[normalize(f.answer)] = dec;
    if (!todays.has(p.id) && a) {
      if (dec.remove) p.answers.splice(p.answers.indexOf(a), 1); else a.tier = dec.tier;
      changedData = true;
    }
  }

  for (const f of heldShow) {
    const p = promptOf(f.promptId);
    const v = f.verdict;
    console.log(`\n${p.text}\n  player answer: "${f.input}"  (given ${f.count}x)` +
      (v ? `\n  validator: ${v.valid ? 'valid' : 'not valid'} at ${Math.round(v.confidence * 100)}%${v.canonical ? `, as "${v.canonical}"` : ''}: ${v.reason}` : '\n  validator: not run'));
    if (listOnly) continue;
    const r = await ask('  [a]dd, [r]eject, [s]kip, [q]uit: ');
    if (r === 'q') break;
    if (r === 'a') {
      const name = (await rl.question(`  list it as [${v?.canonical || f.input}]: `)).trim() || v?.canonical || f.input;
      const t = await ask('  tier 0-5 [4]: ');
      addAnswer(data, f.promptId, { name, aliases: [f.input], tier: /^[0-5]$/.test(t) ? Number(t) : 4 });
      f.status = 'added'; f.reviewed = true; changedData = true;
    } else if (r === 'r') { f.status = 'rejected'; f.reviewed = true; }
  }

  if (!listOnly) {
    saveOverrides(game.id, overrides);
    saveFlags(game.id, 'rejects', rejects);
    if (changedData) saveData(game.id, data);
  }
}
rl?.close();
