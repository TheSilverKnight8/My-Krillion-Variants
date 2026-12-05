// Star Wars prompts generated from Wookieepedia categories, merged with the hand-written ones.
//
// Each prompt is one or more Wookieepedia categories (canon and Legends articles share them;
// "X/Legends" articles are folded into "X"). Every article in the category is an answer, and
// incoming redirects become aliases ("Darth Sidious" -> Sheev Palpatine).
//
// Rarity order: there is no pageview API for Wookieepedia, so answers are ordered by the total
// length of their canon + Legends articles, on the idea that the characters, planets and ships
// people know best have the most written about them. build.mjs turns that order into tiers.
//
// Usage: NODE_USE_ENV_PROXY=1 node tools/gen-starwars.mjs   (writes tools/seeds/starwars.json)
// Results are cached in tools/cache/wookieepedia.json; delete it to fetch fresh data.
import fs from 'node:fs';
import { categoryDeep, pageInfo } from './lib/wookieepedia.mjs';
import { normalize, editDistance, tolerance } from '../js/match.js';

const MIN = 6;      // fewer answers than this and the prompt is dropped
const MAX = 3000;   // more than this and it is too broad to be a fair prompt
// Long lists: only the best-known answers should count as common, however long the tail.
// Answer ranks 1-6 can be Common, 7-15 Clever, 16-35 Sharp, 36-80 Rare, 81-200 Deep Pull,
// and the rest One of a Kind (see rankCuts in tools/build.mjs).
const RANK_CUTS = [6, 15, 35, 80, 200];

// [id, cat, text, categories, depth]
const P = [];
const add = (id, cat, text, cats, depth = 0, opts = {}) => P.push({ id, cat, text, cats: [].concat(cats), depth, ...opts });

// planets by region
for (const [id, region, cat] of [
  ['core', 'the Core Worlds', 'Planets in the Core Worlds'],
  ['colonies', 'the Colonies', 'Planets in the Colonies'],
  ['inner-rim', 'the Inner Rim', 'Planets in the Inner Rim'],
  ['expansion', 'the Expansion Region', 'Planets in the Expansion Region'],
  ['mid-rim', 'the Mid Rim', 'Planets in the Mid Rim'],
  ['outer-rim', 'the Outer Rim Territories', 'Planets in the Outer Rim Territories'],
  ['deep-core', 'the Deep Core', 'Planets in the Deep Core'],
  ['unknown-regions', 'the Unknown Regions', 'Planets in the Unknown Regions'],
  ['hutt-space', 'Hutt Space', 'Planets in Hutt Space'],
  ['wild-space', 'Wild Space', 'Planets in Wild Space'],
]) add(`swg-planet-${id}`, 'planets', `Name a planet in ${region}.`, cat);

// planets by who held them
for (const [id, who, cat] of [
  ['empire', 'the Galactic Empire', 'Galactic Empire planets'],
  ['republic', 'the Galactic Republic', 'Galactic Republic planets'],
  ['cis', 'the Separatists (Confederacy of Independent Systems)', 'Confederacy of Independent Systems planets'],
  ['rebels', 'the Rebel Alliance', 'Alliance to Restore the Republic planets'],
  ['new-republic', 'the New Republic', 'New Republic planets'],
  ['first-order', 'the First Order', 'First Order planets'],
  ['sith', 'the Sith', 'Sith planets'],
  ['jedi', 'the Jedi', 'Jedi planets'],
  ['mandalorian', 'the Mandalorians', 'Mandalorian planets'],
  ['hutt', 'the Hutt Clan', 'Hutt Clan planets'],
  ['vong', 'the Yuuzhan Vong', 'Yuuzhan Vong planets'],
]) add(`swg-planet-${id}`, 'planets', `Name a planet that was held by or aligned with ${who} at some point.`, cat);

// individuals of a species
for (const [cat, one] of [
  ['Wookiees', 'Wookiee'], ["Twi'leks", "Twi'lek"], ['Rodians', 'Rodian'], ['Hutts', 'Hutt'], ['Ewoks', 'Ewok'],
  ['Jawas', 'Jawa'], ['Mon Calamari', 'Mon Calamari'], ['Zabrak', 'Zabrak'], ['Togruta', 'Togruta'],
  ['Trandoshans', 'Trandoshan'], ['Bothans', 'Bothan'], ['Duros', 'Duros'], ['Chiss', 'Chiss'],
  ['Gamorreans', 'Gamorrean'], ['Ithorians', 'Ithorian'], ['Weequays', 'Weequay'], ['Sullustans', 'Sullustan'],
  ['Mirialans', 'Mirialan'], ['Nautolans', 'Nautolan'], ['Neimoidians', 'Neimoidian'], ['Kel Dor', 'Kel Dor'],
  ['Cereans', 'Cerean'], ['Ugnaughts', 'Ugnaught'], ['Aqualish', 'Aqualish'], ['Tusken Raiders', 'Tusken Raider'],
]) add(`swg-who-${normalize(one).replace(/ /g, '-')}`, 'species', `Name a ${one} character.`, cat, 1);

// roles and groups
add('swg-sith-lord', 'force', 'Name a Sith Lord.', 'Sith Lords', 2);
add('swg-darth', 'force', 'Name a Sith who took the title "Darth".', 'Darths', 1);
add('swg-jedi-master', 'force', 'Name a Jedi Master.', ['Jedi Masters', 'Grand Masters'], 2);
add('swg-grand-master', 'force', 'Name a Grand Master of the Jedi Order.', 'Grand Masters');
add('swg-jedi-council', 'force', 'Name a member of the Jedi High Council.', 'Jedi High Council members', 1);
add('swg-inquisitor', 'force', 'Name an Imperial Inquisitor.', 'Inquisitors', 1);
add('swg-nightsister', 'force', 'Name a Nightsister of Dathomir.', 'Nightsisters', 1);
add('swg-smuggler', 'underworld', 'Name a smuggler.', 'Smugglers', 1);
add('swg-pirate', 'underworld', 'Name a pirate.', 'Pirates', 1);
add('swg-crime-lord', 'underworld', 'Name a crime lord.', 'Crime lords', 1);
add('swg-black-sun', 'underworld', 'Name a member of Black Sun.', 'Black Sun members', 1);
add('swg-chancellor', 'politics', 'Name a Supreme Chancellor of the Galactic Republic.', 'Supreme Chancellors', 1);
add('swg-naboo-monarch', 'politics', 'Name a monarch of Naboo.', 'Monarchs of Naboo');
add('swg-podracer', 'characters', 'Name a podracer pilot.', 'Podracer pilots');
add('swg-clone', 'military', 'Name a clone trooper (an individual, by name or number).', 'Clone troopers', 1);
add('swg-mandalorian', 'military', 'Name a Mandalorian (an individual).', 'Mandalorians', 1);
add('swg-mando-clan', 'military', 'Name a Mandalorian clan.', 'Mandalorian clans');
add('swg-resistance', 'military', 'Name a member of the Resistance.', 'Resistance members', 1);
add('swg-droid-char', 'droids', 'Name a droid character (an individual droid, not a model).', 'Individual droids', 1);

// ships and technology
add('swg-starfighter', 'ships', 'Name a class or model of starfighter.', 'Starfighter classes', 1);
add('swg-star-destroyer', 'ships', 'Name a class of Star Destroyer.', 'Star Destroyer classes', 1);
add('swg-capital-ship', 'ships', 'Name a class of capital ship.', 'Capital ship classes', 1);
add('swg-droid-model', 'droids', 'Name a droid model (a type of droid, not an individual).', 'Droid models', 1, { skip: ['Droid vehicle models'] });
add('swg-saber-form', 'force', 'Name a form of lightsaber combat.', 'Lightsaber combat forms', 0, { exclude: ['Forbidden Forms'] });

// ---- clean-up rules ----------------------------------------------------------
const baseName = (t) => t.replace(/\/Legends$/, '').replace(/\s*\([^)]*\)$/, '').trim();
// articles that are placeholders or descriptions rather than names
const GENERIC = new Set(['Trooper', 'Retired clone trooper', 'Covert Ops clone trooper', 'The Smuggler', 'Tusken warrior', 'Black UnNamed', 'Tusken Chieftain']);
const junk = (t) => /^(Unidentified|Unnamed|List of)\b|'s |\//.test(baseName(t)) || GENERIC.has(baseName(t));
const skipCat = (c) => /^(Lists? of|Images|Unidentified|Unnamed)\b|\bby\b|images$/i.test(c);
// redirects that are not names for the thing itself: possessives ("X's lightsaber"), bare numbers,
// sub-pages and disambiguated titles
const goodAlias = (a) => a.length >= 3 && /[A-Za-z]{2}/.test(a) && !/[/():]|'s\b|^(Unidentified|Unnamed)\b/.test(a);

const out = [];
for (const p of P) {
  const titles = [];
  const skip = (c) => skipCat(c) || (p.skip || []).includes(c);
  for (const c of p.cats) titles.push(...await categoryDeep(c, p.depth, skip));
  // the same subject's other-continuity article ("X" <-> "X/Legends") adds its redirects and length
  const other = (t) => (t.endsWith('/Legends') ? t.slice(0, -8) : t + '/Legends');
  const info = await pageInfo([...new Set(titles.flatMap((t) => [t, other(t)]))]);
  for (const t of [...new Set(titles)]) if (info[other(t)] && !info[other(t)].missing && info[other(t)].len) titles.push(other(t));
  const by = new Map(); // normalized base name -> { name, len, aliases:Set }
  for (const t of new Set(titles)) {
    if (junk(t) || (p.exclude || []).includes(t)) continue;
    const name = baseName(t), k = normalize(name);
    if (!k) continue;
    const e = by.get(k) || { name, len: 0, aliases: new Set(), canon: false };
    e.len += info[t]?.len || 0;
    if (!t.endsWith('/Legends')) e.canon = true;
    for (const r of info[t]?.redirects || []) { const a = baseName(r); if (goodAlias(a) && normalize(a) !== k) e.aliases.add(a); }
    by.set(k, e);
  }
  // Canon and Legends sometimes title the same subject differently ("Maul" and "Darth Maul/Legends").
  // When one entry's redirect is another entry's name, they are the same subject: merge them.
  const parent = new Map([...by.keys()].map((k) => [k, k]));
  const find = (k) => (parent.get(k) === k ? k : find(parent.get(k)));
  for (const [k, e] of by) for (const a of e.aliases) { const o = normalize(a); if (by.has(o)) parent.set(find(o), find(k)); }
  const groups = new Map();
  for (const [k, e] of by) { const r = find(k); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(e); }
  let list = [...groups.values()].map((g) => {
    // listed name: the canon article's title if there is one, else the longest article's
    g.sort((x, y) => (y.canon - x.canon) || (y.len - x.len));
    const e = { name: g[0].name, len: g.reduce((s, x) => s + x.len, 0), names: g.slice(1).map((x) => x.name), aliases: new Set() };
    for (const x of g) x.aliases.forEach((a) => e.aliases.add(a));
    return e;
  });
  // an alias left shared by two different answers is ambiguous: drop it from both
  const count = new Map();
  for (const e of list) for (const a of new Set([...e.aliases].map(normalize))) count.set(a, (count.get(a) || 0) + 1);
  for (const e of list) for (const a of [...e.aliases]) if (count.get(normalize(a)) > 1) e.aliases.delete(a);
  // Keep: other continuity's title first, then the shortest other names (what people type).
  // Drop redirects that are only misspellings of a form already kept: fuzzy matching covers those.
  for (const e of list) {
    const keep = [];
    const close = (a) => [e.name, ...keep].some((f) => { const x = normalize(f).replace(/ /g, ''), y = normalize(a).replace(/ /g, ''); return x === y || editDistance(x, y, 3) <= Math.min(tolerance(x.length), tolerance(y.length)); });
    for (const a of [...e.names, ...[...e.aliases].sort((x, y) => x.length - y.length)]) if (keep.length < 10 && !close(a)) keep.push(a);
    e.aliases = keep;
  }

  list.sort((a, b) => b.len - a.len);
  if (list.length < MIN || list.length > MAX) { console.error(`${p.id}: ${list.length} answers, dropped`); continue; }
  out.push({
    id: p.id, cat: p.cat, text: p.text, rankCuts: RANK_CUTS,
    answers: list.map((e) => (e.aliases.length ? [e.name, ...e.aliases] : e.name)),
  });
}

const hand = JSON.parse(fs.readFileSync(new URL('./seeds/starwars-hand.json', import.meta.url), 'utf8'));
const seed = {
  game: 'starwars',
  note: hand.note,
  proxyWeight: 0,
  vocab: hand.vocab || [],
  prompts: [...hand.prompts, ...out],
};
fs.writeFileSync(new URL('./seeds/starwars.json', import.meta.url), JSON.stringify(seed, null, 1) + '\n');
// counts only, so generating does not spoil anything
console.error(`starwars: ${hand.prompts.length} hand-written + ${out.length} generated prompts, ${out.reduce((s, p) => s + p.answers.length, 0)} generated answers`);
