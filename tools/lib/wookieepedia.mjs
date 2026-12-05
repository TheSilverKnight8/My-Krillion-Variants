// Wookieepedia (starwars.fandom.com) API helpers with an on-disk cache (tools/cache/wookieepedia.json).
// Used by tools/gen-starwars.mjs. Run with NODE_USE_ENV_PROXY=1 behind a proxy.
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://starwars.fandom.com/api.php';
const UA = 'daily-deep-cuts-data/0.1 (trivia answer-list builder)';
const FILE = path.join(new URL('../cache/', import.meta.url).pathname, 'wookieepedia.json');
fs.mkdirSync(path.dirname(FILE), { recursive: true });
const cache = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { cat: {}, page: {} };
export const saveCache = () => fs.writeFileSync(FILE, JSON.stringify(cache));

async function api(params, tries = 5) {
  const url = API + '?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.status === 429 || r.status >= 500) throw Object.assign(new Error('HTTP ' + r.status), { wait: (Number(r.headers.get('retry-after')) || 2 ** i) * 1000 });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      if (i >= tries - 1) throw e;
      await new Promise((res) => setTimeout(res, Math.min(e.wait || 1000 * 2 ** i, 30000)));
    }
  }
}

// Direct members of a category: { pages: [title], subcats: [name without "Category:"] }.
export async function category(name) {
  if (cache.cat[name]) return cache.cat[name];
  const out = { pages: [], subcats: [] };
  let cont = {};
  do {
    const r = await api({ action: 'query', list: 'categorymembers', cmtitle: 'Category:' + name, cmlimit: 'max', cmtype: 'page|subcat', ...cont });
    for (const m of r.query?.categorymembers || []) {
      if (m.ns === 0) out.pages.push(m.title);
      else if (m.ns === 14) out.subcats.push(m.title.replace(/^Category:/, ''));
    }
    cont = r.continue || null;
  } while (cont);
  cache.cat[name] = out;
  return out;
}

// All article titles in a category and its subcategories, down to `depth` levels.
export async function categoryDeep(name, depth = 0, skip = () => false, seen = new Set()) {
  if (seen.has(name)) return [];
  seen.add(name);
  const c = await category(name);
  const pages = [...c.pages];
  if (depth > 0) for (const s of c.subcats) if (!skip(s)) pages.push(...await categoryDeep(s, depth - 1, skip, seen));
  return pages;
}

// Article length in bytes and incoming redirects for each title:
// { title: { len, redirects: [title], missing } }. 50 titles per request.
export async function pageInfo(titles) {
  const need = [...new Set(titles)].filter((t) => !cache.page[t]);
  for (let i = 0; i < need.length; i += 50) {
    const batch = need.slice(i, i + 50);
    let cont = {};
    const acc = Object.fromEntries(batch.map((t) => [t, { len: 0, redirects: [] }]));
    do {
      const r = await api({ action: 'query', prop: 'info|redirects', rdlimit: 'max', rdnamespace: '0', titles: batch.join('|'), ...cont });
      const norm = new Map((r.query?.normalized || []).map((n) => [n.to, n.from]));
      for (const p of r.query?.pages || []) {
        const key = norm.get(p.title) || p.title;
        const a = acc[key] || (acc[key] = { len: 0, redirects: [] });
        if (p.missing) a.missing = true;
        if (p.length) a.len = p.length;
        for (const rd of p.redirects || []) a.redirects.push(rd.title);
      }
      cont = r.continue || null;
    } while (cont);
    Object.assign(cache.page, acc);
    if (i % 1000 === 0) saveCache();
  }
  saveCache();
  return Object.fromEntries(titles.map((t) => [t, cache.page[t]]));
}
