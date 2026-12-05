import { TIME_ZONE } from './config.js';

// YYYY-MM-DD for "now" in the game's time zone.
export function todayKey(date = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (t) => p.find((x) => x.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function dayNumber(key) {
  return Math.round((Date.parse(key + 'T00:00:00Z') - Date.parse('2026-01-01T00:00:00Z')) / 864e5);
}

export function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// The schedule file is the source of truth (tools/schedule.mjs fills it ahead of time and
// never rewrites past days). If a day is missing from it, fall back to a fixed rotation.
export function promptsForDay(gameId, pool, schedule, key, count) {
  const ids = schedule?.days?.[key];
  const byId = new Map(pool.map((p) => [p.id, p]));
  if (ids && ids.every((id) => byId.has(id))) return ids.map((id) => byId.get(id));
  const order = [...pool].sort((a, b) => hash(gameId + a.id) - hash(gameId + b.id));
  const start = (dayNumber(key) * count) % Math.max(order.length, 1);
  const out = [];
  for (let i = 0; i < Math.min(count, order.length); i++) out.push(order[(start + i) % order.length]);
  return out;
}

// Answers added after a day began never count on that day.
export function answersForDay(prompt, key) {
  return prompt.answers.filter((a) => !a.since || a.since <= key);
}
