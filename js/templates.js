/* Fizz Canvas — starter templates for every mode */
'use strict';
function buildTemplate(t) { const prev = S.doc; S._quiet = true; let d; try { d = t.make(); } finally { S.doc = prev; S._quiet = false; } d.undo = []; d.redo = []; d.name = d.name || t.n; return d; }
function T_text(d, text, o, cx, cy) { const L = textL(text, 0, 0, o); L.x = cx * d.w - L.w / 2; L.y = cy * d.h - L.h / 2; return L; }
function T_bg(d, id, a, b) { const B = BGS.find(x => x.id === id), cv = mkCanvas(d.w, d.h); B.f(g2(cv), d.w, d.h, a, b); return imageL(B.n + ' background', cv, 0, 0, d.w, d.h, d.pixel); }
function T_spot(d, x, y, w, h, o = {}) { return panelL(x * d.w, y * d.h, w * d.w, h * d.h, Object.assign({ name: 'Photo spot', fill: '#2b2b3a', stroke: '#ffffff', sw: Math.round(d.w / 160), r: Math.round(d.w / 60) }, o)); }
function T_push(d, ...L) { const list = Ls(d); L.forEach(l => list.push(l)); d.active = L[L.length - 1].id; }
function T_clear(d) { d.frames[0].layers = d.frames[0].layers.filter(l => l.name === 'Background'); }

const TEMPLATES = [
  /* thumbnails */
  { id: 'tb', cat: 'thumb', n: 'Blank thumbnail', sub: '1280 × 720', make: () => newDoc({ name: 'Thumbnail', mode: 'thumb', bg: '#1f1f2b' }) },
  { id: 'tr', cat: 'thumb', n: 'Big reaction', sub: 'Sunburst, title, arrow', tip: 'Select the Photo spot, then drop or paste a photo — it fits right inside.', make: () => {
    const d = newDoc({ name: 'Reaction thumbnail', mode: 'thumb', bg: '#ffb703' }); T_clear(d);
    T_push(d, T_bg(d, 'rays', '#ffd60a', '#ff8c00'), T_spot(d, 0.55, 0.1, 0.4, 0.8, { rot: 3 }),
      T_text(d, 'NO WAY!', { font: 'Luckiest Guy', size: 170, color: '#ffffff', stroke: '#000', sw: 14, extrude: 12, exColor: '#000', rot: -6 }, 0.28, 0.42),
      Object.assign(shapeL('arrow', 0.3 * d.w, 0.68 * d.h, 260, 130, { fill: '#ff2d55', stroke: '#fff', sw: 8 }), { rot: -10 }),
      shapeL('ring', 0.6 * d.w, 0.18 * d.h, 300, 300, { fill: '#ff2d55', r: 22 }));
    return d; } },
  { id: 'tv', cat: 'thumb', n: 'Versus', sub: 'Split screen + VS', tip: 'Select a Photo spot, then drop a photo into it.', make: () => {
    const d = newDoc({ name: 'Versus thumbnail', mode: 'thumb', bg: '#000' }); T_clear(d);
    T_push(d, T_bg(d, 'split', '#1d4ed8', '#e11d48'), T_spot(d, 0.06, 0.12, 0.36, 0.76), T_spot(d, 0.58, 0.12, 0.36, 0.76),
      shapeL('burst', 0.5 * d.w - 150, 0.5 * d.h - 150, 300, 300, { fill: '#ffd60a', stroke: '#000', sw: 8, n: 7 }),
      T_text(d, 'VS', { font: 'Bangers', size: 190, color: '#fff', grad: ['#ffffff', '#ffe0e0'], stroke: '#111', sw: 12, extrude: 12, exColor: '#111', rot: -6 }, 0.5, 0.5));
    return d; } },
  { id: 'th', cat: 'thumb', n: 'How-to', sub: 'Title + banner', make: () => {
    const d = newDoc({ name: 'How-to thumbnail', mode: 'thumb', bg: '#0b3954' }); T_clear(d);
    T_push(d, T_bg(d, 'spot', '#1b98e0', '#06263b'), T_spot(d, 0.56, 0.08, 0.4, 0.66, { stroke: '#ffd60a' }),
      T_text(d, 'HOW TO', { font: 'Anton', size: 210, color: '#fff', stroke: '#000', sw: 12 }, 0.27, 0.3),
      T_text(d, 'IN 5 MINUTES', { font: 'Anton', size: 92, color: '#ffd60a', stroke: '#000', sw: 9 }, 0.27, 0.56),
      shapeL('rect', 0, 0.8 * d.h, d.w, 0.2 * d.h, { fill: '#ffd60a' }),
      T_text(d, 'STEP BY STEP', { font: 'Anton', size: 88, color: '#111', sw: 0 }, 0.5, 0.9));
    return d; } },
  { id: 'tl', cat: 'thumb', n: 'Top list', sub: 'Giant number', make: () => {
    const d = newDoc({ name: 'Top list thumbnail', mode: 'thumb', bg: '#ff2d55' }); T_clear(d);
    T_push(d, T_bg(d, 'halftone', '#ff8fab', '#ff2d55'), T_spot(d, 0.5, 0.1, 0.45, 0.8, { rot: -3 }),
      T_text(d, '10', { font: 'Anton', size: 420, color: '#ffd60a', stroke: '#000', sw: 16, extrude: 18, exColor: '#000' }, 0.22, 0.5),
      Object.assign(T_text(d, 'BEST IDEAS', { font: 'Luckiest Guy', size: 80, color: '#fff', stroke: '#000', sw: 8 }, 0.25, 0.88), { rot: -4 }));
    return d; } },
  { id: 'ts', cat: 'thumb', n: 'Shorts cover', sub: '1080 × 1920', make: () => {
    const d = newDoc({ name: 'Shorts cover', mode: 'thumb', w: 1080, h: 1920, bg: '#111' }); T_clear(d); d.safe = false;
    T_push(d, T_bg(d, 'sky', '#ff6ec7', '#3a0ca3'), T_spot(d, 0.1, 0.3, 0.8, 0.5),
      T_text(d, 'WAIT FOR IT', { font: 'Luckiest Guy', size: 150, color: '#fff', stroke: '#000', sw: 12, extrude: 10 }, 0.5, 0.16));
    return d; } },
  /* game art */
  { id: 'g16', cat: 'game', n: 'Sprite 16 × 16', sub: 'Tiny pixel art', make: () => Object.assign(newDoc({ name: 'Sprite 16', w: 16, h: 16, mode: 'game', bg: 'transparent', pixel: true }), { gridSize: 8 }) },
  { id: 'g32', cat: 'game', n: 'Sprite 32 × 32', sub: 'Classic character size', make: () => newDoc({ name: 'Sprite 32', w: 32, h: 32, mode: 'game', bg: 'transparent', pixel: true }) },
  { id: 'g64', cat: 'game', n: 'Sprite 64 × 64', sub: 'Detailed pixel art', make: () => newDoc({ name: 'Sprite 64', w: 64, h: 64, mode: 'game', bg: 'transparent', pixel: true }) },
  { id: 'gw', cat: 'game', n: 'Walk cycle', sub: '32 × 32 · 4 frames', tip: 'Draw frame 1, then use the timeline at the bottom to step through frames. Onion skin shows the previous frame faintly.', make: () => {
    const d = newDoc({ name: 'Walk cycle', w: 32, h: 32, mode: 'game', bg: 'transparent', pixel: true }); d.fps = 8;
    for (let i = 1; i < 4; i++) d.frames.push({ id: uid(), layers: d.frames[0].layers.map(l => { const c = cloneLayer(l, true); c.canvas = mkCanvas(32, 32); return c; }) });
    d.onion = true; return d; } },
  { id: 'gt', cat: 'game', n: 'Tile 16 × 16', sub: 'Seamless tile preview', make: () => Object.assign(newDoc({ name: 'Tile', w: 16, h: 16, mode: 'game', bg: '#5a8f3d', pixel: true }), { tile: true, gridSize: 0 }) },
  { id: 'gb', cat: 'game', n: 'Level background', sub: '320 × 180 pixel scene', make: () => {
    const d = newDoc({ name: 'Level background', w: 320, h: 180, mode: 'game', bg: '#29adff', pixel: true }); d.gridSize = 16; d.grid = false; T_clear(d);
    T_push(d, T_bg(d, 'sky', '#29adff', '#c2f0ff'), rasterL('Ground', d)); return d; } },
  { id: 'gi', cat: 'game', n: 'Item icon', sub: '256 × 256 smooth art', make: () => newDoc({ name: 'Item icon', w: 256, h: 256, mode: 'game', bg: 'transparent' }) },
  { id: 'gc', cat: 'game', n: 'Character art', sub: '1024 × 1024 painted', make: () => newDoc({ name: 'Character art', w: 1024, h: 1024, mode: 'game', bg: 'transparent' }) },
  /* comics */
  { id: 'cs', cat: 'comic', n: 'Comic strip', sub: '3 panels', make: () => {
    const d = newDoc({ name: 'Comic strip', w: 2400, h: 860, mode: 'comic', bg: '#f7f1e1' }); S.doc = d; Ops.comicLayout('3h', 2, 3); d.undo = [];
    const P = Ls(d).filter(l => l.type === 'panel')[0]; const B = bubbleL('speech', P.x + P.w * 0.08, P.y + P.h * 0.08, P.w * 0.55, P.h * 0.28); B.text = 'Okay, here’s the plan…'; B.size = Math.round(B.h / 5); Ls(d).push(B); d.active = B.id; return d; } },
  { id: 'cp', cat: 'comic', n: 'Comic page', sub: 'Action layout', make: () => { const d = newDoc({ name: 'Comic page', w: 1600, h: 2400, mode: 'comic', bg: '#ffffff' }); S.doc = d; Ops.comicLayout('manga', 2, 4); d.undo = []; return d; } },
  { id: 'c4', cat: 'comic', n: 'Four-panel', sub: 'Square grid', make: () => { const d = newDoc({ name: 'Four-panel comic', w: 1600, h: 1600, mode: 'comic', bg: '#ffffff' }); S.doc = d; Ops.comicLayout('4', 2, 4); d.undo = []; return d; } },
  { id: 'cw', cat: 'comic', n: 'Webtoon', sub: 'Tall scroll', make: () => { const d = newDoc({ name: 'Webtoon', w: 800, h: 2400, mode: 'comic', bg: '#ffffff' }); S.doc = d; Ops.comicLayout('3v', 4, 4); d.undo = []; return d; } },
  /* combos */
  { id: 'xc', cat: 'combo', n: 'Comic thumbnail', sub: 'Panels + big title', tip: 'Select a panel, then drop art in — or use Send to from another project.', make: () => {
    const d = newDoc({ name: 'Comic thumbnail', mode: 'thumb', bg: '#f7f1e1' }); S.doc = d; Ops.comicLayout('3h', 1.5, 3, { x: 20, y: 20, w: d.w - 40, h: d.h * 0.66 }); d.undo = [];
    T_push(d, T_text(d, 'EPISODE 1', { font: 'Bangers', size: 150, color: '#fff', grad: ['#fff200', '#ff6a00'], stroke: '#111', sw: 12, extrude: 12, exColor: '#111', ls: 6, rot: -3 }, 0.5, 0.83)); return d; } },
  { id: 'xp', cat: 'combo', n: 'Pixel comic', sub: 'Pixel art in panels', make: () => {
    const d = newDoc({ name: 'Pixel comic', w: 480, h: 270, mode: 'comic', bg: '#1d2b53', pixel: true }); d.grid = false; d.gridSize = 0; S.doc = d; Ops.comicLayout('3h', 2, 3); d.undo = [];
    Ls(d).filter(l => l.type === 'panel').forEach(P => { P.sw = 2; P.fill = '#c2c3c7'; });
    const P = Ls(d).filter(l => l.type === 'panel')[0]; const B = bubbleL('box', P.x + 8, P.y + 8, P.w - 16, 40, { font: 'Press Start 2P', size: 8, sw: 2, bold: false, text: 'A WILD IDEA APPEARS!' }); B.tx = B.w * 0.3; B.ty = B.h + 18; Ls(d).push(B); d.active = B.id; return d; } },
  { id: 'xg', cat: 'combo', n: 'Game thumbnail', sub: 'Pixel title + sprite spot', tip: 'Make a sprite in Game Art, then use Send to › this project to drop it in crisp.', make: () => {
    const d = newDoc({ name: 'Game thumbnail', mode: 'thumb', bg: '#05050c' }); T_clear(d);
    const t = T_text(d, 'LEVEL UP', { font: 'Press Start 2P', size: 96, color: '#fff', grad: ['#ffec27', '#ff004d'], stroke: '#1d2b53', sw: 10, extrude: 10, exColor: '#1d2b53' }, 0.5, 0.2);
    t.fx.glow = { on: true, blur: 40, color: '#ff004d' };
    T_push(d, T_bg(d, 'gridfloor', '#ff3ea5', '#1b1f5c'), T_spot(d, 0.34, 0.36, 0.32, 0.56, { name: 'Sprite spot', fill: 'rgba(0,0,0,0)', noFill: true, stroke: '#00e5ff', r: 0 }), t); return d; } },
  { id: 'xa', cat: 'combo', n: 'Animated sticker', sub: '512 × 512 · 6 frames', make: () => {
    const d = newDoc({ name: 'Animated sticker', w: 512, h: 512, mode: 'game', bg: 'transparent' }); d.fps = 10;
    for (let i = 1; i < 6; i++) d.frames.push({ id: uid(), layers: d.frames[0].layers.map(l => { const c = cloneLayer(l, true); c.canvas = mkCanvas(512, 512); return c; }) });
    d.onion = true; return d; } }
];

/* ---------- pro thumbnail templates ---------- */
function T_icon(d, name, cx, cy, s, rot = 0, o = {}) { const L = iconL(name, cx * d.w - s / 2, cy * d.h - s / 2, s, s, Object.assign({ color: '#ffffff', solid: true, iw: 1.6, rot }, o)); L.fx.shadow = Object.assign(L.fx.shadow, { on: true, x: 0, y: Math.round(s * 0.05), blur: Math.round(s * 0.12), a: 0.6 }); return L; }
function T_light(d, id, cx, cy, s, col) { const F2 = LFX.find(l => l.id === id), cv = mkCanvas(s, s); F2.f(g2(cv), s, col); const L = imageL(F2.n, cv, cx * d.w - s / 2, cy * d.h - s / 2, s, s); L.blend = 'screen'; return L; }
function T_tag(d, text, cx, cy, w, h, fill, col, rot = 0, strike = false) {
  const S2 = shapeL('round', cx * d.w - w / 2, cy * d.h - h / 2, w, h, { fill, r: Math.round(h * 0.12), rot }); S2.fx.shadow = Object.assign(S2.fx.shadow, { on: true, x: 0, y: 6, blur: 14, a: 0.5 });
  if (strike) { const [o1, n1] = text.split('\n'); const A = textL(o1, 0, 0, { font: 'Inter', size: Math.round(h * 0.26), color: '#8fa3b5', sw: 0, strike: true, rot }), B = textL(n1, 0, 0, { font: 'Inter', bold: true, size: Math.round(h * 0.38), color: col, sw: 0, rot }); A.x = cx * d.w - A.w / 2; A.y = cy * d.h - h * 0.3 - A.h / 2 + h * 0.05; B.x = cx * d.w - B.w / 2; B.y = cy * d.h + h * 0.18 - B.h / 2; return [S2, A, B]; }
  const T2 = textL(text, 0, 0, { font: 'Inter', bold: true, size: Math.round(h * 0.56), color: col, sw: 0, rot, lh: 1.1 }); T2.x = cx * d.w - T2.w / 2; T2.y = cy * d.h - T2.h / 2; return [S2, T2];
}
TEMPLATES.splice(6, 0,
  { id: 'tt', cat: 'thumb', n: 'Tool showcase', sub: 'App tile + floating icons', tip: 'Swap the tile icon in Assets › Icons, or drop your own logo onto the tile.', make: () => {
    const d = newDoc({ name: 'Tool showcase', mode: 'thumb', bg: '#0a0d1f' }); T_clear(d);
    const tile = shapeL('round', d.w / 2 - 230, d.h / 2 - 230, 460, 460, { fill: '#ff5c8a', grad: ['#ff8fb1', '#e0306a'], gangle: 120, r: 110, name: 'App tile' });
    Object.assign(tile.fx.shadow, { on: true, x: 0, y: 24, blur: 60, a: 0.7 }); Object.assign(tile.fx.bevel, { on: true, size: 14, a: 0.45 }); Object.assign(tile.fx.iglow, { on: true, blur: 30, color: '#ffffff', a: 0.25 });
    const glyph = iconL('wand-sparkles', d.w / 2 - 150, d.h / 2 - 150, 300, 300, { color: '#1a0b14', iw: 2.2, name: 'Tile icon' });
    T_push(d, T_bg(d, 'navy', '#2a5bd7', '#1b1f5c'), tile, glyph,
      T_icon(d, 'pipette', 0.1, 0.17, 150, -12), T_icon(d, 'pen-tool', 0.08, 0.5, 150, 8), T_icon(d, 'crop', 0.12, 0.82, 140, 0),
      T_icon(d, 'search', 0.9, 0.17, 150, 0), T_icon(d, 'hand', 0.91, 0.5, 150, 10), T_icon(d, 'paintbrush', 0.89, 0.82, 150, -20));
    return d; } },
  { id: 'tp', cat: 'thumb', n: 'Price drop', sub: 'Logo + sale tags + glow title', tip: 'Drop your logo onto the Logo spot, then double-click the tags to change the prices.', make: () => {
    const d = newDoc({ name: 'Price drop', mode: 'thumb', bg: '#16181d' }); T_clear(d);
    const spot = T_spot(d, 0.33, 0.06, 0.34, 0.6, { name: 'Logo spot', fill: '#1e2a3c', stroke: '#3d78c9', r: 160, sw: 6 });
    const t = T_text(d, 'BIG SALE', { font: 'Russo One', size: 150, color: '#fff', grad: ['#f0fbff', '#6cc6ff'], sw: 0, ls: 8 }, 0.5, 0.84); Object.assign(t.fx.glow, { on: true, blur: 50, color: '#3aa0ff' });
    T_push(d, T_bg(d, 'spot', '#26303d', '#0e1014'), spot,
      ...T_tag(d, '-75%', 0.2, 0.2, 210, 84, '#4c6b22', '#beee3b', -4), ...T_tag(d, '-90%', 0.16, 0.38, 210, 84, '#4c6b22', '#beee3b', 3), ...T_tag(d, '-30%', 0.21, 0.56, 210, 84, '#4c6b22', '#beee3b', -2),
      ...T_tag(d, '24,50€\n2,45€', 0.8, 0.2, 200, 96, '#1d2a38', '#c7d5e0', 3, true), ...T_tag(d, '59,99€\n41,99€', 0.83, 0.39, 200, 96, '#1d2a38', '#c7d5e0', -3, true), ...T_tag(d, '19,99€\n4,99€', 0.79, 0.58, 200, 96, '#1d2a38', '#c7d5e0', 2, true), t);
    return d; } },
  { id: 'tc', cat: 'thumb', n: 'Terminal tech', sub: 'Code background + glowing cursors', tip: 'Drop your logo onto the Logo spot — its glow is already set up.', make: () => {
    const d = newDoc({ name: 'Terminal tech', mode: 'thumb', bg: '#000' }); T_clear(d);
    const dim = shapeL('rect', 0, 0, d.w, d.h, { fill: '#000000', name: 'Darken' }); dim.opacity = 0.35;
    const spot = T_spot(d, 0.36, 0.16, 0.28, 0.62, { name: 'Logo spot', fill: '#d9d4ff', stroke: '#ffffff', r: 140, sw: 0, rot: -6 });
    Object.assign(spot.fx.glow, { on: true, blur: 70, color: '#ffffff' }); Object.assign(spot.fx.bevel, { on: true, size: 18, a: 0.5 });
    const glowIcon = (n, x, y, s, r) => { const L = T_icon(d, n, x, y, s, r); L.fx.shadow.on = false; Object.assign(L.fx.glow, { on: true, blur: 40, color: '#ffffff' }); Object.assign(L.fx.stroke, { on: true, w: 6, color: '#000000' }); return L; };
    T_push(d, T_bg(d, 'terminal', '#c77dff', '#000'), dim, spot, glowIcon('pen-tool', 0.14, 0.2, 170, 0), glowIcon('text-cursor', 0.86, 0.2, 170, 30), glowIcon('zoom-in', 0.1, 0.78, 160, 0), glowIcon('pointer', 0.86, 0.5, 170, -10), glowIcon('mouse-pointer-2', 0.82, 0.82, 150, 0));
    return d; } },
  { id: 'tg', cat: 'thumb', n: 'Glow reveal', sub: 'Photo + magic light + short question', tip: 'Drop a photo onto the Photo spot, then try the Particles brush or Filter › Disintegrate.', make: () => {
    const d = newDoc({ name: 'Glow reveal', mode: 'thumb', bg: '#05070c' }); T_clear(d);
    const t = T_text(d, 'is it real?', { font: 'Inter', size: 96, color: '#ffffff', sw: 0 }, 0.42, 0.16); Object.assign(t.fx.shadow, { on: true, x: 0, y: 4, blur: 20, a: 0.6 });
    T_push(d, T_bg(d, 'navy', '#123a6b', '#05070c'), T_spot(d, 0.48, 0.12, 0.5, 0.88, { name: 'Photo spot', fill: '#1a1f2b', stroke: '#1a1f2b', r: 0, sw: 0 }),
      T_light(d, 'particles', 0.2, 0.45, 560, '#4dd7ff'), T_light(d, 'orb', 0.2, 0.45, 300, '#9be7ff'), t);
    return d; } }
);
