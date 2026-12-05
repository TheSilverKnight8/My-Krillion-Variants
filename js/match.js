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
  return 3;
}

const squash = (s) => s.replace(/ /g, '');

// answers: [{ name, aliases?, ... }]. Returns the matched answer object or null.
// strict: exact (normalized) match only, for prompts where spelling is the point.
export function matchAnswer(input, answers, { strict = false } = {}) {
  const q = normalize(input);
  if (!q) return null;
  const qs = squash(q);
  let best = null, bestDist = Infinity, tie = false;
  for (const ans of answers) {
    for (const form of [ans.name, ...(ans.aliases || [])]) {
      const f = normalize(form);
      if (f === q || squash(f) === qs) return ans;
      if (strict) continue;
      const tol = Math.min(tolerance(f.length), tolerance(qs.length));
      if (tol === 0) continue;
      const dist = editDistance(qs, squash(f), tol);
      if (dist <= tol) {
        if (dist < bestDist) { best = ans; bestDist = dist; tie = false; }
        else if (dist === bestDist && best !== ans) tie = true;
      }
    }
  }
  return tie ? null : best; // ambiguous near-misses are not guessed
}

// Every known name in this game (all prompts' answers plus the data file's vocab). A typed
// answer closer to one of these than to anything on the prompt's list is rejected, so a
// near-miss like "Australia" can never be fuzzy-matched to "Austria".
export function buildUniverse(data) {
  const seen = new Set(), out = [];
  const add = (e) => { const k = normalize(e.name); if (!seen.has(k)) { seen.add(k); out.push({ name: e.name, aliases: e.aliases || [], decoy: true }); } };
  data.prompts.forEach((p) => p.answers.forEach(add));
  (data.vocab || []).forEach((v) => add(typeof v === 'string' ? { name: v } : Array.isArray(v) ? { name: v[0], aliases: v.slice(1) } : v));
  return out;
}

export function judge(text, answers, universe, strict) {
  const names = new Set(answers.map((a) => normalize(a.name)));
  const decoys = universe.filter((u) => !names.has(normalize(u.name)));
  const hit = matchAnswer(text, [...answers, ...decoys], { strict });
  return hit && !hit.decoy ? hit : null;
}
