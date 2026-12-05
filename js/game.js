import { TIERS, SECONDS_PER_PROMPT } from './config.js';
import { THEMES } from './themes.js';
import { spriteURL } from './sprites.js';
import { todayKey, promptsForDay, answersForDay } from './daily.js';
import { buildUniverse, judge } from './match.js';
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
  const storeKey = `variants:${game.id}:${key}`;
  const saved = localStorage.getItem(storeKey);
  if (saved) return results(game, root, prompts, JSON.parse(saved), key);

  root.innerHTML = header(game) + `<div class="box center">
      <h2>${esc(key)}</h2>
      <p>${prompts.length} prompts. ${SECONDS_PER_PROMPT} seconds each. One answer per prompt.</p>
      <p>Any correct answer scores. Rarer answers score more.</p>
      <p class="muted">Spelling is forgiving.</p>
      <button class="btn" id="go">Start</button></div>`;
  root.querySelector('#go').onclick = () => run(game, root, prompts, key, storeKey, my);
}

function run(game, root, prompts, key, storeKey, my) {
  const picks = [];
  let i = 0;
  const next = () => {
    if (my !== session) return;
    if (i >= prompts.length) {
      const total = picks.reduce((s, p) => s + p.points, 0);
      const record = { total, picks };
      localStorage.setItem(storeKey, JSON.stringify(record));
      updateStats(game.id, key, total);
      return results(game, root, prompts, record, key);
    }
    ask(game, root, prompts, i, key, my, (pick) => { picks.push(pick); i++; feedback(root, game, pick, next, my); });
  };
  next();
}

function ask(game, root, prompts, i, key, my, done) {
  const p = prompts[i];
  const bars = prompts.map((_, j) => `<span class="${j < i ? 'on' : j === i ? 'now' : ''}"></span>`).join('');
  root.innerHTML = header(game) + `<div class="box">
    <div class="progress">${bars}</div>
    <div class="row" style="justify-content:space-between"><span class="pixel" style="font-size:10px">PROMPT ${i + 1}/${prompts.length}</span><span class="secs" id="secs">${SECONDS_PER_PROMPT}</span></div>
    <p class="prompt">${esc(p.text)}</p>
    <div class="timer" id="timer"><div></div></div>
    <form id="f" autocomplete="off"><input class="answer" id="a" maxlength="80" autocapitalize="off" spellcheck="false" placeholder="Type your answer">
    <div class="row" style="margin-top:12px"><button class="btn" type="submit">Submit</button></div></form></div>`;
  const input = root.querySelector('#a'), bar = root.querySelector('#timer div'), secs = root.querySelector('#secs'), timer = root.querySelector('#timer');
  input.focus();
  const t0 = performance.now();
  let finished = false;
  const finish = () => {
    if (finished) return; finished = true;
    clearInterval(iv);
    const text = input.value.trim();
    const ms = Math.round(performance.now() - t0);
    const hit = text ? judge(text, answersForDay(p, key), universe, !!p.strict) : null;
    const pick = { id: p.id, input: text, answer: hit ? hit.name : null, tier: hit ? hit.tier : null, points: hit ? TIERS[hit.tier].points : 0 };
    if (text) logAnswer({ game: game.id, date: key, promptId: p.id, input: text, matched: pick.answer, tier: pick.tier, ms });
    done(pick);
  };
  const iv = setInterval(() => {
    if (my !== session) { clearInterval(iv); return; }
    const left = Math.max(0, SECONDS_PER_PROMPT - (performance.now() - t0) / 1000);
    bar.style.width = (left / SECONDS_PER_PROMPT * 100) + '%';
    secs.textContent = Math.ceil(left);
    timer.classList.toggle('low', left < 6);
    if (left <= 0) finish();
  }, 100);
  root.querySelector('#f').onsubmit = (e) => { e.preventDefault(); if (input.value.trim()) finish(); };
}

function badge(pick) {
  return pick.answer ? `<span class="tier t${pick.tier}">${esc(TIERS[pick.tier].name)}</span>` : `<span class="tier miss">${pick.input ? 'Not on the list' : 'No answer'}</span>`;
}

function feedback(root, game, pick, next, my) {
  root.innerHTML = header(game) + `<div class="box feedback">
    <div>${pick.input ? esc(pick.input) : '&nbsp;'}</div>
    ${pick.answer && pick.answer.toLowerCase() !== pick.input.toLowerCase() ? `<div class="muted">counted as ${esc(pick.answer)}</div>` : ''}
    <div class="pts">+${pick.points}</div>${badge(pick)}
    <div style="margin-top:18px"><button class="btn" id="n">Next</button></div></div>`;
  let moved = false;
  const go = () => { if (!moved && my === session) { moved = true; next(); } };
  root.querySelector('#n').onclick = go;
  root.querySelector('#n').focus();
  setTimeout(go, 2200);
}

function updateStats(id, key, total) {
  const k = `variants:${id}:stats`;
  const s = JSON.parse(localStorage.getItem(k) || '{"played":0,"best":0,"sum":0,"streak":0,"last":null}');
  const yesterday = new Date(Date.parse(key + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
  s.streak = s.last === yesterday ? s.streak + 1 : 1;
  s.played++; s.sum += total; s.best = Math.max(s.best, total); s.last = key;
  localStorage.setItem(k, JSON.stringify(s));
}

function results(game, root, prompts, record, key) {
  const byId = new Map(prompts.map((p) => [p.id, p]));
  const max = prompts.length * TIERS[TIERS.length - 1].points;
  const stats = JSON.parse(localStorage.getItem(`variants:${game.id}:stats`) || 'null');
  const rows = record.picks.map((pick, n) => {
    const p = byId.get(pick.id);
    if (!p) return '';
    const list = answersForDay(p, key);
    const common = list.filter((a) => a.tier === 0).map((a) => a.name);
    const rare = list.filter((a) => a.tier >= 4).map((a) => a.name);
    return `<div class="res"><div class="q">${n + 1}. ${esc(p.text)}</div>
      <div class="mine"><span>${pick.input ? esc(pick.answer || pick.input) : '—'}</span>${badge(pick)}<span class="pixel" style="font-size:11px">+${pick.points}</span></div>
      <details><summary>${list.length} accepted answers</summary>
        <div class="muted">Most common</div><div class="chips">${common.map((a) => `<span>${esc(a)}</span>`).join('')}</div>
        <div class="muted" style="margin-top:6px">Rarest</div><div class="chips">${rare.slice(0, 15).map((a) => `<span>${esc(a)}</span>`).join('')}</div>
      </details></div>`;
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
  root.querySelector('#share').onclick = async () => {
    try { if (navigator.share) await navigator.share({ text: share }); else { await navigator.clipboard.writeText(share); toast('Copied'); } }
    catch { toast('Could not share'); }
  };
}

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 1600);
}
