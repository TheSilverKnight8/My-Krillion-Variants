// Checks matching rules and data integrity. Prints prompt ids only on failure (no answers).
// Usage: node tools/test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { normalize, matchAnswer, buildUniverse, judge } from '../js/match.js';
import { GAMES, TIERS } from '../js/config.js';
import { todayKey, promptsForDay, answersForDay } from '../js/daily.js';

const root = new URL('..', import.meta.url).pathname;
let failed = 0, passed = 0;
const t = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.error(`FAIL ${name}: ${e.message}`); } };

// ---- matching ---------------------------------------------------------------
const A = (...n) => n.map((x) => (Array.isArray(x) ? { name: x[0], aliases: x.slice(1) } : { name: x }));
t('normalize strips accents, okina, articles', () => {
  assert.equal(normalize('Hawaiʻi'), 'hawaii');
  assert.equal(normalize('The Mandalorian'), 'mandalorian');
  assert.equal(normalize('Curaçao'), 'curacao');
});
t('typos within tolerance match', () => assert.equal(matchAnswer('Portgual', A('Portugal'))?.name, 'Portugal'));
t('short words need exact spelling', () => assert.equal(matchAnswer('Iron', A('Iran')), null));
t('aliases match', () => assert.equal(matchAnswer('UK', A(['United Kingdom', 'UK']))?.name, 'United Kingdom'));
t('spaces ignored', () => assert.equal(matchAnswer('north macedonia', A('NorthMacedonia'))?.name, 'NorthMacedonia'));
t('ties are not guessed', () => assert.equal(matchAnswer('Mali', A('Malta', 'Malawi')), null));
t('strict allows exact only', () => assert.equal(matchAnswer('recieve', A('receive'), { strict: true }), null));
t('decoy beats fuzzy match', () => {
  const data = { prompts: [{ answers: A('Austria') }], vocab: ['Australia'] };
  assert.equal(judge('Australia', A('Austria'), buildUniverse(data), false), null);
  assert.equal(judge('Austira', A('Austria'), buildUniverse(data), false)?.name, 'Austria');
});
t('answers added later apply only from their date', () => {
  const p = { answers: [{ name: 'X', tier: 0 }, { name: 'Y', tier: 4, since: '2030-01-02' }] };
  assert.equal(answersForDay(p, '2030-01-01').length, 1);
  assert.equal(answersForDay(p, '2030-01-02').length, 2);
});

t('word order and filler words', () => {
  assert.equal(matchAnswer('Skywalker Luke', A('Luke Skywalker', 'Anakin Skywalker'))?.name, 'Luke Skywalker');
  assert.equal(matchAnswer('Bosnia Herzegovina', A('Bosnia and Herzegovina'))?.name, 'Bosnia and Herzegovina');
});
t('part of a name when only one answer has it', () => {
  assert.equal(matchAnswer('Kenobi', A('Obi-Wan Kenobi', 'Yoda'))?.name, 'Obi-Wan Kenobi');
  assert.equal(matchAnswer('Kenoby', A('Obi-Wan Kenobi', 'Yoda'))?.name, 'Obi-Wan Kenobi');
  assert.equal(matchAnswer('Hanauma', A('Hanauma Bay', 'Waikiki Beach'))?.name, 'Hanauma Bay');
});
t('part of a name shared by two answers is not guessed', () => assert.equal(matchAnswer('Skywalker', A('Luke Skywalker', 'Anakin Skywalker')), null));
t('generic words alone do not match', () => {
  assert.equal(matchAnswer('beach', A('Waikiki Beach')), null);
  assert.equal(matchAnswer('Darth', A('Darth Bane')), null);
});
t('part of a name that belongs to a decoy is rejected', () => {
  const data = { prompts: [{ answers: A('Serbia') }], vocab: ['Papua New Guinea'] };
  assert.equal(judge('Guinea', A('Serbia'), buildUniverse(data), false), null);
});
t('strict ignores the new rules', () => assert.equal(matchAnswer('Kenobi', A('Obi-Wan Kenobi'), { strict: true }), null));

// ---- data -------------------------------------------------------------------
for (const g of GAMES) {
  const file = `${root}data/${g.id}/prompts.json`;
  t(`${g.id}: data file exists`, () => assert.ok(fs.existsSync(file)));
  if (!fs.existsSync(file)) continue;
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sf = `${root}data/${g.id}/schedule.json`;
  const sched = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : { days: {} };
  const ids = new Set();
  for (const p of data.prompts) {
    t(`${g.id}/${p.id}: unique id`, () => { assert.ok(!ids.has(p.id)); ids.add(p.id); });
    t(`${g.id}/${p.id}: has answers`, () => assert.ok(p.answers.length > 0));
    t(`${g.id}/${p.id}: valid tiers`, () => assert.ok(p.answers.every((a) => Number.isInteger(a.tier) && TIERS[a.tier])));
    t(`${g.id}/${p.id}: has a common answer`, () => assert.ok(p.answers.some((a) => a.tier === 0)));
    t(`${g.id}/${p.id}: no duplicate names`, () => {
      const seen = new Set();
      for (const a of p.answers) { const k = normalize(a.name).replace(/ /g, ''); assert.ok(!seen.has(k), 'duplicate'); seen.add(k); }
    });
    t(`${g.id}/${p.id}: every answer matches itself`, () => {
      // matchAnswer returns the first answer with an exact (normalised, space-free) form, and the
      // prompt's answers are checked before any decoy, so it is enough that no earlier answer
      // owns this answer's name as one of its forms
      const first = new Map();
      for (const a of p.answers) for (const f of [a.name, ...(a.aliases || [])]) { const k = normalize(f).replace(/ /g, ''); if (!first.has(k)) first.set(k, a); }
      const bad = p.answers.filter((a) => first.get(normalize(a.name).replace(/ /g, '')) !== a);
      assert.equal(bad.length, 0, `${bad.length} answers do not match their own name`);
    });
  }
  if (data.prompts.length >= g.prompts) {
    t(`${g.id}: schedule only names known prompts`, () => assert.ok(Object.values(sched.days).flat().every((id) => ids.has(id))));
    t(`${g.id}: today's game is complete`, () => {
      const day = promptsForDay(g.id, data.prompts, sched, todayKey(), g.prompts);
      assert.equal(new Set(day.map((p) => p.id)).size, g.prompts);
    });
  }
}

console.error(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
