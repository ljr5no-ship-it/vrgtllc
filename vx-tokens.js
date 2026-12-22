/* vx-tokens.js - three gold tokens hidden on every track.
   Each sits where the fast line isn't: on the wrong side of a bend, out on the grass, or in the air
   over a jump. They stay found, pay coins once, and are not on the map: you hear them before you see them. */
(() => {
'use strict';
const KEY = 'vx.tokens', PAY = 150, ALL = 500, SEG = 14, R0 = 11;
let found = {}; try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') found = o; } catch (e) { /* private mode */ }
const mask = id => (found[id] | 0) & 7, count = id => [1, 2, 4].filter(b => mask(id) & b).length;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) { /* full */ } if (VX.changed) VX.changed(); };
let trk = null, list = [], ping = 0, prog = null, vao = null, vb = null; const buf = new Float32Array(3 * (SEG * 9) * 7);
/** The same three places every time, worked out from the shape of the track. */
function place(t) {
  buildRacingLine(t); const N = t.N, out = [], at = (s, off, up) => { const i = Math.floor(((s % t.L) + t.L) % t.L / t.ds) % N, x = t.x[i] + t.nx[i] * off, y = t.y[i] + t.ny[i] * off; out.push({ x, y, z: hillAt(t, x, y) + reliefAt(t, s, off) + up, s }); };
  const bend = (a, b) => { let k = 0, m = 0; for (let i = Math.floor(a * N); i < b * N; i++) { const q = Math.abs(t.curv[i % N]); if (q > m) { m = q; k = i % N; } } return k; }; // the tightest bend in this stretch
  const one = bend(0.12, 0.38); at(one * t.ds, -Math.sign(t.lineOff[one] || 1) * t.half * 0.78, 13); // far side of the bend from the racing line
  const two = bend(0.42, 0.66), side = Math.sign(t.lineOff[two] || 1); at(two * t.ds + 260, -side * (t.open ? t.half * 0.86 : t.half + Math.min(26, (t.wall - t.half) * 0.5)), 13); // out on the grass
  const jumps = t.jumpList.filter(s => s > t.L * 0.66 && s < t.L - 400); if (jumps.length) at(jumps[0] + 215, 0, 46); else { const three = bend(0.7, 0.93); const s3 = three * t.ds - 220, i3 = Math.floor(((s3 % t.L) + t.L) % t.L / t.ds) % N; at(s3, -Math.sign(t.lineOff[i3] || 1) * t.half * 0.8, 13); }
  return out;
}
const on = () => !G.duel && G.trk && !G.trk.sand && (G.phase === 'run' || G.phase === 'count') && G.trk === trk;
function grab(k) {
  const id = trk.def.id, q = list[k]; found[id] = mask(id) | 1 << k; save(); const n = count(id), done = n === 3, pay = PAY + (done ? ALL : 0); if (VX.Prog && VX.Prog.award) VX.Prog.award(pay, 50);
  UI.msg(done ? 'All tokens found' : 'Gold token', `${n} of 3 on ${trk.def.name}. +${pay} coins`, 'gold', 2.2); [988, 1319, 1568, 1976].forEach((f, i) => Sound.tone(f, i * 0.07, 0.3, 'triangle', 0.22)); if (VX.rumble) VX.rumble(0.3, 0.6, 180);
  for (let i = 0; i < 22; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 90; Particles.spawn(q.x, q.z, q.y, Math.cos(a) * v + G.player.vx * 0.6, 20 + Math.random() * 70, Math.sin(a) * v + G.player.vy * 0.6, 0.6, 3.4, 0.6, [1.3, 0.95, 0.3], 0.95, 1, 60); }
}
const _restart = restart; restart = function () { const r = _restart.apply(this, arguments); if (G.trk && !G.trk.sand && G.trk !== trk) { trk = G.trk; list = place(trk); } ping = 0; return r; }; // eslint-disable-line no-global-assign
const _step = simStep;
simStep = function () { // eslint-disable-line no-global-assign
  const r = _step.apply(this, arguments); if (G.phase !== 'run' || !on() || G.player.finished || (VX.Rewind && VX.Rewind.on)) return r; const p = G.player, m = mask(trk.def.id); let near = 1e9;
  for (let k = 0; k < 3; k++) { if (m & 1 << k) continue; const q = list[k], d = Math.hypot(q.x - p.x, q.y - p.y); if (d < 25 && Math.abs(q.z - 6 - p.z) < 30) grab(k); else if (d < near) near = d; }
  if (near < 520 && (ping -= DT) <= 0) { ping = 0.16 + near / 1100; Sound.tone(1568, 0, 0.09, 'sine', 0.05 + 0.09 * (1 - near / 520), 2093); } return r;
};

/* a spinning coin: the face turned to you, and its rim */
const _line = VX.line;
VX.line = R => {
  _line(R); if (!on() || trk !== R.trk) return; const m = mask(trk.def.id); if (m === 7) return; const gl = R.gl, C = R.cam; let o = 0;
  const v = (x, y, z, c, k) => { buf[o++] = x; buf[o++] = y; buf[o++] = z; buf[o++] = c[0] * k; buf[o++] = c[1] * k; buf[o++] = c[2] * k; buf[o++] = 1; }, GOLD = [0.95, 0.56, 0.05], RIM = [0.5, 0.27, 0.02], T = performance.now() / 1000;
  for (let k = 0; k < 3; k++) {
    if (m & 1 << k) continue; const q = list[k], dx = q.x - C.x, dz = q.y - C.z, far = Math.hypot(dx, dz); if (far > 1500) continue;
    const a = T * 2.4 + k * 2, ax = Math.cos(a), az = Math.sin(a), nx = -az, nz = ax, f = nx * dx + nz * dz < 0 ? 1 : -1, h = q.z + Math.sin(T * 2 + k) * 1.5, lit = 0.72 + 0.5 * Math.pow(Math.abs(nx * dx + nz * dz) / (far || 1), 3), w = 1.5;
    for (let i = 0; i < SEG; i++) { const t0 = i / SEG * TAU, t1 = (i + 1) / SEG * TAU, c0 = Math.cos(t0) * R0, s0 = Math.sin(t0) * R0, c1 = Math.cos(t1) * R0, s1 = Math.sin(t1) * R0, P = (c, s, e) => [q.x + ax * c + nx * w * e, h + s, q.y + az * c + nz * w * e];
      const A = P(c0, s0, f), B = P(c1, s1, f), D = P(c0, s0, -f), E = P(c1, s1, -f), M = P(0, 0, f); for (const u of [A, B, D, B, E, D]) v(u[0], u[1], u[2], RIM, 1); v(M[0], M[1], M[2], RIM, 1.25); v(A[0], A[1], A[2], GOLD, lit * 1.3); v(B[0], B[1], B[2], GOLD, lit * 1.3); }
  }
  if (!o) return;
  if (!prog) { prog = R.program(`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; out vec4 c; void main(){ gl_Position=uVP*vec4(aP,1.); c=aC; }`, `#version 300 es
precision mediump float; in vec4 c; out vec4 o; void main(){ o=vec4(c.rgb,1.); }`);
    vao = gl.createVertexArray(); vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); }
  gl.useProgram(prog.p); gl.uniformMatrix4fv(prog.u.uVP, false, R.vp); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, o); gl.drawArrays(gl.TRIANGLES, 0, o / 7);
};
const _sync = UI.sync; UI.sync = function () { const r = _sync.apply(this, arguments), t = TRACKS[settings.track], e = document.getElementById('trackinfo'); if (t && e) e.textContent += ` Gold tokens: ${count(t.id)} of 3.`; return r; };
VX.tokens = { load(o) { if (o && typeof o === 'object') { found = o; if (UI.open === 'select') UI.sync(); } }, count, place, get list() { return list; }, total: () => TRACKS.reduce((n, t) => n + count(t.id), 0) };
})();
