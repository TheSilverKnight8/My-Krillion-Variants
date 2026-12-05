import { COLLECT_URL } from './config.js';

// Every submitted answer is recorded so rejected-but-valid answers can be added later
// (see tools/process-rejects.mjs). Sent to COLLECT_URL when one is set; always kept locally too.
export function logAnswer(entry) {
  const record = { ...entry, at: new Date().toISOString() };
  try {
    const key = 'variants:log';
    const buf = JSON.parse(localStorage.getItem(key) || '[]');
    buf.push(record);
    localStorage.setItem(key, JSON.stringify(buf.slice(-500)));
  } catch {}
  if (COLLECT_URL) {
    const body = JSON.stringify(record);
    if (!(navigator.sendBeacon && navigator.sendBeacon(COLLECT_URL, new Blob([body], { type: 'text/plain' })))) {
      fetch(COLLECT_URL, { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  }
}
