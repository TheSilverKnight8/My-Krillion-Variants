import { COLLECT_URL, SUPABASE_URL, SUPABASE_KEY } from './config.js';

// Every submitted answer is recorded so rejected-but-valid answers can be added later
// (see tools/process-rejects.mjs). Sent to Supabase (and/or COLLECT_URL when set);
// always kept in the browser too, for the home page's "Download answer log".
export function logAnswer(entry) {
  const record = { ...entry, at: new Date().toISOString() };
  try {
    const key = 'variants:log';
    const buf = JSON.parse(localStorage.getItem(key) || '[]');
    buf.push(record);
    localStorage.setItem(key, JSON.stringify(buf.slice(-500)));
  } catch {}
  if (SUPABASE_URL && SUPABASE_KEY) {
    const row = {
      game: entry.game, day: entry.date, prompt_id: entry.promptId,
      input: String(entry.input).slice(0, 80), matched: entry.matched ?? null,
      tier: entry.tier ?? null, ms: Math.min(60000, Math.max(0, Math.round(entry.ms || 0))),
    };
    fetch(`${SUPABASE_URL}/rest/v1/answers`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    }).catch(() => {});
  }
  if (COLLECT_URL) {
    const body = JSON.stringify(record);
    if (!(navigator.sendBeacon && navigator.sendBeacon(COLLECT_URL, new Blob([body], { type: 'text/plain' })))) {
      fetch(COLLECT_URL, { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  }
}
