/* vx-cars.js - VergentX rides: every car and bike model, wheels, and the per-car look
   (paint, accent, rims, livery, spoiler, body kit, race number). Loaded after race.html's
   engine script and before boot, so it replaces VEHICLE_ART before the renderer builds meshes. */
(() => {
'use strict';
const INK = [.025, .028, .035], CARBON = [.075, .08, .09], WELL = [.018, .019, .022], RUB = [.035, .037, .042], CHROME = [.86, .88, .9],
  GLASS = [.05, .07, .1], LAMP = [1, .95, .84], RED = [1, .03, .02], AMBER = [1, .5, .04], WHITE = [1, 1, 1], ALU = [.6, .62, .66], TI = [.55, .5, .62];
const sm = t => t * t * (3 - 2 * t);
const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mulv = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ---------- geometry helpers ---------- */
/** Smooth surface through a grid of points; colAt(i, j) gives [colour, material] for each quad. */
function surf(b, rows, colAt) {
  const R = rows.length, C = rows[0].length, N = [];
  for (let i = 0; i < R; i++) { N[i] = []; for (let j = 0; j < C; j++) {
    const a = rows[Math.max(0, i - 1)][j], c = rows[Math.min(R - 1, i + 1)][j], d = rows[i][Math.max(0, j - 1)], e = rows[i][Math.min(C - 1, j + 1)];
    let n = cross(sub(c, a), sub(e, d)); if (Math.hypot(n[0], n[1], n[2]) < 1e-6) n = [0, 1, 0]; N[i][j] = norm(n); } }
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const q = colAt(i, j); if (!q) continue;
    for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const n = N[i + a][j + c]; b.v(rows[i + a][j + c], n[0], n[1], n[2], q[0], q[1]); } }
}
/** Resample key stations (first value is the position) with a Catmull-Rom spline. */
function resample(keys, step) {
  const out = [], K = keys.length;
  for (let i = 0; i < K - 1; i++) { const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(K - 1, i + 2)], n = Math.max(1, Math.ceil(Math.abs(p2[0] - p1[0]) / step));
    for (let s = 0; s < n; s++) out.push(p1.map((_, c) => cr(p0[c], p1[c], p2[c], p3[c], s / n))); }
  out.push(keys[K - 1].slice()); return out;
}
/** Fan cap over a ring of points. */
function cap(b, ring, centre, col, m) { for (let j = 0; j < ring.length - 1; j++) b.tri(ring[j], ring[j + 1], centre, col, m); }
/** Flat disc of radius r at p facing n. */
function disc(b, p, n, r, col, m, seg = 14, r0 = 0) {
  n = norm(n); const u = norm(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0])), v = cross(n, u);
  for (let i = 0; i < seg; i++) { const a = i / seg * TAU, c = (i + 1) / seg * TAU, P = (k, rr) => add(p, add(mulv(u, Math.cos(k) * rr), mulv(v, Math.sin(k) * rr)));
    if (r0) b.quad(P(a, r0), P(a, r), P(c, r), P(c, r0), col, m); else b.tri(p, P(a, r), P(c, r), col, m); }
}
/** Round tube from p to q (radius r, or r0 -> r1), open ends capped. */
function pipe(b, p, q, r, col, m, seg = 10, r1 = r, capCol) {
  const d = norm(sub(q, p)), u = norm(Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])), v = cross(d, u), rows = [];
  for (const [e, rr] of [[p, r], [q, r1]]) { const row = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; row.push(add(e, add(mulv(u, Math.cos(a) * rr), mulv(v, Math.sin(a) * rr)))); } rows.push(row); }
  surf(b, rows, () => [col, m]);
  if (capCol !== false) { disc(b, q, d, r1, capCol || col, capCol ? 0 : m, seg); disc(b, p, mulv(d, -1), r, col, m, seg); }
}
/** Superellipse tube lofted through stations [x, halfWidth, yBottom, yTop] (bike fairings, tanks, bodies). */
function tube(b, keys, col, m, opt = {}) {
  const S = resample(keys, opt.step || 0.6), n = opt.n || 16, e = opt.e || 2.6, rows = [];
  const ring = ([x, hw, yb, yt]) => { const r = [], cy = (yb + yt) / 2, ry = (yt - yb) / 2; for (let k = 0; k <= n; k++) { const a = k / n * TAU - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    r.push([x, cy + ry * Math.sign(s) * Math.pow(Math.abs(s), 2 / e), hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / e) + (opt.z || 0)]); } return r; };
  for (const s of S) rows.push(ring(s));
  surf(b, rows, opt.colAt ? (i, j) => opt.colAt(i, j, S[i], rows) : () => [col, m]);
  if (!opt.open) for (const i of [0, rows.length - 1]) { const s = S[i]; cap(b, rows[i], [s[0] + (i ? -0.25 : 0.25), (s[2] + s[3]) / 2, opt.z || 0], opt.capCol || col, opt.capCol ? 0 : m); }
  return { S, rows, n,
    /** point on the surface at station x, angle a (0 = bottom, 0.25 = right side, 0.5 = top), lifted by off */
    pt(x, a, off = 0) { let i = 0; while (i < S.length - 2 && S[i + 1][0] > x) i++; const A = S[i], B = S[i + 1], t = clamp((A[0] - x) / ((A[0] - B[0]) || 1), 0, 1), s = A.map((v, c) => lerp(v, B[c], t));
      const [, hw, yb, yt] = s, cy = (yb + yt) / 2, ry = (yt - yb) / 2, ang = a * TAU - Math.PI / 2, c = Math.cos(ang), si = Math.sin(ang);
      const p = [x, cy + ry * Math.sign(si) * Math.pow(Math.abs(si), 2 / e), hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / e) + (opt.z || 0)], nn = norm([0, (p[1] - cy) / (ry * ry || 1), (p[2] - (opt.z || 0)) / (hw * hw || 1)]);
      return add(p, mulv(nn, off)); } };
}
/** Strip of quads following a surface: f(x, t) -> point, for x from x0 to x1 and t from t0 to t1 (numbers or functions of x). */
function strip(b, f, x0, x1, t0, t1, col, m, step = 0.5, skip) {
  const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / step)), T = (t, x) => typeof t === 'function' ? t(x) : t, rows = [];
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), a = T(t0, x), c = T(t1, x), row = []; for (let k = 0; k <= 2; k++) row.push(f(x, lerp(a, c, k / 2))); rows.push(row); }
  surf(b, rows, (i) => skip && skip(lerp(x0, x1, (i + 0.5) / n)) ? null : [col, m]);
}
/** Seven-segment race number on a plane at p (u = right, v = up), height h. */
function digits(b, num, p, u, v, h, col, m) {
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd'], s = String(num), w = h * 0.5, gap = w * 1.45, t = h * 0.13;
  const P = (x, y) => add(p, add(mulv(u, x), mulv(v, y)));
  [...s].forEach((ch, k) => { const ox = (k - (s.length - 1) / 2) * gap, d = SEG[+ch] || '';
    const L = { a: [[-w / 2, h / 2], [w / 2, h / 2]], b: [[w / 2, h / 2], [w / 2, 0]], c: [[w / 2, 0], [w / 2, -h / 2]], d: [[-w / 2, -h / 2], [w / 2, -h / 2]], e: [[-w / 2, 0], [-w / 2, -h / 2]], f: [[-w / 2, h / 2], [-w / 2, 0]], g: [[-w / 2, 0], [w / 2, 0]] };
    for (const sgm of d) { const [[x1, y1], [x2, y2]] = L[sgm], horiz = y1 === y2, A = P(ox + x1 - (horiz ? t / 2 : t / 2), y1 + (horiz ? t / 2 : t / 2)), B = P(ox + x2 + (horiz ? t / 2 : t / 2), y1 + (horiz ? t / 2 : t / 2)), C = P(ox + x2 + t / 2, y2 - t / 2), D = P(ox + x1 - t / 2, y2 - t / 2);
      if (horiz) b.quad(P(ox + x1 - t / 2, y1 + t / 2), P(ox + x2 + t / 2, y1 + t / 2), P(ox + x2 + t / 2, y1 - t / 2), P(ox + x1 - t / 2, y1 - t / 2), col, m);
      else b.quad(P(ox + x1 - t / 2, y1 + t / 2), P(ox + x1 + t / 2, y1 + t / 2), P(ox + x1 + t / 2, y2 - t / 2), P(ox + x1 - t / 2, y2 - t / 2), col, m); void A; void B; void C; void D; } });
}

/* ---------- car body ---------- */
/** Body from key stations [x, w, floor, sill, shoulder, deck] with real wheel arches cut around the axles. */
function carBody(spec, look) {
  const kit = look.kit, wide = kit === 1, r = spec.r, tw = spec.tw + (wide ? 0.7 : 0), ty = spec.ty + (wide ? 0.15 : 0), ax = spec.ax;
  const S = resample(spec.st, 0.55).map(([x, w, fl, sill, sh, top]) => {
    let k = 0, a0 = ax[0]; for (const a of ax) { const d = Math.abs(x - a), kk = d < r + 0.95 ? 1 : d < r + 3.4 ? 1 - sm((d - r - 0.95) / 2.45) : 0; if (kk > k) { k = kk; a0 = a; } }
    const fw = tw + ty + 0.32 + (wide ? 0.35 : 0), W = Math.max(w, lerp(w, fw, k)), SH = Math.max(sh, lerp(sh, 2 * r + 0.75, k));
    return { x, w: W, fl, sill, sh: SH, top, sw: lerp(W * 0.965, tw - ty - 0.4, k), p: lerp(1, 3.2, k), k, ax: a0 };
  });
  const ring = s => { const { w, fl, sh, top, sw, p } = s, P = [[0, fl], [sw * 0.82, fl], [sw, fl + 0.45]];
    for (let k = 1; k <= 8; k++) { const u = k / 8; P.push([sw + (w - sw) * Math.pow(u, p) + 0.12 * Math.sin(Math.PI * u) * (1 - s.k), lerp(fl + 0.45, sh, u)]); }
    const up = top > sh ? top - sh : 0.3;
    P.push([w * 0.955, sh + 0.3 * up], [w * 0.84, Math.max(sh + 0.22, lerp(sh, top, 0.55))], [w * 0.62, lerp(sh, top, 0.86)], [w * 0.32, top], [0, top]); return P; };
  const rows = S.map(s => { const P = ring(s); return P.map(([z, y]) => [s.x, y, -z]).concat(P.slice(0, -1).reverse().map(([z, y]) => [s.x, y, z])); });
  const C = rows[0].length, body = { S, ring, rows, r, tw, ty, ax, F: S[0].x, R: S[S.length - 1].x };
  body.at = x => { let i = 0; while (i < S.length - 2 && S[i + 1].x > x) i++; const A = S[i], B = S[i + 1], t = clamp((A.x - x) / ((A.x - B.x) || 1), 0, 1), o = {}; for (const k in A) o[k] = typeof A[k] === 'number' ? lerp(A[k], B[k], t) : A[k]; o.x = x; return o; };
  /** surface point at x, ring position t (0 bottom centre .. 1 deck centre) on side s, pushed out by off */
  body.pt = (x, t, s = 1, off = 0.05) => { const st = body.at(x), P = ring(st), f = clamp(t, 0, 1) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), u = f - i, z = lerp(P[i][0], P[i + 1][0], u), y = lerp(P[i][1], P[i + 1][1], u);
    const dz = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dz, dy) || 1; let nz = dy / l, ny = -dz / l; if (nz * z + ny * (y - st.fl - 1) < 0) { nz = -nz; ny = -ny; }
    return [x, y + ny * off, (z + nz * off) * s]; };
  body.n = (x, t, s = 1) => norm(sub(body.pt(x, t, s, 0.5), body.pt(x, t, s, 0)));
  body.zAt = (x, y) => { const P = ring(body.at(x)); for (let i = 2; i < 13; i++) if (y >= P[i][1] && y <= P[i + 1][1]) return lerp(P[i][0], P[i + 1][0], (y - P[i][1]) / ((P[i + 1][1] - P[i][1]) || 1)); return body.at(x).w; };
  body.yAt = (x, z) => { const P = ring(body.at(x)); z = Math.abs(z); for (let i = 10; i < P.length - 1; i++) if (z <= P[i][0] && z >= P[i + 1][0]) return lerp(P[i][1], P[i + 1][1], (P[i][0] - z) / ((P[i][0] - P[i + 1][0]) || 1)); return body.at(x).top; };
  /** x of the nose (front = true) or tail surface at height y and side offset z */
  body.endX = (y, z, front) => { const list = front ? S : S.slice().reverse(); for (const s of list) { if (y < s.fl || y > Math.max(s.top, s.sh)) continue; const P = ring(s); let zz = 0; for (let i = 0; i < P.length - 1; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1]; if ((y - y0) * (y - y1) <= 0 && y0 !== y1) zz = Math.max(zz, lerp(z0, z1, (y - y0) / (y1 - y0))); } if (zz > Math.abs(z)) return s.x; } return front ? S[S.length - 1].x : S[0].x; };
  body.draw = b => surf(b, rows, (i, j) => {
    const s = S[i], q = rows[i][j], q2 = rows[i + 1][j + 1], y = (q[1] + q2[1]) / 2, z = Math.abs((q[2] + q2[2]) / 2), x = (q[0] + q2[0]) / 2;
    if (q[1] <= s.fl + 0.01 && rows[i][j + 1][1] <= s.fl + 0.01) return [INK, 0];
    const ri = j < 15 ? j + 1 : 30 - j; // upper ring index of this quad: 10 is the shoulder line
    if (s.k > 0 && ri <= 10 && z > s.sw - 0.3 && z < s.w - 0.12 && y < s.sh + 0.05 && Math.hypot(x - s.ax, y - r) < r + 0.58) return [WELL, 0];
    return [PAINT, M_PAINT]; });
  // nose and tail caps
  body.caps = b => { for (const i of [0, rows.length - 1]) { const s = S[i]; cap(b, rows[i], [s.x + (i ? -0.08 : 0.08), (s.fl + s.top) / 2, 0], PAINT, M_PAINT); } };
  // arch lips following each wheel opening
  body.lips = (b, col = PAINT, m = M_PAINT, thick = 0.2) => { for (const a of ax) { let prev = null; for (let i = 0; i <= 16; i++) { const ang = lerp(0.07, 0.93, i / 16) * Math.PI, x = a + Math.cos(ang) * (r + 0.62), y = r + Math.sin(ang) * (r + 0.62);
    for (const s of [-1, 1]) { const p = [x, y, (body.zAt(x, y) + 0.04) * s]; if (prev) b.beam(prev[s > 0 ? 1 : 0], p, thick, 0.3, col, m); }
    const pp = [[x, y, -(body.zAt(x, y) + 0.04)], [x, y, body.zAt(x, y) + 0.04]]; prev = pp; } } };
  return body;
}
/** Greenhouse from stations [x, baseHalfWidth, roofHalfWidth, roofHeight]; base sits on the body deck. */
function carCab(body, keys, roof) {
  const S = resample(keys, 0.5).map(([x, wb, wt, yt]) => ({ x, wb, wt, yb: body.yAt(x, wb) - 0.12, yt }));
  for (const s of S) s.yt = Math.max(s.yt, s.yb + 0.05);
  const ring = s => [[s.wb, s.yb], [lerp(s.wb, s.wt, 0.45) + (s.wb - s.wt) * 0.12, lerp(s.yb, s.yt, 0.5)], [s.wt, s.yt - (s.yt - s.yb) * 0.07], [s.wt * 0.55, s.yt - 0.04 * (s.yt - s.yb) * 0.3], [0, s.yt]];
  const rows = S.map(s => { const P = ring(s); return P.map(([z, y]) => [s.x, y, -z]).concat(P.slice(0, -1).reverse().map(([z, y]) => [s.x, y, z])); });
  const cab = { S, rows, roof };
  cab.at = x => { let i = 0; while (i < S.length - 2 && S[i + 1].x > x) i++; const A = S[i], B = S[i + 1], t = clamp((A.x - x) / ((A.x - B.x) || 1), 0, 1), o = {}; for (const k in A) o[k] = lerp(A[k], B[k], t); return o; };
  cab.pt = (x, t, s = 1, off = 0.05) => { const st = cab.at(x), P = ring(st), f = clamp(t, 0, 1) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), u = f - i;
    const z = lerp(P[i][0], P[i + 1][0], u), y = lerp(P[i][1], P[i + 1][1], u), dz = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dz, dy) || 1; let nz = dy / l, ny = -dz / l; if (ny < 0 && nz < 0) { nz = -nz; ny = -ny; } if (nz * z + ny * (y - st.yb) < 0) { nz = -nz; ny = -ny; }
    return [x, y + ny * off, (z + nz * off) * s]; };
  cab.draw = b => { surf(b, rows, (i, j) => { const x = (S[i].x + S[i + 1].x) / 2, band = j < 4 ? j : 7 - j; return band >= 2 && x <= roof[0] && x >= roof[1] ? [PAINT, M_PAINT] : [GLASS, M_GLASS]; }); };
  return cab;
}
/* ---------- car details ---------- */
function lamps(b, body, spec) {
  const { F, R } = body, L = spec.lights || {}, nose = body.at(F + 0), tail = body.at(R);
  // front
  const fy = L.fy || lerp(nose.fl, Math.max(nose.top, nose.sh), 0.72) + 0.2;
  for (const s of [-1, 1]) {
    if (L.front === 'round' || L.front === 'quad') {
      const zs = L.front === 'quad' ? [nose.w * 0.48, nose.w * 0.74] : [nose.w * 0.62];
      for (const z of zs) { const x = body.endX(fy, z, true); disc(b, [x + 0.08, fy, z * s], [1, 0.1, 0.18 * s], L.front === 'quad' ? 0.78 : 1.05, INK, 0, 16); disc(b, [x + 0.16, fy, z * s], [1, 0.1, 0.18 * s], L.front === 'quad' ? 0.6 : 0.82, LAMP, M_GLOW, 16); disc(b, [x + 0.2, fy, z * s], [1, 0.1, 0.18 * s], 0.22, CHROME, M_METAL, 10); }
    } else if (L.front === 'pod') {
      // nothing on the nose: the rally pod carries them
    } else { // slim swept lamps along the front of the fender
      const t0 = L.ft || 0.6, x1 = F - (L.fl || 3.6);
      strip(b, (x, t) => body.pt(x, t, s, 0.03), F - 0.15, x1, x => t0 - 0.05 + 0.04 * (F - x) / (F - x1), x => t0 + 0.1 + 0.05 * (F - x) / (F - x1), INK, 0, 0.3);
      strip(b, (x, t) => body.pt(x, t, s, 0.06), F - 0.35, x1 + 0.4, x => t0 + 0.02 + 0.04 * (F - x) / (F - x1), x => t0 + 0.075 + 0.05 * (F - x) / (F - x1), LAMP, M_GLOW, 0.3);
      strip(b, (x, t) => body.pt(x, t, s, 0.065), F - 0.3, x1 + 0.2, x => t0 - 0.025 + 0.04 * (F - x) / (F - x1), x => t0 - 0.005 + 0.04 * (F - x) / (F - x1), [.75, .92, 1], M_GLOW, 0.3);
    }
    b.box(body.endX(nose.fl + 1.6, nose.w * 0.86, true) + 0.1, nose.fl + 1.6, nose.w * 0.86 * s, 0.12, 0.18, 0.5, AMBER, M_GLOW);
  }
  // rear
  const ry = L.ry || lerp(tail.fl, tail.top, 0.78);
  const rx = z => body.endX(ry, z, false) - 0.06;
  if (L.rear === 'bar') { let prev = null; for (let i = 0; i <= 12; i++) { const z = lerp(-tail.w * 0.86, tail.w * 0.86, i / 12), p = [rx(z), ry, z]; if (prev) { b.beam(prev, p, 0.42, 0.22, INK); b.beam(add(prev, [-0.12, 0, 0]), add(p, [-0.12, 0, 0]), 0.2, 0.2, RED, M_GLOW); } prev = p; } }
  else for (const s of [-1, 1]) {
    if (L.rear === 'round') for (const z of [tail.w * 0.5, tail.w * 0.76]) { const x = rx(z); disc(b, [x - 0.05, ry, z * s], [-1, 0, 0.15 * s], 0.95, INK, 0, 14); disc(b, [x - 0.12, ry, z * s], [-1, 0, 0.15 * s], 0.74, RED, M_GLOW, 14); }
    else if (L.rear === 'slats') for (let k = 0; k < 3; k++) { const y = ry + 0.55 - k * 0.55, z0 = tail.w * 0.45, z1 = tail.w * 0.88; b.beam([rx(z0) - 0.1, y, z0 * s], [rx(z1) - 0.1, y, z1 * s], 0.14, 0.2, RED, M_GLOW); }
    else { const z0 = tail.w * 0.4, z1 = tail.w * 0.9; b.beam([rx(z0), ry, z0 * s], [rx(z1), ry + 0.15, z1 * s], 0.5, 0.25, INK); b.beam([rx(z0) - 0.12, ry, z0 * s], [rx(z1) - 0.12, ry + 0.15, z1 * s], 0.26, 0.2, RED, M_GLOW); }
    b.box(rx(tail.w * 0.55) - 0.05, ry - 0.9, tail.w * 0.55 * s, 0.1, 0.14, 0.4, [.95, .95, .95], M_GLOW);
  }
}
function carDetails(b, body, cab, spec, look) {
  const { F, R, ax, r } = body, nose = body.at(F), tail = body.at(R);
  // grille / intake with mesh bars
  const gy = nose.fl + 1.25, gx = body.endX(gy, 0, true);
  b.box(gx + 0.02, gy, 0, 0.3, 0.75, nose.w * (spec.grille || 0.5), INK);
  for (let k = -3; k <= 3; k++) b.box(gx + 0.12, gy, k * nose.w * (spec.grille || 0.5) / 3.6, 0.08, 0.62, 0.06, CARBON);
  // lower lip + undertray
  b.box(F - 0.6, nose.fl - 0.05, 0, 1.2, 0.14, nose.w * 0.85, CARBON);
  // plates
  b.box(body.endX(gy + 0.2, 0, true) + 0.15, gy + (spec.plateUp || 0), 0, 0.06, 0.55, 1.9, [.94, .94, .9]);
  const py = tail.fl + 1.7; b.box(body.endX(py, 0, false) - 0.12, py, 0, 0.06, 0.6, 2, [.94, .94, .9]); b.box(body.endX(py, 0, false) - 0.16, py, 0, 0.04, 0.25, 1.3, INK);
  // diffuser fins and exhausts
  const dx = body.endX(tail.fl + 0.6, 0, false);
  b.box(dx - 0.3, tail.fl + 0.4, 0, 1.0, 0.22, tail.w * 0.72, CARBON);
  for (let k = -2; k <= 2; k++) b.box(dx - 0.5, tail.fl + 0.75, k * tail.w * 0.22, 1.1, 0.42, 0.07, CARBON);
  const ex = spec.exhaust || [[0.55, 1]];
  for (const [zf, n] of ex) for (const s of (zf === 0 ? [1] : [-1, 1])) for (let k = 0; k < n; k++) { const z = (zf * tail.w + k * 1.15) * s, y = tail.fl + 0.95, x = body.endX(y, z, false);
    pipe(b, [x + 1.2, y, z], [x - 0.35, y, z], 0.46, CHROME, M_METAL, 12, 0.5, INK); }
  // sills / skirts and door cut lines
  const d0 = ax[0] - r - 1.6, d1 = ax[1] + r + 1.8, door = spec.door || [d0 - 1, lerp(d0, d1, 0.55)];
  for (const s of [-1, 1]) {
    strip(b, (x, t) => body.pt(x, t, s, 0.03), d0, d1, 0.13, 0.2, look.kit === 2 ? CARBON : INK, 0, 0.6);
    for (const xd of door) strip(b, (x, t) => body.pt(x, t, s, 0.035), xd, xd - 0.1, 0.2, 0.66, INK, 0, 0.1);
    strip(b, (x, t) => body.pt(x, t, s, 0.035), door[0], door[1], 0.655, 0.67, INK, 0, 0.5);
    // door handle
    const hp = body.pt(door[1] + 1.4, 0.6, s, 0.08); b.box(hp[0], hp[1], hp[2], 0.6, 0.1, 0.06, CHROME, M_METAL);
    // mirrors
    if (cab) { const mx = spec.mirror != null ? spec.mirror : cab.S[0].x - 2.2, base = cab.pt(mx, 0.05, s, 0); const arm = add(base, [0, 0.55, 0.9 * s]);
      b.beam(base, arm, 0.16, 0.2, INK); b.blob(arm[0] - 0.35, arm[1] + 0.25, arm[2] + 0.25 * s, 0.85, 0.48, PAINT, () => 0, 0, 8, M_PAINT); b.box(arm[0] - 1.05, arm[1] + 0.25, arm[2] + 0.25 * s, 0.05, 0.36, 0.62, GLASS, M_GLASS); }
  }
  // cabin interior: seats, dash, wheel (seen through the glass)
  if (cab && !spec.noInterior) { const cx = lerp(cab.roof[0], cab.roof[1], 0.62), y0 = body.at(cx).sh - 0.6;
    for (const s of [-1, 1]) { b.box(cx, y0 + 0.9, 2.6 * s, 1.5, 0.5, 1.5, [.06, .06, .07]); b.beam([cx - 1.2, y0 + 1.2, 2.6 * s], [cx - 1.9, y0 + 4.0, 2.6 * s], 0.5, 1.4, [.07, .07, .08]); b.box(cx - 0.6, y0 + 1.6, 2.6 * s, 0.2, 0.1, 1.2, [.7, .1, .08]); }
    let dxh = cab.S[0].x; while (dxh > cab.roof[1] && cab.at(dxh).yt < cab.at(dxh).yb + 2.2) dxh -= 0.25; dxh -= 0.9; const dy = cab.at(dxh).yb + 0.2;
    b.box(dxh, dy, 0, 0.9, 0.45, cab.at(dxh).wb * 0.88, [.05, .05, .06]);
    disc(b, [dxh - 1.3, dy + 0.6, -2.6], [-1, 0.45, 0], 0.95, [.03, .03, .03], 0, 12, 0.74);
  }
}
/* ---------- liveries, spoilers, kits ---------- */
function livery(b, body, cab, spec, look) {
  const { F, R, ax, r } = body, A = WHITE, between = [ax[0] - r - 1.3, ax[1] + r + 1.3], inWell = x => body.at(x).k > 0.02;
  const L = look.livery;
  if (L === 1) { // twin racing stripes over bonnet, roof and tail
    for (const [t0, t1] of [[0.95, 0.985]]) for (const s of [-1, 1]) {
      strip(b, (x, t) => body.pt(x, t, s, 0.04), F - 0.2, cab ? cab.S[0].x + 0.3 : R + 0.4, t0, t1, A, M_ACCENT, 0.5);
      if (cab) { strip(b, (x, t) => cab.pt(x, t, s, 0.04), cab.roof[0] - 0.1, cab.roof[1] + 0.1, 0.86, 0.95, A, M_ACCENT, 0.5); strip(b, (x, t) => body.pt(x, t, s, 0.04), cab.S[cab.S.length - 1].x - 0.2, R + 0.2, t0, t1, A, M_ACCENT, 0.5); }
    }
  } else if (L === 2) { // side flash, thick at the front, tapering back
    for (const s of [-1, 1]) strip(b, (x, t) => body.pt(x, t, s, 0.05), between[0], between[1],
      x => { const f = (between[0] - x) / (between[0] - between[1]); return lerp(0.36, 0.58, f) - lerp(0.12, 0.02, f); },
      x => { const f = (between[0] - x) / (between[0] - between[1]); return lerp(0.36, 0.58, f) + lerp(0.12, 0.02, f); }, A, M_ACCENT, 0.4);
  } else if (L === 3) { // two-tone lower body
    for (const s of [-1, 1]) strip(b, (x, t) => body.pt(x, t, s, 0.04), F - 0.1, R + 0.1, 0.2, 0.43, A, M_ACCENT, 0.45, x => inWell(x));
  } else if (L === 4) { // race number roundels on the doors and the bonnet + pinstripe
    const xd = lerp(between[0], between[1], 0.45);
    for (const s of [-1, 1]) { const p = body.pt(xd, 0.45, s, 0.06), n = body.n(xd, 0.45, s); disc(b, p, n, 2.1, [.95, .95, .93], 0, 24); const u = s > 0 ? [1, 0, 0] : [-1, 0, 0], v = norm(cross(n, u)), vv = v[1] < 0 ? mulv(v, -1) : v;
      digits(b, look.num, add(p, mulv(n, 0.04)), u, vv, 2.4, INK, 0);
      strip(b, (x, t) => body.pt(x, t, s, 0.05), F - 1, R + 1, 0.64, 0.655, A, M_ACCENT, 0.5, x => inWell(x)); }
    const bx = lerp(F, ax[0], 0.4) - 2, bp = [bx, body.yAt(bx, 0) + 0.06, 0]; disc(b, bp, [0, 1, 0], 2.0, [.95, .95, .93], 0, 24); digits(b, look.num, add(bp, [0, 0.04, 0]), [0, 0, -1], [-1, 0, 0], 2.3, INK, 0);
  } else if (L === 5) { // bonnet + roof panel
    strip(b, (x, t) => body.pt(x, t, 1, 0.04), F - 0.3, cab ? cab.S[0].x + 0.2 : ax[0] - 4, 0.8, 1, A, M_ACCENT, 0.5); strip(b, (x, t) => body.pt(x, t, -1, 0.04), F - 0.3, cab ? cab.S[0].x + 0.2 : ax[0] - 4, 0.8, 1, A, M_ACCENT, 0.5);
    if (cab) for (const s of [-1, 1]) strip(b, (x, t) => cab.pt(x, t, s, 0.04), cab.roof[0] - 0.1, cab.roof[1] + 0.1, 0.55, 1, A, M_ACCENT, 0.5);
  } else if (L === 6) { // shard graphic
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x0 = lerp(between[0], between[1], k / 4), x1 = x0 - (between[0] - between[1]) / 4 * 0.7;
      strip(b, (x, t) => body.pt(x, t, s, 0.05), x0, x1, x => lerp(0.22, 0.5, (x0 - x) / (x0 - x1)), x => lerp(0.3, 0.62, (x0 - x) / (x0 - x1)), A, M_ACCENT, 0.3); }
  }
}
function aero(b, body, cab, spec, look) {
  const { F, R, ax, r } = body, tail = body.at(R + 1.2), ty = body.yAt(R + 1.2, 0), sp = look.spoiler, w = tail.w;
  if (sp === 1) { // lip on the tail edge
    const x = R + 1.0; b.beam([x, body.yAt(x, w * 0.8) + 0.2, -w * 0.8], [x, body.yAt(x, 0) + 0.32, 0], 0.18, 0.75, WHITE, M_ACCENT); b.beam([x, body.yAt(x, 0) + 0.32, 0], [x, body.yAt(x, w * 0.8) + 0.2, w * 0.8], 0.18, 0.75, WHITE, M_ACCENT);
  } else if (sp === 2) { // ducktail
    const x = R + 1.6; tube(b, [[x + 1.6, w * 0.82, ty - 0.1, ty + 0.1], [x, w * 0.86, ty - 0.1, ty + 0.75], [x - 1.2, w * 0.8, ty - 0.1, ty + 1.05]], PAINT, M_PAINT, { e: 5, n: 12, step: 0.6 });
  } else if (sp === 3 || sp === 4) { // GT wing (3) or swan-neck wing (4)
    const x = R + 2.4, h = ty + 3.4, half = w * 0.92;
    tube(b, [[x + 1.8, half, h - 0.05, h + 0.05], [x + 0.9, half, h - 0.28, h + 0.25], [x - 0.6, half, h - 0.22, h + 0.15], [x - 1.5, half, h - 0.02, h + 0.04]].map(([a, hw, y0, y1]) => [a, hw, y0, y1]), PAINT, M_PAINT, { e: 8, n: 12, step: 0.4 });
    b.box(x - 1.6, h + 0.25, 0, 0.12, 0.22, half * 0.98, WHITE, M_ACCENT);
    for (const s of [-1, 1]) { b.box(x, h - 0.2, half * s, 2.4, 1.1, 0.1, CARBON); b.box(x - 0.6, h - 0.1, (half + 0.05) * s, 1.4, 0.6, 0.06, WHITE, M_ACCENT);
      const z = w * 0.42 * s, base = [x + 0.6, body.yAt(x + 0.6, z) - 0.05, z];
      if (sp === 3) b.beam(base, [x + 0.2, h - 0.2, z], 0.16, 0.9, INK); else { b.beam(base, [x - 0.6, h + 0.9, z], 0.15, 0.6, INK); b.beam([x - 0.6, h + 0.9, z], [x - 0.2, h + 0.2, z], 0.15, 0.6, INK); } }
  }
  if (look.kit === 1) body.lips(b, CARBON, 0, 0.42);
  else body.lips(b);
  if (look.kit === 2) { // track aero: splitter, canards, dive planes, bigger diffuser
    const nose = body.at(F); b.box(F + 0.2, nose.fl - 0.12, 0, 1.4, 0.08, nose.w * 0.95, CARBON); b.box(F + 0.9, nose.fl - 0.04, 0, 0.1, 0.12, nose.w * 0.95, WHITE, M_ACCENT);
    for (const s of [-1, 1]) for (const k of [0, 1]) { const x = F - 1.6 - k * 1.3, z = body.zAt(x, nose.fl + 1.4 + k * 0.9); b.beam([x + 0.8, nose.fl + 1.3 + k * 0.9, z * s], [x - 0.8, nose.fl + 1.6 + k * 0.9, (z + 0.9) * s], 0.06, 0.45, CARBON); }
    const dx = body.endX(tail.fl + 0.5, 0, false); for (let k = -3; k <= 3; k++) b.beam([dx + 1.5, tail.fl + 0.05, k * w * 0.15], [dx - 1.4, tail.fl + 1.3, k * w * 0.15], 0.06, 0.5, CARBON);
  }
}
function buildCar(spec, look) {
  const b = new Mesher(16000), body = carBody(spec, look), cab = spec.cab ? carCab(body, spec.cab, spec.roof) : null;
  body.draw(b); body.caps(b); if (cab) cab.draw(b);
  lamps(b, body, spec); carDetails(b, body, cab, spec, look); livery(b, body, cab, spec, look); aero(b, body, cab, spec, look);
  if (spec.extra) spec.extra(b, body, cab, look);
  return { b, body };
}

/* ---------- the cars ---------- */
const CARS = {
  // Strix: mid-engine wedge, cab forward, side intakes and engine louvres
  0: { r: 3.3, tw: 8.5, ty: 1.5, ax: [12.2, -12], lights: { front: 'slim', rear: 'bar' }, exhaust: [[0, 2]], grille: 0.6,
    st: [[21.4, 5.8, 1.6, 2.1, 2.7, 3.0], [20.6, 7.6, 1.45, 2.1, 3.1, 3.5], [18.6, 8.6, 1.4, 2.2, 3.7, 4.2], [14, 9.0, 1.4, 2.3, 4.4, 4.9], [7, 9.2, 1.4, 2.4, 4.9, 5.4],
      [1, 9.5, 1.4, 2.5, 5.4, 5.9], [-6, 9.7, 1.5, 2.6, 5.9, 6.3], [-12, 9.8, 1.6, 2.7, 6.3, 6.6], [-17, 9.5, 1.7, 2.9, 6.4, 6.7], [-19.9, 8.8, 1.9, 3.1, 6.3, 6.5], [-20.7, 7.2, 2.2, 3.3, 5.8, 6.0]],
    cab: [[8.6, 7.2, 5.6, 0], [5, 7.8, 5.9, 8.1], [1.2, 8.0, 5.5, 9.6], [-3.6, 8.0, 5.4, 9.8], [-7.6, 7.8, 5.0, 9.1], [-11.6, 7.0, 4.3, 7.4], [-13.4, 6.6, 3.8, 6.9]], roof: [0.8, -8.0],
    extra(b, body, cab) { for (const s of [-1, 1]) { // side intakes behind the doors
        strip(b, (x, t) => body.pt(x, t, s, 0.02), -4.5, -8.4, x => lerp(0.36, 0.3, (-4.5 - x) / 3.9), 0.6, INK, 0, 0.4);
        for (let k = 0; k < 3; k++) strip(b, (x, t) => body.pt(x, t, s, 0.06), -5 - k * 1.1, -5.4 - k * 1.1, 0.34, 0.6, CARBON, 0, 0.2); }
      for (let k = 0; k < 6; k++) { const x = -9.4 - k * 0.75; b.box(x, body.yAt(x, 0) + 0.3 + (cab ? 0 : 0), 0, 0.12, 0.08, 3.4, INK); } } },
  // Corvane '68: long bonnet, round lamps, chrome bumpers, fastback
  1: { r: 3.3, tw: 8.4, ty: 1.5, ax: [12.4, -11.6], lights: { front: 'round', rear: 'round' }, exhaust: [[0.5, 1]], grille: 0.55, door: [3.2, -5.8],
    st: [[21.5, 6.6, 2.0, 2.6, 4.4, 4.8], [20.7, 8.1, 1.8, 2.7, 5.1, 5.6], [18, 8.8, 1.7, 2.8, 5.7, 6.2], [12, 9.0, 1.7, 2.9, 6.2, 6.5], [4, 8.9, 1.7, 2.9, 6.0, 6.4],
      [-4, 9.0, 1.7, 2.9, 6.0, 6.5], [-11, 9.2, 1.7, 3.0, 6.5, 6.9], [-17, 8.9, 1.8, 3.1, 6.5, 6.8], [-20.4, 8.0, 2.0, 3.3, 6.1, 6.4], [-21.1, 6.6, 2.3, 3.4, 5.5, 5.8]],
    cab: [[3.6, 7.8, 6.6, 0], [0.4, 8.1, 6.0, 10.5], [-5, 8.1, 6.0, 10.9], [-9.4, 8.0, 5.6, 10.2], [-14.6, 7.7, 5.2, 7.2], [-15.6, 7.6, 5.0, 6.8]], roof: [0.0, -9.4],
    extra(b, body) { const n = body.at(body.F), t = body.at(body.R);
      b.box(body.F + 0.15, n.fl + 0.9, 0, 0.45, 0.32, n.w * 0.98, CHROME, M_METAL); b.box(body.R - 0.15, t.fl + 0.9, 0, 0.45, 0.32, t.w * 0.98, CHROME, M_METAL);
      for (const s of [-1, 1]) { strip(b, (x, tt) => body.pt(x, tt, s, 0.06), 8, -9, 0.63, 0.645, CHROME, M_METAL, 0.6); }
      b.box(4.6, body.yAt(4.6, 0) + 0.15, 0, 3.6, 0.2, 1.3, PAINT, M_PAINT); } },
  // Halcyon GT: long bonnet, low roof, quad exhaust, side vents
  6: { r: 3.3, tw: 8.5, ty: 1.55, ax: [12.6, -11.8], lights: { front: 'slim', rear: 'twin' }, exhaust: [[0.38, 2]], grille: 0.62,
    st: [[21.7, 6.2, 1.6, 2.2, 3.4, 3.8], [20.7, 7.9, 1.5, 2.3, 4.0, 4.6], [17.5, 8.8, 1.4, 2.4, 4.8, 5.3], [10, 9.1, 1.4, 2.5, 5.3, 5.8], [2, 9.0, 1.4, 2.5, 5.4, 6.0],
      [-6, 9.3, 1.5, 2.6, 5.9, 6.5], [-12, 9.6, 1.6, 2.7, 6.5, 6.9], [-17.5, 9.2, 1.7, 2.9, 6.7, 7.1], [-20.4, 8.4, 1.9, 3.1, 6.8, 7.1], [-21.1, 7.0, 2.2, 3.3, 6.4, 6.7]],
    cab: [[4.6, 7.6, 6.1, 0], [0.8, 8.0, 5.6, 9.5], [-4, 8.0, 5.4, 10.0], [-8.5, 7.9, 5.2, 9.5], [-14.4, 7.5, 4.8, 7.3], [-15.8, 7.3, 4.6, 7.0]], roof: [0.3, -8.8],
    extra(b, body) { for (const s of [-1, 1]) { const x = 8.2; strip(b, (x2, t) => body.pt(x2, t, s, 0.03), x, x - 2.2, 0.38, 0.5, INK, 0, 0.3); for (let k = 0; k < 3; k++) strip(b, (x2, t) => body.pt(x2, t, s, 0.07), x - 0.3 - k * 0.7, x - 0.45 - k * 0.7, 0.38, 0.5, CHROME, M_METAL, 0.15); }
      for (const s of [-1, 1]) { const x = 15.5, z = 3.2 * s; b.beam([x, body.yAt(x, z) + 0.05, z], [x - 5, body.yAt(x - 5, z) + 0.05, z * 1.05], 0.06, 0.35, INK); } } },
  // Ironclad 454: square muscle, bonnet scoop, twin pipes each side
  7: { r: 3.5, tw: 8.6, ty: 1.75, ax: [12.2, -12], lights: { front: 'quad', rear: 'slats' }, exhaust: [[0.62, 1]], grille: 0.78, plateUp: -0.4,
    st: [[21.0, 8.0, 2.0, 2.8, 5.9, 6.3], [20.4, 8.9, 1.9, 2.9, 6.4, 6.9], [17, 9.3, 1.8, 3.0, 6.8, 7.3], [10, 9.4, 1.8, 3.0, 6.9, 7.5], [3, 9.4, 1.8, 3.0, 6.8, 7.3],
      [-6, 9.4, 1.8, 3.0, 6.8, 7.2], [-12, 9.6, 1.8, 3.1, 7.1, 7.5], [-18, 9.4, 1.9, 3.2, 7.1, 7.5], [-20.6, 9.0, 2.1, 3.3, 6.9, 7.3], [-21.1, 8.2, 2.3, 3.4, 6.5, 6.9]],
    cab: [[2.8, 8.2, 7.0, 0], [-0.8, 8.3, 6.4, 11.4], [-8, 8.3, 6.3, 11.6], [-11, 8.2, 6.0, 10.9], [-14.4, 8.0, 5.8, 7.6], [-15.1, 8.0, 5.8, 7.4]], roof: [-1.2, -10.4],
    extra(b, body) { const y = body.yAt(9, 0); tube(b, [[16, 1.4, y - 0.4, y + 0.2], [13.5, 1.9, y - 0.4, y + 1.2], [7, 2.1, y - 0.4, y + 1.5], [4, 2.0, y - 0.4, y + 0.3]], PAINT, M_PAINT, { e: 4, n: 14 });
      b.box(13.6, y + 0.6, 0, 0.1, 0.45, 1.5, INK); const n = body.at(body.F); b.box(body.F + 0.1, n.fl + 0.8, 0, 0.4, 0.35, n.w * 0.98, CHROME, M_METAL); } },
  // Brawler RX: tall rally hatch, lamp pod, roof scoop, mud flaps, big wing
  8: { r: 3.6, tw: 8.6, ty: 1.6, ax: [11.8, -11.8], lights: { front: 'slim', rear: 'twin' }, exhaust: [[0.5, 1]], grille: 0.66,
    st: [[20.1, 7.3, 2.4, 3.0, 5.5, 6.0], [19.4, 8.6, 2.3, 3.1, 6.1, 6.8], [16.5, 9.2, 2.2, 3.2, 6.8, 7.4], [10, 9.4, 2.2, 3.3, 7.3, 7.9], [2, 9.4, 2.2, 3.3, 7.3, 7.8],
      [-6, 9.5, 2.2, 3.3, 7.4, 7.9], [-12, 9.8, 2.3, 3.4, 7.8, 8.2], [-17, 9.6, 2.4, 3.5, 7.9, 8.3], [-19.6, 9.0, 2.5, 3.6, 7.9, 8.2], [-20.3, 8.2, 2.7, 3.7, 7.5, 7.9]],
    cab: [[7.4, 8.3, 7.6, 0], [2.6, 8.5, 7.0, 12.3], [-4, 8.5, 6.9, 12.9], [-12, 8.4, 6.8, 12.8], [-17.6, 8.2, 6.6, 12.0], [-19.4, 8.0, 6.4, 9.3]], roof: [2.2, -16.6],
    extra(b, body, cab) { const y = body.yAt(19, 0); b.box(20.3, y - 0.9, 0, 0.6, 0.9, 5.6, INK); for (const z of [-4.2, -1.4, 1.4, 4.2]) { disc(b, [20.95, y - 0.9, z], [1, 0, 0], 0.72, LAMP, M_GLOW, 14); disc(b, [20.92, y - 0.9, z], [1, 0, 0], 0.88, CHROME, M_METAL, 14, 0.72); }
      const ry = cab.at(-4).yt; b.box(-1.2, ry + 0.45, 0, 1.8, 0.45, 1.4, INK); b.box(0.5, ry + 0.45, 0, 0.1, 0.35, 1.2, CARBON);
      for (const s of [-1, 1]) { b.box(-15.6, 1.9, 8.6 * s, 0.12, 1.5, 1.5, [.9, .14, .1]); b.box(15.6, 1.9, 8.6 * s, 0.12, 1.3, 1.4, INK); }
      b.box(-17.8, cab.at(-17.6).yt + 0.3, 0, 1.6, 0.18, 7.6, PAINT, M_PAINT); for (const s of [-1, 1]) b.box(-17.8, cab.at(-17.6).yt - 0.2, 7.3 * s, 1.4, 0.7, 0.12, CARBON);
      b.box(4.5, body.yAt(4.5, 0) + 0.12, 0, 2.6, 0.18, 1.8, INK); } },
  // Pulse Aether: cab-forward EV teardrop, light bars, glass canopy
  10: { r: 3.3, tw: 8.5, ty: 1.5, ax: [12.3, -12], lights: { front: 'slim', rear: 'bar' }, exhaust: [], grille: 0.3,
    st: [[21.5, 5.8, 1.6, 2.1, 2.9, 3.2], [20.6, 7.7, 1.5, 2.2, 3.4, 3.9], [18, 8.7, 1.4, 2.3, 4.1, 4.6], [13, 9.1, 1.4, 2.4, 4.7, 5.2], [6, 9.1, 1.4, 2.4, 4.9, 5.4],
      [-2, 9.3, 1.4, 2.5, 5.3, 5.9], [-10, 9.7, 1.5, 2.6, 6.1, 6.5], [-16, 9.5, 1.6, 2.8, 6.4, 6.7], [-19.8, 8.9, 1.8, 3.0, 6.3, 6.5], [-20.7, 7.4, 2.1, 3.2, 5.9, 6.1]],
    cab: [[11.2, 7.5, 5.2, 0], [6, 8.0, 5.4, 8.5], [1, 8.1, 5.2, 9.5], [-4, 8.0, 5.0, 9.6], [-10, 7.6, 4.6, 8.5], [-16, 6.9, 3.5, 6.8], [-17.2, 6.6, 3.0, 6.5]], roof: [1.0, -5.6],
    extra(b, body) { const c = [.25, .95, 1]; for (const s of [-1, 1]) strip(b, (x, t) => body.pt(x, t, s, 0.05), 8, -8, 0.24, 0.255, c, M_GLOW, 0.8);
      const y = body.yAt(20.6, 0); let prev = null; for (let i = 0; i <= 10; i++) { const z = lerp(-6.2, 6.2, i / 10), p = [body.endX(y + 0.25, z, true) - 0.05, y + 0.25, z]; if (prev) b.beam(prev, p, 0.07, 0.12, c, M_GLOW); prev = p; } } }
};
// Downloaded bodies (see models/CREDITS.txt): the stations only guide liveries and race numbers.
CONFIG.vehicles.forEach((v, i) => { const s = { rx7: [6, 3.4], challenger: [7, 3.34], gtr: [7, 3.26], corvette: [6, 3.2], camaro: [7, 3.12], charger: [7, 2.95], f40: [6, 3.2], ae86: [6, 3.1], svj: [6, 3.25], lvn: [6, 0], m3: [6, 3.0], m4: [7, 3.16], urus: [7, 3.4] }[v.id]; if (v.id === 'lvn') CARS[i] = { ...CARS[6] }; else if (s) CARS[i] = { ...CARS[s[0]], r: s[1], tw: { ae86: 8, rx7: 7.65, camaro: 7.6, challenger: 7.75, gtr: 7.6, charger: 7.4, f40: 8.15, svj: 7.6, m3: 7.2, m4: 7.3, urus: 7.35 }[v.id] || 7.85, ty: { ae86: 1.15, rx7: 1.25, camaro: 1.4, gtr: 1.35, charger: 1.2, svj: 1.5, m3: 1.2, m4: 1.28, urus: 1.3 }[v.id] || 1.4, ax: [12.1, -12.1] }; });
/* r: wheel size, tw: how far out the wheels sit, both measured from each body's own arches */
for (const [id, r, tw] of [['supra', 3.05, 7.5], ['c12', 3.15, 6.65], ['huracan', 3.25, 7.75], ['sesto', 3.2, 7.7], ['countach', 2.95, 7.25], ['centenario', 3.25, 7.5], ['veneno', 3.1, 7.75], ['zonda', 3.1, 6.55], ['divo', 3.1, 6.95], ['veyron', 3.15, 7.55], ['gemera', 2.85, 7.25], ['regera', 3.1, 7.75], ['one1', 3.05, 7.5], ['agera', 3.06, 7.45], ['tuatara', 3.15, 7.45], ['venom', 2.95, 7.3], ['db5', 3.05, 6.4], ['etype', 3.1, 6.9], ['turbo', 3.2, 7.7], ['nsx', 2.95, 7.2], ['r34', 3.05, 6.5], ['cayman', 3.2, 7.1], ['lp500', 3.05, 7.95], ['r8', 3.05, 7.15], ['xj220', 3.05, 7.9], ['viperacr', 3.15, 7.6], ['gt3rs', 3.2, 7.6], ['db11', 3.1, 6.95], ['amggt', 3.15, 7.3], ['m570', 3.1, 7.2], ['turbos', 3.25, 7.9], ['taycan', 3.15, 6.8], ['p720', 3.1, 7.35]]) { const i = CONFIG.vehicles.findIndex(v => v.id === id); CARS[i] = { ...CARS[6], r, tw, ty: 1.4, ax: [12.1, -12.1] }; }
/* Dirt builds share the road car's downloaded body: a modest lift, all-terrain tyres, slim arches that follow the panels, and dust. */
/* The owner's car: the C7 body in solid gold. Gold belongs to this car alone. */
const PLATE_Y = 4.2, M_GOLD = 19, GOLD_CAR = 'vetted', GOLD = '#e09c36', isGolden = veh => CONFIG.vehicles[veh].id === GOLD_CAR;
{ const at = id => CONFIG.vehicles.findIndex(v => v.id === id); if (at(GOLD_CAR) >= 0) CARS[at(GOLD_CAR)] = { ...CARS[at('corvette')] }; }
/** Any other ride asking for a gold shade gets the nearest yellow or bronze instead. */
const noGold = h => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, d = mx - mn; if (!d || mx !== r || g < b) return h;
  const hue = 60 * (g - b) / d, sat = d / 255 / (1 - Math.abs(2 * l - 1)); if (hue < 35 || hue > 51 || sat < .42 || l < .25 || l > .53) return h; const k = hue < 43 ? 29 : 53, G = Math.round(b + d * k / 60); return '#' + (r << 16 | G << 8 | b).toString(16).padStart(6, '0'); };
/** Open-wheel racer: needle nose, side pods, halo, wings. */
function formulaCar(look) {
  const b = new Mesher(12000);
  const mono = tube(b, [[21, 0.9, 1.9, 2.6], [17, 1.6, 1.8, 3.6], [12, 2.4, 1.6, 4.4], [6, 3.0, 1.5, 5.2], [1.5, 3.2, 1.5, 6.4], [-2.5, 3.0, 1.5, 6.8], [-7, 2.8, 1.5, 6.0], [-13, 2.0, 1.6, 4.4], [-17.5, 1.3, 1.8, 3.2]], PAINT, M_PAINT, { e: 2.4, n: 18 });
  // side pods with undercut
  for (const s of [-1, 1]) tube(b, [[5.2, 1.2, 1.6, 4.2], [3.6, 2.0, 1.5, 5.0], [-1, 2.1, 1.5, 4.8], [-6, 1.6, 1.6, 3.8], [-11, 0.8, 1.7, 2.8]], PAINT, M_PAINT, { e: 3, n: 14, z: 4.6 * s, capCol: INK });
  // engine cover fin + airbox
  tube(b, [[-0.8, 0.9, 6.0, 9.2], [-3, 1.1, 6.0, 9.0], [-8, 0.5, 5.0, 7.2], [-14, 0.2, 3.6, 4.6]], PAINT, M_PAINT, { e: 2.2, n: 12 });
  disc(b, [-0.75, 8.2, 0], [1, 0, 0], 0.65, INK, 0, 12);
  // cockpit, driver helmet, halo
  b.box(2.6, 6.5, 0, 2.6, 0.2, 1.6, INK); b.blob(1.6, 7.6, 0, 1.6, 1.6, wardrobe(2), () => 0, 0, 12, M_FLAT); b.box(2.9, 7.65, 0, 0.35, 0.45, 1.0, GLASS, M_GLASS);
  b.beam([6.2, 6.6, 0], [4.6, 8.7, 0], 0.22, 0.22, CARBON); for (const s of [-1, 1]) { b.beam([4.6, 8.7, 0], [1.4, 9.0, 1.8 * s], 0.22, 0.22, CARBON); b.beam([1.4, 9.0, 1.8 * s], [-0.6, 7.0, 1.9 * s], 0.22, 0.22, CARBON); }
  // floor
  b.box(-2, 1.25, 0, 10.5, 0.14, 6.6, CARBON); for (const s of [-1, 1]) b.box(-2, 1.6, 6.6 * s, 10, 0.4, 0.08, WHITE, M_ACCENT);
  // front wing: main plane + flaps + endplates
  for (let k = 0; k < 3; k++) b.box(21.2 - k * 0.7, 1.4 + k * 0.4, 0, 0.75, 0.08, 9.4 - k * 0.3, k === 2 ? WHITE : CARBON, k === 2 ? M_ACCENT : 0);
  for (const s of [-1, 1]) b.box(20.6, 2.2, 9.5 * s, 1.6, 1.0, 0.08, PAINT, M_PAINT);
  // rear wing + DRS flap + endplates + beam wing
  b.box(-19.6, 9.2, 0, 1.4, 0.14, 6.8, CARBON); b.box(-20.8, 10.0, 0, 0.7, 0.1, 6.8, WHITE, M_ACCENT); b.box(-19.5, 4.6, 0, 0.8, 0.08, 5, CARBON);
  for (const s of [-1, 1]) { b.box(-19.8, 7.6, 6.9 * s, 1.8, 2.8, 0.1, PAINT, M_PAINT); b.beam([-16.4, 4.2, 0.6 * s], [-19.4, 9.1, 0.8 * s], 0.36, 0.14, CARBON); }
  b.box(-18.2, 4.2, 0, 0.2, 0.35, 0.4, RED, M_GLOW);
  // suspension arms to each wheel
  for (const s of [-1, 1]) for (const [x, w] of [[12.5, 1.6], [-12, 2.2]]) { for (const [y0, y1] of [[3.6, 3.9], [2.4, 2.8]]) { b.beam([x + 2.2, y0, w * s], [x, y1, 7.1 * s], 0.12, 0.24, CARBON); b.beam([x - 2.2, y0, w * s], [x, y1, 7.1 * s], 0.12, 0.24, CARBON); } }
  // mirrors and number
  for (const s of [-1, 1]) { b.beam([4.6, 5.4, 2.6 * s], [4.4, 6.2, 3.6 * s], 0.1, 0.1, CARBON); b.box(4.2, 6.35, 3.9 * s, 0.35, 0.3, 0.6, PAINT, M_PAINT); }
  if (look.livery) { for (const s of [-1, 1]) strip(b, (x, t) => mono.pt(x, t, 0.04), 17, -12, s > 0 ? 0.44 : 0.04, s > 0 ? 0.47 : 0.07, WHITE, M_ACCENT, 0.5);
    const p = mono.pt(14, 0.5, 0.05); disc(b, p, [0.15, 1, 0], 1.2, [.95, .95, .93], 0, 18); digits(b, look.num, add(p, [0, 0.04, 0]), [0, 0, -1], [-1, 0, 0], 1.4, INK, 0); }
  return { b };
}

/* ---------- bikes ---------- */
function gpBike(look, alt, imported, low) {
  const b = imported || new Mesher(14000), dark = [.06, .06, .07], both = f => { f(-1); f(1); };
  if (!imported) {
  const screen = look.spoiler, kit = look.kit;
  // fairing: nose over the front wheel, then wrapping down behind it
  const fair = tube(b, [[12.6, 0.4, 9.3, 9.9], [11.8, 1.6, 8.0, 10.9], [10, 2.3, 7.5, 11.8], [7.8, 2.7, 7.3, 11.8], [6.2, 2.8, 5.9, 11.4], [4.0, 2.75, 3.2, 10.6], [1.2, 2.5, 3.0, 9.8], [-0.8, 2.1, 3.6, 9.4]], PAINT, M_PAINT, { e: 2.7, n: 18, capCol: dark });
  // belly pan
  tube(b, [[4.4, 1.6, 2.2, 3.6], [0.5, 2.0, 2.1, 4.0], [-3.4, 1.4, 2.6, 4.2]], PAINT, M_PAINT, { e: 3, n: 12 });
  // tank, seat, tail
  tube(b, [[2.4, 2.0, 8.9, 11.3], [-0.6, 2.4, 8.8, 11.6], [-3.6, 2.1, 9.1, 11.0], [-4.8, 1.7, 9.3, 10.4]], PAINT, M_PAINT, { e: 2.4, n: 16 });
  b.box(-6, 10.5, 0, 1.6, 0.35, 1.5, dark);
  const tail = tube(b, [[-4.6, 1.7, 9.3, 10.4], [-7.6, 1.6, 9.8, 11.4], [-10.4, 1.1, 10.4, 11.9], [-12.8, 0.45, 11.0, 11.6]], PAINT, M_PAINT, { e: 2.6, n: 14 });
  b.box(-12.85, 11.15, 0, 0.12, 0.22, 0.5, RED, M_GLOW);
  // screen
  const sh = screen === 1 ? 1.4 : screen === 2 ? 0.7 : 0.9; b.outQuad([10.9, 11.5, -1.5], [10.9, 11.5, 1.5], [7.6, 11.8 + sh * 1.4, 1.0], [7.6, 11.8 + sh * 1.4, -1.0], [8, 10, 0], [8, 10, 0], GLASS, M_GLASS);
  if (screen === 2) tube(b, [[10.6, 1.3, 11.3, 11.7], [8.6, 1.4, 11.4, 13.1], [7.4, 1.1, 11.6, 13.0]], GLASS, M_GLASS, { e: 2.2, n: 12 });
  // headlights and intake
  both(s => { const p = fair.pt(11.6, s > 0 ? 0.31 : 0.19, 0.04); b.beam(p, add(p, [-1.6, 0.5, 0.35 * s]), 0.18, 0.28, [.85, .95, 1], M_GLOW); });
  disc(b, [12.5, 9.2, 0], [1, -0.2, 0], 0.55, INK, 0, 12);
  // forks, front fender, brake calipers
  both(s => { b.beam([8.0, 11.2, 1.05 * s], [8.6, 3.5, 1.05 * s], 0.42, 0.42, [.86, .64, .16], M_METAL); b.box(8.3, 4.6, 1.2 * s, 0.6, 0.45, 0.22, WHITE, M_ACCENT); });
  tube(b, [[11.3, 0.9, 6.6, 7.0], [9.4, 1.0, 7.1, 7.6], [7, 0.95, 7.1, 7.5], [5.8, 0.8, 6.6, 6.9]], PAINT, M_PAINT, { e: 3, n: 10 });
  // frame spars, engine, swingarm, chain, exhaust
  both(s => { b.beam([8, 10.4, 1.9 * s], [-2.6, 6.2, 2.0 * s], 0.7, 0.3, ALU, M_METAL); b.beam([-1.4, 6.6, 1.3 * s], [-8.6, 3.5, 1.2 * s], 0.75, 0.3, ALU, M_METAL); });
  b.beam([2, 5.4, 0], [-2.8, 5.4, 0], 1.7, 1.6, dark, M_METAL); b.beam([-1, 4.4, 1.9], [-8.4, 3.6, 1.9], 0.14, 0.14, [.3, .3, .32], M_METAL);
  pipe(b, [-2.6, 3.2, 1.6], [-6.4, 4.6, 2.0], 0.45, TI, M_METAL, 10); pipe(b, [-6.4, 4.6, 2.0], [-11.4, 6.4, 2.1], 0.75, TI, M_METAL, 12, 0.85, INK);
  // winglets / carbon kit
  if (kit >= 1) both(s => { for (const k of [0, 1]) { const p = fair.pt(9.6 - k * 1.4, s > 0 ? 0.26 : 0.24, 0); b.beam(p, add(p, [-1.0, 0.1, 1.6 * s]), 0.12, 0.55, kit === 2 ? CARBON : WHITE, kit === 2 ? 0 : M_ACCENT, 0.7); } });
  // livery
  const L = look.livery;
  if (L === 1) both(s => strip(b, (x, t) => fair.pt(x, t, 0.04), 12, -0.4, s > 0 ? 0.44 : 0.53, s > 0 ? 0.47 : 0.56, WHITE, M_ACCENT, 0.4));
  if (L === 2) both(s => strip(b, (x, t) => fair.pt(x, t, 0.04), 11, -0.6, s > 0 ? 0.06 : 0.82, s > 0 ? 0.2 : 0.94, WHITE, M_ACCENT, 0.4));
  if (L === 3 || L === 4) both(s => { const p = fair.pt(5, s > 0 ? 0.25 : 0.75, 0.05), n = [0, 0, s]; disc(b, p, n, 1.6, [.95, .95, .93], 0, 20); digits(b, look.num, add(p, [0, 0, 0.04 * s]), [s > 0 ? 1 : -1, 0, 0], [0, 1, 0], 1.9, INK, 0); });
  if (L === 4) both(s => strip(b, (x, t) => tail.pt(x, t, 0.04), -4.8, -12.4, s > 0 ? 0.3 : 0.68, s > 0 ? 0.36 : 0.72, WHITE, M_ACCENT, 0.4));
  }
  riderBody(b, SEATING.mx, look.num, low);
  return { b };
}
function motoBike(look, e) {
  const b = new Mesher(9000), both = f => { f(-1); f(1); }, dark = [.06, .06, .07], R = 4.2, kit = look.kit;
  // frame and engine / battery
  both(s => { b.beam([6.2, 13.0, 1.0 * s], [-1.6, 10.6, 1.5 * s], 0.32, 0.32, e ? [.15, .16, .18] : [.82, .2, .14], M_METAL); b.beam([5.6, 12.4, 0.7 * s], [1.2, 4.6, 1.1 * s], 0.3, 0.3, e ? [.15, .16, .18] : [.82, .2, .14], M_METAL); b.beam([1.2, 4.6, 1.1 * s], [-2.4, 5.2, 1.3 * s], 0.3, 0.3, e ? [.15, .16, .18] : [.82, .2, .14], M_METAL); });
  if (e) { tube(b, [[4.6, 1.7, 4.4, 9.6], [1, 2.1, 4.2, 10.0], [-2.4, 1.8, 4.6, 9.4]], dark, M_METAL, { e: 4, n: 12 }); b.beam([2.4, 7.6, 2.12], [-1.8, 7.4, 1.82], 0.5, 0.06, [.16, .98, .92], M_GLOW); }
  else { b.beam([3.2, 6.2, 0], [-2.4, 6.0, 0], 1.9, 1.5, ALU, M_METAL); b.beam([1.4, 9.2, 0], [0.4, 5.6, 0], 1.0, 1.1, dark, M_METAL);
    pipe(b, [2.8, 7.4, 1.0], [3.6, 5.0, 2.0], 0.36, TI, M_METAL, 8); pipe(b, [3.6, 5.0, 2.0], [-2.0, 7.6, 2.4], 0.38, TI, M_METAL, 8); pipe(b, [-2.0, 7.6, 2.4], [-10.6, 10.0, 2.2], 0.75, ALU, M_METAL, 12, 0.7, INK); }
  // swingarm, shock, forks, chain
  both(s => { b.beam([-2.2, 5.6, 1.2 * s], [-9.4, R, 1.3 * s], 0.7, 0.36, ALU, M_METAL); b.beam([6.4, 13.4, 1.35 * s], [9.4, R, 1.35 * s], 0.55, 0.5, [.86, .64, .16], M_METAL); b.beam([8.6, 7.6, 1.38 * s], [9.4, R, 1.38 * s], 0.62, 0.58, dark); });
  pipe(b, [-3.4, 6.4, 0], [-5.0, 10.6, 0], 0.55, [.95, .82, .2], M_METAL, 8); b.beam([-1.2, 4.8, 1.9], [-9.2, 4.4, 1.9], 0.12, 0.12, [.3, .3, .32], M_METAL);
  // shrouds, tank, seat, side panels
  tube(b, [[6.6, 1.3, 10.0, 12.8], [3.2, 2.0, 9.4, 12.4], [-1.6, 1.8, 9.6, 12.0], [-3.2, 1.4, 10.2, 11.6]], PAINT, M_PAINT, { e: 2.6, n: 14 });
  both(s => tube(b, [[7.2, 0.2, 9.8, 12.6], [5.4, 0.35, 8.2, 12.8], [2.6, 0.3, 8.0, 12.0], [0.6, 0.2, 9.2, 11.4]], PAINT, M_PAINT, { e: 3, n: 10, z: 2.2 * s }));
  both(s => b.beam([4.6, 11.4, 2.5 * s], [0.6, 9.4, 2.55 * s], 0.55, 0.06, WHITE, M_ACCENT));
  tube(b, [[2.4, 1.6, 11.6, 12.5], [-3, 1.7, 11.5, 12.7], [-10, 1.6, 12.2, 13.2], [-12.4, 1.2, 12.5, 13.3]], dark, 0, { e: 3.2, n: 12 });
  both(s => tube(b, [[-3, 0.2, 9.6, 11.8], [-7, 0.3, 10.2, 12.4], [-12.4, 0.2, 11.6, 12.8]], PAINT, M_PAINT, { e: 3, n: 10, z: 1.75 * s }));
  // fenders: high front, long rear
  tube(b, [[15.4, 1.0, 9.8, 10.1], [12.6, 1.4, 10.8, 11.3], [9.4, 1.5, 11.0, 11.6], [6.8, 1.2, 10.5, 10.9]], PAINT, M_PAINT, { e: 3, n: 10 });
  tube(b, [[-9.6, 1.3, 12.9, 13.3], [-13.4, 1.2, 13.3, 13.7], [-16.6, 0.8, 13.6, 13.9]], PAINT, M_PAINT, { e: 3, n: 10 });
  b.box(-12.4, 12.7, 0, 0.18, 0.35, 0.7, RED, M_GLOW);
  // number board with the race number, bars
  const num = [7.9, 13.6, 0]; b.beam([8.2, 11.6, 0], [7.2, 15.4, 0], 0.22, 1.9, [.94, .94, .92]); digits(b, look.num, [8.0, 13.5, 0], [0, 0, -1], [-0.254, 0.967, 0], 1.6, INK, 0); void num;
  b.beam([5.4, 15.2, -4.8], [5.4, 15.2, 4.8], 0.26, 0.26, dark); for (const s of [-1, 1]) b.box(5.4, 15.2, 4.4 * s, 0.4, 0.4, 0.7, [.1, .1, .1]);
  if (kit >= 1) both(s => { b.beam([5.6, 15.4, 4.8 * s], [6.8, 15.0, 3.4 * s], 0.5, 0.12, WHITE, M_ACCENT); });
  if (look.spoiler === 1) both(s => b.beam([9.0, 9.4, 1.5 * s], [9.4, 5.6, 1.55 * s], 0.75, 0.15, WHITE, M_ACCENT));
  if (look.spoiler === 2) { b.box(8.3, 15.8, 0, 0.5, 1.8, 2.4, dark); b.box(8.55, 16.6, 0, 0.12, 0.6, 1.6, LAMP, M_GLOW); }
  if (kit === 2) both(s => b.beam([3.6, 4.2, 1.5 * s], [-1.6, 4.0, 1.6 * s], 0.5, 0.1, CARBON));
  // livery
  const L = look.livery;
  if (L === 1 || L === 4) both(s => b.beam([6.4, 11.2, 2.45 * s], [-1, 12.2, 2.0 * s], 0.18, 0.05, WHITE, M_ACCENT));
  if (L === 2) both(s => tube(b, [[-5, 0.15, 10.6, 11.4], [-9, 0.2, 11.2, 12.0], [-12.2, 0.12, 12.0, 12.6]], WHITE, M_ACCENT, { e: 3, n: 8, z: 1.92 * s }));
  if (L === 3 || L === 4) both(s => { const p = [-8.4, 11.6, 1.98 * s]; disc(b, p, [0, 0, s], 1.15, [.95, .95, .93], 0, 18); digits(b, look.num, add(p, [0, 0, 0.04 * s]), [s > 0 ? 1 : -1, 0, 0], [0, 1, 0], 1.4, INK, 0); });
  return { b };
}
/* ---------- riders ---------- */
/** Two-bone reach: where the elbow or knee sits between a and c, bent towards pole. */
function bend(a, c, l1, l2, pole) {
  const d = sub(c, a), L = Math.min(Math.hypot(...d), (l1 + l2) * .995), k = norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(.04, l1 * l1 - x * x));
  const n = norm(sub(pole, mulv(k, pole[0] * k[0] + pole[1] * k[1] + pole[2] * k[2]))); return add(add(a, mulv(k, x)), mulv(n, h));
}
/** Smooth body part through stations [x, y, z, half width, half depth, colour, material]. col(turn, step, row) may recolour a face. */
function limbLoft(b, st, seg, step, side, o = {}) {
  const fr = [], K = st.length, e = 2 / (o.e || 2.2);
  for (let i = 0; i < K - 1; i++) for (let s = 0; s < step; s++) { const q = []; for (let c = 0; c < 5; c++) q.push(cr(st[Math.max(0, i - 1)][c], st[i][c], st[i + 1][c], st[Math.min(K - 1, i + 2)][c], s / step)); fr.push({ p: q.slice(0, 3), a: Math.max(.02, q[3]), b: Math.max(.02, q[4]), i }); }
  const z = st[K - 1]; fr.push({ p: z.slice(0, 3), a: z[3], b: z[4], i: K - 2 });
  fr.forEach((f, i) => { const d = f.d = norm(sub(fr[Math.min(fr.length - 1, i + 1)].p, fr[Math.max(0, i - 1)].p)), k = side[0] * d[0] + side[1] * d[1] + side[2] * d[2]; f.u = norm(sub(side, mulv(d, k))); f.v = cross(f.u, d); });
  const at = (f, t, off) => { const c = Math.cos(t * TAU), s = Math.sin(t * TAU); return add(f.p, add(mulv(f.u, Math.sign(c) * Math.abs(c) ** e * (f.a + off)), mulv(f.v, Math.sign(s) * Math.abs(s) ** e * (f.b + off)))); };
  const rows = fr.map(f => Array.from({ length: seg + 1 }, (_, j) => at(f, j / seg, 0)));
  surf(b, rows, (i, j) => { const s = st[fr[i].i]; return o.col && o.col((j + .5) / seg, fr[i].i, i) || [s[5], s[6] || 0]; });
  if (!o.open) { cap(b, rows[0], fr[0].p, st[0][5], st[0][6] || 0); cap(b, rows[rows.length - 1], z.slice(0, 3), st[K - 2][5], st[K - 2][6] || 0); }
  /** point on the surface: s along 0..1, turn t (0 = side, .25 = back), lifted by off */
  return { pt(s, t, off = 0) { const x = clamp(s, 0, 1) * (fr.length - 1), i = Math.min(fr.length - 2, Math.floor(x)), A = at(fr[i], t, off), B = at(fr[i + 1], t, off), k = x - i; return A.map((v, c) => lerp(v, B[c], k)); }, dir: s => fr[Math.round(clamp(s, 0, 1) * (fr.length - 1))].d };
}
/** Raised plate lying on a limb: its edges sink into the surface, so it reads as solid armour. */
function plate(b, part, s0, s1, t0, t1, lift, col, m, n = 4, k = 5) {
  const rows = []; for (let i = 0; i <= n; i++) { const row = []; for (let j = 0; j <= k; j++) { const edge = i === 0 || j === 0 || i === n || j === k, u = i / n, v = j / k, pull = .16 * (2 * u - 1) ** 2; row.push(part.pt(lerp(s0, s1, u), lerp(t0, t1, pull / 2 + v * (1 - pull)), edge ? -.12 : lift)); } rows.push(row); }
  surf(b, rows, () => [col, m]);
}
const BIKE = VX.bikeKit({ surf, disc, pipe, limbLoft, add, sub, mulv, cross, norm, WHITE, INK }), isBike = veh => !!BIKE.SPEC[CONFIG.vehicles[veh].id]; // built in code, nothing to download
/** Where each ride puts its rider: hips, shoulders and head on the centre line; hands and feet for the +z side. */
const SEATING = {
  ...BIKE.SEATS
};
/** The rider, in the ride's own space. low: the light version rivals wear. The kit is printed from vx-art.js and follows the ride's paint. */
function riderBody(b, S, num, low) {
  const dark = [.05, .053, .062], black = [.026, .028, .034], cloth = [.085, .09, .105], grey = [.42, .44, .47], sole = [.10, .10, .11], white = [.88, .89, .9], jersey = VX.Art.uv('stripe', .5, .06, 0);
  const seg = low ? 9 : 20, q = low ? 1 : 4, Z = [0, 0, 1], road = !!S.road, H = S.hip, C = S.sh, up = norm([C[0] - H[0], C[1] - H[1], 0]), back = [-up[1], up[0], 0];
  // the spine bows: hips tucked, upper back rounded, chest open
  const spine = (t, k) => { const bow = Math.sin(clamp(t, 0, 1) * Math.PI) * .42; return [lerp(H[0], C[0], t) + back[0] * (k + bow), lerp(H[1], C[1], t) + back[1] * (k + bow), 0]; };
  const t3 = (a, c, k) => a.map((v, i) => lerp(v, c[i], k));
  /** Print a graphic onto a limb between turns t0..t1 (0 = side, .25 = back) and lengths s0..s1. */
  const print = (part, name, s0, s1, t0, t1, off = .03, n = low ? 3 : 10, k = low ? 4 : 12, gloss = 0, flip) => { const rows = []; for (let i = 0; i <= n; i++) rows.push(Array.from({ length: k + 1 }, (_, j) => part.pt(lerp(s1, s0, i / n), lerp(t0, t1, j / k), off))); BIKE.skin(b, rows, (u, v) => VX.Art.uv(name, flip ? 1 - u : u, v, gloss), M_DECAL); };
  // ---- torso: jersey with a chest print, name-and-number back
  const T = limbLoft(b, [[...spine(-.2, -.3), .9, .75, cloth, M_CLOTH], [...spine(-.05, 0), 1.45, 1.22, cloth, M_CLOTH], [...spine(.1, .18), 1.42, 1.12, cloth, M_CLOTH], [...spine(.22, .18), 1.34, 1.02, jersey, M_DECAL], [...spine(.45, .22), 1.5, 1.14, jersey, M_DECAL], [...spine(.68, .22), 1.78, 1.26, jersey, M_DECAL], [...spine(.88, .1), 1.86, 1.14, jersey, M_DECAL], [...spine(1.02, .0), 1.5, .86, jersey, M_DECAL], [...spine(1.1, -.05), .82, .7, dark, M_CLOTH], [...spine(1.2, -.12), .66, .62, dark, M_CLOTH]], low ? 10 : 28, q, Z, { e: 2.25 });
  // jersey is one printed wrap: back half and front half
  print(T, 'back', .34, .86, 0, .5, .035, low ? 4 : 14, low ? 6 : 20, 0, true); print(T, 'front', .34, .86, .5, 1, .035, low ? 4 : 14, low ? 6 : 20, 0, true);
  if (!low) { const s = String(num), w = .115; [...s].forEach((ch, i) => { const c = .25 - (i - (s.length - 1) / 2) * w, rows = []; for (let r = 0; r <= 4; r++) rows.push(Array.from({ length: 5 }, (_, j) => T.pt(lerp(.71, .47, r / 4), c + (j / 4 - .5) * w * .95, .07))); BIKE.skin(b, rows, (u, v) => VX.Art.digit(+ch, 1 - u, v, 0), M_DECAL); }); }
  // roost guard: shoulder bars, chest plate, belt
  if (!road) { plate(b, T, .60, .83, .66, .84, .16, dark, M_CLOTH, low ? 2 : 5, low ? 3 : 7); if (!low) { plate(b, T, .63, .80, .69, .81, .23, white, M_CLOTH, 3, 5); plate(b, T, .66, .74, .72, .78, .28, PAINT, M_PAINT, 2, 3); } }
  else { plate(b, T, .60, .92, .17, .33, .34, dark, M_CLOTH, low ? 3 : 5, low ? 3 : 6); }
  if (!low) { plate(b, T, .235, .285, .02, .98, .05, black, M_CLOTH, 2, 20); plate(b, T, .23, .29, .72, .78, .11, grey, M_METAL, 2, 2); }
  for (const s of [-1, 1]) {
    // ---- leg: seat, thigh, bent knee with brace, trouser tucked into a tall boot
    const hip = [H[0] + .15, H[1] - .2, .92 * s], an = [S.foot[0] - .15, S.foot[1] + .1, S.foot[2] * s], kn = bend(hip, an, 5.3, 5.2, [1, .62, (road ? .62 : .42) * s]);
    const L = limbLoft(b, [[...t3(hip, kn, -.08), .98, 1.02, cloth, M_CLOTH], [...t3(hip, kn, .12), 1.12, 1.24, cloth, M_CLOTH], [...t3(hip, kn, .42), 1.02, 1.14, cloth, M_CLOTH], [...t3(hip, kn, .78), .82, .9, cloth, M_CLOTH], [...kn, .8, .88, cloth, M_CLOTH], [...t3(kn, an, .16), .76, .84, cloth, M_CLOTH], [...t3(kn, an, .4), .72, .84, cloth, M_CLOTH]], seg, q, Z);
    { const c = s > 0 ? 1 : .5; print(L, 'leg', .1, .62, c - .2, c + .2, .03, low ? 3 : 10, low ? 3 : 8, 0, s < 0); }
    const shin = sub(an, kn), sd = norm(shin), front = norm(sub([1, 0, 0], mulv(sd, sd[0]))), K = (a, f, z = 0) => add(add(kn, mulv(sd, a)), add(mulv(front, f), [0, 0, z * s]));
    // knee brace: cup, hinge discs, shin guard
    limbLoft(b, [[...K(-1.05, .34), .42, .22, dark], [...K(-.5, .60), .64, .36, PAINT, M_PAINT], [...K(.1, .70), .68, .38, PAINT, M_PAINT], [...K(.65, .60), .56, .3, dark, M_CLOTH], [...K(1.5, .5), .48, .24, dark, M_CLOTH], [...K(2.0, .42), .34, .14, dark, M_CLOTH]], low ? 6 : 14, low ? 1 : 3, Z, { e: 2.7 });
    if (!low) for (const e of [-1, 1]) { const p = K(-.05, .05, .84 * e); disc(b, p, [0, 0, e * s], .34, dark, M_METAL, 14); disc(b, add(p, [0, 0, .04 * e * s]), [0, 0, e * s], .17, grey, M_METAL, 10); }
    // boot: moulded shaft, buckles, ankle, foot, sole with heel
    const B = (a, f) => add(add(an, mulv(sd, a)), mulv(front, f));
    const boot = limbLoft(b, [[...t3(kn, an, .36), .86, .98, black, 0], [...t3(kn, an, .42), .9, 1.02, white, 0], [...t3(kn, an, .62), .84, .96, white, 0], [...t3(kn, an, .84), .66, .8, white, 0], [...t3(kn, an, .96), .58, .72, dark, 0], [...B(.32, .02), .56, .74, white, 0]], low ? 8 : 18, q, Z, { e: 2.6, col: (x, i) => i > 0 && x > .15 && x < .35 ? [dark, 0] : null });
    plate(b, boot, .16, .74, .64, .86, .14, PAINT, M_PAINT, low ? 2 : 6, low ? 2 : 5);
    if (!low) for (const k of [.22, .42, .62]) { const c = s > 0 ? 0 : .5, row = (o, w) => [k - w, k + w].map(v => Array.from({ length: 7 }, (_, j) => boot.pt(v, c + lerp(-.17, .17, j / 6), o))); surf(b, row(.09, .028), () => [black, M_RUBBER]); const p = boot.pt(k, c, .12); b.beam(add(p, mulv(front, -.28)), add(p, mulv(front, .24)), .17, .06, grey, M_METAL); }
    const F = (x, y, w, h, c, m = 0) => [an[0] + x + .1, an[1] + y - .06, an[2] + .05 * s, w, h, c, m];
    limbLoft(b, [F(-.95, -.38, .34, .36, white), F(-.6, -.32, .5, .56, white), F(.2, -.34, .54, .56, white), F(1.0, -.5, .56, .42, white), F(1.7, -.62, .52, .32, PAINT, M_PAINT), F(2.15, -.7, .4, .22, PAINT, M_PAINT), F(2.32, -.74, .18, .1, PAINT, M_PAINT)], low ? 8 : 18, low ? 1 : 3, Z, { e: 2.9 });
    limbLoft(b, [F(-1.05, -.88, .36, .16, sole, M_RUBBER), F(-.5, -.92, .5, .18, sole, M_RUBBER), F(-.1, -.86, .5, .12, sole, M_RUBBER), F(.8, -.9, .58, .12, sole, M_RUBBER), F(1.7, -.9, .56, .12, sole, M_RUBBER), F(2.36, -.82, .3, .1, sole, M_RUBBER)], low ? 6 : 12, low ? 1 : 2, Z, { e: 4 });
    // ---- arm: jersey sleeve, cuff, fitted elbow guard
    const sh = [C[0] + .02, C[1] - .28, 1.62 * s], gr = [S.grip[0], S.grip[1], S.grip[2] * s], wr = add(gr, [-.66, .34, -.04 * s]), el = bend(sh, wr, 3.7, 3.45, road ? [-.4, -.5, .75 * s] : [-.35, .06, 1.0 * s]), side = norm(cross(sub(wr, sh), [.2, 1, 0]));
    const arm = limbLoft(b, [[sh[0], sh[1] + .3, sh[2] - .85 * s, .3, .34, jersey, M_DECAL], [sh[0], sh[1] + .22, sh[2] - .5 * s, .7, .76, jersey, M_DECAL], [sh[0], sh[1] + .02, sh[2] - .08 * s, .88, .94, jersey, M_DECAL], [...t3(sh, el, .25), .84, .9, jersey, M_DECAL], [...t3(sh, el, .6), .68, .74, jersey, M_DECAL], [...el, .62, .66, jersey, M_DECAL], [...t3(el, wr, .25), .62, .64, jersey, M_DECAL], [...t3(el, wr, .7), .46, .48, jersey, M_DECAL], [...t3(el, wr, .84), .42, .42, dark, M_CLOTH], [...wr, .38, .34, dark, M_CLOTH]], low ? 8 : 18, low ? 1 : 3, side);
    print(arm, 'stripe', .3, .8, 0, .999, .03, low ? 4 : 14, low ? 6 : 14, 0, s < 0);
    const od = norm(sub(el, t3(sh, wr, .5))), ax = norm(sub(wr, sh)), G = (a, o) => add(add(el, mulv(ax, a)), mulv(od, o));

    // ---- glove: palm, four fingers curled round the grip, thumb, knuckle guard
    limbLoft(b, [[...wr, .42, .38, dark, M_CLOTH], [...t3(wr, gr, .4), .56, .36, PAINT, M_PAINT], [...add(gr, [-.12, .34, 0]), .66, .28, PAINT, M_PAINT]], low ? 6 : 12, low ? 1 : 3, Z, { e: 2.8 });
    for (let i = 0; i < (low ? 1 : 4); i++) { const z = low ? 0 : (i - 1.5) * .34, w = low ? .66 : .165, o = add(gr, [0, 0, z]), k = low ? 1 : 1 - Math.abs(i - 1.3) * .05; limbLoft(b, [[o[0] - .1, o[1] + .36 * k, o[2], w, .16, black, M_CLOTH], [o[0] + .32 * k, o[1] + .24, o[2], w, .17, black, M_CLOTH], [o[0] + .42 * k, o[1] - .1, o[2], w, .16, black, M_CLOTH], [o[0] + .16, o[1] - .36, o[2], w * .95, .15, black, M_CLOTH], [o[0] - .14, o[1] - .34, o[2], w * .8, .12, black, M_CLOTH]], low ? 6 : 9, low ? 1 : 3, Z, { e: 2.4 }); }
    if (!low) { limbLoft(b, [[gr[0] - .42, gr[1] + .08, gr[2] - .5 * s, .19, .19, black, M_CLOTH], [gr[0] - .3, gr[1] - .26, gr[2] - .74 * s, .17, .17, black, M_CLOTH], [gr[0] + .1, gr[1] - .36, gr[2] - .76 * s, .12, .12, black, M_CLOTH]], 9, 3, Z); limbLoft(b, [[...add(gr, [-.06, .56, -.56]), .16, .1, dark, 0], [...add(gr, [.0, .60, 0]), .2, .13, dark, 0], [...add(gr, [-.06, .56, .56]), .16, .1, dark, 0]], 8, 3, [1, 0, 0], { e: 3 }); }
  }
  // ---- neck, brace
  const nk = spine(1.06, 0), hc = [S.head[0], S.head[1], 0]; limbLoft(b, [[...nk, .74, .72, dark, M_CLOTH], [...add(hc, [-.4, -.95, 0]), .78, .84, dark, M_CLOTH]], low ? 8 : 14, 1, Z, { open: true });
  if (!road) { const N = add(spine(1.02, 0), [.12, .2, 0]), ring = [], n = low ? 9 : 26; for (let i = 0; i <= n; i++) { const a = i / n * TAU; ring.push([N[0] + Math.cos(a) * 1.28 * up[1], N[1] - Math.cos(a) * 1.28 * up[0] + (Math.cos(a) < -.5 ? -.12 : 0), Math.sin(a) * 1.36, .2, .22, dark, 0]); } limbLoft(b, ring.slice(0, -1).concat([ring[0]]), low ? 5 : 10, 1, up, { open: true, e: 3, col: (x, i) => i % 6 === 0 ? [PAINT, M_PAINT] : null }); }
  // ---- helmet, built level and nodded into place: shell, peak, chin bar with vents, goggles
  const nod = road ? .02 : -.06, cn = Math.cos(nod), sn = Math.sin(nod), h = (x, y, z = 0) => [hc[0] + x * cn - y * sn, hc[1] + x * sn + y * cn, z], X = (x, y, w, t) => [...h(x, y), w, t, PAINT, M_PAINT];
  const shell = limbLoft(b, [X(-1.9, .18, .2, .26), X(-1.78, .2, .72, .84), X(-1.36, .22, 1.16, 1.36), X(-.7, .22, 1.42, 1.62), X(.1, .2, 1.5, 1.66), X(.75, .2, 1.42, 1.56), X(1.24, .22, 1.2, 1.34), X(1.52, .24, .95, 1.1)], low ? 14 : 34, low ? 2 : 5, Z, { e: 2.05, col: (x, i) => i > 4 && !road && x > .62 && x < .88 ? [black, 0] : null });
  for (const s of [-1, 1]) { const c = s > 0 ? 0 : .5; print(shell, 'helmet', .12, .80, c + .13 * -1, c + .17, .025, low ? 3 : 10, low ? 4 : 12, 1, s < 0); }
  const arc = (y0, y1, a0, a1, rx, rz, col, m, n, x0 = 0) => { const rows = []; for (const y of [y0 - .08, y0, lerp(y0, y1, .33), lerp(y0, y1, .67), y1, y1 + .08]) { const dip = y < y0 || y > y1 ? .22 : 0, row = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), k = Math.sqrt(Math.max(.1, 1 - (y / 2.7) ** 2)); row.push(h(x0 + Math.cos(a) * (rx * k - dip), y, Math.sin(a) * (rz * k - dip))); } rows.push(row); } surf(b, rows, () => [col, m]); };
  const n = low ? 6 : 22;
  if (road) { arc(-.5, .8, -1.15, 1.15, 1.86, 1.52, black, 0, n); arc(-.4, .7, -1.1, 1.1, 1.95, 1.56, [.07, .09, .13], M_GLASS, n);
    limbLoft(b, [X(1.3, -.98, .2, .3), X(1.42, -.95, .9, .32), X(1.0, -.98, 1.28, .36), X(.2, -.9, 1.4, .42), X(-.6, -.7, 1.3, .45)], low ? 8 : 18, low ? 1 : 3, Z, { e: 2.8 }); if (!low) for (const s of [-1, 1]) { disc(b, h(.15, .12, 1.58 * s), [0, 0, s], .26, grey, M_METAL, 14); b.beam(h(1.72, -1.0, .2 * s), h(1.5, -1.0, .68 * s), .1, .08, black); } }
  else {
    arc(-.60, .72, -1.2, 1.2, 1.62, 1.5, black, 0, n); // eye port
    arc(-.46, .60, -1.02, 1.02, 1.80, 1.58, white, 0, n); arc(-.36, .50, -.93, .93, 1.88, 1.60, black, M_RUBBER, n); arc(-.26, .42, -.86, .86, 1.95, 1.62, [.34, .20, .05], M_GLASS, n); // goggle frame, foam, lens
    for (const s of [-1, 1]) arc(-.06, .26, 1.0 * s, 3.05 * s, 1.80, 1.58, PAINT, M_ACCENT, low ? 4 : 12); // strap
    const J = (x, y, z, a, t, c = PAINT, m = M_PAINT) => [...h(x, y, z), a, t, c, m]; limbLoft(b, [J(-.6, -.85, -1.2, .6, .22), J(.4, -.95, -1.27, .52, .24), J(1.35, -1.03, -1.02, .42, .24), J(2.1, -1.06, -.55, .4, .26), J(2.38, -1.06, 0, .42, .28), J(2.1, -1.06, .55, .4, .26), J(1.35, -1.03, 1.02, .42, .24), J(.4, -.95, 1.27, .52, .24), J(-.6, -.85, 1.2, .6, .22)], low ? 6 : 14, low ? 1 : 4, [-sn, cn, 0], { e: 3.2 });
    if (!low) { for (const z of [-.24, 0, .24]) b.beam(h(2.66, -.86, z), h(2.70, -1.32, z), .06, .07, black); limbLoft(b, [J(2.5, -.98, -.42, .1, .14, black, 0), J(2.66, -1.06, 0, .12, .14, black, 0), J(2.5, -.98, .42, .1, .14, black, 0)], 8, 3, [0, 1, 0]); for (const s of [-1, 1]) { b.beam(h(1.35, -1.0, 1.22 * s), h(2.0, -1.06, .92 * s), .2, .1, black, 0, .7); disc(b, h(.05, .95, 1.42 * s), [0, .35, s], .17, grey, M_METAL, 10); b.beam(h(-.9, 1.25, .5 * s), h(-.2, 1.5, .5 * s), .1, .14, black); } }
    // peak: a thin arched blade with a raised centre
    const rows = [], lo = [], N = low ? 4 : 12, M = low ? 4 : 10; for (let i = 0; i <= N; i++) { const u = i / N, x = lerp(-.35, 3.0, u), w = lerp(.95, 1.22, Math.sin(u * 2.2)) * (u > .9 ? 1 - (u - .9) * 2.2 : 1), y = 1.52 + .5 * Math.sin(u * 1.5), a = [], c = []; for (let j = 0; j <= M; j++) { const v = j / M * 2 - 1, k = Math.abs(v), e = y + .16 * (1 - k * k) + .09 * Math.max(0, 1 - k * 3.5) - (k > .8 ? (k - .8) * .9 : 0); a.push(h(x, e, v * w)); c.push(h(x, e - .07, v * w)); } rows.push(a); lo.push(c); }
    surf(b, rows, (i, j) => Math.abs(j - M / 2 + .5) < M * .13 ? [WHITE, M_ACCENT] : [PAINT, M_PAINT]); surf(b, lo, () => [black, 0]); surf(b, [rows[N], lo[N]], () => [PAINT, M_PAINT]);
  }
}
function motoRider(id = 'ridge', low = false, num = 7) {
  const b = new Mesher(low ? 5000 : 18000); b.at(1, -4.6, 0); // the engine hangs the rider at (-1, 4.6)
  riderBody(b, SEATING[id] || SEATING.ridge, num, low); b.at(0, 0, 0); return b;
}
/* ---------- wheels ---------- */
const RIMS_CAR = ['Five-spoke', 'Mesh', 'Deep dish', 'Turbofan', 'Split six'], RIMS_BIKE = ['Three-spoke', 'Seven-spoke', 'Wire spoke', 'Carbon disc'];
/** Car wheel: grooved tyre with moulded lettering, machined lip, sculpted spokes, vented disc, lug nuts. The outer face points to both sides. */
function carWheel(r, w, style, knobs = r > 3.6, lite = false) {
  const b = new Mesher(lite ? 5000 : 22000), n = lite ? 20 : 56, lathe = (prof, col, m) => { const rows = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; rows.push(prof.map(([k, z]) => [Math.cos(a) * r * k, Math.sin(a) * r * k, z * w])); } surf(b, rows, () => [col, m]); };
  const P = (a, k, z) => [Math.cos(a) * r * k, Math.sin(a) * r * k, z * w], tr = knobs ? .955 : 1;
  lathe([[.735, -.9], [.77, -.985], [.85, -1.01], [.93, -.98], [tr * .985, -.86], [tr, -.62], [tr, .62], [tr * .985, .86], [.93, .98], [.85, 1.01], [.77, .985], [.735, .9]], RUB, M_RUBBER);
  if (knobs) { const K = lite ? 18 : 34; for (let i = 0; i < K; i++) { const a = i / K * TAU; for (const z of i & 1 ? [-.42, .42] : [-.86, 0, .86]) b.beam(P(a, .94, z), P(a, 1.022, z), r * 1.9 / K, w * .19, RUB, M_RUBBER); } }
  else if (!lite) { for (const z of [-.42, -.14, .14, .42]) for (let i = 0; i < n; i++) b.quad(P(i / n * TAU, 1.0015, z - .035), P((i + 1) / n * TAU, 1.0015, z - .035), P((i + 1) / n * TAU, 1.0015, z + .035), P(i / n * TAU, 1.0015, z + .035), [.012, .012, .014], M_RUBBER);
    for (let i = 0; i < 64; i++) for (const s of [-1, 1]) { const a = i / 64 * TAU; b.quad(P(a, 1.0015, .48 * s), P(a + .022, 1.0015, .48 * s), P(a + .06, .9865, .84 * s), P(a + .038, .9865, .84 * s), [.012, .012, .014], M_RUBBER); } }
  for (const s of [-1, 1]) {
    if (!lite) { const rows = [[.925, .995], [.865, 1.022], [.805, 1.005]].map(([k, z]) => Array.from({ length: n + 1 }, (_, i) => P(-i / n * TAU * s, k, z * s))); BIKE.skin(b, rows, (u, v) => VX.Art.uv('tyre', (u * 2) % 1.0001, v), M_DECAL); }
    // lip, barrel, dark well behind the spokes
    const deep = style === 2 ? .45 : .72; lathe([[.755, .93 * s], [.745, .985 * s], [.725, .985 * s], [.705, .93 * s], [.69, deep * s], [.675, .3 * s]], WHITE, M_RIM); lathe([[.68, .3 * s], [.2, .26 * s]], [.02, .021, .024], 0);
    // vented, drilled brake disc on its bell
    if (!lite) { lathe([[.27, .40 * s], [.55, .40 * s], [.555, .36 * s]], [.55, .555, .57], M_METAL); lathe([[.14, .5 * s], [.26, .5 * s], [.28, .40 * s]], [.09, .09, .1], M_METAL); for (let i = 0; i < 40; i++) disc(b, P(i / 40 * TAU, [.34, .41, .48][i % 3], .408 * s), [0, 0, s], r * .012, [.02, .02, .022], 0, 6); }
    const Q = lite ? 1 : 4, G = lite ? 6 : 10, spoke = (a0, a1, w0, w1, z0, z1, dz = .1) => limbLoft(b, [[...P(a0, .10, z0 * s), w0, w * dz, WHITE, M_RIM], [...P(lerp(a0, a1, .5), .38, lerp(z0, z1, .35) * s), lerp(w0, w1, .6), w * dz * .9, WHITE, M_RIM], [...P(a1, .70, z1 * s), w1, w * dz, WHITE, M_RIM]], G, Q, [-Math.sin(a0), Math.cos(a0), 0], { e: 3.2 });
    const zc = style === 2 ? .5 : .74, ze = style === 2 ? .46 : .9;
    if (style === 0) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; spoke(a, a, r * .115, r * .075, zc, ze, .12); }
    if (style === 1) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; for (const o of [-.24, .24]) spoke(a, a + o, r * .03, r * .024, zc, ze, .08); }
    if (style === 2) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; spoke(a, a, r * .045, r * .035, zc, ze, .1); } if (!lite) for (let i = 0; i < 30; i++) { const p = P(i / 30 * TAU, .705, .955 * s); disc(b, p, [0, 0, s], r * .012, CHROME, M_METAL, 6); } }
    if (style === 3) { lathe([[.13, .84 * s], [.4, .86 * s], [.64, .92 * s]], WHITE, M_RIM); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; b.quad(P(a, .30, .872 * s), P(a + .07, .30, .872 * s), P(a + .25, .61, .932 * s), P(a + .15, .61, .932 * s), [.03, .03, .034], 0); } }
    if (style === 4) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; for (const o of [-.11, .11]) spoke(a + o * .35, a + o, r * .04, r * .036, zc, ze, .1); }
    lathe([[0, (zc + .12) * s], [.09, (zc + .11) * s], [.135, (zc + .04) * s], [.15, (zc - .1) * s]], WHITE, M_RIM); disc(b, [0, 0, (zc + .125) * s * w], [0, 0, s], r * .062, [.05, .052, .058], M_METAL, lite ? 8 : 16);
    if (!lite) for (let i = 0; i < 5; i++) { const p = P(i / 5 * TAU + .3, .108, (zc + .06) * s); pipe(b, p, add(p, [0, 0, .06 * s * w]), r * .017, CHROME, M_METAL, 6); }
  }
  return b;
}
function bikeWheel(r, w, style, road) {
  const b = new Mesher(5000), n = 18, lathe = (prof, col, m) => { const rows = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; rows.push(prof.map(([k, z]) => [Math.cos(a) * r * k, Math.sin(a) * r * k, z * w])); } surf(b, rows, () => [col, m]); };
  lathe([[0.84, -0.8], [0.93, -1], [0.99, -0.6], [1, 0], [0.99, 0.6], [0.93, 1], [0.84, 0.8]], RUB, 0);
  if (!road) for (let i = 0; i < 2 * n; i++) { const a = (i + 0.5) / (2 * n) * TAU, c = Math.cos(a), s = Math.sin(a); for (const z of i & 1 ? [0] : [-0.62, 0.62]) b.beam([c * r * 0.97, s * r * 0.97, z * w], [c * r * 1.06, s * r * 1.06, z * w], 0.16, w * 0.3, RUB); }
  lathe([[0.85, -0.75], [0.79, -0.5], [0.78, 0], [0.79, 0.5], [0.85, 0.75]], WHITE, M_RIM);
  if (style === 0) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; for (const z of [-0.35, 0.35]) b.beam([Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, z], [Math.cos(a) * r * 0.79, Math.sin(a) * r * 0.79, z * 0.5], 0.3, 0.16, WHITE, M_RIM, 0.6); }
  if (style === 1) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; for (const [o, z] of [[-0.16, 0.3], [0.16, -0.3]]) b.beam([Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, z], [Math.cos(a + o) * r * 0.79, Math.sin(a + o) * r * 0.79, 0], 0.11, 0.09, WHITE, M_RIM); }
  if (style === 2) for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, e = a + (i & 1 ? 0.3 : -0.3), z = i % 4 < 2 ? 0.4 : -0.4; b.beam([Math.cos(e) * r * 0.1, Math.sin(e) * r * 0.1, z], [Math.cos(a) * r * 0.79, Math.sin(a) * r * 0.79, 0], 0.045, 0.045, STEEL, M_METAL); }
  if (style === 3) for (const z of [-0.42, 0.42]) lathe([[0.12, z / w * w], [0.79, z * 0.4]], CARBON, 0);
  for (const s of [-1, 1]) { lathe([[0.3, s * 0.5 / w], [0.48, s * 0.5 / w]], [.5, .5, .53], M_METAL); }
  b.beam([0, 0, -0.75], [0, 0, 0.75], r * 0.11, r * 0.11, STEEL, M_METAL); disc(b, [0, 0, 0.6], [0, 0, 1], r * 0.12, WHITE, M_ACCENT, 8); disc(b, [0, 0, -0.6], [0, 0, -1], r * 0.12, WHITE, M_ACCENT, 8);
  return b;
}

/* ---------- vehicle table ---------- */
const onAxles = (f, r, z) => [[f, z], [f, -z], [r, z], [r, -z]];
const NAMES = {
  c8: ['Lamborghini Revuelto', 'Angular V12 supercar. Quick and balanced.'], ray: ["Corvane '68", 'Long-nose classic. Loves to slide.'],
  bee: ['Hornet RR', 'Light superbike. Turns on a coin.'], mx: ['Corsa V4R', 'Factory GP bike. Brutal on tarmac.'],
  ridge: ['Ridgeback 450X', 'Motocross. Flips, whips, huge air.'], volt: ['Volt E-MX2', 'Electric dirt bike. Instant punch.'],
  gt: ['Bugatti Chiron', 'High-speed grand tourer.'], iron: ['Pagani Utopia', 'Lightweight V12 coupe. Drift-friendly setup.'],
  rally: ['Brawler RX Rally', 'Full throttle on dirt and grass.'], f10: ['Kestrel FX', 'Open-wheel racer. Glued to tarmac.'], pulse: ['Koenigsegg Jesko', 'High-downforce hypercar. Quick off the line.']
}; // rides added later carry their own name in the vehicle list
const referenceBike = false; // the old downloaded comparison bike is gone
if (referenceBike) {
  NAMES.ridge = ['Tevy 250 MX', 'CC0 model by Tevy, fitted for the VergentX preview.'];
  settings.vehicle = CONFIG.vehicles.findIndex(v => v.id === 'ridge');
}
CONFIG.vehicles.forEach(v => { const n = NAMES[v.id]; if (n) { v.name = n[0]; v.note = n[1]; } });
// Imported bodies with their aero built in: no separate spoilers or body kits to fit.
const FIXED_BODY = new Set(['gt', 'c8', 'pulse', 'rx7', 'challenger', 'gtr', 'corvette', 'vetted', 'camaro', 'f40', 'charger', 'ae86', 'm3', 'm4', 'urus', 'svj', 'lvn', 'supra', 'c12', 'huracan', 'sesto', 'countach', 'centenario', 'veneno', 'zonda', 'divo', 'veyron', 'gemera', 'regera', 'one1', 'agera', 'tuatara', 'venom', 'db5', 'etype', 'turbo', 'nsx', 'r34', 'cayman', 'lp500', 'r8', 'xj220', 'viperacr', 'gt3rs', 'db11', 'amggt', 'm570', 'turbos', 'taycan', 'p720']);
// Imported supercars take bolt-on wings and kits, drawn to fit each body.
const OPTS = i => { const op = OPTIONS[KIND(i)]; const id = CONFIG.vehicles[i].id; return FIXED_BODY.has(id) ? { ...op, spoiler: id === 'pulse' ? ['Factory wing'] : ['Factory', 'Lip', 'Ducktail', 'GT wing', 'Swan neck'], kit: ['Factory', 'Splitter', 'Track aero', 'KRYZIXS'] } : op; };
const KIND = i => { const v = CONFIG.vehicles[i]; return v.kind === 'bike' ? (v.moto ? 'moto' : 'gp') : v.id === 'f10' ? 'formula' : 'car'; };
const OPTIONS = {
  car: { rims: RIMS_CAR, livery: ['Clean', 'Twin stripes', 'Side flash', 'Two-tone', 'Race number', 'Bonnet & roof', 'Shards'], spoiler: ['None', 'Lip', 'Ducktail', 'GT wing', 'Swan neck'], kit: ['Stock', 'Wide body', 'Track aero', 'KRYZIXS'] },
  formula: { rims: RIMS_CAR, livery: ['Clean', 'Team stripes'], spoiler: ['Standard'], kit: ['Standard'] },
  gp: { rims: RIMS_BIKE, livery: ['Clean', 'Pinstripe', 'Nose flash', 'Race number', 'Full race'], spoiler: ['Standard screen', 'Tall screen', 'Race bubble'], kit: ['Stock', 'Winglets', 'Carbon wings'] },
  moto: { rims: RIMS_BIKE, livery: ['Clean', 'Shroud stripe', 'Tail graphic', 'Race number', 'Factory'], spoiler: ['Stock', 'Fork guards', 'Rally tower', 'Headlight'], kit: ['Stock', 'Hand guards', 'Factory', 'Skid plate'] }
};
const DEF = {
  c8: { paint: '#d81f26', accent: '#15171c', rim: '#1b1d22', rims: 3, livery: 2, spoiler: 0, kit: 0, num: 8 },
  ray: { paint: '#1668e0', accent: '#eef0ee', rim: '#c9ccd1', rims: 2, livery: 1, spoiler: 0, kit: 0, num: 69 },
  bee: { paint: '#ffc814', accent: '#15171c', rim: '#15171c', rims: 1, livery: 4, spoiler: 0, kit: 0, num: 46 },
  mx: { paint: '#d81f26', accent: '#eef0ee', rim: '#c9ccd1', rims: 0, livery: 4, spoiler: 2, kit: 2, num: 93 },
  ridge: { paint: '#ff6a13', accent: '#1a1d2b', rim: '#15171c', rims: 2, livery: 4, spoiler: 0, kit: 0, num: 45 },
  volt: { paint: '#45e6c8', accent: '#1a1d2b', rim: '#45e6c8', rims: 2, livery: 4, spoiler: 0, kit: 0, num: 7 },
  gt: { paint: '#1a1d2b', accent: '#c9ccd1', rim: '#b6b9be', rims: 4, livery: 0, spoiler: 0, kit: 0, num: 12 },
  iron: { paint: '#12683f', accent: '#eef0ee', rim: '#c9ccd1', rims: 2, livery: 1, spoiler: 1, kit: 0, num: 54 },
  rally: { paint: '#eef0ee', accent: '#1668e0', rim: '#c9ccd1', rims: 4, livery: 4, spoiler: 0, kit: 2, num: 5 },
  f10: { paint: '#ff6a13', accent: '#1a1d2b', rim: '#15171c', rims: 1, livery: 1, spoiler: 0, kit: 0, num: 10 },
  pulse: { paint: '#7a3cff', accent: '#eef0ee', rim: '#1b1d22', rims: 3, livery: 0, spoiler: 0, kit: 2, num: 1 },
  rx7: { paint: '#eef0ee', accent: '#d81f26', rim: '#c9ccd1', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 7 },
  challenger: { paint: '#ff6a13', accent: '#15171c', rim: '#15171c', rims: 0, livery: 1, spoiler: 0, kit: 0, num: 15 },
  gtr: { paint: '#1668e0', accent: '#eef0ee', rim: '#c9ccd1', rims: 4, livery: 0, spoiler: 0, kit: 0, num: 34 },
  viper: { paint: '#21b35a', accent: '#eef0ee', rim: '#15171c', rims: 2, livery: 4, spoiler: 0, kit: 0, num: 25 },
  nomad: { paint: '#1668e0', accent: '#eef0ee', rim: '#c9ccd1', rims: 2, livery: 4, spoiler: 0, kit: 0, num: 50 },
  corvette: { paint: '#ffc814', accent: '#15171c', rim: '#15171c', rims: 4, livery: 0, spoiler: 0, kit: 0, num: 1 },
  camaro: { paint: '#d81f26', accent: '#15171c', rim: '#15171c', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 28 },
  f40: { paint: '#c4151c', accent: '#eef0ee', rim: '#c9ccd1', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 40 },
  charger: { paint: '#17191d', accent: '#ff6a13', rim: '#c9ccd1', rims: 2, livery: 0, spoiler: 0, kit: 0, num: 69 },
  m3: { paint: '#e9ebea', accent: '#15171c', rim: '#c9ccd1', rims: 4, livery: 0, spoiler: 0, kit: 0, num: 3 },
  m4: { paint: '#1e5fa8', accent: '#15171c', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 4 },
  urus: { paint: '#ffdf00', accent: '#15171c', rim: '#15171c', rims: 4, livery: 0, spoiler: 0, kit: 0, num: 63 },
  ae86: { paint: '#eef0ee', accent: '#15171c', rim: '#c9ccd1', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 86 },
  svj: { paint: '#4fc21a', accent: '#15171c', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 63 },
  lvn: { paint: '#0b0c0f', accent: '#15171c', rim: '#8d9197', rims: 3, livery: 0, spoiler: 0, kit: 0, num: 1 },
  supra: { paint: '#e2520f', accent: '#15171c', rim: '#8b9097', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 2 },
  c12: { paint: '#5f6871', accent: '#15171c', rim: '#8b9097', rims: 2, livery: 0, spoiler: 0, kit: 0, num: 12 },
  huracan: { paint: '#3a9a45', accent: '#15171c', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 10 },
  sesto: { paint: '#24272c', accent: '#d81f26', rim: '#8d9197', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 6 },
  countach: { paint: '#8f959b', accent: '#d81f26', rim: '#8d9197', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 80 },
  centenario: { paint: '#3a3e45', accent: '#ff6a13', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 40 },
  veneno: { paint: '#6f757d', accent: '#d81f26', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 3 },
  zonda: { paint: '#1668e0', accent: '#eef0ee', rim: '#15171c', rims: 2, livery: 0, spoiler: 0, kit: 0, num: 5 },
  divo: { paint: '#565b62', accent: '#18a4e0', rim: '#15171c', rims: 4, livery: 0, spoiler: 0, kit: 0, num: 40 },
  veyron: { paint: '#8c1420', accent: '#0f1013', rim: '#8b9097', rims: 3, livery: 0, spoiler: 0, kit: 0, num: 16 },
  gemera: { paint: '#5f7480', accent: '#ffdf00', rim: '#8b9097', rims: 3, livery: 0, spoiler: 0, kit: 0, num: 4 },
  regera: { paint: '#7a1020', accent: '#15171c', rim: '#8b9097', rims: 3, livery: 0, spoiler: 0, kit: 0, num: 15 },
  one1: { paint: '#8f969d', accent: '#d81f26', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 1 },
  agera: { paint: '#ff6a13', accent: '#15171c', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 27 },
  tuatara: { paint: '#39424f', accent: '#d81f26', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 30 },
  venom: { paint: '#14408c', accent: '#eef0ee', rim: '#8b9097', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 5 },
  db5: { paint: '#7d858c', accent: '#15171c', rim: '#8b9097', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 5 },
  etype: { paint: '#0f3d2a', accent: '#c9ccd1', rim: '#8b9097', rims: 2, livery: 0, spoiler: 0, kit: 0, num: 61 },
  turbo: { paint: '#8c1420', accent: '#15171c', rim: '#8b9097', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 30 },
  nsx: { paint: '#d81f26', accent: '#15171c', rim: '#8b9097', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 90 },
  r34: { paint: '#1a4fb8', accent: '#15171c', rim: '#8b9097', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 34 },
  cayman: { paint: '#1f5fae', accent: '#15171c', rim: '#8b9097', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 71 },
  lp500: { paint: '#c4151c', accent: '#d81f26', rim: '#8b9097', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 50 },
  r8: { paint: '#6b7580', accent: '#15171c', rim: '#8b9097', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 8 },
  xj220: { paint: '#5d6670', accent: '#15171c', rim: '#8b9097', rims: 0, livery: 0, spoiler: 0, kit: 0, num: 22 },
  viperacr: { paint: '#8c1420', accent: '#15171c', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 10 },
  gt3rs: { paint: '#5aa81f', accent: '#d81f26', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 40 },
  db11: { paint: '#14408c', accent: '#15171c', rim: '#8d9197', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 11 },
  amggt: { paint: '#4fc21a', accent: '#15171c', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 63 },
  m570: { paint: '#ff6a13', accent: '#15171c', rim: '#8b9097', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 57 },
  turbos: { paint: '#565b62', accent: '#15171c', rim: '#15171c', rims: 3, livery: 0, spoiler: 0, kit: 0, num: 92 },
  taycan: { paint: '#2f6f8f', accent: '#18a4e0', rim: '#15171c', rims: 3, livery: 0, spoiler: 0, kit: 0, num: 75 },
  p720: { paint: '#1668e0', accent: '#15171c', rim: '#15171c', rims: 1, livery: 0, spoiler: 0, kit: 0, num: 72 },
  vetted: { paint: GOLD, accent: '#15171c', rim: '#15171c', rims: 4, livery: 0, spoiler: 0, kit: 0, num: 3 },
  stroker: { paint: '#ffc814', accent: '#15171c', rim: '#8b9097', rims: 2, livery: 0, spoiler: 0, kit: 0, num: 78 }
};
const HEX = /^#[0-9a-f]{6}$/i;
function cleanLook(veh, o) {
  const d = { ...DEF[CONFIG.vehicles[veh].id] }, op = OPTS(veh), L = { ...d };
  if (o && typeof o === 'object') {
    for (const k of ['paint', 'accent', 'rim']) if (typeof o[k] === 'string' && HEX.test(o[k])) L[k] = o[k].toLowerCase();
    for (const k of ['rims', 'livery', 'spoiler', 'kit']) if (Number.isInteger(o[k]) && o[k] >= 0 && o[k] < op[k].length) L[k] = o[k];
    if (Number.isInteger(o.num) && o.num >= 0 && o.num <= 99) L.num = o.num;
  }
  for (const k of ['rims', 'livery', 'spoiler', 'kit']) if (L[k] >= op[k].length) L[k] = 0;
  if (isGolden(veh)) L.paint = GOLD; else for (const k of ['paint', 'accent', 'rim']) L[k] = noGold(L[k]);
  return L;
}
/* ---------- Blender car bodies (models/<id>.glb) ----------
   Each file holds groups named base, sp1..sp4 (spoilers) and kit1, kit2 (body kits); material
   names start with the engine material id (m4_paint, m5_glass ...). Liveries are painted onto the
   body by marking paint triangles as accent, so every look still works on the new bodies. */
const GLB = {};
function parseGLB(buf) {
  const dv = new DataView(buf); let o = 12, json = null, bin = null;
  while (o + 8 <= buf.byteLength) { const len = dv.getUint32(o, true), type = dv.getUint32(o + 4, true);
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, len))); else if (type === 0x004E4942) bin = buf.slice(o + 8, o + 8 + len);
    o += 8 + len; }
  const acc = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array, 5120: Int8Array }[a.componentType];
    const d = new T(bin, (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n); return a.componentType === 5120 ? Float32Array.from(d, x => x / 127) : d; };
  // Walk only the default scene (some files hold one scene per ride), applying each node's full transform.
  const groups = {}, scene = json.scenes ? json.scenes[json.scene || 0] : null;
  const local = node => {
    if (node.matrix) return node.matrix.slice();
    const [x, y, z, w] = node.rotation || [0, 0, 0, 1], [sx, sy, sz] = node.scale || [1, 1, 1], [tx, ty, tz] = node.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
      2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
  };
  const mul4 = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const isId = m => m.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-9);
  const visit = (index, parent) => {
    const node = json.nodes[index], m = parent ? mul4(parent, local(node)) : local(node);
    if (node.mesh != null) {
      const name = (node.name || 'base').split('.')[0], list = groups[name] || (groups[name] = []), plain = isId(m);
      for (const p of json.meshes[node.mesh].primitives) { const mat = json.materials && json.materials[p.material] || { name: 'm0' }, pbr = mat.pbrMetallicRoughness || {};
        let P = acc(p.attributes.POSITION), N = acc(p.attributes.NORMAL);
        if (!plain) { P = P.slice(); N = N.slice();
          for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2];
            P[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
            const nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c, l = Math.hypot(nx, ny, nz) || 1; N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l; } }
        list.push({ P, N, vertexColor: p.attributes.COLOR_0 == null ? null : acc(p.attributes.COLOR_0), I: p.indices != null ? acc(p.indices) : null, id: +((/^m(\d+)_/.exec(mat.name || '') || [0, 0])[1]), name: (mat.name || '').replace(/^m\d+_/, ''), col: (pbr.baseColorFactor || [1, 1, 1]).slice(0, 3) }); }
    }
    for (const child of node.children || []) visit(child, m);
  };
  const roots = scene && scene.nodes ? scene.nodes : json.nodes.map((n, i) => i).filter(i => !json.nodes.some(n => (n.children || []).includes(i)));
  for (const index of roots) visit(index, null);
  return groups;
}
const stAt = (st, x, k) => { if (x >= st[0][0]) return st[0][k]; for (let i = 0; i < st.length - 1; i++) if (x >= st[i + 1][0]) { const t = (st[i][0] - x) / (st[i][0] - st[i + 1][0]); return lerp(st[i][k], st[i + 1][k], t); } return st[st.length - 1][k]; };
/** Livery as signed fields over the body (positive = inside the graphic), so triangles can be cut
    exactly along each edge instead of colouring whole triangles. Returns [[field, class]]:
    class 1 is the accent colour, 2 the white race-number roundel. */
function liveryFields(spec, L, roundels) {
  const st = spec.st, ax = spec.ax, r = spec.r, x0 = ax[0] - r - 1.3, x1 = ax[1] + r + 1.3, out = [];
  const side = n => (Math.abs(n[2]) - 0.55) * 6, top = n => (n[1] - 0.45) * 6, M = Math.min;
  const frame = (p) => { const sill = stAt(st, p[0], 3), sh = stAt(st, p[0], 4), h = Math.max(0.5, sh - sill); return { h, fr: (p[1] - sill) / h, f: clamp((x0 - p[0]) / (x0 - x1), 0, 1) }; };
  for (const R of roundels) out.push([(p, n) => M(R.r - Math.hypot(p[0] - R.p[0], p[1] - R.p[1], p[2] - R.p[2]), (n[0] * R.n[0] + n[1] * R.n[1] + n[2] * R.n[2] - 0.5) * 4), 2]);
  const F = {
    1: (p, n) => { const a = Math.abs(p[2]); return M(a - 0.55, 1.75 - a, top(n)); },
    2: (p, n) => { const { h, fr, f } = frame(p); return M((lerp(0.16, 0.04, f) - Math.abs(fr - lerp(0.42, 0.62, f))) * h, x0 - p[0], p[0] - x1, side(n)); },
    3: (p, n) => { const { h, fr } = frame(p); return M((0.42 - fr) * h, p[1] - 0.5, side(n)); },
    4: (p, n) => { const { h, fr } = frame(p); return M((0.035 - Math.abs(fr - 0.86)) * h, side(n)); },
    5: (p, n) => M(stAt(st, p[0], 1) * 0.5 - Math.abs(p[2]), top(n)),
    6: (p, n) => { const { h, fr, f } = frame(p), seg = f * 4, k = Math.min(3, Math.floor(seg)), u = (seg - k) / 0.7;
      return M(x0 - p[0], p[0] - x1, (0.7 - (seg - k)) * 4, (seg - k) * 4, (fr - lerp(0.12, 0.42, u)) * h, (lerp(0.3, 0.62, u) - fr) * h, side(n)); }
  }[L];
  if (F) out.push([F, 1]);
  return out;
}
/** Emit one triangle, cutting it along each field's zero line. */
function clipTri(b, V, fns, i, emit) {
  if (i === fns.length) return emit(V, 0);
  const [fn, cls] = fns[i], f = V.map(v => fn(v.p, v.n)), pos = f.map(x => x > 0), np = pos.filter(Boolean).length;
  if (np === 3) return emit(V, cls); if (np === 0) return clipTri(b, V, fns, i + 1, emit);
  const i0 = np === 1 ? pos.indexOf(true) : pos.indexOf(false), i1 = (i0 + 1) % 3, i2 = (i0 + 2) % 3;
  const cut = (a, c) => { const t = f[a] / (f[a] - f[c]), A = V[a], C = V[c]; return { p: [lerp(A.p[0], C.p[0], t), lerp(A.p[1], C.p[1], t), lerp(A.p[2], C.p[2], t)], n: norm([lerp(A.n[0], C.n[0], t), lerp(A.n[1], C.n[1], t), lerp(A.n[2], C.n[2], t)]) }; };
  const p1 = cut(i0, i1), p2 = cut(i0, i2);
  for (const [T, inside] of [[[V[i0], p1, p2], pos[i0]], [[p1, V[i1], V[i2]], !pos[i0]], [[p1, V[i2], p2], !pos[i0]]]) inside ? emit(T, cls) : clipTri(b, T, fns, i + 1, emit);
}
/* ---------- bolt-on aero for the imported bodies ----------
   The body is measured once (its extent, rear deck and side surface), so wings, splitters,
   skirts and the KRYZIXS door band sit on the real panels of each car. */
function bodyBox(g) {
  if (g._box) return g._box;
  let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, hw = 0; const cell = new Map();
  for (const pr of g.base) { const P = pr.P; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2];
    mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); hw = Math.max(hw, Math.abs(z));
    const k = Math.round(x * 2) + ',' + Math.round(y * 2), o = cell.get(k) || [0, 0]; if (z > o[0]) o[0] = z; if (-z > o[1]) o[1] = -z; cell.set(k, o); } }
  let deck = mny;
  for (const pr of g.base) { const P = pr.P; for (let i = 0; i < P.length; i += 3) if (P[i] > mnx + 0.8 && P[i] < mnx + 4.5 && Math.abs(P[i + 2]) < hw * 0.4) deck = Math.max(deck, P[i + 1]); }
  return (g._box = { mnx, mxx, mny, mxy, hw, deck, cell });
}
/** How far out the body's side is at (x, y), on side s (+1 / -1); null where there is no panel. */
function sideAt(B, x, y, s) {
  const cx = Math.round(x * 2), cy = Math.round(y * 2); let best = 0;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const o = B.cell.get((cx + dx) + ',' + (cy + dy)); if (o) best = Math.max(best, o[s > 0 ? 0 : 1]); }
  return best > 0.5 ? best : null;
}
/** How far out the real surface is, looked at from one side (front false, s +1/-1) or from the nose (front true). Null where nothing is hit. */
function reach(g, front, s) {
  const tail = front === 'tail', key = tail ? '_tail' : front ? '_nose' : s > 0 ? '_right' : '_left'; if (g[key]) return g[key]; const T = [];
  for (const pr of g.base) { if (pr.id === M_GLASS) continue; const { P, I } = pr, n = I ? I.length : P.length / 3; for (let i = 0; i < n; i += 3) { const q = []; for (let k = 0; k < 3; k++) { const o = 3 * (I ? I[i + k] : i + k); q.push(front ? P[o + 2] : P[o], P[o + 1], tail ? -P[o] : front ? P[o] : P[o + 2] * s); } if (Math.max(q[2], q[5], q[8]) > 2) T.push(q); } }
  return (g[key] = (u, v) => { let best = null; for (const q of T) { const [a, b, , c, d, , e, f] = q; if ((u < a && u < c && u < e) || (u > a && u > c && u > e) || (v < b && v < d && v < f) || (v > b && v > d && v > f)) continue;
    const D = (d - f) * (a - e) + (e - c) * (b - f); if (Math.abs(D) < 1e-7) continue; const k = ((d - f) * (u - e) + (e - c) * (v - f)) / D, l = ((f - b) * (u - e) + (a - e) * (v - f)) / D, m = 1 - k - l; if (k < -.001 || l < -.001 || m < -.001) continue; const w = k * q[2] + l * q[5] + m * q[8]; if (best == null || w > best) best = w; } return best; });
}
/** Fill gaps, take the highest neighbour, then even it out: a sheet laid over this never sinks into the panel or tears. */
function drape(a, wide = 1) {
  const known = a.map((v, i) => v == null ? -1 : i).filter(i => i >= 0); if (!known.length) return null;
  let q = a.map((v, i) => { if (v != null) return v; let l = -1, r = -1; for (const k of known) { if (k < i) l = k; else { r = k; break; } } return l < 0 ? a[r] : r < 0 ? a[l] : lerp(a[l], a[r], (i - l) / (r - l)); });
  q = q.map((_, i) => Math.max(...q.slice(Math.max(0, i - wide), i + wide + 1))); for (let n = 0; n < 2; n++) q = q.map((v, i) => (q[Math.max(0, i - 1)] + 2 * v + q[Math.min(q.length - 1, i + 1)]) / 4); return q;
}
/** The KRYZIXS door band: one printed vinyl moulded over the body from arch to arch, the same on every car. */
function sideBand(b, g, x0, x1, y0, h, lite) {
  const n = lite ? 10 : 30, m = lite ? 2 : 6, lean = h * .45;
  for (const s of [-1, 1]) { const at = reach(g, false, s), grid = []; for (let j = 0; j <= m; j++) { const y = y0 + h * (1 - j / m), row = []; for (let i = 0; i <= n; i++) row.push(at(lerp(x0, x1, i / n) + lean * (.5 - j / m), y)); grid.push(drape(row)); }
    if (grid.some(r => !r)) continue; for (let i = 0; i <= n; i++) { const c = drape(grid.map(r => r[i])); grid.forEach((r, j) => { r[i] = c[j]; }); }
    BIKE.skin(b, grid.map((r, j) => r.map((z, i) => [lerp(x0, x1, i / n) + lean * (.5 - j / m), y0 + h * (1 - j / m), (z + .07) * s])), (u, v) => VX.Scene.uv('kry', s > 0 ? u : 1 - u, v, .75), M_DECAL); }
}
/** Side skirts: one clean blade that follows the sill between the arches. */
function skirts(b, g, x0, x1, low, lite) {
  const n = lite ? 6 : 20; for (const s of [-1, 1]) { const at = reach(g, false, s), a = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); let z = null; for (const y of [.35, .8, 1.3, 1.8]) { const v = at(x, low + y); if (v != null && (z == null || v > z)) z = v; } a.push(z); } const z = drape(a, 2); if (!z) continue;
    const row = (y, out) => z.map((v, i) => { const e = Math.min(1, Math.min(i, n - i) / n * 9); return [lerp(x0, x1, i / n), low + y, (v + out * (.35 + .65 * e)) * s]; }); surf(b, [row(.8, -.5), row(.74, .06), row(.36, .24), row(.1, .4), row(0, .38), row(0, -1.2)], () => [CARBON, M_CARBON]); }
}
/** Front splitter: a flat blade cut to the shape of the nose. */
function splitter(b, g, B, w, lite) {
  const n = lite ? 8 : 24, low = B.mny, at = reach(g, true), a = []; for (let i = 0; i <= n; i++) { const z = lerp(-w, w, i / n); let x = null; for (const y of [.3, .8, 1.4, 2.0]) { const v = at(z, low + y); if (v != null && (x == null || v > x)) x = v; } a.push(x); } const f = drape(a); if (!f) return;
  const row = (dx, y) => f.map((x, i) => [x + dx, low + y, lerp(-w, w, i / n)]); surf(b, [row(-2.4, .22), row(.55, .2), row(.62, .12), row(.55, .04), row(-2.4, .02)], () => [CARBON, M_CARBON]);
  for (const s of [-1, 1]) { const x = s > 0 ? f[n] : f[0]; b.beam([x - 2.2, low + .5, s * w], [x + .45, low + .36, s * w], .38, .07, CARBON, M_CARBON); }
}function bodyAero(b, g, spec, look, lite) {
  const B = bodyBox(g), sp = look.spoiler, kit = look.kit, w = B.hw * 0.8, x0 = B.mnx, y = B.deck, low = B.mny;
  if (sp === 1) b.box(x0 + 0.9, y + 0.12, 0, 0.6, 0.16, w * 0.85, CARBON);
  else if (sp === 2) { b.box(x0 + 1.7, y + 0.28, 0, 1.4, 0.3, w * 0.8, PAINT, M_PAINT); b.box(x0 + 0.5, y + 0.66, 0, 0.4, 0.14, w * 0.8, PAINT, M_PAINT); }
  else if (sp === 3 || sp === 4) { const wx = x0 + 2.3, h = y + (sp === 4 ? 3.7 : 3.0);
    b.box(wx, h, 0, 1.7, 0.14, w, CARBON); b.box(wx - 1.6, h + 0.28, 0, 0.12, 0.3, w, WHITE, M_ACCENT);
    for (const s of [-1, 1]) { b.box(wx, h + 0.1, (w + 0.06) * s, 2.0, 0.8, 0.07, CARBON); const z = w * 0.45 * s;
      if (sp === 3) b.beam([wx + 0.5, y - 0.3, z], [wx + 0.1, h - 0.1, z], 0.22, 0.9, INK);
      else { b.beam([wx + 1.3, y - 0.3, z], [wx + 0.7, h + 0.9, z], 0.2, 0.6, INK); b.beam([wx + 0.7, h + 0.9, z], [wx - 0.1, h + 0.15, z], 0.2, 0.6, INK); } } }
  if (kit >= 1) splitter(b, g, B, w, lite);
  const s0 = spec.ax[1] + spec.r + 0.9, s1 = spec.ax[0] - spec.r - 0.9; // between the wheel arches
  if (kit >= 2) skirts(b, g, s0, s1, low, lite);
  if (kit === 2) { for (const s of [-1, 1]) for (const k of [0, 1]) b.beam([B.mxx - 2.2 - k * 1.2, low + 2.0 + k * 0.7, w * 1.02 * s], [B.mxx - 3.5 - k * 1.2, low + 2.4 + k * 0.7, w * 1.12 * s], 0.06, 0.55, CARBON);
    for (let k = -3; k <= 3; k++) b.beam([x0 + 2.6, low + 0.3, k * w * 0.14], [x0 + 0.3, low + 1.7, k * w * 0.14], 0.07, 0.5, CARBON); }
  if (kit === 3) sideBand(b, g, s0 + 0.5, s1 - 0.5, low + 1.75, 2.5, lite);
}
/** The MODDED number plate in its frame, set flat on the tail. */
function moddedPlate(b, g) {
  const B = bodyBox(g), at = reach(g, 'tail'), W = 4.7, H = 1.08, y = B.mny + PLATE_Y; let x = null;
  for (const dy of [-.5, 0, .5]) for (const z of [-2.2, -1.1, 0, 1.1, 2.2]) { const v = at(z, y + dy * H); if (v != null && (x == null || v > x)) x = v; } if (x == null) return; x = -x;
  b.box(x + .1, y, 0, .2, H / 2 + .13, W / 2 + .13, INK); b.box(x - .1, y, 0, .03, H / 2, W / 2, WHITE); VX.Scene.print(b, 'modded', x - .15, y, 0, W, H, 'x-', .25);
}
/** Even out the shading of a coarse body: corners share a normal wherever neighbouring faces meet at less than the crease angle. */
function smoothBody(g, crease = .80) {
  for (const list of [g.base, g.lod]) if (list) for (const pr of list) { if (pr.id === M_GLOW) continue;
    const { P, I } = pr, n = I ? I.length : P.length / 3, F = n / 3, at = i => 3 * (I ? I[i] : i), Q = new Float32Array(n * 3), N = new Float32Array(n * 3), fn = new Float32Array(F * 3), near = new Map(), key = o => Math.round(P[o] * 60) + ',' + Math.round(P[o + 1] * 60) + ',' + Math.round(P[o + 2] * 60);
    for (let f = 0; f < F; f++) { const a = at(f * 3), b = at(f * 3 + 1), c = at(f * 3 + 2), p = o => [P[o], P[o + 1], P[o + 2]], v = cross(sub(p(b), p(a)), sub(p(c), p(a))); fn.set(v, f * 3); for (let k = 0; k < 3; k++) { const q = key(at(f * 3 + k)); (near.get(q) || near.set(q, []).get(q)).push(f); } }
    for (let i = 0; i < n; i++) { const o = at(i), f = (i / 3 | 0) * 3, l = Math.hypot(fn[f], fn[f + 1], fn[f + 2]) || 1e-9, s = [0, 0, 0]; for (const e of near.get(key(o))) { const x = fn[e * 3], y = fn[e * 3 + 1], z = fn[e * 3 + 2], m = Math.hypot(x, y, z) || 1e-9; if ((x * fn[f] + y * fn[f + 1] + z * fn[f + 2]) / (m * l) > crease) { s[0] += x; s[1] += y; s[2] += z; } } N.set(norm(s), i * 3); Q[i * 3] = P[o]; Q[i * 3 + 1] = P[o + 1]; Q[i * 3 + 2] = P[o + 2]; }
    if (pr.vertexColor) continue; pr.P = Q; pr.N = N; pr.I = null; }
}
/** Seats, dash and wheel, sized to the glasshouse so they fit any body. */
function cabin(b, g) {
  let a = [1e9, 1e9, 1e9], c = [-1e9, -1e9, -1e9]; for (const pr of g.base) if (pr.id === M_GLASS) for (let i = 0; i < pr.P.length; i += 3) { if (Math.abs(pr.P[i]) > 9) continue; for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], pr.P[i + k]); c[k] = Math.max(c[k], pr.P[i + k]); } }
  if (c[0] < a[0]) return; const x0 = a[0], L = c[0] - a[0], y1 = c[1], hw = Math.min(6.2, c[2]) - 1.0, H = clamp(y1 - a[1], 2.6, 4.2), y = y1 - H, black = [.03, .031, .036], hide = [.10, .10, .115];
  b.box(x0 + L * .5, y - .35, 0, L * .42, .1, hw, black); b.box(x0 + L * .16, y + .1, 0, .15, .55, hw * .9, black); // floor and rear bulkhead
  limbLoft(b, [[x0 + L * .76, y + H * .22, -hw * .95, .7, .42, black, 0], [x0 + L * .74, y + H * .25, 0, .8, .46, black, 0], [x0 + L * .76, y + H * .22, hw * .95, .7, .42, black, 0]], 10, 4, [1, 0, 0], { e: 3 }); // dash
  for (const s of [-1, 1]) { const X = x0 + L * .42, z = hw * .47 * s, W = hw * .27; limbLoft(b, [[X + 1.7, y - .1, z, W, .32, hide, M_CLOTH], [X, y - .15, z, W * 1.05, .4, hide, M_CLOTH], [X - .55, y + H * .22, z, W * 1.12, .36, hide, M_CLOTH], [X - 1.0, y + H * .46, z, W * .98, .3, hide, M_CLOTH], [X - 1.15, y + H * .58, z, W * .5, .2, hide, M_CLOTH], [X - 1.2, y + H * .68, z, W * .62, .24, hide, M_CLOTH], [X - 1.25, y + H * .76, z, W * .4, .16, hide, M_CLOTH]], 12, 3, [0, 0, 1], { e: 3 }); b.beam([X - .95, y + H * .1, z + W * .45], [X - 1.02, y + H * .46, z + W * .45], .05, .12, WHITE, M_ACCENT); }
  const sw = [x0 + L * .64, y + H * .34, -hw * .47], ring = []; for (let i = 0; i <= 16; i++) { const t = i / 16 * TAU; ring.push([sw[0] - Math.sin(t) * .3, sw[1] + Math.sin(t) * .62, sw[2] + Math.cos(t) * .66]); } BIKE.sweep(b, ring, .075, black, 0, 6, 1, false); b.beam([sw[0], sw[1], sw[2] - .6], [sw[0], sw[1], sw[2] + .6], .07, .1, black); b.beam(sw, [sw[0] + 1.1, sw[1] - .35, sw[2]], .1, .1, black);
}
function glbCar(veh, look, lite) {
  const v7 = CONFIG.vehicles[veh].id === 'rx7', g = GLB[veh], spec = CARS[veh], main = lite && g.lod ? 'lod' : 'base', b = new Mesher(lite ? 14000 : 40000), parts = [main];
  if (look.spoiler && g['sp' + look.spoiler]) parts.push('sp' + look.spoiler);
  if (look.kit && g['kit' + look.kit]) parts.push('kit' + look.kit);
  const W = [.95, .95, .93], roundels = [], glass = lite ? null : new Mesher(4000);
  // race number: find the door and bonnet points on the actual body
  if (look.livery === 4) { const xd = lerp(spec.ax[0] - spec.r - 1.3, spec.ax[1] + spec.r + 1.3, 0.45), xb = lerp(spec.st[0][0], spec.ax[0], 0.4) - 2;
    const best = [{ d: 1e9 }, { d: 1e9 }, { d: 1e9 }];
    for (const pr of g.base) { if (pr.id !== M_PAINT) continue; const { P, N, I } = pr, cnt = I ? I.length : P.length / 3;
      for (let i = 0; i < cnt; i += 3) { const a = (I ? I[i] : i) * 3; const x = P[a], y = P[a + 1], z = P[a + 2], nx = N[a], ny = N[a + 1], nz = N[a + 2];
        const sill = stAt(spec.st, x, 3), sh = stAt(spec.st, x, 4), ty = lerp(sill, sh, 0.47);
        if (Math.abs(nz) > 0.85) { const k = nz > 0 ? 0 : 1, d = (x - xd) ** 2 + (y - ty) ** 2; if (d < best[k].d) best[k] = { d, p: [x, y, z], n: [nx, ny, nz] }; }
        if (ny > 0.9) { const d = (x - xb) ** 2 + z * z; if (d < best[2].d) best[2] = { d, p: [x, y, z], n: [nx, ny, nz] }; } } }
    for (const B of best) if (B.p) roundels.push({ p: B.p, n: B.n, r: 2.1 }); }
  const fns = liveryFields(spec, look.livery, roundels);
  for (const name of parts) for (const pr of g[name] || []) {
    const { P, N, I, id, col } = pr, cnt = I ? I.length : P.length / 3, paint = id === M_PAINT && name === main && fns.length;
    const emit = (T, cls) => { const m = cls === 1 ? M_ACCENT : cls === 2 ? 0 : id, c = cls === 2 ? W : col; for (const v of T) { let k = c; if (m === M_GLOW && v7 && k[2] > .5) k = [1, .95, .62]; (glass && m === M_GLASS ? glass : b).v(v.p, v.n[0], v.n[1], v.n[2], k, m); } };
    for (let i = 0; i < cnt; i += 3) {
      const T = [0, 1, 2].map(k => { const q = (I ? I[i + k] : i + k) * 3; return { p: [P[q], P[q + 1], P[q + 2]], n: [N[q], N[q + 1], N[q + 2]] }; });
      if (paint) clipTri(b, T, fns, 0, emit); else emit(T, 0);
    }
  }
  if (FIXED_BODY.has(CONFIG.vehicles[veh].id)) bodyAero(b, g, spec, look, lite);
  for (const R of roundels) { const n = R.n, side = Math.abs(n[2]) > 0.5, u = side ? (n[2] > 0 ? [1, 0, 0] : [-1, 0, 0]) : [0, 0, -1], v0 = side ? norm(cross(n, u)) : [-1, 0, 0], v = side && v0[1] < 0 ? mulv(v0, -1) : v0;
    digits(b, look.num, add(R.p, mulv(n, 0.06)), u, v, side ? 2.4 : 2.3, INK, 0); }
  if (!lite) cabin(b, g);
  if (isGolden(veh)) { for (let i = 9; i < b.n * 10; i += 10) if (b.a[i] === M_PAINT) b.a[i] = M_GOLD; moddedPlate(b, g); }
  if (!lite) for (const x of spec.ax) for (const s of [-1, 1]) { const R = spec.r, z = (spec.tw + spec.ty * .33) * s; limbLoft(b, [[-.44, .22], [-.52, 0], [-.44, -.22]].map(([u, v], i) => [x + u * R, R + v * R * 1.2, z, R * (i === 1 ? .12 : .09), spec.ty * .2, WHITE, M_ACCENT]), 10, 3, [1, 0, 0], { e: 3.4 }); } // callipers stay still while the wheel turns
  b.glass = glass; return b;
}
/* Blender scenery (models/props.glb): race.html's track builder asks PROPS.draw for trees,
   pines, rocks and bushes, and falls back to its own shapes until the file has loaded. */
const PROPS = window.PROPS = {
  ready: false, g: null,
  draw(b, kind, tint, u, opt = {}) {
    if (!this.ready) return false; const list = this.g[kind]; if (!list || !list.length) return false;
    const prims = list[Math.min(list.length - 1, Math.floor(u * list.length))], top = prims.top, snow = [0.93, 0.96, 1];
    for (const pr of prims) { const { P, N, I, leaf, rock, col } = pr, cnt = I ? I.length : P.length / 3;
      for (let i = 0; i < cnt; i += 3) {
        let ny = 0, yy = 0; for (let k = 0; k < 3; k++) { const q = (I ? I[i + k] : i + k) * 3; ny += N[q + 1] / 3; yy += P[q + 1] / 3; }
        const c = leaf ? (opt.snow && ny > 0.45 ? snow : mulv(tint, 0.66 + 0.5 * clamp(yy / top, 0, 1) + 0.1 * ny)) : rock ? mulv(tint, 0.8 + 0.3 * ny) : col;
        for (let k = 0; k < 3; k++) { const q = (I ? I[i + k] : i + k) * 3; b.v([P[q], P[q + 1], P[q + 2]], N[q], N[q + 1], N[q + 2], c, 0); } } }
    return true;
  }
};
/** Fetch every Blender body, then swap it in for cars already on screen. */
const modelBase = new URL('models/', document.currentScript?.src || location.href);
const modelJobs = new Map();
/* Every body carries a full mesh (base) and a light one (lod) used for rivals, traffic, ghosts and shadows. */
const modelFiles = {gt:'gt-chiron-lite', c8:'c8-revuelto-cc-lite', pulse:'pulse-jesko-cc-lite', vetted:'corvette'};

const MODEL_VERSION = '20261225a', MODEL_STALL = 20000, MODEL_TRIES = 3, modelListeners = new Set();
const modelQueue = [], told = new Map(); // the last state each ride's screen was told about
let modelsActive = 0;
const tellModel = index => { for (const f of modelListeners) try { f(index, modelJobs.get(index)); } catch (e) { console.error(e); } const st = modelJobs.get(index)?.state; if (R3.gl && told.get(index) !== st && (UI.open === 'select' || UI.open === 'vxgarage')) UI.sync(); told.set(index, st); };
/** Download one ride's body. The ride on screen starts first, then every other one downloads alongside it. */
function requestRideModel(index, retry = false, urgent = false) {
  const vehicle = CONFIG.vehicles[index];
  const old = modelJobs.get(index);
  if (old && urgent) old.urgent = true;
  if (old && !(retry && old.state === 'error')) { if (urgent && old.queued) { modelQueue.splice(modelQueue.indexOf(old), 1); modelQueue.unshift(old); pumpModels(); } return old.promise; }
  const file = vehicle.id === 'ridge' && referenceBike ? 'ridge-reference' : modelFiles[vehicle.id] || vehicle.id;
  const job = { state: 'loading', file, index, retry, loaded: 0, total: 0, queued: true, urgent: urgent || retry, promise: null, error: '' };
  job.promise = new Promise(resolve => { job.resolve = resolve; });
  modelJobs.set(index, job);
  if (isBike(index)) { GLB[index] = { base: [] }; job.state = 'ready'; job.queued = false; job.resolve(true); refresh(index); tellModel(index); return job.promise; }
  if (urgent || retry) modelQueue.unshift(job); else modelQueue.push(job);
  pumpModels(); tellModel(index);
  return job.promise;
}
function pumpModels() {
  while (modelsActive < 8 && modelQueue.length) {
    const job = modelQueue.shift(); job.queued = false; modelsActive++; fetchModel(job).finally(() => { modelsActive--; pumpModels(); }); }
}
const racing = () => G.phase === 'run' || G.phase === 'count' || G.phase === 'sand';
const nap = ms => new Promise(r => setTimeout(r, ms));
/** Bodies are unpacked one at a time, the ride on screen first. Unpacking costs a few frames, so rides nobody is looking at wait until the race is over. */
const unpackQueue = []; let unpacking = false;
function unpackTurn(job) { return new Promise(go => { unpackQueue.push({ job, go }); if (!unpacking) nextUnpack(); }); }
async function nextUnpack() {
  unpacking = true;
  while (unpackQueue.length) {
    let i = unpackQueue.findIndex(q => q.job.urgent || q.job.index === settings.vehicle);
    if (i < 0) { if (racing()) { await nap(800); continue; } i = 0; }
    const q = unpackQueue.splice(i, 1)[0]; await new Promise(done => { q.job.unpacked = done; q.go(); }); await nap(16);
  }
  unpacking = false;
}
/** One download. It is given up only when nothing arrives for a while, so a slow connection is fine. */
async function downloadModel(job, url, fresh) {
  const { index } = job, abort = new AbortController(); let timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => abort.abort(), MODEL_STALL); };
  alive(); job.loaded = 0; job.total = 0;
  try {
    const response = await fetch(url, { cache: fresh ? 'reload' : 'default', signal: abort.signal, priority: job.urgent ? 'high' : 'low' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    // GitHub Pages gzips .glb files: Content-Length is then the compressed size, so it only drives progress for plain responses.
    const encoded = !!(response.headers.get('content-encoding') || '').replace(/identity/i, '').trim();
    job.total = encoded ? 0 : +response.headers.get('content-length') || 0;
    if (!response.body || !response.body.getReader) return await response.arrayBuffer();
    const reader = response.body.getReader(), parts = []; let at = 0, lastTell = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break;
      alive(); parts.push(value); at += value.length; job.loaded = at;
      if (performance.now() - lastTell > 150) { lastTell = performance.now(); tellModel(index); } }
    if (job.total && at < job.total) throw new Error('Download ended early');
    const out = new Uint8Array(at); let o = 0; for (const part of parts) { out.set(part, o); o += part.length; }
    return out.buffer;
  } finally { clearTimeout(timer); }
}
async function fetchModel(job) {
  const { index, file } = job, vehicle = CONFIG.vehicles[index];
  const url = new URL(file + '.glb', modelBase);
  url.searchParams.set('v', MODEL_VERSION);
  if (job.retry) url.searchParams.set('retry', String(Date.now()));
  try {
    let buffer;
    for (let n = 1; !buffer; n++) try { buffer = await downloadModel(job, url, job.retry || n > 1); }
      catch (error) { if (n >= MODEL_TRIES) throw error; await nap(700 * n); }
    await unpackTurn(job);
    const model = parseGLB(buffer);
    if (!model.base?.length) throw new Error('Missing vehicle exterior');
    GLB[index] = model;
    job.state = 'ready';
    refresh(index);
  } catch (error) {
    job.state = 'error';
    job.error = error.name === 'AbortError' ? 'timeout' : String(error.message || error);
    console.warn('model', vehicle.id, job.error);
  } finally {
    if (job.unpacked) job.unpacked();
    tellModel(index);
    job.resolve(job.state === 'ready');
  }
}
function loadModels() {
  fetch(new URL('props.glb', modelBase)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(buf => {
    const g = parseGLB(buf), out = {};
    for (const [name, prims] of Object.entries(g)) { const kind = name.replace(/\d+$/, ''); let top = 1;
      for (const p of prims) { p.leaf = p.name === 'leaf'; p.rock = p.name === 'rock'; for (let i = 1; i < p.P.length; i += 3) top = Math.max(top, p.P[i]); }
      prims.top = top; (out[kind] = out[kind] || []).push(prims); }
    PROPS.g = out; PROPS.ready = true; if (R3.gl && R3.trk && !G.trk?.def.gtk) R3.soon();
  }).catch(e => console.warn('props', e));
  // the saved ride first, then the rides the menu shows, then the rest
  const first = Number.isInteger(settings.vehicle) && CONFIG.vehicles[settings.vehicle] ? settings.vehicle : 0;
  const order = [first, ...['c8', 'pulse', 'gt'].map(id => CONFIG.vehicles.findIndex(v => v.id === id)), ...CONFIG.vehicles.keys()];
  const retired = new Set(['ray', 'iron', 'rally', 'f10', 'bee', 'mx']); // no longer offered: never downloaded
  const rest = () => { for (const index of order) if (index >= 0 && !modelJobs.has(index) && !retired.has(CONFIG.vehicles[index].id) && !CONFIG.vehicles[index].only) requestRideModel(index); };
  // everything downloads at once; the saved ride just gets a short head start
  // the owner's cars join in once that account is known
  const signedIn = fn => { const go = () => { if (typeof Site !== 'undefined' && Site.onUser) Site.onUser(fn); }; if (document.readyState === 'loading') addEventListener('DOMContentLoaded', go); else go(); }; // session.js loads after this file
  signedIn(() => { let n = 0; const mine = () => { if (Site.me) CONFIG.vehicles.forEach((v, i) => { if (v.only && !v.hidden && !modelJobs.has(i)) requestRideModel(i); }); else if (++n < 20) setTimeout(mine, 400); }; mine(); });
  let started = false; const go = () => { if (!started) { started = true; rest(); } };
  requestRideModel(first, false, true).then(go); setTimeout(go, 600);
}
function refresh(veh) {
  if (!R3.gl) return;
  for (const [k, a] of [...cache]) if (+k.split('.')[0] === veh) { cache.delete(k); if (!inUse(a)) for (const m of [a.body, a.rider, a.wheel, a.front, a.glass]) if (m) releaseOutfitMesh(m); }
  if (R3.vehicles && R3.vehicles[veh]) { const old = R3.vehicles[veh].body; const art = buildArt(veh, cleanLook(veh, null), true); R3.vehicles[veh].body = R3.mesh(art.b.data()); R3.vehicles[veh].front = art.frontB ? R3.mesh(art.frontB.data()) : null; R3.vehicles[veh].axis = art.axis || null; R3.vehicles[veh].wheelPair = wheelPair(veh, cleanLook(veh, null).rims, true); R3.vehicles[veh].wheelCenters = isBike(veh) ? axleHeights(veh) : GLB[veh]?.frontwheel ? bikeWheelCenters[CONFIG.vehicles[veh].id] : null; if (art.riderB && !R3.vehicles[veh].rider) R3.vehicles[veh].rider = R3.mesh(art.riderB.data()); if (old) releaseOutfitMesh(old); }
  for (const c of G.cars || []) if (c.veh === veh && c.look) Car.dress(c, c.look);
  if (VX.garage && VX.garage.refresh) try { VX.garage.refresh(); } catch (e) { /* closed */ }
}
/** Build geometry for one vehicle and look. Returns {body, rider, wheel, wheels, r, w, bike}. */
const bikeWheelCenters = {
  viper: [4.25, 4.25], nomad: [4.25, 4.25], stroker: [4.25, 4.25],
  bee: [3.651, 3.349], mx: [3.4063, 3.5937],
  ridge: referenceBike ? [4.2428, 4.1572] : [4.321, 4.079], volt: [4.2843, 4.1157]
};
const importedWheels = new Map(), axleHeights = veh => CONFIG.vehicles[veh].moto ? [4.2, 4.2] : [3.5, 3.5];
/** Measure a dirt bike: the steering axis runs up the fork tubes, through the front axle. */
function steerRig(model, axle) {
  const pts = []; for (const pr of model.base) if (/fork/i.test(pr.name)) { const P = pr.P; for (let i = 0; i < P.length; i += 3) if (P[i] > 3) pts.push([P[i], P[i + 1], P[i + 2]]); } // front forks only, not the rear shock
  if (pts.length < 30) return null;
  pts.sort((a, b) => a[1] - b[1]); const n = Math.max(3, Math.floor(pts.length * 0.12)), avg = l => [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length, 0];
  const B = axle, T = avg(pts.slice(-n)), len = Math.hypot(T[0] - B[0], T[1] - B[1]); if (len < 3) return null;
  const d = [(T[0] - B[0]) / len, (T[1] - B[1]) / len, 0], fwd = [d[1], -d[0]]; // fwd: square to the forks, pointing ahead
  const forkZ = pts.reduce((s, p) => s + Math.abs(p[2]), 0) / pts.length;
  const rel = p => { const x = p[0] - B[0], y = p[1] - B[1], t = x * d[0] + y * d[1], s = x * fwd[0] + y * fwd[1]; return { t, s }; };
  // the bar ends: the widest point near the top of the forks
  let bar = [T[0], T[1] + 1, 3.6];
  for (const pr of model.base) { const P = pr.P; for (let i = 0; i < P.length; i += 3) { const r = rel([P[i], P[i + 1]]); if (r.t > len - 1.2 && r.t < len + 3 && Math.abs(r.s) < 2.4 && Math.abs(P[i + 2]) > bar[2]) bar = [P[i], P[i + 1], Math.abs(P[i + 2])]; } }
  let skid = 99; for (const pr of model.base) { const P = pr.P; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i] + 0.5) < 3 && Math.abs(P[i + 2]) < 1.5) skid = Math.min(skid, P[i + 1]); }
  return { B, T, d, fwd, len, forkZ, bar, skid: skid < 99 ? skid : 4, rel,
    isFront(tri, pr) { const c = [0, 1].map(k => (tri[0].p[k] + tri[1].p[k] + tri[2].p[k]) / 3), r = rel(c), z = Math.abs((tri[0].p[2] + tri[1].p[2] + tri[2].p[2]) / 3);
      if (/fork/i.test(pr.name) && c[0] > 3) return true;
      if (r.t < -1.5 || r.t > len + 4) return false;
      if (r.s > 0.7) return true;                                // front guard, number board
      if (r.t > len - 1.0 && r.s > -1.6 && (z > 1.9 || r.t > len)) return true; // bars, clamps, levers
      return Math.abs(r.s) < 0.6 && z < forkZ + 0.6 && z > forkZ - 0.9 && r.t < len - 1.0; } };
}
function motoParts(body, front, rig, model, look) {
  const { B, d, fwd, len, forkZ, bar } = rig, at = (t, s, z) => [B[0] + d[0] * t + fwd[0] * s, B[1] + d[1] * t + fwd[1] * s, z];
  const dark = [.06, .06, .07], nrm = [fwd[0], fwd[1], 0];
  if (look.spoiler === 1 || look.spoiler === 2) for (const s of [-1, 1]) front.beam(at(1.2, 0.45, (forkZ + 0.15) * s), at(5.2, 0.45, (forkZ + 0.15) * s), 0.7, 0.45, WHITE, M_ACCENT); // fork guards
  if (look.spoiler === 2) { const c = at(len + 0.6, 2.0, 0); front.box(c[0], c[1], 0, 0.45, 1.9, 2.2, dark); const g = at(len + 2.2, 2.35, 0); front.box(g[0], g[1], 0, 0.12, 0.9, 1.6, GLASS, M_GLASS); disc(front, at(len - 0.4, 2.5, 0), nrm, 0.75, LAMP, M_GLOW, 16); } // rally tower
  if (look.spoiler === 3) { disc(front, at(len - 2.2, 1.7, 0), nrm, 1.05, dark, 0, 18); disc(front, at(len - 2.2, 1.78, 0), nrm, 0.8, LAMP, M_GLOW, 18); } // headlight on the number board
  if (look.kit >= 1 && look.kit <= 2) for (const s of [-1, 1]) { // hand guards wrap the bar ends
    front.beam([bar[0] - 0.4, bar[1] - 0.1, (bar[2] - 0.2) * s], [bar[0] + 1.3, bar[1] + 0.25, (bar[2] - 0.5) * s], 0.75, 0.16, WHITE, M_ACCENT);
    front.beam([bar[0] + 1.3, bar[1] + 0.25, (bar[2] - 0.5) * s], [bar[0] + 1.0, bar[1] + 0.1, (bar[2] - 2.0) * s], 0.6, 0.14, WHITE, M_ACCENT); }
  if (look.kit === 2) { for (const s of [-1, 1]) body.beam([3.4, rig.skid + 0.9, 1.6 * s], [-2.4, rig.skid + 0.7, 1.7 * s], 0.6, 0.12, CARBON); // frame guards
    front.box(...at(len - 2.4, 1.55, 0), 0.12, 1.3, 1.5, CARBON); }
  if (look.kit === 3) { body.box(0.2, rig.skid - 0.12, 0, 3.4, 0.14, 1.35, ALU, M_METAL); for (const s of [-1, 1]) body.beam([3.6, rig.skid - 0.1, 1.35 * s], [3.0, rig.skid + 1.4, 1.5 * s], 0.2, 0.5, ALU, M_METAL); } // skid plate
}
function importedBody(veh, look, lite) {
  const model = GLB[veh];
  if (!model?.base) return null;
  const kind = KIND(veh), id = CONFIG.vehicles[veh].id;
  if (kind === 'formula') return look.livery ? null : meshFromPrimitives(model.base);
  const body = new Mesher(40000);
  const stripe = (pos) => .25 - Math.abs(pos[1] + .23 * pos[0] - (kind === 'gp' ? 8.4 : 10));
  const flash = (pos) => pos[0] - 3.4;
  const tail = (pos) => -pos[0] - 3.4;
  const livery = [null, stripe, kind === 'gp' ? flash : tail, null, stripe][look.livery];
  let number = null;
  /* Dirt bikes get a real front end: the forks, bars, front guard and number board are cut out
     of the body and pivot about the steering axis (found from the fork tubes themselves). */
  const rig = kind === 'moto' ? steerRig(model, [9.4, (bikeWheelCenters[id] || [4.2])[0], 0]) : null, front = rig ? new Mesher(40000) : null;
  for (const primitive of lite && model.lod || model.base) {
    const { P,N,I,col,vertexColor,id:material } = primitive;
    const count = I ? I.length : P.length / 3;
    for (let i=0;i<count;i+=3) {
      const triangle = [0,1,2].map(k => {
        const at = 3 * (I ? I[i+k] : i+k);
        return {p:[P[at],P[at+1],P[at+2]],n:[N[at],N[at+1],N[at+2]], color: primitiveColor(vertexColor, at / 3, P.length / 3, col)};
      });
      const into = rig && rig.isFront(triangle, primitive) ? front : body;
      const emit = (vertices, accent) => {
        for (const v of vertices) into.v(v.p,...v.n,v.color || col,accent ? M_ACCENT : material);
      };
      if (livery && material === M_PAINT) clipTri(body, triangle, [[livery,1]], 0, emit);
      else emit(triangle, 0);
      if (look.livery >= 3 && material === M_PAINT) for (const v of triangle) {
        if (v.n[2] < .92) continue;
        const target = id === 'mx' ? 1.8 : -.8;
        const score = (v.p[0] - target)**2 + (v.p[1]-8.9)**2;
        if (!number || score < number.score) number = { ...v, score };
      }
    }
  }
  if (number) {
    const p = add(number.p,[0,0,.10]);
    disc(body,p,[0,0,1],.87,[.92,.94,.96],M_FLAT,18);
    digits(body,look.num,add(p,[0,0,.03]),[1,0,0],[0,1,0],1.1,INK,0);
  }
  if (rig) { motoParts(body, front, rig, model, look); body.front = front; body.axis = { p: rig.B, d: rig.d }; return body; }
  const racing = id === 'mx';
  if (look.spoiler && racing) {
    body.beam([5.85,12.1,-.74],[5.85,12.1,.74],.12,.72,PAINT,M_PAINT,1.05);
  } else if (look.spoiler) {
    const x=id === 'bee' ? 5.6 : 6.1;
    if (look.spoiler === 1) for (const side of [-1,1]) body.beam([x+1.68,5,.94*side],[x+.77,7.5,.94*side],.12,.18,WHITE,M_ACCENT);
    else body.box(x,13.2,0,.25,.49,1.14,GLASS,M_GLASS);
  }
  if (look.kit) for (const side of [-1,1]) {
    if (racing) body.beam([6.2,8.1,1.68*side],[5.8,8.06,2.43*side],.08,.26,CARBON);
    else {
      const x=id === 'bee' ? 4.7 : 5.25;
      body.beam([x,13.6,3.08*side],[x+.62,13.55,2.16*side],.085,.20,WHITE,M_ACCENT);
    }
  }
  return body;
}

/** Front and rear wheels differ on the dirt bikes. Rivals share one light pair. */
function wheelPair(veh, rims, lite) {
  if (isBike(veh)) { const v = CONFIG.vehicles[veh], r = v.moto ? 4.2 : 3.5, k = [v.id, rims, !!lite].join(); if (!importedWheels.has(k)) importedWheels.set(k, [true, false].map(front => R3.mesh(BIKE.wheel(r, front, rims, lite, !v.moto).data()))); return importedWheels.get(k); }
  if (!GLB[veh]?.frontwheel || !GLB[veh]?.rearwheel) return null;
  if (!importedWheels.has(veh)) importedWheels.set(veh, [GLB[veh].frontwheel,GLB[veh].rearwheel]
    .map(parts => R3.mesh(meshFromPrimitives(parts).data())));
  return importedWheels.get(veh);
}
VX.importGeometry = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Geometry could not be loaded');
  return meshFromPrimitives(parseGLB(await response.arrayBuffer()).base);
};

function primitiveColor(colors, index, total, fallback) {
  if (!colors) return fallback;
  const offset = index * (colors.length / total);
  const divisor = colors instanceof Uint8Array ? 255 : colors instanceof Uint16Array ? 65535 : 1;
  return [colors[offset] / divisor, colors[offset + 1] / divisor, colors[offset + 2] / divisor];
}

function meshFromPrimitives(primitives) {
  const body = new Mesher(40000);
  for (const { P, N, I, id, col, vertexColor } of primitives) {
    const count = I ? I.length : P.length / 3;
    for (let i = 0; i < count; i++) {
      const at = 3 * (I ? I[i] : i);
      body.v([P[at], P[at + 1], P[at + 2]], N[at], N[at + 1], N[at + 2], primitiveColor(vertexColor, at / 3, P.length / 3, col), id);
    }
  }
  return body;
}

/** Until a ride's own model has loaded (or after it failed), it is drawn as nothing at all: never as a stand-in body. */
function buildArt(veh, look, lite) {
  if (GLB[veh]) return buildArtNow(veh, look, lite);
  return { ...buildArtNow(veh, look, true, true), b: new Mesher(4), wheelB: new Mesher(4), riderB: null, wheels: [], pending: true };
}
/** probe: only the numbers (wheel size and places), without building any geometry */
function buildArtNow(veh, look, lite, probe) {
  const kind = KIND(veh), v = CONFIG.vehicles[veh];
  if (kind === 'car') { const spec = CARS[veh], wide = look.kit === 1 && !FIXED_BODY.has(v.id), tw = spec.tw + (wide ? 0.7 : 0), ty = spec.ty + (wide ? 0.15 : 0), base = { kind, r: spec.r, w: ty, wheels: onAxles(spec.ax[0], spec.ax[1], tw) };
    return probe ? base : { ...base, b: GLB[veh] ? glbCar(veh, look, lite) : buildCar(spec, look).b, wheelB: carWheel(spec.r, ty, look.rims, undefined, lite) }; }
  if (probe) return kind === 'formula' ? { kind, r: 3.5, w: 1.9, wheels: onAxles(12.5, -12, 8.6) } : kind === 'gp' ? { kind, r: 3.5, w: 0.72, bike: true, riderB: isBike(veh), wheels: [[8.6, 0], [-8.6, 0]] } : { kind, r: 4.2, w: 0.8, bike: true, riderB: true, wheels: [[9.4, 0], [-9.4, 0]] };  if (kind === 'formula') { const b = importedBody(veh, look) || formulaCar(look).b; return { kind, b, wheelB: carWheel(3.5, 1.9, look.rims), r: 3.5, w: 1.9, wheels: onAxles(12.5, -12, 8.6) }; }
  if (isBike(veh)) { const b = BIKE.build(v.id, look, lite), r = v.moto ? 4.2 : 3.5, x = v.moto ? 9.4 : 8.6; return { kind, b, frontB: b.front, axis: b.axis, riderB: motoRider(v.id, lite, look.num), wheelB: new Mesher(4), r, w: v.moto ? .8 : .72, bike: true, wheels: [[x, 0], [-x, 0]] }; }
  if (kind === 'gp') { const imported = importedBody(veh, look, lite); const { b } = v.id === 'bee' && imported ? {b:imported} : gpBike(look, v.id === 'mx', imported, lite); return { kind, b, riderB: v.id === 'bee' && imported ? motoRider(v.id, lite, look.num) : null, wheelB: bikeWheel(3.5, 0.72, look.rims, true), r: 3.5, w: 0.72, bike: true, wheels: [[8.6, 0], [-8.6, 0]] }; }
  const b = importedBody(veh, look, lite) || motoBike(look, v.id === 'volt').b; return { kind, b, frontB: b.front || null, axis: b.axis || null, riderB: motoRider(v.id, lite, look.num), wheelB: bikeWheel(4.2, 0.8, look.rims, false), r: 4.2, w: 0.8, bike: true, wheels: [[9.4, 0], [-9.4, 0]] };
}
// The renderer builds R3.vehicles from VEHICLE_ART at boot: give it the new default models.
CONFIG.vehicles.forEach((v, i) => {
  const look = () => cleanLook(i, null), probe = buildArtNow(i, look(), true, true);
  VEHICLE_ART[i] = { build: () => buildArt(i, look(), true).b, rider: probe.riderB ? () => motoRider(v.id, true) : undefined, r: probe.r, w: probe.w, bike: !!probe.bike, wheels: probe.wheels, wheelBuild: () => probe.bike ? bikeWheel(probe.r, probe.w, look().rims, !CONFIG.vehicles[i].moto) : carWheel(probe.r, probe.w, look().rims, undefined, true) };
});
// The engine's default wheel mesh for each ride comes from wheelMesh(r, w, bike): route it to our wheels.
const wheelFor = new Map(); VEHICLE_ART.forEach(a => wheelFor.set(a.r + '|' + a.w + '|' + !!a.bike, a));
const oldWheel = wheelMesh;
window.wheelMesh = wheelMesh = function (r, w, bike) { const a = wheelFor.get(r + '|' + w + '|' + !!bike); return a ? a.wheelBuild() : oldWheel(r, w, bike); }; // eslint-disable-line no-global-assign
loadModels();

/* ---------- the look store (VX.Car) ---------- */
const KEY = 'vx.car', listeners = [], cache = new Map();
let store = {}; try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') store = o; } catch (e) { /* private mode */ }
const rgb = h => new Float32Array(hex(h));
const inUse = a => (G.cars || []).some(c => c.art === a || (c.art && c.art.light === a)); // a car on track still draws with it, or with its light build
const lookKey = (veh, L) => [veh, L.rims, L.livery, L.spoiler, L.kit, L.num, wardrobeKey()].join('.');
function wardrobeKey() { try { return localStorage.getItem('vrgtllc.style') || ''; } catch (e) { return ''; } }
function artFor(veh, L, lite) {
  const key = lookKey(veh, L) + (lite ? '.lite' : ''); let a = cache.get(key);
  if (a) { cache.delete(key); cache.set(key, a); if (!lite && a.light) { a.light = artFor(veh, L, true); a.lod = a.light.body; } return a; } // keeps the light build alive with its full one
  if (!GLB[veh] && modelJobs.has(veh)) requestRideModel(veh, false, true); const g = buildArt(veh, L, lite), light = lite || g.pending ? null : artFor(veh, L, true); a = { light, lod: light && light.body, source: GLB[veh] ? modelJobs.get(veh)?.file : null, pending: !!g.pending, r: g.r, w: g.w, bike: !!g.bike, wheels: g.wheels, body: R3.mesh(g.b.data()), front: g.frontB ? R3.mesh(g.frontB.data()) : null, axis: g.axis || null, glass: g.b.glass && g.b.glass.n ? R3.mesh(g.b.glass.data()) : null, rider: g.riderB ? R3.mesh(g.riderB.data()) : null, wheel: R3.mesh(g.wheelB.data()), wheelPair: isBike(veh) || L.rims === cleanLook(veh,null).rims ? wheelPair(veh, L.rims, lite) : null, wheelCenters: isBike(veh) ? axleHeights(veh) : GLB[veh]?.frontwheel ? bikeWheelCenters[CONFIG.vehicles[veh].id] : null, key };
  cache.set(key, a);
  if (cache.size > 40) for (const [k, old] of [...cache]) { if (cache.size <= 32) break; if (light === old || inUse(old)) continue; cache.delete(k); for (const m of [old.body, old.rider, old.wheel, old.front, old.glass]) if (m) releaseOutfitMesh(m); }
  return a;
}
const clampN = (v, lo, hi) => Math.round(clamp(v, lo, hi));
const Car = VX.Car = {
  noGold,
  KEY,
  modelState: index => modelJobs.get(index)?.state || 'loading',
  modelFile: index => modelJobs.get(index)?.file || '',
  /** 0..1 while downloading, or -1 when the size is not known yet */
  modelProgress: index => { const j = modelJobs.get(index); return !j ? -1 : j.state === 'ready' ? 1 : j.total ? Math.min(1, j.loaded / j.total) : -1; },
  modelError: index => modelJobs.get(index)?.error || '',
  retryModel: index => requestRideModel(index, true),
  wantModel: index => requestRideModel(index, false, true),
  onModel: fn => { modelListeners.add(fn); },
  /** [finished, all] car bodies, for the loading line */
  modelCount: () => { let done = 0, all = 0; for (const [i, j] of modelJobs) if (!isBike(i)) { all++; if (j.state !== 'loading') done++; } return [done, all]; },
  DEFAULT: veh => cleanLook(veh, null),
  get: veh => cleanLook(veh, store[CONFIG.vehicles[veh].id]),
  set(veh, look) {
    const L = cleanLook(veh, look); store[CONFIG.vehicles[veh].id] = L; store._t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* full */ }
    if (VX.changed) VX.changed();
    Car.dressPlayer(); listeners.forEach(f => { try { f(veh, L); } catch (e) { console.error(e); } }); return L;
  },
  /** replace the whole store (from the account) */
  load(all) { if (all && typeof all === 'object' && !Array.isArray(all) && (+all._t || 0) > (+store._t || 0)) { store = all; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* full */ } Car.dressPlayer(); } },
  all: () => JSON.parse(JSON.stringify(store)),
  options: veh => OPTS(veh),
  kind: KIND,
  dress(c, look) { const L = cleanLook(c.veh, look); c.look = L; c.paint = rgb(L.paint); c.accent = rgb(L.accent); c.rim = rgb(L.rim); if (R3.gl) c.art = artFor(c.veh, L, c !== G.player || G.phase === 'attract'); return c; },
  random(veh, seed) {
    const rnd = seed == null ? Math.random : (() => { let s = (seed * 9301 + 49297) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();
    const op = OPTS(veh), pick = n => Math.floor(rnd() * n), P = PAINTS.map(p => p.hex), A = ['#15171c', '#eef0ee', '#1a1d2b', '#ff6a13', '#45e6c8'], RM = ['#c9ccd1', '#15171c', '#8a8f98'];
    return cleanLook(veh, { paint: P[pick(P.length)], accent: A[pick(A.length)], rim: RM[pick(RM.length)], rims: pick(op.rims.length), livery: pick(op.livery.length), spoiler: KIND(veh) === 'car' ? [0, 1, 3][pick(3)] : pick(op.spoiler.length), kit: KIND(veh) === 'car' ? (rnd() < 0.25 ? 2 : 0) : pick(op.kit.length), num: 1 + pick(98) });
  },
  stats(veh) {
    const t = { ...CONFIG.car, ...CONFIG.vehicles[veh].tune }, n = (v, lo, hi) => clampN((v - lo) / (hi - lo) * 100, 4, 100);
    const r = CONFIG.vehicles[veh].real; return { top: r ? n(r.top, 80, 490) : n(t.maxSpeed, 400, 650), accel: r ? n(8 - r.t, 0, 6.1) : n(t.accel, 300, 730), grip: n(t.gripMax * 0.6 + t.gripRate * 40, 900, 1800), drift: n(t.driftKeep * 100 - t.chargeTime * 40 + t.driftYaw * 6, 42, 72), offroad: n(t.dirtGrip * t.dirtPower, 0.35, 1.08) };
  },
  onChange(fn) { listeners.push(fn); },
  /** put the saved look on the player's car (and the showroom car) */
  dressPlayer() { const p = G.player; if (p && p.veh === settings.vehicle && !p.remote) Car.dress(p, Car.get(p.veh)); },
  artFor, lookKey, clear() { for (const [, a] of cache) for (const m of [a.body, a.rider, a.wheel, a.front, a.glass]) if (m && !inUse(a)) releaseOutfitMesh(m); cache.clear(); }
};
// New cars (rivals, attract-mode traffic) get a random factory look; the player is dressed below.
let seq = 0;
VX.dressCar = c => { if (!R3.gl) return; const L = Car.random(c.veh, 7 + seq++ % 23); L.paint = '#' + [...c.paint].map(v => Math.round(Math.sqrt(v) * 0 + v * 255).toString(16).padStart(2, '0')).join(''); Car.dress(c, L); };
// The player always wears their saved look. The old paint picker still works: picking a paint updates the look.
let lastColor = null;
const syncPaint = () => { if (lastColor !== null && settings.color !== lastColor) { const L = Car.get(settings.vehicle); L.paint = PAINTS[settings.color].hex; store[CONFIG.vehicles[settings.vehicle].id] = L; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* full */ } } lastColor = settings.color; };
for (const name of ['startSession', 'showroom']) { const orig = window[name]; if (typeof orig !== 'function') continue;
  window[name] = function () { syncPaint(); const r = orig.apply(this, arguments); Car.dressPlayer(); return r; }; }
// reassign the global bindings the engine calls by name
startSession = window.startSession; showroom = window.showroom; // eslint-disable-line no-global-assign
if (window.SB && SB.makeCar) { const mk = SB.makeCar.bind(SB); SB.makeCar = function () { syncPaint(); const c = mk(); Car.dress(c, Car.get(c.veh)); return c; }; }
// When the rider outfit changes, bike meshes must be rebuilt.
const oldRefresh = refreshOutfit;
refreshOutfit = function () { oldRefresh(); Car.clear(); for (const c of G.cars || []) if (c.look) Car.dress(c, c.look); }; // eslint-disable-line no-global-assign
VX.afterBoot.push(() => { lastColor = settings.color; for (const index of Object.keys(GLB)) refresh(Number(index)); Car.dressPlayer(); });
})();
