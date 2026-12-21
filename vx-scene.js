/* vx-scene.js - everything that stands beside the track: city blocks, flags, banners, boards, gantry, stands, pits.
   A second printed sheet holds real colours (building fronts, signs, flags, sponsor boards). Materials:
   M_PRINT  colour comes from the sheet, vertex red/green are the place on it, blue is how much it lights itself
   M_FLAG   the same sheet on cloth that moves in the wind, blue is how far a point is from the pole
   M_CLEAN  plain man-made surface without the rock-and-leaf grain, M_LIT  a lamp */
const M_PRINT = 15, M_FLAG = 16, M_CLEAN = 17, M_LIT = 18;
(() => {
'use strict';
const S = 1024, R = { fA: [0, 0, 256, 256], fB: [256, 0, 256, 256], fC: [512, 0, 256, 256], fD: [768, 0, 256, 256], shop: [0, 256, 1024, 64], gantry: [0, 320, 1024, 64], kry: [0, 384, 512, 96], crowd: [512, 384, 512, 96], modded: [832, 776, 192, 40],
  a0: [0, 736, 512, 40], a1: [512, 736, 512, 40], a2: [0, 776, 512, 40], chev: [512, 776, 128, 40], tyre2: [0, 816, 1024, 56], gp: [0, 872, 512, 152], n0: [512, 948, 256, 76], n1: [768, 948, 256, 76] };
for (let i = 0; i < 4; i++) { R['s' + i] = [i * 64, 480, 64, 256]; R['f' + i] = [256 + i * 64, 480, 64, 256]; R['b' + i] = [512 + (i & 1) * 256, 480 + (i >> 1) * 128, 256, 128]; R['g' + i] = [512 + i * 128, 872, 128, 76]; if (i < 3) R['m' + (i + 1)] = [640 + i * 64, 776, 64, 40]; }
/** Place on the sheet for a point (u right, v down) of a named print. */
const uv = (name, u, v, k = 0) => { const r = R[name], e = 2; return [(r[0] + e + clamp(u, 0, 1) * (r[2] - 2 * e)) / S, (r[1] + e + clamp(v, 0, 1) * (r[3] - 2 * e)) / S, k]; };

function draw() {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), rnd = seeded(77); g.fillStyle = '#0c0f16'; g.fillRect(0, 0, S, S);
  const FACE = 'px "Segoe UI Black","Arial Black",Impact,sans-serif', PLAIN = 'px "Segoe UI Semibold","Segoe UI",Arial,sans-serif';
  const box = (n, bg, f) => { const [x, y, w, h] = R[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); g.translate(x, y); f(w, h); g.restore(); };
  const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
  const text = (t, x, y, size, max, col, style = 'italic 900 ', face = FACE, line, lw = 6) => { g.font = style + size + face; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const k = Math.min(1, max / g.measureText(t).width); g.save(); g.translate(x, y); g.scale(k, 1); if (line) { g.strokeStyle = line; g.lineWidth = lw; g.strokeText(t, 0, 0); } g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
  const pick = a => a[Math.floor(rnd() * a.length)], alpha = (a, f) => { g.globalAlpha = a; f(); g.globalAlpha = 1; };
  const checks = (x, y, n, m, q) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = (i + j) & 1 ? '#f3f3ef' : '#14161a'; g.fillRect(x + i * q, y + j * q, q, q); } };

  // ---- building fronts: 8 by 8 windows each, so any whole number of windows can be cut from them
  const front = (n, wall, f) => box(n, wall, () => { for (let r = 0; r < 8; r++) { let on = rnd() < .5; for (let k = 0; k < 8; k++) { if (rnd() < .42) on = rnd() < .40; f(k * 32, r * 32, on, r, k); } } });
  const pane = (x, y, w, h, on, warm) => { const q = g.createLinearGradient(0, y, 0, y + h); if (on) { const c = pick(warm), a = .55 + rnd() * .45; g.fillStyle = '#0d111a'; g.fillRect(x, y, w, h); g.globalAlpha = a; q.addColorStop(0, c); q.addColorStop(1, '#8a6b45'); } else { q.addColorStop(0, '#1b2434'); q.addColorStop(1, '#0c1019'); } g.fillStyle = q; g.fillRect(x, y, w, h); g.globalAlpha = 1; };
  front('fA', '#262b36', (x, y, on) => { g.fillStyle = '#1d212b'; g.fillRect(x, y + 27, 32, 5); g.fillStyle = '#323846'; g.fillRect(x, y, 3, 32); pane(x + 5, y + 5, 25, 20, on, ['#ffe2b0', '#fff0d2', '#e4eeff']); g.fillStyle = '#1a1e28'; g.fillRect(x + 17, y + 5, 1.5, 20); if (on && rnd() < .5) { g.fillStyle = 'rgba(12,14,20,.5)'; g.fillRect(x + 5, y + 5, 25, 4 + rnd() * 9); } });
  front('fB', '#3a302d', (x, y, on, r) => { g.fillStyle = '#2b2422'; g.fillRect(x, y + 28, 32, 4); g.fillStyle = '#463a36'; g.fillRect(x, y + 27, 32, 1.5); pane(x + 6, y + 7, 9, 18, on, ['#ffcf8c', '#ffdca4', '#ffc27a']); pane(x + 18, y + 7, 9, 18, on && rnd() < .8, ['#ffcf8c', '#ffe0b0']); });
  front('fC', '#16202e', (x, y, on, r) => { const q = g.createLinearGradient(x, y, x + 32, y + 32); q.addColorStop(0, '#22344a'); q.addColorStop(1, '#131c29'); g.fillStyle = q; g.fillRect(x, y, 32, 32); if (on) { g.globalAlpha = .35 + rnd() * .4; g.fillStyle = pick(['#a9cdf2', '#cfe3fa', '#ffe7c2']); g.fillRect(x, y + 3, 32, 24); g.globalAlpha = 1; } g.fillStyle = '#3c5068'; g.fillRect(x, y, 1.5, 32); g.fillRect(x + 16, y, 1, 32); g.fillStyle = '#0e1520'; g.fillRect(x, y + 28, 32, 4); });
  front('fD', '#1c1f28', (x, y, on) => { g.fillStyle = '#242834'; g.fillRect(x, y, 6, 32); g.fillRect(x + 26, y, 6, 32); pane(x + 9, y + 2, 14, 25, on && rnd() < .7, ['#dfe9ff', '#ffe8c4']); g.fillStyle = '#12151c'; g.fillRect(x + 6, y + 27, 20, 5); });
  // ---- street level: eight shops in a row
  box('shop', '#1b1e26', () => { [['CAFE', '#7a2f2a', '#ffd9a0'], ['24H MART', '#1f5b46', '#e9f6ff'], ['NOODLES', '#8c3322', '#ffcf90'], ['GARAGE', '#23272f', '#dfe8f5'], ['RECORDS', '#3a2d5c', '#f3dcff'], ['PHARMACY', '#1d6a5c', '#eafff6'], ['TYRES', '#2b303a', '#ffe0a8'], ['BOOKS', '#5a4326', '#ffe6bd']].forEach(([t, col, lamp], i) => { const x = i * 128; g.fillStyle = '#12141a'; g.fillRect(x, 0, 128, 64); g.fillStyle = col; g.fillRect(x + 4, 3, 120, 15); text(t, x + 64, 11.5, 12, 104, '#fff', '', PLAIN); const q = g.createLinearGradient(0, 20, 0, 60); q.addColorStop(0, lamp); q.addColorStop(1, '#6d5536'); if (t === 'GARAGE') { g.fillStyle = '#454b57'; g.fillRect(x + 8, 21, 112, 39); g.fillStyle = '#343945'; for (let k = 0; k < 7; k++) g.fillRect(x + 8, 21 + k * 5.6, 112, 1.5); } else { g.fillStyle = q; g.fillRect(x + 8, 21, 78, 36); g.fillRect(x + 92, 21, 26, 40); g.fillStyle = 'rgba(20,16,14,.55)'; for (let k = 0; k < 9; k++) g.fillRect(x + 10 + k * 8.4, 42 + rnd() * 8, 5.5, 16); g.fillStyle = '#12141a'; for (const k of [34, 60]) g.fillRect(x + k, 21, 2, 36); } }); });
  // ---- timing arch, crowd
  box('gantry', '#11141a', (w, h) => { checks(0, 0, 8, 4, 16); checks(w - 128, 0, 8, 4, 16); poly('#1f6fe5', [136, 0], [176, 0], [152, h], [136, h]); poly('#1f6fe5', [w - 136, 0], [w - 152, 0], [w - 176, h], [w - 136, h]); text('START / FINISH', w / 2, h * .54, 50, 480, '#f6f7f9'); text('VERGENT', 250, h * .54, 26, 130, '#9aa7ba'); text('APEX RIOT', w - 250, h * .54, 26, 130, '#9aa7ba'); });
  box('crowd', '#20242d', (w) => { for (let r = 0; r < 2; r++) { const y = r * 48; g.fillStyle = '#2d3340'; g.fillRect(0, y + 26, w, 22); g.fillStyle = '#1a1d25'; g.fillRect(0, y + 44, w, 4); for (let k = 0; k < 34; k++) { const x = 8 + k * 15 + rnd() * 3, up = rnd() * 6; if (rnd() < .1) continue; g.fillStyle = pick(['#c9443a', '#d9b23c', '#e9e7df', '#3d6fb8', '#2f8a63', '#3b404c', '#8d5a9a', '#d8783a', '#55606f']); g.beginPath(); g.roundRect(x - 6, y + 20 - up, 12, 26 + up, 4); g.fill(); if (rnd() < .16) { g.fillRect(x - 8, y + 6 - up, 3, 18); g.fillRect(x + 5, y + 6 - up, 3, 18); } g.fillStyle = pick(['#d9a884', '#b97f58', '#8a5a3c', '#efc7a4', '#5f3d2a']); g.beginPath(); g.arc(x, y + 14 - up, 4.6, 0, 7); g.fill(); g.fillStyle = pick(['#2a201b', '#4b3524', '#171519', '#a5793f', '#c33', '#dcdcdc']); g.beginPath(); g.arc(x, y + 12.6 - up, 4.8, 3.1, 6.3); g.fill(); } } });
  // ---- tall street signs
  [['HOTEL', '#101623', '#ff5a5f', '#ffe3df'], ['RAMEN', '#7d1f1c', '#ffd27a', '#fff3da'], ['ARCADE', '#15122b', '#58b8ff', '#e3f3ff'], ['CLUB', '#0f1d1c', '#54d6a5', '#e6fff5']].forEach(([t, bg, edge, col], i) => box('s' + i, bg, (w, h) => { g.strokeStyle = edge; g.lineWidth = 4; g.beginPath(); g.roundRect(5, 5, w - 10, h - 10, 8); g.stroke(); const q = (h - 24) / t.length; [...t].forEach((ch, k) => text(ch, w / 2, 12 + q * (k + .53), Math.min(44, q * .95), 44, col, '900 ')); }));
  // ---- feather banners
  [['VERGENT', '#1f6fe5', '#fff', '#0f3f8c'], ['APEX RIOT', '#e9ebee', '#15181d', '#c9342b'], ['FINISH', '#15181d', '#fff', '#c9342b'], ['VX RACING', '#c9342b', '#fff', '#7d1a14']].forEach(([t, bg, col, two], i) => box('f' + i, bg, (w, h) => { poly(two, [0, h], [0, h * .8], [w, h * .7], [w, h]); poly(i === 1 ? '#15181d' : '#fff', [0, h * .8], [w, h * .7], [w, h * .715], [0, h * .815]); g.save(); g.translate(w * .52, h * .40); g.rotate(-Math.PI / 2); text(t, 0, 0, 38, 158, col); g.restore(); text('VX', w / 2, h * .89, 26, 44, '#fff'); if (i === 2) checks(0, 0, 4, 1, 16); }));
  // ---- billboards
  [['VERGENT', 'DRIVE HARDER', '#1f6fe5', '#0d3677'], ['APEX RIOT', 'EVERY FRIDAY NIGHT', '#c9342b', '#5e130e'], ['BOLTBREAKERS', 'PLAY IT NOW', '#d8801f', '#5a3009'], ['VX RACING', 'WORKS TEAM', '#dfe2e7', '#9aa3b1']].forEach(([t, sub, a, z], i) => box('b' + i, a, (w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, a); q.addColorStop(1, z); g.fillStyle = q; g.fillRect(0, 0, w, h); alpha(.12, () => { for (let k = 0; k < 6; k++) poly('#fff', [k * 60 - 60, h], [k * 60 - 30, h], [k * 60 + 40, 0], [k * 60 + 10, 0]); }); const col = i === 3 ? '#15181d' : '#fff'; text(t, w / 2, h * .46, 44, w * .84, col); text(sub, w / 2, h * .77, 15, w * .8, col, '', PLAIN); g.strokeStyle = 'rgba(10,12,16,.8)'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); }));
  // ---- trackside boards
  [['VERGENT', '#1f6fe5', '#fff'], ['APEX RIOT', '#eceef0', '#15181d'], ['VX RACING', '#15181d', '#fff']].forEach(([t, bg, col], i) => box('a' + i, bg, (w, h) => { const two = ['#1450ad', '#c9342b', '#1f6fe5'][i]; for (const x of [0, w]) { const d = x ? -1 : 1; poly(two, [x, 0], [x + d * 34, 0], [x + d * 18, h], [x, h]); poly(two, [x + d * 42, 0], [x + d * 50, 0], [x + d * 34, h], [x + d * 26, h]); } text(t, w * .32, h * .55, 32, 180, col); text(t, w * .69, h * .55, 32, 180, col); }));
  box('chev', '#15181d', (w, h) => { for (let k = 0; k < 3; k++) { const x = 12 + k * 38; poly('#f2c230', [x, 4], [x + 13, 4], [x + 30, h / 2], [x + 13, h - 4], [x, h - 4], [x + 17, h / 2]); } });
  for (let i = 1; i < 4; i++) box('m' + i, '#f1f2f0', (w, h) => { text(i * 50 + '', w / 2, h * .55, 32, 54, '#15181d', '900 '); g.fillStyle = '#c9342b'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); });
  // ---- number plate
  box('modded', '#f4f4f0', (w, h) => { g.fillStyle = '#1b4fb0'; g.fillRect(0, 0, 14, h); text('VX', 7, h * .74, 9, 12, '#fff', '900 ', PLAIN); g.strokeStyle = '#15181d'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); text('MODDED', w / 2 + 6, h * .55, 32, 160, '#15181d', '900 '); });
  // ---- flags
  box('g0', '#fff', () => checks(0, 0, 8, 5, 16)); for (const [i, a, b2, t] of [[1, '#1f6fe5', '#fff', 'VX'], [2, '#c9342b', '#fff', 'VX'], [3, '#f3f4f2', '#1f6fe5', 'VX']]) box('g' + i, a, (w, h) => { poly(i === 3 ? '#1f6fe5' : '#0f1319', [0, h], [w * .42, h], [w * .62, 0], [w * .52, 0], [w * .3, h * .9]); alpha(.95, () => text(t, w / 2, h * .53, 50, 100, b2, 'italic 900 ', FACE, i === 3 ? '#fff' : '#0f1319', 7)); });

  // ---- recoloured by the ride's paint, like the first sheet: red paint, green accent, blue white, black dark
  const P = '#f00', A = '#0f0', W = '#00f', K = '#000';
  box('kry', K, (w, h) => { poly(A, [0, h], [0, h - 9], [w, h - 9], [w, h]); poly(A, [0, 0], [w, 0], [w, 5], [0, 5]); text('KRYZIXS', w / 2, h * .52, 78, w * .9, W); });
  { const [x, y, w, h] = R.tyre2; g.save(); g.beginPath(); g.rect(x, y, w, h); g.fillStyle = K; g.fill(); g.clip(); g.globalAlpha = .5; text('VERGENT', x + 190, y + h / 2, 42, 300, W); text('SUPERCORSA', x + 560, y + h / 2, 30, 240, W); text('VX', x + 850, y + h / 2, 42, 120, W); g.restore(); }
  box('gp', P, (w, h) => { poly(K, [0, h], [0, h * .72], [w * .40, h * .52], [w, h * .80], [w, h]); poly(W, [0, h * .66], [w * .40, h * .44], [w, h * .73], [w, h * .80], [w * .40, h * .53], [0, h * .75]); poly(A, [w * .05, h], [w * .42, h * .64], [w * .95, h * .92], [w * .8, h * .92], [w * .43, h * .73], [w * .2, h]); poly(K, [w * .62, 0], [w * .72, 0], [w * .96, h * .6], [w * .9, h * .58]); poly(W, [w * .74, 0], [w * .77, 0], [w * .98, h * .52], [w * .96, h * .56]); });
  ['HORNET RR', 'CORSA V4'].forEach((t, i) => box('n' + i, P, (w, h) => text(t, w / 2, h * .54, 58, w * .92, W, 'italic 900 ', FACE, K, 9)));
  return c;
}

/* ---------- pieces. Every one takes the mesher already placed at its spot. ---------- */
const FACE = { 'z+': [[1, 0], [0, 1]], 'z-': [[-1, 0], [0, -1]], 'x+': [[0, -1], [1, 0]], 'x-': [[0, 1], [-1, 0]] }; // reading direction and outward normal, in x and z
/** An upright printed rectangle, centred at x,y,z and reading correctly from the named side. */
function print(b, name, x, y, z, w, h, face, lit = 0, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const [[rx, rz], [nx, nz]] = FACE[face], p = (i, j) => b.v([x + rx * w * (i - .5), y + h * (.5 - j), z + rz * w * (i - .5)], nx, 0, nz, uv(name, i ? u1 : u0, j ? v1 : v0, lit), M_PRINT);
  p(0, 0); p(1, 0); p(1, 1); p(0, 0); p(1, 1); p(0, 1);
}
/** Cloth on a pole: starts at x,y(top),z and flies along ang. Printed on both sides, moved by the wind in the shader. */
function cloth(b, name, x, y, z, w, h, ang, n = 5, shape) {
  const c = Math.cos(ang), s = Math.sin(ang), rows = shape ? 5 : 1;
  for (const d of [-1, 1]) for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) for (const [a, e] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const u = (i + a) / n, v = (j + e) / rows, k = u * (shape ? shape(v) : 1); b.v([x + c * w * k - s * d * .12, y - h * v, z + s * w * k + c * d * .12], -s * d, 0, c * d, uv(name, d > 0 ? k : 1 - k, v, u * Math.min(1, w / 26)), M_FLAG); }
}
const POLE = [.60, .62, .65], INK = [.075, .083, .10], WHITE = [.90, .91, .92];
/** A flag on a proper pole with a finial. */
function flag(b, name, H = 46, w = 26, ang = 0, n = 5) { b.beam([0, -4, 0], [0, H, 0], .55, .55, POLE, M_CLEAN, .7); b.box(0, H + .5, 0, .8, .8, .8, [.8, .66, .32], M_CLEAN); cloth(b, name, 0, H - .8, 0, w, w * .6, ang, n); }
/** Small course marker for open dirt. */
function marker(b, name, ang) { b.beam([0, -2, 0], [0, 17, 0], .32, .32, WHITE, M_CLEAN); cloth(b, name, 0, 16.6, 0, 8.6, 5.4, ang, 2); }
/** Feather banner: a tall curved sail on a sprung pole with a weighted foot. */
function feather(b, name, H = 40, ang = 0) {
  b.box(0, .8, 0, 3, .8, 3, INK, M_CLEAN); b.beam([0, 0, 0], [0, H, 0], .45, .45, [.2, .21, .23], M_CLEAN, .6); cloth(b, name, 0, H, 0, H * .27, H * .82, ang, 2, v => v < .3 ? Math.sin(Math.max(.02, v / .3) * Math.PI / 2) : v > .9 ? 1 - (v - .9) * 1.4 : 1);
}
/** Sponsor board: printed face, framed, with feet behind. side: which z the track lies on. */
function board(b, name, w, h, y, side, lit) { b.box(0, y, side * -.7, w / 2, h / 2 + .4, .5, INK, M_CLEAN); print(b, name, 0, y, side * .02, w, h, side > 0 ? 'z+' : 'z-', lit); for (const k of [-.4, .4]) b.beam([w * k, y, side * -1], [w * k, -6, side * -5], .5, .5, INK, M_CLEAN); }
/** Truss between two points: four chords and zig-zag webbing. */
function truss(b, p, q, r, n, col) {
  const along = Math.abs(q[1] - p[1]) > 1, off = along ? [[-r, 0, -r], [r, 0, -r], [r, 0, r], [-r, 0, r]] : [[-r, -r, 0], [r, -r, 0], [r, r, 0], [-r, r, 0]], at = (k, o) => [lerp(p[0], q[0], k) + o[0], lerp(p[1], q[1], k) + o[1], lerp(p[2], q[2], k) + o[2]];
  for (const o of off) b.beam(at(0, o), at(1, o), .5, .5, col, M_CLEAN); for (let i = 0; i < n; i++) for (const f of [0, 2]) b.beam(at(i / n, off[f + (i & 1)]), at((i + 1) / n, off[f + 1 - (i & 1)]), .28, .28, col, M_CLEAN);
}
/** Start arch: truss legs, a printed header on both faces and the start lights. */
function gantry(b, w, dark) {
  const col = dark ? [.34, .36, .40] : [.70, .72, .75], lit = dark ? .85 : .1;
  for (const s of [-1, 1]) { truss(b, [0, 0, s * w], [0, 92, s * w], 3, 7, col); b.box(0, 2.5, s * w, 7, 4, 7, INK, M_CLEAN); print(b, 'f0', 3.7, 40, s * w, 12, 48, 'x+', lit * .8); print(b, 'f0', -3.7, 40, s * w, 12, 48, 'x-', lit * .8); }
  b.box(0, 80, 0, 2.6, 11.5, w - 3, INK, M_CLEAN); for (const f of ['x+', 'x-']) print(b, 'gantry', f === 'x+' ? 2.8 : -2.8, 80, 0, 2 * w - 8, 21, f, lit); truss(b, [0, 94, -w], [0, 94, w], 2, 14, col);
  b.box(-1, 64.5, 0, 1.6, 4, 23, INK, M_CLEAN); for (let k = -2; k <= 2; k++) b.box(-2.8, 64.5, k * 8.6, .3, 2.7, 2.7, [.75, .07, .05], M_LIT);
}
/** Banner bridge over the track. */
function bridge(b, w, name, dark) {
  const col = dark ? [.22, .24, .28] : [.86, .87, .89], lit = dark ? .8 : .1; for (const s of [-1, 1]) { b.box(0, 34, s * w, 4, 40, 4, col, M_CLEAN); b.box(0, 3, s * w, 7, 5, 7, INK, M_CLEAN); }
  b.box(0, 80, 0, 5, 11, w + 6, col, M_CLEAN); b.box(0, 91.6, 0, 5.6, .8, w + 6.6, INK, M_CLEAN); b.box(0, 68.6, 0, 5.6, .8, w + 6.6, INK, M_CLEAN); for (const f of ['x+', 'x-']) for (const k of [-.5, .5]) print(b, name, f === 'x+' ? 5.2 : -5.2, 80, k * w, w * .98, 17, f, lit);
}
/** One bay of grandstand; the track lies towards -z times s. */
function stand(b, s, dark) {
  const wall = dark ? [.20, .22, .27] : [.66, .68, .71], lit = dark ? .22 : 0, face = s > 0 ? 'z-' : 'z+';
  for (let r = 0; r < 7; r++) { const z = s * (-42 + r * 12), h = 8 + r * 7.5; b.box(0, h / 2, z, 86, h / 2, 6, shade(wall, r & 1 ? .92 : 1), M_CLEAN); const a = (r * 37 % 20) / 100; for (const k of [-1, 1]) print(b, 'crowd', k * 42, h + 5.6, z + s * 1.5, 84, 11.4, face, lit, a, a + .8, r & 1 ? .5 : 0, r & 1 ? 1 : .5); }
  b.box(0, 4, s * -49.5, 86, 9, .8, INK, M_CLEAN); for (const k of [-1, 1]) print(b, k > 0 ? 'a0' : 'a2', k * 43, 5, s * -50.5, 84, 7, face, dark ? .7 : 0);
  for (const c of [-85, 0, 85]) { b.beam([c, 0, s * 38], [c, 94, s * 38], 1.6, 1.6, INK, M_CLEAN); b.beam([c, 72, s * 38], [c, 92, s * -20], 1, 1, INK, M_CLEAN); } b.box(0, 34, s * 37, 86, 34, .8, shade(wall, .8), M_CLEAN);
  const y = z => 93 + z * .06, A = [-88, y(-48), s * -48], B = [88, y(-48), s * -48], C = [88, y(-48) - 6, s * 44], D = [-88, y(-48) - 6, s * 44], up = p => [p[0], p[1] + 2.4, p[2]]; b.quad(A, B, C, D, dark ? [.16, .18, .22] : [.60, .62, .66], M_CLEAN); b.quad(up(A), up(B), up(C), up(D), dark ? [.24, .26, .31] : WHITE, M_CLEAN); b.quad(A, B, up(B), up(A), INK, M_CLEAN); b.quad(C, D, up(D), up(C), INK, M_CLEAN); b.quad(A, D, up(D), up(A), INK, M_CLEAN); b.quad(B, C, up(C), up(B), INK, M_CLEAN);
}
/** One pit garage with the box above it; s as for the stand. */
function pit(b, s, n, dark) {
  const wall = dark ? [.21, .23, .28] : [.80, .82, .84], z = -30.2 * s, f = s > 0 ? 'z-' : 'z+'; b.box(0, 20, 0, 64, 25, 30, wall, M_CLEAN); b.box(0, 46.5, -4 * s, 64, 1.6, 38, INK, M_CLEAN); b.box(0, 25.5, -3 * s, 64, 1, 34, shade(wall, .7), M_CLEAN);
  for (const c of [-43, 0, 43]) { b.box(c, 10, z, 18, 11.5, .4, [.05, .055, .065], M_CLEAN); b.box(c, 19, z - .5 * s, 18, 2.4, .5, [.45, .47, .5], M_CLEAN); if (dark) b.box(c, 8, z - .6 * s, 15, 7.5, .2, [.30, .27, .21], M_LIT); b.box(c, 35.5, z, 19.5, 6.8, .4, dark ? [.46, .42, .34] : [.10, .14, .19], dark ? M_LIT : M_GLASS); for (const k of [-6.5, 6.5]) b.box(c + k, 35.5, z - .4 * s, .4, 6.8, .3, INK, M_CLEAN); }
  print(b, 'a' + n % 3, 0, 46.4, -42.2 * s, 126, 5.4, f, dark ? .8 : 0); b.box(0, 46.4, -42 * s, 64, 3, .1, INK, M_CLEAN); if (n % 2 === 0) { b.box(30, 51, 8, 9, 3.5, 6, [.45, .47, .5], M_CLEAN); }
}
/** Street lamp with a curved arm; the lamp hangs towards z times s. */
function lamp(b, s) { const c = [.16, .17, .20]; b.box(0, 1.5, 0, 1.8, 2.5, 1.8, c, M_CLEAN); b.beam([0, 0, 0], [0, 62, 0], .95, .95, c, M_CLEAN, .7); b.beam([0, 61, 0], [0, 69, s * 7], .6, .6, c, M_CLEAN); b.beam([0, 69, s * 7], [0, 71, s * 22], .55, .55, c, M_CLEAN); b.beam([0, 71, s * 20], [0, 70.6, s * 34], .7, 2.2, c, M_CLEAN); b.quad([-1.9, 69.7, s * 22], [1.9, 69.7, s * 22], [1.9, 69.6, s * 33.5], [-1.9, 69.6, s * 33.5], [1, .88, .68], M_LIT); b.quad([-2.3, 71.6, s * 21], [-2.3, 71.6, s * 34], [-2.3, 69.6, s * 34], [-2.3, 69.6, s * 21], [.95, .8, .58], M_LIT); b.quad([2.3, 71.6, s * 21], [2.3, 71.6, s * 34], [2.3, 69.6, s * 34], [2.3, 69.6, s * 21], [.95, .8, .58], M_LIT); }

/* ---------- the city ---------- */
const CELL = 11, TOPS = [[.14, .15, .19], [.17, .16, .17], [.12, .15, .20]];
/** Printed walls of a w by d by h tower, always a whole number of windows. */
function walls(b, x, y, z, w, d, h, name, rnd) {
  const rows = Math.max(1, Math.round(h / CELL)), ch = h / rows; for (const [f, len, ox, oz] of [['z+', w, 0, d / 2], ['z-', w, 0, -d / 2], ['x+', d, w / 2, 0], ['x-', d, -w / 2, 0]]) { const cols = Math.max(1, Math.round(len / CELL)), cw = len / cols, [[rx, rz]] = FACE[f];
    for (let r = 0, a = Math.floor(rnd() * 5); r < rows; a = 0) { const m = Math.min(rows - r, 8 - a); for (let c = 0, e = Math.floor(rnd() * 5); c < cols; e = 0) { const n = Math.min(cols - c, 8 - e), u = (c + n / 2) * cw - len / 2; print(b, name, x + ox + rx * u, y + h - (r + m / 2) * ch, z + oz + rz * u, n * cw, m * ch, f, .9, e / 8, (e + n) / 8, a / 8, (a + m) / 8); c += n; } r += m; } }
}
function tower(b, x, z, w, d, h, rnd, near, toward) {
  const name = 'f' + 'ABCD'[Math.floor(rnd() * 4)], roof = TOPS[Math.floor(rnd() * 3)]; w = Math.round(w / CELL) * CELL; d = Math.round(d / CELL) * CELL; let y = 0;
  const cap = (Y, a, c) => b.box(x, Y + .6, z, a / 2 + .9, 1.1, c / 2 + .9, roof, M_CLEAN);
  if (near) { y = 15; for (const [f, len, ox, oz] of [['z+', w, 0, d / 2], ['z-', w, 0, -d / 2], ['x+', d, w / 2, 0], ['x-', d, -w / 2, 0]]) { const n = Math.max(1, Math.min(4, Math.round(len / 32))), k = Math.floor(rnd() * (9 - n)); print(b, 'shop', x + ox, 7.5, z + oz, len, 15, f, .9, k / 8, (k + n) / 8); } cap(15, w, d); y = 16; }
  const step = h > 190 && w > 55, h1 = Math.round((step ? h * .62 : h) / CELL) * CELL; walls(b, x, y, z, w, d, h1, name, rnd); y += h1; if (near) cap(y, w, d);
  if (step) { w = Math.round(w * .68 / CELL) * CELL; d = Math.round(d * .68 / CELL) * CELL; const h2 = Math.round(h * .38 / CELL) * CELL; walls(b, x, y, z, w, d, h2, name, rnd); y += h2; if (near) cap(y, w, d); }
  if (!near) { if (h > 330) { b.beam([x, y, z], [x, y + h * .2, z], 1.4, 1.4, [.3, .32, .36], M_CLEAN, .3); b.box(x, y + h * .2, z, 1.6, 1.6, 1.6, [.9, .12, .1], M_LIT); } return; }
  b.box(x - w * .2, y + 4, z + d * .15, w * .14, 4, d * .12, [.27, .29, .33], M_CLEAN); b.box(x + w * .22, y + 3, z - d * .2, w * .1, 3, d * .16, [.22, .24, .28], M_CLEAN);
  const r = rnd(); if (h > 210) { b.beam([x, y, z], [x, y + 46, z], .9, .9, [.4, .42, .46], M_CLEAN, .3); b.box(x, y + 46, z, 1, 1, 1, [.9, .12, .1], M_LIT); }
  else if (r < .17 && w > 40 && d > 40) { const len = toward[0] === 'z' ? w : d, W2 = Math.min(74, len * .9), [, [nx, nz]] = FACE[toward], ex = x + nx * (w / 2 - 4), ez = z + nz * (d / 2 - 4); print(b, 'b' + Math.floor(rnd() * 4), ex + nx * .8, y + 8 + W2 / 4, ez + nz * .8, W2, W2 / 2, toward, .85); b.box(ex, y + 8 + W2 / 4, ez, nx ? .6 : W2 / 2 + .8, W2 / 4 + .8, nx ? W2 / 2 + .8 : .6, INK, M_CLEAN); for (const k of [-.35, .35]) b.box(ex + (nx ? 0 : k * W2), y + 4, ez + (nx ? k * W2 : 0), .7, 5, .7, INK, M_CLEAN); }
  else if (r < .62) { b.cone(x, y + 7, z, 6, 11, 8, [.33, .25, .20], M_CLEAN, 6); b.cone(x, y + 18, z, 6.6, 4, 8, [.2, .19, .2], M_CLEAN); for (const [i, j] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) b.box(x + i, y + 3.5, z + j, .5, 4, .5, INK, M_CLEAN); }
  if (r > .55 && h1 > 70) { const [, [nx, nz]] = FACE[toward], q = Math.floor(rnd() * 4), k = rnd() < .5 ? -.32 : .32, H = 44, sx = x + nx * (w0(w, step) / 2 + 7.5) + (nx ? 0 : k * w), sz = z + nz * (w0(d, step) / 2 + 7.5) + (nx ? k * d : 0), Y = 26 + H / 2; b.box(sx, Y, sz, nx ? 6 : .7, H / 2 + .6, nx ? .7 : 6, INK, M_CLEAN); for (const f of nx ? ['z+', 'z-'] : ['x+', 'x-']) { const [, [px, pz]] = FACE[f]; print(b, 's' + q, sx + px * .85, Y, sz + pz * .85, 11, H, f, .95); } }
}
const w0 = (v, step) => step ? v / .68 : v;
/** Lay a street grid over an area and fill it. near(x,z): distance to the track; at(x,z,flat): the mesher there; free(x,z,r): room for a block. */
function city(o) {
  const { x0, x1, z0, z1, near, at, free, rnd, y = 0, far = 1500, S = 300 } = o, kerb = [.20, .21, .245], pave = [.155, .165, .195], line = [.42, .41, .36];
  const place = (cx, cz, s) => {
    const d = near(cx, cz), R = s * .71; if (d > far + 700) return; if (!free(cx, cz, R)) { if (s > 200) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) place(cx + i * s / 4, cz + j * s / 4, s / 2); return; }
    const L = s / 2 - (s > 200 ? 24 : 8), core = .55 + .45 * Math.sin(cx * .0016 + 1.1) * Math.cos(cz * .0021), H = lerp(66, 330, smooth(230, 1500, d)) * (.62 + .5 * core), dx = near(cx + 40, cz) - near(cx - 40, cz), dz = near(cx, cz + 40) - near(cx, cz - 40), toward = Math.abs(dx) > Math.abs(dz) ? dx > 0 ? 'x-' : 'x+' : dz > 0 ? 'z-' : 'z+';
    if (d > far) { if (rnd() < .62) { const b = at(cx, cz, 1); b.at(cx, y, cz); tower(b, 0, 0, 77 + rnd() * 80, 77 + rnd() * 70, H * (1 + rnd() * .8), rnd, 0, toward); b.at(0, 0, 0); } return; }
    const b = at(cx, cz), close = d < 820 ? 1 : 0; b.at(cx, y, cz);
    if (close) { b.box(0, 0, 0, L, 1.3, L, kerb, M_CLEAN); b.ground([-L + 2, 1.4, -L + 2], [-L + 2, 1.4, L - 2], [L - 2, 1.4, L - 2], [L - 2, 1.4, -L + 2], pave, M_CLEAN, [0, 1, 0]); if (s > 200) for (let k = -2; k <= 2; k++) { b.ground([k * 52 - 13, .25, s / 2 - .8], [k * 52 + 13, .25, s / 2 - .8], [k * 52 + 13, .25, s / 2 + .8], [k * 52 - 13, .25, s / 2 + .8], line, M_CLEAN, [0, 1, 0]); b.ground([s / 2 - .8, .25, k * 52 - 13], [s / 2 + .8, .25, k * 52 - 13], [s / 2 + .8, .25, k * 52 + 13], [s / 2 - .8, .25, k * 52 + 13], line, M_CLEAN, [0, 1, 0]); }
      if (s > 200) { b.beam([L - 4, 0, L - 4], [L - 4, 40, L - 4], .7, .7, INK, M_CLEAN); b.box(L - 4, 41, L - 4, 2.2, 1.3, 2.2, [1, .84, .6], M_LIT); } }
    const I = L - 12, r = rnd(), hh = () => H * (.72 + rnd() * .62);
    if (s < 200) tower(b, 0, 0, I * 1.9, I * 1.9, Math.min(120, hh()), rnd, close, toward);
    else if (r < .24) tower(b, 0, 0, 121 + rnd() * 50, 121 + rnd() * 50, hh() * 1.25, rnd, close, toward);
    else if (r < .62) { const a = 88 + rnd() * 22; for (const k of [-1, 1]) tower(b, k * I / 2, 0, a, I * 1.8, hh(), rnd, close, toward); }
    else for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tower(b, i * I / 2, j * I / 2, 77 + rnd() * 26, 77 + rnd() * 26, hh(), rnd, close, toward);
    b.at(0, 0, 0); };
  for (let x = x0; x <= x1; x += S) for (let z = z0; z <= z1; z += S) place(x, z, S);
}
VX.Scene = { R, uv, print, cloth, flag, marker, feather, board, gantry, bridge, stand, pit, lamp, city, tower,
  texture(gl) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.cv || (this.cv = draw())); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.activeTexture(gl.TEXTURE0); return t; } };
})();
