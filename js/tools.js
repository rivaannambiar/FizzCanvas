/* Fizz Canvas — tools, pointer handling, selection, overlay */
'use strict';
const TOOLS = {
  move:     { n: 'Move & resize', k: 'V', i: 'mouse-pointer-2', h: 'Click anything to select it. Drag to move, pull the corner dots to resize, the top dot to rotate. Alt + drag makes a copy.' },
  select:   { n: 'Select area', k: 'M', i: 'square-dashed', h: 'Drag to select an area. Shift adds, Alt subtracts. Then paint, fill, delete or Lift it to its own layer.' },
  lasso:    { n: 'Lasso', k: 'L', i: 'lasso', h: 'Draw freely around what you want to select.' },
  wand:     { n: 'Magic wand', k: 'W', i: 'wand', h: 'Click a color to select everything similar. Turn up Tolerance to grab more.' },
  qsel:     { n: 'Quick select', k: 'A', i: 'square-dashed-mouse-pointer', h: 'Paint over what you want to select. Alt + paint removes from the selection.' },
  crop:     { n: 'Crop', k: 'C', i: 'crop', h: 'Drag the area to keep, then press Enter or Apply crop.' },
  brush:    { n: 'Brush', k: 'B', i: 'brush', h: 'Paint on the selected paint layer. [ and ] change size. Shift + click draws a straight line.' },
  pencil:   { n: 'Pixel pencil', k: 'P', i: 'pencil', h: 'Crisp, hard pixels — perfect for game sprites. Turn on Mirror for symmetrical characters.' },
  eraser:   { n: 'Eraser', k: 'E', i: 'eraser', h: 'Rub out parts of the selected paint layer.' },
  fill:     { n: 'Fill bucket', k: 'G', i: 'paint-bucket', h: 'Click to fill an area with your main color. On a shape or text, it recolors it.' },
  gradient: { n: 'Gradient', k: 'N', i: 'blend', h: 'Drag to blend from your main color to your second color.' },
  picker:   { n: 'Color picker', k: 'I', i: 'pipette', h: 'Click any color on the canvas to use it. Alt + click sets the second color.' },
  clone:    { n: 'Clone stamp', k: 'S', i: 'stamp', h: 'Alt + click the spot to copy from, then paint to copy it somewhere else.' },
  heal:     { n: 'Healing brush', k: 'J', i: 'bandage', h: 'Paint over a spot, scratch or small object and it melts into its surroundings.' },
  retouch:  { n: 'Retouch', k: 'R', i: 'droplet', h: 'Smudge, blur, sharpen, lighten or darken by brushing over the picture.' },
  text:     { n: 'Text', k: 'T', i: 'type', h: 'Click to add text. Pick a ready-made style in Assets for an instant thumbnail look.' },
  pen:      { n: 'Pen', k: 'Y', i: 'pen-tool', h: 'Click to add points, drag to curve. Click the first point to close, Enter to finish. Drag points of a selected path to edit it.' },
  shape:    { n: 'Shapes', k: 'U', i: 'shapes', h: 'Drag to draw a shape. Shift keeps it even, Alt draws from the center.' },
  bubble:   { n: 'Speech bubble', k: 'Q', i: 'message-circle', h: 'Drag to add a comic bubble, then drag the yellow dot to point the tail.' },
  panel:    { n: 'Comic panel', k: 'K', i: 'layout-panel-left', h: 'Drag to draw a comic panel. Ready layouts are in the Comic tab.' },
  hand:     { n: 'Hand', k: 'H', i: 'hand', h: 'Drag to move around. Hold Space with any tool to do the same.' },
  zoom:     { n: 'Zoom', k: 'Z', i: 'zoom-in', h: 'Click to zoom in, Alt + click to zoom out. Ctrl + scroll also zooms.' }
};
const H = {};
let drag = null;
const T = () => H[S.tool] || {};
const rotv = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const unrot = (x, y, a) => rotv(x, y, -a);
const normRect = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });

function setTool(t) {
  if (!TOOLS[t]) return; if (S.tool === 'pen' && t !== 'pen' && S.penL) finishPen(); S.tool = t; S.preview = null; drag = null;
  if (t !== 'crop') S.cropRect = null;
  V.stage && (V.stage.style.cursor = { hand: 'grab', zoom: 'zoom-in', text: 'text', move: 'default' }[t] || 'crosshair');
  UI.toolChanged && UI.toolChanged();
}

/* ---------- pointer ---------- */
function initPointer() {
  const st = V.stage;
  st.addEventListener('pointerdown', e => {
    if (!S.doc || e.button === 2) return;
    e.preventDefault(); const ae = document.activeElement; if (ae && ae !== document.body && ae.blur) ae.blur();
    st.setPointerCapture(e.pointerId); const p = toDoc(e); S.cursor = p;
    if (e.button === 1 || S.space || S.tool === 'hand') { drag = { pan: true, sx: p.sx, sy: p.sy, ox: S.ox, oy: S.oy }; st.style.cursor = 'grabbing'; return; }
    if (S.playing) UI.stopPlay();
    p.pr = e.pointerType === 'pen' && S.o.pressure ? (e.pressure || 0.5) : 1;
    drag = {}; try { T().down && T().down(p, e); } catch (err) { console.error(err); drag = null; }
  });
  st.addEventListener('pointermove', e => {
    if (!S.doc) return; const p = toDoc(e); S.cursor = p; S.cursorIn = true;
    if (drag && drag.pan) { S.ox = drag.ox + p.sx - drag.sx; S.oy = drag.oy + p.sy - drag.sy; layoutView(); return; }
    if (!drag) { T().hover && T().hover(p, e); return; }
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; const list = evs.length ? evs : [e];
    for (const ev of list) { const q = toDoc(ev); q.pr = ev.pointerType === 'pen' && S.o.pressure ? (ev.pressure || 0.5) : 1; try { T().move && T().move(q, ev); } catch (err) { console.error(err); } }
  });
  const end = e => {
    if (!drag) return; const was = drag; const p = toDoc(e);
    if (was.pan) { setTool(S.tool); drag = null; return; }
    try { T().up && T().up(p, e); } catch (err) { console.error(err); }
    drag = null;
  };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  st.addEventListener('pointerleave', () => { S.cursorIn = false; });
  st.addEventListener('wheel', e => {
    e.preventDefault(); const r = st.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) zoomAt(S.zoom * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
    else { S.ox -= e.shiftKey ? e.deltaY : e.deltaX; S.oy -= e.shiftKey ? 0 : e.deltaY; layoutView(); }
  }, { passive: false });
  st.addEventListener('dblclick', () => { const L = AL(); if (L && (L.type === 'text' || L.type === 'bubble')) UI.focusText(); });
  st.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- painting engine ---------- */
function paintable() {
  const d = S.doc; let L = AL();
  if (L && L.type === 'raster' && !L.visible) { toast('That layer is hidden — showing it so you can paint'); L.visible = true; }
  if (!L || L.type !== 'raster') { L = rasterL('Paint ' + (Ls().filter(l => l.type === 'raster').length + 1)); addLayer(L); toast('Painting on a new paint layer'); UI.changed(true); }
  return L;
}
function beginStroke(L, mode) {
  const d = S.doc, buf = mkCanvas(d.w, d.h), bc = g2(buf), tmp = mkCanvas(d.w, d.h), tc = g2(tmp), op = S.o.opacity;
  bc.setTransform(1, 0, 0, 1, -L.x, -L.y);
  S.stroke = { L, mode, buf, bc, last: null, rem: 0, needClip: false,
    preview() {
      if (this.needClip) { clipStrokeToSel(); this.needClip = false; }
      tc.globalCompositeOperation = 'source-over'; tc.globalAlpha = 1; tc.clearRect(0, 0, tmp.width, tmp.height); tc.drawImage(L.canvas, 0, 0);
      tc.globalAlpha = op; tc.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over'; tc.drawImage(buf, 0, 0);
      tc.globalAlpha = 1; tc.globalCompositeOperation = 'source-over'; return tmp;
    } };
  return S.stroke;
}
function clipStrokeToSel() { const s = S.stroke; if (!S.sel || !s) return; const c = s.bc; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(S.sel.mask, -s.L.x, -s.L.y); c.restore(); }
function endStroke() {
  const s = S.stroke; if (!s) return; clipStrokeToSel(); S.stroke = null;
  const c = editRaster(s.L); c.globalAlpha = S.o.opacity; c.globalCompositeOperation = s.mode === 'erase' ? 'destination-out' : 'source-over';
  c.drawImage(s.buf, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; markChanged();
}
function mirrors(p) {
  const d = S.doc, o = S.o, px = d.pixel || S.tool === 'pencil' ? 1 : 0, out = [p];
  if (o.mirrorX) out.push({ x: d.w - p.x - px * 0, y: p.y, mx: 1 });
  if (o.mirrorY) out.push({ x: p.x, y: d.h - p.y, my: 1 });
  if (o.mirrorX && o.mirrorY) out.push({ x: d.w - p.x, y: d.h - p.y, mx: 1, my: 1 });
  return out;
}
let _dab = { k: '' };
function dabImg(size, col, hard) {
  const k = size.toFixed(1) + col + hard; if (_dab.k === k) return _dab.c;
  const s = Math.ceil(size) + 2, c = mkCanvas(s, s), x = g2(c), g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, size / 2);
  g.addColorStop(0, col); g.addColorStop(clamp(hard, 0, 0.97), col); g.addColorStop(1, hexA(col, 0)); x.fillStyle = g; x.fillRect(0, 0, s, s);
  _dab = { k, c }; return c;
}
function bres(a, b, fn) {
  let x0 = Math.floor(a.x), y0 = Math.floor(a.y); const x1 = Math.floor(b.x), y1 = Math.floor(b.y);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
  for (let i = 0; i < 20000; i++) { fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
}
function brushKind() { if (S.tool === 'pencil') return 'pixel'; if (S.tool === 'eraser' && S.doc.pixel) return 'pixel'; return S.o.brush; }
function seg(a, b, pr = 1) {
  const kind = brushKind();
  if (kind === 'pixel') {
    const d = S.doc, n = Math.max(1, Math.round(S.o.size)), h = n >> 1, c = S.stroke.bc; c.fillStyle = S.stroke.mode === 'erase' ? '#000' : S.fg;
    bres(a, b, (x, y) => {
      const X = x - h, Y = y - h; c.fillRect(X, Y, n, n);
      if (S.o.mirrorX) c.fillRect(d.w - X - n, Y, n, n);
      if (S.o.mirrorY) c.fillRect(X, d.h - Y - n, n, n);
      if (S.o.mirrorX && S.o.mirrorY) c.fillRect(d.w - X - n, d.h - Y - n, n, n);
    });
    return;
  }
  const A = mirrors(a), B = mirrors(b); for (let i = 0; i < A.length; i++) dabLine(A[i], B[i], pr, kind, i);
}
function dabLine(a, b, pr, kind, idx) {
  const s = S.stroke, c = s.bc, o = S.o, col = s.mode === 'erase' ? '#000000' : S.fg, size = Math.max(1, o.size * pr);
  if (kind === 'round' && o.hard >= 0.9) { c.strokeStyle = col; c.lineWidth = size; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x + 0.01, b.y); c.stroke(); return; }
  if (kind === 'round' || kind === 'soft') {
    const img = dabImg(size, col, kind === 'soft' ? 0 : o.hard), sp = Math.max(1, size * 0.1), dd = Math.hypot(b.x - a.x, b.y - a.y);
    let t = idx === 0 ? s.rem : 0;
    while (t <= dd) { const f = dd ? t / dd : 0; c.drawImage(img, a.x + (b.x - a.x) * f - img.width / 2, a.y + (b.y - a.y) * f - img.height / 2); t += sp; }
    if (idx === 0) s.rem = t - dd; return;
  }
  if (kind === 'spray') { c.fillStyle = col; const n = Math.ceil(size * 0.5); for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()) * size / 2, t = Math.random() * 6.283; c.fillRect(b.x + Math.cos(t) * r, b.y + Math.sin(t) * r, 1.3, 1.3); } return; }
  if (kind === 'marker') {
    c.fillStyle = col; const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
    for (let i = 0; i <= steps; i++) { const t = i / steps; c.save(); c.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); c.rotate(-Math.PI / 4); c.fillRect(-size / 2, -size * 0.12, size, size * 0.24); c.restore(); }
    return;
  }
  if (kind === 'chalk') {
    c.fillStyle = col; const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
    for (let i = 0; i <= steps; i++) { const t = i / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; for (let j = 0; j < size / 3; j++) { const r = Math.random() * size / 2, q = Math.random() * 6.283; c.globalAlpha = Math.random() * 0.8; c.fillRect(x + Math.cos(q) * r, y + Math.sin(q) * r, 2, 2); } }
    c.globalAlpha = 1;
  }
}
const paintTool = mode => ({
  down(p, e) {
    const L = paintable(); pushHist(); beginStroke(L, mode);
    const start = e.shiftKey && S.lastPaint ? S.lastPaint : p; seg(start, { x: p.x + 0.01, y: p.y }, p.pr); S.stroke.last = p; S.stroke.needClip = true; req();
  },
  move(p) { const s = S.stroke; if (!s) return; seg(s.last, p, p.pr); s.last = p; s.needClip = true; req(); },
  up(p) { S.lastPaint = p; endStroke(); }
});
H.brush = paintTool('paint'); H.pencil = paintTool('paint'); H.eraser = paintTool('erase');

/* ---------- fill & masks ---------- */
function floodMask(id, x, y, tol, contig) {
  const w = id.width, h = id.height, D = id.data, m = new Uint8Array(w * h), i0 = (y * w + x) * 4, r = D[i0], g = D[i0 + 1], b = D[i0 + 2], a = D[i0 + 3];
  const ok = j => { const k = j * 4; return Math.abs(D[k] - r) <= tol && Math.abs(D[k + 1] - g) <= tol && Math.abs(D[k + 2] - b) <= tol && Math.abs(D[k + 3] - a) <= tol; };
  if (!contig) { for (let j = 0; j < w * h; j++) if (ok(j)) m[j] = 1; return m; }
  const st = [x, y];
  while (st.length) {
    const cy = st.pop(); let cx = st.pop(); let j = cy * w + cx;
    while (cx >= 0 && !m[j] && ok(j)) { cx--; j--; } cx++; j++;
    let up = false, dn = false;
    while (cx < w && !m[j] && ok(j)) {
      m[j] = 1;
      if (cy > 0) { const u = j - w; if (!m[u] && ok(u)) { if (!up) { st.push(cx, cy - 1); up = true; } } else up = false; }
      if (cy < h - 1) { const v = j + w; if (!m[v] && ok(v)) { if (!dn) { st.push(cx, cy + 1); dn = true; } } else dn = false; }
      cx++; j++;
    }
  }
  return m;
}
function maskToCanvas(m, w, h) { const c = mkCanvas(w, h), id = new ImageData(w, h); for (let j = 0; j < m.length; j++) if (m[j]) { const k = j * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = id.data[k + 3] = 255; } g2(c).putImageData(id, 0, 0); return c; }
function layerAlone(L) { const d = S.doc, c = mkCanvas(d.w, d.h); drawLayer(g2(c), L, 1); return c; }
H.fill = {
  down(p) {
    drag = null; const L = AL(); if (!L) return;
    if (['shape', 'bubble', 'panel'].includes(L.type) && !L.locked) { pushHist(); L.fill = S.fg; L.noFill = false; L.grad = null; markChanged(true); toast('Recolored ' + L.name); return; }
    if (L.type === 'text') { pushHist(); L.color = S.fg; L.grad = null; markChanged(true); toast('Recolored text'); return; }
    const d = S.doc, x = Math.floor(p.x), y = Math.floor(p.y); if (x < 0 || y < 0 || x >= d.w || y >= d.h) return;
    const T2 = L.type === 'raster' ? L : paintable();
    const src = S.o.sample === 'all' ? renderDoc(d) : layerAlone(T2);
    const mc = maskToCanvas(floodMask(g2(src).getImageData(0, 0, d.w, d.h), x, y, S.o.tol, S.o.contig), d.w, d.h);
    if (S.sel) { const c = g2(mc); c.globalCompositeOperation = 'destination-in'; c.drawImage(S.sel.mask, 0, 0); }
    pushHist(); const col = mkCanvas(d.w, d.h), cc = g2(col); cc.fillStyle = S.fg; cc.fillRect(0, 0, d.w, d.h); cc.globalCompositeOperation = 'destination-in'; cc.drawImage(mc, 0, 0);
    const c = editRaster(T2); c.globalAlpha = S.o.opacity; c.drawImage(col, -T2.x, -T2.y); c.globalAlpha = 1; markChanged();
  }
};

/* ---------- selection ---------- */
function setSel(m, mode = 'new', path = null) {
  if (mode !== 'new' && S.sel) { const c = g2(S.sel.mask); c.globalCompositeOperation = mode === 'add' ? 'source-over' : mode === 'sub' ? 'destination-out' : 'destination-in'; c.drawImage(m, 0, 0); c.globalCompositeOperation = 'source-over'; S.sel.path = null; }
  else S.sel = { mask: m, path };
  analyzeSel(); UI.selChanged && UI.selChanged(); req();
}
function analyzeSel() {
  const s = S.sel, d = S.doc, w = d.w, h = d.h, D = g2(s.mask).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1; const ea = new ImageData(w, h), eb = new ImageData(w, h);
  const on = j => D[j * 4 + 3] > 127;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const j = y * w + x; if (!on(j)) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (!s.path && (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !on(j - 1) || !on(j + 1) || !on(j - w) || !on(j + w))) {
      const k = j * 4, v = ((x + y) >> 2) & 1 ? 255 : 0; ea.data[k] = ea.data[k + 1] = ea.data[k + 2] = v; ea.data[k + 3] = 255; eb.data[k] = eb.data[k + 1] = eb.data[k + 2] = 255 - v; eb.data[k + 3] = 255;
    }
  }
  if (x1 < 0) { S.sel = null; return; }
  s.b = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  if (!s.path) { s.ea = mkCanvas(w, h); g2(s.ea).putImageData(ea, 0, 0); s.eb = mkCanvas(w, h); g2(s.eb).putImageData(eb, 0, 0); }
}
function inSel(p) { if (!S.sel) return false; const x = Math.floor(p.x), y = Math.floor(p.y); if (x < 0 || y < 0 || x >= S.doc.w || y >= S.doc.h) return false; return g2(S.sel.mask).getImageData(x, y, 1, 1).data[3] > 127; }
H.select = {
  down(p, e) { drag.mode = e.shiftKey ? 'add' : e.altKey ? 'sub' : S.o.selMode; drag.a = p; S.preview = { kind: 'sel', shape: S.o.selShape, a: p, b: p }; },
  move(p, e) { let b = p; if (e.shiftKey && drag.mode !== 'add') { const s = Math.max(Math.abs(p.x - drag.a.x), Math.abs(p.y - drag.a.y)); b = { x: drag.a.x + Math.sign(p.x - drag.a.x) * s, y: drag.a.y + Math.sign(p.y - drag.a.y) * s }; } S.preview.b = b; },
  up() {
    const P = S.preview; S.preview = null; const r = normRect(P.a, P.b);
    if (r.w < 2 && r.h < 2) { if (drag.mode === 'new') Ops.deselect(); return; }
    const d = S.doc; r.x = Math.round(r.x); r.y = Math.round(r.y); r.w = Math.round(r.w); r.h = Math.round(r.h);
    const m = mkCanvas(d.w, d.h), c = g2(m); c.fillStyle = '#fff'; c.beginPath();
    if (P.shape === 'ellipse') c.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2); else c.rect(r.x, r.y, r.w, r.h);
    c.fill(); setSel(m, drag.mode, { type: P.shape, r });
  }
};
H.lasso = {
  down(p, e) { drag.mode = e.shiftKey ? 'add' : e.altKey ? 'sub' : S.o.selMode; drag.pts = [p]; S.preview = { kind: 'lasso', pts: drag.pts }; },
  move(p) { const l = drag.pts[drag.pts.length - 1]; if (Math.hypot(p.x - l.x, p.y - l.y) * S.zoom > 2) drag.pts.push(p); },
  up() {
    S.preview = null; const pts = drag.pts; if (pts.length < 3) { if (drag.mode === 'new') Ops.deselect(); return; }
    const d = S.doc, m = mkCanvas(d.w, d.h), c = g2(m); c.fillStyle = '#fff'; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.fill();
    setSel(m, drag.mode, { type: 'poly', pts });
  }
};
H.wand = {
  down(p, e) {
    drag = null; const d = S.doc, x = Math.floor(p.x), y = Math.floor(p.y); if (x < 0 || y < 0 || x >= d.w || y >= d.h) return;
    const L = AL(); const src = S.o.sample === 'all' || !L ? renderDoc(d) : layerAlone(L);
    setSel(maskToCanvas(floodMask(g2(src).getImageData(0, 0, d.w, d.h), x, y, S.o.tol, S.o.contig), d.w, d.h), e.shiftKey ? 'add' : e.altKey ? 'sub' : S.o.selMode, null);
  }
};
H.crop = {
  down(p) { drag.a = p; S.cropRect = null; S.preview = { kind: 'crop', a: p, b: p }; },
  move(p) { S.preview.b = p; },
  up() {
    const r = normRect(S.preview.a, S.preview.b); const d = S.doc;
    r.x = Math.round(clamp(r.x, 0, d.w)); r.y = Math.round(clamp(r.y, 0, d.h)); r.w = Math.round(Math.min(r.w, d.w - r.x)); r.h = Math.round(Math.min(r.h, d.h - r.y));
    if (r.w < 4 || r.h < 4) { S.preview = null; return; }
    S.cropRect = r; S.preview = { kind: 'crop', a: { x: r.x, y: r.y }, b: { x: r.x + r.w, y: r.y + r.h } }; UI.toolOpts();
  }
};
function pick(p, e) {
  const x = Math.floor(p.x), y = Math.floor(p.y); if (x < 0 || y < 0 || x >= S.doc.w || y >= S.doc.h) return;
  const D = V.vc.getImageData(x, y, 1, 1).data; if (D[3] < 10) return; const hx = rgbHex(D[0], D[1], D[2]);
  if (e.altKey) S.bg = hx; else S.fg = hx; UI.colors();
}
H.picker = { down: pick, move: pick, up() { UI.addRecent(S.fg); } };
H.gradient = {
  down(p) { drag.L = paintable(); drag.a = p; S.preview = { kind: 'line', a: p, b: p }; },
  move(p, e) { let b = p; if (e.shiftKey) { const a = drag.a, ang = Math.round(Math.atan2(p.y - a.y, p.x - a.x) / (Math.PI / 4)) * Math.PI / 4, r = Math.hypot(p.x - a.x, p.y - a.y); b = { x: a.x + Math.cos(ang) * r, y: a.y + Math.sin(ang) * r }; } S.preview.b = b; },
  up() {
    const a = drag.a, b = S.preview.b; S.preview = null; const dist = Math.hypot(b.x - a.x, b.y - a.y); if (dist < 2) return;
    pushHist(); const d = S.doc, g = mkCanvas(d.w, d.h), gc = g2(g);
    const t = S.o.grad, ang = Math.atan2(b.y - a.y, b.x - a.x);
    const gr = t === 'radial' ? gc.createRadialGradient(a.x, a.y, 0, a.x, a.y, dist) : t === 'conic' && gc.createConicGradient ? gc.createConicGradient(ang, a.x, a.y) : t === 'reflect' ? gc.createLinearGradient(2 * a.x - b.x, 2 * a.y - b.y, b.x, b.y) : gc.createLinearGradient(a.x, a.y, b.x, b.y);
    let cols = (typeof GRAD_PRESETS !== 'undefined' && GRAD_PRESETS[S.o.gpre]) || (S.o.gradT || S.o.gpre === 'Main → clear' ? [S.fg, hexA(S.fg, 0)] : [S.fg, S.bg]);
    if (t === 'reflect') cols = [...cols.slice().reverse(), ...cols.slice(1)]; if (t === 'conic') cols = [...cols, cols[0]];
    cols.forEach((col, i) => gr.addColorStop(i / (cols.length - 1), col)); gc.fillStyle = gr; gc.fillRect(0, 0, d.w, d.h);
    if (S.sel) { gc.globalCompositeOperation = 'destination-in'; gc.drawImage(S.sel.mask, 0, 0); }
    const c = editRaster(drag.L); c.globalAlpha = S.o.opacity; c.drawImage(g, -drag.L.x, -drag.L.y); c.globalAlpha = 1; markChanged();
  }
};
function cloneDab(q) { const s = S.stroke, c = s.bc, r = Math.max(1, S.o.size / 2); c.save(); c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.clip(); c.drawImage(s.snap, -s.off.x, -s.off.y); c.restore(); }
function walk(a, b, sp, fn) { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / sp)); for (let i = 1; i <= n; i++) fn({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }); }
H.clone = {
  down(p, e) {
    if (e.altKey) { S.cloneSrc = { x: p.x, y: p.y }; toast('Source set — now paint where you want the copy'); drag = null; return; }
    if (!S.cloneSrc) { toast('Alt + click the spot you want to copy from first'); drag = null; return; }
    const L = paintable(); pushHist(); beginStroke(L, 'paint'); const s = S.stroke;
    s.off = { x: S.cloneSrc.x - p.x, y: S.cloneSrc.y - p.y }; s.snap = renderDoc(S.doc); s.last = p; cloneDab(p); s.needClip = true; req();
  },
  move(p) { const s = S.stroke; if (!s) return; walk(s.last, p, Math.max(1, S.o.size * 0.15), cloneDab); s.last = p; s.needClip = true; S.cloneCur = p; req(); },
  up() { endStroke(); S.cloneCur = null; }
};
function retouchDab(q) {
  const L = drag.L, c = drag.c, r = Math.max(2, S.o.size / 2), lx = q.x - L.x, ly = q.y - L.y, mode = S.o.retouch, st = S.o.strength, s = Math.ceil(r * 2);
  const pt = mkCanvas(s, s); g2(pt).drawImage(L.canvas, lx - r, ly - r, s, s, 0, 0, s, s);
  if (mode === 'smudge') { if (drag.patch) { c.save(); c.beginPath(); c.arc(lx, ly, r, 0, Math.PI * 2); c.clip(); c.globalAlpha = st; c.drawImage(drag.patch, lx - r, ly - r); c.restore(); g2(pt).clearRect(0, 0, s, s); g2(pt).drawImage(L.canvas, lx - r, ly - r, s, s, 0, 0, s, s); } drag.patch = pt; return; }
  const f = { blur: 'blur(2px)', sharpen: 'contrast(1.25) saturate(1.1)', dodge: 'brightness(1.18)', burn: 'brightness(0.84)', sat: 'saturate(1.45)', desat: 'saturate(0.55)' }[mode];
  c.save(); c.beginPath(); c.arc(lx, ly, r, 0, Math.PI * 2); c.clip(); c.globalAlpha = st; c.filter = f; c.drawImage(pt, lx - r, ly - r); c.restore();
}
H.retouch = {
  down(p) { const L = paintable(); pushHist(); drag.L = L; drag.c = editRaster(L); drag.last = p; drag.patch = null; retouchDab(p); req(); },
  move(p) { walk(drag.last, p, Math.max(1, S.o.size * 0.25), retouchDab); drag.last = p; L_touch(drag.L); req(); },
  up() { markChanged(); }
};
function L_touch(L) { L.ver++; L._c = null; }

/* ---------- creation tools ---------- */
function ensureFont(L, font = L.font) {
  if (!document.fonts) return; const f = `${L.bold ? '900 ' : ''}40px "${font}"`;
  document.fonts.load(f).then(() => { if (L.type === 'text') { const cx = L.x + L.w / 2, cy = L.y + L.h / 2; measureText(L); L.x = cx - L.w / 2; L.y = cy - L.h / 2; } L._c = null; req(); UI.changed && UI.changed(); }).catch(() => {});
}
function defaultTextStyle(d) {
  const size = Math.round(clamp(Math.min(d.w, d.h) * 0.14, 8, 400));
  if (d.pixel) return { size: Math.max(8, Math.round(size / 8) * 8 / 2), font: 'Press Start 2P', sw: Math.max(1, Math.round(size / 24)), color: S.fg };
  if (d.mode === 'comic') return { size, font: 'Bangers', sw: Math.round(size / 14), color: S.fg, ls: 2 };
  return { size, font: 'Anton', sw: Math.round(size / 12), color: S.fg };
}
H.text = {
  down(p) {
    drag = null; const hit = hitLayer(p);
    if (hit && (hit.type === 'text' || hit.type === 'bubble')) { S.doc.active = hit.id; UI.changed(true); UI.focusText(); return; }
    pushHist(); const L = textL('Your text', 0, 0, defaultTextStyle(S.doc)); L.x = p.x - L.w / 2; L.y = p.y - L.h / 2;
    addLayer(L); ensureFont(L); markChanged(true); setTool('move'); UI.focusText(true);
  }
};
const dragCreate = make => ({
  down(p) { pushHist(); const L = make(p); addLayer(L); drag.L = L; drag.a = p; markChanged(true); },
  move(p, e) {
    const L = drag.L, a = drag.a; let w = p.x - a.x, h = p.y - a.y;
    if (e.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
    if (e.altKey) { L.x = a.x - Math.abs(w); L.y = a.y - Math.abs(h); L.w = Math.abs(w) * 2; L.h = Math.abs(h) * 2; }
    else { L.x = Math.min(a.x, a.x + w); L.y = Math.min(a.y, a.y + h); L.w = Math.max(1, Math.abs(w)); L.h = Math.max(1, Math.abs(h)); }
    if (L.type === 'bubble') { L.tx = L.w * 0.28; L.ty = L.h * 1.45; L.size = Math.max(10, Math.round(L.h / 5)); }
    req();
  },
  up() {
    const L = drag.L, d = S.doc;
    if (L.w < 6 && L.h < 6) {
      const s = Math.min(d.w, d.h) * (L.type === 'panel' ? 0.4 : 0.26);
      L.w = s * (L.shape === 'arrow' ? 1.7 : L.type === 'bubble' ? 1.5 : 1); L.h = L.shape === 'line' ? Math.max(4, s / 16) : s; L.x -= L.w / 2; L.y -= L.h / 2;
      if (L.type === 'bubble') { L.tx = L.w * 0.28; L.ty = L.h * 1.45; L.size = Math.max(10, Math.round(L.h / 5)); }
    }
    L._c = null; markChanged(true); setTool('move'); if (L.type === 'bubble') UI.focusText(true);
  }
});
H.shape = dragCreate(p => shapeL(S.o.shape, p.x, p.y, 1, 1, { fill: S.fg, stroke: S.bg, sw: 0 }));
H.bubble = dragCreate(p => bubbleL(S.o.bubble, p.x, p.y, 1, 1));
H.panel = dragCreate(p => panelL(p.x, p.y, 1, 1, { sw: Math.max(2, Math.round(Math.min(S.doc.w, S.doc.h) / 160)) }));
H.zoom = { down(p, e) { drag = null; zoomAt(S.zoom * (e.altKey ? 0.5 : 2), p.sx, p.sy); } };

/* ---------- move & transform ---------- */
function inBox(L, p) { const [x, y] = unrot(p.x - (L.x + L.w / 2), p.y - (L.y + L.h / 2), (L.rot || 0) * Math.PI / 180); return Math.abs(x) <= L.w / 2 + 2 && Math.abs(y) <= L.h / 2 + 2; }
function hitLayer(p, list = Ls()) {
  for (let i = list.length - 1; i >= 0; i--) {
    const l = list[i]; if (!l.visible || l.locked || l.type === 'adjust') continue;
    if (l.type === 'raster') { const x = Math.floor(p.x - l.x), y = Math.floor(p.y - l.y); if (x < 0 || y < 0 || x >= l.canvas.width || y >= l.canvas.height) continue; if (g2(l.canvas).getImageData(x, y, 1, 1).data[3] > 16) return l; }
    else if (inBox(l, p)) return l;
  }
  return null;
}
function handlePts(L) {
  const cx = L.x + L.w / 2, cy = L.y + L.h / 2, a = (L.rot || 0) * Math.PI / 180, w = L.w / 2, h = L.h / 2, pts = {};
  const all = { nw: [-w, -h], n: [0, -h], ne: [w, -h], e: [w, 0], se: [w, h], s: [0, h], sw: [-w, h], w: [-w, 0] };
  const keys = L.type === 'text' ? ['nw', 'ne', 'se', 'sw'] : Object.keys(all);
  for (const k of keys) { const [x, y] = rotv(all[k][0], all[k][1], a); pts[k] = [cx + x, cy + y]; }
  const [rx, ry] = rotv(0, -h - 30 / S.zoom, a); pts.rot = [cx + rx, cy + ry];
  if (L.type === 'bubble' && L.kind !== 'caption') { const [tx, ty] = rotv(L.tx - w, L.ty - h, a); pts.tail = [cx + tx, cy + ty]; }
  return pts;
}
function hitHandle(L, p) { const pts = handlePts(L), t = 10 / S.zoom; let best = null, bd = t; for (const k in pts) { const d = Math.hypot(pts[k][0] - p.x, pts[k][1] - p.y); if (d <= bd) { bd = d; best = k; } } return best; }
function cursorFor(h) { return { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' }[h] || 'default'; }
function snapPos(L, x, y) {
  S.guides = []; if (L.type === 'raster') return [x, y];
  const d = S.doc, t = 8 / S.zoom, tx = [0, d.w / 2, d.w], ty = [0, d.h / 2, d.h];
  for (const o of Ls()) if (o !== L && o.visible && isObj(o) && !o.rot) { tx.push(o.x, o.x + o.w / 2, o.x + o.w); ty.push(o.y, o.y + o.h / 2, o.y + o.h); }
  let bx = null, bd = t, gx = 0; for (const ox of [0, L.w / 2, L.w]) for (const v of tx) { const dd = Math.abs(x + ox - v); if (dd < bd) { bd = dd; bx = v - ox; gx = v; } }
  let by = null, be = t, gy = 0; for (const oy of [0, L.h / 2, L.h]) for (const v of ty) { const dd = Math.abs(y + oy - v); if (dd < be) { be = dd; by = v - oy; gy = v; } }
  if (bx !== null) { x = bx; S.guides.push({ v: gx }); } if (by !== null) { y = by; S.guides.push({ h: gy }); }
  return [x, y];
}
function transformDrag(L, g, p, e) {
  const o = g.o, cx = o.x + o.w / 2, cy = o.y + o.h / 2, rad = (o.rot || 0) * Math.PI / 180, loc = unrot(p.x - cx, p.y - cy, rad);
  if (g.h === 'rot') { let a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90; if (e.shiftKey) a = Math.round(a / 15) * 15; a = ((a % 360) + 360) % 360; if (a < 3 || a > 357) a = 0; L.rot = Math.round(a * 10) / 10; return; }
  if (g.h === 'tail') { L.tx = loc[0] + o.w / 2; L.ty = loc[1] + o.h / 2; return; }
  const hx = { nw: -1, n: 0, ne: 1, e: 1, se: 1, s: 0, sw: -1, w: -1 }[g.h], hy = { nw: -1, n: -1, ne: -1, e: 0, se: 1, s: 1, sw: 1, w: 0 }[g.h];
  const ax = -hx * o.w / 2, ay = -hy * o.h / 2; let nw = o.w, nh = o.h;
  if (hx) nw = Math.max(4, (loc[0] - ax) * hx); if (hy) nh = Math.max(4, (loc[1] - ay) * hy);
  const prop = ['image', 'text', 'icon', 'group'].includes(L.type) ? !e.shiftKey : e.shiftKey;
  if (prop && hx && hy) { const f = Math.max(nw / o.w, nh / o.h); nw = o.w * f; nh = o.h * f; }
  if (L.type === 'text') { L.size = Math.max(4, Math.round(o.size * nw / o.w * 10) / 10); measureText(L); nw = L.w; nh = L.h; }
  const ncx = hx ? ax + hx * nw / 2 : 0, ncy = hy ? ay + hy * nh / 2 : 0, [rx, ry] = rotv(ncx, ncy, rad);
  if (L.type === 'bubble') { L.tx = o.tx * nw / o.w; L.ty = o.ty * nh / o.h; L.size = Math.max(8, Math.round(o.size * Math.sqrt((nw * nh) / (o.w * o.h)))); }
  L.w = nw; L.h = nh; L.x = cx + rx - nw / 2; L.y = cy + ry - nh / 2;
}
H.move = {
  down(p, e) {
    const d = S.doc; let L = AL();
    const hnd = L && isObj(L) && !L.locked ? hitHandle(L, p) : null;
    if (hnd) { pushHist(); Object.assign(drag, { h: hnd, L, a: p, o: { x: L.x, y: L.y, w: L.w, h: L.h, rot: L.rot, size: L.size, tx: L.tx, ty: L.ty } }); return; }
    if (S.sel && L && L.type === 'raster' && inSel(p)) { Ops.floatSel(); L = AL(); }
    else {
      const hit = S.o.autoSel ? hitLayer(p) : null;
      if (hit) {
        if (e.shiftKey || e.ctrlKey || e.metaKey) { if (d.active && d.active !== hit.id) S.multi.add(d.active); S.multi.delete(hit.id); }
        else if (!S.multi.has(hit.id)) S.multi.clear(); else { S.multi.delete(hit.id); if (d.active) S.multi.add(d.active); }
        L = hit; if (d.active !== hit.id) { d.active = hit.id; } UI.changed(true);
      }
      else if (L && L.type === 'adjust') { drag = null; return; }
      else if (!L || isObj(L) && !inBox(L, p)) { drag = null; return; }
    }
    if (!L || L.locked) { if (L && L.locked) toast('“' + L.name + '” is locked — unlock it in Layers to move it'); drag = null; return; }
    pushHist(); drag.pushed = true;
    if (e.altKey) { const c = cloneLayer(L, true); c.name = L.name + ' copy'; addLayer(c); L = c; UI.changed(true); }
    Object.assign(drag, { L, a: p, o: { x: L.x, y: L.y }, moved: false, others: selLayers().filter(l => l !== L && !l.locked && l.type !== 'adjust').map(l => ({ l, x: l.x, y: l.y })) });
  },
  move(p, e) {
    const L = drag.L; if (!L) return;
    if (drag.h) { transformDrag(L, drag, p, e); req(); return; }
    let dx = p.x - drag.a.x, dy = p.y - drag.a.y; if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    let nx = drag.o.x + dx, ny = drag.o.y + dy;
    if (L.type === 'raster' || S.doc.pixel) { nx = Math.round(nx); ny = Math.round(ny); }
    if (S.o.snap && !e.ctrlKey) [nx, ny] = snapPos(L, nx, ny);
    if (Math.abs(dx) + Math.abs(dy) > 0.5) drag.moved = true; L.x = nx; L.y = ny;
    for (const o of drag.others || []) { o.l.x = o.x + nx - drag.o.x; o.l.y = o.y + ny - drag.o.y; } req();
  },
  up() {
    S.guides = []; const L = drag.L; if (!L) return;
    if (!drag.h && !drag.moved && drag.pushed) { S.doc.undo.pop(); req(); return; }
    if (drag.h) L._c = null; markChanged(true);
  },
  hover(p) { const L = AL(); const h = L && isObj(L) && !L.locked ? hitHandle(L, p) : null; V.stage.style.cursor = h ? (h === 'rot' ? 'grab' : h === 'tail' ? 'move' : cursorFor(h)) : 'default'; }
};

/* ---------- overlay ---------- */
function drawOverlay() {
  const c = V.oc, cv = V.ov, d = S.doc, r = V.stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const W = Math.round(r.width * dpr), Hh = Math.round(r.height * dpr);
  if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px'; }
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, Hh); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const z = S.zoom, [X0, Y0] = toScr(0, 0), dw = d.w * z, dh = d.h * z, line = (a, b, e, f) => { c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); };
  if (d.tile) { c.save(); c.globalAlpha = 0.55; c.imageSmoothingEnabled = false; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) c.drawImage(V.view, X0 + i * dw, Y0 + j * dh, dw, dh); c.restore(); }
  if (d.grid) {
    const x0 = Math.max(0, Math.floor(-S.ox / z)), x1 = Math.min(d.w, Math.ceil((r.width - S.ox) / z)), y0 = Math.max(0, Math.floor(-S.oy / z)), y1 = Math.min(d.h, Math.ceil((r.height - S.oy) / z));
    const top = Math.max(Y0, 0), bot = Math.min(Y0 + dh, r.height), lef = Math.max(X0, 0), rig = Math.min(X0 + dw, r.width);
    if (z >= 6) { c.beginPath(); for (let x = x0; x <= x1; x++) { const X = Math.round(X0 + x * z) + 0.5; c.moveTo(X, top); c.lineTo(X, bot); } for (let y = y0; y <= y1; y++) { const Y = Math.round(Y0 + y * z) + 0.5; c.moveTo(lef, Y); c.lineTo(rig, Y); } c.strokeStyle = 'rgba(70,70,95,.32)'; c.lineWidth = 1; c.stroke(); }
    const g = d.gridSize; if (g > 0 && g * z >= 6) { c.beginPath(); for (let x = 0; x <= d.w; x += g) { const X = Math.round(X0 + x * z) + 0.5; c.moveTo(X, top); c.lineTo(X, bot); } for (let y = 0; y <= d.h; y += g) { const Y = Math.round(Y0 + y * z) + 0.5; c.moveTo(lef, Y); c.lineTo(rig, Y); } c.strokeStyle = 'rgba(255,92,138,.55)'; c.stroke(); }
  }
  if (d.thirds) { c.save(); c.setLineDash([6, 6]); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; for (const f of [1 / 3, 2 / 3]) { line(X0 + dw * f, Y0, X0 + dw * f, Y0 + dh); line(X0, Y0 + dh * f, X0 + dw, Y0 + dh * f); } c.restore(); }
  if (d.safe && d.mode === 'thumb') {
    const bw = dw * 0.14, bh = dh * 0.1, bx = X0 + dw - bw - dw * 0.015, by = Y0 + dh - bh - dh * 0.025;
    c.save(); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(bx, by, bw, bh); c.setLineDash([4, 4]); c.strokeStyle = 'rgba(255,255,255,.8)'; c.strokeRect(bx + 0.5, by + 0.5, bw, bh);
    if (bw > 60) { c.fillStyle = '#fff'; c.font = '600 11px Outfit, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Video length shows here', bx + bw / 2, by + bh / 2); } c.restore();
  }
  if (S.sel) drawAnts(c, X0, Y0, dw, dh);
  const P = S.preview;
  if (P) {
    c.save(); c.lineWidth = 1;
    if (P.kind === 'sel' || P.kind === 'crop') {
      const q = normRect(P.a, P.b), [x, y] = toScr(q.x, q.y), w = q.w * z, h = q.h * z;
      if (P.kind === 'crop') { c.fillStyle = 'rgba(10,10,16,.6)'; c.beginPath(); c.rect(X0, Y0, dw, dh); c.rect(x, y, w, h); c.fill('evenodd'); c.strokeStyle = 'rgba(255,255,255,.5)'; for (const f of [1 / 3, 2 / 3]) { line(x + w * f, y, x + w * f, y + h); line(x, y + h * f, x + w, y + h * f); } c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(x, y, w, h); c.font = '600 12px Outfit,sans-serif'; c.fillStyle = '#fff'; c.fillText(`${Math.round(q.w)} × ${Math.round(q.h)}`, x + 6, y - 8); }
      else { c.setLineDash([5, 4]); c.lineDashOffset = -performance.now() / 50; c.strokeStyle = '#fff'; c.beginPath(); if (P.shape === 'ellipse') c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); else c.rect(x + 0.5, y + 0.5, w, h); c.stroke(); c.strokeStyle = '#000'; c.lineDashOffset += 4.5; c.stroke(); }
    } else if (P.kind === 'qsel') { c.globalAlpha = 0.4; c.imageSmoothingEnabled = S.zoom < 1; c.drawImage(P.cv, X0, Y0, dw, dh); c.globalAlpha = 1; }
    else if (P.kind === 'lasso') { c.setLineDash([5, 4]); c.strokeStyle = '#fff'; c.beginPath(); P.pts.forEach((q, i) => { const [x, y] = toScr(q.x, q.y); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
    else if (P.kind === 'line') { const [ax, ay] = toScr(P.a.x, P.a.y), [bx, by] = toScr(P.b.x, P.b.y); c.strokeStyle = '#fff'; c.lineWidth = 2; line(ax, ay, bx, by); c.fillStyle = S.fg; c.beginPath(); c.arc(ax, ay, 6, 0, 7); c.fill(); c.stroke(); c.fillStyle = S.o.gradT ? 'transparent' : S.bg; c.beginPath(); c.arc(bx, by, 6, 0, 7); c.fill(); c.stroke(); }
    c.restore();
  }
  if (S.guides.length) { c.save(); c.strokeStyle = '#ff5c8a'; c.lineWidth = 1; for (const g of S.guides) { if (g.v !== undefined) { const x = Math.round(X0 + g.v * z) + 0.5; line(x, 0, x, r.height); } else { const y = Math.round(Y0 + g.h * z) + 0.5; line(0, y, r.width, y); } } c.restore(); }
  const L = AL();
  if (L && S.tool === 'move' && !S.playing && isObj(L)) drawBox(c, L);
  if (S.tool === 'move' && S.multi.size) for (const l of selLayers()) if (l !== L && isObj(l)) { const a = (l.rot || 0) * Math.PI / 180, cx = l.x + l.w / 2, cy = l.y + l.h / 2; c.save(); c.strokeStyle = 'rgba(77,215,255,.75)'; c.setLineDash([5, 3]); c.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], i) => { const [rx, ry] = rotv(u * l.w / 2, v * l.h / 2, a), [x, y] = toScr(cx + rx, cy + ry); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.stroke(); c.restore(); }
  if (S.tool === 'pen') drawPenOverlay(c);
  if (S.tool === 'clone' && S.cloneSrc) { const s = S.stroke, q = s && S.cloneCur ? { x: S.cloneCur.x + s.off.x, y: S.cloneCur.y + s.off.y } : S.cloneSrc; const [x, y] = toScr(q.x, q.y); c.strokeStyle = '#fff'; c.lineWidth = 1.5; line(x - 8, y, x + 8, y); line(x, y - 8, x, y + 8); c.strokeStyle = '#000'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke(); }
  if (S.cursorIn && S.cursor && ['brush', 'pencil', 'eraser', 'clone', 'retouch', 'heal', 'qsel'].includes(S.tool)) {
    const kind = ['clone', 'retouch', 'heal', 'qsel'].includes(S.tool) ? 'round' : brushKind();
    c.save(); c.lineWidth = 1;
    if (kind === 'pixel') { const n = Math.max(1, Math.round(S.o.size)), x = Math.floor(S.cursor.x) - (n >> 1), y = Math.floor(S.cursor.y) - (n >> 1), [sx, sy] = toScr(x, y); c.strokeStyle = '#000'; c.strokeRect(sx - 0.5, sy - 0.5, n * z + 1, n * z + 1); c.strokeStyle = '#fff'; c.strokeRect(sx + 0.5, sy + 0.5, n * z - 1, n * z - 1); }
    else { const [sx, sy] = toScr(S.cursor.x, S.cursor.y), rr = Math.max(2, S.o.size * z / 2); c.strokeStyle = 'rgba(0,0,0,.8)'; c.beginPath(); c.arc(sx, sy, rr + 1, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.beginPath(); c.arc(sx, sy, rr, 0, 7); c.stroke(); }
    c.restore();
  }
}
function drawAnts(c, X0, Y0, dw, dh) {
  const s = S.sel, z = S.zoom, t = performance.now();
  if (s.path) {
    c.save(); c.setLineDash([5, 4]); c.lineWidth = 1; c.beginPath();
    const P = s.path;
    if (P.type === 'poly') P.pts.forEach((q, i) => { const [x, y] = toScr(q.x, q.y); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    else { const [x, y] = toScr(P.r.x, P.r.y), w = P.r.w * z, h = P.r.h * z; if (P.type === 'ellipse') c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7); else c.rect(Math.round(x) + 0.5, Math.round(y) + 0.5, w, h); }
    c.closePath(); c.lineDashOffset = -t / 50; c.strokeStyle = '#fff'; c.stroke(); c.lineDashOffset = -t / 50 + 4.5; c.strokeStyle = '#000'; c.stroke(); c.restore(); return;
  }
  c.save(); c.imageSmoothingEnabled = z < 1; c.drawImage(Math.floor(t / 280) % 2 ? s.ea : s.eb, X0, Y0, dw, dh); c.restore();
}
function drawBox(c, L) {
  const pts = handlePts(L), cx = L.x + L.w / 2, cy = L.y + L.h / 2, a = (L.rot || 0) * Math.PI / 180, w = L.w / 2, h = L.h / 2;
  const cor = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => { const [rx, ry] = rotv(x, y, a); return toScr(cx + rx, cy + ry); });
  c.save(); c.strokeStyle = '#4dd7ff'; c.lineWidth = 1.5; c.beginPath(); cor.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke();
  if (L.locked) { c.restore(); return; }
  const [tx, ty] = toScr(pts.n ? pts.n[0] : (pts.nw[0] + pts.ne[0]) / 2, pts.n ? pts.n[1] : (pts.nw[1] + pts.ne[1]) / 2), [rx, ry] = toScr(pts.rot[0], pts.rot[1]);
  c.beginPath(); c.moveTo(tx, ty); c.lineTo(rx, ry); c.stroke();
  for (const k in pts) {
    const [x, y] = toScr(pts[k][0], pts[k][1]);
    if (k === 'rot') { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.stroke(); continue; }
    if (k === 'tail') { c.fillStyle = '#ffd23f'; c.strokeStyle = '#111'; c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x + 8, y); c.lineTo(x, y + 8); c.lineTo(x - 8, y); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#4dd7ff'; continue; }
    c.fillStyle = '#fff'; c.fillRect(x - 5, y - 5, 10, 10); c.strokeRect(x - 5, y - 5, 10, 10);
  }
  c.restore();
}
