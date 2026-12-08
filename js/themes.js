// Per-game colors, icons and pixel background scenes.
import { drawSprite, spriteSize } from './sprites.js';

// CSS variables for each mode. bg = page, panel = cards, ink = text on panel,
// accent = buttons/timer, accent2 = highlights, onbg = text drawn over the background.
export const THEMES = {
  home:      { icon: 'star',     vars: { bg: '#002657', panel: '#faeeda', ink: '#002657', accent: '#e03a2b', accent2: '#002657', onbg: '#faeeda', border: '#001634' } },
  hawaii:    { icon: 'hibiscus', vars: { bg: '#3fc1c9', panel: '#fff6e0', ink: '#1d3557', accent: '#ff4f79', accent2: '#ff9f1c', onbg: '#1d3557', border: '#1d3557' } },
  smash:     { icon: 'fist',     vars: { bg: '#14121f', panel: '#1f1b33', ink: '#ffffff', accent: '#ff3ea5', accent2: '#2de2e6', onbg: '#ffffff', border: '#ffd23f' } },
  europe:    { icon: 'castle',   vars: { bg: '#23356b', panel: '#e9dcc0', ink: '#2b2622', accent: '#23356b', accent2: '#6e1f2a', onbg: '#e9dcc0', border: '#c9a646' } },
  english:   { icon: 'book',     vars: { bg: '#1e2a3a', panel: '#f3ead3', ink: '#1e2a3a', accent: '#2f5d50', accent2: '#7a4a2a', onbg: '#f3ead3', border: '#5a3420' } },
  starwars:  { icon: 'planet',   vars: { bg: '#000000', panel: '#0b0b0b', ink: '#ffffff', accent: '#d4af37', accent2: '#ffffff', onbg: '#ffffff', border: '#d4af37' } },
  chemistry: { icon: 'flask',    vars: { bg: '#0f1c24', panel: '#16303b', ink: '#e8fbff', accent: '#2ec4b6', accent2: '#ffbf00', onbg: '#e8fbff', border: '#2ec4b6' } },
  kalani:    { icon: 'falcon',   vars: { bg: '#c8102e', panel: '#ffffff', ink: '#1a1a1a', accent: '#c8102e', accent2: '#1a1a1a', onbg: '#ffffff', border: '#1a1a1a' } },
};

// ---- background scenes (drawn at low resolution, scaled up with crisp pixels) ----

const rand = (seed) => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

function bands(ctx, w, h, colors, from = 0, to = h) {
  const step = (to - from) / colors.length;
  colors.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, Math.floor(from + i * step), w, Math.ceil(step) + 1); });
}

function stars(ctx, w, h, t, n, color, seed = 7, maxY = h) {
  const r = rand(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * w), y = Math.floor(r() * maxY), ph = r() * 6.28;
    if (Math.sin(t / 700 + ph) > -0.3) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); }
  }
}

const SCENES = {
  home(ctx, w, h, t) {
    ctx.fillStyle = '#002657'; ctx.fillRect(0, 0, w, h);
    stars(ctx, w, h, t, Math.floor(w * h / 120), '#faeeda', 3);
    // stepped red hills along the bottom
    for (let x = 0; x < w; x++) {
      const y = h - 10 - Math.round(4 * Math.sin(x / 9 + t / 2500) + 3 * Math.sin(x / 23));
      ctx.fillStyle = '#e03a2b'; ctx.fillRect(x, y, 1, h - y);
      ctx.fillStyle = '#faeeda'; ctx.fillRect(x, y, 1, 1);
    }
  },
  hawaii(ctx, w, h, t) {
    bands(ctx, w, h, ['#3fc1c9', '#5fd0d3', '#8fdfd5', '#ffd6a5', '#ffb86b'], 0, h * 0.55);
    // sun
    const sx = Math.floor(w * 0.72), sy = Math.floor(h * 0.42);
    ctx.fillStyle = '#ff9f1c';
    for (let dy = -7; dy <= 7; dy++) { const half = Math.floor(Math.sqrt(49 - dy * dy)); ctx.fillRect(sx - half, sy + dy, half * 2, 1); }
    // ocean with moving wave lines
    bands(ctx, w, h, ['#1f8a9a', '#1a7684', '#16626e'], h * 0.55, h * 0.8);
    ctx.fillStyle = '#ffffff';
    for (let row = 0; row < 4; row++) {
      const y = Math.floor(h * 0.57 + row * h * 0.06);
      for (let x = (Math.floor(t / 180) + row * 13) % 24 - 24; x < w; x += 24) ctx.fillRect(x, y, 6, 1);
    }
    // sand
    ctx.fillStyle = '#f6d58e'; ctx.fillRect(0, Math.floor(h * 0.8), w, h);
    ctx.fillStyle = '#e8c172';
    const r = rand(11); for (let i = 0; i < w; i += 3) ctx.fillRect(Math.floor(r() * w), Math.floor(h * 0.8 + r() * h * 0.2), 1, 1);
    const ph = spriteSize('palm').h;
    drawSprite(ctx, 'palm', 2, Math.floor(h * 0.86) - ph * 2, 2);
    drawSprite(ctx, 'palm', w - 34, Math.floor(h * 0.9) - ph * 2, 2, true);
    drawSprite(ctx, 'hibiscus', Math.floor(w * 0.3), Math.floor(h * 0.86), 1);
  },
  smash(ctx, w, h, t) {
    ctx.fillStyle = '#14121f'; ctx.fillRect(0, 0, w, h);
    const lights = ['#ff3ea5', '#2de2e6', '#ffd23f', '#7cff6b'];
    lights.forEach((c, i) => {
      const ox = Math.floor(w * (0.15 + i * 0.23)), sway = Math.round(14 * Math.sin(t / 1400 + i * 1.7));
      ctx.fillStyle = c; ctx.globalAlpha = 0.14;
      for (let y = 0; y < h * 0.8; y++) { const spread = Math.floor(y * 0.25); ctx.fillRect(ox + Math.round(sway * y / h) - spread, y, spread * 2 + 2, 1); }
      ctx.globalAlpha = 1;
    });
    // main stage and two floating platforms
    const sy = Math.floor(h * 0.78);
    ctx.fillStyle = '#3b3561'; ctx.fillRect(Math.floor(w * 0.12), sy, Math.floor(w * 0.76), 4);
    ctx.fillStyle = '#2de2e6'; ctx.fillRect(Math.floor(w * 0.12), sy, Math.floor(w * 0.76), 1);
    ctx.fillStyle = '#26213f';
    for (let y = sy + 4; y < h; y++) { const inset = Math.floor((y - sy) * 1.2); ctx.fillRect(Math.floor(w * 0.12) + inset, y, Math.max(0, Math.floor(w * 0.76) - inset * 2), 1); }
    const bob = Math.round(2 * Math.sin(t / 900));
    [[0.2, 0.55], [0.62, 0.55], [0.41, 0.4]].forEach(([fx, fy], i) => {
      ctx.fillStyle = lights[i]; ctx.fillRect(Math.floor(w * fx), Math.floor(h * fy) + (i % 2 ? bob : -bob), Math.floor(w * 0.18), 2);
    });
    stars(ctx, w, h, t, Math.floor(w * h / 300), '#ffd23f', 5, h * 0.5);
  },
  europe(ctx, w, h, t) {
    bands(ctx, w, h, ['#1b2a55', '#23356b', '#2e4380', '#3d5190', '#55609a'], 0, h * 0.7);
    // ring of twelve gold stars
    const cx = Math.floor(w * 0.5), cy = Math.floor(h * 0.3), R = Math.floor(Math.min(w, h) * 0.18);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + t / 30000;
      const x = cx + Math.round(R * Math.cos(a)) - 3, y = cy + Math.round(R * Math.sin(a)) - 3;
      ctx.globalAlpha = 0.55; drawSprite(ctx, 'star', x, y, 1); ctx.globalAlpha = 1;
    }
    // hills
    for (let x = 0; x < w; x++) {
      const y1 = Math.floor(h * 0.72 + 5 * Math.sin(x / 17));
      ctx.fillStyle = '#3f4a36'; ctx.fillRect(x, y1, 1, h - y1);
      const y2 = Math.floor(h * 0.82 + 4 * Math.sin(x / 11 + 2));
      ctx.fillStyle = '#2f3829'; ctx.fillRect(x, y2, 1, h - y2);
    }
    const ch = spriteSize('castle').h;
    drawSprite(ctx, 'castle', Math.floor(w * 0.08), Math.floor(h * 0.74) - ch * 2, 2);
    drawSprite(ctx, 'sword', Math.floor(w * 0.8), Math.floor(h * 0.84) - 12 * 2, 2);
  },
  english(ctx, w, h, t) {
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, 0, w, h);
    const spines = ['#7a4a2a', '#2f5d50', '#8c2f39', '#1e2a3a', '#b08d57', '#4b3f72', '#5a3420', '#d9c8a0'];
    const r = rand(21), shelfH = 26;
    for (let sy = 4; sy < h; sy += shelfH) {
      let x = 2;
      while (x < w - 2) {
        const bw = 3 + Math.floor(r() * 4), bh = 14 + Math.floor(r() * 8);
        ctx.fillStyle = spines[Math.floor(r() * spines.length)];
        ctx.fillRect(x, sy + shelfH - 4 - bh, bw, bh);
        ctx.fillStyle = '#c9a646'; if (r() > 0.5) ctx.fillRect(x, sy + shelfH - 4 - bh + 3, bw, 1);
        x += bw + (r() > 0.85 ? 3 : 1);
      }
      ctx.fillStyle = '#5a3420'; ctx.fillRect(0, sy + shelfH - 4, w, 3);
    }
    ctx.fillStyle = 'rgba(30,42,58,0.55)'; ctx.fillRect(0, 0, w, h);
    // candle glow, bottom right
    const fx = w - 18, fy = h - 22, flick = Math.round(Math.sin(t / 120) + Math.sin(t / 77));
    ctx.fillStyle = '#f3ead3'; ctx.fillRect(fx, fy, 4, 12);
    ctx.fillStyle = '#ffbf00'; ctx.fillRect(fx + 1, fy - 4 + flick * 0.5, 2, 3);
    ctx.fillStyle = '#fff2a8'; ctx.fillRect(fx + 1, fy - 2, 2, 1);
    drawSprite(ctx, 'quill', 6, h - 18, 1);
  },
  starwars(ctx, w, h, t) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    stars(ctx, w, h, t, Math.floor(w * h / 60), '#ffffff', 9);
    stars(ctx, w, h, t + 900, Math.floor(w * h / 400), '#d4af37', 13);
    drawSprite(ctx, 'planet', Math.floor(w * 0.78), Math.floor(h * 0.16), 2);
    const sx = ((t / 60) % (w + 40)) - 20;
    drawSprite(ctx, 'ship', Math.floor(sx), Math.floor(h * 0.7), 1);
  },
  chemistry(ctx, w, h, t) {
    ctx.fillStyle = '#0f1c24'; ctx.fillRect(0, 0, w, h);
    // the shape of the periodic table, as faint tiles
    const layout = ['x................x', 'xx..........xxxxxx', 'xx..........xxxxxx', 'xxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxx', '', '...xxxxxxxxxxxxxx.', '...xxxxxxxxxxxxxx.'];
    const cell = Math.max(4, Math.floor(Math.min(w / 20, h / 12)));
    const ox = Math.floor((w - cell * 18) / 2), oy = Math.floor((h - cell * 10) / 2);
    const lit = Math.floor(t / 400) % 118;
    let n = 0;
    layout.forEach((row, ry) => [...row].forEach((c, rx) => {
      if (c !== 'x') return;
      ctx.fillStyle = n === lit ? '#ffbf00' : (n % 7 === 0 ? '#1e4a54' : '#173843');
      ctx.fillRect(ox + rx * cell, oy + ry * cell, cell - 1, cell - 1); n++;
    }));
    // rising bubbles
    const r = rand(4);
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(r() * w), speed = 0.01 + r() * 0.02, y = h - ((t * speed + r() * h) % h);
      ctx.fillStyle = '#7bd389'; ctx.fillRect(x, Math.floor(y), 2, 2);
    }
  },
  kalani(ctx, w, h, t) {
    ctx.fillStyle = '#c8102e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d42a45';
    for (let x = -h; x < w; x += 16) for (let y = 0; y < h; y++) ctx.fillRect(x + y, y, 6, 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, h - 8, w, 3); ctx.fillRect(0, h - 3, w, 3);
    const fx = Math.floor((t / 50) % (w + 60)) - 40, fy = Math.floor(h * 0.25 + 6 * Math.sin(t / 900));
    drawSprite(ctx, 'falcon', fx, fy, 2);
  },
};

let running = null;
export function startScene(name, canvas) {
  if (running) cancelAnimationFrame(running.raf);
  const ctx = canvas.getContext('2d');
  const PX = 4;
  const state = { raf: 0, last: 0 };
  running = state;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = (now) => {
    state.raf = requestAnimationFrame(frame);
    if (now - state.last < 80) return; // ~12 fps suits pixel art and costs little
    state.last = now;
    const w = Math.ceil(innerWidth / PX), h = Math.ceil(innerHeight / PX);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.clearRect(0, 0, w, h);
    (SCENES[name] || SCENES.home)(ctx, w, h, reduce ? 0 : now);
  };
  state.raf = requestAnimationFrame(frame);
}
