// Original pixel sprites. Each row is a string; each character maps to a palette color, '.' is clear.

export const SPRITES = {
  palm: { pal: { g: '#2a9d4b', G: '#1e7a39', b: '#8a5a2b', B: '#6b4220' }, rows: [
    '.....gg..gg.....',
    '...gggGggGggg...',
    '.ggGGggggggGGgg.',
    'gG...gGgGGg...Gg',
    'g...gG.bB.Gg...g',
    '...gG..bB..Gg...',
    '.......bB.......',
    '.......bB.......',
    '........bB......',
    '........bB......',
    '........bB......',
    '.........bB.....',
    '.........bB.....',
    '.........bB.....',
    '........bbBB....',
    '.......bbbBBB...'] },
  hibiscus: { pal: { p: '#ff4f79', P: '#d6335c', y: '#ffd23f', g: '#2a9d4b' }, rows: [
    '....pp......',
    '...pPpp.pp..',
    '.pp.pPpppPp.',
    'pPpppyypPpp.',
    '.pPpyyyppp..',
    '..ppyyPppp..',
    '.ppPpppPppp.',
    'pPpp.ppPppp.',
    '.pp...ppp...',
    '.......g....',
    '......gg....',
    '.....g......'] },
  fist: { pal: { w: '#ffffff', y: '#ffd23f', k: '#14121f', r: '#ff3ea5' }, rows: [
    '....kkkkkkk.....',
    '...kwwkwwkwk....',
    '..kwwwkwwkwwk...',
    '..kwwwkwwkwwkk..',
    '..kwwwkwwkwwkwk.',
    '..kkkkkkkkkkkwk.',
    '..kwwwwwwwwwkwk.',
    '..kwwwwwwwwwwwk.',
    '..kwwwwwwwwwwk..',
    '...kwwwwwwwwk...',
    '....krrrrrrk....',
    '....krrrrrrk....',
    '....kkkkkkkk....'] },
  castle: { pal: { s: '#8d8a80', S: '#6b6a66', d: '#3a3631', r: '#6e1f2a', y: '#c9a646' }, rows: [
    '.......y........',
    '.......yrr......',
    '.......yrrr.....',
    '.......y........',
    '.s.s..sSs..s.s..',
    '.sSs..sSs..sSs..',
    '.sSs..sSs..sSs..',
    '.sSs.sssss.sSs..',
    '.sSsssSSSssssSs.',
    '.sSsSssssSssSSs.',
    '.sSsSsdddsSsSSs.',
    '.sSsSdddddSsSSs.',
    '.sSsSdddddSsSSs.',
    '.SSSSdddddSSSSS.'] },
  sword: { pal: { w: '#e6e6e6', g: '#c9a646', b: '#6b4220', s: '#8d8a80' }, rows: [
    '.......g........',
    '......ggg.......',
    '.......b........',
    '.......b........',
    '....ggggggg.....',
    '.......w........',
    '.......w........',
    '.......w........',
    '.......w........',
    '....ssswsss.....',
    '...sssssssss....',
    '..sssssssssss...'] },
  book: { pal: { b: '#7a4a2a', B: '#5a3420', p: '#f3ead3', l: '#b9ab8a', k: '#1e2a3a' }, rows: [
    '.bbbbbb..bbbbbb.',
    'bpppppbbbbpppppb',
    'bplllppbbpplllpb',
    'bpppppppppppppb.',
    'bplllllpplllllpb',
    'bpppppppppppppb.',
    'bpllllppppllllpb',
    'bpppppppppppppb.',
    'bplllllpplllllpb',
    'bpppppbbbbpppppb',
    'BBBBBBB..BBBBBBB'] },
  quill: { pal: { w: '#f3ead3', l: '#b9ab8a', k: '#1e2a3a' }, rows: [
    '..........ww',
    '.........wwl',
    '........wwl.',
    '.......wwl..',
    '......wwl...',
    '.....wwl....',
    '....wwl.....',
    '...wl.......',
    '..l.........',
    '.k..........',
    'k...........'] },
  planet: { pal: { g: '#d4af37', G: '#9c7f24', w: '#ffffff', k: '#2a2a2a' }, rows: [
    '.....gggggg.....',
    '...ggGggggggg...',
    '..gGGgggggwggg..',
    '.ggGgggggggwggg.',
    'wwwwggggggggggww',
    'gwwwwwwwwwwwwwwg',
    'gggggwwwwwwwwggg',
    '.gGgggggggggwww.',
    '..gGGggggggggg..',
    '...gggGggggg....',
    '.....gggggg.....'] },
  ship: { pal: { w: '#ffffff', l: '#b8b8b8', g: '#d4af37', k: '#2a2a2a' }, rows: [
    '......ww......',
    '.....wllw.....',
    '.....wkkw.....',
    '....wwllww....',
    '...wllllllw...',
    '..wllggggllw..',
    '.wlllllllllw..',
    'wwww.llll.wwww',
    '.g....gg....g.'] },
  flask: { pal: { g: '#c9e4e7', k: '#0f1c24', l: '#7bd389', L: '#4caf6a', w: '#ffffff' }, rows: [
    '.....kkkk.....',
    '......gg......',
    '......gg......',
    '......gg......',
    '.....g..g.....',
    '....g....g....',
    '...g.w....g...',
    '..glllllllllg.',
    '.gllLlllLllllg',
    'gllllllLlllllg',
    'glLlllllllLllg',
    '.gggggggggggg.'] },
  atom: { pal: { c: '#2ec4b6', y: '#ffbf00', w: '#ffffff' }, rows: [
    '.....ccccc.....',
    '...cc.....cc...',
    '..c..ccccc..c..',
    '.c.cc.....cc.c.',
    'c.c....y....c.c',
    'c.c...yyy...c.c',
    'c.c....y....c.c',
    '.c.cc.....cc.c.',
    '..c..ccccc..c..',
    '...cc.....cc...',
    '.....ccccc.....'] },
  falcon: { pal: { r: '#c8102e', R: '#8f0b21', w: '#ffffff', k: '#1a1a1a', y: '#ffd23f', g: '#9a9a9a' }, rows: [
    '..........kkk.....',
    '.........kwwwk....',
    '........kwwkwyy...',
    '........kwwwwky...',
    'rr......kRwwwk....',
    'rrrr...krRRwk.....',
    '.rrrrrkrrRRk......',
    '..rrrrrrrRRrrrr...',
    '...RRrrrrrrRrrrrr.',
    '....RRRrrrrrRRrrrr',
    '......RRRrrrk..RRr',
    '........kRRk......',
    '.........yy.......',
    '........y..y......'] },
  star: { pal: { y: '#ffcc00', Y: '#c9a646' }, rows: [
    '...y...',
    '...y...',
    '.yyyyy.',
    'yyyYyyy',
    '.yyyyy.',
    '..y.y..',
    '.y...y.'] },
  wave: { pal: { w: '#ffffff', b: '#3fc1c9', B: '#1f8a9a' }, rows: [
    '....wwww........',
    '..wwbbbbww......',
    '.wbbbBBbbbw.....',
    'wbbBB..BBbbw...w',
    'bbB......Bbbwwwb',
    'BB........BBbbbB'] },
};

export function drawSprite(ctx, name, x, y, scale = 1, flip = false) {
  const s = SPRITES[name];
  if (!s) return;
  const w = s.rows[0].length;
  s.rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const c = row[rx];
      if (c === '.' || !s.pal[c]) continue;
      ctx.fillStyle = s.pal[c];
      const px = flip ? x + (w - 1 - rx) * scale : x + rx * scale;
      ctx.fillRect(Math.round(px), Math.round(y + ry * scale), scale, scale);
    }
  });
}

export function spriteSize(name) {
  const s = SPRITES[name];
  return s ? { w: s.rows[0].length, h: s.rows.length } : { w: 0, h: 0 };
}

// A sprite as a crisp data-URL image, for use in the page (icons, cards).
export function spriteURL(name, scale = 4) {
  const { w, h } = spriteSize(name);
  const c = document.createElement('canvas');
  c.width = w * scale; c.height = h * scale;
  drawSprite(c.getContext('2d'), name, 0, 0, scale);
  return c.toDataURL();
}
