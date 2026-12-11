import { TIERS, SECONDS_PER_PROMPT } from './config.js';
import { THEMES } from './themes.js';
import { spriteURL } from './sprites.js';
import { todayKey, promptsForDay, answersForDay } from './daily.js';
import { buildUniverse, judge, prepareJudge, normalize } from './match.js';
import { logAnswer } from './log.js';
import { esc } from './app.js';

let session = 0; // bumps on every navigation so stale timers stop
let universe = [];

async function loadJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
}

function header(game) {
  return `<div class="top"><a class="back" href="#/">&lt; ALL</a>
    <img class="sprite" src="${spriteURL(THEMES[game.id].icon, 3)}" alt="">
    <h1>${esc(game.name)}</h1></div>`;
}

export async function playGame(game, root) {
  const my = ++session;
  document.title = game.name + ' · Daily Deep Cuts';
  root.innerHTML = header(game) + `<div class="box">Loading…</div>`;
  const key = todayKey();
  let data, schedule = null;
  try {
    data = await loadJSON(`data/${game.id}/prompts.json`);
    try { schedule = await loadJSON(`data/${game.id}/schedule.json`); } catch {}
  } catch (e) {
    root.innerHTML = header(game) + `<div class="box">Could not load this game's data.</div>`;
    return;
  }
  if (my !== session) return;
  const pool = data.prompts.filter((p) => p.answers && p.answers.length);
  if (pool.length < game.prompts) {
    root.innerHTML = header(game) + `<div class="box"><h2>COMING SOON</h2><p>${esc(data.note || 'This game has no prompts yet.')}</p></div>`;
    return;
  }
  const prompts = promptsForDay(game.id, pool, schedule, key, game.prompts);
  universe = buildUniverse(data);
  // each prompt's answers as of today, one array per prompt, prepared for matching in the background
  const lists = new Map(prompts.map((p) => [p.id, answersForDay(p, key)]));
  prompts.forEach((p, n) => setTimeout(() => { if (my === session) prepareJudge(lists.get(p.id), universe); }, 50 + n * 30));
  const storeKey = `variants:${game.id}:${key}`;
  const saved = localStorage.getItem(storeKey);
  if (saved) return results(game, root, prompts, JSON.parse(saved), key, lists);

  root.innerHTML = header(game) + `<div class="box center">
      <h2>${esc(key)}</h2>
      <p>${prompts.length} prompts. ${SECONDS_PER_PROMPT} seconds each. One answer per prompt.</p>
      <p>Any correct answer scores. Rarer answers score more.</p>
      <p class="muted">Spelling is forgiving.</p>
      <button class="btn" id="go">Start</button></div>`;
  root.querySelector('#go').onclick = () => run(game, root, prompts, key, storeKey, my, lists);
}

function run(game, root, prompts, key, storeKey, my, lists) {
  const picks = [];
  let i = 0;
  const next = () => {
    if (my !== session) return;
    if (i >= prompts.length) {
      const total = picks.reduce((s, p) => s + p.points, 0);
      const record = { total, picks };
      localStorage.setItem(storeKey, JSON.stringify(record));
      updateStats(game.id, key, total);
      return results(game, root, prompts, record, key, lists);
    }
    ask(game, root, prompts, i, key, my, lists, (pick) => { picks.push(pick); i++; feedback(root, game, pick, next, my); });
  };
  next();
}

function ask(game, root, prompts, i, key, my, lists, done) {
  const p = prompts[i];
  const bars = prompts.map((_, j) => `<span class="${j < i ? 'on' : j === i ? 'now' : ''}"></span>`).join('');
  root.innerHTML = header(game) + `<div class="box">
    <div class="progress">${bars}</div>
    <div class="row" style="justify-content:space-between"><span class="pixel" style="font-size:10px">PROMPT ${i + 1}/${prompts.length}</span><span class="secs" id="secs">${SECONDS_PER_PROMPT}</span></div>
    <p class="prompt">${esc(p.text)}</p>
    <div class="timer" id="timer"><div style="animation-duration:${SECONDS_PER_PROMPT}s"></div></div>
    <form id="f" autocomplete="off"><input class="answer" id="a" maxlength="80" autocapitalize="off" spellcheck="false" placeholder="Type your answer">
    <div class="row" style="margin-top:12px"><button class="btn" type="submit">Submit</button></div></form>
    <div class="chips tried" id="tried" aria-label="Guesses not on the list"></div></div>`;
  const input = root.querySelector('#a'), secs = root.querySelector('#secs'), timer = root.querySelector('#timer');
  const form = root.querySelector('#f'), triedBox = root.querySelector('#tried');
  input.focus();
  const t0 = performance.now();
  const tried = new Map(); // normalized wrong guess -> as typed
  let finished = false, last = '';
  const end = (pick) => { if (finished) return; finished = true; clearInterval(iv); done(pick); };
  const miss = () => ({ id: p.id, input: last, answer: null, tier: null, points: 0 });
  // Like Krillion: a guess that is not accepted only costs time; the first accepted answer ends the prompt.
  const guess = (text) => {
    const ms = Math.round(performance.now() - t0);
    const hit = judge(text, lists.get(p.id), universe, !!p.strict);
    const k = normalize(text);
    if (hit || !tried.has(k)) logAnswer({ game: game.id, date: key, promptId: p.id, input: text, matched: hit ? hit.name : null, tier: hit ? hit.tier : null, ms });
    if (hit) return end({ id: p.id, input: text, answer: hit.name, tier: hit.tier, points: TIERS[hit.tier].points });
    last = text;
    if (!tried.has(k)) {
      tried.set(k, text);
      const chip = document.createElement('span'); chip.textContent = text;
      triedBox.prepend(chip);
    }
    input.value = '';
    form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
  };
  // the bar drains smoothly by CSS animation; this only updates the seconds and ends the prompt
  const iv = setInterval(() => {
    if (my !== session) { clearInterval(iv); return; }
    const left = Math.max(0, SECONDS_PER_PROMPT - (performance.now() - t0) / 1000);
    secs.textContent = Math.ceil(left);
    timer.classList.toggle('low', left < 6);
    if (left <= 0) {
      const text = input.value.trim(); // whatever is still typed gets one last check
      if (text) guess(text);
      end(miss());
    }
  }, 200);
  form.onsubmit = (e) => { e.preventDefault(); const text = input.value.trim(); if (text && !finished) guess(text); };
}

function badge(pick) {
  return pick.answer ? `<span class="tier t${pick.tier}">${esc(TIERS[pick.tier].name)}</span>` : `<span class="tier miss">${pick.input ? 'Not on the list' : 'No answer'}</span>`;
}

// The answer sinks deeper the rarer it is, stops, then the points and tier appear.
const DIVE_DEPTH = 220; // px to the bottom of the dive, reached by the top tier
function feedback(root, game, pick, next, my) {
  root.innerHTML = header(game) + `<div class="box feedback">
    <div class="dive"><div class="diver">${pick.input ? esc(pick.input) : '&nbsp;'}</div></div>
    <div class="info">
      ${pick.answer && pick.answer.toLowerCase() !== pick.input.toLowerCase() ? `<div class="muted">counted as ${esc(pick.answer)}</div>` : ''}
      <div class="pts">+${pick.points}</div>${badge(pick)}
    </div>
    <div style="margin-top:18px"><button class="btn" id="n">Next</button></div></div>`;
  let moved = false;
  const go = () => { if (!moved && my === session) { moved = true; next(); } };
  root.querySelector('#n').onclick = go;
  root.querySelector('#n').focus();
  const diver = root.querySelector('.diver'), info = root.querySelector('.info');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const steps = pick.answer ? pick.tier + 1 : 0; // a miss stays at the surface
  const ms = still ? 0 : steps * 320;
  let shown = false;
  const show = () => { if (shown) return; shown = true; info.classList.add('on'); setTimeout(go, 2200); };
  if (!ms) return show();
  diver.style.transitionDuration = ms + 'ms';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    diver.style.transform = `translate(-50%, ${Math.round(steps / TIERS.length * DIVE_DEPTH)}px)`;
  }));
  diver.addEventListener('transitionend', () => setTimeout(show, 250), { once: true });
  setTimeout(show, ms + 600); // in case the transition never reports its end
}

function updateStats(id, key, total) {
  const k = `variants:${id}:stats`;
  const s = JSON.parse(localStorage.getItem(k) || '{"played":0,"best":0,"sum":0,"streak":0,"last":null}');
  const yesterday = new Date(Date.parse(key + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
  s.streak = s.last === yesterday ? s.streak + 1 : 1;
  s.played++; s.sum += total; s.best = Math.max(s.best, total); s.last = key;
  localStorage.setItem(k, JSON.stringify(s));
}

// Every accepted answer, grouped by tier. Built only when a prompt's list is opened,
// since some lists have thousands of answers.
const SHOW = 80; // answers shown per tier before a "show all" button
function answerList(list, mine) {
  const byTier = TIERS.map(() => []);
  for (const a of list) byTier[a.tier]?.push(a.name);
  return byTier.map((names, t) => {
    if (!names.length) return `<div class="tierrow"><span class="tier t${t}">${esc(TIERS[t].name)}</span> <span class="muted">none</span></div>`;
    names.sort((x, y) => x.localeCompare(y));
    const chip = (n) => `<span${n === mine ? ' class="you"' : ''}>${esc(n)}</span>`;
    const more = names.length > SHOW ? `<button class="more" data-tier="${t}">Show all ${names.length}</button>` : '';
    return `<div class="tierrow"><span class="tier t${t}">${esc(TIERS[t].name)}</span> <span class="muted">${names.length}</span>
      <div class="chips" data-tier="${t}">${names.slice(0, SHOW).map(chip).join('')}</div>${more}</div>`;
  }).join('');
}

function results(game, root, prompts, record, key, lists) {
  const byId = new Map(prompts.map((p) => [p.id, p]));
  const max = prompts.length * TIERS[TIERS.length - 1].points;
  const stats = JSON.parse(localStorage.getItem(`variants:${game.id}:stats`) || 'null');
  const listOf = (p) => lists?.get(p.id) || answersForDay(p, key);
  const rows = record.picks.map((pick, n) => {
    const p = byId.get(pick.id);
    if (!p) return '';
    return `<div class="res"><div class="q">${n + 1}. ${esc(p.text)}</div>
      <div class="mine"><span>${pick.input ? esc(pick.answer || pick.input) : '—'}</span>${badge(pick)}<span class="pixel" style="font-size:11px">+${pick.points}</span></div>
      <details data-n="${n}"><summary>${listOf(p).length} accepted answers, by tier</summary><div class="tiers"></div></details></div>`;
  }).join('');
  const grid = record.picks.map((p) => p.answer ? ['⬜', '🟩', '🟦', '🟪', '🟧', '🟨'][p.tier] : '⬛').join('');
  const share = `${game.name} ${key}\n${grid} ${record.total}/${max}`;
  root.innerHTML = header(game) + `<div class="box">
      <h2 class="center">${esc(key)}</h2>
      <div class="score">${record.total}</div><p class="center muted">out of ${max}</p>
      ${stats ? `<p class="center">Played ${stats.played} · Best ${stats.best} · Streak ${stats.streak}</p>` : ''}
      <div class="row" style="justify-content:center"><button class="btn" id="share">Share</button><a class="btn secondary" href="#/">Other games</a></div>
    </div><div class="box">${rows}</div>
    <p class="center">Next game at midnight, Hawaii time.</p>`;
  root.querySelectorAll('details[data-n]').forEach((d) => d.addEventListener('toggle', () => {
    const box = d.querySelector('.tiers');
    if (!d.open || box.childElementCount) return;
    const pick = record.picks[d.dataset.n], list = listOf(byId.get(pick.id));
    box.innerHTML = answerList(list, pick.answer);
    box.addEventListener('click', (e) => {
      const btn = e.target.closest('button.more');
      if (!btn) return;
      const t = Number(btn.dataset.tier);
      const names = list.filter((a) => a.tier === t).map((a) => a.name).sort((x, y) => x.localeCompare(y));
      box.querySelector(`.chips[data-tier="${t}"]`).innerHTML = names.map((n) => `<span${n === pick.answer ? ' class="you"' : ''}>${esc(n)}</span>`).join('');
      btn.remove();
    });
  }));
  root.querySelector('#share').onclick = async () => {
    try { if (navigator.share) await navigator.share({ text: share }); else { await navigator.clipboard.writeText(share); toast('Copied'); } }
    catch { toast('Could not share'); }
  };
}

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 1600);
}
