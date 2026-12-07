// Answer matching: forgiving spelling, aliases, approximate match.
// Shared by the browser game and the Node tools (ES module, no dependencies).

export function normalize(s) {
  return String(s)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')   // strip accents (é -> e, ʻokina kept below)
    .toLowerCase()
    .replace(/[ʻ‘’'`]/g, '')              // okina, apostrophes
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^(the|a|an) /, '')
    .trim();
}

// Optimal string alignment distance (Levenshtein + adjacent transposition).
export function editDistance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

// How many typos a string of this length may carry.
export function tolerance(len) {
  if (len <= 4) return 0;
  if (len <= 7) return 1;
  if (len <= 12) return 2;
  if (len <= 20) return 3;
  return 4;
}

const squash = (s) => s.replace(/ /g, '');

// Words ignored when comparing word order ("Skywalker, Luke" = "Luke Skywalker").
const FILLER = new Set(['the', 'a', 'an', 'of', 'and', 'de', 'la', 'le', 'du', 'von', 'van', 'der']);
// Words too generic to identify an answer on their own when typed as part of a name
// ("beach" must not count as "Waikiki Beach", "darth" must not count as "Darth Bane").
const GENERIC = new Set(`island isle islands beach bay park center centre mall shopping highway freeway road street avenue
boulevard trail school high university college class star stars destroyer starfighter fighter ship droid droids series
model unit planet moon system sector form river sea ocean mount mountain mt lake city town village state kingdom republic
empire order clan house family battle war wars king queen lord lady darth master jedi sith general captain admiral
commander prince princess emperor empress doctor dr mr mrs ms saint st north south east west new old great little big
upper lower prime minor major one two three element metal gas acid oxide chloride sulfate nitrate carbonate hydroxide
super smash bros brothers mario pokemon game games the a an of and`.split(/\s+/));

const tokens = (n) => n.split(' ').filter(Boolean);
const orderKey = (toks) => toks.filter((t) => !FILLER.has(t)).sort().join(' ');

// Normalised forms of each answer, computed once and reused for every guess.
const FORMS = new WeakMap();
function formsOf(ans) {
  let f = FORMS.get(ans);
  if (!f) {
    f = [ans.name, ...(ans.aliases || [])].map((raw) => {
      const n = normalize(raw), toks = tokens(n);
      return { n, s: squash(n), key: orderKey(toks), toks };
    }).filter((x) => x.n);
    FORMS.set(ans, f);
  }
  return f;
}

// Lookup tables for one answer list, built once and reused for every guess against it.
const INDEX = new WeakMap();
const HIST = 36;
function hist(str) {
  const h = new Uint8Array(HIST);
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h[c >= 97 ? c - 97 : c - 22]++; } // a-z, 0-9
  return h;
}
function histGap(a, b) { let d = 0; for (let i = 0; i < HIST; i++) d += Math.abs(a[i] - b[i]); return d; }
function indexOf(answers) {
  let ix = INDEX.get(answers);
  if (ix) return ix;
  ix = { exactN: new Map(), exactS: new Map(), order: new Map(), byLen: new Map(), tokens: new Map(), tokByLen: new Map() };
  for (const ans of answers) {
    for (const f of formsOf(ans)) {
      if (!ix.exactN.has(f.n)) ix.exactN.set(f.n, ans);
      if (!ix.exactS.has(f.s)) ix.exactS.set(f.s, ans);
      if (f.key) { if (!ix.order.has(f.key)) ix.order.set(f.key, new Set()); ix.order.get(f.key).add(ans); }
      const L = f.s.length;
      if (!ix.byLen.has(L)) ix.byLen.set(L, []);
      ix.byLen.get(L).push({ ans, f, h: hist(f.s) });
      if (f.toks.length > 1) for (const t of f.toks) {
        if (!ix.tokens.has(t)) {
          ix.tokens.set(t, new Set());
          if (!ix.tokByLen.has(t.length)) ix.tokByLen.set(t.length, []);
          ix.tokByLen.get(t.length).push(t);
        }
        ix.tokens.get(t).add(ans);
      }
    }
  }
  INDEX.set(answers, ix);
  return ix;
}

// answers: [{ name, aliases?, ... }]. Returns the matched answer object or null.
// In order, the first rule that settles it wins:
//   1. exact (normalised; spaces ignored)        "the beatles" = "Beatles"
//   2. same words in another order or with filler words removed
//   3. spelling slips, scaled to length           "Portgual" = "Portugal"
//   4. part of a name, if only one answer has it  "Kenobi" = "Obi-Wan Kenobi"
// If two different answers are equally good at rules 2-4, nothing is guessed.
// strict: rule 1 only, for prompts where spelling is the point.
// The answers array is indexed on first use; do not change it afterwards.
export function matchAnswer(input, answers, { strict = false } = {}) {
  const q = normalize(input);
  if (!q) return null;
  const qs = squash(q), qt = tokens(q), qkey = orderKey(qt);
  const ix = indexOf(answers);

  const exact = ix.exactN.get(q) || ix.exactS.get(qs);
  if (exact) return exact;
  if (strict) return null;

  // 2. word order / filler words
  const same = qkey && ix.order.get(qkey);
  if (same) return same.size === 1 ? [...same][0] : null;

  // 3. spelling slips: only names of similar length and similar letters are compared in full
  let best = null, bestDist = Infinity, tie = false;
  const qh = hist(qs), qtol = tolerance(qs.length);
  for (let L = qs.length - qtol; L <= qs.length + qtol; L++) {
    for (const e of ix.byLen.get(L) || []) {
      const tol = Math.min(tolerance(L), qtol);
      if (tol === 0 || Math.abs(L - qs.length) > tol || histGap(qh, e.h) > 2 * tol) continue;
      const dist = editDistance(qs, e.f.s, tol);
      if (dist <= tol) {
        if (dist < bestDist) { best = e.ans; bestDist = dist; tie = false; }
        else if (dist === bestDist && best !== e.ans) tie = true;
      }
    }
  }
  if (best) return tie ? null : best;

  // 4. part of a name: every typed word (bar filler) appears in the answer, which has more
  //    words than were typed, and at least one typed word is distinctive. A typed word of five
  //    letters or more may carry one slip of its own.
  const want = qt.filter((t) => !FILLER.has(t));
  if (!want.length || !want.some((t) => t.length >= 3 && !GENERIC.has(t))) return null;
  const near = (t) => { // answers having a word equal or close to t
    const out = new Set(ix.tokens.get(t) || []);
    if (t.length >= 5) for (let L = t.length - 1; L <= t.length + 1; L++) {
      if (L < 5) continue;
      for (const u of ix.tokByLen.get(L) || []) if (u !== t && editDistance(t, u, 1) <= 1) ix.tokens.get(u).forEach((a) => out.add(a));
    }
    return out;
  };
  let cands = null;
  for (const t of want) {
    const s = near(t);
    cands = cands ? new Set([...cands].filter((a) => s.has(a))) : s;
    if (!cands.size) return null;
  }
  const tokMatch = (t, toks) => toks.some((u) => u === t || (t.length >= 5 && u.length >= 5 && editDistance(t, u, 1) <= 1));
  const hits = [...cands].filter((ans) => formsOf(ans).some((f) => f.toks.length > want.length && want.every((t) => tokMatch(t, f.toks))));
  return hits.length === 1 ? hits[0] : null;
}

// Every known name in this game (all prompts' answers plus the data file's vocab). A typed
// answer closer to one of these than to anything on the prompt's list is rejected, so a
// near-miss like "Australia" can never be fuzzy-matched to "Austria".
export function buildUniverse(data) {
  const seen = new Set(), out = [];
  const add = (e) => {
    const k = normalize(e.name);
    if (seen.has(k)) return;
    seen.add(k);
    const u = { name: e.name, aliases: e.aliases || [], decoy: true };
    formsOf(u); // prepare now, while the intro screen is up, not on the first guess
    out.push(u);
  };
  data.prompts.forEach((p) => p.answers.forEach(add));
  (data.vocab || []).forEach((v) => add(typeof v === 'string' ? { name: v } : Array.isArray(v) ? { name: v[0], aliases: v.slice(1) } : v));
  return out;
}

// The decoys for one prompt's answer list, worked out once per list.
const DECOYS = new WeakMap();
function poolFor(answers, universe) {
  let pool = DECOYS.get(answers);
  if (!pool || pool.universe !== universe) {
    const names = new Set(answers.map((a) => normalize(a.name)));
    pool = { universe, list: [...answers, ...universe.filter((u) => !names.has(normalize(u.name)))] };
    DECOYS.set(answers, pool);
  }
  return pool;
}
export function judge(text, answers, universe, strict) {
  const hit = matchAnswer(text, poolFor(answers, universe).list, { strict });
  return hit && !hit.decoy ? hit : null;
}
// Do the one-time work for a prompt ahead of the first guess.
export function prepareJudge(answers, universe) { indexOf(poolFor(answers, universe).list); }
