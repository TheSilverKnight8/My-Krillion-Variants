// Batch job for rejected answers (design doc: "Rejected answers").
//
// Reads the answer log, finds answers that were not on the list, and asks Claude whether each
// one is a correct answer to its prompt. Confident yeses are added to data/<game>/prompts.json
// starting tomorrow; confident noes are recorded so they are not asked about again; everything
// else is held in tools/flags/<game>.rejects.json for review (tools/review.mjs).
//
// Nothing about prompts or answers is printed, only counts, so running it does not spoil games.
//
// Usage:
//   node tools/process-rejects.mjs [--log logs/answers.jsonl] [--file export.json] [--dry-run]
//   --log   JSON-lines file written by server/collect.mjs (default logs/answers.jsonl)
//   --file  a JSON array, e.g. the browser's localStorage "variants:log" pasted into a file
//   --dry-run  validate and report counts but change nothing
//
// Credentials: `ant auth login` (or set ANTHROPIC_API_KEY). Without them every candidate is held.
import fs from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { normalize, matchAnswer } from '../js/match.js';
import { root, loadData, saveData, loadFlags, saveFlags, addAnswer } from './lib/store.mjs';
import { GAMES } from '../js/config.js';

const MODEL = 'claude-opus-5-5';
const AUTO_ADD = 0.9;    // add without review at or above this confidence
const AUTO_REJECT = 0.9; // record as wrong without review at or above this confidence

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const dryRun = args.includes('--dry-run');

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

// ---- the validator ----------------------------------------------------------
const Verdicts = z.object({
  verdicts: z.array(z.object({
    input: z.string().describe('the player answer exactly as given'),
    valid: z.boolean().describe('true if it is a correct answer to the prompt'),
    confidence: z.number().describe('0 to 1: how sure you are of `valid`'),
    canonical_name: z.string().describe('the standard name to list it under; empty if not valid'),
    reason: z.string().describe('one short sentence'),
  })),
});

const SYSTEM = `You check answers for a trivia game. Each prompt asks players to name anything that fits a category; any correct item scores. You are given one prompt, rules for it, some answers already accepted, and player answers that were not on the list.

For each player answer decide whether it is a correct answer to the prompt.
- Judge the item the player meant. Ignore spelling slips, capitalisation and missing accents; if you cannot tell which item was meant, it is not valid.
- It must fit the prompt exactly as worded, including any rules given. Partial fits, close relatives and items that are only associated with the topic are not valid.
- If the player's answer is just another name for an answer already listed, mark it not valid and say which listed answer it duplicates.
- canonical_name is the usual full name, written the way the listed answers are written.
- confidence is your honest probability that your "valid" judgement is right. Use 0.9 or more only when you are sure; anything you would want to look up should be lower.`;

let client = null, noCreds = false;
try { client = new Anthropic(); } catch { noCreds = true; }

async function validate(game, prompt, inputs) {
  if (noCreds) return null;
  const sample = prompt.answers.slice(0, 60).map((a) => a.name).join('; ');
  const rules = [
    prompt.strict && 'Exact words only: the answer must be spelled correctly as a real English word.',
    game === 'europe' && 'Answers are countries. Turkey, Russia and Cyprus count as European; no other borderline countries (for example Kosovo, Georgia, Armenia, Azerbaijan, Kazakhstan) count.',
    game === 'smash' && 'Only Super Smash Bros. Ultimate counts.',
    game === 'starwars' && 'Both current canon and Legends count.',
    game === 'hawaii' && 'Everyday local Hawaii, the present-day state.',
  ].filter(Boolean).join('\n');
  const user = `Prompt: ${prompt.text}\n${rules ? `Rules:\n${rules}\n` : ''}Some answers already accepted (${prompt.answers.length} in all): ${sample}\n\nPlayer answers to check:\n${inputs.map((s) => `- ${s}`).join('\n')}`;
  try {
    // Server-side fallbacks let another model finish the turn if the first declines it.
    const res = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: user }],
      output_config: { format: zodOutputFormat(Verdicts) },
    });
    if (res.stop_reason === 'refusal' || !res.parsed_output) return null; // hold for review
    return res.parsed_output.verdicts;
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || /api key|credential|auth/i.test(String(err?.message))) {
      noCreds = true;
      console.error('no Claude credentials (run `ant auth login` or set ANTHROPIC_API_KEY); holding everything for review');
      return null;
    }
    console.error(`validator error (${err?.status ?? err?.name}); holding this batch for review`);
    return null;
  }
}

// ---- process ----------------------------------------------------------------
const known = new Set(GAMES.map((g) => g.id));
const games = [...new Set(rejected.map((e) => e.game))].filter((g) => known.has(g));
const total = { added: 0, rejected: 0, held: 0, skipped: 0 };

for (const game of games) {
  const data = loadData(game);
  if (!data) continue;
  const ledger = loadFlags(game, 'rejects');
  const seen = new Map(ledger.map((f) => [`${f.promptId}|${f.key}`, f]));

  // group by prompt and normalised input
  const byPrompt = new Map();
  for (const e of rejected.filter((x) => x.game === game)) {
    const p = data.prompts.find((x) => x.id === e.promptId);
    const key = normalize(e.input);
    if (!p || !key) continue;
    if (matchAnswer(e.input, p.answers, { strict: true })) { total.skipped++; continue; } // added since it was logged
    const id = `${p.id}|${key}`;
    const f = seen.get(id);
    if (f) { if (f.status === 'held' && e.date && !f.dates.includes(e.date)) { f.count++; f.dates.push(e.date); } continue; }
    if (!byPrompt.has(p.id)) byPrompt.set(p.id, new Map());
    const m = byPrompt.get(p.id);
    if (!m.has(key)) m.set(key, { input: e.input, count: 0, dates: [] });
    const c = m.get(key); c.count++; if (e.date && !c.dates.includes(e.date)) c.dates.push(e.date);
  }

  for (const [promptId, cands] of byPrompt) {
    const prompt = data.prompts.find((x) => x.id === promptId);
    const list = [...cands.values()];
    const verdicts = await validate(game, prompt, list.map((c) => c.input)) || [];
    const vOf = new Map(verdicts.map((v) => [normalize(v.input), v]));
    for (const c of list) {
      const v = vOf.get(normalize(c.input));
      const rec = { promptId, key: normalize(c.input), input: c.input, count: c.count, dates: c.dates.sort(),
        verdict: v ? { valid: v.valid, confidence: v.confidence, canonical: v.canonical_name, reason: v.reason } : null };
      const canonical = v?.canonical_name?.trim();
      // a "new" name that matches an existing answer is a duplicate: record it as an alias instead
      const dup = canonical && matchAnswer(canonical, prompt.answers, { strict: true });
      if (v && v.valid && v.confidence >= AUTO_ADD && canonical && !dup) {
        addAnswer(data, promptId, { name: canonical, aliases: [c.input] });
        rec.status = 'added'; total.added++;
      } else if (v && !v.valid && v.confidence >= AUTO_REJECT) {
        rec.status = 'rejected'; total.rejected++;
      } else {
        rec.status = 'held'; total.held++;
      }
      ledger.push(rec);
    }
  }
  if (!dryRun) { saveData(game, data); saveFlags(game, 'rejects', ledger); }
}

console.error(`added ${total.added}, recorded as wrong ${total.rejected}, held for review ${total.held}, already on the list ${total.skipped}${dryRun ? ' (dry run: nothing written)' : ''}`);
