// Generates tools/seeds/english.json: word-convention prompts computed from the ENABLE word list
// (public domain), ranked by spoken-English frequency (FrequencyWords, MIT, from OpenSubtitles),
// plus the hand-written prompts in tools/seeds/english-hand.json.
import fs from 'node:fs';

const CACHE = new URL('./cache/', import.meta.url).pathname;
fs.mkdirSync(CACHE, { recursive: true });
async function fetchText(url, file) {
  const f = CACHE + file;
  if (!fs.existsSync(f)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' ' + r.status);
    fs.writeFileSync(f, await r.text());
  }
  return fs.readFileSync(f, 'utf8');
}
const words = (await fetchText('https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt', 'enable1.txt')).split(/\s+/).filter(Boolean);
const freqRank = new Map((await fetchText('https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt', 'en_50k.txt'))
  .split('\n').map((l, i) => [l.split(' ')[0], i]));
const dict = new Set(words);

// Words never shown or accepted, so results screens stay clean.
const BLOCK = /^(fuck|shit|cunt|nigg|fag|bitch|whore|slut|twat|wank|dick|cock|pussy|rape|spic|kike|chink|gook|retard|tits?$|piss|crap|damn|sex)/;
const ok = (w) => !BLOCK.test(w);
const rank = (w) => freqRank.has(w) ? freqRank.get(w) : 1e6 + w.length;
const list = (pred, max = 4000) => words.filter((w) => ok(w) && pred(w)).sort((a, b) => rank(a) - rank(b)).slice(0, max);

const P = [];
const add = (id, text, answers, opts = {}) => {
  if (answers.length < 5) throw new Error(id + ' too few answers');
  P.push({ id: 'en-' + id, cat: 'conventions', text, strict: true, answers: answers.map((w) => typeof w === 'string' ? w : w), ...opts });
};
const rev = (w) => [...w].reverse().join('');

add('palindrome', 'Name a palindrome (a word spelled the same backward).', list((w) => w.length >= 3 && w === rev(w)));
add('semordnilap', 'Name a word that spells a different word backward (like "stressed" and "desserts").', list((w) => w.length >= 4 && w !== rev(w) && dict.has(rev(w)) && freqRank.has(w)));
add('kn', 'Name a word that starts with a silent K (like "knee").', list((w) => w.startsWith('kn')));
add('ps', 'Name a word that starts with a silent P (like "psychology").', list((w) => /^p[stn]/.test(w) && !/^pn?e/.test(w.slice(1)) && /^(ps|pt|pn)/.test(w)));
add('q-no-u', 'Name a word with a Q that is not followed by a U.', list((w) => /q(?!u)/.test(w)));
add('vowels', 'Name a word that contains all five vowels (A, E, I, O and U).', list((w) => /a/.test(w) && /e/.test(w) && /i/.test(w) && /o/.test(w) && /u/.test(w), 1500));
add('vowels-order', 'Name a word with all five vowels in order: A, E, I, O, U.', list((w) => /^[^aeiou]*a[^aeiou]*e[^aeiou]*i[^aeiou]*o[^aeiou]*u[^aeiou]*$/.test(w)));
add('no-vowels', 'Name a word with no A, E, I, O or U.', list((w) => w.length >= 2 && !/[aeiou]/.test(w)));
add('top-row', 'Name a word of 5+ letters you can type using only the top row of the keyboard (QWERTYUIOP).', list((w) => w.length >= 5 && /^[qwertyuiop]+$/.test(w)));
add('ough', 'Name a word that ends in "-ough".', list((w) => w.endsWith('ough')));
add('x-start', 'Name a word that starts with X.', list((w) => w.startsWith('x')));
add('ology', 'Name a word that ends in "-ology".', list((w) => w.endsWith('ology'), 1500));
add('zz', 'Name a word that contains a double Z.', list((w) => w.includes('zz'), 1500));
add('ends-x3', 'Name a three-letter word that ends in X.', list((w) => w.length === 3 && w.endsWith('x')));
add('double-double', 'Name a word with two sets of double letters in a row (like "balloon" has "ll" then "oo").', list((w) => /(.)\1(.)\2/.test(w), 1500));

const hand = JSON.parse(fs.readFileSync(new URL('./seeds/english-hand.json', import.meta.url), 'utf8'));
const seed = { game: 'english', proxyWeight: 0, prompts: [...P, ...hand.prompts] };
fs.writeFileSync(new URL('./seeds/english.json', import.meta.url), JSON.stringify(seed) + '\n');
for (const p of P) console.error(p.id.padEnd(20), p.answers.length);
