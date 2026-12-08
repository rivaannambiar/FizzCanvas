/* Fizz Canvas — operations: layers, selection, image, filters, assets, comic, game art, combine, export */
'use strict';
const Ops = {};
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- layers ---------- */
Ops.newLayer = () => { pushHist(); addLayer(rasterL('Layer ' + (Ls().length))); markChanged(true); };
Ops.dup = () => { const L = AL(); if (!L) return; pushHist(); const c = cloneLayer(L, true); c.name = L.name + ' copy'; if (isObj(c)) { c.x += 16; c.y += 16; } addLayer(c); markChanged(true); };
Ops.del = (L = AL()) => {
  if (!L) return; const list = Ls(); if (list.length <= 1) return toast('Keep at least one layer');
  pushHist(); const i = list.indexOf(L); list.splice(i, 1); list.forEach(l => { if (l.clipTo === L.id) l.clipTo = null; });
  S.doc.active = (list[Math.max(0, i - 1)] || list[0]).id; markChanged(true);
};
Ops.reorder = (from, to) => { const list = Ls(); if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return; pushHist(); const [L] = list.splice(from, 1); list.splice(to, 0, L); markChanged(true); };
Ops.move = dir => { const list = Ls(), i = list.indexOf(AL()); Ops.reorder(i, i + dir); };
Ops.rasterize = (L = AL(), silent) => {
  if (!L || L.type === 'raster') return L; if (L.type === 'adjust') { toast('Adjustment layers can’t be painted — merge it down instead'); return L; } if (!silent) pushHist('To paint layer');
  const R = rasterL(L.name), op = L.opacity, bl = L.blend; L.opacity = 1; L.blend = 'source-over'; drawLayer(g2(R.canvas), L, 1); L.opacity = op; L.blend = bl;
  R.opacity = op; R.blend = bl; const list = Ls(); const ix = list.indexOf(L); if (ix < 0) return R; list[ix] = R; list.forEach(l => { if (l.clipTo === L.id) l.clipTo = null; });
  if (S.doc.active === L.id) S.doc.active = R.id; if (!silent) { markChanged(true); toast('Converted to a paint layer'); } return R;
};
Ops.mergeDown = () => {
  const list = Ls(), L = AL(), i = list.indexOf(L); if (i <= 0) return toast('Nothing below to merge into');
  pushHist(); let B = list[i - 1]; if (B.type !== 'raster') B = Ops.rasterize(B, true);
  const c = editRaster(B); c.save(); c.translate(-B.x, -B.y); drawLayer(c, L, 1, list); c.restore();
  list.splice(list.indexOf(L), 1); S.doc.active = B.id; markChanged(true);
};
Ops.flatten = () => { pushHist(); const d = S.doc, R = rasterL('Background'); g2(R.canvas).drawImage(renderDoc(d), 0, 0); d.frames[d.fi].layers = [R]; d.active = R.id; markChanged(true); toast('Flattened into one layer'); };
Ops.clipTo = (L, pid) => { pushHist(); L.clipTo = pid || null; markChanged(true); };
Ops.flipLayer = axis => {
  const L = AL(); if (!L) return; pushHist();
  if (isObj(L)) { if (axis === 'x') L.flipX = !L.flipX; else L.flipY = !L.flipY; }
  else { const c = editRaster(L), t = cloneCanvas(L.canvas); c.clearRect(0, 0, t.width, t.height); c.save(); c.translate(axis === 'x' ? t.width : 0, axis === 'y' ? t.height : 0); c.scale(axis === 'x' ? -1 : 1, axis === 'y' ? -1 : 1); c.drawImage(t, 0, 0); c.restore(); }
  markChanged(true);
};
Ops.rotateLayer = deg => { const L = AL(); if (!L) return; if (!isObj(L)) return toast('Lift paint into its own layer (Select › Lift) to rotate it'); pushHist(); L.rot = ((L.rot || 0) + deg + 360) % 360; markChanged(true); };
Ops.align = how => {
  const L = AL(), d = S.doc; if (!L || !isObj(L)) return toast('Select a text, shape or picture layer to align');
  pushHist(); if (how === 'l') L.x = 0; if (how === 'r') L.x = d.w - L.w; if (how === 'cx') L.x = (d.w - L.w) / 2; if (how === 't') L.y = 0; if (how === 'b') L.y = d.h - L.h; if (how === 'cy') L.y = (d.h - L.h) / 2; markChanged(true);
};

/* ---------- selection ---------- */
Ops.selectAll = () => { const d = S.doc, m = mkCanvas(d.w, d.h), c = g2(m); c.fillStyle = '#fff'; c.fillRect(0, 0, d.w, d.h); setSel(m, 'new', { type: 'rect', r: { x: 0, y: 0, w: d.w, h: d.h } }); };
Ops.deselect = () => { S.sel = null; UI.selChanged && UI.selChanged(); req(); };
Ops.invertSel = () => { if (!S.sel) return Ops.selectAll(); const d = S.doc, m = mkCanvas(d.w, d.h), c = g2(m); c.fillStyle = '#fff'; c.fillRect(0, 0, d.w, d.h); c.globalCompositeOperation = 'destination-out'; c.drawImage(S.sel.mask, 0, 0); S.sel = null; setSel(m, 'new', null); };
Ops.feather = r => { if (!S.sel) return; const m = S.sel.mask, n = mkCanvas(m.width, m.height), c = g2(n); c.filter = `blur(${r}px)`; c.drawImage(m, 0, 0); S.sel = { mask: n, path: null }; analyzeSel(); UI.selChanged(); req(); };
Ops.selectLayer = () => { const L = AL(); if (!L) return; const m = layerAlone(L); setSel(m, 'new', null); };
Ops.clearSel = () => {
  const L = AL(); if (!S.sel || !L) return toast('Select an area first'); if (L.type !== 'raster') return toast('Pick a paint layer to delete pixels from');
  pushHist(); const c = editRaster(L); c.save(); c.globalCompositeOperation = 'destination-out'; c.drawImage(S.sel.mask, -L.x, -L.y); c.restore(); markChanged();
};
Ops.fillSel = (color = S.fg) => {
  const L = paintable(); pushHist(); const d = S.doc, t = mkCanvas(d.w, d.h), tc = g2(t); tc.fillStyle = color; tc.fillRect(0, 0, d.w, d.h);
  if (S.sel) { tc.globalCompositeOperation = 'destination-in'; tc.drawImage(S.sel.mask, 0, 0); }
  const c = editRaster(L); c.drawImage(t, -L.x, -L.y); markChanged();
};
Ops.strokeSel = (w = 6) => {
  if (!S.sel) return toast('Select an area first'); const L = paintable(); pushHist(); const d = S.doc, m = S.sel.mask, t = mkCanvas(d.w, d.h), tc = g2(t);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; tc.drawImage(m, Math.cos(a) * w, Math.sin(a) * w); }
  tc.globalCompositeOperation = 'destination-out'; tc.drawImage(m, 0, 0); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = S.fg; tc.fillRect(0, 0, d.w, d.h);
  const c = editRaster(L); c.drawImage(t, -L.x, -L.y); markChanged();
};
function rawLayer(L) { if (L.type !== 'raster') return layerAlone(L); const d = S.doc, c = mkCanvas(d.w, d.h); g2(c).drawImage(L.canvas, L.x, L.y); return c; }
function selPiece(L) { const b = S.sel.b, p = mkCanvas(b.w, b.h), c = g2(p); c.drawImage(rawLayer(L), -b.x, -b.y); c.globalCompositeOperation = 'destination-in'; c.drawImage(S.sel.mask, -b.x, -b.y); return p; }
Ops.floatSel = (copy = false) => {
  const L = AL(); if (!S.sel || !L) return toast('Select an area first'); pushHist();
  const b = S.sel.b, piece = selPiece(L);
  if (!copy && L.type === 'raster') { const c = editRaster(L); c.save(); c.globalCompositeOperation = 'destination-out'; c.drawImage(S.sel.mask, -L.x, -L.y); c.restore(); }
  addLayer(imageL(copy ? 'Copied piece' : 'Lifted piece', piece, b.x, b.y, b.w, b.h, S.doc.pixel)); S.sel = null; UI.selChanged(); markChanged(true);
  toast(copy ? 'Copied to its own layer' : 'Lifted to its own layer — drag the dots to resize or rotate');
};
Ops.copy = cut => {
  const L = AL(), d = S.doc; if (!L) return;
  if (!S.sel && isObj(L)) { S.clip = { layer: cloneLayer(L, true) }; if (cut) Ops.del(L); toast(cut ? 'Cut layer' : 'Copied layer'); return; }
  if (S.sel) { S.clip = { canvas: selPiece(L), x: S.sel.b.x, y: S.sel.b.y, pixel: d.pixel }; if (cut) Ops.clearSel(); }
  else S.clip = { canvas: rawLayer(L), x: 0, y: 0, pixel: d.pixel };
  toast(cut ? 'Cut' : 'Copied');
};
Ops.paste = () => {
  if (!S.clip) return toast('Nothing copied yet'); pushHist();
  if (S.clip.layer) { const c = cloneLayer(S.clip.layer, true); c.x += 16; c.y += 16; addLayer(c); }
  else addLayer(imageL('Pasted', S.clip.canvas, S.clip.x, S.clip.y, undefined, undefined, S.clip.pixel));
  markChanged(true); setTool('move');
};

/* ---------- image / canvas ---------- */
function resizeCanvas(d, w, h, dx, dy) {
  for (const f of d.frames) for (const L of f.layers) {
    if (L.type === 'raster') { const n = mkCanvas(w, h); g2(n).drawImage(L.canvas, L.x + dx, L.y + dy); L.canvas = n; L.x = 0; L.y = 0; L.ver++; L._c = null; }
    else { L.x += dx; L.y += dy; }
  }
  d.w = Math.round(w); d.h = Math.round(h);
}
Ops.cropTo = r => { if (!r) return; pushHist(); resizeCanvas(S.doc, r.w, r.h, -r.x, -r.y); S.cropRect = null; S.preview = null; S.sel = null; fitView(); markChanged(true); UI.toolOpts(); toast(`Cropped to ${r.w} × ${r.h}`); };
Ops.canvasSize = (w, h, ax = 0.5, ay = 0.5) => { const d = S.doc; pushHist(); resizeCanvas(d, w, h, Math.round((w - d.w) * ax), Math.round((h - d.h) * ay)); S.sel = null; fitView(); markChanged(true); };
Ops.scaleImage = (w, h) => {
  const d = S.doc, fx = w / d.w, fy = h / d.h, fm = Math.min(fx, fy); pushHist();
  for (const f of d.frames) for (const L of f.layers) {
    if (L.type === 'raster') { const n = mkCanvas(w, h), c = g2(n); c.imageSmoothingEnabled = !d.pixel; c.imageSmoothingQuality = 'high'; c.drawImage(L.canvas, L.x * fx, L.y * fy, L.canvas.width * fx, L.canvas.height * fy); L.canvas = n; L.x = L.y = 0; L.ver++; }
    else {
      L.x *= fx; L.y *= fy; L.w *= fx; L.h *= fy;
      if (L.type === 'text') { L.size *= fm; L.sw *= fm; L.extrude = Math.round(L.extrude * fm); measureText(L); }
      if (L.type === 'bubble') { L.tx *= fx; L.ty *= fy; L.size *= fm; L.sw *= fm; }
      if (L.type === 'panel' || L.type === 'shape') { L.sw *= fm; L.r *= fm; }
    }
    L._c = null;
  }
  d.w = Math.round(w); d.h = Math.round(h); S.sel = null; fitView(); markChanged(true);
};
Ops.flipCanvas = axis => {
  const d = S.doc; pushHist();
  for (const f of d.frames) for (const L of f.layers) {
    if (L.type === 'raster') { const n = mkCanvas(d.w, d.h), c = g2(n); c.translate(axis === 'x' ? d.w : 0, axis === 'y' ? d.h : 0); c.scale(axis === 'x' ? -1 : 1, axis === 'y' ? -1 : 1); c.drawImage(L.canvas, L.x, L.y); L.canvas = n; L.x = L.y = 0; L.ver++; L._c = null; }
    else if (axis === 'x') { L.x = d.w - L.x - L.w; L.rot = -(L.rot || 0); if (L.type === 'image') L.flipX = !L.flipX; if (L.type === 'bubble') L.tx = L.w - L.tx; }
    else { L.y = d.h - L.y - L.h; L.rot = -(L.rot || 0); if (L.type === 'image') L.flipY = !L.flipY; if (L.type === 'bubble') L.ty = L.h - L.ty; }
  }
  markChanged(true);
};
Ops.rotateCanvas = () => {
  const d = S.doc, W = d.w, Hh = d.h; pushHist();
  for (const f of d.frames) for (const L of f.layers) {
    if (L.type === 'raster') { const n = mkCanvas(Hh, W), c = g2(n); c.translate(Hh, 0); c.rotate(Math.PI / 2); c.drawImage(L.canvas, L.x, L.y); L.canvas = n; L.x = L.y = 0; L.ver++; L._c = null; }
    else { const cx = L.x + L.w / 2, cy = L.y + L.h / 2, nx = Hh - cy, ny = cx; L.rot = ((L.rot || 0) + 90) % 360; L.x = nx - L.w / 2; L.y = ny - L.h / 2; }
  }
  d.w = Hh; d.h = W; S.sel = null; fitView(); markChanged(true);
};
function alphaBounds(c) {
  const w = c.width, h = c.height, D = g2(c).getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (D[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function trimCanvas(c) { const b = alphaBounds(c); if (!b) return null; const o = mkCanvas(b.w, b.h); g2(o).drawImage(c, -b.x, -b.y); o._b = b; return o; }
Ops.trim = () => { const b = alphaBounds(renderDoc(S.doc)); if (!b) return toast('Nothing to trim'); Ops.cropTo(b); };

/* ---------- filters ---------- */
function viaFilter(s, f) { const o = mkCanvas(s.width, s.height), c = g2(o); c.filter = f; c.drawImage(s, 0, 0); return o; }
function pix(s, fn) { const o = cloneCanvas(s), c = g2(o), id = c.getImageData(0, 0, o.width, o.height); fn(id.data, o.width, o.height); c.putImageData(id, 0, 0); return o; }
function conv(s, k) {
  return pix(s, (D, w, h) => {
    const src = new Uint8ClampedArray(D);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let ky = -1; ky <= 1; ky++) for (let kx = -1; kx <= 1; kx++) { const i = (clamp(y + ky, 0, h - 1) * w + clamp(x + kx, 0, w - 1)) * 4, wt = k[(ky + 1) * 3 + kx + 1]; r += src[i] * wt; g += src[i + 1] * wt; b += src[i + 2] * wt; }
      const j = (y * w + x) * 4; D[j] = r; D[j + 1] = g; D[j + 2] = b;
    }
  });
}
function sobel(s) {
  const w = s.width, h = s.height, D = g2(s).getImageData(0, 0, w, h).data, L = new Float32Array(w * h), M = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = (D[i * 4] * 0.3 + D[i * 4 + 1] * 0.59 + D[i * 4 + 2] * 0.11) * D[i * 4 + 3] / 255;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, gx = -L[i - w - 1] - 2 * L[i - 1] - L[i + w - 1] + L[i - w + 1] + 2 * L[i + 1] + L[i + w + 1], gy = -L[i - w - 1] - 2 * L[i - w] - L[i - w + 1] + L[i + w - 1] + 2 * L[i + w] + L[i + w + 1];
    M[i] = Math.hypot(gx, gy);
  }
  return M;
}
function quantize(D, pal) { const P = pal.map(hexRgb); for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 8) continue; let best = 0, bd = 1e9; for (let k = 0; k < P.length; k++) { const dr = D[i] - P[k][0], dg = D[i + 1] - P[k][1], db = D[i + 2] - P[k][2], dd = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11; if (dd < bd) { bd = dd; best = k; } } D[i] = P[best][0]; D[i + 1] = P[best][1]; D[i + 2] = P[best][2]; D[i + 3] = D[i + 3] > 127 ? 255 : 0; } }
function outlinePass(D, w, h, col, n = 1) {
  const [r, g, b] = hexRgb(col);
  for (let p = 0; p < n; p++) {
    const A = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) A[i] = D[i * 4 + 3] > 127 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (A[i]) continue; if ((x > 0 && A[i - 1]) || (x < w - 1 && A[i + 1]) || (y > 0 && A[i - w]) || (y < h - 1 && A[i + w])) { const k = i * 4; D[k] = r; D[k + 1] = g; D[k + 2] = b; D[k + 3] = 255; } }
  }
}
const FILTERS = [
  { id: 'auto', g: 'Fix', n: 'Auto enhance', d: 'Fixes dull, flat photos in one click', p: [], f: s => pix(s, (D) => {
    const lo = [255, 255, 255], hi = [0, 0, 0], hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]; let n = 0;
    for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 8) continue; n++; for (let c = 0; c < 3; c++) hist[c][D[i + c]]++; }
    for (let c = 0; c < 3; c++) { let a = 0; for (let v = 0; v < 256; v++) { a += hist[c][v]; if (a > n * 0.005) { lo[c] = v; break; } } a = 0; for (let v = 255; v >= 0; v--) { a += hist[c][v]; if (a > n * 0.005) { hi[c] = v; break; } } }
    for (let i = 0; i < D.length; i += 4) for (let c = 0; c < 3; c++) D[i + c] = (D[i + c] - lo[c]) * 255 / Math.max(1, hi[c] - lo[c]);
  }) },
  { id: 'bc', g: 'Fix', n: 'Brightness & contrast', p: [['b', 'Brightness', -100, 100, 0], ['c', 'Contrast', -100, 100, 0]], f: (s, p) => viaFilter(s, `brightness(${100 + p.b}%) contrast(${100 + p.c}%)`) },
  { id: 'hsl', g: 'Fix', n: 'Hue & saturation', p: [['h', 'Hue', -180, 180, 0], ['s', 'Saturation', -100, 100, 0], ['l', 'Lightness', -100, 100, 0]], f: (s, p) => viaFilter(s, `hue-rotate(${p.h}deg) saturate(${100 + p.s}%) brightness(${100 + p.l}%)`) },
  { id: 'pop', g: 'Fix', n: 'Pop colors', d: 'The punchy thumbnail look: more contrast and color', p: [['a', 'Amount', 0, 100, 55]], f: (s, p) => viaFilter(s, `contrast(${100 + p.a * 0.35}%) saturate(${100 + p.a}%) brightness(${100 + p.a * 0.05}%)`) },
  { id: 'temp', g: 'Fix', n: 'Warm / cool', p: [['t', 'Temperature', -100, 100, 25]], f: (s, p) => pix(s, D => { for (let i = 0; i < D.length; i += 4) { D[i] += p.t * 0.35; D[i + 2] -= p.t * 0.35; } }) },
  { id: 'sharpen', g: 'Fix', n: 'Sharpen', p: [['a', 'Amount', 10, 200, 70]], f: (s, p) => { const a = p.a / 100; return conv(s, [0, -a, 0, -a, 1 + 4 * a, -a, 0, -a, 0]); } },
  { id: 'blur', g: 'Blur', n: 'Blur', p: [['r', 'Radius', 1, 40, 6]], f: (s, p) => viaFilter(s, `blur(${p.r}px)`) },
  { id: 'motion', g: 'Blur', n: 'Motion blur', d: 'Makes things look fast', p: [['r', 'Distance', 2, 120, 24], ['a', 'Angle', 0, 180, 0]], f: (s, p) => {
    const o = mkCanvas(s.width, s.height), c = g2(o), n = Math.max(2, Math.round(p.r / 2)), a = p.a * Math.PI / 180;
    for (let i = 0; i < n; i++) { const t = (i / (n - 1) - 0.5) * p.r; c.globalAlpha = 1 / (i + 1); c.drawImage(s, Math.cos(a) * t, Math.sin(a) * t); } return o; } },
  { id: 'zoomblur', g: 'Blur', n: 'Zoom burst', d: 'Rushing-toward-you effect', p: [['a', 'Strength', 2, 40, 14]], f: (s, p) => {
    const o = mkCanvas(s.width, s.height), c = g2(o), n = 12; for (let i = 0; i < n; i++) { const k = 1 + p.a / 100 * i / n; c.globalAlpha = 1 / (i + 1); c.drawImage(s, s.width / 2 * (1 - k), s.height / 2 * (1 - k), s.width * k, s.height * k); } return o; } },
  { id: 'pixelate', g: 'Stylize', n: 'Pixelate', p: [['n', 'Block size', 2, 64, 10]], f: (s, p) => { const t = mkCanvas(Math.ceil(s.width / p.n), Math.ceil(s.height / p.n)); g2(t).drawImage(s, 0, 0, t.width, t.height); const o = mkCanvas(s.width, s.height), c = g2(o); c.imageSmoothingEnabled = false; c.drawImage(t, 0, 0, t.width * p.n, t.height * p.n); return o; } },
  { id: 'posterize', g: 'Stylize', n: 'Posterize', p: [['n', 'Levels', 2, 16, 4]], f: (s, p) => pix(s, D => { const k = 255 / (p.n - 1); for (let i = 0; i < D.length; i += 4) for (let c = 0; c < 3; c++) D[i + c] = Math.round(D[i + c] / k) * k; }) },
  { id: 'noise', g: 'Stylize', n: 'Film grain', p: [['a', 'Amount', 1, 100, 22]], f: (s, p) => pix(s, D => { for (let i = 0; i < D.length; i += 4) { const v = (Math.random() - 0.5) * p.a * 1.6; D[i] += v; D[i + 1] += v; D[i + 2] += v; } }) },
  { id: 'threshold', g: 'Stylize', n: 'Black & white ink', p: [['t', 'Threshold', 1, 254, 128]], f: (s, p) => pix(s, D => { for (let i = 0; i < D.length; i += 4) { const v = D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11 > p.t ? 255 : 0; D[i] = D[i + 1] = D[i + 2] = v; } }) },
  { id: 'gray', g: 'Stylize', n: 'Grayscale', p: [], f: s => viaFilter(s, 'grayscale(100%)') },
  { id: 'sepia', g: 'Stylize', n: 'Vintage', p: [['a', 'Amount', 0, 100, 70]], f: (s, p) => viaFilter(s, `sepia(${p.a}%) contrast(106%)`) },
  { id: 'invert', g: 'Stylize', n: 'Invert colors', p: [], f: s => viaFilter(s, 'invert(100%)') },
  { id: 'emboss', g: 'Stylize', n: 'Emboss', p: [], f: s => conv(s, [-2, -1, 0, -1, 1, 1, 0, 1, 2]) },
  { id: 'glitch', g: 'Stylize', n: 'Glitch / RGB split', p: [['a', 'Offset', 1, 40, 8]], f: (s, p) => { const src = g2(s).getImageData(0, 0, s.width, s.height).data, w = s.width; return pix(s, (D, W, Hh) => { for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const j = (y * w + x) * 4, a = (y * w + clamp(x + p.a, 0, w - 1)) * 4, b = (y * w + clamp(x - p.a, 0, w - 1)) * 4; D[j] = src[a]; D[j + 2] = src[b + 2]; D[j + 3] = Math.max(src[j + 3], src[a + 3], src[b + 3]); } }); } },
  { id: 'vignette', g: 'Stylize', n: 'Vignette', p: [['a', 'Darkness', 0, 100, 60], ['r', 'Size', 10, 100, 60]], f: (s, p) => { const o = cloneCanvas(s), c = g2(o), w = s.width, h = s.height, R = Math.hypot(w, h) / 2, g = c.createRadialGradient(w / 2, h / 2, R * p.r / 100 * 0.6, w / 2, h / 2, R); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${p.a / 100})`); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, w, h); return o; } },
  { id: 'sketch', g: 'Comic', n: 'Pencil sketch', p: [['a', 'Strength', 1, 10, 4]], f: (s, p) => { const M = sobel(s); return pix(s, (D, w, h) => { for (let i = 0; i < w * h; i++) { const v = 255 - clamp(M[i] * p.a * 0.5, 0, 255); D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = v; } }); } },
  { id: 'halftone', g: 'Comic', n: 'Comic halftone', d: 'Printed-comic dots', p: [['n', 'Dot size', 4, 40, 10], ['c', 'Keep colors', 0, 1, 1]], f: (s, p) => {
    const n = p.n, w = s.width, h = s.height, t = mkCanvas(Math.ceil(w / n), Math.ceil(h / n)); g2(t).drawImage(s, 0, 0, t.width, t.height); const T = g2(t).getImageData(0, 0, t.width, t.height).data;
    const o = mkCanvas(w, h), c = g2(o); c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) { const i = (y * t.width + x) * 4, l = (T[i] * 0.3 + T[i + 1] * 0.59 + T[i + 2] * 0.11) / 255, r = n * 0.62 * Math.sqrt(1 - l); if (r < 0.4) continue; c.fillStyle = p.c ? rgbHex(T[i] * 0.85, T[i + 1] * 0.85, T[i + 2] * 0.85) : '#111'; c.beginPath(); c.arc(x * n + n / 2, y * n + n / 2, r, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'destination-in'; c.drawImage(s, 0, 0); return o; } },
  { id: 'comicify', g: 'Comic', n: 'Turn into comic art', d: 'Bold ink lines + flat colors — great for putting photos into comic panels', p: [['n', 'Color levels', 2, 8, 4], ['a', 'Ink strength', 1, 10, 5]], f: (s, p) => {
    const base = viaFilter(s, 'saturate(150%) contrast(112%)'), M = sobel(viaFilter(s, 'blur(1px)')), k = 255 / (p.n - 1), th = 260 - p.a * 22;
    return pix(base, (D, w, h) => { for (let i = 0; i < w * h; i++) { const j = i * 4; if (M[i] > th) { D[j] = D[j + 1] = D[j + 2] = 17; } else for (let c = 0; c < 3; c++) D[j + c] = Math.round(D[j + c] / k) * k; } }); } },
  { id: 'pixelart', g: 'Game', n: 'Turn into pixel art', d: 'Pixelates and snaps to your current palette', p: [['n', 'Pixel size', 2, 32, 8], ['o', 'Add outline', 0, 1, 0]], f: (s, p) => {
    const t = mkCanvas(Math.ceil(s.width / p.n), Math.ceil(s.height / p.n)), tc = g2(t); tc.imageSmoothingQuality = 'high'; tc.drawImage(s, 0, 0, t.width, t.height);
    const id = tc.getImageData(0, 0, t.width, t.height); quantize(id.data, PALETTES[S.o.palette] || PALETTES['Retro 16']); if (p.o) outlinePass(id.data, t.width, t.height, '#111111'); tc.putImageData(id, 0, 0);
    const o = mkCanvas(s.width, s.height), c = g2(o); c.imageSmoothingEnabled = false; c.drawImage(t, 0, 0, t.width * p.n, t.height * p.n); return o; } },
  { id: 'palette', g: 'Game', n: 'Snap to palette', d: 'Recolors everything using only your current palette', p: [], f: s => pix(s, D => quantize(D, PALETTES[S.o.palette] || PALETTES['Retro 16'])) },
  { id: 'outline', g: 'Game', n: 'Sprite outline', d: 'Outlines anything solid using your main color', p: [['w', 'Thickness', 1, 8, 1]], f: (s, p) => pix(s, (D, w, h) => outlinePass(D, w, h, S.fg, p.w)) },
  { id: 'replace', g: 'Game', n: 'Replace color', d: 'Swaps your second color for your main color', p: [['t', 'Tolerance', 0, 128, 24]], f: (s, p) => { const [r, g, b] = hexRgb(S.bg), [R, G, B] = hexRgb(S.fg); return pix(s, D => { for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 0 && Math.abs(D[i] - r) <= p.t && Math.abs(D[i + 1] - g) <= p.t && Math.abs(D[i + 2] - b) <= p.t) { D[i] = R; D[i + 1] = G; D[i + 2] = B; } }); } },
  { id: 'removebg', g: 'Fix', n: 'Remove plain background', d: 'Clears the solid background color touching the edges — best on simple backgrounds', p: [['t', 'Tolerance', 1, 120, 40], ['f', 'Soft edge', 0, 4, 1]], f: (s, p) => {
    const w = s.width, h = s.height, id = g2(s).getImageData(0, 0, w, h), m = new Uint8Array(w * h);
    const seeds = []; for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 40))) seeds.push([x, 0], [x, h - 1]); for (let y = 0; y < h; y += Math.max(1, Math.floor(h / 40))) seeds.push([0, y], [w - 1, y]);
    for (const [x, y] of seeds) { if (m[y * w + x]) continue; const r = floodMask(id, x, y, p.t, true); for (let i = 0; i < r.length; i++) if (r[i]) m[i] = 1; }
    let mk = maskToCanvas(m, w, h); if (p.f) { const b = mkCanvas(w, h), bc = g2(b); bc.filter = `blur(${p.f}px)`; bc.drawImage(mk, 0, 0); mk = b; }
    const o = cloneCanvas(s), c = g2(o); c.globalCompositeOperation = 'destination-out'; c.drawImage(mk, 0, 0); return o; } }
];
Ops.runFilter = (F, p, L, orig) => {
  let out = F.f(orig, p);
  if (S.sel && L.type === 'raster') {
    const m = mkCanvas(orig.width, orig.height); g2(m).drawImage(S.sel.mask, -L.x, -L.y);
    const res = cloneCanvas(orig), rc = g2(res); rc.globalCompositeOperation = 'destination-out'; rc.drawImage(m, 0, 0);
    const oc = g2(out); oc.globalCompositeOperation = 'destination-in'; oc.drawImage(m, 0, 0); rc.globalCompositeOperation = 'source-over'; rc.drawImage(out, 0, 0); out = res;
  }
  return out;
};
Ops.setPixels = (L, cv) => { if (L.type === 'raster') { L.canvas = cv; L.ver++; } else { L.src = cv; L.srcVer = (L.srcVer || 0) + 1; } L._c = null; req(); };

/* ---------- palettes ---------- */
const PALETTES = {
  'Thumbnail pop': ['#ffffff', '#000000', '#ff2d55', '#ffd60a', '#00e5ff', '#34c759', '#ff9500', '#ff3b30', '#1d4ed8', '#1c1c1e', '#ff6ec7', '#f2f2f7'],
  'Retro 16': ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
  'Handheld': ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  'Comic ink': ['#111111', '#ffffff', '#f4e9c9', '#e63946', '#1d70d6', '#f6c90e', '#2a9d8f', '#f4a261', '#8d99ae', '#ffb4a2'],
  'Neon night': ['#0b0c2a', '#1b1f5c', '#ff3ea5', '#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#fffcf2'],
  'Forest': ['#1b2d2a', '#2e4d3b', '#4f7a4f', '#87a96b', '#c8d5a1', '#f2e8c9', '#8a5a3b', '#5a3a29'],
  'Ocean': ['#03045e', '#023e8a', '#0077b6', '#0096c7', '#48cae4', '#ade8f4', '#fefae0', '#e9c46a'],
  'Skin tones': ['#ffe0bd', '#ffcd94', '#eac086', '#e0ac69', '#c68642', '#a1665e', '#8d5524', '#5c3a21']
};

/* ---------- backgrounds ---------- */
const BGS = [
  { id: 'rays', n: 'Sunburst', f(c, w, h, a, b) { c.fillStyle = b; c.fillRect(0, 0, w, h); const n = 28, R = Math.hypot(w, h); c.fillStyle = a; for (let i = 0; i < n; i += 2) { c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, R, i * 2 * Math.PI / n, (i + 1) * 2 * Math.PI / n); c.fill(); } const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, R / 2); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } },
  { id: 'spot', n: 'Spotlight', f(c, w, h, a, b) { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 1.8); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h); } },
  { id: 'sky', n: 'Gradient', f(c, w, h, a, b) { c.fillStyle = vgrad(c, [a, b], 0, 0, 0, h); c.fillRect(0, 0, w, h); } },
  { id: 'split', n: 'Versus split', f(c, w, h, a, b) { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; c.beginPath(); c.moveTo(w * 0.56, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w * 0.44, h); c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(4, w / 120); c.beginPath(); c.moveTo(w * 0.56, 0); c.lineTo(w * 0.44, h); c.stroke(); } },
  { id: 'halftone', n: 'Halftone', f(c, w, h, a, b) { c.fillStyle = b; c.fillRect(0, 0, w, h); const s = Math.max(6, Math.round(Math.min(w, h) / 36)); c.fillStyle = a; for (let y = 0; y < h + s; y += s) for (let x = 0; x < w + s; x += s) { const t = (x / w + y / h) / 2, r = s * 0.48 * t; if (r > 0.3) { c.beginPath(); c.arc(x + (y / s % 2) * s / 2, y, r, 0, 7); c.fill(); } } } },
  { id: 'speed', n: 'Speed lines', f(c, w, h, a, b) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2, R = Math.hypot(w, h); c.fillStyle = '#111'; for (let i = 0; i < 140; i++) { const t = Math.random() * Math.PI * 2, wd = 0.004 + Math.random() * 0.012, r0 = R * (0.22 + Math.random() * 0.2); c.beginPath(); c.moveTo(cx + Math.cos(t) * r0, cy + Math.sin(t) * r0); c.lineTo(cx + Math.cos(t - wd) * R, cy + Math.sin(t - wd) * R); c.lineTo(cx + Math.cos(t + wd) * R, cy + Math.sin(t + wd) * R); c.fill(); } } },
  { id: 'gridfloor', n: 'Grid floor', f(c, w, h, a, b) { c.fillStyle = vgrad(c, [b, '#05050c'], 0, 0, 0, h); c.fillRect(0, 0, w, h); const hz = h * 0.55; c.strokeStyle = a; c.lineWidth = Math.max(1, w / 500); c.globalAlpha = 0.8; for (let i = -20; i <= 20; i++) { c.beginPath(); c.moveTo(w / 2 + i * w * 0.02, hz); c.lineTo(w / 2 + i * w * 0.16, h); c.stroke(); } for (let k = 0; k < 14; k++) { const y = hz + (h - hz) * Math.pow(k / 13, 2.2); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.globalAlpha = 1; const g = c.createRadialGradient(w / 2, hz, 0, w / 2, hz, w * 0.35); g.addColorStop(0, hexA(a, 0.55)); g.addColorStop(1, hexA(a, 0)); c.fillStyle = g; c.fillRect(0, 0, w, h); } },
  { id: 'stripes', n: 'Stripes', f(c, w, h, a, b) { c.fillStyle = b; c.fillRect(0, 0, w, h); const s = Math.max(8, Math.min(w, h) / 10); c.fillStyle = a; c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 4); const R = Math.hypot(w, h); for (let x = -R; x < R; x += s * 2) c.fillRect(x, -R, s, R * 2); c.restore(); } },
  { id: 'checker', n: 'Checker tiles', f(c, w, h, a, b) { const s = Math.max(2, Math.round(Math.min(w, h) / 8)); for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { c.fillStyle = ((x + y) / s) % 2 ? a : b; c.fillRect(x, y, s, s); } } },
  { id: 'bricks', n: 'Bricks', f(c, w, h, a, b) { c.fillStyle = b; c.fillRect(0, 0, w, h); const bh = Math.max(2, Math.round(h / 8)), bw = bh * 2, m = Math.max(1, Math.round(bh / 8)); c.fillStyle = a; for (let y = 0, r = 0; y < h; y += bh, r++) for (let x = (r % 2) * -bw / 2; x < w; x += bw) c.fillRect(Math.round(x + m), y + m, bw - m * 2, bh - m * 2); } },
  { id: 'paper', n: 'Comic paper', f(c, w, h) { c.fillStyle = '#f7f1e1'; c.fillRect(0, 0, w, h); const id = c.getImageData(0, 0, w, h), D = id.data; for (let i = 0; i < D.length; i += 4) { const v = (Math.random() - 0.5) * 14; D[i] += v; D[i + 1] += v; D[i + 2] += v; } c.putImageData(id, 0, 0); } },
  { id: 'stars', n: 'Starfield', f(c, w, h, a, b) { c.fillStyle = vgrad(c, ['#05060f', b], 0, 0, 0, h); c.fillRect(0, 0, w, h); const n = Math.round(w * h / 1600); for (let i = 0; i < n; i++) { const s = Math.random() < 0.08 ? 2 : 1; c.fillStyle = Math.random() < 0.15 ? a : '#ffffff'; c.globalAlpha = 0.4 + Math.random() * 0.6; c.fillRect(Math.random() * w | 0, Math.random() * h | 0, s, s); } c.globalAlpha = 1; } }
];
Ops.addBg = id => {
  const B = BGS.find(b => b.id === id), d = S.doc; pushHist();
  const cv = mkCanvas(d.w, d.h), c = g2(cv); B.f(c, d.w, d.h, S.fg, S.bg);
  const L = imageL(B.n + ' background', cv, 0, 0, d.w, d.h, d.pixel); const list = Ls(); const i = list[0] && list[0].locked ? 1 : 0;
  list.splice(i, 0, L); markChanged(true); toast(B.n + ' added — it uses your main and second colors');
};

/* ---------- text styles & stickers ---------- */
const TSTYLES = [
  { n: 'Bold pop', o: { font: 'Anton', color: '#ffffff', grad: null, stroke: '#000000', sw: 0.08, extrude: 0, caps: true }, fx: { shadow: { on: true, x: 0.05, y: 0.05, blur: 0.08, a: 0.7 } } },
  { n: 'Yellow punch', o: { font: 'Luckiest Guy', color: '#ffd60a', grad: null, stroke: '#000000', sw: 0.09, extrude: 0.07, exColor: '#000000', caps: true } },
  { n: 'Fire', o: { font: 'Bungee', color: '#ffffff', grad: ['#ffe259', '#ff4e00'], stroke: '#2b0a00', sw: 0.07, extrude: 0.04, exColor: '#2b0a00' } },
  { n: 'Neon', o: { font: 'Montserrat', bold: true, color: '#ffffff', grad: null, stroke: '#00e5ff', sw: 0.025, extrude: 0 }, fx: { glow: { on: true, blur: 0.4, color: '#00e5ff' } } },
  { n: 'Clean', o: { font: 'Poppins', bold: true, color: '#ffffff', grad: null, stroke: '#000000', sw: 0, extrude: 0 }, fx: { shadow: { on: true, x: 0, y: 0.04, blur: 0.18, a: 0.55 } } },
  { n: 'Comic SFX', o: { font: 'Bangers', color: '#ffffff', grad: ['#fff200', '#ff6a00'], stroke: '#111111', sw: 0.08, extrude: 0.09, exColor: '#111111', ls: 0.04, caps: true, rot: -8 } },
  { n: 'Red alert', o: { font: 'Oswald', bold: true, color: '#ffffff', grad: null, stroke: '#d70022', sw: 0.12, extrude: 0, caps: true } },
  { n: 'Pixel', o: { font: 'Press Start 2P', color: '#ffffff', grad: null, stroke: '#000000', sw: 0.12, extrude: 0.12, exColor: '#000000' } },
  { n: 'Arcade', o: { font: 'Pixelify Sans', bold: true, color: '#ffffff', grad: ['#ffec27', '#ff004d'], stroke: '#1d2b53', sw: 0.08, extrude: 0.08, exColor: '#1d2b53' } },
  { n: 'Handwritten', o: { font: 'Permanent Marker', color: '#ffffff', grad: null, stroke: '#000000', sw: 0, extrude: 0 }, fx: { shadow: { on: true, x: 0.03, y: 0.03, blur: 0, a: 0.9 } } },
  { n: 'Spooky', o: { font: 'Creepster', color: '#9cff57', grad: null, stroke: '#1a0b2e', sw: 0.08, extrude: 0 }, fx: { glow: { on: true, blur: 0.3, color: '#7cff3a' } } },
  { n: 'Retro script', o: { font: 'Lobster', color: '#ffffff', grad: ['#ff9a9e', '#fecfef'], stroke: '#3b0a45', sw: 0.07, extrude: 0.06, exColor: '#3b0a45' } }
];
Ops.textStyle = (st, L = AL()) => {
  pushHist(); const d = S.doc;
  if (!L || L.type !== 'text') { L = textL(d.pixel ? 'LEVEL 1' : 'YOUR TITLE', 0, 0, defaultTextStyle(d)); addLayer(L); L.x = (d.w - L.w) / 2; L.y = (d.h - L.h) / 2; }
  const cx = L.x + L.w / 2, cy = L.y + L.h / 2, s = L.size, o = st.o;
  Object.assign(L, { font: o.font, color: o.color, grad: o.grad ? [...o.grad] : null, stroke: o.stroke, sw: Math.round(s * o.sw), extrude: Math.round(s * (o.extrude || 0)), exColor: o.exColor || '#000000', bold: !!o.bold, caps: !!o.caps, ls: Math.round(s * (o.ls || 0)), rot: o.rot || 0 });
  if (o.font === 'Press Start 2P' || o.font === 'Pixelify Sans') { L.sw = Math.max(1, L.sw); }
  L.fx = JSON.parse(JSON.stringify(baseL('x').fx));
  if (st.fx && st.fx.shadow) Object.assign(L.fx.shadow, { on: true, x: Math.round(s * st.fx.shadow.x), y: Math.round(s * st.fx.shadow.y), blur: Math.round(s * st.fx.shadow.blur), a: st.fx.shadow.a });
  if (st.fx && st.fx.glow) Object.assign(L.fx.glow, { on: true, blur: Math.round(s * st.fx.glow.blur), color: st.fx.glow.color });
  measureText(L); L.x = cx - L.w / 2; L.y = cy - L.h / 2; ensureFont(L); markChanged(true); setTool('move');
};
const STICKERS = [
  { n: 'Arrow', make: (d, s) => [Object.assign(shapeL('arrow', 0, 0, s * 1.6, s * 0.9, { fill: '#ff2d55', stroke: '#ffffff', sw: Math.max(2, s * 0.05) }), { rot: 20, name: 'Arrow' })] },
  { n: 'Circle it', make: (d, s) => [shapeL('ring', 0, 0, s * 1.3, s * 1.3, { fill: '#ff2d55', r: Math.max(3, s * 0.09), name: 'Highlight ring' })] },
  { n: 'NEW badge', make: (d, s) => [shapeL('burst', 0, 0, s, s, { fill: '#ffd60a', stroke: '#000', sw: Math.max(2, s * 0.03), n: 6 }), textL('NEW', 0, 0, { font: 'Luckiest Guy', size: s * 0.3, color: '#ff2d55', stroke: '#000', sw: Math.max(1, s * 0.02), rot: -12 })] },
  { n: 'VS', make: (d, s) => [textL('VS', 0, 0, { font: 'Bangers', size: s * 0.9, color: '#ffffff', grad: ['#fff200', '#ff6a00'], stroke: '#111', sw: s * 0.06, extrude: Math.round(s * 0.07), exColor: '#111', rot: -6 })] },
  { n: 'Question', make: (d, s) => [textL('?', 0, 0, { font: 'Luckiest Guy', size: s * 1.1, color: '#ffd60a', stroke: '#000', sw: s * 0.07, extrude: Math.round(s * 0.06), rot: 12 })] },
  { n: 'Wow!', make: (d, s) => [textL('!', 0, 0, { font: 'Luckiest Guy', size: s * 1.1, color: '#ff2d55', stroke: '#fff', sw: s * 0.06, extrude: Math.round(s * 0.05), rot: -10 })] },
  { n: 'Number 1', make: (d, s) => [shapeL('ellipse', 0, 0, s * 0.8, s * 0.8, { fill: '#ff2d55', stroke: '#fff', sw: Math.max(2, s * 0.04) }), textL('#1', 0, 0, { font: 'Anton', size: s * 0.36, color: '#fff', sw: 0 })] },
  { n: 'Stars', make: (d, s) => [0, 1, 2].map(i => Object.assign(shapeL('star', i * s * 0.42, 0, s * 0.4, s * 0.4, { fill: '#ffd60a', stroke: '#000', sw: Math.max(1, s * 0.02) }), { name: 'Star' })) },
  { n: 'Heart', make: (d, s) => [shapeL('heart', 0, 0, s * 0.8, s * 0.72, { fill: '#ff2d55', stroke: '#fff', sw: Math.max(2, s * 0.04) })] },
  { n: 'Banner', make: (d, s) => [shapeL('round', 0, 0, s * 2.4, s * 0.5, { fill: '#ffd60a', r: s * 0.08, stroke: '#000', sw: Math.max(2, s * 0.03) }), textL('WATCH THIS', 0, 0, { font: 'Anton', size: s * 0.28, color: '#000', sw: 0 })] },
  { n: 'Price tag', make: (d, s) => [Object.assign(shapeL('round', 0, 0, s * 1.2, s * 0.6, { fill: '#34c759', r: s * 0.12, stroke: '#fff', sw: Math.max(2, s * 0.03) }), { rot: -8 }), Object.assign(textL('$0', 0, 0, { font: 'Anton', size: s * 0.36, color: '#fff', sw: 0 }), { rot: -8 })] },
  { n: 'Speed burst', make: (d, s) => [shapeL('burst', 0, 0, s * 1.4, s, { fill: '#ffffff', stroke: '#111', sw: Math.max(2, s * 0.035), n: 8 })] }
];
Ops.sticker = st => {
  pushHist(); const d = S.doc, s = Math.min(d.w, d.h) * (d.pixel ? 0.4 : 0.32), Ls2 = st.make(d, s);
  const bx = Math.min(...Ls2.map(l => l.x)), by = Math.min(...Ls2.map(l => l.y)), bw = Math.max(...Ls2.map(l => l.x + l.w)) - bx, bh = Math.max(...Ls2.map(l => l.y + l.h)) - by;
  const ox = (d.w - bw) / 2 - bx, oy = (d.h - bh) / 2 - by;
  Ls2.forEach((l, i) => { if (Ls2.length > 1 && l.type === 'text' && i > 0 && Ls2[0].type === 'shape') { l.x = Ls2[0].x + (Ls2[0].w - l.w) / 2; l.y = Ls2[0].y + (Ls2[0].h - l.h) / 2; } l.x += ox; l.y += oy; addLayer(l); if (l.type === 'text') ensureFont(l); });
  markChanged(true); setTool('move');
};

/* ---------- comic ---------- */
const LAYOUTS = [
  { id: '1', n: 'Single', rows: [[1]], hs: [1] }, { id: '2h', n: 'Side by side', rows: [[1, 1]], hs: [1] }, { id: '2v', n: 'Stacked', rows: [[1], [1]], hs: [1, 1] },
  { id: '3h', n: 'Strip of 3', rows: [[1, 1, 1]], hs: [1] }, { id: '3v', n: 'Webtoon 3', rows: [[1], [1], [1]], hs: [1, 1, 1] }, { id: '4', n: 'Grid of 4', rows: [[1, 1], [1, 1]], hs: [1, 1] },
  { id: '6', n: 'Grid of 6', rows: [[1, 1], [1, 1], [1, 1]], hs: [1, 1, 1] }, { id: 'bt', n: 'Big top', rows: [[1], [1, 1]], hs: [1.4, 1] }, { id: 'bb', n: 'Big bottom', rows: [[1, 1], [1]], hs: [1, 1.4] },
  { id: 'manga', n: 'Action page', rows: [[1], [1, 1.7], [1.5, 1]], hs: [0.9, 1.2, 1] }, { id: 'l3', n: 'Feature left', cols: true, rows: [[1], [1, 1]], hs: [1.3, 1] }, { id: '5', n: 'Story page', rows: [[1.6, 1], [1], [1, 1.6]], hs: [1, 0.8, 1] }
];
function layoutRects(Lo, x0, y0, W, Hh, g) {
  const rects = [], tot = Lo.hs.reduce((a, b) => a + b, 0), n = Lo.rows.length;
  if (Lo.cols) {
    let x = x0; const aw = W - g * (n - 1);
    Lo.rows.forEach((col, ci) => { const cw = aw * Lo.hs[ci] / tot; let y = y0; const ah = Hh - g * (col.length - 1), t2 = col.reduce((a, b) => a + b, 0); col.forEach(v => { const ch = ah * v / t2; rects.push({ x, y, w: cw, h: ch }); y += ch + g; }); x += cw + g; });
    return rects;
  }
  let y = y0; const ah = Hh - g * (n - 1);
  Lo.rows.forEach((row, ri) => { const rh = ah * Lo.hs[ri] / tot; let x = x0; const aw = W - g * (row.length - 1), t2 = row.reduce((a, b) => a + b, 0); row.forEach(v => { const cw = aw * v / t2; rects.push({ x, y, w: cw, h: rh }); x += cw + g; }); y += rh + g; });
  return rects;
}
Ops.comicLayout = (id, gut, mar, region) => {
  const Lo = LAYOUTS.find(l => l.id === id), d = S.doc; pushHist();
  const base = Math.min(d.w, d.h), g = Math.round(base * gut / 100), m = Math.round(base * mar / 100);
  const R = region || { x: m, y: m, w: d.w - m * 2, h: d.h - m * 2 };
  const rects = layoutRects(Lo, R.x, R.y, R.w, R.h, g), list = Ls(), old = list.filter(l => l.type === 'panel');
  const sw = Math.max(2, Math.round(base / 170));
  rects.forEach((r, i) => { let P = old[i]; if (!P) { P = panelL(0, 0, 1, 1, { sw }); const at = list[0] && list[0].locked ? 1 : 0; const lastPanel = Math.max(at - 1, ...list.map((l, j) => l.type === 'panel' ? j : -1)); list.splice(lastPanel + 1, 0, P); } Object.assign(P, { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h), rot: 0, name: 'Panel ' + (i + 1) }); P._c = null; });
  old.slice(rects.length).forEach(P => { list.splice(list.indexOf(P), 1); list.forEach(l => { if (l.clipTo === P.id) l.clipTo = null; }); });
  markChanged(true); toast(`${rects.length} panel${rects.length > 1 ? 's' : ''} ready — select one, then add or drop art and it fits inside`);
};
Ops.addBubble = kind => {
  pushHist(); const d = S.doc, P = AL() && AL().type === 'panel' ? AL() : null, R = P || { x: 0, y: 0, w: d.w, h: d.h };
  const w = Math.min(R.w * 0.55, d.w * 0.4), h = kind === 'caption' ? w * 0.28 : w * 0.55, L = bubbleL(kind, R.x + R.w * 0.06, R.y + R.h * 0.06, w, h);
  if (kind === 'caption') { L.text = 'Meanwhile…'; L.font = 'Comic Neue'; L.size = Math.round(h * 0.38); L.tx = L.w / 2; L.ty = L.h; }
  if (kind === 'shout') { L.text = 'WATCH OUT!'; L.font = 'Bangers'; L.bold = false; }
  if (kind === 'thought') L.text = 'Hmm…';
  if (kind === 'whisper') L.text = 'psst… over here';
  if (d.pixel) { L.font = 'Press Start 2P'; L.size = Math.max(6, Math.round(h / 7)); L.sw = Math.max(1, Math.round(L.sw / 2)); L.bold = false; }
  addLayer(L); ensureFont(L); markChanged(true); setTool('move'); UI.focusText(true);
};
Ops.sfx = word => {
  const d = S.doc; pushHist(); const s = Math.round(Math.min(d.w, d.h) * 0.16);
  const L = textL(word, 0, 0, { font: d.pixel ? 'Press Start 2P' : 'Bangers', size: s, color: '#ffffff', grad: ['#fff200', '#ff6a00'], stroke: '#111111', sw: Math.round(s * 0.08), extrude: Math.round(s * 0.09), exColor: '#111111', ls: Math.round(s * 0.04), rot: -10 });
  L.x = (d.w - L.w) / 2; L.y = (d.h - L.h) / 2; addLayer(L); ensureFont(L); markChanged(true); setTool('move');
};

/* ---------- frames (animation) ---------- */
Ops.addFrame = (blank) => {
  const d = S.doc; pushHist(); const src = d.frames[d.fi].layers, ai = src.findIndex(l => l.id === d.active);
  const layers = src.map(l => { const c = cloneLayer(l, true); if (blank && c.type === 'raster' && !c.locked) { c.canvas = mkCanvas(d.w, d.h); c.ver++; } return c; });
  layers.forEach(l => { if (l.clipTo) { const i = src.findIndex(s => s.id === l.clipTo); l.clipTo = i >= 0 ? layers[i].id : null; } });
  d.frames.splice(d.fi + 1, 0, { id: uid(), layers }); d.fi++; d.active = layers[Math.max(0, ai)] ? layers[Math.max(0, ai)].id : null; if (d.frames.length === 2) d.onion = true;
  markChanged(true);
};
Ops.delFrame = () => { const d = S.doc; if (d.frames.length <= 1) return toast('This is the only frame'); pushHist(); d.frames.splice(d.fi, 1); d.fi = Math.min(d.fi, d.frames.length - 1); Ops.syncActive(); markChanged(true); };
Ops.moveFrame = dir => { const d = S.doc, j = d.fi + dir; if (j < 0 || j >= d.frames.length) return; pushHist(); const [f] = d.frames.splice(d.fi, 1); d.frames.splice(j, 0, f); d.fi = j; markChanged(true); };
Ops.goFrame = i => { const d = S.doc; const ai = Ls().findIndex(l => l.id === d.active); d.fi = clamp(i, 0, d.frames.length - 1); const L = Ls(); d.active = (L[ai] || L[L.length - 1] || {}).id; S.sel = null; markChanged(true); };
Ops.syncActive = () => { const d = S.doc, L = Ls(); if (!L.find(l => l.id === d.active)) d.active = (L[L.length - 1] || {}).id; };

/* ---------- library & combine ---------- */
async function loadLib() { const all = await DB.all('lib'); S.lib = (all || []).sort((a, b) => b.at - a.at); await Promise.all(S.lib.map(async it => { try { it.cv = await urlToCanvas(it.url); } catch (e) {} })); UI.lib && UI.lib(); }
Ops.saveToLib = async (cv, name, pixel) => {
  const t = trimCanvas(cv) || cv; const it = { id: uid(), name: name || 'My art', url: t.toDataURL('image/png'), w: t.width, h: t.height, pixel: !!pixel, at: Date.now(), cv: t };
  S.lib.unshift(it); const { cv: _, ...store } = it; await DB.put('lib', store); UI.lib && UI.lib(); toast('Saved “' + it.name + '” to My art');
};
Ops.delLib = async id => { S.lib = S.lib.filter(i => i.id !== id); await DB.del('lib', id); UI.lib && UI.lib(); };
Ops.artFrom = what => {
  const d = S.doc, L = AL();
  if (what === 'sel' && S.sel && L) { const p = selPiece(L); return { cv: p, name: 'Selection', pixel: d.pixel }; }
  if (what === 'layer' && L) { const c = layerAlone(L), t = trimCanvas(c); return t ? { cv: t, name: L.name, pixel: d.pixel } : null; }
  if (what === 'sheet') return { cv: Ops.spriteSheet(1), name: d.name + ' sheet', pixel: d.pixel };
  return { cv: renderDoc(d), name: d.name, pixel: d.pixel };
};
Ops.placeArt = (cv, { name = 'Art', pixel = false, panelId = null } = {}) => {
  const d = S.doc; pushHist(); const list = Ls(); let P = panelId ? findIn(list, panelId) : null;
  if (!P) { const a = AL(); if (a && a.type === 'panel') P = a; }
  let w, h, x, y;
  if (P) { const k = Math.max(P.w / cv.width, P.h / cv.height); w = cv.width * k; h = cv.height * k; x = P.x + (P.w - w) / 2; y = P.y + (P.h - h) / 2; }
  else {
    let k = Math.min(1, d.w * 0.7 / cv.width, d.h * 0.7 / cv.height);
    if (pixel && !d.pixel) { k = Math.max(1, Math.floor(Math.min(d.w * 0.45 / cv.width, d.h * 0.55 / cv.height))); }
    if (d.pixel && !pixel) k = Math.min(d.w / cv.width, d.h / cv.height);
    w = cv.width * k; h = cv.height * k; x = (d.w - w) / 2; y = (d.h - h) / 2;
  }
  if (d.pixel) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); }
  const L = imageL(name, cv, x, y, w, h, pixel || d.pixel);
  if (P) { const pi = list.indexOf(P); let at = pi + 1; while (list[at] && list[at].clipTo === P.id) at++; list.splice(at, 0, L); L.clipTo = P.id; d.active = L.id; }
  else addLayer(L);
  markChanged(true); setTool('move'); return L;
};

/* ---------- import / export ---------- */
async function fileToCanvas(f) { const url = await new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = j; fr.readAsDataURL(f); }); return urlToCanvas(url); }
Ops.importFiles = async files => {
  for (const f of files) {
    try {
      if (/json$/i.test(f.name) || f.type === 'application/json') { const o = JSON.parse(await f.text()); if (o.app !== 'fizzcanvas') throw new Error('not a project'); o.id = uid(); const d = await deserDoc(o); UI.openDoc(d); toast('Opened ' + d.name); continue; }
      if (!/^image\//.test(f.type)) { toast('Can’t open ' + f.name); continue; }
      const cv = await fileToCanvas(f), nm = f.name.replace(/\.[^.]+$/, '');
      if (!S.doc || UI.onHome()) { UI.openDoc(Ops.docFromImage(cv, nm)); }
      else Ops.placeArt(cv, { name: nm, pixel: S.doc.pixel && cv.width <= 256 });
    } catch (e) { console.error(e); toast('Couldn’t open ' + f.name); }
  }
};
Ops.docFromImage = (cv, name) => {
  const small = cv.width <= 256 && cv.height <= 256, r = cv.width / cv.height;
  const d = newDoc({ name, w: cv.width, h: cv.height, mode: small ? 'game' : Math.abs(r - 16 / 9) < 0.05 ? 'thumb' : 'photo', bg: 'transparent', pixel: small });
  const L = Ls(d)[0]; L.name = 'Photo'; g2(L.canvas).drawImage(cv, 0, 0); return d;
};
Ops.exportBlob = (cv, fmt, q) => new Promise(r => cv.toBlob(r, fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png', q));
Ops.renderExport = (k, fmt, fi) => { const d = S.doc; return renderDoc(d, k, fi ?? d.fi, { bg: fmt === 'jpg' ? '#ffffff' : null }); };
Ops.spriteSheet = (k = 1, cols) => {
  const d = S.doc, n = d.frames.length; cols = cols || n; const rows = Math.ceil(n / cols), c = mkCanvas(d.w * k * cols, d.h * k * rows), x = g2(c); x.imageSmoothingEnabled = !d.pixel;
  d.frames.forEach((f, i) => x.drawImage(renderDoc(d, k, i), (i % cols) * d.w * k, Math.floor(i / cols) * d.h * k)); return c;
};
Ops.recordVideo = async (k, secs, onProg) => {
  const d = S.doc, c = mkCanvas(d.w * k, d.h * k), x = g2(c); x.imageSmoothingEnabled = !d.pixel;
  if (!c.captureStream || !window.MediaRecorder) throw new Error('Video recording isn’t supported in this browser');
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)); if (!mime) throw new Error('WebM isn’t supported here');
  const frames = d.frames.map((f, i) => renderDoc(d, k, i, { bg: '#ffffff' }));
  document.body.appendChild(c); c.style.cssText = 'position:fixed;left:-99999px;top:0';
  const stream = c.captureStream(d.fps), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 }), chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data); const done = new Promise(r => rec.onstop = r);
  x.drawImage(frames[0], 0, 0); rec.start();
  const total = Math.max(frames.length, Math.round(secs * d.fps));
  for (let i = 0; i < total; i++) { x.clearRect(0, 0, c.width, c.height); x.drawImage(frames[i % frames.length], 0, 0); onProg && onProg(i / total); await sleep(1000 / d.fps); }
  await sleep(120); rec.stop(); await done; c.remove(); return new Blob(chunks, { type: 'video/webm' });
};
async function saveFile(name, blob) {
  try {
    if (window.claude && claude.use) { const dl = await Promise.race([claude.use('downloads'), sleep(4000).then(() => null)]); if (dl) { await dl.save({ filename: name, data: blob }); toast('Saved ' + name); return; } }
  } catch (e) { if (e && e.code === 'declined') { toast('Download cancelled'); return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000); toast('Downloaded ' + name);
}
Ops.saveProject = () => { const d = S.doc; saveFile(safeName(d.name) + '.fizzcanvas.json', new Blob([JSON.stringify(serDoc(d))], { type: 'application/json' })); };
function safeName(s) { return (String(s).replace(/[^\p{L}\p{N} ._-]+/gu, '').trim() || 'artwork').slice(0, 60); }
