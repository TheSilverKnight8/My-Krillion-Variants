import { GAMES, TIERS, SECONDS_PER_PROMPT } from './config.js';
import { THEMES, startScene } from './themes.js';
import { spriteURL } from './sprites.js';
import { todayKey } from './daily.js';
import { playGame } from './game.js';

const app = document.getElementById('app');
const canvas = document.getElementById('scene');

export function applyTheme(id) {
  const t = THEMES[id] || THEMES.home;
  for (const [k, v] of Object.entries(t.vars)) document.documentElement.style.setProperty('--' + k, v);
  startScene(id, canvas);
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function home() {
  applyTheme('home');
  document.title = 'Daily Deep Cuts';
  const key = todayKey();
  const cards = GAMES.map((g) => {
    const t = THEMES[g.id].vars;
    const done = localStorage.getItem(`variants:${g.id}:${key}`);
    const score = done ? JSON.parse(done).total : null;
    return `<a class="card" href="#/${g.id}" style="background:${t.panel};color:${t.ink};border-color:${t.border}">
      <img class="sprite" src="${spriteURL(THEMES[g.id].icon, 3)}" alt="">
      <span class="name">${esc(g.name)}</span>
      <span>${esc(g.tagline)}</span>
      <span class="done" style="color:${t.accent}">${score === null ? 'PLAY TODAY' : 'TODAY: ' + score}</span>
    </a>`;
  }).join('');
  app.innerHTML = `
    <div class="center"><h1 style="color:#faeeda;text-shadow:4px 4px 0 #e03a2b">DAILY<br>DEEP CUTS</h1>
    <p>Seven daily trivia games. ${GAMES[0].prompts} prompts, ${SECONDS_PER_PROMPT} seconds each.<br>Any right answer counts; the rarer it is, the more it scores.</p></div>
    <div class="grid">${cards}</div>
    <div class="box"><h3>RARITY</h3><div class="legend">${TIERS.map((t, i) => `<span class="tier t${i}">${esc(t.name)} ${t.points}</span>`).join('')}</div>
    <p class="muted">New games every day at midnight, Hawaii time. ${esc(key)}</p>
    <p class="muted"><a href="#" id="export">Download answer log</a> (for tools/process-rejects.mjs --file)</p></div>`;
  app.querySelector('#export').onclick = (e) => {
    e.preventDefault();
    const blob = new Blob([localStorage.getItem('variants:log') || '[]'], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `answer-log-${key}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}

function route() {
  const id = location.hash.replace(/^#\/?/, '');
  const game = GAMES.find((g) => g.id === id);
  window.scrollTo(0, 0);
  if (game) { applyTheme(game.id); playGame(game, app); }
  else home();
}

addEventListener('hashchange', route);
route();
