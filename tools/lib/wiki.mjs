// Wikipedia / Wikidata helpers with an on-disk cache (tools/cache/).
import fs from 'node:fs';
import path from 'node:path';

const UA = 'daily-deep-cuts-data/0.1 (trivia answer-list builder)';
const CACHE_DIR = new URL('../cache/', import.meta.url).pathname;
fs.mkdirSync(CACHE_DIR, { recursive: true });

function loadCache(name) {
  const f = path.join(CACHE_DIR, name + '.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
}
function saveCache(name, obj) {
  fs.writeFileSync(path.join(CACHE_DIR, name + '.json'), JSON.stringify(obj, null, 0));
}

async function get(url, tries = 4) {
  if (url.includes('/w/api.php')) tries = 1; // action API: do not wait out rate limits, fall back instead
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (r.status === 404) return null;
      if (r.status === 429 || r.status >= 500) {
        const wait = Math.min(30, Number(r.headers.get('retry-after')) || 2 ** i) * 1000;
        const e = new Error('HTTP ' + r.status); e.wait = wait; throw e;
      }
      return await r.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await new Promise((res) => setTimeout(res, e.wait || 800 * 2 ** i));
    }
  }
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (k < items.length) { const i = k++; out[i] = await fn(items[i], i); } }));
  return out;
}

// Resolve titles through redirects. Returns Map(input title -> canonical title | null if missing).
export async function resolveTitles(titles) {
  const cache = loadCache('titles');
  const todo = [...new Set(titles)].filter((t) => !(t in cache));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const u = 'https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&titles=' + encodeURIComponent(batch.join('|'));
    let j;
    try { j = await get(u); } catch (e) {
      // The action API is sometimes rate-limited from shared IPs. Fall back to taking the
      // titles as given; a wrong title then shows up as a page with no views (and a flag).
      console.error(`  title lookup unavailable (${e.message}); using titles as written`);
      return new Map(titles.map((t) => [t, cache[t] !== undefined ? cache[t] : t]));
    }
    const norm = new Map((j.query.normalized || []).map((x) => [x.from, x.to]));
    const redir = new Map((j.query.redirects || []).map((x) => [x.from, x.to]));
    const pages = new Map(Object.values(j.query.pages).map((p) => [p.title, p]));
    for (const t of batch) {
      let c = norm.get(t) || t; c = redir.get(c) || c;
      const p = pages.get(c);
      cache[t] = !p || 'missing' in p || 'invalid' in p ? null : c;
    }
    saveCache('titles', cache);
  }
  return new Map(titles.map((t) => [t, cache[t] ?? null]));
}

// Total en.wikipedia user pageviews over the 12 months to the end of last month.
export async function pageviews(titles) {
  const cache = loadCache('pageviews');
  const end = new Date(); end.setUTCDate(1); end.setUTCDate(0); // last day of previous month
  const start = new Date(end); start.setUTCFullYear(end.getUTCFullYear() - 1); start.setUTCDate(1);
  const fmt = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
  const span = fmt(start) + '-' + fmt(end);
  const todo = [...new Set(titles)].filter((t) => t && cache[t]?.span !== span);
  let done = 0;
  await pool(todo, 8, async (t) => {
    const u = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(t.replace(/ /g, '_'))}/monthly/${fmt(start)}00/${fmt(end)}00`;
    const j = await get(u);
    cache[t] = { span, views: j ? j.items.reduce((s, x) => s + x.views, 0) : null };
    if (++done % 100 === 0) { saveCache('pageviews', cache); process.stderr.write(`  pageviews ${done}/${todo.length}\n`); }
  });
  saveCache('pageviews', cache);
  return new Map(titles.map((t) => [t, t ? cache[t]?.views ?? null : null]));
}

export async function sparql(query) {
  const u = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query);
  const j = await get(u);
  return j.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}
