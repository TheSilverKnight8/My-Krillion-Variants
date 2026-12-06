// Read player answers from the Supabase table, and mark them processed.
//
//   node tools/answers-db.mjs fetch [--out work/answers.jsonl]
//       Writes every unprocessed answer from days that have ended (Hawaii time) as JSON lines,
//       in the shape tools/process-rejects.mjs reads. Today's answers are left for tomorrow,
//       so nothing from a game still in progress is processed.
//   node tools/answers-db.mjs mark [--in work/answers.jsonl]
//       Marks the answers in that file as processed, so they are not fetched again.
//
// Needs SUPABASE_SECRET_KEY in the environment (a GitHub Actions secret in the daily job).
// The project URL comes from js/config.js.
import fs from 'node:fs';
import { SUPABASE_URL } from '../js/config.js';
import { todayKey } from '../js/daily.js';

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name, d) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : d);
const KEY = process.env.SUPABASE_SECRET_KEY;
if (!KEY) { console.error('SUPABASE_SECRET_KEY is not set'); process.exit(1); }
const headers = { apikey: KEY, 'Content-Type': 'application/json' };
const api = `${SUPABASE_URL}/rest/v1/answers`;

async function call(url, init = {}) {
  const r = await fetch(url, { ...init, headers: { ...headers, ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? null : r.json();
}

if (cmd === 'fetch') {
  const out = opt('--out', 'work/answers.jsonl');
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const q = new URLSearchParams({ select: 'id,game,day,prompt_id,input,matched,tier,ms', processed_at: 'is.null', day: `lt.${todayKey()}`, order: 'id' });
    const page = await call(`${api}?${q}`, { headers: { Range: `${from}-${from + 999}` } });
    rows.push(...page);
    if (page.length < 1000) break;
  }
  fs.mkdirSync(out.replace(/[^/]*$/, '') || '.', { recursive: true });
  fs.writeFileSync(out, rows.map((r) => JSON.stringify({ id: r.id, game: r.game, date: r.day, promptId: r.prompt_id, input: r.input, matched: r.matched, tier: r.tier, ms: r.ms })).join('\n') + (rows.length ? '\n' : ''));
  console.error(`${rows.length} new answers`);
} else if (cmd === 'mark') {
  const file = opt('--in', 'work/answers.jsonl');
  const ids = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id).filter(Number.isInteger) : [];
  for (let i = 0; i < ids.length; i += 200) {
    await call(`${api}?id=in.(${ids.slice(i, i + 200).join(',')})`, {
      method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ processed_at: new Date().toISOString() }),
    });
  }
  console.error(`${ids.length} answers marked processed`);
} else {
  console.error('usage: node tools/answers-db.mjs fetch|mark');
  process.exit(1);
}
