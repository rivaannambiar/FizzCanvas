/* Fizz Canvas — core: state, documents, layers, rendering, history, storage */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function g2(c) { return c.getContext('2d', { willReadFrequently: true }); }
function cloneCanvas(c) { const n = mkCanvas(c.width, c.height); g2(n).drawImage(c, 0, 0); return n; }
function hexA(hex, a) { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h.slice(0, 6), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
function hexRgb(hex) { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h.slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgbHex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function urlToCanvas(u) { const i = await loadImg(u); const c = mkCanvas(i.naturalWidth, i.naturalHeight); g2(c).drawImage(i, 0, 0); return c; }

/* ---------- state ---------- */
const S = {
  docs: [], doc: null, tool: 'move', fg: '#ffffff', bg: '#111111',
  zoom: 1, ox: 0, oy: 0, sel: null, stroke: null, lib: [], clip: null,
  dirty: true, playing: false, guides: [], preview: null, cursor: null, recent: [],
  o: { size: 24, opacity: 1, hard: 0.85, brush: 'round', tol: 32, contig: true, sample: 'all', shape: 'rect',
       grad: 'linear', gradT: false, selMode: 'new', selShape: 'rect', mirrorX: false, mirrorY: false,
       retouch: 'smudge', strength: 0.5, autoSel: true, snap: true, pressure: true, bubble: 'speech', palette: 'Thumbnail pop' }
};
const FONTS = ['Anton', 'Bangers', 'Luckiest Guy', 'Bebas Neue', 'Bungee', 'Montserrat', 'Poppins', 'Oswald', 'Press Start 2P', 'Pixelify Sans', 'Permanent Marker', 'Comic Neue', 'Lobster', 'Creepster', 'Outfit'];
const BLENDS = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-dodge', 'Color dodge'], ['color-burn', 'Color burn'], ['hard-light', 'Hard light'], ['soft-light', 'Soft light'], ['difference', 'Difference'], ['exclusion', 'Exclusion'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Color'], ['luminosity', 'Luminosity']];

const Ls = (d = S.doc) => d ? d.frames[d.fi].layers : [];
const AL = () => { const L = Ls(); return L.find(l => l.id === S.doc.active) || L[L.length - 1] || null; };
const isObj = L => L && L.type !== 'raster' && L.type !== 'adjust';

/* ---------- layer factories ---------- */
function baseL(type, name) {
  return { id: uid(), type, name, visible: true, locked: false, opacity: 1, blend: 'source-over', clipTo: null, ver: 0, mask: null,
    fx: fxDefaults(), adj: { b: 100, c: 100, s: 100, h: 0, blur: 0, gray: 0, sepia: 0, inv: 0 } };
}
function rasterL(name, d = S.doc) { const L = baseL('raster', name); L.canvas = mkCanvas(d.w, d.h); g2(L.canvas); L.x = 0; L.y = 0; return L; }
function imageL(name, src, x, y, w, h, pixel) { const L = baseL('image', name); Object.assign(L, { src, x, y, w: w ?? src.width, h: h ?? src.height, rot: 0, flipX: false, flipY: false, pixel: !!pixel, srcVer: 0 }); return L; }
function textL(text, x, y, o = {}) {
  const L = baseL('text', 'Text'); Object.assign(L, { text, x, y, rot: 0, font: 'Anton', size: 120, color: '#ffffff', grad: null, stroke: '#000000', sw: 10, align: 'center', bold: false, italic: false, caps: false, ls: 0, lh: 1.05, extrude: 0, exColor: '#000000', w: 10, h: 10 }, o);
  L.name = nameFromText(L.text); measureText(L); return L;
}
const SHAPES = [['rect', 'Rectangle'], ['round', 'Rounded box'], ['ellipse', 'Circle'], ['tri', 'Triangle'], ['star', 'Star'], ['burst', 'Burst'], ['poly', 'Polygon'], ['arrow', 'Arrow'], ['ring', 'Ring'], ['heart', 'Heart'], ['diamond', 'Diamond'], ['line', 'Line']];
function shapeL(shape, x, y, w, h, o = {}) { const L = baseL('shape', (SHAPES.find(s => s[0] === shape) || [0, 'Shape'])[1]); Object.assign(L, { shape, x, y, w, h, rot: 0, fill: S.fg, noFill: false, grad: null, stroke: '#000000', sw: 0, r: 24, n: 5, inner: 0.5 }, o); return L; }
const BUBBLES = [['speech', 'Speech'], ['thought', 'Thought'], ['shout', 'Shout'], ['whisper', 'Whisper'], ['box', 'Talk box'], ['caption', 'Caption']];
function bubbleL(kind, x, y, w, h, o = {}) {
  const L = baseL('bubble', (BUBBLES.find(b => b[0] === kind) || [0, 'Bubble'])[1] + ' bubble');
  Object.assign(L, { kind, x, y, w, h, rot: 0, tx: w * 0.28, ty: h * 1.45, text: 'Hello there!', font: 'Comic Neue', size: Math.max(12, Math.round(h / 5)), color: '#111111', fill: kind === 'caption' ? '#ffe680' : '#ffffff', stroke: '#111111', sw: 4, bold: true }, o);
  return L;
}
function panelL(x, y, w, h, o = {}) { const L = baseL('panel', 'Panel'); Object.assign(L, { x, y, w, h, rot: 0, fill: '#ffffff', noFill: false, stroke: '#111111', sw: 6, r: 0 }, o); return L; }
function nameFromText(t) { const s = String(t).split('\n')[0].trim(); return s ? (s.length > 22 ? s.slice(0, 22) + '…' : s) : 'Text'; }

/* ---------- documents ---------- */
function newDoc({ name = 'Untitled', w = 1280, h = 720, mode = 'thumb', bg = '#ffffff', pixel = false } = {}) {
  const d = { id: uid(), name, w, h, mode, pixel, fps: 8, fi: 0, frames: [{ id: uid(), layers: [] }], active: null, undo: [], redo: [],
    grid: pixel, gridSize: pixel ? (w <= 32 ? 8 : 16) : 0, onion: false, tile: false, thirds: false, safe: mode === 'thumb', view: null, created: Date.now() };
  if (bg && bg !== 'transparent') { const B = rasterL('Background', d); const c = g2(B.canvas); c.fillStyle = bg; c.fillRect(0, 0, w, h); B.locked = true; d.frames[0].layers.push(B); }
  const L1 = rasterL(pixel ? 'Sprite' : 'Layer 1', d); d.frames[0].layers.push(L1); d.active = L1.id;
  return d;
}
function addLayer(L, d = S.doc, above = true) {
  const list = Ls(d); const a = list.findIndex(l => l.id === d.active);
  if (above && a >= 0 && L.type === 'raster') list.splice(a + 1, 0, L); else list.push(L);
  d.active = L.id; return L;
}
function findIn(list, id) { return list.find(l => l.id === id); }

/* ---------- text & measuring ---------- */
const MC = g2(mkCanvas(8, 8));
function fontStr(L, k = 1) { return `${L.italic ? 'italic ' : ''}${L.bold ? '900 ' : ''}${Math.max(1, L.size * k)}px "${L.font}", sans-serif`; }
function textLines(L) { return (L.caps ? L.text.toUpperCase() : L.text).split('\n'); }
function setLS(c, v) { if ('letterSpacing' in c) c.letterSpacing = (v || 0) + 'px'; }
function arcInfo(L) {
  const s = (L.caps ? L.text.toUpperCase() : L.text).replace(/\n/g, ' '); MC.font = fontStr(L); setLS(MC, L.ls);
  const ws = [...s].map(ch => MC.measureText(ch).width), W = ws.reduce((a, b) => a + b, 0); setLS(MC, 0);
  const th = Math.max(0.05, Math.abs(L.arc) / 100 * Math.PI), R = W / th, sag = R * (1 - Math.cos(th / 2)), chord = th >= Math.PI ? 2 * R : 2 * R * Math.sin(th / 2);
  return { s, ws, W, th, R, sag, chord };
}
function measureText(L) {
  if (L.arc) { const a = arcInfo(L), pad = L.sw + 5; L.w = Math.ceil(a.chord + L.size + pad * 2 + L.extrude); L.h = Math.ceil(L.size * 1.15 + a.sag + pad * 2 + L.extrude + L.size * 0.25); return; }
  MC.font = fontStr(L); setLS(MC, L.ls); let w = 0; const lines = textLines(L);
  for (const s of lines) w = Math.max(w, MC.measureText(s || ' ').width);
  setLS(MC, 0);
  L.w = Math.ceil(w + L.sw * 2 + L.extrude + 10); L.h = Math.ceil(lines.length * L.size * L.lh + L.sw * 2 + L.extrude + L.size * 0.12 + 6);
}
function wrapText(c, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    out.push(line);
  }
  return out;
}
function vgrad(c, g, x0, y0, x1, y1) { const gr = c.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, g[0]); gr.addColorStop(1, g[1]); return gr; }

/* ---------- body painters (local box coords) ---------- */
function shapePath(c, L, w, h) {
  c.beginPath();
  switch (L.shape) {
    case 'rect': c.rect(0, 0, w, h); break;
    case 'round': c.roundRect(0, 0, w, h, Math.min(L.r, w / 2, h / 2)); break;
    case 'ellipse': c.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'tri': c.moveTo(w / 2, 0); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); break;
    case 'diamond': c.moveTo(w / 2, 0); c.lineTo(w, h / 2); c.lineTo(w / 2, h); c.lineTo(0, h / 2); c.closePath(); break;
    case 'star': case 'burst': {
      const n = L.shape === 'burst' ? Math.max(8, L.n * 3) : L.n, ir = L.shape === 'burst' ? 0.8 : L.inner;
      for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? ir : 1; c.lineTo(w / 2 + Math.cos(a) * w / 2 * r, h / 2 + Math.sin(a) * h / 2 * r); }
      c.closePath(); break;
    }
    case 'poly': for (let i = 0; i < L.n; i++) { const a = i * 2 * Math.PI / L.n - Math.PI / 2; c.lineTo(w / 2 + Math.cos(a) * w / 2, h / 2 + Math.sin(a) * h / 2); } c.closePath(); break;
    case 'arrow': { const t = h * 0.36, hw = Math.min(w * 0.45, h * 0.95); c.moveTo(0, h / 2 - t / 2); c.lineTo(w - hw, h / 2 - t / 2); c.lineTo(w - hw, 0); c.lineTo(w, h / 2); c.lineTo(w - hw, h); c.lineTo(w - hw, h / 2 + t / 2); c.lineTo(0, h / 2 + t / 2); c.closePath(); break; }
    case 'ring': { const t = Math.min(L.r, w / 2 - 1, h / 2 - 1); c.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); c.moveTo(w - t, h / 2); c.ellipse(w / 2, h / 2, Math.max(1, w / 2 - t), Math.max(1, h / 2 - t), 0, 0, Math.PI * 2, true); break; }
    case 'heart': c.moveTo(w / 2, h * 0.28); c.bezierCurveTo(w * 0.5, h * 0.02, 0, h * 0.02, 0, h * 0.32); c.bezierCurveTo(0, h * 0.62, w * 0.38, h * 0.78, w / 2, h); c.bezierCurveTo(w * 0.62, h * 0.78, w, h * 0.62, w, h * 0.32); c.bezierCurveTo(w, h * 0.02, w * 0.5, h * 0.02, w / 2, h * 0.28); c.closePath(); break;
    case 'line': c.moveTo(0, h / 2); c.lineTo(w, h / 2); break;
  }
}
function paintShape(c, L) {
  const w = L.w, h = L.h;
  if (L.shape === 'line') { shapePath(c, L, w, h); c.lineCap = 'round'; c.strokeStyle = L.fill; c.lineWidth = Math.max(2, h); c.stroke(); return; }
  shapePath(c, L, w, h);
  if (!L.noFill) { c.fillStyle = L.grad ? gradBox(c, L.grad, L.gangle ?? 90, 0, 0, w, h) : L.fill; c.fill('evenodd'); }
  if (L.sw > 0) { c.lineJoin = 'round'; c.strokeStyle = L.stroke; c.lineWidth = L.sw; c.stroke(); }
}
function paintText(c, L) {
  c.font = fontStr(L); setLS(c, L.ls); c.textBaseline = 'top'; c.textAlign = L.align; c.lineJoin = 'round'; c.miterLimit = 2;
  const lines = textLines(L), pad = L.sw + 5, lh = L.size * L.lh;
  const ax = L.align === 'left' ? pad : L.align === 'right' ? L.w - pad - L.extrude : (L.w - L.extrude) / 2;
  const each = fn => lines.forEach((s, i) => fn(s, ax, pad + i * lh + L.size * 0.06));
  for (let e = L.extrude; e > 0; e--) {
    c.fillStyle = L.exColor; if (L.sw > 0) { c.strokeStyle = L.exColor; c.lineWidth = L.sw * 2; each((s, x, y) => c.strokeText(s, x + e, y + e)); }
    each((s, x, y) => c.fillText(s, x + e, y + e));
  }
  if (L.sw > 0) { c.strokeStyle = L.stroke; c.lineWidth = L.sw * 2; each((s, x, y) => c.strokeText(s, x, y)); }
  c.fillStyle = L.grad ? gradBox(c, L.grad, L.gangle ?? 90, 0, pad, L.w, lines.length * lh) : L.color; each((s, x, y) => c.fillText(s, x, y));
  if (L.under || L.strike) {
    const t = Math.max(1, L.size * 0.07);
    each((s, x, y) => { const w = c.measureText(s).width, x0 = L.align === 'left' ? x : L.align === 'right' ? x - w : x - w / 2; if (L.under) c.fillRect(x0, y + L.size * 0.98, w, t); if (L.strike) c.fillRect(x0, y + L.size * 0.5, w, t); });
  }
  setLS(c, 0);
}
function paintArcText(c, L) {
  const a = arcInfo(L), pad = L.sw + 5, sg = L.arc > 0 ? 1 : -1, cx = (L.w - L.extrude) / 2, top = pad + L.size * 0.6;
  const cy = sg > 0 ? top + a.R : top + a.sag - a.R;
  c.font = fontStr(L); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.miterLimit = 2;
  const run = (fn, e = 0) => { let acc = 0; a.ws.forEach((wch, i) => { const ang = -a.th / 2 + (acc + wch / 2) / a.W * a.th; acc += wch; const x = cx + a.R * Math.sin(ang) * 1, y = cy - sg * a.R * Math.cos(ang); c.save(); c.translate(x + e, y + e); c.rotate(sg * ang); fn(a.s[i]); c.restore(); }); };
  for (let e = L.extrude; e > 0; e--) { c.fillStyle = L.exColor; c.strokeStyle = L.exColor; c.lineWidth = L.sw * 2; run(ch => { if (L.sw > 0) c.strokeText(ch, 0, 0); c.fillText(ch, 0, 0); }, e); }
  if (L.sw > 0) { c.strokeStyle = L.stroke; c.lineWidth = L.sw * 2; run(ch => c.strokeText(ch, 0, 0)); }
  c.fillStyle = L.grad ? gradBox(c, L.grad, L.gangle ?? 90, 0, 0, L.w, L.h) : L.color; run(ch => c.fillText(ch, 0, 0));
}
function bubblePath(c, L) {
  const w = L.w, h = L.h, cx = w / 2, cy = h / 2, tx = L.tx, ty = L.ty;
  const a = Math.atan2((ty - cy) / h, (tx - cx) / w);
  c.beginPath();
  switch (L.kind) {
    case 'speech': case 'whisper': c.ellipse(cx, cy, w / 2, h / 2, 0, a + 0.2, a - 0.2 + Math.PI * 2); c.lineTo(tx, ty); c.closePath(); break;
    case 'box': {
      const r = Math.min(w, h) * 0.18; c.roundRect(0, 0, w, h, r);
      const bx = clamp(tx, w * 0.15, w * 0.85), by = ty > h ? h : ty < 0 ? 0 : null;
      if (by !== null) { c.moveTo(bx - w * 0.07, by); c.lineTo(tx, ty); c.lineTo(bx + w * 0.07, by); } break;
    }
    case 'caption': c.rect(0, 0, w, h); break;
    case 'shout': {
      const n = 14; let best = 0, bd = 9;
      for (let i = 0; i < n * 2; i += 2) { const ang = i * Math.PI / n; const d = Math.abs(Math.atan2(Math.sin(ang - a), Math.cos(ang - a))); if (d < bd) { bd = d; best = i; } }
      for (let i = 0; i < n * 2; i++) {
        const ang = i * Math.PI / n, r = i % 2 ? 0.84 : 1.06;
        if (i === best && ty !== undefined) c.lineTo(tx, ty); else c.lineTo(cx + Math.cos(ang) * w / 2 * r, cy + Math.sin(ang) * h / 2 * r);
      }
      c.closePath(); break;
    }
    case 'thought': {
      const n = 11;
      for (let i = 0; i < n; i++) { const ang = i * 2 * Math.PI / n, px = cx + Math.cos(ang) * w * 0.4, py = cy + Math.sin(ang) * h * 0.38, r = Math.min(w, h) * 0.2; c.moveTo(px + r, py); c.arc(px, py, r, 0, Math.PI * 2); }
      c.moveTo(cx + w * 0.4, cy); c.ellipse(cx, cy, w * 0.42, h * 0.38, 0, 0, Math.PI * 2);
      const ex = cx + Math.cos(a) * w * 0.5, ey = cy + Math.sin(a) * h * 0.5;
      [[0.25, 0.09], [0.6, 0.065], [0.95, 0.045]].forEach(([t, r]) => { const px = ex + (tx - ex) * t, py = ey + (ty - ey) * t, rr = Math.min(w, h) * r; c.moveTo(px + rr, py); c.arc(px, py, rr, 0, Math.PI * 2); });
      break;
    }
  }
}
function paintBubble(c, L) {
  bubblePath(c, L);
  if (L.sw > 0) { c.lineJoin = 'round'; c.strokeStyle = L.stroke; c.lineWidth = L.sw * 2; if (L.kind === 'whisper') c.setLineDash([L.sw * 3, L.sw * 2]); c.stroke(); c.setLineDash([]); }
  c.fillStyle = L.fill; c.fill();
  c.font = `${L.bold ? '700 ' : ''}${L.size}px "${L.font}", sans-serif`; c.fillStyle = L.color; c.textAlign = 'center'; c.textBaseline = 'middle';
  const maxW = L.kind === 'caption' || L.kind === 'box' ? L.w * 0.86 : L.w * 0.68;
  const lines = wrapText(c, L.text, maxW), lh = L.size * 1.15;
  lines.forEach((s, i) => c.fillText(s, L.w / 2, L.h / 2 + (i - (lines.length - 1) / 2) * lh));
}
function panelPath(c, P) { c.save(); c.translate(P.x + P.w / 2, P.y + P.h / 2); if (P.rot) c.rotate(P.rot * Math.PI / 180); c.beginPath(); c.roundRect(-P.w / 2, -P.h / 2, P.w, P.h, Math.min(P.r || 0, P.w / 2, P.h / 2)); c.restore(); }
function paintPanel(c, L) {
  c.beginPath(); c.roundRect(0, 0, L.w, L.h, Math.min(L.r, L.w / 2, L.h / 2));
  if (!L.noFill) { c.fillStyle = L.fill; c.fill(); }
}
function paintPanelBorder(c, L) {
  if (L.sw <= 0) return; const s = L.sw;
  c.beginPath(); c.roundRect(s / 2, s / 2, L.w - s, L.h - s, Math.max(0, Math.min(L.r - s / 2, L.w / 2, L.h / 2))); c.strokeStyle = L.stroke; c.lineWidth = s; c.lineJoin = 'round'; c.stroke();
}

/* ---------- outline (sticker stroke) ---------- */
function outlined(src, sw, color) {
  sw = Math.max(1, Math.round(sw)); const o = mkCanvas(src.width + sw * 2, src.height + sw * 2), x = g2(o);
  const steps = clamp(Math.round(sw * 2.2), 12, 48);
  for (let i = 0; i < steps; i++) { const a = i / steps * Math.PI * 2; x.drawImage(src, sw + Math.cos(a) * sw, sw + Math.sin(a) * sw); }
  x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, o.width, o.height);
  x.globalCompositeOperation = 'source-over'; x.drawImage(src, sw, sw); return o;
}

/* ---------- pictures (cached rendering of each layer) ---------- */
const SKIP = new Set(['x', 'y', 'rot', 'opacity', 'blend', 'adj', '_c', 'canvas', 'src', 'visible', 'locked', 'name', 'id', 'clipTo', 'flipX', 'flipY', 'pixel', 'mask', 'children', 'fx']);
function picKey(L, k) {
  const st = L.fx.stroke, sk = st.on ? `${st.w}|${st.color}` : '';
  if (L.type === 'raster') return `r${L.ver}|${sk}|${fxKey(L)}`;
  if (L.type === 'image') return `i${L.srcVer}|${sk}|${st.on || hasStyles(L) ? Math.round(L.w) + 'x' + Math.round(L.h) : ''}|${fxKey(L)}`;
  if (L.type === 'group') return `g${L.gver || 0}|${k}|${sk}|${fxKey(L)}|${Math.round(L.w)}x${Math.round(L.h)}`;
  return k + JSON.stringify(L, (key, v) => SKIP.has(key) ? undefined : v) + sk + fxKey(L);
}
function getPic(L, k = 1) {
  const key = picKey(L, k); if (L._c && L._c.key === key) return L._c;
  let cv, sx = 1, sy = 1, ox = 0, oy = 0, own = false;
  if (L.type === 'raster') cv = L.canvas;
  else if (L.type === 'image') { cv = L.src; sx = L.src.width / L.w; sy = L.src.height / L.h; }
  else if (L.type === 'group') {
    const b = L.gb, kk = clamp(k * Math.max(L.w / b.w, L.h / b.h, 1), 0.1, 4); cv = mkCanvas(b.w * kk, b.h * kk); const c = g2(cv); c.scale(kk, kk); c.translate(-b.x, -b.y);
    for (const ch of L.children) if (ch.type === 'adjust') applyAdjust(c, ch, kk, L.children); else drawLayer(c, ch, kk, L.children);
    sx = cv.width / L.w; sy = cv.height / L.h; own = true;
  }
  else {
    if (L.type === 'text') measureText(L);
    let x0 = 0, y0 = 0, x1 = L.w, y1 = L.h; const m = (L.type === 'icon' ? L.iw * Math.max(L.w, L.h) / 24 : (L.sw || 0)) + 2 + (L.type === 'bubble' ? Math.min(L.w, L.h) * 0.16 : 0);
    if (L.type === 'bubble') { x0 = Math.min(0, L.tx); y0 = Math.min(0, L.ty); x1 = Math.max(L.w, L.tx); y1 = Math.max(L.h, L.ty); }
    x0 -= m; y0 -= m; x1 += m; y1 += m;
    cv = mkCanvas((x1 - x0) * k, (y1 - y0) * k); const c = g2(cv); c.scale(k, k); c.translate(-x0, -y0);
    if (L.type === 'text') (L.arc ? paintArcText : paintText)(c, L); else if (L.type === 'shape') paintShape(c, L); else if (L.type === 'bubble') paintBubble(c, L); else if (L.type === 'panel') paintPanel(c, L);
    else if (L.type === 'path') paintPath(c, L); else if (L.type === 'icon') paintIcon(c, L);
    sx = sy = k; ox = x0; oy = y0; own = true;
  }
  if (hasStyles(L)) { cv = applyStyles(own ? cv : cloneCanvas(cv), L, (sx + sy) / 2); own = true; }
  if (L.mask && L.mask.on) { cv = applyMaskPic(own ? cv : cloneCanvas(cv), L, sx, sy, ox, oy); own = true; }
  let pad = 0; const st = L.fx.stroke;
  if (st.on && st.w > 0 && L.type !== 'panel') { const px = st.w * sx; cv = outlined(cv, px, st.color); pad = Math.max(1, Math.round(px)); }
  L._c = { key, cv, sx, sy, ox, oy, pad }; return L._c;
}
function filterStr(a, k = 1) {
  if (!a) return ''; let f = '';
  if (a.b !== 100) f += `brightness(${a.b}%) `; if (a.c !== 100) f += `contrast(${a.c}%) `; if (a.s !== 100) f += `saturate(${a.s}%) `;
  if (a.h) f += `hue-rotate(${a.h}deg) `; if (a.gray) f += `grayscale(${a.gray}%) `; if (a.sepia) f += `sepia(${a.sepia}%) `; if (a.inv) f += `invert(${a.inv}%) `;
  if (a.blur) f += `blur(${a.blur * k}px)`; return f.trim();
}
function drawBody(c, L, k) {
  if (L.type === 'raster') {
    if (S.stroke && S.stroke.L === L) { const t = S.stroke.preview(); if (L.mask && L.mask.on) { const tc = g2(t); tc.globalCompositeOperation = 'destination-in'; tc.drawImage(L.mask.cv, 0, 0); tc.globalCompositeOperation = 'source-over'; } c.drawImage(t, L.x, L.y); return; }
    const p = getPic(L, k); c.drawImage(p.cv, L.x - p.pad, L.y - p.pad); return;
  }
  const p = getPic(L, k);
  c.save(); c.translate(L.x + L.w / 2, L.y + L.h / 2); if (L.rot) c.rotate(L.rot * Math.PI / 180);
  if (L.flipX || L.flipY) c.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1);
  if (L.type === 'image') { c.imageSmoothingEnabled = !L.pixel; c.imageSmoothingQuality = 'high'; }
  c.drawImage(p.cv, -L.w / 2 + p.ox - p.pad / p.sx, -L.h / 2 + p.oy - p.pad / p.sy, p.cv.width / p.sx, p.cv.height / p.sy);
  if (L.type === 'panel') { c.translate(-L.w / 2, -L.h / 2); paintPanelBorder(c, L); }
  c.restore();
}
function drawLayer(c, L, k = 1, list = Ls()) {
  if (!L.visible || L.opacity <= 0) return;
  if (L.type === 'adjust') return applyAdjust(c, L, k, list);
  c.save(); c.globalAlpha = L.opacity; c.globalCompositeOperation = L.blend;
  const f = filterStr(L.adj, k); if (f) c.filter = f;
  if (L.clipTo) { const P = findIn(list, L.clipTo); if (P && P.visible) { panelPath(c, P); c.clip(); } }
  const g = L.fx.glow, sh = L.fx.shadow;
  if (g.on) { c.save(); c.shadowColor = g.color; c.shadowBlur = g.blur * k; drawBody(c, L, k); drawBody(c, L, k); c.restore(); }
  if (sh.on) { c.shadowColor = hexA(sh.color, sh.a); c.shadowOffsetX = sh.x * k; c.shadowOffsetY = sh.y * k; c.shadowBlur = sh.blur * k; }
  drawBody(c, L, k);
  c.restore();
}
function composite(c, d = S.doc, k = 1, fi = d.fi, opt = {}) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  if (opt.bg) { c.fillStyle = opt.bg; c.fillRect(0, 0, c.canvas.width, c.canvas.height); }
  c.scale(k, k); c.imageSmoothingEnabled = !d.pixel;
  if (opt.onion && d.onion && fi > 0) {
    const t = mkCanvas(d.w, d.h), tc = g2(t); const prev = d.frames[fi - 1].layers; for (const L of prev) drawLayer(tc, L, 1, prev);
    c.globalAlpha = 0.28; c.drawImage(t, 0, 0); c.globalAlpha = 1;
  }
  const list = d.frames[fi].layers; for (const L of list) drawLayer(c, L, k, list);
  c.restore();
}
function renderDoc(d, k = 1, fi = d.fi, opt = {}) { const c = mkCanvas(d.w * k, d.h * k); composite(g2(c), d, k, fi, opt); return c; }

/* ---------- history (copy-on-write rasters) ---------- */
function cloneLayer(L, newId) {
  const n = { ...L, fx: JSON.parse(JSON.stringify(L.fx)), adj: { ...L.adj }, _c: null };
  if (L.grad) n.grad = [...L.grad];
  if (L.mask) n.mask = { ...L.mask };
  if (L.p) n.p = { ...L.p };
  if (L.pts) n.pts = L.pts.map(q => ({ ...q }));
  if (L.children) n.children = newId ? L.children.map(ch => cloneLayer(ch, true)) : L.children;
  if (newId) n.id = uid();
  return n;
}
function editRaster(L) { L.canvas = cloneCanvas(L.canvas); L.ver++; L._c = null; return g2(L.canvas); }
function snapDoc(d = S.doc) { return { fi: d.fi, active: d.active, w: d.w, h: d.h, frames: d.frames.map(f => ({ id: f.id, layers: f.layers.map(l => cloneLayer(l)) })) }; }
function restoreSnap(d, s) { d.fi = Math.min(s.fi, s.frames.length - 1); d.active = s.active; d.w = s.w; d.h = s.h; d.frames = s.frames.map(f => ({ id: f.id, layers: f.layers.map(l => cloneLayer(l)) })); }
function pushHist(label) { const d = S.doc; if (!d) return; const s = snapDoc(d); s.label = label || (TOOLS[S.tool] ? TOOLS[S.tool].n : 'Edit'); d.undo.push(s); if (d.undo.length > 60) d.undo.shift(); d.redo = []; }
let _hp = 0;
function touchHist() { const t = performance.now(); if (t - _hp > 700) pushHist(); _hp = t; }
function undo() { const d = S.doc; if (!d || !d.undo.length) return toast('Nothing to undo'); d.redo.push(snapDoc(d)); restoreSnap(d, d.undo.pop()); afterRestore(); }
function redo() { const d = S.doc; if (!d || !d.redo.length) return toast('Nothing to redo'); d.undo.push(snapDoc(d)); restoreSnap(d, d.redo.pop()); afterRestore(); }
function afterRestore() { S.stroke = null; layoutView(); markChanged(true); }

/* ---------- storage ---------- */
const DB = {
  db: null,
  open() { return new Promise(r => { try { const q = indexedDB.open('fizzcanvas', 1); q.onupgradeneeded = () => { const db = q.result; db.createObjectStore('projects', { keyPath: 'id' }); db.createObjectStore('lib', { keyPath: 'id' }); }; q.onsuccess = () => { this.db = q.result; r(this.db); }; q.onerror = () => r(null); } catch (e) { r(null); } }); },
  tx(store, mode, fn) { return new Promise(r => { if (!this.db) return r(null); try { const t = this.db.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => r(q && q.result); t.onerror = () => r(null); } catch (e) { r(null); } }); },
  put(store, v) { return this.tx(store, 'readwrite', s => s.put(v)); },
  all(store) { return this.tx(store, 'readonly', s => s.getAll()); },
  del(store, id) { return this.tx(store, 'readwrite', s => s.delete(id)); }
};
function serLayer(L) {
  const o = { ...L }; delete o._c; if (L.type === 'raster') o.canvas = L.canvas.toDataURL(); if (L.type === 'image') o.src = L.src.toDataURL();
  if (L.mask) o.mask = { ...L.mask, cv: L.mask.cv.toDataURL() }; if (L.children) o.children = L.children.map(serLayer); return o;
}
async function deserLayer(o) {
  const L = { ...o }; if (o.type === 'raster') L.canvas = await urlToCanvas(o.canvas); if (o.type === 'image') L.src = await urlToCanvas(o.src);
  if (o.mask && o.mask.cv) L.mask = { ...o.mask, cv: await urlToCanvas(o.mask.cv) }; if (o.children) L.children = await Promise.all(o.children.map(deserLayer));
  L._c = null; ensureFx(L); return L;
}
function docThumb(d, max = 320) { const k = Math.min(max / d.w, max / d.h); const c = renderDoc(d, k, 0); return c.toDataURL('image/jpeg', 0.8); }
function serDoc(d) {
  const keep = ['id', 'name', 'w', 'h', 'mode', 'pixel', 'fps', 'grid', 'gridSize', 'onion', 'tile', 'thirds', 'safe', 'active', 'created'];
  const o = {}; keep.forEach(k => o[k] = d[k]); o.fi = 0; o.frames = d.frames.map(f => ({ id: f.id, layers: f.layers.map(serLayer) })); o.updated = Date.now(); o.app = 'fizzcanvas'; o.v = 1; return o;
}
async function deserDoc(o) {
  const d = newDoc({ w: o.w, h: o.h, bg: 'transparent' }); Object.assign(d, o); d.undo = []; d.redo = []; d.view = null; d.fi = 0;
  d.frames = await Promise.all(o.frames.map(async f => ({ id: f.id, layers: await Promise.all(f.layers.map(deserLayer)) })));
  return d;
}
let _saveT = 0;
function scheduleSave() { clearTimeout(_saveT); _saveT = setTimeout(saveNow, 2500); }
async function saveNow() {
  const d = S.doc; if (!d || S.stroke || S.playing) return;
  try { const o = serDoc(d); o.thumb = docThumb(d); await DB.put('projects', o); UI.saved && UI.saved(); } catch (e) { console.warn('save failed', e); }
}

/* ---------- view ---------- */
const V = { stage: null, view: null, vc: null, ov: null, oc: null, dpr: 1 };
function layoutView() {
  const d = S.doc; if (!d) return;
  if (V.view.width !== d.w || V.view.height !== d.h) { V.view.width = d.w; V.view.height = d.h; }
  const s = V.view.style; s.left = S.ox + 'px'; s.top = S.oy + 'px'; s.width = d.w * S.zoom + 'px'; s.height = d.h * S.zoom + 'px';
  V.view.classList.toggle('px', S.zoom >= 2 || d.pixel);
  const z = $('#zoomv'); if (z) z.textContent = Math.round(S.zoom * 100) + '%';
  S.dirty = true;
}
function fitView() {
  const d = S.doc; if (!d) return; const r = V.stage.getBoundingClientRect();
  let z = Math.min((r.width - 72) / d.w, (r.height - 72) / d.h);
  if (d.pixel && z > 1) z = Math.floor(z); else z = Math.min(z, 1);
  S.zoom = Math.max(0.02, z); S.ox = (r.width - d.w * S.zoom) / 2; S.oy = (r.height - d.h * S.zoom) / 2; layoutView();
}
function zoomAt(z, sx, sy) {
  const d = S.doc; if (!d) return; z = clamp(z, 0.02, 64);
  if (sx === undefined) { const r = V.stage.getBoundingClientRect(); sx = r.width / 2; sy = r.height / 2; }
  const dx = (sx - S.ox) / S.zoom, dy = (sy - S.oy) / S.zoom; S.zoom = z; S.ox = sx - dx * z; S.oy = sy - dy * z; layoutView();
}
function toDoc(e) { const r = V.stage.getBoundingClientRect(); const sx = e.clientX - r.left, sy = e.clientY - r.top; return { x: (sx - S.ox) / S.zoom, y: (sy - S.oy) / S.zoom, sx, sy }; }
const toScr = (x, y) => [S.ox + x * S.zoom, S.oy + y * S.zoom];

function req() { S.dirty = true; }
function markChanged(full) { if (S._quiet) return; S.dirty = true; scheduleSave(); UI.changed && UI.changed(full); }
function loop() {
  try {
    if (S.doc && V.vc) {
      if (S.dirty) { S.dirty = false; composite(V.vc, S.doc, 1, S.doc.fi, { onion: !S.playing }); }
      drawOverlay();
    }
  } catch (e) { console.error(e); }
  requestAnimationFrame(loop);
}

/* ---------- toast ---------- */
function toast(msg, ms = 2200) {
  if (S._quiet) return; const box = $('#toasts'); while (box.children.length > 1) box.firstChild.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 400);
}
const UI = {};
