// Batch job for rejected answers (design doc: "Rejected answers").
//
// Reads the answer log, finds answers that were not on the list, and gets a verdict on whether
// each one is a correct answer to its prompt. Confident yeses are added to data/<game>/prompts.json
// starting tomorrow; confident yeses that are another name for an answer already on the list
// become aliases of it (tools/overrides/<game>.json, applied to every prompt not in today's game);
// confident noes are recorded so they are not asked about again; everything
// else is held in tools/flags/<game>.rejects.json for review (tools/review.mjs).
//
// Verdicts come from one of two places:
//   - the daily GitHub Action (.github/workflows/process-answers.yml): this script writes the
//     candidates with --prepare, Claude Code judges them using your Claude subscription, and this
//     script applies the result with --verdicts. No API key is involved.
//   - the Claude API, when run by hand with an API key (`ant auth login` or ANTHROPIC_API_KEY)
//     and neither --prepare nor --verdicts. Without credentials, everything is held.
//
// Nothing about prompts or answers is printed, only counts, so running it does not spoil games.
//
// Usage:
//   node tools/process-rejects.mjs [--log FILE] [--file FILE] [--dry-run]
//   node tools/process-rejects.mjs [--log FILE] --prepare candidates.json
//   node tools/process-rejects.mjs [--log FILE] --verdicts verdicts.json   (or --verdicts-env NAME)
//   --log      JSON-lines answer log (default logs/answers.jsonl; tools/answers-db.mjs writes one)
//   --file     a JSON array, e.g. the browser's "Download answer log" export
//   --dry-run  report counts but change nothing
import fs from 'node:fs';
import { z } from 'zod';
import { normalize, matchAnswer } from '../js/match.js';
import { root, loadData, saveData, loadFlags, saveFlags, addAnswer, loadOverrides, saveOverrides, loadSchedule, learnAlias, applyAliases } from './lib/store.mjs';
import { todayKey } from '../js/daily.js';
import { GAMES } from '../js/config.js';

const MODEL = 'claude-opus-5-5';
const AUTO_ADD = 0.9;    // add without review at or above this confidence
const AUTO_REJECT = 0.9; // record as wrong without review at or above this confidence
export const INSTRUCTIONS = fs.readFileSync(new URL('./validator-instructions.md', import.meta.url), 'utf8');

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const dryRun = args.includes('--dry-run');
const prepareFile = opt('--prepare');
const verdictsFile = opt('--verdicts');
const verdictsEnv = opt('--verdicts-env');

// ---- read logs ------------------------------------------------------------
const entries = [];
const logFile = opt('--log') || `${root}logs/answers.jsonl`;
if (fs.existsSync(logFile)) {
  for (const line of fs.readFileSync(logFile, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { entries.push(JSON.parse(line)); } catch {}
  }
}
if (opt('--file')) entries.push(...JSON.parse(fs.readFileSync(opt('--file'), 'utf8')));
const rejected = entries.filter((e) => e && e.game && e.promptId && e.input && !e.matched);
console.error(`${entries.length} logged answers, ${rejected.length} not on the list`);

const Verdict = z.object({
  game: z.string().optional(),
  prompt_id: z.string().optional(),
  input: z.string().describe('the player answer exactly as given'),
  valid: z.boolean().describe('true if it is a correct answer to the prompt'),
  confidence: z.number().describe('0 to 1: how sure you are of `valid`'),
  canonical_name: z.string().describe('the standard name to list it under, or the accepted answer it is another name for; empty if not valid'),
  reason: z.string().describe('one short sentence'),
});
const Verdicts = z.object({ verdicts: z.array(Verdict) });

function rulesFor(game, prompt) {
  return [
    prompt.strict && 'Exact words only: the answer must be spelled correctly as a real English word.',
    game === 'europe' && 'Answers are countries. Turkey, Russia and Cyprus count as European; no other borderline countries (for example Kosovo, Georgia, Armenia, Azerbaijan, Kazakhstan) count.',
    game === 'smash' && 'Only Super Smash Bros. Ultimate counts.',
    game === 'starwars' && 'Both current canon and Legends count.',
    game === 'hawaii' && 'Everyday local Hawaii, the present-day state.',
  ].filter(Boolean);
}

// ---- group candidates ---------------------------------------------------------
// [{ game, data, ledger, prompt, list: [{ input, key, count, dates }] }]
const known = new Set(GAMES.map((g) => g.id));
const total = { added: 0, aliased: 0, rejected: 0, held: 0, skipped: 0 };
const state = new Map(); // game -> { data, ledger }
const groups = [];
for (const game of [...new Set(rejected.map((e) => e.game))].filter((g) => known.has(g))) {
  const data = loadData(game);
  if (!data) continue;
  const ledger = loadFlags(game, 'rejects');
  state.set(game, { data, ledger });
  const seen = new Map(ledger.map((f) => [`${f.promptId}|${f.key}`, f]));
  const byPrompt = new Map();
  for (const e of rejected.filter((x) => x.game === game)) {
    const p = data.prompts.find((x) => x.id === e.promptId);
    const key = normalize(e.input);
    if (!p || !key) continue;
    if (matchAnswer(e.input, p.answers, { strict: true })) { total.skipped++; continue; } // added since it was logged
    const f = seen.get(`${p.id}|${key}`);
    if (f) { if (f.status === 'held') { f.count++; if (e.date && !f.dates.includes(e.date)) f.dates.push(e.date); } continue; }
    if (!byPrompt.has(p.id)) byPrompt.set(p.id, new Map());
    const m = byPrompt.get(p.id);
    if (!m.has(key)) m.set(key, { input: e.input, key, count: 0, dates: [] });
    const c = m.get(key); c.count++; if (e.date && !c.dates.includes(e.date)) c.dates.push(e.date);
  }
  for (const [promptId, m] of byPrompt) groups.push({ game, prompt: data.prompts.find((x) => x.id === promptId), list: [...m.values()] });
}
const candidateCount = groups.reduce((s, g) => s + g.list.length, 0);

// ---- --prepare: write candidates for Claude Code and stop ------------------------------
if (prepareFile) {
  const out = groups.map(({ game, prompt, list }) => ({
    game, prompt_id: prompt.id, prompt: prompt.text, rules: rulesFor(game, prompt),
    answers_already_accepted: { total: prompt.answers.length, sample: prompt.answers.slice(0, 60).map((a) => a.name) },
    player_answers: list.map((c) => c.input),
  }));
  fs.mkdirSync(prepareFile.replace(/[^/]*$/, '') || '.', { recursive: true });
  fs.writeFileSync(prepareFile, JSON.stringify({ instructions: INSTRUCTIONS, prompts: out }, null, 1) + '\n');
  console.error(`${candidateCount} answers to check, in ${out.length} prompts`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `count=${candidateCount}\n`);
  process.exit(0);
}

// ---- get verdicts -------------------------------------------------------------------
const vkey = (game, promptId, input) => `${game}|${promptId}|${normalize(input)}`;
let given = null; // Map from vkey to verdict, when verdicts were supplied from outside
if (verdictsFile || verdictsEnv) {
  given = new Map();
  const raw = verdictsFile ? (fs.existsSync(verdictsFile) ? fs.readFileSync(verdictsFile, 'utf8') : '') : process.env[verdictsEnv] || '';
  try {
    const parsed = Verdicts.safeParse(JSON.parse(raw));
    if (parsed.success) for (const v of parsed.data.verdicts) given.set(vkey(v.game, v.prompt_id, v.input), v);
    else if (candidateCount) console.error('verdicts did not match the expected shape; holding everything for review');
  } catch { if (candidateCount) console.error('no usable verdicts; holding everything for review'); }
}

// The Claude API path (by hand, with an API key).
let client = null, noCreds = false;
async function apiValidate(game, prompt, inputs) {
  if (noCreds) return null;
  if (!client) {
    try {
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      client = new Anthropic();
    } catch { noCreds = true; return null; }
  }
  const { zodOutputFormat } = await import('@anthropic-ai/sdk/helpers/zod');
  const rules = rulesFor(game, prompt);
  const user = `Prompt: ${prompt.text}\n${rules.length ? `Rules:\n${rules.join('\n')}\n` : ''}Some answers already accepted (${prompt.answers.length} in all): ${prompt.answers.slice(0, 60).map((a) => a.name).join('; ')}\n\nPlayer answers to check:\n${inputs.map((s) => `- ${s}`).join('\n')}`;
  try {
    // Server-side fallbacks let another model finish the turn if the first declines it.
    const res = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: INSTRUCTIONS,
      messages: [{ role: 'user', content: user }],
      output_config: { format: zodOutputFormat(Verdicts) },
    });
    if (res.stop_reason === 'refusal' || !res.parsed_output) return null; // hold for review
    return res.parsed_output.verdicts;
  } catch (err) {
    if (err?.name === 'AuthenticationError' || err?.name === 'CredentialsError' || /api key|credential|auth/i.test(String(err?.message))) {
      noCreds = true;
      console.error('no Claude credentials (run `ant auth login` or set ANTHROPIC_API_KEY); holding everything for review');
      return null;
    }
    console.error(`validator error (${err?.status ?? err?.name}); holding this batch for review`);
    return null;
  }
}

const overrides = new Map(); // game -> { value, changed }
function overridesOf(game) {
  if (!overrides.has(game)) overrides.set(game, { value: loadOverrides(game), changed: false });
  return overrides.get(game);
}

// ---- apply ----------------------------------------------------------------------------
for (const { game, prompt, list } of groups) {
  const { data, ledger } = state.get(game);
  let vOf;
  if (given) vOf = (c) => given.get(vkey(game, prompt.id, c.input));
  else {
    const vs = await apiValidate(game, prompt, list.map((c) => c.input)) || [];
    const m = new Map(vs.map((v) => [normalize(v.input), v]));
    vOf = (c) => m.get(normalize(c.input));
  }
  for (const c of list) {
    const v = vOf(c);
    const conf = v ? Math.max(0, Math.min(1, v.confidence)) : 0;
    const rec = { promptId: prompt.id, key: c.key, input: c.input, count: c.count, dates: c.dates.sort(),
      verdict: v ? { valid: v.valid, confidence: conf, canonical: v.canonical_name, reason: v.reason } : null };
    const canonical = v?.canonical_name?.trim();
    // a "new" name that matches an existing answer means the player used another name for it
    const dup = canonical && matchAnswer(canonical, prompt.answers, { strict: true });
    if (v && v.valid && conf >= AUTO_ADD && canonical && dup) {
      const ov = overridesOf(game);
      if (learnAlias(ov.value, prompt.id, normalize(dup.name), c.input)) ov.changed = true;
      rec.status = 'alias'; rec.of = dup.name; total.aliased++;
    } else if (v && v.valid && conf >= AUTO_ADD && canonical) {
      addAnswer(data, prompt.id, { name: canonical, aliases: [c.input] });
      rec.status = 'added'; total.added++;
    } else if (v && !v.valid && conf >= AUTO_REJECT) {
      rec.status = 'rejected'; total.rejected++;
    } else {
      rec.status = 'held'; total.held++;
    }
    ledger.push(rec);
  }
}
// learned aliases: copy any not yet in the data, for every game, skipping today's prompts.
// This also picks up aliases learned while their prompt was in that day's game.
const today = todayKey();
for (const g of GAMES) {
  const ov = overridesOf(g.id).value;
  if (!Object.keys(ov).length) continue;
  if (!state.has(g.id)) { const data = loadData(g.id); if (!data) continue; state.set(g.id, { data, ledger: null }); }
  const skip = new Set(loadSchedule(g.id).days?.[today] || []);
  total.applied = (total.applied || 0) + applyAliases(state.get(g.id).data, ov, skip, normalize);
}
if (!dryRun) {
  for (const [game, { data, ledger }] of state) { saveData(game, data); if (ledger) saveFlags(game, 'rejects', ledger); }
  for (const [game, ov] of overrides) if (ov.changed) saveOverrides(game, ov.value);
}

console.error(`added ${total.added}, learned ${total.aliased} other names (${total.applied || 0} put in the lists), recorded as wrong ${total.rejected}, held for review ${total.held}, already on the list ${total.skipped}${dryRun ? ' (dry run: nothing written)' : ''}`);
