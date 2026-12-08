/* Fizz Canvas — interface: home, panels, menus, dialogs, shortcuts, tour */
'use strict';
const icons = () => { try { window.lucide && lucide.createIcons({ attrs: { 'stroke-width': 1.9 } }); } catch (e) {} };
const ic = n => `<i data-lucide="${n}"></i>`;
S.ptab = 'props';
UI.onHome = () => !$('#home').classList.contains('hidden');

/* ---------- small form builders ---------- */
const F = {
  rng: (l, k, min, max, step = 1, f = '') => `<label class="f"><span>${l}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" ${f ? `data-f="${f}"` : ''}><output></output></label>`,
  col: (l, k) => `<label class="f fc"><span>${l}</span><input type="color" data-k="${k}"></label>`,
  sel: (l, k, opts) => `<label class="f"><span>${l}</span><select data-k="${k}">${opts.map(o => Array.isArray(o) ? `<option value="${o[0]}">${o[1]}</option>` : `<option>${o}</option>`).join('')}</select></label>`,
  chk: (l, k) => `<label class="chk"><input type="checkbox" data-k="${k}"><span>${l}</span></label>`,
  num: (l, k, step = 1) => `<label class="f fn"><span>${l}</span><input type="number" data-k="${k}" step="${step}"></label>`
};
const getP = (o, k) => k.split('.').reduce((a, b) => a == null ? a : a[b], o);
const setP = (o, k, v) => { const ks = k.split('.'), last = ks.pop(); const t = ks.reduce((a, b) => a[b], o); t[last] = v; };
function fill(root, obj, attr = 'k') {
  $$(`[data-${attr}]`, root).forEach(el => {
    if (el === document.activeElement) return; let v = getP(obj, el.dataset[attr]); if (v === undefined) return;
    if (el.dataset.f === 'pct') v = Math.round(v * 100);
    if (el.type === 'checkbox') el.checked = !!v; else if (el.type === 'color') el.value = /^#[0-9a-f]{6}$/i.test(v) ? v : '#000000'; else el.value = v ?? '';
    const out = el.parentElement.querySelector('output'); if (out) out.textContent = el.dataset.f === 'pct' ? el.value + '%' : el.value;
  });
}
function readVal(el) { let v = el.type === 'checkbox' ? el.checked : (el.type === 'range' || el.type === 'number') ? Number(el.value) : el.value; if (el.dataset.f === 'pct') v = v / 100; return v; }

/* ---------- screens & docs ---------- */
function showHome() { saveNow(); $('#editor').classList.add('hidden'); $('#home').classList.remove('hidden'); renderRecent(); }
function showEditor() { $('#home').classList.add('hidden'); $('#editor').classList.remove('hidden'); }
UI.openDoc = d => {
  if (!S.docs.includes(d)) S.docs.push(d); showEditor(); setDoc(d);
  if (!localStorage.getItem('fc_tour')) setTimeout(startTour, 500);
};
function setDoc(d) {
  if (S.doc && S.doc !== d) { saveNow(); S.doc.view = { zoom: S.zoom, ox: S.ox, oy: S.oy }; }
  if (S.playing) UI.stopPlay();
  S.doc = d; S.sel = null; S.stroke = null; S.preview = null; S.cropRect = null; S.guides = []; S.multi.clear(); S.maskEdit = false; S.penL = null;
  d.frames.forEach(f => f.layers.forEach(ensureFx));
  if (d.mode === 'game' && d.pixel && !['Retro 16', 'Handheld', 'Forest', 'Ocean', 'Skin tones', 'Neon night'].includes(S.o.palette)) S.o.palette = 'Retro 16';
  if (d.mode === 'comic' && S.o.palette === 'Retro 16' && !d.pixel) S.o.palette = 'Comic ink';
  if (d.mode === 'thumb' && !d.pixel && S.o.palette === 'Retro 16') S.o.palette = 'Thumbnail pop';
  if (d.pixel && S.o.size > 4) S.o.size = 1; if (!d.pixel && S.o.size < 4) S.o.size = 24;
  if (d.pixel && S.fg === '#ffffff') S.fg = '#000000';
  S.ptab = d.mode === 'game' ? 'game' : d.mode === 'comic' ? 'comic' : 'props';
  requestAnimationFrame(() => { if (d.view) { S.zoom = d.view.zoom; S.ox = d.view.ox; S.oy = d.view.oy; layoutView(); } else fitView(); });
  layoutView(); setTool(d.pixel ? 'pencil' : 'move'); renderAll();
}
function closeDoc(d) {
  if (S.doc === d) saveNow(); S.docs = S.docs.filter(x => x !== d);
  if (S.doc === d) { if (S.docs.length) setDoc(S.docs[S.docs.length - 1]); else { S.doc = null; showHome(); } } else renderTabs();
}
function renderAll() { renderTabs(); renderMode(); UI.toolChanged(); renderSide(); renderLayers(); renderTimeline(); renderStatus(); UI.colors(); }

/* ---------- top bar ---------- */
function renderTabs() {
  $('#tabs').innerHTML = S.docs.map((d, i) => `<div class="dtab ${d === S.doc ? 'on' : ''}" data-i="${i}" title="Double-click to rename"><span>${esc(d.name)}</span><button class="ib sm" data-close="${i}" aria-label="Close ${esc(d.name)}">${ic('x')}</button></div>`).join('');
  icons();
}
function renderMode() { $$('#modeSeg button').forEach(b => b.classList.toggle('on', S.doc && b.dataset.mode === S.doc.mode)); }
UI.saved = () => { const s = $('#savedTag'); s.classList.add('show'); clearTimeout(s._t); s._t = setTimeout(() => s.classList.remove('show'), 1600); };

/* ---------- toolbar ---------- */
const TOOL_GROUPS = [['move', 'select', 'lasso', 'qsel', 'wand', 'crop'], ['brush', 'pencil', 'eraser', 'fill', 'gradient', 'picker'], ['clone', 'heal', 'retouch'], ['text', 'pen', 'shape', 'bubble', 'panel'], ['hand', 'zoom']];
function buildToolbar() {
  $('#tools').innerHTML = TOOL_GROUPS.map(g => g.map(t => `<button class="tool" data-tool="${t}" data-tip="${TOOLS[t].n}  ·  ${TOOLS[t].k}" aria-label="${TOOLS[t].n}">${ic(TOOLS[t].i)}</button>`).join('')).join('<hr>');
  icons();
}
UI.toolChanged = () => {
  $$('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === S.tool));
  $('#hint').textContent = TOOLS[S.tool].h; UI.toolOpts();
};
UI.colors = () => {
  $('#fgSw').style.background = S.fg; $('#bgSw').style.background = S.bg;
  const fx = $('#fgHex'); if (fx) fx.textContent = S.fg.toUpperCase();
};
UI.addRecent = c => { S.recent = [c, ...S.recent.filter(x => x !== c)].slice(0, 8); try { localStorage.setItem('fc_recent', JSON.stringify(S.recent)); } catch (e) {} renderStatus(); };
function setColor(which, c) { S[which] = c; UI.colors(); UI.addRecent(c); if (UI.onHome()) return; if (S.ptab === 'assets') renderSide(); }

/* ---------- option bar ---------- */
function o_rng(l, k, min, max, step = 1, f = '') { return `<label class="o"><span>${l}</span><input type="range" data-o="${k}" min="${min}" max="${max}" step="${step}" ${f ? `data-f="${f}"` : ''}><output></output></label>`; }
function o_sel(l, k, opts) { return `<label class="o"><span>${l}</span><select data-o="${k}">${opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select></label>`; }
function o_chk(l, k) { return `<label class="o chk"><input type="checkbox" data-o="${k}"><span>${l}</span></label>`; }
const o_btn = (l, a, icn, cls = '') => `<button class="obtn ${cls}" data-act="${a}">${icn ? ic(icn) : ''}<span>${l}</span></button>`;
UI.toolOpts = () => {
  const t = S.tool, px = S.doc && S.doc.pixel; let h = `<b class="otitle">${TOOLS[t].n}</b>`;
  const selBtns = S.sel ? o_btn('Lift to layer', 'lift', 'square-arrow-out-up-right') + o_btn('Delete pixels', 'clearSel', 'trash-2') + o_btn('Fill', 'fillSel', 'paint-bucket') + o_btn('Crop to it', 'cropSel', 'crop') + o_btn('Invert', 'invertSel', 'flip-vertical') + o_btn('Deselect', 'deselect', 'x') : '';
  const sz = px ? o_rng('Size', 'size', 1, 16, 1) : o_rng('Size', 'size', 1, 400, 1);
  const mirror = o_chk('Mirror ↔', 'mirrorX') + o_chk('Mirror ↕', 'mirrorY');
  const mt = maskTarget && maskTarget(); if (mt && ['brush', 'pencil', 'eraser', 'gradient'].includes(t)) h += `<span class="mtag">${ic('venetian-mask')}Editing the mask of “${esc(mt.name)}” · Brush hides · Eraser reveals · Gradient fades<button data-act="maskOff">Done</button></span>`;
  const multiBtns = S.multi && S.multi.size ? '<i class="osep"></i>' + [['l', 'align-start-vertical'], ['cx', 'align-center-vertical'], ['r', 'align-end-vertical'], ['t', 'align-start-horizontal'], ['cy', 'align-center-horizontal'], ['b', 'align-end-horizontal'], ['dh', 'align-horizontal-distribute-center'], ['dv', 'align-vertical-distribute-center']].map(([k, i]) => o_btn('', 'am:' + k, i)).join('') + o_btn('Group', 'group', 'group') : '';
  switch (t) {
    case 'move': h += o_chk('Click to pick layer', 'autoSel') + o_chk('Snap', 'snap') + '<i class="osep"></i>' + o_btn('', 'alignCx', 'align-center-horizontal') + o_btn('', 'alignCy', 'align-center-vertical') + o_btn('Flip', 'flipX', 'flip-horizontal') + o_btn('Rotate 90°', 'rot90', 'rotate-cw') + (AL() && AL().type === 'raster' ? o_btn('Transform paint', 'toPic', 'scaling') : '') + multiBtns + selBtns + '<span class="ohint">Shift + click to pick several</span>'; break;
    case 'brush': h += o_sel('Brush', 'brush', [['round', 'Round'], ['soft', 'Soft airbrush'], ['marker', 'Marker'], ['spray', 'Spray'], ['chalk', 'Chalk'], ['glow', 'Glow'], ['neon', 'Neon light'], ['sparkle', 'Sparkles'], ['scatter', 'Particles'], ['pixel', 'Pixel']]) + sz + o_rng('Opacity', 'opacity', 1, 100, 1, 'pct') + o_rng('Hardness', 'hard', 0, 100, 1, 'pct') + o_chk('Pen pressure', 'pressure') + mirror + selBtns; break;
    case 'pencil': h += o_rng('Size', 'size', 1, 16, 1) + o_rng('Opacity', 'opacity', 1, 100, 1, 'pct') + mirror + selBtns; break;
    case 'eraser': h += sz + o_rng('Opacity', 'opacity', 1, 100, 1, 'pct') + (px ? '' : o_rng('Hardness', 'hard', 0, 100, 1, 'pct')) + mirror + selBtns; break;
    case 'fill': h += o_rng('Tolerance', 'tol', 0, 255, 1) + o_chk('Only touching area', 'contig') + o_sel('Look at', 'sample', [['layer', 'This layer'], ['all', 'All layers']]) + o_rng('Opacity', 'opacity', 1, 100, 1, 'pct') + selBtns; break;
    case 'gradient': h += o_sel('Type', 'grad', [['linear', 'Straight'], ['radial', 'Circle'], ['conic', 'Sweep'], ['reflect', 'Mirrored']]) + o_sel('Colors', 'gpre', Object.keys(GRAD_PRESETS).map(k => [k, k])) + o_rng('Opacity', 'opacity', 1, 100, 1, 'pct') + selBtns; break;
    case 'select': h += o_sel('Shape', 'selShape', [['rect', 'Rectangle'], ['ellipse', 'Ellipse']]) + o_sel('Mode', 'selMode', [['new', 'New'], ['add', 'Add'], ['sub', 'Subtract']]) + o_btn('All', 'selAll', 'maximize') + selBtns; break;
    case 'lasso': h += o_sel('Mode', 'selMode', [['new', 'New'], ['add', 'Add'], ['sub', 'Subtract']]) + selBtns; break;
    case 'wand': h += o_rng('Tolerance', 'tol', 0, 255, 1) + o_chk('Only touching area', 'contig') + o_sel('Look at', 'sample', [['layer', 'This layer'], ['all', 'All layers']]) + o_sel('Mode', 'selMode', [['new', 'New'], ['add', 'Add'], ['sub', 'Subtract']]) + selBtns; break;
    case 'crop': h += S.cropRect ? o_btn('Apply crop', 'applyCrop', 'check', 'pri') + o_btn('Cancel', 'cancelCrop', 'x') : '<span class="ohint">Drag over the area you want to keep</span>' + o_btn('Trim empty edges', 'trim', 'scissors'); break;
    case 'picker': h += `<span class="ohint">Main color <b id="fgHex">${S.fg.toUpperCase()}</b> · Alt + click for second color</span>`; break;
    case 'heal': h += sz + '<span class="ohint">Paint over what you want gone — it blends in when you let go</span>' + selBtns; break;
    case 'qsel': h += sz + o_sel('Mode', 'selMode', [['new', 'New'], ['add', 'Add'], ['sub', 'Subtract']]) + o_btn('Select subject (AI)', 'selSubject', 'scan-face') + selBtns; break;
    case 'pen': h += (S.penL ? o_btn('Finish path', 'finishPen', 'check', 'pri') : '<span class="ohint">Click to place points · drag to curve · click the first point to close</span>') + (AL() && AL().type === 'path' ? o_btn('Path to selection', 'pathSel', 'square-dashed') : ''); break;
    case 'clone': h += sz + o_rng('Opacity', 'opacity', 1, 100, 1, 'pct') + `<span class="ohint">${S.cloneSrc ? 'Source set' : 'Alt + click to set source'}</span>`; break;
    case 'retouch': h += o_sel('Effect', 'retouch', [['smudge', 'Smudge'], ['blur', 'Blur'], ['sharpen', 'Sharpen'], ['dodge', 'Lighten'], ['burn', 'Darken'], ['sat', 'More color'], ['desat', 'Less color']]) + sz + o_rng('Strength', 'strength', 5, 100, 1, 'pct'); break;
    case 'text': h += '<span class="ohint">Click the canvas to add text · Ready-made looks are in Assets</span>' + o_btn('Text styles', 'tabAssets', 'sparkles'); break;
    case 'shape': h += o_sel('Shape', 'shape', SHAPES) + '<span class="ohint">Uses your main color</span>'; break;
    case 'bubble': h += o_sel('Bubble', 'bubble', BUBBLES); break;
    case 'panel': h += o_btn('Ready layouts', 'tabComic', 'layout-grid'); break;
    case 'hand': case 'zoom': h += o_btn('Fit', 'fit', 'scan') + o_btn('100%', 'z100', 'square'); break;
  }
  $('#optbar').innerHTML = h; fill($('#optbar'), S.o, 'o'); icons();
};
UI.selChanged = () => UI.toolOpts();

/* ---------- side panel ---------- */
const PTABS = [['props', 'Properties', 'sliders-horizontal'], ['fx', 'Effects', 'wand-sparkles'], ['assets', 'Assets', 'sticker'], ['comic', 'Comic', 'message-square'], ['game', 'Game', 'gamepad-2']];
function renderSide() {
  $('#ptabs').innerHTML = PTABS.map(([k, n, i]) => `<button data-pt="${k}" class="${S.ptab === k ? 'on' : ''}" title="${n}">${ic(i)}<span>${n}</span></button>`).join('');
  const b = $('#pbody'); b.scrollTop = 0;
  b.innerHTML = ({ props: propsHTML, fx: fxHTML, assets: assetsHTML, comic: comicHTML, game: gameHTML })[S.ptab]();
  const L = AL(); if (S.ptab === 'props' || S.ptab === 'fx') { if (L) { ensureFx(L); fill(b, L); } }
  if (S.ptab === 'assets') renderIcons(); if (S.ptab === 'game' || S.ptab === 'comic') { fill(b, S.doc, 'd'); fill(b, S.o, 'o'); }
  S._propsFor = L ? L.id + L.type : ''; icons();
  if (S.ptab === 'assets') paintAssetPreviews();
}
function syncSide() { const L = AL(); if (!L || S._propsFor !== L.id + L.type) return renderSide(); if (S.ptab === 'props' || S.ptab === 'fx') fill($('#pbody'), L); }
const typeName = { raster: 'Paint layer', image: 'Picture', text: 'Text', shape: 'Shape', bubble: 'Speech bubble', panel: 'Comic panel', adjust: 'Adjustment', group: 'Group', icon: 'Icon', path: 'Pen path' };
const gradUI = L => `<label class="chk"><input type="checkbox" data-gradtoggle ${L.grad ? 'checked' : ''}><span>Gradient fill</span></label>` + (L.grad ? `<div class="row3">${L.grad.map((c, i) => F.col(i ? (i === L.grad.length - 1 ? 'End' : 'Middle') : 'Start', 'grad.' + i)).join('')}</div>${F.rng('Gradient angle', 'gangle', 0, 360)}<label class="f"><span>Preset</span><select data-gpre><option value="">Choose…</option>${Object.keys(GRAD_PRESETS).filter(k => GRAD_PRESETS[k]).map(k => `<option>${k}</option>`).join('')}</select></label>` : '');
function maskHTML(L) {
  if (L.mask) return `<div class="sec"><div class="secH"><b>Mask</b><span class="chip">${L.mask.on ? 'on' : 'off'}</span></div><p class="tip">Brush hides, Eraser brings back, Gradient fades. Nothing is deleted.</p><div class="btns">${o_btn(S.maskEdit ? 'Stop editing mask' : 'Edit mask', 'maskEdit', 'venetian-mask', S.maskEdit ? 'pri' : '')}${o_btn(L.mask.on ? 'Turn off' : 'Turn on', 'mask:toggle', 'eye')}${o_btn('Invert', 'mask:invert', 'contrast')}${o_btn('Apply', 'mask:apply', 'check')}${o_btn('Delete', 'mask:del', 'trash-2')}</div></div>`;
  return `<div class="sec"><div class="secH"><b>Mask</b></div><p class="tip">Hide parts of this layer without erasing them.</p><div class="btns">${o_btn('Add mask', 'addMask', 'venetian-mask')}${S.sel ? o_btn('From selection', 'maskSel', 'square-dashed') : ''}${['image', 'raster'].includes(L.type) ? o_btn('Cut out person (AI)', 'aiCut', 'scan-face') : ''}</div></div>`;
}
function propsHTML() {
  const L = AL(), d = S.doc; if (!L) return '<p class="empty">No layer selected.</p>';
  const panels = Ls().filter(l => l.type === 'panel' && l !== L);
  let h = `<div class="sec"><div class="secH"><b>${typeName[L.type]}</b><span class="chip">${esc(L.name)}</span></div>`;
  if (L.type === 'adjust') { const A = ADJ[L.kind]; h += `<p class="tip">Changes everything below this layer. Add a mask to limit where.</p>` + (A.p.length ? A.p.map(q => q[2] === 'color' ? F.col(q[1], 'p.' + q[0]) : F.rng(q[1], 'p.' + q[0], q[2], q[3], q[5] || 1)).join('') : '<p class="tip">No settings — it just works.</p>'); }
  if (L.type === 'group') h += `<p class="tip">${L.children.length} layers grouped. Move, resize, rotate and add effects to all of them at once.</p><div class="btns">${o_btn('Ungroup to edit', 'ungroup', 'ungroup')}</div>`;
  if (L.type === 'icon') h += `<div class="row2">${F.col('Color', 'color')}${F.chk('Solid fill', 'solid')}</div>` + F.rng('Line weight', 'iw', 0.5, 4, 0.1) + gradUI(L) + `<div class="btns">${o_btn('Change icon', 'tabAssets', 'shapes')}</div>`;
  if (L.type === 'path') h += `<div class="row2">${F.col('Stroke', 'stroke')}${F.num('Stroke width', 'sw')}</div><div class="row2">${F.col('Fill', 'fill')}${F.chk('No fill', 'noFill')}</div>${F.chk('Closed shape', 'closed')}${F.sel('Line ends', 'cap', [['round', 'Round'], ['butt', 'Flat'], ['square', 'Square']])}` + gradUI(L) + `<div class="btns">${o_btn('Edit points', 'tool:pen', 'pen-tool')}${o_btn('Make selection', 'pathSel', 'square-dashed')}</div>`;
  if (L.type === 'text') {
    h += `<textarea data-k="text" rows="3" placeholder="Type your text"></textarea>` + F.sel('Font', 'font', FONTS) +
      `<div class="row2">${F.num('Size', 'size')}${F.col('Color', 'color')}</div>` +
      `<div class="segs" data-seg="align">${['left', 'center', 'right'].map(a => `<button data-v="${a}" class="${L.align === a ? 'on' : ''}">${ic('align-' + a)}</button>`).join('')}<button data-tg="bold" class="${L.bold ? 'on' : ''}">${ic('bold')}</button><button data-tg="italic" class="${L.italic ? 'on' : ''}">${ic('italic')}</button><button data-tg="caps" class="${L.caps ? 'on' : ''}" title="ALL CAPS">${ic('case-upper')}</button><button data-tg="under" class="${L.under ? 'on' : ''}" title="Underline">${ic('underline')}</button><button data-tg="strike" class="${L.strike ? 'on' : ''}" title="Strikethrough">${ic('strikethrough')}</button></div>` + F.rng('Arc / curve', 'arc', -100, 100) +
      `<div class="row2">${F.col('Outline', 'stroke')}${F.num('Outline width', 'sw')}</div>` + F.rng('Letter spacing', 'ls', -20, 80) + F.rng('Line height', 'lh', 0.6, 2, 0.05) +
      `<div class="row2">${F.num('3D depth', 'extrude')}${F.col('3D color', 'exColor')}</div>` + gradUI(L);
  }
  if (L.type === 'shape') {
    h += F.sel('Shape', 'shape', SHAPES) + `<div class="row2">${F.col('Fill', 'fill')}${F.chk('No fill', 'noFill')}</div>` + `<div class="row2">${F.col('Outline', 'stroke')}${F.num('Outline width', 'sw')}</div>` +
      (['round', 'ring'].includes(L.shape) ? F.rng(L.shape === 'ring' ? 'Ring thickness' : 'Corner radius', 'r', 0, 300) : '') + (['star', 'poly', 'burst'].includes(L.shape) ? F.rng('Points', 'n', 3, 16) : '') + (L.shape === 'star' ? F.rng('Star depth', 'inner', 0.1, 0.95, 0.01) : '') + gradUI(L);
  }
  if (L.type === 'bubble') h += `<textarea data-k="text" rows="3" placeholder="What do they say?"></textarea>` + F.sel('Bubble', 'kind', BUBBLES) + F.sel('Font', 'font', FONTS) + `<div class="row2">${F.num('Text size', 'size')}${F.col('Text color', 'color')}</div><div class="row2">${F.col('Fill', 'fill')}${F.col('Outline', 'stroke')}</div>` + F.rng('Outline width', 'sw', 0, 20) + F.chk('Bold text', 'bold') + '<p class="tip">Drag the yellow dot on the canvas to point the tail.</p>';
  if (L.type === 'panel') h += `<div class="row2">${F.col('Fill', 'fill')}${F.chk('No fill', 'noFill')}</div><div class="row2">${F.col('Border', 'stroke')}${F.num('Border width', 'sw')}</div>` + F.rng('Round corners', 'r', 0, 120) + `<p class="tip">With this panel selected, drop a photo, paste, or click art in Assets › My art — it fits inside and gets trimmed to the panel.</p>`;
  if (L.type === 'image') h += F.chk('Crisp pixels (for pixel art)', 'pixel') + `<div class="btns">${o_btn('Cut out person (AI)', 'aiCut', 'scan-face')}${o_btn('Remove plain background', 'f:removebg', 'eraser')}${o_btn('Real size', 'realSize', 'maximize-2')}</div>`;
  if (L.type === 'raster') h += `<p class="tip">Paint with the brush, pencil, fill and gradient tools. ${L.locked ? 'This layer is locked in place.' : ''}</p><div class="btns">${o_btn('Cut out person (AI)', 'aiCut', 'scan-face')}${o_btn('Remove plain background', 'f:removebg', 'eraser')}${o_btn('Auto enhance', 'f:auto', 'sparkles')}${L.locked ? '' : o_btn('Transform', 'toPic', 'scaling')}</div>`;
  h += '</div><div class="sec"><div class="secH"><b>Layer</b></div>' + `<label class="f"><span>Name</span><input data-k="name" type="text"></label>` + F.rng('Opacity', 'opacity', 0, 100, 1, 'pct') + F.sel('Blend', 'blend', BLENDS);
  if (isObj(L)) h += `<div class="row2">${F.num('X', 'x')}${F.num('Y', 'y')}</div><div class="row2">${F.num('Width', 'w')}${F.num('Height', 'h')}</div>` + F.rng('Rotate', 'rot', -180, 180);
  if (L.type !== 'panel' && panels.length) h += `<label class="f"><span>Inside panel</span><select data-clip><option value="">Not in a panel</option>${panels.map(p => `<option value="${p.id}" ${L.clipTo === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`;
  h += `<div class="btns">${o_btn('Duplicate', 'dup', 'copy')}${o_btn('Delete', 'delLayer', 'trash-2')}${isObj(L) ? o_btn('To paint layer', 'rasterize', 'brush') : ''}</div></div>`;
  return h + maskHTML(L);
}
function fxHTML() {
  const L = AL(); if (!L) return '<p class="empty">Select a layer to add effects.</p>'; ensureFx(L);
  if (L.type === 'adjust') return '<p class="empty">Adjustment layers change the layers below them. Pick a normal layer to add effects.</p>';
  const groups = {}; FILTERS.forEach(f => (groups[f.g] = groups[f.g] || []).push(f));
  return `<div class="sec"><div class="secH"><b>Layer effects</b><span class="chip">live</span></div>
    <div class="fxb">${F.chk('Drop shadow', 'fx.shadow.on')}<div class="fxin"><div class="row2">${F.num('X', 'fx.shadow.x')}${F.num('Y', 'fx.shadow.y')}</div>${F.rng('Blur', 'fx.shadow.blur', 0, 120)}<div class="row2">${F.col('Color', 'fx.shadow.color')}${F.rng('Strength', 'fx.shadow.a', 0, 100, 1, 'pct')}</div></div></div>
    <div class="fxb">${F.chk('Sticker outline', 'fx.stroke.on')}<div class="fxin">${F.rng('Width', 'fx.stroke.w', 1, 60)}${F.col('Color', 'fx.stroke.color')}</div></div>
    <div class="fxb">${F.chk('Outer glow', 'fx.glow.on')}<div class="fxin">${F.rng('Size', 'fx.glow.blur', 2, 150)}${F.col('Color', 'fx.glow.color')}</div></div>
    <div class="fxb">${F.chk('Inner shadow', 'fx.inner.on')}<div class="fxin"><div class="row2">${F.num('X', 'fx.inner.x')}${F.num('Y', 'fx.inner.y')}</div>${F.rng('Blur', 'fx.inner.blur', 0, 80)}<div class="row2">${F.col('Color', 'fx.inner.color')}${F.rng('Strength', 'fx.inner.a', 0, 100, 1, 'pct')}</div></div></div>
    <div class="fxb">${F.chk('Inner glow', 'fx.iglow.on')}<div class="fxin">${F.rng('Size', 'fx.iglow.blur', 1, 100)}<div class="row2">${F.col('Color', 'fx.iglow.color')}${F.rng('Strength', 'fx.iglow.a', 0, 100, 1, 'pct')}</div></div></div>
    <div class="fxb">${F.chk('Bevel (3D edge)', 'fx.bevel.on')}<div class="fxin">${F.rng('Size', 'fx.bevel.size', 1, 60)}${F.rng('Strength', 'fx.bevel.a', 0, 100, 1, 'pct')}</div></div>
    <div class="fxb">${F.chk('Color overlay', 'fx.overlay.on')}<div class="fxin"><div class="row2">${F.col('Color', 'fx.overlay.color')}${F.rng('Strength', 'fx.overlay.a', 0, 100, 1, 'pct')}</div></div></div>
    <div class="fxb">${F.chk('Gradient overlay', 'fx.goverlay.on')}<div class="fxin"><div class="row2">${F.col('Start', 'fx.goverlay.c1')}${F.col('End', 'fx.goverlay.c2')}</div>${F.rng('Angle', 'fx.goverlay.angle', 0, 360)}${F.rng('Strength', 'fx.goverlay.a', 0, 100, 1, 'pct')}</div></div></div>
    <div class="sec"><div class="secH"><b>Adjust</b><button class="lnk" data-act="resetAdj">Reset</button></div>
    ${F.rng('Brightness', 'adj.b', 0, 200)}${F.rng('Contrast', 'adj.c', 0, 200)}${F.rng('Saturation', 'adj.s', 0, 300)}${F.rng('Hue', 'adj.h', -180, 180)}${F.rng('Blur', 'adj.blur', 0, 40)}${F.rng('Black & white', 'adj.gray', 0, 100)}${F.rng('Vintage', 'adj.sepia', 0, 100)}${F.rng('Invert', 'adj.inv', 0, 100)}
    <p class="tip">Adjustments never damage the layer — reset any time.</p></div>
    <div class="sec"><div class="secH"><b>Adjustment layers</b><span class="chip">non-destructive</span></div><div class="flist">${Object.entries(ADJ).map(([k, A]) => `<button class="fbtn" data-adj="${k}">${A.n}</button>`).join('')}</div></div>
    ${Object.entries(groups).map(([g, fs]) => `<div class="sec"><div class="secH"><b>${g === 'Fix' ? 'Photo fixes' : g === 'Game' ? 'Game art filters' : g === 'Comic' ? 'Comic filters' : g === 'Adjust' ? 'Adjustments (applied directly)' : g}</b></div><div class="flist">${fs.map(f => `<button class="fbtn" data-act="f:${f.id}" title="${esc(f.d || '')}">${esc(f.n)}</button>`).join('')}</div></div>`).join('')}`;
}
function assetsHTML() {
  return `<div class="sec"><div class="secH"><b>Icons</b><span class="chip">${allIcons().length || 'offline'} icons</span></div><input type="text" id="iconQ" placeholder="Search icons — cursor, hand, crop, star…" value="${esc(S.iconQ || '')}"><div id="icGrid" class="icgrid"></div></div>
  <div class="sec"><div class="secH"><b>Light effects</b><span class="chip">uses main color</span></div><div class="flist">${LFX.map(l => `<button class="fbtn" data-lfx="${l.id}">${l.n}</button>`).join('')}</div></div>
  <div class="sec"><div class="secH"><b>Text styles</b><span class="chip">click to apply</span></div><div class="tgrid">${TSTYLES.map((t, i) => `<button class="tsty" data-ts="${i}"><canvas width="240" height="90"></canvas><span>${t.n}</span></button>`).join('')}</div></div>
  <div class="sec"><div class="secH"><b>Stickers</b></div><div class="sgrid">${STICKERS.map((t, i) => `<button class="stk" data-st="${i}" title="${t.n}"><canvas width="120" height="90"></canvas><span>${t.n}</span></button>`).join('')}</div></div>
  <div class="sec"><div class="secH"><b>Shapes</b></div><div class="shgrid">${SHAPES.map(([k, n]) => `<button class="shp" data-sh="${k}" title="${n}"><canvas width="60" height="60"></canvas></button>`).join('')}</div></div>
  <div class="sec"><div class="secH"><b>Backgrounds</b><span class="chip">uses your 2 colors</span></div><div class="bgrid">${BGS.map(b => `<button class="bgb" data-bg="${b.id}"><canvas width="160" height="90"></canvas><span>${b.n}</span></button>`).join('')}</div></div>
  <div class="sec"><div class="secH"><b>My art</b><span class="chip">shared by all projects</span></div><div class="btns">${o_btn('Save whole artwork', 'libAll', 'image-plus')}${o_btn('Save this layer', 'libLayer', 'layers')}</div><div id="libGrid" class="lgrid">${libHTML()}</div></div>`;
}
function libHTML() { return S.lib.length ? S.lib.map(it => `<div class="lib" data-lib="${it.id}" title="Click to add “${esc(it.name)}”"><img alt="" src="${it.url}" class="${it.pixel ? 'px' : ''}"><span>${esc(it.name)}</span><button class="ib sm" data-libdel="${it.id}" aria-label="Remove">${ic('x')}</button></div>`).join('') : '<p class="empty">Nothing saved yet. Save art here, then drop it into any project — thumbnails, comics or sprites.</p>'; }
UI.lib = () => { const g = $('#libGrid'); if (g) { g.innerHTML = libHTML(); icons(); } };
function renderIcons() {
  const g = $('#icGrid'); if (!g) return; const q = (S.iconQ || '').trim().toLowerCase();
  const names = q ? allIcons().filter(n => n.includes(q.replace(/\s+/g, '-'))).slice(0, 84) : ICON_PICKS.filter(n => iconNode(n));
  if (!names.length) { g.innerHTML = `<p class="empty">${allIcons().length ? 'No icons match that word.' : 'Icons need an internet connection the first time.'}</p>`; return; }
  g.innerHTML = names.map(n => `<button class="icb" data-icon="${n}" title="${n}"><canvas width="36" height="36"></canvas></button>`).join('');
  $$('canvas', g).forEach(cv => { const L = iconL(cv.parentElement.dataset.icon, 0, 0, 26, 26, { color: '#e8e8f2', iw: 2 }), c = g2(cv); c.translate(5, 5); paintIcon(c, L); });
}
function paintAssetPreviews() {
  $$('.tsty canvas').forEach((cv, i) => { const st = TSTYLES[i], c = g2(cv); c.clearRect(0, 0, 240, 90); const L = textL('Wow!', 0, 0, { size: 56 }); const fake = { doc: S.doc }; const o = st.o, s = 56;
    Object.assign(L, { font: o.font, color: o.color, grad: o.grad, stroke: o.stroke, sw: Math.round(s * o.sw), extrude: Math.round(s * (o.extrude || 0)), exColor: o.exColor || '#000', bold: !!o.bold, caps: !!o.caps });
    if (st.fx && st.fx.glow) Object.assign(L.fx.glow, { on: true, blur: s * st.fx.glow.blur, color: st.fx.glow.color }); if (st.fx && st.fx.shadow) Object.assign(L.fx.shadow, { on: true, x: s * st.fx.shadow.x, y: s * st.fx.shadow.y, blur: s * st.fx.shadow.blur, a: st.fx.shadow.a });
    measureText(L); L.x = (240 - L.w) / 2; L.y = (90 - L.h) / 2; drawLayer(c, L, 1, [L]); void fake; });
  $$('.stk canvas').forEach((cv, i) => { const c = g2(cv), list = STICKERS[i].make(S.doc, 60); c.clearRect(0, 0, 120, 90);
    const bx = Math.min(...list.map(l => l.x)), by = Math.min(...list.map(l => l.y)), bw = Math.max(...list.map(l => l.x + l.w)) - bx, bh = Math.max(...list.map(l => l.y + l.h)) - by, k = Math.min(100 / bw, 74 / bh, 1.4);
    c.save(); c.translate((120 - bw * k) / 2 - bx * k, (90 - bh * k) / 2 - by * k); c.scale(k, k); list.forEach((l, j) => { if (j > 0 && l.type === 'text' && list[0].type === 'shape') { l.x = list[0].x + (list[0].w - l.w) / 2; l.y = list[0].y + (list[0].h - l.h) / 2; } drawLayer(c, l, 1, list); }); c.restore(); });
  $$('.shp canvas').forEach(cv => { const L = shapeL(cv.parentElement.dataset.sh, 10, 10, 40, cv.parentElement.dataset.sh === 'line' ? 6 : 40, { fill: S.fg === '#ffffff' ? '#e8e8f0' : S.fg, r: 8 }); if (L.shape === 'line') L.y = 27; if (L.shape === 'arrow') { L.h = 26; L.y = 17; } drawLayer(g2(cv), L, 1, [L]); });
  $$('.bgb canvas').forEach(cv => { const b = BGS.find(x => x.id === cv.parentElement.dataset.bg); b.f(g2(cv), 160, 90, S.fg, S.bg); });
}
function comicHTML() {
  return `<div class="sec"><div class="secH"><b>Panel layouts</b></div><div class="lygrid">${LAYOUTS.map(l => `<button class="ly" data-ly="${l.id}" title="${l.n}"><div class="lyp ${l.cols ? 'cols' : ''}">${l.rows.map((r, ri) => `<div style="flex:${l.hs[ri]}">${r.map(v => `<i style="flex:${v}"></i>`).join('')}</div>`).join('')}</div><span>${l.n}</span></button>`).join('')}</div>
    <div class="row2"><label class="f"><span>Gap</span><input type="range" id="lyGut" min="0" max="6" step="0.5" value="2"></label><label class="f"><span>Margin</span><input type="range" id="lyMar" min="0" max="10" step="0.5" value="3"></label></div><p class="tip">Applying a layout again keeps art that's inside panels.</p></div>
    <div class="sec"><div class="secH"><b>Speech bubbles</b></div><div class="flist">${BUBBLES.map(([k, n]) => `<button class="fbtn" data-bub="${k}">${n}</button>`).join('')}</div></div>
    <div class="sec"><div class="secH"><b>Sound effects</b></div><div class="flist">${['POW!', 'BOOM!', 'ZAP!', 'WHOOSH', 'CRASH!', 'BAM!', 'SPLAT!', 'ZZZ…'].map(w => `<button class="fbtn sfx" data-sfx="${w}">${w}</button>`).join('')}</div></div>
    <div class="sec"><div class="secH"><b>Comic looks</b></div><div class="flist"><button class="fbtn" data-act="f:comicify">Photo → comic art</button><button class="fbtn" data-act="f:halftone">Halftone dots</button><button class="fbtn" data-act="f:sketch">Pencil sketch</button><button class="fbtn" data-act="bg:speed">Speed lines page</button><button class="fbtn" data-act="bg:paper">Paper texture</button><button class="fbtn" data-act="bg:halftone">Dotted background</button></div></div>`;
}
function gameHTML() {
  const d = S.doc;
  return `<div class="sec"><div class="secH"><b>Palette</b></div>${o_sel('', 'palette', Object.keys(PALETTES).map(k => [k, k]))}<div class="pal">${(PALETTES[S.o.palette] || []).map(c => `<button class="sw" data-sw="${c}" style="background:${c}" title="${c} · right-click for second color"></button>`).join('')}</div>
    <p class="tip">Click a color to paint with it. Right-click for the second color.</p></div>
    <div class="sec"><div class="secH"><b>Pixel helpers</b></div>${F.chk('Pixel grid', 'grid').replace('data-k', 'data-d')}${F.chk('Seamless tile preview', 'tile').replace('data-k', 'data-d')}
    <label class="f"><span>Guide every</span><select data-d="gridSize"><option value="0">Off</option><option value="4">4 px</option><option value="8">8 px</option><option value="16">16 px</option><option value="32">32 px</option></select></label>
    ${o_chk('Mirror ↔ (symmetry)', 'mirrorX')}${o_chk('Mirror ↕', 'mirrorY')}
    <div class="btns">${o_btn('Pixel pencil', 'tool:pencil', 'pencil')}${o_btn('Eraser', 'tool:eraser', 'eraser')}${o_btn('Fill', 'tool:fill', 'paint-bucket')}</div></div>
    <div class="sec"><div class="secH"><b>Animation</b><span class="chip">${d.frames.length} frame${d.frames.length > 1 ? 's' : ''}</span></div>${F.chk('Onion skin', 'onion').replace('data-k', 'data-d')}
    <label class="f"><span>Speed (frames per second)</span><input type="range" data-d="fps" min="1" max="30"><output></output></label>
    <div class="btns">${o_btn('Add frame', 'addFrame', 'copy-plus')}${o_btn('Blank frame', 'blankFrame', 'square-plus')}${o_btn(d.showTL || d.frames.length > 1 ? 'Hide timeline' : 'Show timeline', 'toggleTL', 'film')}</div></div>
    <div class="sec"><div class="secH"><b>Game art filters</b></div><div class="flist">${FILTERS.filter(f => f.g === 'Game').map(f => `<button class="fbtn" data-act="f:${f.id}" title="${esc(f.d || '')}">${f.n}</button>`).join('')}<button class="fbtn" data-act="f:removebg">Remove background</button></div></div>
    <div class="sec"><div class="secH"><b>Use it in your game</b></div><p class="tip">Export a sprite sheet (all frames side by side) from Export, or send this sprite into a comic or thumbnail with Send to.</p><div class="btns">${o_btn('Export', 'export', 'download')}${o_btn('Send to', 'send', 'combine')}</div></div>`;
}

/* ---------- layers panel ---------- */
let _thumbT = 0;
function renderLayers() {
  const d = S.doc; if (!d) return; const list = Ls(), act = AL();
  $('#layers').innerHTML = list.slice().reverse().map(L => {
    const clip = L.clipTo && findIn(list, L.clipTo);
    const fxOn = L.fx && ['shadow', 'stroke', 'glow', ...STYLE_KEYS].some(k => L.fx[k] && L.fx[k].on);
    return `<div class="lrow ${act === L ? 'on' : ''} ${S.multi.has(L.id) ? 'multi' : ''} ${clip ? 'clip' : ''}" data-id="${L.id}" draggable="true">
      <button class="ib sm" data-la="vis" aria-label="Show or hide">${ic(L.visible ? 'eye' : 'eye-off')}</button>
      <canvas class="lth ${L.type === 'adjust' ? 'adj' : ''}" width="52" height="38"></canvas>${L.mask ? `<canvas class="mth ${act === L && S.maskEdit ? 'on' : ''} ${L.mask.on ? '' : 'off'}" data-mk="1" width="38" height="38" title="Mask — click to edit it"></canvas>` : ''}
      <div class="lname"><span>${esc(L.name)}</span><small>${L.type === 'group' ? L.children.length + ' layers' : typeName[L.type]}${clip ? ' · in ' + esc(clip.name) : ''}${L.opacity < 1 ? ' · ' + Math.round(L.opacity * 100) + '%' : ''}${fxOn ? ' · fx' : ''}</small></div>
      <button class="ib sm ${L.locked ? 'lk' : 'ul'}" data-la="lock" aria-label="Lock">${ic(L.locked ? 'lock' : 'lock-open')}</button></div>`;
  }).join('');
  icons(); drawThumbs();
  $('#undoBtn').disabled = !d.undo.length; $('#redoBtn').disabled = !d.redo.length;
}
function drawThumbs() {
  const d = S.doc, list = Ls();
  $$('#layers .lrow').forEach(r => { const L = findIn(list, r.dataset.id); if (!L) return;
    const mk = r.querySelector('.mth'); if (mk && L.mask) { const mc = g2(mk), m = L.mask.cv, s2 = Math.min(38 / m.width, 38 / m.height); mc.fillStyle = '#000'; mc.fillRect(0, 0, 38, 38); mc.drawImage(m, (38 - m.width * s2) / 2, (38 - m.height * s2) / 2, m.width * s2, m.height * s2); }
    if (L.type === 'adjust') { const c = g2(r.querySelector('canvas')); c.clearRect(0, 0, 52, 38); c.fillStyle = '#2a2a37'; c.fillRect(0, 0, 52, 38); c.beginPath(); c.arc(26, 19, 12, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(26, 19, 12, -Math.PI / 2, Math.PI / 2); c.fillStyle = '#111'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(26, 19, 12, 0, 7); c.stroke(); return; }
    const cv = r.querySelector('canvas'), c = g2(cv), s = Math.min(cv.width / d.w, cv.height / d.h); c.clearRect(0, 0, cv.width, cv.height); c.save(); c.translate((cv.width - d.w * s) / 2, (cv.height - d.h * s) / 2); c.scale(s, s); c.imageSmoothingEnabled = !d.pixel; try { drawLayer(c, Object.assign(Object.create(L), { clipTo: null, opacity: 1, visible: true }), 1, list); } catch (e) {} c.restore(); });
}
UI.changed = full => {
  if (UI._chg) return; UI._chg = requestAnimationFrame(() => {
    UI._chg = 0; if (!S.doc) return; renderLayers(); syncSide(); renderTimeline(); renderTabs();
    if (S.ptab === 'game') { const ch = $('#pbody .chip'); if (ch) ch.textContent = S.doc.frames.length + ' frame' + (S.doc.frames.length > 1 ? 's' : ''); }
  });
};

/* ---------- timeline ---------- */
function renderTimeline() {
  const d = S.doc, tl = $('#timeline'); const show = d && (d.frames.length > 1 || d.showTL); tl.classList.toggle('hidden', !show); if (!show) return;
  tl.innerHTML = `<div class="tlc"><button class="ib" data-tl="play" aria-label="Play">${ic(S.playing ? 'pause' : 'play')}</button>
    <label class="o"><span>FPS</span><input type="number" min="1" max="30" value="${d.fps}" data-tl="fps"></label>
    <label class="o chk"><input type="checkbox" data-tl="onion" ${d.onion ? 'checked' : ''}><span>Onion skin</span></label>
    <button class="obtn" data-tl="add">${ic('copy-plus')}<span>Copy frame</span></button><button class="obtn" data-tl="blank">${ic('square-plus')}<span>Blank</span></button>
    <button class="ib" data-tl="left" aria-label="Move frame left">${ic('arrow-left')}</button><button class="ib" data-tl="right" aria-label="Move frame right">${ic('arrow-right')}</button><button class="ib" data-tl="del" aria-label="Delete frame">${ic('trash-2')}</button></div>
    <div class="tlf">${d.frames.map((f, i) => `<button class="fr ${i === d.fi ? 'on' : ''}" data-fr="${i}"><canvas width="${Math.round(64 * Math.min(1.6, d.w / d.h))}" height="64"></canvas><span>${i + 1}</span></button>`).join('')}</div>`;
  icons();
  $$('.fr canvas', tl).forEach((cv, i) => { const c = g2(cv); c.imageSmoothingEnabled = !d.pixel; c.drawImage(renderDoc(d, Math.min(cv.width / d.w, cv.height / d.h), i), 0, 0); });
}
UI.play = () => { const d = S.doc; if (d.frames.length < 2) return toast('Add a second frame to animate'); S.playing = true; S._pf = d.fi; S._pt = setInterval(() => { d.fi = (d.fi + 1) % d.frames.length; S.dirty = true; $$('.fr').forEach((b, i) => b.classList.toggle('on', i === d.fi)); }, 1000 / d.fps); renderTimeline(); };
UI.stopPlay = () => { clearInterval(S._pt); S.playing = false; if (S.doc) Ops.goFrame(S.doc.fi); renderTimeline(); };

/* ---------- status bar ---------- */
function renderStatus() {
  const pal = PALETTES[S.o.palette] || [];
  $('#swatches').innerHTML = pal.map(c => `<button class="sw" data-sw="${c}" style="background:${c}" title="${c}"></button>`).join('') + (S.recent.length ? '<i class="osep"></i>' + S.recent.map(c => `<button class="sw" data-sw="${c}" style="background:${c}" title="Recent ${c}"></button>`).join('') : '');
}

/* ---------- menus ---------- */
const MENUS = {
  File: [['New project', 'Home', showHome], ['Open image…', 'Ctrl+O', () => $('#fileIn').click()], ['Open project file…', '', () => $('#fileIn').click()], 0, ['Save project file', 'Ctrl+S', () => { saveNow(); Ops.saveProject(); }], ['Export…', 'Ctrl+Shift+E', () => openExport()], ['Send to another project…', 'Ctrl+Shift+S', () => openSend()], ['Preview as a video thumbnail', '', () => openFeed()], 0, ['Rename project', '', () => renameDoc()], ['Close project', '', () => closeDoc(S.doc)]],
  Edit: [['Undo', 'Ctrl+Z', undo], ['Redo', 'Ctrl+Shift+Z', redo], 0, ['Cut', 'Ctrl+X', () => Ops.copy(true)], ['Copy', 'Ctrl+C', () => Ops.copy(false)], ['Paste', 'Ctrl+V', () => Ops.paste()], 0, ['Fill with main color', 'Alt+Backspace', () => Ops.fillSel()], ['Outline selection', '', () => Ops.strokeSel(Math.max(2, Math.round(Math.min(S.doc.w, S.doc.h) / 200)))], ['Swap colors', 'X', swapColors], ['Reset colors', 'D', () => { S.fg = '#000000'; S.bg = '#ffffff'; UI.colors(); }], 0, ['Keyboard shortcuts', '?', () => openShortcuts()]],
  Image: [['Canvas size…', '', () => openSize('canvas')], ['Image size…', '', () => openSize('image')], ['Crop to selection', '', () => S.sel ? Ops.cropTo(S.sel.b) : toast('Select an area first')], ['Trim empty edges', '', () => Ops.trim()], 0, ['Rotate 90°', '', () => Ops.rotateCanvas()], ['Flip horizontal', '', () => Ops.flipCanvas('x')], ['Flip vertical', '', () => Ops.flipCanvas('y')]],
  Layer: [['New paint layer', 'Ctrl+Shift+N', Ops.newLayer], ['New adjustment layer…', '', () => openAdjust()], ['Duplicate', 'Ctrl+J', Ops.dup], ['Delete', 'Del', () => Ops.delMany()], 0, ['Group layers', 'Ctrl+G', Ops.group], ['Ungroup', 'Ctrl+Shift+G', Ops.ungroup], ['Free transform paint layer', 'Ctrl+T', Ops.toPicture], 0, ['Add mask', '', () => Ops.addMask()], ['Mask from selection', '', () => Ops.addMask('sel')], ['Cut out person (AI)', '', Ops.aiCutout], ['Invert mask', '', () => Ops.maskOp('invert')], ['Apply mask', '', () => Ops.maskOp('apply')], ['Delete mask', '', () => Ops.maskOp('del')], 0, ['Merge down', 'Ctrl+E', Ops.mergeDown], ['Flatten all', '', Ops.flatten], ['Convert to paint layer', '', () => Ops.rasterize()], 0, ['Put inside panel below', '', clipBelow], ['Take out of panel', '', () => { const L = AL(); if (L && L.clipTo) Ops.clipTo(L, null); }], 0, ['Bring forward', 'Ctrl+]', () => Ops.move(1)], ['Send backward', 'Ctrl+[', () => Ops.move(-1)], ['Flip layer horizontal', '', () => Ops.flipLayer('x')], ['Flip layer vertical', '', () => Ops.flipLayer('y')], ['Rotate layer 90°', '', () => Ops.rotateLayer(90)], ['Center on canvas', '', () => { Ops.align('cx'); Ops.align('cy'); }], 0, ['Save layer to My art', '', () => libSave('layer')]],
  Select: [['Select all', 'Ctrl+A', Ops.selectAll], ['Deselect', 'Ctrl+D', Ops.deselect], ['Invert', 'Ctrl+Shift+I', Ops.invertSel], ['Select subject (AI)', '', Ops.selectSubject], ['Select layer content', '', Ops.selectLayer], ['Select main color everywhere', '', Ops.selColor], ['Path to selection', '', Ops.pathToSel], 0, ['Grow', '', () => Ops.growSel(Math.max(2, Math.round(Math.min(S.doc.w, S.doc.h) / 150)))], ['Shrink', '', () => Ops.growSel(-Math.max(2, Math.round(Math.min(S.doc.w, S.doc.h) / 150)))], ['Border', '', () => Ops.borderSel(Math.max(2, Math.round(Math.min(S.doc.w, S.doc.h) / 150)))], ['Soften edge', '', () => Ops.feather(Math.max(2, Math.round(Math.min(S.doc.w, S.doc.h) / 200)))], 0, ['Lift to its own layer', 'Ctrl+T', () => Ops.floatSel(false)], ['Copy to its own layer', 'Ctrl+Shift+J', () => Ops.floatSel(true)], ['Delete selected pixels', 'Del', Ops.clearSel]],
  Filter: FILTERS.map(f => [f.n, '', () => UI.openFilter(f.id)]),
  View: [['History', 'Ctrl+H', () => openHistory()], 0, ['Zoom in', 'Ctrl+=', () => zoomAt(S.zoom * 1.25)], ['Zoom out', 'Ctrl+-', () => zoomAt(S.zoom / 1.25)], ['Fit on screen', 'Ctrl+0', fitView], ['Actual size', 'Ctrl+1', () => zoomAt(1)], 0, ['Pixel grid', '', () => togD('grid')], ['Rule of thirds', '', () => togD('thirds')], ['Video length corner', '', () => togD('safe')], ['Seamless tile preview', '', () => togD('tile')], ['Onion skin', '', () => togD('onion')], ['Timeline', '', () => togD('showTL')]],
  Help: [['Take the tour', '', startTour], ['Keyboard shortcuts', '?', () => openShortcuts()], ['About Fizz Canvas', '', () => modal(`<h3>Fizz Canvas</h3><p>A free photo editor for thumbnails, game art and comics — everything runs in your browser and your projects stay on this device.</p><p class="muted">Projects save automatically. Use File › Save project file to keep a backup or move it to another computer.</p>`)]]
};
function togD(k) { S.doc[k] = !S.doc[k]; if (k === 'grid' && S.doc[k] && !S.doc.pixel && S.zoom < 6) toast('Zoom in close to see the pixel grid'); renderTimeline(); req(); scheduleSave(); if (S.ptab === 'game') renderSide(); }
function clipBelow() { const list = Ls(), L = AL(), i = list.indexOf(L); for (let j = i - 1; j >= 0; j--) if (list[j].type === 'panel') return Ops.clipTo(L, list[j].id); toast('No panel below this layer'); }
function openMenu(name, btn) {
  const p = $('#menuPop'), r = btn.getBoundingClientRect();
  p.innerHTML = MENUS[name].map((m, i) => m === 0 ? '<hr>' : `<button data-mi="${i}"><span>${m[0]}</span><kbd>${m[1]}</kbd></button>`).join('');
  p.style.left = r.left + 'px'; p.style.top = r.bottom + 4 + 'px'; p.classList.remove('hidden'); p.dataset.menu = name; $$('#menus button').forEach(b => b.classList.toggle('on', b === btn));
}
function closeMenu() { $('#menuPop').classList.add('hidden'); $$('#menus button').forEach(b => b.classList.remove('on')); }

/* ---------- modals ---------- */
function modal(html, { wide, onClose } = {}) {
  const M = $('#modal'), C = M.querySelector('.mcard'); C.className = 'mcard' + (wide ? ' wide' : '');
  C.innerHTML = html + `<button class="ib mx" data-x="close" aria-label="Close">${ic('x')}</button>`; M.classList.remove('hidden'); icons(); UI._mclose = onClose || null;
  requestAnimationFrame(() => M.classList.add('in')); return C;
}
function closeModal(cancel = true) { const M = $('#modal'); if (M.classList.contains('hidden')) return; const f = UI._mclose; UI._mclose = null; if (cancel && f) f(); M.classList.remove('in'); setTimeout(() => { if (!M.classList.contains('in')) M.classList.add('hidden'); }, 180); }
UI.openFilter = id => {
  const Fl = FILTERS.find(f => f.id === id); let L = AL(); if (!L) return toast('Select a layer first');
  if (L.type !== 'raster' && L.type !== 'image') { L = Ops.rasterize(L); }
  if (!L.visible) return toast('Show this layer first');
  const orig = L.type === 'raster' ? L.canvas : L.src, p = {}; Fl.p.forEach(q => p[q[0]] = q[4]);
  if (!Fl.p.length) { pushHist(); Ops.setPixels(L, Ops.runFilter(Fl, p, L, orig)); markChanged(true); toast(Fl.n + ' applied'); return; }
  let t = 0; const run = () => { clearTimeout(t); t = setTimeout(() => { try { Ops.setPixels(L, Ops.runFilter(Fl, p, L, orig)); } catch (e) { console.error(e); } }, 50); };
  const C = modal(`<h3>${Fl.n}</h3>${Fl.d ? `<p class="muted">${Fl.d}</p>` : ''}<p class="tip">Previewing live on “${esc(L.name)}”${S.sel ? ' (inside your selection)' : ''}.</p>
    ${Fl.p.map(q => q[3] === 1 && q[2] === 0 ? `<label class="chk"><input type="checkbox" data-fp="${q[0]}" ${q[4] ? 'checked' : ''}><span>${q[1]}</span></label>` : `<label class="f"><span>${q[1]}</span><input type="range" data-fp="${q[0]}" min="${q[2]}" max="${q[3]}" step="${q[5] || 1}" value="${q[4]}"><output>${q[4]}</output></label>`).join('')}
    <div class="mact"><button class="btn ghost" data-x="close">Cancel</button><button class="btn primary" data-x="apply">Apply</button></div>`, { onClose: () => { clearTimeout(t); Ops.setPixels(L, orig); } });
  C.addEventListener('input', e => { const el = e.target.closest('[data-fp]'); if (!el) return; p[el.dataset.fp] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : Number(el.value); const o = el.parentElement.querySelector('output'); if (o) o.textContent = el.value; run(); });
  C.querySelector('[data-x="apply"]').onclick = () => { clearTimeout(t); Ops.setPixels(L, orig); pushHist(); Ops.setPixels(L, Ops.runFilter(Fl, p, L, orig)); markChanged(true); closeModal(false); toast(Fl.n + ' applied'); };
  run();
};
function openAdjust() { const C = modal(`<h3>New adjustment layer</h3><p class="muted">Changes everything below it without touching your pixels. You can tweak or delete it any time.</p><div class="flist">${Object.entries(ADJ).map(([k, A]) => `<button class="fbtn" data-adj="${k}">${A.n}</button>`).join('')}</div>`); C.addEventListener('click', e => { if (e.target.closest('[data-adj]')) closeModal(false); }); }
function openSize(kind) {
  const d = S.doc, C = modal(`<h3>${kind === 'canvas' ? 'Canvas size' : 'Image size'}</h3><p class="muted">${kind === 'canvas' ? 'Adds or cuts space around the edges without stretching anything.' : 'Stretches everything to the new size.'}</p>
    <div class="row2"><label class="f fn"><span>Width</span><input type="number" id="szW" value="${d.w}" min="1" max="8000"></label><label class="f fn"><span>Height</span><input type="number" id="szH" value="${d.h}" min="1" max="8000"></label></div>
    ${kind === 'image' ? '<label class="chk"><input type="checkbox" id="szK" checked><span>Keep proportions</span></label>' : ''}
    <div class="presets">${[[1280, 720, 'Thumbnail'], [1080, 1920, 'Shorts'], [1080, 1080, 'Square'], [32, 32, 'Sprite 32'], [64, 64, 'Sprite 64'], [1600, 2400, 'Comic page']].map(([w, h, n]) => `<button class="chipb" data-pw="${w}" data-ph="${h}">${n}</button>`).join('')}</div>
    <div class="mact"><button class="btn ghost" data-x="close">Cancel</button><button class="btn primary" data-x="ok">Apply</button></div>`);
  const W = $('#szW', C), Hh = $('#szH', C), K = $('#szK', C), r = d.w / d.h;
  W.oninput = () => { if (K && K.checked) Hh.value = Math.round(W.value / r); }; Hh.oninput = () => { if (K && K.checked) W.value = Math.round(Hh.value * r); };
  C.addEventListener('click', e => { const b = e.target.closest('[data-pw]'); if (b) { W.value = b.dataset.pw; Hh.value = b.dataset.ph; if (K) K.checked = false; } });
  $('[data-x="ok"]', C).onclick = () => { const w = clamp(Math.round(+W.value), 1, 8000), h = clamp(Math.round(+Hh.value), 1, 8000); closeModal(false); if (kind === 'canvas') Ops.canvasSize(w, h); else Ops.scaleImage(w, h); };
}
function openShortcuts() {
  const rows = Object.entries(TOOLS).map(([k, t]) => [t.n, t.k]).concat([['Undo / redo', 'Ctrl+Z / Ctrl+Shift+Z'], ['Brush size', '[ and ]'], ['Move around', 'Space + drag'], ['Zoom', 'Ctrl + scroll'], ['Swap colors', 'X'], ['Duplicate layer', 'Ctrl+J'], ['Merge down', 'Ctrl+E'], ['Group / ungroup', 'Ctrl+G / Ctrl+Shift+G'], ['History', 'Ctrl+H'], ['Pick several layers', 'Shift + click'], ['Lift selection', 'Ctrl+T'], ['Deselect', 'Ctrl+D'], ['Nudge', 'Arrow keys'], ['Export', 'Ctrl+Shift+E'], ['Save project file', 'Ctrl+S']]);
  modal(`<h3>Keyboard shortcuts</h3><div class="kgrid">${rows.map(([a, b]) => `<span>${a}</span><kbd>${b}</kbd>`).join('')}</div>`, { wide: true });
}
function renameDoc(d = S.doc) {
  const C = modal(`<h3>Rename project</h3><label class="f"><span>Name</span><input type="text" id="rnI" value="${esc(d.name)}" maxlength="60"></label><div class="mact"><button class="btn ghost" data-x="close">Cancel</button><button class="btn primary" data-x="ok">Rename</button></div>`);
  const I = $('#rnI', C); I.focus(); I.select(); const go = () => { d.name = I.value.trim() || d.name; closeModal(false); renderTabs(); scheduleSave(); };
  $('[data-x="ok"]', C).onclick = go; I.onkeydown = e => { if (e.key === 'Enter') go(); };
}
function fmtBytes(n) { return n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function openExport() {
  const d = S.doc, scales = d.pixel ? [1, 2, 4, 8, 16] : [0.5, 1, 2], st = { fmt: d.mode === 'thumb' ? 'jpg' : 'png', k: d.pixel ? Math.min(8, Math.max(1, Math.floor(512 / Math.max(d.w, d.h)))) : 1, q: 0.92 };
  if (!scales.includes(st.k)) st.k = scales[0];
  const anim = d.frames.length > 1, prev = renderDoc(d, Math.min(1, 420 / d.w, 240 / d.h));
  const C = modal(`<h3>Export</h3><div class="exp"><div class="expv"><img alt="Preview" src="${prev.toDataURL()}" class="${d.pixel ? 'px' : ''}"></div><div>
    <div class="f"><span>Format</span><div class="segs" id="exF">${[['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WEBP']].map(([k, n]) => `<button data-v="${k}" class="${st.fmt === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div class="f"><span>Size</span><div class="segs" id="exS">${scales.map(k => `<button data-v="${k}" class="${st.k === k ? 'on' : ''}">${k}×</button>`).join('')}</div></div>
    <label class="f" id="exQw"><span>Quality</span><input type="range" id="exQ" min="40" max="100" value="92"><output>92</output></label>
    <p class="exinfo" id="exInfo">Working out the size…</p>
    <div class="btns"><button class="btn primary" id="exGo">${ic('download')}Download image</button><button class="btn ghost" id="exCopy">${ic('clipboard-copy')}Copy</button></div>
    ${anim ? `<hr><b class="sub">Animation · ${d.frames.length} frames</b><div class="row2"><label class="f fn"><span>Sheet columns</span><input type="number" id="exCols" min="1" max="${d.frames.length}" value="${d.frames.length}"></label><label class="f fn"><span>Video seconds</span><input type="number" id="exSecs" min="1" max="30" value="${Math.max(2, Math.ceil(d.frames.length / d.fps * 3))}"></label></div>
      <div class="btns"><button class="btn ghost" id="exGif">${ic('image-play')}Animated GIF</button><button class="btn ghost" id="exSheet">${ic('grid-3x3')}Sprite sheet PNG</button><button class="btn ghost" id="exVid">${ic('clapperboard')}Video (WebM)</button></div>` : ''}
    <hr><button class="btn ghost" id="exProj">${ic('save')}Save project file (.json)</button></div></div>`, { wide: true });
  let tok = 0;
  const info = async () => {
    const my = ++tok; $('#exQw', C).style.display = st.fmt === 'png' ? 'none' : ''; const w = Math.round(d.w * st.k), h = Math.round(d.h * st.k);
    $('#exInfo', C).textContent = `${w} × ${h} px · measuring…`; await sleep(30); const b = await Ops.exportBlob(Ops.renderExport(st.k, st.fmt), st.fmt, st.q); if (my !== tok) return;
    let msg = `${w} × ${h} px · ${fmtBytes(b.size)}`; if (d.mode === 'thumb' && b.size > 2 * 1048576) msg += ' — over 2 MB, which many video sites reject. Try JPG at lower quality.'; else if (d.mode === 'thumb') msg += ' · under 2 MB';
    $('#exInfo', C).textContent = msg; st.blob = b;
  };
  C.addEventListener('click', e => { const b = e.target.closest('#exF button, #exS button'); if (!b) return; const grp = b.parentElement; $$('button', grp).forEach(x => x.classList.toggle('on', x === b)); if (grp.id === 'exF') st.fmt = b.dataset.v; else st.k = +b.dataset.v; info(); });
  $('#exQ', C).oninput = e => { st.q = e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value; clearTimeout(st.t); st.t = setTimeout(info, 200); };
  const nm = ext => `${safeName(d.name)}${d.frames.length > 1 ? '-frame' + (d.fi + 1) : ''}.${ext}`;
  $('#exGo', C).onclick = async () => { const b = await Ops.exportBlob(Ops.renderExport(st.k, st.fmt), st.fmt, st.q); saveFile(nm(st.fmt), b); };
  $('#exCopy', C).onclick = async () => { try { const b = await Ops.exportBlob(Ops.renderExport(st.k, 'png'), 'png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Copied — paste it anywhere'); } catch (e) { toast('Copying images isn’t allowed here — use Download'); } };
  $('#exProj', C).onclick = () => Ops.saveProject();
  if (anim) {
    $('#exGif', C).onclick = async e => { const b = e.currentTarget; b.disabled = true; await sleep(30); try { saveFile(safeName(d.name) + '.gif', Ops.exportGif(Math.min(st.k, 4))); } catch (err) { console.error(err); toast('GIF export failed'); } b.disabled = false; };
    $('#exSheet', C).onclick = async () => { const cols = clamp(+$('#exCols', C).value || d.frames.length, 1, d.frames.length), cv = Ops.spriteSheet(st.k, cols); saveFile(`${safeName(d.name)}-sheet-${Math.round(d.w * st.k)}x${Math.round(d.h * st.k)}-${d.frames.length}f.png`, await Ops.exportBlob(cv, 'png')); };
    $('#exVid', C).onclick = async e => { const b = e.currentTarget; b.disabled = true; try { const v = await Ops.recordVideo(Math.max(1, st.k), clamp(+$('#exSecs', C).value || 3, 1, 30), p => { b.lastChild.textContent = ` Recording ${Math.round(p * 100)}%`; }); saveFile(safeName(d.name) + '.webm', v); } catch (err) { toast(err.message || 'Video export failed'); } b.disabled = false; b.lastChild.textContent = 'Video (WebM)'; };
  }
  info();
}
function openSend() {
  const d = S.doc, L = AL(), others = S.docs.filter(x => x !== d);
  const whats = [['all', 'Whole artwork'], ['layer', 'Selected layer' + (L ? ` (${L.name})` : '')], ...(S.sel ? [['sel', 'Selected area']] : []), ...(d.frames.length > 1 ? [['sheet', 'All frames as a sprite sheet']] : [])];
  const wheres = [['lib', 'My art library', 'Keep it for any project'], ...others.map((o, i) => ['doc:' + i, o.name, `Open project · ${Ls(o).filter(l => l.type === 'panel').length} panels`]), ['new:tb', 'New thumbnail', '1280 × 720'], ['new:cs', 'New comic strip', '3 panels'], ['new:xc', 'New comic thumbnail', 'Panels + title']];
  const C = modal(`<h3>Send to…</h3><p class="muted">Move art between projects — put a sprite into a comic panel, a comic onto a thumbnail, or save it for later.</p>
    <div class="f"><span>What</span><div class="segs wrap" id="sdW">${whats.map(([k, n], i) => `<button data-v="${k}" class="${i ? '' : 'on'}">${esc(n)}</button>`).join('')}</div></div>
    <div class="f"><span>Where</span><div class="dest" id="sdD">${wheres.map(([k, n, s], i) => `<button data-v="${k}" class="${i ? '' : 'on'}"><b>${esc(n)}</b><small>${esc(s)}</small></button>`).join('')}</div></div>
    <label class="f" id="sdPw" style="display:none"><span>Put it in</span><select id="sdP"></select></label>
    <div class="mact"><button class="btn ghost" data-x="close">Cancel</button><button class="btn primary" id="sdGo">${ic('send')}Send</button></div>`, { wide: true });
  const st = { what: 'all', where: 'lib' };
  const target = () => st.where.startsWith('doc:') ? others[+st.where.slice(4)] : null;
  const upd = () => { const t = target(), ps = t ? Ls(t).filter(l => l.type === 'panel') : (st.where === 'new:cs' || st.where === 'new:xc') ? [1, 2, 3].map(i => ({ id: 'n' + i, name: 'Panel ' + i })) : []; $('#sdPw', C).style.display = ps.length ? '' : 'none'; $('#sdP', C).innerHTML = '<option value="">Anywhere on the canvas</option>' + ps.map((p, i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>${esc(p.name)}</option>`).join(''); };
  C.addEventListener('click', e => { const b = e.target.closest('#sdW button, #sdD button'); if (!b) return; $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b)); if (b.parentElement.id === 'sdW') st.what = b.dataset.v; else { st.where = b.dataset.v; upd(); } });
  $('#sdGo', C).onclick = async () => {
    const art = Ops.artFrom(st.what); if (!art || !art.cv) return toast('That layer is empty');
    closeModal(false);
    if (st.where === 'lib') return Ops.saveToLib(art.cv, art.name, art.pixel);
    let t = target(); if (!t) { t = buildTemplate(TEMPLATES.find(x => x.id === st.where.slice(4))); }
    const pi = $('#sdP', C).value; UI.openDoc(t);
    const ps = Ls(t).filter(l => l.type === 'panel'), P = pi !== '' ? ps[+pi] : null;
    Ops.placeArt(art.cv, { name: art.name, pixel: art.pixel, panelId: P ? P.id : null }); toast(`Sent to ${t.name}${P ? ' · ' + P.name : ''}`);
  };
  upd();
}
function openFeed() {
  const d = S.doc, url = renderDoc(d, Math.min(1, 1280 / d.w)).toDataURL('image/jpeg', 0.9);
  const card = (w, cls) => `<div class="feed ${cls}" style="width:${w}px"><div class="fth"><img alt="" src="${url}"><span class="dur">12:34</span></div><div class="fmeta"><i class="av"></i><div><b></b><b class="s"></b><small></small></div></div></div>`;
  modal(`<h3>How it looks in a video feed</h3><p class="muted">Most people see thumbnails small. Make sure the title still reads at the smallest size.</p><div class="feeds dark">${card(360, 'big')}${card(240, '')}${card(168, 'sm')}</div><div class="feeds light">${card(240, '')}${card(168, 'sm')}</div>`, { wide: true });
}

/* ---------- tour ---------- */
const TOUR = [
  ['#tools', 'Your tools', 'Hover any button to see its name and shortcut. The bar below the menus changes to show each tool’s options.'],
  ['#stage', 'Your canvas', 'Drop or paste photos straight in. Scroll to move around, Ctrl + scroll to zoom, double-click text to edit it.'],
  ['#side', 'Panels & layers', 'Properties, Effects, ready-made Assets, plus Comic and Game tools. Your layers sit underneath — drag to reorder.'],
  ['#modeSeg', 'Three modes', 'Thumbnail, Game art and Comic. Every tool works in every mode — the mode just brings the right helpers forward.'],
  ['#sendBtn', 'Combine them', 'Send to moves art between projects: a sprite into a comic panel, a comic strip onto a thumbnail, or into My art for later.'],
  ['#exportBtn', 'Export', 'Download PNG, JPG or WEBP, sprite sheets for your game engine, or a short video of your animation.']
];
function startTour() {
  if (!S.doc) { const t = TEMPLATES.find(x => x.id === 'tr'); UI.openDoc(buildTemplate(t)); }
  let i = 0; const box = $('#tour'); box.classList.remove('hidden');
  const show = () => {
    if (i >= TOUR.length) { box.classList.add('hidden'); localStorage.setItem('fc_tour', '1'); return; }
    const [sel, h, p] = TOUR[i], el = $(sel), r = el.getBoundingClientRect(), pad = 6;
    box.innerHTML = `<div class="tspot" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div><div class="tcard"><small>${i + 1} of ${TOUR.length}</small><h4>${h}</h4><p>${p}</p><div class="mact"><button class="btn ghost" data-t="skip">Skip</button><button class="btn primary" data-t="next">${i === TOUR.length - 1 ? 'Start creating' : 'Next'}</button></div></div>`;
    const c = $('.tcard', box), cw = 300, vw = innerWidth, vh = innerHeight; let x = r.right + 16, y = r.top;
    if (x + cw > vw - 10) x = r.left - cw - 16; if (x < 10) { x = clamp(r.left, 10, vw - cw - 10); y = r.bottom + 16; } if (y + 200 > vh) y = Math.max(10, r.top - 210);
    if (r.height > vh * 0.6) y = Math.max(10, r.top + 40);
    c.style.left = x + 'px'; c.style.top = clamp(y, 10, vh - 220) + 'px';
  };
  box.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'skip') i = TOUR.length; else i++; show(); };
  show();
}

/* ---------- home ---------- */
const CATS = [['thumb', 'Thumbnails', 'Click-worthy video covers'], ['game', 'Game art', 'Sprites, tiles and animation'], ['comic', 'Comics', 'Strips, pages and webtoons'], ['combo', 'Mix them together', 'Comics, pixel art and thumbnails in one']];
function renderHome() {
  $('#homeCats').innerHTML = CATS.map(([k, n, s]) => `<section class="hsec"><div class="hsh"><h2>${n}</h2><p>${s}</p></div><div class="tgridh">${TEMPLATES.filter(t => t.cat === k).map((t, i) => `<button class="tpl c-${k}" data-tpl="${t.id}" style="--i:${i}"><div class="tplv"><img alt="" data-prev="${t.id}"></div><b>${t.n}</b><small>${t.sub}</small></button>`).join('')}</div></section>`).join('');
  const go = async () => { for (const t of TEMPLATES) { await sleep(10); try { const d = buildTemplate(t); const img = $(`img[data-prev="${t.id}"]`); if (!img) continue; const c = renderDoc(d, Math.min(360 / d.w, 220 / d.h)); img.src = c.toDataURL(); img.classList.toggle('px', !!d.pixel); if (d.pixel || d.w < 300) img.parentElement.classList.add('pxv');
        if (!alphaBounds(c)) { img.parentElement.classList.add('pxv', 'emptyv'); img.insertAdjacentHTML('afterend', `<span class="tsz">${d.w} × ${d.h}${d.frames.length > 1 ? `<small>${d.frames.length} frames</small>` : ''}</span>`); } } catch (e) { console.warn(t.id, e); } } };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => Promise.all(['Anton', 'Luckiest Guy', 'Bangers', 'Press Start 2P', 'Bungee', 'Comic Neue'].map(f => document.fonts.load(`40px "${f}"`).catch(() => {})))).then(go);
  renderRecent();
}
async function renderRecent() {
  const all = (await DB.all('projects')) || []; all.sort((a, b) => b.updated - a.updated); S._recent = all;
  $('#recentSec').classList.toggle('hidden', !all.length);
  $('#recent').innerHTML = all.slice(0, 12).map(p => `<div class="rc" data-pid="${p.id}"><div class="rcv"><img alt="" src="${p.thumb || ''}"></div><div class="rcm"><b>${esc(p.name)}</b><small>${p.w} × ${p.h} · ${new Date(p.updated).toLocaleDateString()}</small></div><button class="ib sm" data-pdel="${p.id}" aria-label="Delete ${esc(p.name)}">${ic('trash-2')}</button></div>`).join('');
  icons();
}

/* ---------- events ---------- */
function bind() {
  document.addEventListener('click', e => {
    const t = e.target;
    if (!t.closest('#menuPop') && !t.closest('#menus')) closeMenu();
    const mi = t.closest('#menuPop [data-mi]'); if (mi) { const m = MENUS[$('#menuPop').dataset.menu][+mi.dataset.mi]; closeMenu(); if (S.doc) m[2](); return; }
    const mb = t.closest('#menus button'); if (mb) { if (!$('#menuPop').classList.contains('hidden') && $('#menuPop').dataset.menu === mb.dataset.menu) closeMenu(); else openMenu(mb.dataset.menu, mb); return; }
    if (t.closest('[data-x="close"]') || t.id === 'modal') return closeModal(true);
    const tp = t.closest('[data-tpl]'); if (tp) { const tt = TEMPLATES.find(x => x.id === tp.dataset.tpl); UI.openDoc(buildTemplate(tt)); if (tt.tip) setTimeout(() => toast(tt.tip, 5000), 400); return; }
    const pd = t.closest('[data-pdel]'); if (pd) { e.stopPropagation(); DB.del('projects', pd.dataset.pdel).then(renderRecent); return; }
    const rc = t.closest('[data-pid]'); if (rc) { const open = S.docs.find(d => d.id === rc.dataset.pid); if (open) return UI.openDoc(open); const o = S._recent.find(p => p.id === rc.dataset.pid); deserDoc(o).then(UI.openDoc).catch(() => toast('Couldn’t open that project')); return; }
    if (!S.doc) return;
    const tool = t.closest('[data-tool]'); if (tool) return setTool(tool.dataset.tool);
    const cl = t.closest('[data-close]'); if (cl) { e.stopPropagation(); return closeDoc(S.docs[+cl.dataset.close]); }
    const dt = t.closest('.dtab'); if (dt) return setDoc(S.docs[+dt.dataset.i]);
    const md = t.closest('[data-mode]'); if (md) { pushHist(); S.doc.mode = md.dataset.mode; S.doc.safe = md.dataset.mode === 'thumb'; S.ptab = { thumb: 'assets', game: 'game', comic: 'comic' }[md.dataset.mode]; renderMode(); renderSide(); req(); scheduleSave(); return; }
    const pt = t.closest('[data-pt]'); if (pt) { S.ptab = pt.dataset.pt; renderSide(); return; }
    const sw = t.closest('[data-sw]'); if (sw) return setColor('fg', sw.dataset.sw);
    const la = t.closest('[data-la]'); if (la) { const L = findIn(Ls(), la.closest('.lrow').dataset.id); pushHist(); if (la.dataset.la === 'vis') L.visible = !L.visible; else L.locked = !L.locked; markChanged(true); return; }
    const lr = t.closest('.lrow'); if (lr) {
      const id = lr.dataset.id, d = S.doc;
      if (t.closest('[data-mk]')) { d.active = id; S.maskEdit = true; UI.changed(true); UI.toolOpts(); toast('Editing the mask — Brush hides, Eraser reveals'); return; }
      if (e.shiftKey || e.ctrlKey || e.metaKey) { if (id === d.active) { const nx = [...S.multi][0]; if (nx) { S.multi.delete(nx); d.active = nx; } } else if (S.multi.has(id)) S.multi.delete(id); else { S.multi.add(d.active); d.active = id; S.multi.delete(id); } }
      else { S.multi.clear(); if (d.active !== id) S.maskEdit = false; else if (S.maskEdit) S.maskEdit = false; d.active = id; }
      UI.changed(true); UI.toolOpts(); req(); return;
    }
    const icb = t.closest('[data-icon]'); if (icb) { const L = AL(); if (L && L.type === 'icon') { pushHist('Change icon'); L.icon = icb.dataset.icon; L.name = L.icon.replace(/-/g, ' '); L._c = null; markChanged(true); } else Ops.addIcon(icb.dataset.icon); return; }
    const lfx = t.closest('[data-lfx]'); if (lfx) return Ops.addLight(lfx.dataset.lfx);
    const adj = t.closest('[data-adj]'); if (adj) return Ops.addAdjust(adj.dataset.adj);
    const ts = t.closest('[data-ts]'); if (ts) return Ops.textStyle(TSTYLES[+ts.dataset.ts]);
    const stk = t.closest('[data-st]'); if (stk) return Ops.sticker(STICKERS[+stk.dataset.st]);
    const sh = t.closest('[data-sh]'); if (sh) { S.o.shape = sh.dataset.sh; pushHist(); const d = S.doc, s = Math.min(d.w, d.h) * 0.3; const L = shapeL(sh.dataset.sh, (d.w - s) / 2, (d.h - s) / 2, s * (sh.dataset.sh === 'arrow' ? 1.6 : 1), sh.dataset.sh === 'line' ? Math.max(3, s / 16) : s, { fill: S.fg }); addLayer(L); markChanged(true); setTool('move'); return; }
    const bg = t.closest('[data-bg]'); if (bg) return Ops.addBg(bg.dataset.bg);
    const ld = t.closest('[data-libdel]'); if (ld) { e.stopPropagation(); return Ops.delLib(ld.dataset.libdel); }
    const lb = t.closest('[data-lib]'); if (lb) { const it = S.lib.find(i => i.id === lb.dataset.lib); if (it && it.cv) Ops.placeArt(it.cv, { name: it.name, pixel: it.pixel }); return; }
    const ly = t.closest('[data-ly]'); if (ly) return Ops.comicLayout(ly.dataset.ly, +($('#lyGut') || {}).value || 2, +($('#lyMar') || {}).value || 3);
    const bu = t.closest('[data-bub]'); if (bu) return Ops.addBubble(bu.dataset.bub);
    const sf = t.closest('[data-sfx]'); if (sf) return Ops.sfx(sf.dataset.sfx);
    const sg = t.closest('[data-seg] [data-v], [data-tg]'); if (sg) { const L = AL(); pushHist(); if (sg.dataset.tg) L[sg.dataset.tg] = !L[sg.dataset.tg]; else L.align = sg.dataset.v; textChanged(L); renderSide(); return; }
    const tl = t.closest('[data-tl]'); if (tl && tl.tagName === 'BUTTON') { const a = tl.dataset.tl; if (a === 'play') S.playing ? UI.stopPlay() : UI.play(); if (a === 'add') Ops.addFrame(false); if (a === 'blank') Ops.addFrame(true); if (a === 'del') Ops.delFrame(); if (a === 'left') Ops.moveFrame(-1); if (a === 'right') Ops.moveFrame(1); return; }
    const fr = t.closest('[data-fr]'); if (fr) { if (S.playing) UI.stopPlay(); Ops.goFrame(+fr.dataset.fr); return; }
    const ac = t.closest('[data-act]'); if (ac) return act(ac.dataset.act);
  });
  const acts = {
    lift: () => Ops.floatSel(false), clearSel: Ops.clearSel, fillSel: () => Ops.fillSel(), cropSel: () => Ops.cropTo(S.sel.b), invertSel: Ops.invertSel, deselect: Ops.deselect, selAll: Ops.selectAll,
    applyCrop: () => Ops.cropTo(S.cropRect), cancelCrop: () => { S.cropRect = null; S.preview = null; UI.toolOpts(); }, trim: Ops.trim, fit: fitView, z100: () => zoomAt(1),
    alignCx: () => Ops.align('cx'), alignCy: () => Ops.align('cy'), flipX: () => Ops.flipLayer('x'), rot90: () => Ops.rotateLayer(90),
    tabAssets: () => { S.ptab = 'assets'; renderSide(); }, tabComic: () => { S.ptab = 'comic'; renderSide(); },
    dup: Ops.dup, delLayer: () => Ops.del(), rasterize: () => Ops.rasterize(), resetAdj: () => { const L = AL(); pushHist(); L.adj = { ...baseL('x').adj }; markChanged(true); renderSide(); },
    realSize: () => { const L = AL(); pushHist(); const cx = L.x + L.w / 2, cy = L.y + L.h / 2; L.w = L.src.width; L.h = L.src.height; L.x = cx - L.w / 2; L.y = cy - L.h / 2; L._c = null; markChanged(true); },
    maskOff: () => { S.maskEdit = false; UI.toolOpts(); UI.changed(true); }, maskEdit: () => { S.maskEdit = !S.maskEdit; UI.toolOpts(); renderSide(); UI.changed(true); if (S.maskEdit && !['brush', 'eraser', 'gradient', 'pencil'].includes(S.tool)) setTool('brush'); },
    addMask: () => Ops.addMask(), maskSel: () => Ops.addMask('sel'), aiCut: () => Ops.aiCutout(), selSubject: () => Ops.selectSubject(), ungroup: Ops.ungroup, group: Ops.group, toPic: Ops.toPicture,
    finishPen: () => finishPen(), pathSel: () => Ops.pathToSel(),
    libAll: () => libSave('all'), libLayer: () => libSave('layer'), addFrame: () => Ops.addFrame(false), blankFrame: () => Ops.addFrame(true), toggleTL: () => { togD('showTL'); renderSide(); }, export: openExport, send: openSend
  };
  function act(a) { if (a.startsWith('mask:')) { Ops.maskOp(a.slice(5)); return renderSide(); } if (a.startsWith('am:')) return Ops.alignMany(a.slice(3)); if (a.startsWith('f:')) return UI.openFilter(a.slice(2)); if (a.startsWith('bg:')) return Ops.addBg(a.slice(3)); if (a.startsWith('tool:')) return setTool(a.slice(5)); acts[a] && acts[a](); }
  // property inputs
  $('#pbody').addEventListener('input', e => {
    const el = e.target; const L = AL(); if (!L || !S.doc) return;
    if (el.dataset.k) {
      touchHist(); const k = el.dataset.k, v = readVal(el); if (Number.isNaN(v)) return;
      const cx = L.x + (L.w || 0) / 2, cy = L.y + (L.h || 0) / 2; setP(L, k, v);
      if (k === 'text' && L.type === 'text') L.name = nameFromText(v);
      if (L.type === 'text' && k !== 'x' && k !== 'y' && k !== 'rot') { measureText(L); if (k !== 'w' && k !== 'h') { L.x = cx - L.w / 2; L.y = cy - L.h / 2; } }
      if (k === 'font') ensureFont(L);
      if (L.type === 'bubble' && (k === 'w' || k === 'h')) { L.tx = L.tx; }
      L._c = null; const o = el.parentElement.querySelector('output'); if (o) o.textContent = el.dataset.f === 'pct' ? el.value + '%' : el.value;
      req(); scheduleSave(); clearTimeout(_thumbT); _thumbT = setTimeout(() => { renderLayers(); }, 250);
      if (k === 'noFill' || k === 'shape' || k === 'kind') renderSide();
      return;
    }
    if (el.dataset.d) { S.doc[el.dataset.d] = readVal(el); if (el.dataset.d === 'gridSize') S.doc.gridSize = +el.value; const o = el.parentElement.querySelector('output'); if (o) o.textContent = el.value; if (el.dataset.d === 'onion') renderTimeline(); req(); scheduleSave(); return; }
    if (el.dataset.o) { S.o[el.dataset.o] = readVal(el); if (el.dataset.o === 'palette') { renderStatus(); renderSide(); } return; }
    if (el.hasAttribute('data-gradtoggle')) { pushHist(); L.grad = el.checked ? [L.type === 'text' ? '#ffe259' : S.fg, L.type === 'text' ? '#ff4e00' : S.bg] : null; L._c = null; req(); renderSide(); return; }
    if (el.hasAttribute('data-gpre')) { if (!el.value) return; pushHist('Gradient'); L.grad = [...GRAD_PRESETS[el.value]]; L._c = null; req(); renderSide(); scheduleSave(); return; }
    if (el.id === 'iconQ') { S.iconQ = el.value; renderIcons(); return; }
    if (el.hasAttribute('data-clip')) { Ops.clipTo(L, el.value); return; }
  });
  $('#pbody').addEventListener('change', e => { if (e.target.dataset.k) { markChanged(true); } });
  $('#pbody').addEventListener('contextmenu', e => { const sw = e.target.closest('[data-sw]'); if (sw) { e.preventDefault(); setColor('bg', sw.dataset.sw); } });
  $('#swatches').addEventListener('contextmenu', e => { const sw = e.target.closest('[data-sw]'); if (sw) { e.preventDefault(); setColor('bg', sw.dataset.sw); } });
  $('#optbar').addEventListener('input', e => { const el = e.target; if (!el.dataset.o) return; S.o[el.dataset.o] = readVal(el); const o = el.parentElement.querySelector('output'); if (o) o.textContent = el.dataset.f === 'pct' ? el.value + '%' : el.value; });
  $('#timeline').addEventListener('input', e => { const el = e.target; if (el.dataset.tl === 'fps') { S.doc.fps = clamp(+el.value || 8, 1, 30); if (S.playing) { UI.stopPlay(); UI.play(); } scheduleSave(); } if (el.dataset.tl === 'onion') { S.doc.onion = el.checked; req(); } });
  // layer rename + drag
  $('#layers').addEventListener('dblclick', e => { const r = e.target.closest('.lrow'); if (!r || e.target.closest('button')) return; const L = findIn(Ls(), r.dataset.id), sp = r.querySelector('.lname span'); const inp = document.createElement('input'); inp.value = L.name; inp.className = 'rn'; sp.replaceWith(inp); inp.focus(); inp.select(); const done = () => { L.name = inp.value.trim() || L.name; renderLayers(); syncSide(); scheduleSave(); }; inp.onblur = done; inp.onkeydown = ev => { if (ev.key === 'Enter') inp.blur(); if (ev.key === 'Escape') { inp.value = L.name; inp.blur(); } }; });
  let dragId = null;
  $('#layers').addEventListener('dragstart', e => { const r = e.target.closest('.lrow'); if (!r) return; dragId = r.dataset.id; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
  $('#layers').addEventListener('dragover', e => { if (!dragId) return; e.preventDefault(); $$('.lrow').forEach(r => r.classList.remove('dropA', 'dropB')); const r = e.target.closest('.lrow'); if (r) { const b = r.getBoundingClientRect(); r.classList.add(e.clientY < b.top + b.height / 2 ? 'dropA' : 'dropB'); } });
  $('#layers').addEventListener('drop', e => { e.preventDefault(); const r = e.target.closest('.lrow'); if (!r || !dragId) return; const list = Ls(), from = list.findIndex(l => l.id === dragId); let to = list.findIndex(l => l.id === r.dataset.id); const b = r.getBoundingClientRect(); const above = e.clientY < b.top + b.height / 2; if (above) to = to + (from > to ? 1 : 0); else to = to - (from < to ? 1 : 0); Ops.reorder(from, clamp(to, 0, list.length - 1)); dragId = null; });
  $('#layers').addEventListener('dragend', () => { dragId = null; $$('.lrow').forEach(r => r.classList.remove('drag', 'dropA', 'dropB')); });
  // top bar
  $('#homeBtn').onclick = showHome; $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo; $('#exportBtn').onclick = openExport; $('#sendBtn').onclick = openSend;
  $('#tabs').addEventListener('dblclick', e => { const t = e.target.closest('.dtab'); if (t) renameDoc(S.docs[+t.dataset.i]); });
  $('#lAdd').onclick = Ops.newLayer; $('#lDup').onclick = Ops.dup; $('#lDel').onclick = () => Ops.delMany(); $('#lMerge').onclick = Ops.mergeDown; $('#lUp').onclick = () => Ops.move(1); $('#lDown').onclick = () => Ops.move(-1);
  $('#zIn').onclick = () => zoomAt(S.zoom * 1.25); $('#zOut').onclick = () => zoomAt(S.zoom / 1.25); $('#zFit').onclick = fitView;
  $('#swap').onclick = swapColors; $('#fgSw').onclick = () => colorPop('fg'); $('#bgSw').onclick = () => colorPop('bg');
  $('#hOpen').onclick = () => $('#fileIn').click(); $('#hProj').onclick = () => $('#fileIn').click(); $('#hTour').onclick = startTour;
  $('#fileIn').onchange = e => { Ops.importFiles([...e.target.files]); e.target.value = ''; };
  $('#customGo').onclick = () => { const w = clamp(+$('#cW').value || 1280, 1, 8000), h = clamp(+$('#cH').value || 720, 1, 8000), mode = $('#cM').value, px = $('#cP').checked; UI.openDoc(newDoc({ name: 'Untitled', w, h, mode, pixel: px, bg: $('#cT').checked ? 'transparent' : px ? 'transparent' : '#ffffff' })); };
  // drop & paste
  let dz = 0;
  window.addEventListener('dragenter', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { dz++; document.body.classList.add('dropping'); } });
  window.addEventListener('dragleave', () => { dz = Math.max(0, dz - 1); if (!dz) document.body.classList.remove('dropping'); });
  window.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', e => { if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); dz = 0; document.body.classList.remove('dropping'); Ops.importFiles([...e.dataTransfer.files]); });
  window.addEventListener('paste', e => { if (isTyping(e.target)) return; const files = [...(e.clipboardData ? e.clipboardData.items : [])].filter(i => i.type.startsWith('image/')).map(i => i.getAsFile()).filter(Boolean); e.preventDefault(); if (files.length) Ops.importFiles(files); else if (S.doc) Ops.paste(); });
  window.addEventListener('resize', () => { if (S.doc) layoutView(); });
  window.addEventListener('beforeunload', () => { saveNow(); });
  document.addEventListener('keydown', onKey); document.addEventListener('keyup', e => { if (e.code === 'Space') { S.space = false; if (S.doc) setTool(S.tool); } });
}
function libSave(what) { const a = Ops.artFrom(what); if (!a || !a.cv) return toast('Nothing to save — that layer is empty'); Ops.saveToLib(a.cv, a.name, a.pixel); }
function swapColors() { [S.fg, S.bg] = [S.bg, S.fg]; UI.colors(); }
function textChanged(L) { if (L.type === 'text') { const cx = L.x + L.w / 2, cy = L.y + L.h / 2; measureText(L); L.x = cx - L.w / 2; L.y = cy - L.h / 2; } L._c = null; markChanged(); }
function colorPop(which) {
  const pal = PALETTES[S.o.palette] || [], C = modal(`<h3>${which === 'fg' ? 'Main color' : 'Second color'}</h3><div class="cpick"><input type="color" id="cpI" value="${S[which]}"><label class="f"><span>Hex</span><input type="text" id="cpH" value="${S[which]}" maxlength="7"></label></div>
    <div class="pal">${pal.map(c => `<button class="sw" data-cp="${c}" style="background:${c}"></button>`).join('')}</div>${S.recent.length ? `<p class="tip">Recent</p><div class="pal">${S.recent.map(c => `<button class="sw" data-cp="${c}" style="background:${c}"></button>`).join('')}</div>` : ''}
    <div class="mact"><button class="btn primary" data-x="close">Done</button></div>`);
  const I = $('#cpI', C), Hx = $('#cpH', C);
  const set = c => { S[which] = c; I.value = c; if (document.activeElement !== Hx) Hx.value = c; UI.colors(); };
  I.oninput = () => set(I.value); Hx.oninput = () => { if (/^#[0-9a-f]{6}$/i.test(Hx.value)) set(Hx.value.toLowerCase()); };
  C.addEventListener('click', e => { const b = e.target.closest('[data-cp]'); if (b) set(b.dataset.cp); });
  UI._mclose = () => UI.addRecent(S[which]);
}
const isTyping = t => t && (t.tagName === 'INPUT' && !['range', 'checkbox', 'color', 'radio'].includes(t.type) || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
function onKey(e) {
  if (e.key === 'Escape') { if ($('#modal').classList.contains('in')) return closeModal(true); closeMenu(); if (S.penL) return finishPen(); if (S.maskEdit) { S.maskEdit = false; UI.toolOpts(); UI.changed(true); return; } if (S.cropRect || S.preview) { S.cropRect = null; S.preview = null; UI.toolOpts(); return; } if (S.sel) return Ops.deselect(); return; }
  if (isTyping(e.target) || !S.doc || UI.onHome() || $('#modal').classList.contains('in')) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (e.code === 'Space') { e.preventDefault(); if (!S.space) { S.space = true; V.stage.style.cursor = 'grab'; } return; }
  if (mod) {
    const map = {
      z: () => e.shiftKey ? redo() : undo(), y: redo, c: () => Ops.copy(false), x: () => Ops.copy(true), a: Ops.selectAll, d: Ops.deselect,
      i: () => e.shiftKey && Ops.invertSel(), g: () => e.shiftKey ? Ops.ungroup() : Ops.group(), h: () => openHistory(), j: () => e.shiftKey ? Ops.floatSel(true) : (S.sel ? Ops.floatSel(true) : Ops.dup()), e: () => e.shiftKey ? openExport() : Ops.mergeDown(),
      s: () => e.shiftKey ? openSend() : (saveNow(), Ops.saveProject()), o: () => $('#fileIn').click(), t: () => S.sel ? Ops.floatSel(false) : (AL() && AL().type === 'raster' ? Ops.toPicture() : setTool('move')), n: () => e.shiftKey && Ops.newLayer(),
      '0': fitView, '1': () => zoomAt(1), '=': () => zoomAt(S.zoom * 1.25), '+': () => zoomAt(S.zoom * 1.25), '-': () => zoomAt(S.zoom / 1.25), ']': () => Ops.move(1), '[': () => Ops.move(-1)
    };
    if (map[k]) { e.preventDefault(); map[k](); } return;
  }
  if (e.altKey && (k === 'backspace' || k === 'delete')) { e.preventDefault(); return Ops.fillSel(); }
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (S.penL) { const P = S.penL; P.pts.pop(); P._c = null; req(); return; } if (S.sel) return Ops.clearSel(); const L = AL(); if (S.multi.size) return Ops.delMany(); if (L && (isObj(L) || L.type === 'adjust')) Ops.del(L); return; }
  if (k === 'enter' && S.penL) return finishPen();
  if (k === 'enter' && S.cropRect) return Ops.cropTo(S.cropRect);
  if (k === '[' || k === ']') { const step = S.doc.pixel || S.o.size < 10 ? 1 : Math.max(1, Math.round(S.o.size * 0.15)); S.o.size = clamp(S.o.size + (k === ']' ? step : -step), 1, S.doc.pixel ? 16 : 400); UI.toolOpts(); return; }
  if (k.startsWith('arrow')) { const L = AL(); if (!L || L.locked) return; e.preventDefault(); const s = e.shiftKey ? 10 : 1; touchHist(); if (k === 'arrowleft') L.x -= s; if (k === 'arrowright') L.x += s; if (k === 'arrowup') L.y -= s; if (k === 'arrowdown') L.y += s; markChanged(); syncSide(); return; }
  if (k === 'x') return swapColors(); if (k === 'd') { S.fg = '#000000'; S.bg = '#ffffff'; return UI.colors(); }
  if (k === '?') return openShortcuts();
  const tool = Object.keys(TOOLS).find(t => TOOLS[t].k.toLowerCase() === k); if (tool) setTool(tool);
}
UI.focusText = sel => { S.ptab = 'props'; renderSide(); const ta = $('#pbody textarea[data-k="text"]'); if (ta) { ta.focus(); if (sel) ta.select(); } };

/* ---------- boot ---------- */
async function boot() {
  V.stage = $('#stage'); V.view = $('#view'); V.vc = g2(V.view); V.ov = $('#ov'); V.oc = V.ov.getContext('2d');
  try { S.recent = JSON.parse(localStorage.getItem('fc_recent') || '[]'); } catch (e) {}
  $('#bubbles').innerHTML = Array.from({ length: 22 }, (_, i) => `<span style="--x:${(i * 37) % 100}%;--s:${8 + (i * 7) % 26}px;--d:${7 + (i * 3) % 9}s;--w:${-(i * 1.3) % 9}s"></span>`).join('');
  buildToolbar(); $('#menus').innerHTML = Object.keys(MENUS).map(m => `<button data-menu="${m}">${m}</button>`).join('');
  initPointer(); bind(); icons(); await DB.open(); renderHome(); loadLib(); requestAnimationFrame(loop);
}
document.addEventListener('DOMContentLoaded', boot);
