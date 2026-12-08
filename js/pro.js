/* Fizz Canvas — pro features: styles, masks, adjustment layers, groups, paths, icons, heal, AI cut-out, GIF */
'use strict';

/* ---------- gradients with angle & stops ---------- */
function gradBox(c, g, ang = 90, x = 0, y = 0, w = 1, h = 1, type = 'linear') {
  const a = ang * Math.PI / 180, cx = x + w / 2, cy = y + h / 2, dx = Math.cos(a), dy = Math.sin(a), half = Math.max(1, (Math.abs(w * dx) + Math.abs(h * dy)) / 2);
  const gr = type === 'radial' ? c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2) : c.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
  g.forEach((col, i) => gr.addColorStop(i / Math.max(1, g.length - 1), col)); return gr;
}
const GRAD_PRESETS = { 'Main → second': null, 'Main → clear': null, Sunset: ['#ffd166', '#ff6b6b', '#7b2cbf'], Ocean: ['#a8edea', '#0077b6', '#03045e'], Fire: ['#fff200', '#ff6a00', '#c1121f'], Ice: ['#ffffff', '#9be7ff', '#2a7fff'], Neon: ['#00f5d4', '#9b5de5', '#f15bb5'], Chrome: ['#ffffff', '#8d99ae', '#ffffff', '#2b2d42'], Gold: ['#fff3b0', '#e09f3e', '#9e2a2b'], Rainbow: ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'] };

/* ---------- interior layer styles ---------- */
const STYLE_KEYS = ['inner', 'iglow', 'bevel', 'overlay', 'goverlay'];
function fxDefaults() {
  return { shadow: { on: false, x: 10, y: 10, blur: 18, color: '#000000', a: 0.6 }, stroke: { on: false, w: 10, color: '#ffffff' }, glow: { on: false, blur: 36, color: '#ffd23f' },
    inner: { on: false, x: 0, y: 8, blur: 14, color: '#000000', a: 0.6 }, iglow: { on: false, blur: 24, color: '#ffffff', a: 0.7 }, bevel: { on: false, size: 10, a: 0.55 },
    overlay: { on: false, color: '#ff5c8a', a: 1 }, goverlay: { on: false, c1: '#ffffff', c2: '#000000', angle: 90, a: 1 } };
}
function ensureFx(L) { const d = fxDefaults(); L.fx = L.fx || {}; for (const k in d) L.fx[k] = Object.assign({}, d[k], L.fx[k] || {}); if (L.children) L.children.forEach(ensureFx); return L; }
function fxKey(L) { const f = L.fx; return STYLE_KEYS.map(k => f[k] && f[k].on ? JSON.stringify(f[k]) : '').join('|') + (L.mask ? `m${L.mask.on ? 1 : 0}.${L.mask.ver || 0}` : ''); }
const hasStyles = L => STYLE_KEYS.some(k => L.fx[k] && L.fx[k].on);
function insetShade(src, color, dx, dy, blur) {
  const w = src.width, h = src.height, p = Math.ceil(blur * 2 + Math.abs(dx) + Math.abs(dy) + 2);
  const inv = mkCanvas(w + p * 2, h + p * 2), ic = g2(inv); ic.fillStyle = '#000'; ic.fillRect(0, 0, inv.width, inv.height); ic.globalCompositeOperation = 'destination-out'; ic.drawImage(src, p, p);
  const t = mkCanvas(w, h), c = g2(t); if (blur > 0) c.filter = `blur(${blur}px)`; c.drawImage(inv, dx - p, dy - p); c.filter = 'none';
  c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'destination-in'; c.drawImage(src, 0, 0); return t;
}
function applyStyles(cv, L, s) {
  const f = L.fx, c = g2(cv), w = cv.width, h = cv.height;
  if (f.overlay.on) { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = f.overlay.a; c.fillStyle = f.overlay.color; c.fillRect(0, 0, w, h); c.restore(); }
  if (f.goverlay.on) { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = f.goverlay.a; c.fillStyle = gradBox(c, [f.goverlay.c1, f.goverlay.c2], f.goverlay.angle, 0, 0, w, h); c.fillRect(0, 0, w, h); c.restore(); }
  const base = (f.iglow.on || f.inner.on || f.bevel.on) ? cloneCanvas(cv) : null;
  if (f.iglow.on) { c.save(); c.globalAlpha = f.iglow.a; c.globalCompositeOperation = 'source-atop'; c.drawImage(insetShade(base, f.iglow.color, 0, 0, f.iglow.blur * s), 0, 0); c.restore(); }
  if (f.inner.on) { c.save(); c.globalAlpha = f.inner.a; c.globalCompositeOperation = 'source-atop'; c.drawImage(insetShade(base, f.inner.color, f.inner.x * s, f.inner.y * s, f.inner.blur * s), 0, 0); c.restore(); }
  if (f.bevel.on) { const d = f.bevel.size * s; c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = f.bevel.a; c.drawImage(insetShade(base, '#ffffff', d * 0.7, d * 0.7, d * 0.6), 0, 0); c.drawImage(insetShade(base, '#000000', -d * 0.7, -d * 0.7, d * 0.6), 0, 0); c.restore(); }
  return cv;
}

/* ---------- masks ---------- */
function maskXform(L, c) {
  if (L.type === 'raster') { c.translate(-L.x, -L.y); return; }
  if (L.type === 'adjust') return;
  const m = L.mask.cv, cx = L.x + L.w / 2, cy = L.y + L.h / 2;
  c.scale(m.width / L.w, m.height / L.h); c.translate(L.w / 2, L.h / 2); c.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1); c.rotate(-(L.rot || 0) * Math.PI / 180); c.translate(-cx, -cy);
}
function maskLocal(L, p) {
  if (L.type === 'raster') return { x: p.x - L.x, y: p.y - L.y, s: 1 };
  if (L.type === 'adjust') return { x: p.x, y: p.y, s: 1 };
  const cx = L.x + L.w / 2, cy = L.y + L.h / 2; let [x, y] = unrot(p.x - cx, p.y - cy, (L.rot || 0) * Math.PI / 180); if (L.flipX) x = -x; if (L.flipY) y = -y;
  const m = L.mask.cv, sx = m.width / L.w, sy = m.height / L.h; return { x: (x + L.w / 2) * sx, y: (y + L.h / 2) * sy, s: (sx + sy) / 2 };
}
function applyMaskPic(cv, L, sx, sy, ox, oy) {
  const c = g2(cv), m = L.mask.cv;
  c.save(); c.globalCompositeOperation = 'destination-in';
  if (L.type === 'raster') c.drawImage(m, 0, 0);
  else if (L.type === 'image' || L.type === 'group') c.drawImage(m, 0, 0, cv.width, cv.height);
  else { const t = mkCanvas(cv.width, cv.height), tc = g2(t); tc.fillStyle = '#fff'; tc.fillRect(0, 0, t.width, t.height); const bx = -ox * sx, by = -oy * sy, bw = L.w * sx, bh = L.h * sy; tc.clearRect(bx, by, bw, bh); tc.drawImage(m, bx, by, bw, bh); c.drawImage(t, 0, 0); }
  c.restore(); return cv;
}
const maskTarget = () => { const L = AL(); return S.maskEdit && L && L.mask ? L : null; };
function mdab(q) {
  const L = drag.L, m = maskLocal(L, q), c = drag.c, r = Math.max(0.5, S.o.size * m.s / 2), img = dabImg(r * 2, '#ffffff', S.o.hard);
  c.save(); c.globalCompositeOperation = drag.reveal ? 'source-over' : 'destination-out'; c.globalAlpha = S.o.opacity; c.drawImage(img, m.x - img.width / 2, m.y - img.height / 2); c.restore();
  L.mask.ver = (L.mask.ver || 0) + 1; L._c = null; req();
}
const maskTool = {
  down(p) { const L = maskTarget(); pushHist('Paint mask'); L.mask = { ...L.mask, cv: cloneCanvas(L.mask.cv) }; drag.L = L; drag.c = g2(L.mask.cv); drag.last = p; mdab(p); },
  move(p) { walk(drag.last, p, Math.max(1, S.o.size * 0.12), mdab); drag.last = p; },
  up() { markChanged(true); }
};
['brush', 'pencil', 'eraser'].forEach(k => {
  const base = H[k];
  H[k] = {
    down(p, e) { if (maskTarget()) { drag.mask = true; drag.reveal = k === 'eraser'; return maskTool.down(p); } return base.down(p, e); },
    move(p, e) { return drag.mask ? maskTool.move(p) : base.move(p, e); },
    up(p, e) { return drag.mask ? maskTool.up(p) : base.up(p, e); }
  };
});
Ops.addMask = (mode = 'reveal') => {
  const L = AL(); if (!L) return; if (L.mask) return toast('This layer already has a mask — paint on it with the brush');
  pushHist('Add mask'); let w, h;
  if (L.type === 'raster') { w = L.canvas.width; h = L.canvas.height; } else if (L.type === 'adjust') { w = S.doc.w; h = S.doc.h; }
  else { const k = clamp(1024 / Math.max(L.w, L.h), 0.25, 4); w = Math.max(8, Math.round(L.w * k)); h = Math.max(8, Math.round(L.h * k)); }
  const cv = mkCanvas(w, h), c = g2(cv); L.mask = { cv, on: true, ver: 1 };
  if (mode === 'sel' && S.sel) { c.save(); maskXform(L, c); c.drawImage(S.sel.mask, 0, 0); c.restore(); S.sel = null; UI.selChanged(); }
  else if (mode !== 'hide') { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); }
  S.maskEdit = true; L._c = null; markChanged(true); toast('Mask added — Brush hides, Eraser brings it back');
};
Ops.maskOp = op => {
  const L = AL(); if (!L || !L.mask) return toast('This layer has no mask'); pushHist('Mask');
  if (op === 'del') { L.mask = null; S.maskEdit = false; }
  if (op === 'toggle') L.mask = { ...L.mask, on: !L.mask.on, ver: L.mask.ver + 1 };
  if (op === 'invert') { const n = mkCanvas(L.mask.cv.width, L.mask.cv.height), c = g2(n); c.fillStyle = '#fff'; c.fillRect(0, 0, n.width, n.height); c.globalCompositeOperation = 'destination-out'; c.drawImage(L.mask.cv, 0, 0); L.mask = { ...L.mask, cv: n, ver: L.mask.ver + 1 }; }
  if (op === 'apply') { if (L.type === 'raster') { const c = editRaster(L); c.globalCompositeOperation = 'destination-in'; c.drawImage(L.mask.cv, 0, 0); c.globalCompositeOperation = 'source-over'; L.mask = null; } else if (L.type === 'adjust') return toast('Adjustment layers keep their mask'); else { const R = Ops.rasterize(L, true); R.mask = null; } S.maskEdit = false; }
  if (op === 'gradient') { /* handled by gradient tool */ }
  L._c = null; markChanged(true);
};
Ops.maskGradient = (L, a, b) => {
  pushHist('Mask fade'); L.mask = { ...L.mask, cv: cloneCanvas(L.mask.cv), ver: L.mask.ver + 1 }; const c = g2(L.mask.cv);
  c.clearRect(0, 0, L.mask.cv.width, L.mask.cv.height); c.save(); maskXform(L, c); const g = c.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-1e5, -1e5, 2e5, 2e5); c.restore();
  L._c = null; markChanged(true);
};
{ const base = H.gradient; H.gradient = { down(p, e) { if (maskTarget()) { drag.mask = maskTarget(); drag.a = p; S.preview = { kind: 'line', a: p, b: p }; return; } base.down(p, e); }, move(p, e) { if (drag.mask) { S.preview.b = p; return; } base.move(p, e); }, up(p, e) { if (drag.mask) { const a = drag.a, b = S.preview.b; S.preview = null; if (Math.hypot(b.x - a.x, b.y - a.y) > 2) Ops.maskGradient(drag.mask, a, b); return; } base.up(p, e); } }; }

/* ---------- adjustment layers ---------- */
const lutFrom = fn => { const t = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) t[v] = fn(v); return t; };
function lutApply(s, lr, lg = lr, lb = lr) { return pix(s, D => { for (let i = 0; i < D.length; i += 4) { D[i] = lr[D[i]]; D[i + 1] = lg[D[i + 1]]; D[i + 2] = lb[D[i + 2]]; } }); }
function curveLut(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), n = pts.length, m = [];
  for (let i = 0; i < n; i++) { const a = i ? (ys[i] - ys[i - 1]) / (xs[i] - xs[i - 1]) : null, b = i < n - 1 ? (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) : null; m[i] = a === null ? b : b === null ? a : (a * b <= 0 ? 0 : (a + b) / 2); }
  return lutFrom(v => { let i = 0; while (i < n - 2 && v > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (v - xs[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; });
}
const ADJ = {
  bc: { n: 'Brightness & contrast', p: [['b', 'Brightness', -100, 100, 0], ['c', 'Contrast', -100, 100, 0]], f: (s, p) => viaFilter(s, `brightness(${100 + p.b}%) contrast(${100 + p.c}%)`) },
  levels: { n: 'Levels', p: [['ib', 'Input black', 0, 250, 0], ['iw', 'Input white', 5, 255, 255], ['g', 'Midtones', 0.1, 3, 1, 0.05], ['ob', 'Output black', 0, 255, 0], ['ow', 'Output white', 0, 255, 255]], f: (s, p) => lutApply(s, lutFrom(v => Math.pow(clamp((v - p.ib) / Math.max(1, p.iw - p.ib), 0, 1), 1 / p.g) * (p.ow - p.ob) + p.ob)) },
  curves: { n: 'Curves', p: [['sh', 'Shadows', -100, 100, 0], ['mid', 'Midtones', -100, 100, 0], ['hi', 'Highlights', -100, 100, 0]], f: (s, p) => lutApply(s, curveLut([[0, 0], [64, clamp(64 + p.sh * 0.6, 0, 255)], [128, clamp(128 + p.mid * 0.6, 0, 255)], [192, clamp(192 + p.hi * 0.6, 0, 255)], [255, 255]])) },
  exposure: { n: 'Exposure', p: [['e', 'Exposure', -100, 100, 20], ['g', 'Gamma', 0.3, 2.5, 1, 0.05]], f: (s, p) => lutApply(s, lutFrom(v => 255 * Math.pow(clamp(v / 255 * Math.pow(2, p.e / 50), 0, 1), 1 / p.g))) },
  hsl: { n: 'Hue & saturation', p: [['h', 'Hue', -180, 180, 0], ['s', 'Saturation', -100, 100, 20], ['l', 'Lightness', -100, 100, 0]], f: (s, p) => viaFilter(s, `hue-rotate(${p.h}deg) saturate(${100 + p.s}%) brightness(${100 + p.l}%)`) },
  vibrance: { n: 'Vibrance', p: [['v', 'Vibrance', -100, 100, 40]], f: (s, p) => pix(s, D => { for (let i = 0; i < D.length; i += 4) { const r = D[i], g = D[i + 1], b = D[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = (mx - mn) / 255, avg = (r + g + b) / 3, k = 1 + p.v / 100 * (1 - sat) * 1.2; D[i] = avg + (r - avg) * k; D[i + 1] = avg + (g - avg) * k; D[i + 2] = avg + (b - avg) * k; } }) },
  cbal: { n: 'Color balance', p: [['r', 'Cyan ↔ Red', -100, 100, 0], ['g', 'Magenta ↔ Green', -100, 100, 0], ['b', 'Yellow ↔ Blue', -100, 100, 0]], f: (s, p) => { const L = sh => lutFrom(v => v + sh * 0.7 * (1 - Math.abs(v - 128) / 160)); return lutApply(s, L(p.r), L(p.g), L(p.b)); } },
  shadows: { n: 'Shadows & highlights', p: [['sh', 'Lift shadows', 0, 100, 35], ['hi', 'Recover highlights', 0, 100, 0]], f: (s, p) => lutApply(s, lutFrom(v => { const l = v / 255; return v + p.sh * 1.6 * Math.pow(1 - l, 3) - p.hi * 1.6 * Math.pow(l, 3); })) },
  gmap: { n: 'Gradient map', p: [['c1', 'Shadows', 'color', '#1d1a39'], ['c2', 'Highlights', 'color', '#ffd166'], ['a', 'Amount', 0, 100, 100]], f: (s, p) => { const A = hexRgb(p.c1), B = hexRgb(p.c2), k = p.a / 100; return pix(s, D => { for (let i = 0; i < D.length; i += 4) { const l = (D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11) / 255; for (let c = 0; c < 3; c++) D[i + c] = D[i + c] * (1 - k) + (A[c] + (B[c] - A[c]) * l) * k; } }); } },
  pfilter: { n: 'Photo filter', p: [['c', 'Color', 'color', '#ff9a3c'], ['d', 'Density', 0, 100, 30]], f: (s, p) => { const C = hexRgb(p.c), k = p.d / 100; return pix(s, D => { for (let i = 0; i < D.length; i += 4) for (let c = 0; c < 3; c++) D[i + c] = D[i + c] * (1 - k) + D[i + c] * C[c] / 255 * k * 1.25; }); } },
  bw: { n: 'Black & white', p: [['c', 'Contrast', -50, 100, 10]], f: (s, p) => viaFilter(s, `grayscale(100%) contrast(${100 + p.c}%)`) },
  invert: { n: 'Invert', p: [], f: s => viaFilter(s, 'invert(100%)') },
  posterize: { n: 'Posterize', p: [['n', 'Levels', 2, 16, 5]], f: (s, p) => { const k = 255 / (p.n - 1); return lutApply(s, lutFrom(v => Math.round(v / k) * k)); } },
  threshold: { n: 'Threshold', p: [['t', 'Threshold', 1, 254, 128]], f: (s, p) => pix(s, D => { for (let i = 0; i < D.length; i += 4) { const v = D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11 > p.t ? 255 : 0; D[i] = D[i + 1] = D[i + 2] = v; } }) }
};
function adjL(kind) { const A = ADJ[kind], L = baseL('adjust', A.n); L.kind = kind; L.p = {}; A.p.forEach(q => L.p[q[0]] = q[2] === 'color' ? q[3] : q[4]); return L; }
function applyAdjust(c, L, k, list) {
  const cv = c.canvas, m = c.getTransform(), src = cloneCanvas(cv); let out;
  try { out = ADJ[L.kind].f(src, L.p); } catch (e) { return; }
  const oc = g2(out);
  if (L.mask && L.mask.on) { oc.save(); oc.setTransform(m); oc.globalCompositeOperation = 'destination-in'; oc.drawImage(L.mask.cv, 0, 0); oc.restore(); }
  if (L.clipTo) { const P = findIn(list, L.clipTo); if (P) { oc.save(); oc.setTransform(m); oc.globalCompositeOperation = 'destination-in'; panelPath(oc, P); oc.fillStyle = '#000'; oc.fill(); oc.restore(); } }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = 'none'; c.globalAlpha = L.opacity; c.globalCompositeOperation = L.blend; c.drawImage(out, 0, 0); c.restore();
}
Ops.addAdjust = kind => { pushHist('Adjustment layer'); const L = adjL(kind); const list = Ls(), a = list.findIndex(l => l.id === S.doc.active); list.splice(a + 1, 0, L); S.doc.active = L.id; markChanged(true); S.ptab = 'props'; UI.changed(true); toast(ADJ[kind].n + ' affects everything below it — add a mask to limit it'); };
Object.entries(ADJ).forEach(([k, A]) => { if (['invert', 'posterize', 'threshold', 'bc', 'hsl'].includes(k)) return; FILTERS.push({ id: 'adj_' + k, g: 'Adjust', n: A.n, p: A.p.filter(q => q[2] !== 'color'), f: (s, p) => { const full = {}; A.p.forEach(q => full[q[0]] = q[2] === 'color' ? q[3] : q[4]); return A.f(s, Object.assign(full, p)); } }); });

/* ---------- multi-select & groups ---------- */
S.multi = new Set();
const selLayers = () => { const L = AL(), list = Ls(); return list.filter(l => l === L || S.multi.has(l.id)); };
Ops.group = () => {
  const d = S.doc, list = Ls(), sel = selLayers(); if (!sel.length) return; if (sel.length === 1 && sel[0].type === 'group') return toast('Select two or more layers (Ctrl + click in Layers)');
  pushHist('Group'); const tmp = mkCanvas(d.w, d.h), c = g2(tmp); sel.forEach(l => drawLayer(c, l, 1, list));
  const b = alphaBounds(tmp) || { x: 0, y: 0, w: d.w, h: d.h }; const G = baseL('group', 'Group');
  Object.assign(G, { children: sel.map(l => cloneLayer(l)), gb: b, x: b.x, y: b.y, w: b.w, h: b.h, rot: 0, flipX: false, flipY: false, gver: 1 });
  const top = Math.max(...sel.map(l => list.indexOf(l))); list.splice(top + 1, 0, G); sel.forEach(l => list.splice(list.indexOf(l), 1));
  d.active = G.id; S.multi.clear(); markChanged(true); toast(`Grouped ${sel.length} layers — move, resize and style them as one`);
};
Ops.ungroup = () => {
  const G = AL(), d = S.doc; if (!G || G.type !== 'group') return toast('Select a group first'); pushHist('Ungroup');
  const list = Ls(), b = G.gb, sx = G.w / b.w, sy = G.h / b.h, rot = (G.rot || 0) * Math.PI / 180, fx = G.flipX ? -1 : 1, fy = G.flipY ? -1 : 1;
  const Cg = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, C = { x: G.x + G.w / 2, y: G.y + G.h / 2 };
  const ident = Math.abs(sx - 1) < 1e-3 && Math.abs(sy - 1) < 1e-3 && !rot && fx > 0 && fy > 0;
  const T = (x, y) => { const [rx, ry] = rotv((x - Cg.x) * sx * fx, (y - Cg.y) * sy * fy, rot); return [C.x + rx, C.y + ry]; };
  const kids = G.children.map(l => cloneLayer(l));
  for (const l of kids) {
    if (l.type === 'adjust') continue;
    if (l.type === 'raster') {
      if (ident) { l.x += C.x - Cg.x; l.y += C.y - Cg.y; continue; }
      let src = l.canvas; if (l.mask && l.mask.on) { src = cloneCanvas(src); const mc = g2(src); mc.globalCompositeOperation = 'destination-in'; mc.drawImage(l.mask.cv, 0, 0); l.mask = null; }
      const n = mkCanvas(d.w, d.h), c = g2(n); c.translate(C.x, C.y); c.rotate(rot); c.scale(sx * fx, sy * fy); c.translate(-Cg.x, -Cg.y); c.drawImage(src, l.x, l.y); l.canvas = n; l.x = l.y = 0; l.ver++; continue;
    }
    const [nx, ny] = T(l.x + l.w / 2, l.y + l.h / 2), sm = Math.min(sx, sy);
    l.w *= sx; l.h *= sy;
    if (l.type === 'text') { l.size *= sm; l.sw *= sm; l.extrude = Math.round(l.extrude * sm); measureText(l); }
    if (l.type === 'bubble') { l.tx *= sx; l.ty *= sy; l.size *= sm; }
    if (fx < 0) { l.flipX = !l.flipX; l.rot = -(l.rot || 0); } if (fy < 0) { l.flipY = !l.flipY; l.rot = -(l.rot || 0); }
    l.rot = ((l.rot || 0) + (G.rot || 0) + 360) % 360; l.x = nx - l.w / 2; l.y = ny - l.h / 2; l._c = null;
  }
  list.splice(list.indexOf(G), 1, ...kids); d.active = kids[kids.length - 1].id; S.multi = new Set(kids.slice(0, -1).map(k => k.id));
  markChanged(true); if (!ident && (G.opacity < 1 || G.fx.shadow.on || G.fx.stroke.on)) toast('Ungrouped — group-wide effects were removed'); else toast('Ungrouped');
};
Ops.delMany = () => { const sel = selLayers(); if (sel.length <= 1) return Ops.del(); const list = Ls(); if (sel.length >= list.length) return toast('Keep at least one layer'); pushHist('Delete layers'); sel.forEach(l => list.splice(list.indexOf(l), 1)); S.multi.clear(); Ops.syncActive(); markChanged(true); };
Ops.alignMany = how => {
  const sel = selLayers().filter(l => isObj(l) && !l.locked); if (sel.length < 2) return Ops.align(how);
  pushHist('Align'); const x0 = Math.min(...sel.map(l => l.x)), y0 = Math.min(...sel.map(l => l.y)), x1 = Math.max(...sel.map(l => l.x + l.w)), y1 = Math.max(...sel.map(l => l.y + l.h));
  sel.forEach(l => { if (how === 'l') l.x = x0; if (how === 'r') l.x = x1 - l.w; if (how === 'cx') l.x = (x0 + x1 - l.w) / 2; if (how === 't') l.y = y0; if (how === 'b') l.y = y1 - l.h; if (how === 'cy') l.y = (y0 + y1 - l.h) / 2; });
  if (how === 'dh' || how === 'dv') { const k = how === 'dh' ? 'x' : 'y', s = how === 'dh' ? 'w' : 'h', o = sel.slice().sort((a, b) => a[k] - b[k]), tot = o.reduce((a, l) => a + l[s], 0), span = (how === 'dh' ? x1 - x0 : y1 - y0), gap = (span - tot) / (o.length - 1); let p = how === 'dh' ? x0 : y0; o.forEach(l => { l[k] = p; p += l[s] + gap; }); }
  markChanged(true);
};
Ops.toPicture = () => {
  const L = AL(); if (!L || L.type !== 'raster') return; const c = layerAlone(L), t = trimCanvas(c); if (!t) return toast('This layer is empty');
  pushHist('Transform'); const I = imageL(L.name, t, t._b.x, t._b.y, t.width, t.height, S.doc.pixel); I.opacity = L.opacity; I.blend = L.blend;
  const list = Ls(); list[list.indexOf(L)] = I; list.forEach(l => { if (l.clipTo === L.id) l.clipTo = null; }); S.doc.active = I.id; markChanged(true); setTool('move'); toast('Ready to resize and rotate — drag the dots');
};

/* ---------- icons (Lucide, ISC licence) ---------- */
const ICON_PICKS = ['mouse-pointer-2', 'pointer', 'hand', 'pipette', 'pen-tool', 'crop', 'search', 'zoom-in', 'paintbrush', 'brush', 'type', 'text-cursor', 'eraser', 'wand-sparkles', 'layers', 'image', 'camera', 'play', 'circle-play', 'heart', 'star', 'flame', 'zap', 'trophy', 'crown', 'rocket', 'gamepad-2', 'sword', 'swords', 'shield', 'gem', 'coins', 'dollar-sign', 'percent', 'tag', 'shopping-cart', 'gift', 'thumbs-up', 'badge-check', 'check', 'x', 'triangle-alert', 'circle-help', 'arrow-right', 'arrow-down', 'music', 'mic', 'headphones', 'monitor', 'smartphone', 'laptop', 'cpu', 'terminal', 'code', 'skull', 'ghost', 'bomb', 'eye', 'brain', 'lightbulb', 'timer', 'hourglass', 'clock', 'globe', 'cloud', 'sun', 'moon', 'snowflake', 'droplet', 'leaf', 'tree-pine', 'mountain', 'waves', 'cat', 'dog', 'car', 'plane', 'ship', 'bike', 'house', 'lock', 'key', 'bell', 'message-circle', 'smile', 'frown', 'sparkles', 'film', 'clapperboard', 'video', 'volume-2', 'wifi', 'battery-full', 'download', 'settings', 'wrench', 'hammer', 'target', 'map', 'flag', 'medal', 'party-popper', 'pizza', 'coffee', 'dumbbell', 'glasses', 'shirt', 'box', 'puzzle', 'dice-5', 'spade', 'club', 'diamond'];
const pascal = n => n.replace(/(^|-)([a-z0-9])/g, (_, a, b) => b.toUpperCase());
const kebab = n => n.replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/([0-9])([A-Z])/g, '$1-$2').toLowerCase();
function iconNode(name) { const I = window.lucide && lucide.icons; if (!I) return null; const n = I[pascal(name)]; return n ? (n[0] === 'svg' ? n[2] : n) : null; }
function allIcons() { const I = window.lucide && lucide.icons; return I ? Object.keys(I).map(kebab) : []; }
const _ipc = new Map();
function iconPath(name) {
  if (_ipc.has(name)) return _ipc.get(name); const node = iconNode(name); if (!node) return null; const p = new Path2D(), N = v => +v || 0;
  for (const [tag, a] of node) {
    if (tag === 'path') p.addPath(new Path2D(a.d));
    else if (tag === 'circle') { p.moveTo(N(a.cx) + N(a.r), N(a.cy)); p.arc(N(a.cx), N(a.cy), N(a.r), 0, Math.PI * 2); }
    else if (tag === 'ellipse') { p.moveTo(N(a.cx) + N(a.rx), N(a.cy)); p.ellipse(N(a.cx), N(a.cy), N(a.rx), N(a.ry), 0, 0, Math.PI * 2); }
    else if (tag === 'rect') p.roundRect(N(a.x), N(a.y), N(a.width), N(a.height), N(a.rx || a.ry));
    else if (tag === 'line') { p.moveTo(N(a.x1), N(a.y1)); p.lineTo(N(a.x2), N(a.y2)); }
    else if (tag === 'polyline' || tag === 'polygon') { const v = String(a.points).trim().split(/[\s,]+/).map(Number); for (let i = 0; i < v.length; i += 2) i ? p.lineTo(v[i], v[i + 1]) : p.moveTo(v[i], v[i + 1]); if (tag === 'polygon') p.closePath(); }
  }
  _ipc.set(name, p); return p;
}
function iconL(name, x, y, w, h, o = {}) { const L = baseL('icon', name.replace(/-/g, ' ')); Object.assign(L, { icon: name, x, y, w, h, rot: 0, color: '#ffffff', iw: 2, solid: false, grad: null, gangle: 90 }, o); return L; }
function paintIcon(c, L) {
  const p = iconPath(L.icon); c.save(); c.scale(L.w / 24, L.h / 24);
  if (!p) { c.strokeStyle = L.color; c.lineWidth = 1; c.strokeRect(1, 1, 22, 22); c.restore(); return; }
  const col = L.grad ? gradBox(c, L.grad, L.gangle ?? 90, 0, 0, 24, 24) : L.color; c.lineCap = 'round'; c.lineJoin = 'round';
  if (L.solid) { c.fillStyle = col; c.fill(p, 'nonzero'); } c.strokeStyle = col; c.lineWidth = L.iw; c.stroke(p); c.restore();
}
Ops.addIcon = name => { pushHist('Add icon'); const d = S.doc, s = Math.round(Math.min(d.w, d.h) * 0.22); const L = iconL(name, (d.w - s) / 2, (d.h - s) / 2, s, s, { color: S.fg, solid: false }); L.fx.shadow = Object.assign(L.fx.shadow, { on: !d.pixel, x: 0, y: Math.round(s * 0.04), blur: Math.round(s * 0.12), a: 0.55 }); addLayer(L); markChanged(true); setTool('move'); };

/* ---------- pen tool (vector paths) ---------- */
function pathL(o = {}) { const L = baseL('path', 'Path'); Object.assign(L, { pts: [], closed: false, x: 0, y: 0, w: 1, h: 1, pw: 1, ph: 1, rot: 0, stroke: '#000000', sw: 12, fill: '#ffffff', noFill: true, cap: 'round', grad: null, gangle: 90 }, o); return L; }
function normPath(L) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of L.pts) for (const [x, y] of [[p.x, p.y], [p.x + p.ix, p.y + p.iy], [p.x + p.ox, p.y + p.oy]]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0); L.pts = L.pts.map(p => ({ ...p, x: p.x - x0, y: p.y - y0 })); Object.assign(L, { x: x0, y: y0, w, h, pw: w, ph: h, rot: 0 });
}
function tracePath(c, L) {
  const sx = L.w / L.pw, sy = L.h / L.ph, P = L.pts; c.beginPath(); if (!P.length) return;
  c.moveTo(P[0].x * sx, P[0].y * sy); const seg = (a, b) => c.bezierCurveTo((a.x + a.ox) * sx, (a.y + a.oy) * sy, (b.x + b.ix) * sx, (b.y + b.iy) * sy, b.x * sx, b.y * sy);
  for (let i = 1; i < P.length; i++) seg(P[i - 1], P[i]); if (L.closed && P.length > 2) { seg(P[P.length - 1], P[0]); c.closePath(); }
}
function paintPath(c, L) {
  tracePath(c, L);
  if (!L.noFill && L.closed) { c.fillStyle = L.grad ? gradBox(c, L.grad, L.gangle ?? 90, 0, 0, L.w, L.h) : L.fill; c.fill('evenodd'); }
  if (L.sw > 0) { c.lineCap = L.cap; c.lineJoin = 'round'; c.strokeStyle = L.stroke; c.lineWidth = L.sw; c.stroke(); }
}
function pathToDoc(L, x, y) { const sx = L.w / L.pw, sy = L.h / L.ph; let X = x * sx - L.w / 2, Y = y * sy - L.h / 2; if (L.flipX) X = -X; if (L.flipY) Y = -Y; const [rx, ry] = rotv(X, Y, (L.rot || 0) * Math.PI / 180); return { x: L.x + L.w / 2 + rx, y: L.y + L.h / 2 + ry }; }
function docToPath(L, p) { let [X, Y] = unrot(p.x - L.x - L.w / 2, p.y - L.y - L.h / 2, (L.rot || 0) * Math.PI / 180); if (L.flipX) X = -X; if (L.flipY) Y = -Y; return { x: (X + L.w / 2) / (L.w / L.pw), y: (Y + L.h / 2) / (L.h / L.ph) }; }
function hitAnchor(L, p) {
  const t = 9 / S.zoom; for (let i = L.pts.length - 1; i >= 0; i--) { const q = L.pts[i];
    for (const [part, x, y] of [['o', q.x + q.ox, q.y + q.oy], ['i', q.x + q.ix, q.y + q.iy], ['a', q.x, q.y]]) { if (part !== 'a' && Math.hypot(part === 'o' ? q.ox : q.ix, part === 'o' ? q.oy : q.iy) < 0.5) continue; const D = pathToDoc(L, x, y); if (Math.hypot(D.x - p.x, D.y - p.y) < t) return { i, part }; } }
  return null;
}
function finishPen() {
  const L = S.penL; S.penL = null; if (!L) return; const list = Ls();
  if (L.pts.length < 2) { if (list.includes(L)) list.splice(list.indexOf(L), 1); Ops.syncActive(); } else normPath(L);
  L._c = null; markChanged(true); UI.toolOpts();
}
H.pen = {
  down(p, e) {
    const d = S.doc; let L = S.penL && Ls().includes(S.penL) ? S.penL : null;
    if (!L) {
      const A = AL(); if (A && A.type === 'path' && !A.locked) { const h = hitAnchor(A, p); if (h) { pushHist('Edit path'); A.pts = A.pts.map(q => ({ ...q })); Object.assign(drag, { edit: A, ...h }); return; } }
      pushHist('Pen'); L = pathL({ stroke: S.fg, sw: Math.max(2, Math.round(Math.min(d.w, d.h) / 70)), fill: S.bg, x: 0, y: 0, w: d.w, h: d.h, pw: d.w, ph: d.h }); addLayer(L); S.penL = L; UI.changed(true);
    }
    if (L.pts.length > 2) { const f = L.pts[0]; if (Math.hypot(f.x - p.x, f.y - p.y) * S.zoom < 10) { L.closed = true; L.noFill = false; finishPen(); drag = null; toast('Closed shape — set its fill in Properties'); return; } }
    const pt = { x: p.x, y: p.y, ix: 0, iy: 0, ox: 0, oy: 0 }; L.pts.push(pt); drag.pt = pt; drag.a = p; L._c = null; req();
  },
  move(p, e) {
    if (drag.edit) { const L = drag.edit, q = L.pts[drag.i], P = docToPath(L, p); if (drag.part === 'a') { q.x = P.x; q.y = P.y; } else { const k = drag.part, o = k === 'o' ? 'i' : 'o'; q[k + 'x'] = P.x - q.x; q[k + 'y'] = P.y - q.y; if (!e.altKey) { q[o + 'x'] = -q[k + 'x']; q[o + 'y'] = -q[k + 'y']; } } L._c = null; req(); return; }
    const pt = drag.pt; if (!pt) return; const dx = p.x - drag.a.x, dy = p.y - drag.a.y; pt.ox = dx; pt.oy = dy; pt.ix = -dx; pt.iy = -dy; S.penL._c = null; req();
  },
  up() {
    if (drag.edit) { const L = drag.edit; if (!L.rot && !L.flipX && !L.flipY) { const sx = L.w / L.pw, sy = L.h / L.ph; L.pts = L.pts.map(q => ({ x: q.x * sx + L.x, y: q.y * sy + L.y, ix: q.ix * sx, iy: q.iy * sy, ox: q.ox * sx, oy: q.oy * sy })); normPath(L); } L._c = null; markChanged(true); return; }
    req();
  },
  hover(p) { S.penHover = p; }
};
Ops.pathToSel = () => { const L = AL(); if (!L || L.type !== 'path') return toast('Select a path layer'); const d = S.doc, m = mkCanvas(d.w, d.h), c = g2(m); c.translate(L.x + L.w / 2, L.y + L.h / 2); c.rotate((L.rot || 0) * Math.PI / 180); c.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1); c.translate(-L.w / 2, -L.h / 2); tracePath(c, L); c.fillStyle = '#fff'; c.fill('evenodd'); setSel(m, 'new', null); };
function drawPenOverlay(c) {
  const L = S.penL && Ls().includes(S.penL) ? S.penL : (AL() && AL().type === 'path' ? AL() : null); if (!L) return;
  c.save(); c.lineWidth = 1;
  L.pts.forEach((q, i) => {
    const A = pathToDoc(L, q.x, q.y), [ax, ay] = toScr(A.x, A.y);
    for (const k of ['i', 'o']) { if (Math.hypot(q[k + 'x'], q[k + 'y']) < 0.5) continue; const B = pathToDoc(L, q.x + q[k + 'x'], q.y + q[k + 'y']), [bx, by] = toScr(B.x, B.y); c.strokeStyle = '#4dd7ff'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.fillStyle = '#4dd7ff'; c.beginPath(); c.arc(bx, by, 4, 0, 7); c.fill(); }
    c.fillStyle = i === 0 && L === S.penL ? '#ffd23f' : '#fff'; c.strokeStyle = '#111'; c.fillRect(ax - 4.5, ay - 4.5, 9, 9); c.strokeRect(ax - 4.5, ay - 4.5, 9, 9);
  });
  if (L === S.penL && S.penHover && L.pts.length) { const q = L.pts[L.pts.length - 1], [ax, ay] = toScr(q.x, q.y), [bx, by] = toScr(S.penHover.x, S.penHover.y); c.setLineDash([4, 4]); c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
  c.restore();
}

/* ---------- healing & quick select ---------- */
function inpaint(L, buf) {
  const w = L.canvas.width, h = L.canvas.height, md = g2(buf).getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (md[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return; const pad = 8; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const W = x1 - x0 + 1, Hh = y1 - y0 + 1, c = editRaster(L), id = c.getImageData(x0, y0, W, Hh), D = id.data, M = new Uint8Array(W * Hh); const idx = [];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (md[((y + y0) * w + x + x0) * 4 + 3] > 10) { M[y * W + x] = 1; idx.push(y * W + x); }
  let s = [0, 0, 0, 0], n = 0, sq = 0; for (let j = 0; j < W * Hh; j++) if (!M[j]) { for (let k = 0; k < 4; k++) s[k] += D[j * 4 + k]; const l = D[j * 4] * 0.3 + D[j * 4 + 1] * 0.59 + D[j * 4 + 2] * 0.11; sq += l * l; n++; }
  if (!n) return; const avg = s.map(v => v / n), mean = (avg[0] * 0.3 + avg[1] * 0.59 + avg[2] * 0.11), sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
  const F = new Float32Array(D.length); for (let j = 0; j < D.length; j++) F[j] = D[j]; for (const j of idx) for (let k = 0; k < 4; k++) F[j * 4 + k] = avg[k];
  const iters = clamp(Math.round(Math.max(W, Hh) * 1.2), 30, 260);
  for (let it = 0; it < iters; it++) for (const j of idx) { const x = j % W, y = (j / W) | 0, nb = [x > 0 ? j - 1 : j, x < W - 1 ? j + 1 : j, y > 0 ? j - W : j, y < Hh - 1 ? j + W : j]; for (let k = 0; k < 4; k++) F[j * 4 + k] = (F[nb[0] * 4 + k] + F[nb[1] * 4 + k] + F[nb[2] * 4 + k] + F[nb[3] * 4 + k]) / 4; }
  for (const j of idx) { const nz = (Math.random() - 0.5) * sd * 0.35; for (let k = 0; k < 3; k++) D[j * 4 + k] = F[j * 4 + k] + nz; D[j * 4 + 3] = F[j * 4 + 3]; }
  c.putImageData(id, x0, y0);
}
H.heal = {
  down(p) { let L = AL(); if (!L) return (drag = null); if (L.type !== 'raster') { L = Ops.rasterize(L, true); toast('Converted to a paint layer so it can be healed'); } pushHist('Heal'); beginStroke(L, 'paint'); S.stroke.color = 'rgba(255,70,110,0.6)'; S.stroke.last = p; seg(p, { x: p.x + 0.01, y: p.y }, 1); req(); },
  move(p) { const s = S.stroke; if (!s) return; seg(s.last, p, 1); s.last = p; req(); },
  up() { const s = S.stroke; if (!s) return; S.stroke = null; clipStrokeToSelBuf(s); inpaint(s.L, s.buf); markChanged(); }
};
function clipStrokeToSelBuf(s) { if (!S.sel) return; const c = s.bc; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(S.sel.mask, -s.L.x, -s.L.y); c.restore(); }
function qdab(q) { const c = drag.c; c.globalCompositeOperation = drag.sub ? 'destination-out' : 'source-over'; c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x, q.y, Math.max(1, S.o.size / 2), 0, Math.PI * 2); c.fill(); }
H.qsel = {
  down(p, e) { const d = S.doc; drag.sub = e.altKey; drag.m = S.sel && (e.shiftKey || e.altKey || S.o.selMode !== 'new') ? cloneCanvas(S.sel.mask) : (S.sel && !drag.sub ? cloneCanvas(S.sel.mask) : mkCanvas(d.w, d.h)); drag.c = g2(drag.m); drag.last = p; qdab(p); S.preview = { kind: 'qsel', cv: drag.m }; },
  move(p) { walk(drag.last, p, Math.max(1, S.o.size * 0.2), qdab); drag.last = p; },
  up() { S.preview = null; S.sel = null; setSel(drag.m, 'new', null); }
};
function growMask(m, px) { const n = mkCanvas(m.width, m.height), c = g2(n); c.filter = `blur(${Math.abs(px) / 2}px)`; c.drawImage(m, 0, 0); c.filter = 'none'; const id = c.getImageData(0, 0, n.width, n.height), D = id.data, th = px > 0 ? 12 : 243; for (let i = 0; i < D.length; i += 4) { const on = D[i + 3] > th; D[i] = D[i + 1] = D[i + 2] = 255; D[i + 3] = on ? 255 : 0; } c.putImageData(id, 0, 0); return n; }
Ops.growSel = px => { if (!S.sel) return toast('Select an area first'); const n = growMask(S.sel.mask, px); S.sel = null; setSel(n, 'new', null); };
Ops.borderSel = px => { if (!S.sel) return toast('Select an area first'); const o = growMask(S.sel.mask, px), inner = growMask(S.sel.mask, -px), c = g2(o); c.globalCompositeOperation = 'destination-out'; c.drawImage(inner, 0, 0); S.sel = null; setSel(o, 'new', null); };
Ops.selColor = () => { const d = S.doc, src = renderDoc(d), id = g2(src).getImageData(0, 0, d.w, d.h), [r, g, b] = hexRgb(S.fg), t = S.o.tol, m = new Uint8Array(d.w * d.h); for (let j = 0; j < m.length; j++) { const k = j * 4; if (Math.abs(id.data[k] - r) <= t && Math.abs(id.data[k + 1] - g) <= t && Math.abs(id.data[k + 2] - b) <= t && id.data[k + 3] > 0) m[j] = 1; } setSel(maskToCanvas(m, d.w, d.h), 'new', null); };

/* ---------- extra brushes ---------- */
{
  const baseDab = dabLine;
  dabLine = function (a, b, pr, kind, idx) {
    const s = S.stroke, c = s.bc, col = s.mode === 'erase' ? '#000000' : (s.color || S.fg), size = Math.max(1, S.o.size * pr);
    if (kind === 'glow' || kind === 'neon') {
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = s.mode === 'erase' ? '#000' : col; c.shadowBlur = size * (kind === 'neon' ? 1.2 : 2);
      c.strokeStyle = kind === 'neon' ? (s.mode === 'erase' ? '#000' : '#ffffff') : col; c.lineWidth = kind === 'neon' ? Math.max(1, size * 0.28) : size * 0.6;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x + 0.01, b.y); c.stroke(); if (kind === 'neon') { c.globalAlpha = 0.6; c.strokeStyle = col; c.lineWidth = size * 0.55; c.stroke(); } c.restore(); return;
    }
    if (kind === 'sparkle' || kind === 'scatter') {
      const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round((d / Math.max(2, size * 0.25)) * (kind === 'scatter' ? 3 : 1)));
      for (let i = 0; i < n; i++) {
        const t = Math.random(), x = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * size * 1.6, y = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * size * 1.6;
        if (kind === 'scatter') { const z = 1 + Math.random() * size * 0.18; c.globalAlpha = 0.4 + Math.random() * 0.6; c.fillStyle = col; c.fillRect(x, y, z, z); continue; }
        const r = (0.15 + Math.random() * 0.45) * size * 0.35; c.save(); c.shadowColor = col; c.shadowBlur = r * 3; c.fillStyle = Math.random() < 0.5 ? '#ffffff' : col; c.globalAlpha = 0.6 + Math.random() * 0.4;
        if (Math.random() < 0.3) { c.beginPath(); c.moveTo(x, y - r * 2.2); c.lineTo(x + r * 0.35, y - r * 0.35); c.lineTo(x + r * 2.2, y); c.lineTo(x + r * 0.35, y + r * 0.35); c.lineTo(x, y + r * 2.2); c.lineTo(x - r * 0.35, y + r * 0.35); c.lineTo(x - r * 2.2, y); c.lineTo(x - r * 0.35, y - r * 0.35); c.closePath(); c.fill(); }
        else { c.beginPath(); c.arc(x, y, r * 0.6, 0, 7); c.fill(); }
        c.restore();
      }
      c.globalAlpha = 1; return;
    }
    if (s.color && (kind === 'round' || kind === 'soft')) { c.strokeStyle = col; c.lineWidth = size; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x + 0.01, b.y); c.stroke(); return; }
    return baseDab(a, b, pr, kind, idx);
  };
}

/* ---------- light effects & extra assets ---------- */
const LFX = [
  { id: 'orb', n: 'Light orb', f(c, s, col) { const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(0.15, col); g.addColorStop(0.5, hexA(col, 0.35)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(0, 0, s, s); } },
  { id: 'particles', n: 'Magic dust', f(c, s, col) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 520; i++) { const a = Math.random() * 6.283, r = Math.pow(Math.random(), 1.6) * s * 0.46, x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r, z = Math.random() * s * 0.012 + 0.6; c.shadowColor = col; c.shadowBlur = z * 6; c.fillStyle = Math.random() < 0.35 ? '#ffffff' : col; c.globalAlpha = 0.35 + Math.random() * 0.65; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); } const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.35); g.addColorStop(0, hexA(col, 0.55)); g.addColorStop(1, hexA(col, 0)); c.globalAlpha = 1; c.shadowBlur = 0; c.fillStyle = g; c.fillRect(0, 0, s, s); } },
  { id: 'flare', n: 'Lens flare', f(c, s, col) { LFX[0].f(c, s, col); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(0, 0, s, 0); g.addColorStop(0, hexA(col, 0)); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(0, s / 2 - s * 0.006, s, s * 0.012); [[0.75, 0.05], [0.85, 0.03], [0.25, 0.04]].forEach(([t, r]) => { c.strokeStyle = hexA(col, 0.5); c.lineWidth = s * 0.004; c.beginPath(); c.arc(s * t, s * 0.5 + (t - 0.5) * s * 0.4, s * r, 0, 7); c.stroke(); }); } },
  { id: 'rays', n: 'Light rays', f(c, s, col) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.3, w = 0.03 + Math.random() * 0.06, g = c.createLinearGradient(s / 2, 0, s / 2, s); g.addColorStop(0, hexA(col, 0.5)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(s / 2, 0); c.lineTo(s / 2 + Math.cos(a + Math.PI - w) * -s, s); c.lineTo(s / 2 + Math.cos(a + Math.PI + w) * -s, s); c.fill(); } } },
  { id: 'sparks', n: 'Sparkles', f(c, s, col) { for (let i = 0; i < 14; i++) { const x = Math.random() * s, y = Math.random() * s, r = s * (0.01 + Math.random() * 0.035); c.save(); c.shadowColor = col; c.shadowBlur = r * 3; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - r * 2.5); c.quadraticCurveTo(x, y, x + r * 2.5, y); c.quadraticCurveTo(x, y, x, y + r * 2.5); c.quadraticCurveTo(x, y, x - r * 2.5, y); c.quadraticCurveTo(x, y, x, y - r * 2.5); c.fill(); c.restore(); } } }
];
Ops.addLight = id => { const F2 = LFX.find(l => l.id === id), d = S.doc, s = Math.round(Math.min(d.w, d.h) * 0.6); pushHist('Light effect'); const cv = mkCanvas(s, s), c = g2(cv); F2.f(c, s, S.fg === '#000000' ? '#4dd7ff' : S.fg); const L = imageL(F2.n, cv, (d.w - s) / 2, (d.h - s) / 2, s, s); L.blend = 'screen'; addLayer(L); markChanged(true); setTool('move'); toast(F2.n + ' added in Screen mode — it only brightens'); };
BGS.push({ id: 'terminal', n: 'Terminal code', f(c, w, h, a) {
  c.fillStyle = '#0b0b0e'; c.fillRect(0, 0, w, h); const fs = Math.max(8, Math.round(h / 26)); c.font = `${fs}px "JetBrains Mono", ui-monospace, monospace`; c.textBaseline = 'top';
  const L = ['[  OK  ] Started network manager.', '[  OK  ] Reached target graphical interface.', 'user@machine:~$ sudo update --all', ':: Synchronizing package databases...', '   core is up to date', '   extra        8.2 MiB  4.1 MiB/s 00:02', ':: Starting full system upgrade...', 'resolving dependencies...', 'looking for conflicting packages...', 'Packages (42)  Total Download Size: 312.4 MiB', ':: Proceed with installation? [Y/n] y', '(42/42) checking keys in keyring', '(42/42) checking package integrity', 'installing desktop-shell...', 'user@machine:~$ ls -la ~/projects', 'drwxr-xr-x  6 user user 4096 game-engine', 'drwxr-xr-x  4 user user 4096 thumbnails', 'user@machine:~$ ./build.sh --release', 'Compiling 128 files... done in 3.2s', 'user@machine:~$ _'];
  for (let i = 0, y = fs * 0.6; y < h; i++, y += fs * 1.35) { const s = L[i % L.length]; c.fillStyle = s.startsWith('[  OK') ? '#5ce35c' : s.startsWith('user@') ? a : s.startsWith('::') ? '#5cc8ff' : '#d8d8d8'; c.fillText(s, fs * 0.8, y); }
} });
BGS.push({ id: 'navy', n: 'Night glow', f(c, w, h, a, b) { c.fillStyle = '#0a0d1f'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2); g.addColorStop(0, hexA(a, 0.55)); g.addColorStop(0.55, hexA(b, 0.25)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } });
TSTYLES.push(
  { n: 'Ice glow', o: { font: 'Russo One', color: '#ffffff', grad: ['#f0fbff', '#6cc6ff'], stroke: '#0b3c7a', sw: 0.03, extrude: 0, caps: true, ls: 0.04 }, fx: { glow: { on: true, blur: 0.35, color: '#3aa0ff' } } },
  { n: 'Minimal', o: { font: 'Inter', bold: false, color: '#ffffff', grad: null, stroke: '#000000', sw: 0, extrude: 0 }, fx: { shadow: { on: true, x: 0, y: 0.02, blur: 0.15, a: 0.6 } } },
  { n: 'Tech', o: { font: 'Orbitron', bold: true, color: '#e6fbff', grad: null, stroke: '#003049', sw: 0.05, extrude: 0, caps: true, ls: 0.06 }, fx: { glow: { on: true, blur: 0.25, color: '#00e5ff' } } },
  { n: 'Code', o: { font: 'JetBrains Mono', bold: true, color: '#5ce35c', grad: null, stroke: '#000000', sw: 0.05, extrude: 0 } }
);
STICKERS.push(
  { n: 'Sale tag', make: (d, s) => [shapeL('round', 0, 0, s * 1.1, s * 0.42, { fill: '#4c6b22', r: s * 0.05 }), textL('-75%', 0, 0, { font: 'Inter', bold: true, size: s * 0.28, color: '#beee3b', sw: 0 })] },
  { n: 'Old price', make: (d, s) => [shapeL('round', 0, 0, s * 1.1, s * 0.55, { fill: '#1d2a38', r: s * 0.04 }), textL('59,99€\n41,99€', 0, 0, { font: 'Inter', size: s * 0.2, color: '#c7d5e0', sw: 0, strike: true, lh: 1.15 })] },
  { n: 'Cursor', make: (d, s) => [iconL('mouse-pointer-2', 0, 0, s * 0.8, s * 0.8, { color: '#ffffff', solid: true, iw: 1.6 })] },
  { n: 'Tool icons', make: (d, s) => ['pipette', 'pen-tool', 'crop'].map((n, i) => iconL(n, i * s * 0.75, 0, s * 0.6, s * 0.6, { color: '#ffffff', solid: true, iw: 1.8 })) }
);
['JetBrains Mono', 'Russo One', 'Orbitron', 'Inter'].forEach(f => { if (!FONTS.includes(f)) FONTS.push(f); });

/* ---------- more filters ---------- */
FILTERS.push(
  { id: 'disperse', g: 'Stylize', n: 'Disintegrate', d: 'Breaks the layer into flying particles — select a cut-out first for best results', p: [['n', 'Amount', 5, 100, 60], ['a', 'Direction', 0, 360, 200], ['d', 'Distance', 10, 400, 140], ['s', 'Particle size', 1, 16, 5]], f: (s, p) => {
    const w = s.width, h = s.height, D = g2(s).getImageData(0, 0, w, h).data, b = alphaBounds(s); if (!b) return cloneCanvas(s);
    const a = p.a * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), pr = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => x * dx + y * dy), pmin = Math.min(...pr), pmax = Math.max(...pr);
    const o = cloneCanvas(s), c = g2(o), N = Math.round(p.n / 100 * Math.min(70000, b.w * b.h / 5)), parts = [];
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < N * 4 && parts.length < N; i++) { const x = b.x + Math.random() * b.w | 0, y = b.y + Math.random() * b.h | 0, j = (y * w + x) * 4; if (D[j + 3] < 40) continue; const t = ((x * dx + y * dy) - pmin) / (pmax - pmin || 1); if (Math.random() > t * t) continue; const z = 1 + Math.random() * p.s; parts.push([x, y, t, z, D[j], D[j + 1], D[j + 2]]); if (Math.random() < t * 0.95) c.fillRect(x - z, y - z, z * 2, z * 2); }
    c.globalCompositeOperation = 'source-over';
    for (const [x, y, t, z, r, g, bb] of parts) { const dist = p.d * t * (0.15 + Math.random() * 0.85), jit = (Math.random() - 0.5) * p.d * 0.4 * t; c.fillStyle = `rgb(${r},${g},${bb})`; c.globalAlpha = 0.45 + Math.random() * 0.55; c.fillRect(x + dx * dist - dy * jit, y + dy * dist + dx * jit, z, z); }
    c.globalAlpha = 1; return o; } },
  { id: 'bloom', g: 'Stylize', n: 'Bloom glow', d: 'Bright areas glow softly — a dreamy, cinematic look', p: [['r', 'Glow size', 2, 60, 18], ['a', 'Strength', 10, 100, 60]], f: (s, p) => { const br = viaFilter(s, 'brightness(1.05) contrast(2.2) saturate(1.3)'), o = cloneCanvas(s), c = g2(o); c.globalCompositeOperation = 'screen'; c.globalAlpha = p.a / 100; c.filter = `blur(${p.r}px)`; c.drawImage(br, 0, 0); c.globalCompositeOperation = 'destination-in'; c.filter = 'none'; c.globalAlpha = 1; c.drawImage(s, 0, 0); return o; } },
  { id: 'chroma', g: 'Stylize', n: 'Chromatic edge', d: 'Red/blue fringes for a lens or VR look', p: [['a', 'Offset', 1, 20, 4]], f: (s, p) => { const o = mkCanvas(s.width, s.height), c = g2(o), tint = col => { const t = mkCanvas(s.width, s.height), x = g2(t); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, t.width, t.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(s, 0, 0); return t; }; c.globalCompositeOperation = 'lighter'; c.drawImage(tint('#ff0000'), -p.a, 0); c.drawImage(tint('#00ff00'), 0, 0); c.drawImage(tint('#0000ff'), p.a, 0); return o; } }
);

/* ---------- AI cut-out (runs in the browser, no key) ---------- */
let _seg = null;
async function getSegmenter() {
  if (_seg) return _seg; toast('Loading the cut-out model… (first time only)', 6000);
  const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14', m = await import(base + '/vision_bundle.mjs');
  const files = await m.FilesetResolver.forVisionTasks(base + '/wasm');
  _seg = await m.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
  return _seg;
}
async function subjectMask(src) {
  const seg = await getSegmenter(), k = Math.min(1, 1024 / Math.max(src.width, src.height)), inp = mkCanvas(src.width * k, src.height * k), ic = g2(inp);
  ic.fillStyle = '#808080'; ic.fillRect(0, 0, inp.width, inp.height); ic.drawImage(src, 0, 0, inp.width, inp.height);
  const res = seg.segment(inp), m = res.confidenceMasks[0], w = m.width, h = m.height, f = m.getAsFloat32Array(), out = mkCanvas(w, h), id = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = clamp((1 - f[i] - 0.3) / 0.4, 0, 1) * 255; }
  g2(out).putImageData(id, 0, 0); res.confidenceMasks.forEach(x => x.close && x.close());
  const full = mkCanvas(src.width, src.height), fc = g2(full); fc.imageSmoothingQuality = 'high'; fc.drawImage(out, 0, 0, full.width, full.height); return full;
}
Ops.aiCutout = async () => {
  let L = AL(); if (!L || !['raster', 'image'].includes(L.type)) return toast('Select a photo layer first');
  try { const src = L.type === 'raster' ? L.canvas : L.src, m = await subjectMask(src); pushHist('Cut out subject'); L.mask = { cv: m, on: true, ver: (L.mask ? L.mask.ver : 0) + 1 }; L._c = null; S.maskEdit = true; markChanged(true); toast('Cut out! The background is hidden by a mask — Brush hides more, Eraser brings back'); }
  catch (e) { console.error(e); toast('Couldn’t load the cut-out model — check your internet connection'); }
};
Ops.selectSubject = async () => { try { const m = await subjectMask(renderDoc(S.doc)); setSel(m, 'new', null); toast('Subject selected'); } catch (e) { console.error(e); toast('Couldn’t load the cut-out model — check your internet connection'); } };

/* ---------- GIF export ---------- */
function gifPalette(frames) {
  const samp = []; frames.forEach(cv => { const D = g2(cv).getImageData(0, 0, cv.width, cv.height).data, step = Math.max(1, Math.floor(D.length / 4 / (60000 / frames.length))); for (let i = 0; i < D.length; i += 4 * step) if (D[i + 3] >= 128) samp.push([D[i], D[i + 1], D[i + 2]]); });
  if (!samp.length) samp.push([0, 0, 0]); let boxes = [samp];
  while (boxes.length < 255) {
    let bi = -1, br = -1, bc = 0; boxes.forEach((b, i) => { if (b.length < 2) return; for (let c = 0; c < 3; c++) { let mn = 255, mx = 0; for (const p of b) { if (p[c] < mn) mn = p[c]; if (p[c] > mx) mx = p[c]; } if (mx - mn > br) { br = mx - mn; bi = i; bc = c; } } });
    if (bi < 0 || br <= 0) break; const b = boxes[bi].sort((p, q) => p[bc] - q[bc]), m = b.length >> 1; boxes.splice(bi, 1, b.slice(0, m), b.slice(m));
  }
  const pal = boxes.map(b => { const s = [0, 0, 0]; b.forEach(p => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return s.map(v => Math.round(v / b.length)); });
  while (pal.length < 256) pal.push([0, 0, 0]); return pal;
}
function gifLzw(ix, min) {
  const CL = 1 << min, EOI = CL + 1; let size = min + 1, next = EOI + 1, dict = new Map(), cur = 0, bits = 0; const out = [];
  const w = c => { cur |= c << bits; bits += size; while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; } };
  w(CL); let p = ix[0];
  for (let i = 1; i < ix.length; i++) {
    const k = ix[i], key = (p << 8) | k, f = dict.get(key); if (f !== undefined) { p = f; continue; }
    w(p); if (next >= (1 << size) && size < 12) size++;
    if (next < 4096) dict.set(key, next++); else { w(CL); dict = new Map(); size = min + 1; next = EOI + 1; }
    p = k;
  }
  w(p); if (next >= (1 << size) && size < 12) size++; w(EOI); if (bits > 0) out.push(cur & 255); return out;
}
function encodeGif(frames, delayCs) {
  const W = frames[0].width, Hh = frames[0].height, pal = gifPalette(frames), cache = new Int16Array(1 << 18).fill(-1), bytes = [];
  const near = (r, g, b) => { const key = (r >> 2) << 12 | (g >> 2) << 6 | (b >> 2); let v = cache[key]; if (v >= 0) return v; let bd = 1e9; for (let i = 0; i < 255; i++) { const q = pal[i], d = (q[0] - r) ** 2 + (q[1] - g) ** 2 + (q[2] - b) ** 2; if (d < bd) { bd = d; v = i; } } cache[key] = v; return v; };
  const str = s => { for (const ch of s) bytes.push(ch.charCodeAt(0)); }, u16 = v => bytes.push(v & 255, v >> 8 & 255);
  str('GIF89a'); u16(W); u16(Hh); bytes.push(0xf7, 255, 0); pal.forEach(c => bytes.push(c[0], c[1], c[2]));
  bytes.push(0x21, 0xff, 0x0b); str('NETSCAPE2.0'); bytes.push(3, 1, 0, 0, 0);
  for (const cv of frames) {
    const D = g2(cv).getImageData(0, 0, W, Hh).data, ix = new Uint8Array(W * Hh); for (let j = 0; j < ix.length; j++) { const k = j * 4; ix[j] = D[k + 3] < 128 ? 255 : near(D[k], D[k + 1], D[k + 2]); }
    bytes.push(0x21, 0xf9, 4, (2 << 2) | 1); u16(delayCs); bytes.push(255, 0);
    bytes.push(0x2c); u16(0); u16(0); u16(W); u16(Hh); bytes.push(0, 8);
    const data = gifLzw(ix, 8); for (let i = 0; i < data.length; i += 255) { const ch = data.slice(i, i + 255); bytes.push(ch.length, ...ch); } bytes.push(0);
  }
  bytes.push(0x3b); return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
Ops.exportGif = k => { const d = S.doc, frames = d.frames.map((f, i) => renderDoc(d, k, i)); return encodeGif(frames, Math.max(2, Math.round(100 / d.fps))); };

/* ---------- history panel ---------- */
function openHistory() {
  const d = S.doc, items = d.undo.map((s, i) => `<button class="hrow" data-hi="${i}"><span>${esc(s.label || 'Edit')}</span><small>${i + 1}</small></button>`).reverse().join('');
  const C = modal(`<h3>History</h3><p class="muted">Click a step to go back to just before it. Redo brings it back.</p><div class="hlist"><div class="hrow cur"><span>Now</span></div>${items || '<p class="empty">Nothing yet.</p>'}</div>`);
  C.addEventListener('click', e => { const b = e.target.closest('[data-hi]'); if (!b) return; const n = d.undo.length - +b.dataset.hi; for (let i = 0; i < n; i++) undo(); closeModal(false); toast(`Went back ${n} step${n > 1 ? 's' : ''}`); });
}
