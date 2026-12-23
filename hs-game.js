'use strict';
/* hs-game.js - Hypershot: drawing, robots, the player, modes, HUD, menus and input. */
const MODES = { waves: ['Survival', 'Endless waves. Every third one bends a rule and pays two upgrades. Catch the gold courier.'], dm: ['Arena', 'You against five rivals. First to 20 wins.'], gun: ['Gun game', 'Every two kills hand you the next weapon.'], run: ['Time trial', 'Hit every target and beat your best time.'], boss: ['Boss fight', 'The Smelter, one on one, in its own foundry.'] };
const duel = () => G.mode === 'dm' || G.mode === 'gun';
/* ---------- beams: tracers, bolts and lasers as camera-facing strips, grouped by colour ---------- */
const BEAM_COL = [[1.6, 1.25, 0.5], [2, 0.35, 0.2], [1.7, 1.5, 1.2]];
const Beams = {
  MAX: 160, buf: new Float32Array(160 * 24), n: 0, start: [0, 0, 0, 0], list: Array.from({ length: 48 }, () => ({ t: 0 })), next: 0,
  /** A tracer that fades by itself. */
  trace(x, y, z, X, Y, Z, w, life, c) { const b = this.list[this.next = (this.next + 1) % 48]; b.x = x; b.y = y; b.z = z; b.X = X; b.Y = Y; b.Z = Z; b.w = w; b.t = b.life = life; b.c = c; },
  quad(x, y, z, X, Y, Z, w, a) { if (this.n >= this.MAX) return; const C = R3.cam, dx = X - x, dy = Y - y, dz = Z - z, ex = C.x - (x + X) / 2, ey = C.y - (y + Y) / 2, ez = C.z - (z + Z) / 2; let sx = dy * ez - dz * ey, sy = dz * ex - dx * ez, sz = dx * ey - dy * ex; const l = w / (Math.hypot(sx, sy, sz) || 1); sx *= l; sy *= l; sz *= l; const B = this.buf; let o = this.n++ * 24; const v = (a0, b0, c0, k) => { B[o++] = a0; B[o++] = b0; B[o++] = c0; B[o++] = k; };
    v(x + sx, y + sy, z + sz, a * 0.4); v(X + sx, Y + sy, Z + sz, a); v(X - sx, Y - sy, Z - sz, a); v(x + sx, y + sy, z + sz, a * 0.4); v(X - sx, Y - sy, Z - sz, a); v(x - sx, y - sy, z - sz, a * 0.4); },
  collect(dt) { this.n = 0; for (let c = 0; c < 3; c++) { this.start[c] = this.n; for (const b of this.list) if (b.t > 0 && b.c === c) this.quad(b.x, b.y, b.z, b.X, b.Y, b.Z, b.w, b.t / b.life); for (const s of Shots.list) if (s.on && s.c === c && !s.nade) { const k = s.len / (Math.hypot(s.vx, s.vy, s.vz) || 1); this.quad(s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, s.x, s.y, s.z, s.w, 1); }
      if (c === 1) for (const e of Foes.list) if (e.on && e.laser) this.quad(e.x + Math.cos(e.yaw) * e.T.r, e.y + e.T.tall * (e.type === 'bot' || e.type === 'lancer' ? .7 : e.T.ly ? e.T.ly / e.T.tall : .56), e.z + Math.sin(e.yaw) * e.T.r, e.ax, e.ay, e.az, 0.5 + e.laser * 0.6, 0.35 + e.laser * 0.5); } this.start[3] = this.n; for (const b of this.list) b.t -= dt; }
};
/* ---------- drawing ---------- */
const chunks = Array.from({ length: 48 }, () => ({ t: 0 })); let chunkN = 0;
function breakUp(x, y, z, col, n, v) { if (R3.tier === 0) n = Math.ceil(n * 0.5); for (let i = 0; i < n; i++) { const c = chunks[chunkN = (chunkN + 1) % 48]; c.s = 1; c.x = x + rand(-4, 4); c.y = y + rand(-3, 6); c.z = z + rand(-4, 4); c.vx = rand(-v, v); c.vy = rand(v * 0.5, v * 1.5); c.vz = rand(-v, v); c.a = rand(0, 6); c.b = rand(0, 6); c.w = rand(-16, 16); c.t = rand(.75, 1.35); c.k = i % 3; c.col = col; } }
const focus = { rx: 0, ry: 0, rz: 0, ra: 0 };
R3.one = function (U, mesh, m) { const gl = this.gl; gl.uniformMatrix4fv(U.uM, false, m); this.draw(mesh); this.dc++; this.tc += mesh.n / 3; };
const HB = { cx: 0, cy: 0, cz: 0, r: 0 };
/** Draw a robot or rival: the upper body, then each leg bent so the foot meets the ground. */
R3.actor = function (U, e, depth, al) {
  const T = e.T, A = Art[e.type], m = this.m, gl = this.gl, C = this.cam, x = lerp(e.px, e.x, al), y = lerp(e.py, e.y, al), z = lerp(e.pz, e.z, al); HB.cx = x; HB.cy = y + T.tall / 2; HB.cz = z; HB.r = T.tall; if (!depth && !this.visible(HB)) return;
  const far = Math.hypot(x - C.x, z - C.z) > (this.tier ? 640 : 340) && !e.show, rise = e.born < .5 ? (.5 - e.born) * -T.tall * 2 : 0, air = !e.on2 && !T.fly;
  if (!depth) { const f = e.type === 'forge' ? (e.hurt > .5 ? .22 : 0) : e.hurt > .5 ? .8 : e.warn ? .3 : 0; gl.uniform3f(U.uPaint, lerp(e.col[0], 1, f), lerp(e.col[1], 1, f), lerp(e.col[2], 1, f)); gl.uniform1f(U.uBrake, e.warn ? 1 : 0); }
  if (T.roll) { pose(m, x, y + T.roll + rise, z, e.yaw, -e.walk * 2.2, 0); return this.one(U, A.body, m); }
  if (T.fly) { const s = Math.hypot(e.vx, e.vz) / T.speed; pose(m, x, y + rise, z, e.yaw, -.1 - .16 * s, Math.sin(G.time * 2 + e.id) * .12); this.one(U, A.body, m); if (!far) for (let i = 0; i < 3; i++) { const f = FANS[i]; pose(this.m2, f[0], 1, f[2], G.time * 38 + i, 0, 0); mul(this.m3, m, this.m2); this.one(U, Art.fan, this.m3); } return; }
  const k = Math.min(1, e.pace / (T.speed * .8)), hip = T.legs[0][1], L = T.legs[0][3], S = L * .82 * k, tilt = -.1 * k - e.hurt * (T.boss ? .04 : .16) - (e.lean || 0), bob = Math.abs(Math.cos(e.walk)) * L * .07 * k + (k < .1 ? Math.sin(G.time * 1.8 + e.id) * .12 : 0), drop = S * .16, cy = Math.cos(e.yaw), sy = Math.sin(e.yaw), sh = Math.sin(tilt) * hip;
  pose(m, x + cy * sh, y + rise + bob - drop + hip * (1 - Math.cos(tilt)), z + sy * sh, e.yaw, tilt, Math.sin(e.walk) * .035 * k); if (far) return this.one(U, A.full, m); this.one(U, A.body, m);
  if (T.hand) { const h = T.hand; pose(this.m2, h[0], h[1], h[2], -.12, 0, 0); for (let i = 0; i < 12; i++) this.m2[i] *= .62; mul(this.m3, m, this.m2); if (!depth) gl.uniform3f(U.uPaint, ...(e.show ? View.col : GR)); this.one(U, Art.guns[e.gun].held, this.m3); if (!depth) gl.uniform3f(U.uPaint, ...e.col); }
  pose(m, x, y + rise + bob - drop, z, e.yaw, 0, 0);
  for (const g of T.legs) {
    const c = e.walk + g[4], w = T.splay ? g[5] * Math.sign(g[2]) * .8 : 0, st = air ? (g[4] ? .5 : -.35) * L : Math.sin(c) * S + (e.show ? (g[4] ? -1.1 : 1.3) : 0), lift = air ? L * .45 : Math.max(0, Math.cos(c)) * S * .55, dx = (T.splay ? g[5] * L * .55 : 0) + st * Math.cos(w), dy = g[1] + bob - drop - lift, d = Math.min(Math.hypot(dx, dy), L * 1.995), b = Math.atan2(dx, dy), a = Math.acos(d / (2 * L)) * g[5], t = b + a, q = b - a;
    pose(this.m2, g[0], g[1], g[2], w, t, 0); mul(this.m3, m, this.m2); this.one(U, A.thigh, this.m3); const r = Math.sin(t) * L; pose(this.m2, g[0] + r * Math.cos(w), g[1] - Math.cos(t) * L, g[2] + r * Math.sin(w), w, q, 0); mul(this.m3, m, this.m2); this.one(U, A.shin, this.m3);
  }
};
R3.render = function (al, dt) {
  if (!this.ok) return; const gl = this.gl, C = this.cam, T = this.T; this.dc = this.tc = 0;
  perspective(this.proj, C.fov, this.W / this.H, 1, 7000); lookAt(this.view, C.x, C.y, C.z, C.tx, C.ty, C.tz, 0, 1, 0); mul(this.vp, this.proj, this.view);
  const low = this.tier === 0, rad = low ? 240 : this.tier === 1 ? 420 : 560, tex = 2 * rad / this.SM, fx = Math.cos(focus.ra), fz = Math.sin(focus.ra), k = low ? 140 : 280, sx = Math.round((focus.rx + fx * k) / tex) * tex, sz = Math.round((focus.ry + fz * k) / tex) * tex, s = this.sun;
  lookAt(this.sv, sx + s[0] * 1500, s[1] * 1500, sz + s[2] * 1500, sx, 0, sz, 0, 1, 0); ortho(this.sp, rad, 10, 3000); mul(this.sh, this.sp, this.sv);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, this.smF); gl.viewport(0, 0, this.SM, this.SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.PD.p); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
  let U = this.PD.u; gl.uniformMatrix4fv(U.uVP, false, this.sh); gl.uniformMatrix4fv(U.uM, false, this.id);
  if (!low) for (const m of this.world) if (m.cast && m.cy > 0 && Math.hypot(m.cx - sx, m.cz - sz) < rad * 1.4 + m.r) { this.draw(m); this.dc++; this.tc += m.n / 3; }
  for (const e of Foes.list) if (e.on && Math.hypot(e.x - sx, e.z - sz) < rad + 30) this.actor(U, e, true, al); if (G.phase === 'menu') this.actor(U, Hero, true, 1);
  gl.disable(gl.POLYGON_OFFSET_FILL); const post = !low && this.hdr && this.fb; gl.bindFramebuffer(gl.FRAMEBUFFER, post ? this.fb.ms : null); gl.viewport(0, 0, this.W, this.H); gl.clear(gl.DEPTH_BUFFER_BIT);
  const v = this.view, t = Math.tan(C.fov / 2); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.nzT); gl.useProgram(this.P.p); U = this.P.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.smT); gl.uniform1i(U.uMap, 0); gl.uniform1i(U.uNz, 1); gl.uniform1f(U.uTexel, 1 / this.SM);
  gl.uniformMatrix4fv(U.uVP, false, this.vp); gl.uniformMatrix4fv(U.uSh, false, this.sh); gl.uniform3f(U.uEye, C.x, C.y, C.z); gl.uniform3fv(U.uSun, this.sun); gl.uniform3fv(U.uSunC, this.sunC); gl.uniform3fv(U.uAmb, this.amb); gl.uniform3fv(U.uSky, this.sky); gl.uniform3fv(U.uHor, this.hor); gl.uniform1f(U.uFog, T.fog * (1.3 - View.ads * .4)); gl.uniform1f(U.uTm, G.time % 3600); gl.uniform1f(U.uHDR, post ? 1 : 0); gl.uniform4f(U.uGhost, 0, 0, 0, 0);
  const dx = C.tx - C.x, dy = C.ty - C.y, dz = C.tz - C.z; gl.uniform1f(U.uHead, T.head); gl.uniform3f(U.uHeadP, C.x, C.y, C.z); gl.uniform3f(U.uHeadD, dx, dy, dz); gl.uniform1f(U.uBrake, 1); const m = this.m;
  // the gun first, in its own slice of depth so it never pokes into walls
  if (P && View.show) { View.matrix(m, C.x, C.y, C.z, dx, dy, dz); gl.depthRange(0, 0.02); gl.uniform3fv(U.uPaint, View.col); View.draw(this, U, m); gl.depthRange(0, 1); } if (G.phase === 'menu') this.actor(U, Hero, false, 1);
  for (const e of Foes.list) if (e.on) this.actor(U, e, false, al); gl.uniform1f(U.uBrake, 1);
  for (const c of chunks) if (c.t > 0) { pose(m, c.x, c.y, c.z, c.a, c.b, 0); { const k = c.s * Math.min(1, c.t / .3); if (k !== 1) for (let i = 0; i < 12; i++) m[i] *= k; } gl.uniform3fv(U.uPaint, c.col); this.one(U, Art.chunk[c.k], m); }
  for (const q of Run.targets) if (q.on) { pose(m, q.x, q.y + Math.sin(G.time * 2 + q.x) * 1.5, q.z, Math.atan2(C.z - q.z, C.x - q.x), 0, 0); this.one(U, Art.target, m); }
  for (const q of Packs.list) { if (q.t < 3 && q.t % .3 < .12) continue; pose(m, q.x, q.y + 7 + Math.sin(G.time * 3 + q.x), q.z, G.time * 1.6, 0, 0); for (let i = 0; i < 12; i++) m[i] *= 1.5; this.one(U, Art.orb, m); } for (const q of Shots.list) if (q.on && q.nade) { pose(m, q.x, q.y, q.z, G.time * 9, G.time * 13, 0); this.one(U, Art.nade, m); }
  Forge.draw(this, U, m);
  if (Run.flag) { pose(m, Run.flag.x, Run.flag.y, Run.flag.z, G.time, 0, 0); this.one(U, Art.flag, m); }
  gl.uniformMatrix4fv(U.uM, false, this.id); for (const q of this.world) if (this.visible(q)) { this.draw(q); this.dc++; this.tc += q.n / 3; }
  { const S = this.PS.u; gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.useProgram(this.PS.p); gl.uniform1i(S.uNz, 1); gl.uniform3f(S.uF, -v[2], -v[6], -v[10]); gl.uniform3f(S.uR, v[0], v[4], v[8]); gl.uniform3f(S.uU, v[1], v[5], v[9]); gl.uniform2f(S.uT, t * this.W / this.H, t); gl.uniform3fv(S.uSky, this.sky); gl.uniform3fv(S.uHor, this.hor); gl.uniform3fv(S.uSun, this.sun); gl.uniform3fv(S.uSunC, this.sunC); gl.uniform1f(S.uNight, T.head >= 1 ? 1 : 0); gl.uniform1f(S.uHDR, post ? 1 : 0); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (Run.ghostOn) { gl.useProgram(this.P.p); const g = Run.pose; pose(m, g.x, g.y, g.z, g.yaw, 0, 0); gl.uniform4f(U.uGhost, 0.35, 0.9, 1, 0.55); this.one(U, Art.bot.full, m); gl.uniform4f(U.uGhost, 0, 0, 0, 0); }
  Beams.collect(dt); if (Beams.n) { gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(this.PK.p); gl.uniformMatrix4fv(this.PK.u.uVP, false, this.vp); gl.bindVertexArray(Beams.vao); gl.bindBuffer(gl.ARRAY_BUFFER, Beams.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Beams.buf, 0, Beams.n * 24); for (let c = 0; c < 3; c++) { const a = Beams.start[c], n = Beams.start[c + 1] - a; if (n) { gl.uniform3fv(this.PK.u.uC, BEAM_COL[c]); gl.drawArrays(gl.TRIANGLES, a * 6, n * 6); } } gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  if (Particles.count) { gl.useProgram(this.PP.p); gl.uniformMatrix4fv(this.PP.u.uVP, false, this.vp); gl.uniform1f(this.PP.u.uS, this.H / t); gl.bindVertexArray(this.pm.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.pm.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Particles.buf, 0, Particles.count * 8); gl.drawArrays(gl.POINTS, 0, Particles.count); }
  gl.depthMask(true); if (post) this.post(); gl.bindVertexArray(null); this.stat ||= [0,0]; this.stat[0]=this.dc; this.stat[1]=this.tc|0;
};
/** The gun in your hands: sway, kick, aiming, and the parts that move when it fires or reloads. */
const BORE = [.52, .6, .72, .6, .9, .6], REST = [-2.35, -3, -2.7, -2.7, -3.5, -3.2];
const View = { show: false, col: new Float32Array([1, 1, 1]), sx: 0, sy: 0, kick: 0, dip: 0, ads: 0, slide: 0, spin: 0, turn: 0, u: 0, lean: 0,
  matrix(m, X, Y, Z, fx, fy, fz) {
    const l = Math.hypot(fx, fz) || 1, rx = -fz / l, rz = fx / l, ux = -fy * fx / l, uy = l, uz = -fy * fz / l, a = this.ads, g = GUNS[P.gun], bob = P.on ? Math.min(1, P.pace / 90) * (1 - a) : 0, w = P.walk, rel = this.u ? Math.sin(Math.PI * clamp(this.u * 1.15, 0, 1)) : 0, dash = P.dash > 0 ? 1 : 0;
    const side = lerp(3, 0, a) + this.dip * 1.5 + this.sx * (1 - a * .7) + Math.sin(w * .5) * .26 * bob, up = lerp(REST[P.gun], -g.sight * .52, a) + this.sy + Math.abs(Math.cos(w * .5)) * .24 * bob - this.dip * 3.4 - (settings.reduced ? 0 : clamp(P.vy / 320, -.5, .5) * (1 - a)) - dash * .5 + Math.sin(G.time * 1.7) * .035 * (1 - a), fw = lerp(6.2, 7.6, a) - this.kick * (g.dmg > 30 ? 2.8 : 1.5) - dash;
    const t = this.kick * .15 * (1 - a * .6) - this.dip * .7 + rel * .22, r = rel * .5 + this.lean * (1 - a) + this.sx * .1, k = .52, ct = Math.cos(t) * k, st = Math.sin(t) * k, cr = Math.cos(r), sr = Math.sin(r), ax = ux * ct - fx * st, ay = uy * ct - fy * st, az = uz * ct - fz * st, bx = rx * k, bz = rz * k;
    m[0] = fx * ct + ux * st; m[1] = fy * ct + uy * st; m[2] = fz * ct + uz * st; m[4] = ax * cr - bx * sr; m[5] = ay * cr; m[6] = az * cr - bz * sr; m[8] = bx * cr + ax * sr; m[9] = ay * sr; m[10] = bz * cr + az * sr; m[3] = m[7] = m[11] = 0; m[15] = 1; m[12] = X + fx * fw + rx * side + ux * up; m[13] = Y + fy * fw + uy * up; m[14] = Z + fz * fw + rz * side + uz * up; },
  mm: mat(),
  muzzle(o) { const cp = Math.cos(P.pitch), m = this.mm; this.matrix(m, P.x, P.y + P.eye, P.z, Math.cos(P.yaw) * cp, Math.sin(P.pitch), Math.sin(P.yaw) * cp); const t = GUNS[P.gun].tip, b = BORE[P.gun]; for (let i = 0; i < 3; i++) o[i] = m[12 + i] + m[i] * t + m[4 + i] * b; return o; },
  draw(R, U, m) {
    const g = GUNS[P.gun], A = Art.guns[P.gun], q = R.m2, u = this.u; R.one(U, A.body, m); let sl = this.slide * g.slide; if (P.gun === 2 || P.gun === 3) { const c = clamp(P.cool / g.rof, 0, 1), v = c > .15 && c < .75 && P.swap <= 0 ? Math.sin((c - .15) / .6 * Math.PI) : 0; sl = Math.max(v, u > .82 ? Math.sin((u - .82) / .18 * Math.PI) : 0) * g.slide; } if (P.gun === 0 && (P.ammo[0] <= 0 || (u && u < .85))) sl = g.slide;
    if (P.gun >= 4) { const y = P.gun === 4 ? .9 : .6; pose(q, 0, y, 0, 0, 0, this.turn); q[12] = -sl; q[13] = y - q[5] * y; q[14] = -q[6] * y; } else pose(q, -sl, 0, 0, 0, 0, 0); mul(R.m3, m, q); R.one(U, A.slide, R.m3);
    if (P.gun === 4) return; let dx = 0, dy = 0, dz = 0; if (P.gun === 2) { if (!u) return; const v = (u * 4) % 1; if (v > .7) return; dy = -(1 - v / .7) * 3.4; } else if (u) { if (u > .34 && u < .5) return; const v = u < .34 ? smooth(.08, .34, u) : 1 - smooth(.5, .76, u); dy = -v * 7; dx = -v * 1.4; dz = -v * (P.gun === 5 ? 3 : .6); }
    pose(q, dx, dy, dz, 0, 0, 0); mul(R.m3, m, q); R.one(U, A.mag, R.m3); } };

/* ---------- flying shots: bolts and rockets ---------- */
const Shots = {
  list: Array.from({ length: 64 }, () => ({ on: false })), next: 0,
  fire(o) { if(o.by && o.by!==G.player && !World.clear(o.by.x,o.y,o.by.z,o.x,o.y,o.z))return; const s = this.list[this.next = (this.next + 1) % 64]; Object.assign(s, { on: true, t: 4, rad: 0, dmg: 10, w: 1, len: 12, c: 1, by: null, nade: false, grav: 0 }, o); },
  clear() { for (const s of this.list) s.on = false; },
  step(step) {
    for (const s of this.list) { if (!s.on) continue; const dt = s.by === P ? step : step * slowmo(); if ((s.t -= dt) <= 0) { s.on = false; continue; } s.vy -= s.grav * dt;
      const v = Math.hypot(s.vx, s.vy, s.vz), d = v * dt, dx = s.vx / v, dy = s.vy / v, dz = s.vz / v; let t = World.ray(s.x, s.y, s.z, dx, dy, dz, d), hit = t < d ? 1 : 0, who = null;
      if (s.by !== P && !P.dead) { const ex = P.x - s.x, ey = P.y + P.tall * 0.55 - s.y, ez = P.z - s.z, q = clamp(ex * dx + ey * dy + ez * dz, 0, t); if (Math.hypot(s.x + dx * q - P.x, s.z + dz * q - P.z) < 5.5 && Math.abs(s.y + dy * q - P.y - P.tall * 0.5) < P.tall * 0.5 + 2 && World.clear(s.x,s.y,s.z,P.x,P.y+P.tall*.5,P.z)) { hit = 2; t = q; who = P; } }
      if (s.by === P || duel()) for (const e of Foes.list) if (e.on && e !== s.by) { const q = Foes.ray(e, s.x, s.y, s.z, dx, dy, dz, t, s.rad ? 2 : 0.5); if (q >= 0 && q <= t) { t = q; hit = 3; who = e; } }
      if (s.by === P) for (const q of Run.targets) if (q.on) { const ox = q.x - s.x, oy = q.y - s.y, oz = q.z - s.z, b = ox * dx + oy * dy + oz * dz, r = ox * ox + oy * oy + oz * oz - b * b; if (r < 49 && b > -7 && b - Math.sqrt(49 - r) <= t) { t = clamp(b - Math.sqrt(49 - r), 0, t); hit = 4; who = null; } }
      s.x += dx * t; s.y += dy * t; s.z += dz * t;
      if (s.rad && !hit && (R3.tier || G.odd)) Particles.spawn(s.x - dx * 6, s.y - dy * 6, s.z - dz * 6, rand(-6, 6), rand(0, 10), rand(-6, 6), 0.6, 3, 8, R3.smoke, 0.5, 0, 0);
      if (hit) { s.on = false; if (s.rad) { const k = P.kills; explode(s.x - dx * 2, s.y - dy * 2, s.z - dz * 2, s.rad, s.dmg, s.by, who); if (s.nade && P.kills - k >= 3) Goals.hit('nade'); } else { sparks(s.x, s.y, s.z, 4, RED); if (who === P) hurtPlayer(s.dmg, s.x - dx * 60, s.z - dz * 60, s.by); else if (who) Foes.hurt(who, s.dmg, false, s.by, dx, dz); } } }
  }
};
const RED = [1, 0.35, 0.2], YEL = [1, 0.8, 0.35], SMK = [0.35, 0.35, 0.38];
function sparks(x, y, z, n, col, v = 70) { if (R3.tier === 0) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) Particles.spawn(x, y, z, rand(-v, v), rand(-v * 0.3, v), rand(-v, v), rand(0.15, 0.4), 1.4, 0.3, col, 1, 1, 160); }
function explode(x, y, z, rad, dmg, by, direct) {
  Particles.spawn(x, y, z, 0, 0, 0, 0.22, rad * 0.9, rad * 1.5, YEL, 0.9, 1, 0); for (let i = 0; i < (R3.tier ? 12 : 6); i++) Particles.spawn(x, y, z, rand(-60, 60), rand(0, 70), rand(-60, 60), rand(0.4, 0.9), 12, 26, i % 2 ? SMK : RED, 0.7, i % 2 ? 0 : 1, 0); sparks(x, y + 2, z, 14, YEL, 170); { const v = clamp(1.1 - Math.hypot(x - G.player.x, z - G.player.z) / 700, .25, 1); Sound.boom(1100, .7, .8 * v); Sound.tone(70, .5, 'sine', .6 * v, 32); Sound.hiss(900, 6000, .12, .3 * v, .3); }
  if (by === G.player) for (const q of [...Run.targets]) if (q.on && Math.hypot(q.x - x, q.y - y, q.z - z) < rad * 0.6 && World.clear(x, y + 1, z, q.x, q.y, q.z)) Run.hit(q);
  const dealt = P.dealt, pd = Math.hypot(P.x - x, (P.y + 9) - y, P.z - z); if (pd < rad * 1.15 && !P.dead && World.clear(x,y+1,z,P.x,P.y+9,P.z)) { const k = 1 - pd / (rad * 1.3), own = by === P, f = own ? 330 : 120, l = Math.max(6, pd); P.vx += (P.x - x) / l * k * f; P.vz += (P.z - z) / l * k * f; P.vy = Math.max(P.vy, 0) + (own ? 260 : 90) * k; P.on = false; if (own) P.rj = 1.6; hurtPlayer(dmg * k * (own ? 0.16 : 1), x, z, by); R3.cam.shake = Math.max(R3.cam.shake, k); }
  for (const e of Foes.list) if (e.on && (by === P || duel()) && (e !== by)) { const cy = e.y + e.T.tall * 0.5, d = Math.max(0, Math.hypot(e.x - x, cy - y, e.z - z) - e.T.r); if (d < rad && (e === direct || World.clear(x, y + 1, z, e.x, cy, e.z))) { const l = Math.hypot(e.x - x, e.z - z) || 1; Foes.hurt(e, dmg * (e === direct ? 1 : 1 - d / rad * 0.75), false, by, (e.x - x) / l * 3, (e.z - z) / l * 3, true); if (e.on && !e.T.boss && !e.T.fly) { e.vy = 70 * (1 - d / rad); e.on2 = false; } } }
  if (by === P && P.dealt > dealt) G.hits++; // a rocket that hurt anything counts as one hit
}
/* ==========================================================================
   ROBOTS
   ========================================================================== */
let nextId = 1;
const BOTS = [['Mako', '#2f6fc4'], ['Rook', '#8d9299'], ['Ember', '#c2452d'], ['Juno', '#7a58b8'], ['Sable', '#5f7a45']];
const Foes = {
  list: Array.from({ length: 26 }, () => ({ on: false, flow: null })), flow: new Int16Array(GN * GN).fill(-1), flowT: 0, tick: 0,
  clear() { for (const e of this.list) e.on = false; this.flow.fill(-1); this.flowT = 0; },
  count() { let n = 0; for (const e of this.list) if (e.on) n++; return n; },
  add(type, x, z) {
    const P = G.player, e = this.list.find(q => !q.on); if (!e) return null; const T = TYPES[type], c = Nav.cell(x, z), y = Math.max(0, World.h[c]), k = G.mode === 'waves' ? (1 + Math.max(0, Waves.n - 4) * 0.06) * (twist('swarm') && !T.boss ? .5 : 1) : 1;
    Object.assign(e, { on: true, id: nextId++, type, T, x, z, y: T.fly ? y + 50 : y, px: x, pz: z, py: y, vx: 0, vy: 0, vz: 0, on2: true, yaw: Math.atan2(G.player.z - z, G.player.x - x), hp: T.hp * k, max: T.hp * k, st: 'go', t: 0, cool: rand(0.6, 1.8), see: false, seeT: Math.random() * 0.2, seen: 0, walk: rand(0, 6), pace: 0, hurt: 0, warn: false, lastBy:null,bite:0, move:"", burst: 0, laser: 0, side: Math.random() < 0.5 ? 1 : -1, sideT: 1, stuck: 0, sx: x, sz: z, sT: 1, cover: null, born: 0, last: 99, col: hex(T.col), name: '', ax: x, ay: y, az: z, target: G.player, gun: 1, sc: null, flowT: 0, phase: 0, lock: false, boomed: false, gold: false, lean: 0, gave: 0, prev: '', next: 0 });
    if (type !== 'bot') for (let i = 0; i < 6; i++) Particles.spawn(x, y + 8, z, rand(-30, 30), rand(10, 50), rand(-30, 30), 0.5, 8, 14, R3.dust, 0.6, 0, 0); return e;
  },
  /** Pick a spawn point away from the player and out of sight. */
  place(min = 260) { const M = World.map, P = G.player; let best = null, bs = -1e9; for (const [cx, cz] of M.spawns) { const x = (cx + 0.5) * CS - HALF, z = (cz + 0.5) * CS - HALF, d = Math.hypot(x - P.x, z - P.z), y = World.h[cz * GN + cx], hid = !World.clear(P.x, P.y + P.eye, P.z, x, y + 14, z); let s = rand(0, 260) + (hid ? 200 : 0) - (d < min ? 900 : 0) - d * 0.15; for (const e of this.list) if (e.on && Math.hypot(e.x - x, e.z - z) < 40) s -= 400; if (s > bs) { bs = s; best = [x, z]; } } return [best[0] + rand(-5, 5), best[1] + rand(-5, 5)]; },
  /** Distance along a ray to this robot, or -1. Sets e.head when the head was hit. */
  ray(e, x, y, z, dx, dy, dz, max, pad) {
    const T = e.T, R = T.r + pad, hh = T.fly ? T.tall * 0.5 : T.tall; let best = -1; e.head = false; const ey = T.fly ? e.y - 3 : e.y;
    if (T.hr) { const hx = e.x + Math.cos(e.yaw) * T.hx - x, hy = e.y + T.hy - y, hz = e.z + Math.sin(e.yaw) * T.hx - z, b = hx * dx + hy * dy + hz * dz, q = T.hr + pad * 0.5, d2 = hx * hx + hy * hy + hz * hz - b * b; if (b > 0 && d2 < q * q) { const t = b - Math.sqrt(q * q - d2); if (t < max) { best = Math.max(0, t); e.head = true; } } }
    const ox = x - e.x, oz = z - e.z, a = dx * dx + dz * dz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - R * R, D = b * b - a * c; if (D > 0 && a > 1e-9) { const s = Math.sqrt(D), t0 = (-b - s) / a, t1 = (-b + s) / a, lo = ey - pad, hi = ey + (T.top || (T.hr ? T.hy - T.hr * 0.6 : hh * 2)) + pad; let t = Math.max(0, t0); if (t1 > 0) { const ya = y + dy * t; if (ya < lo || ya > hi) { if (Math.abs(dy) < 1e-9) t = -1; else { const q = ((ya < lo ? lo : hi) - y) / dy; t = q > t && q < t1 ? q : -1; } } if (t >= 0 && t < max && (best < 0 || t < best - T.hr)) { best = t; e.head = false; } } }
    return best;
  },
  hurt(e, dmg, head, by, dx, dz, blast) {
    if (!e.on || e.born < 0.2) return false; const P = G.player; let blocked = false;
    if (e.type === 'shield' && !blast && !head && dx * Math.cos(e.yaw) + dz * Math.sin(e.yaw) < -0.45) { dmg *= 0.12; blocked = true; }
    if(e.type==='drone' && e.warn)dmg*=1.5; if (e.type === 'forge') dmg = Forge.armour(e, dmg, head);
    if(e.type==='heavy' && head && e.laser){e.laser=0;e.warn=false;e.st='go';e.cool=1.6;}
    if(by && by!==e)e.lastBy=by;
    if (by === P) { if (twist('glass')) dmg *= 2; if (twist('heads') && e.T.hr && !blast) dmg *= head ? 1.6 : .2; }
    if (by === P && !blocked) { const u = P.up; if (u.exec && e.hp < e.T.hp / 3) dmg *= 1 + u.exec; if (u.last && P.hp < 40) dmg *= 1 + u.last; if (u.crit && Math.random() < u.crit) dmg *= 2; }
    e.hp -= dmg; if (!blocked) e.hurt = 1; e.last = 0; e.seen += 0.3; if (e.type === 'bot' && !e.warn && by && by !== e && Math.random() < 0.4) e.target = by; if (!e.T.fly && !e.T.boss && e.type !== 'heavy') { e.vx += dx * dmg * 0.6; e.vz += dz * dmg * 0.6; }
    if (by === P) { Hud.number(e, dmg, head, blocked); Hud.hit(head, e.hp <= 0); if (blocked) Sound.tone(240, .08, 'triangle', .2, 180); else { Sound.tone(head ? 1500 : 760, .05, 'triangle', head ? .22 : .13, head ? 1100 : 520); if (head) Sound.hiss(2500, 9000, .05, .16); } P.dealt += dmg; if (head && P.up.leech) P.hp = Math.min(P.max, P.hp + 3 * P.up.leech); }
    if (e.hp <= 0) this.kill(e, head, by); return true;
  },
  kill(e, head, by) {
    e.on = false; e.laser = 0; const P = G.player, T = e.T, y = e.y + T.tall * 0.5; breakUp(e.x, y, e.z, e.col, T.boss ? 20 : e.type === 'heavy' ? 10 : 7, 70); sparks(e.x, y, e.z, 12, YEL, 130); for (let i = 0; i < (R3.tier ? 5 : 3); i++) Particles.spawn(e.x + rand(-4, 4), y, e.z + rand(-4, 4), rand(-24, 24), rand(8, 34), rand(-24, 24), rand(.5, .9), T.tall * .3, T.tall * .8, SMK, .55, 0, 0); Particles.spawn(e.x, y, e.z, 0, 0, 0, .12, T.tall * .7, T.tall, YEL, .7, 1, 0); Sound.boom(1400, 0.35, 0.45); Sound.clack(.05); if (e.type === 'forge') { Forge.fires = []; Forge.lobs = []; Goals.hit('forge'); for (let i = 1; i < 5; i++) { const { x, z } = e; G.later.push([i * .16, () => explode(x + rand(-16, 16), y + rand(-24, 24), z + rand(-16, 16), 5, 0, null)]); } R3.cam.shake = 1.6; } if (e.type === 'boss') { explode(e.x, y, e.z, 5, 0, null); R3.cam.shake = 1.5; Goals.hit('boss'); if (G.mode === 'waves' && ++Waves.bosses > 1) Goals.hit('boss2'); }
    if (twist('fuse') && e.type !== 'roller' && !e.gold) { const { x, z } = e; G.later.push([.22, () => explode(x, y, z, 52, 45, by === P ? P : e)]); }
    if (e.type === 'roller' && !e.boomed) { const { x, z } = e; G.later.push([.06, () => explode(x, y, z, 48, 60, by === P ? P : e)]); }
    if (by === P) { Combo.kill(e, head); if (P.up.siphon && !P.dead) P.hp = Math.min(P.max, P.hp + P.up.siphon); if (P.up.scav) P.ammo[P.gun] = Math.min(magOf(P.gun), P.ammo[P.gun] + Math.ceil(magOf(P.gun) * .15 * P.up.scav)); if (P.up.boom && Math.random() < 0.6 * P.up.boom) { G.later.push([0.05, () => explode(e.x, y, e.z, 50, 55, P)]); } }
    if ((G.mode === 'waves' || G.mode === 'boss') && !T.boss && Math.random() < (P.hp < P.max * .5 ? .2 : .09)) Packs.drop(e.x, e.y + 6, e.z); else if (T.boss) Packs.drop(e.x, e.y + 6, e.z);
    if (duel()) { this.list[this.list.indexOf(e)] = { on: false, flow: e.flow }; DM.died(e, by); } else if (G.mode === 'waves') { if (e.gold) Waves.caught(e, by === P); else if (--Waves.left <= 0 && !Waves.queue.length && by === P && !P.dead && !settings.reduced) G.slow = .5; } // the last robot of a wave falls in slow motion
  },
  step(dt) {
    const P = G.player; this.tick++;
    if ((this.flowT -= dt) <= 0) { this.flowT = 0.3; if (G.mode === 'waves' || P.on) { let c = Nav.cell(P.x, P.z); if (World.h[c] > -300) Nav.flow(c, this.flow); } }
    for (const e of this.list) { if (!e.on) continue; e.px = e.x; e.py = e.y; e.pz = e.z; e.born += dt; e.hurt = Math.max(0, e.hurt - dt * 7); e.last += dt; if (e.born < 0.5) continue;
      if ((e.seeT -= dt) <= 0) { e.seeT = 0.18; const t = e.target; e.see = !t.dead && (t === P || t.on) && World.clear(e.x, e.y + e.T.tall * 0.85, e.z, t.x, t.y + (t === P ? P.eye - 2 : 14), t.z); } e.seen = e.see ? e.seen + dt : Math.max(0, e.seen - dt * 2);
      (e.gold ? Brain.courier : Brain[e.type] || Brain.shooter)(e, dt); if (e.on) this.body(e, dt); }
    // keep robots from standing inside each other or the player
    for (let i = 0; i < this.list.length; i++) { const a = this.list[i]; if (!a.on) continue; for (let j = i + 1; j < this.list.length; j++) { const b = this.list[j]; if (!b.on || a.T.fly !== b.T.fly || Math.abs(a.y - b.y) > 24) continue; const dx = b.x - a.x, dz = b.z - a.z, r = a.T.r + b.T.r + 3, d = dx * dx + dz * dz; if (d < r * r && d > 0.01) { const l = Math.sqrt(d), k = (r - l) / l * 0.18; a.vx -= dx * k * 30; a.vz -= dz * k * 30; b.vx += dx * k * 30; b.vz += dz * k * 30; } }
      if (!P.dead && !a.T.fly && Math.abs(a.y - P.y) < 18) { const dx = P.x - a.x, dz = P.z - a.z, r = a.T.r + 4.5, l = Math.hypot(dx, dz) || 1; if (l < r) { const k = (r - l) / l; P.x += dx * k * 0.4; P.z += dz * k * 0.4; a.x -= dx * k * 0.3; a.z -= dz * k * 0.3; } } }
  },
  body(e, dt) {
    const T = e.T; e.pace = Math.hypot(e.vx, e.vz); e.walk += e.pace * dt * (T.roll ? .1 : .82 / T.legs0);
    if (T.fly) { const was = [e.x, e.z]; e.x += e.vx * dt; e.z += e.vz * dt; const lim = HALF - 34; e.x = clamp(e.x, -lim, lim); e.z = clamp(e.z, -lim, lim); for (const s of World.near(e.x, e.z)) if (e.x > s.x0 - 7 && e.x < s.x1 + 7 && e.z > s.z0 - 7 && e.z < s.z1 + 7 && s.y1 > e.y - 5 && World.top(s, e.x, e.z) > e.y - 5) { e.x = was[0]; e.z = was[1]; e.vx *= -0.3; e.vz *= -0.3; e.vy = Math.max(e.vy, 60); break; } e.y += e.vy * dt; return; }
    e.vy -= 300 * dt; const o = e.on; e.on = e.on2; World.move(e, dt, T.r, T.tall); e.on2 = e.on; e.on = o;
    if (e.y < -60) { if (duel()) { e.hp = 0; this.kill(e, false, e.lastBy || null); } else { const [x, z] = this.place(); e.x = e.px = x; e.z = e.pz = z; e.y = e.py = Math.max(0, World.h[Nav.cell(x, z)]); e.vx = e.vy = e.vz = 0; e.born = 0; } return; }
    // not getting anywhere: hop and pick another way; as a last resort start again elsewhere
    if ((e.sT -= dt) <= 0) { e.sT = 1; const moved = Math.hypot(e.x - e.sx, e.z - e.sz); e.sx = e.x; e.sz = e.z; if (e.wants && moved < 6) { e.stuck++; e.side *= -1; e.cover = null; if (e.on2) e.vy = 100; const c = Nav.cell(e.x, e.z); e.vx += (Nav.cx(c) - e.x) * 4; e.vz += (Nav.cz(c) - e.z) * 4; if (e.stuck > 4 && !e.see) { const [x, z] = this.place(); e.x = e.px = x; e.z = e.pz = z; e.y = e.py = Math.max(0, World.h[Nav.cell(x, z)]); e.stuck = 0; e.born = 0; G.warps = (G.warps || 0) + 1; } } else e.stuck = 0; }
  }
};
/** Steer toward a point at a speed. */
function go(e, x, z, sp, dt, k = 8) { const dx = x - e.x, dz = z - e.z, l = Math.hypot(dx, dz) || 1, f = Math.min(1, k * dt) * (e.on2 || e.T.fly ? 1 : 0.35); e.vx += (dx / l * sp - e.vx) * f; e.vz += (dz / l * sp - e.vz) * f; e.wants = sp > 20; }
function halt(e, dt) { const f = Math.min(1, 10 * dt); e.vx -= e.vx * f; e.vz -= e.vz * f; e.wants = false; }
function face(e, x, z, rate, dt) { e.yaw += clamp(wrapAngle(Math.atan2(z - e.z, x - e.x) - e.yaw), -rate * dt, rate * dt); }
/** Follow a flow field, jumping up ledges it crosses. */
function follow(e, flow, sp, dt) {
  const c = Nav.cell(e.x, e.z); let n = flow[c]; if (n < 0) { const P = e.target; if (World.h[c] < -300 || !Nav.straight(e.x, e.z, P.x, P.z)) { halt(e, dt); e.wants = true; return; } go(e, P.x, P.z, sp, dt); return; }
  const n2 = flow[n]; let to = n; if (n2 >= 0 && n2 !== n && Math.abs(World.h[n2] - World.h[c]) < 12 && Nav.straight(e.x, e.z, Nav.cx(n2), Nav.cz(n2))) to = n2; // cut corners where it is flat
  const x = Nav.cx(to), z = Nav.cz(to), up = World.h[n] - e.y; if (up > 12 && e.on2) { const d = Math.hypot(Nav.cx(n) - e.x, Nav.cz(n) - e.z); if (d < 24) { e.vy = Math.sqrt(2 * 300 * (up + 9)); e.on2 = false; } } if (!e.on2 && up > -4) { go(e, Nav.cx(n), Nav.cz(n), Math.max(50, sp), dt, 20); return; } go(e, x, z, sp, dt);
}
/** Sidestep around the target without walking off ledges. */
function strafe(e, sp, dt, want) {
  const P = e.target, dx = P.x - e.x, dz = P.z - e.z, l = Math.hypot(dx, dz) || 1; if ((e.sideT -= dt) <= 0) { e.sideT = rand(0.7, 1.7); e.side = Math.random() < 0.5 ? 1 : -1; } const k = clamp((l - want) / 120, -1, 1), mx = -dz / l * e.side + dx / l * k, mz = dx / l * e.side + dz / l * k, n = Nav.cell(e.x + mx * 16, e.z + mz * 16), c = Nav.cell(e.x, e.z); if (n !== c && (Math.abs(World.h[n] - World.h[c]) > 12)) { e.side *= -1; halt(e, dt); return; } go(e, e.x + mx * 40, e.z + mz * 40, sp, dt);
}
function bolt(e, sp, dmg, spread, o = {}) { const P = e.target, y = e.y + (e.T.fly ? -1 : e.T.tall * 0.62), f = e.T.r + 5, x = e.x + Math.cos(e.yaw) * f, z = e.z + Math.sin(e.yaw) * f, d = Math.hypot(P.x - x, P.z - z), lead = Math.min(0.5, d / sp) * 0.6, tx = P.x + P.vx * lead - x, ty = P.y + 10 - y, tz = P.z + P.vz * lead - z, l = Math.hypot(tx, ty, tz) || 1; Shots.fire({ x, y, z, vx: (tx / l + rand(-spread, spread)) * sp, vy: (ty / l + rand(-spread, spread) * 0.6) * sp, vz: (tz / l + rand(-spread, spread)) * sp, dmg: dmg * (G.mode === 'waves' ? 1 + Math.max(0, Waves.n - 6) * 0.04 : 1), by: e, ...o }); Sound.hiss(700, 4200, .09, .1, .2); Sound.tone(420, .1, 'sawtooth', .05, 130); }
/* seconds before the first shot, seconds to lock on, damage, how far off the aim wanders */
const BOT_LEVEL=[[.55,.38,.55,9],[.36,.29,.8,6],[.22,.21,1.3,3.8]], BOT_RANGE=[130,170,45,330,160,150];
const Brain = {
  forge: (e, dt) => Forge.brain(e, dt),
  /** The gold courier: runs for the far side of the arena, never fights, and is gone when its time is up. */
  courier(e, dt) {
    const d = Math.hypot(P.x - e.x, P.z - e.z); if ((e.life -= dt) <= 0) { Waves.escaped(e); return; }
    if ((e.t -= dt) <= 0 || (e.gx != null && Math.hypot(e.gx - e.x, e.gz - e.z) < 34)) { e.t = 4; let best = null, bs = -1e9; for (const [cx, cz] of World.map.spawns) { const x = (cx + .5) * CS - HALF, z = (cz + .5) * CS - HALF, s = Math.hypot(x - P.x, z - P.z) - Math.hypot(x - e.x, z - e.z) * .35 + rand(0, 120) - (Math.hypot(x - e.x, z - e.z) < 50 ? 500 : 0); if (s > bs) { bs = s; best = [x, z]; } } e.gx = best[0]; e.gz = best[1]; if (!e.flow) e.flow = new Int16Array(GN * GN); Nav.flow(Nav.cell(e.gx, e.gz), e.flow); }
    face(e, e.x + e.vx, e.z + e.vz, 9, dt); follow(e, e.flow, d < 130 ? 158 : 122, dt); if (e.on2 && d < 90 && Math.random() < dt * .8) { e.vy = 105; e.on2 = false; }
    if (Math.random() < dt * 26) Particles.spawn(e.x + rand(-3, 3), e.y + rand(4, 14), e.z + rand(-3, 3), rand(-6, 6), rand(4, 18), rand(-6, 6), .7, 2.4, .6, GOLD, .9, 1, 0);
  },
  runner(e, dt) {
    const P = e.target, d = Math.hypot(P.x - e.x, P.z - e.z), T = e.T; e.cool -= dt;
    if (e.st === 'wind') { e.warn = true; halt(e, dt); face(e, P.x, P.z, 8, dt); if ((e.t -= dt) <= 0) { e.st = 'go'; e.warn = false; e.cool = 0.9; const l = d || 1; e.vx = (P.x - e.x) / l * 190; e.vz = (P.z - e.z) / l * 190; e.vy = 40; e.on2 = false; e.bite = 0.35; } return; }
    if (e.bite > 0) { e.bite -= dt; if (d < T.r + 10 && Math.abs(P.y - e.y) < 16 && World.clear(e.x,e.y+9,e.z,P.x,P.y+8,P.z)) { e.bite = 0; hurtPlayer(16, e.x, e.z, e); Sound.hiss(1200, 7000, .1, .3, .3); } return; }
    if (d < T.reach + 14 && e.see && Math.abs(P.y - e.y) < 18 && e.cool <= 0 && e.on2) { e.st = 'wind'; e.t = 0.34; return; }
    face(e, e.x + e.vx, e.z + e.vz, 9, dt); follow(e, Foes.flow, T.speed * (d < 24 ? 0.3 : 1), dt);
  },
  shooter(e, dt) {
    const P = e.target, T = e.T, d = Math.hypot(P.x - e.x, P.z - e.z); e.cool -= dt; face(e, e.see ? P.x : e.x + e.vx, e.see ? P.z : e.z + e.vz, 6, dt);
    if (e.st === 'wind') { e.warn = true; strafe(e, T.speed * 0.35, dt, 200); if ((e.t -= dt) <= 0) { e.st = 'burst'; e.burst = 3; e.t = 0; } return; }
    if (e.st === 'burst') { halt(e, dt); if ((e.t -= dt) <= 0) { bolt(e, 330, 8, 0.035); e.t = 0.14; if (--e.burst <= 0) { e.warn = false; e.cool = rand(1.2, 2.2); e.st = 'go'; if (Math.random() < 0.55) Brain.hide(e); } } return; }
    if (e.cover) { const c = e.cover, l = Math.hypot(c.x - e.x, c.z - e.z); if (l > 8 && (c.t -= dt) > 0 && Nav.straight(e.x, e.z, c.x, c.z)) { go(e, c.x, c.z, T.speed * 1.35, dt); return; } halt(e, dt); if ((c.w -= dt) <= 0) e.cover = null; return; }
    if (e.see && d < T.range) { if (e.cool <= 0 && e.seen > 0.3) { e.st = 'wind'; e.t = 0.42; } strafe(e, T.speed * 0.8, dt, 190); } else follow(e, Foes.flow, T.speed * 1.15, dt);
  },
  /** Look for a nearby spot the player cannot see. */
  hide(e) { const P = e.target; for (let i = 0; i < 9; i++) { const a = rand(0, TAU), r = rand(40, 130), x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r, c = Nav.cell(x, z), cx = Nav.cx(c), cz = Nav.cz(c); if (World.h[c] < -300 || Math.hypot(cx - P.x, cz - P.z) < 60 || !Nav.straight(e.x, e.z, cx, cz) || World.clear(P.x, P.y + P.eye, P.z, cx, World.h[c] + 12, cz)) continue; e.cover = { x: cx, z: cz, t: 2.5, w: rand(0.5, 1.3) }; return; } },
  drone(e, dt) {
    const P = e.target, T = e.T, dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1; e.cool -= dt; face(e, P.x, P.z, 7, dt); if ((e.sideT -= dt) <= 0) { e.sideT = rand(1, 2.4); e.side *= -1; }
    const k = clamp((d - 170) / 90, -1, 1); go(e, e.x + dx / d * k * 40 - dz / d * e.side * 26, e.z + dz / d * k * 40 + dx / d * e.side * 26, T.speed * (e.st === 'go' ? 1 : 0.3), dt, 3);
    const c = Nav.cell(e.x + e.vx * 0.4, e.z + e.vz * 0.4), h = Math.max(0, Math.min(140, World.h[c]), World.h[Nav.cell(e.x, e.z)] < 200 ? World.h[Nav.cell(e.x, e.z)] : 0), want = Math.max(h + 34, P.y + 40) + Math.sin(G.time * 1.7 + e.id) * 7; e.vy += (clamp((want - e.y) * 2.2, -60, 80) - e.vy) * Math.min(1, 5 * dt);
    if (e.st === 'wind') { e.warn = true; if ((e.t -= dt) <= 0) { e.st = 'burst'; e.burst = 2; e.t = 0; } } else if (e.st === 'burst') { if ((e.t -= dt) <= 0) { bolt(e, 300, 7, 0.03); e.t = 0.18; if (--e.burst <= 0) { e.st = 'go'; e.warn = false; e.cool = rand(1.5, 2.8); } } } else if (e.see && d < T.range && e.cool <= 0) { e.st = 'wind'; e.t = 0.45; }
  },
  shield(e, dt) {
    const P = e.target, T = e.T, d = Math.hypot(P.x - e.x, P.z - e.z); e.cool -= dt; if (e.see) face(e, P.x, P.z, 1.9, dt); else face(e, e.x + e.vx, e.z + e.vz, 4, dt);
    if (e.st === 'wind') { e.warn = true; halt(e, dt); if ((e.t -= dt) <= 0) { e.warn = false; e.st = 'go'; if (d < T.reach + 8 && Math.abs(P.y - e.y) < 18 && World.clear(e.x,e.y+9,e.z,P.x,P.y+8,P.z)) { hurtPlayer(20, e.x, e.z, e); const l = d || 1; P.vx += (P.x - e.x) / l * 150; P.vz += (P.z - e.z) / l * 150; P.vy = 60; P.on = false; e.cool = 1.3; } else { bolt(e, 320, 11, 0.02); e.cool = 1.7; } } return; }
    if (e.cool <= 0 && e.see && (d < T.reach || (d < T.range && d > 60))) { e.st = 'wind'; e.t = d < T.reach ? 0.4 : 0.5; return; } follow(e, Foes.flow, T.speed * (d < 20 ? 0 : 1), dt);
  },
  heavy(e, dt) {
    const P = e.target, T = e.T, d = Math.hypot(P.x - e.x, P.z - e.z); e.cool -= dt; face(e, e.see || e.st === 'wind' ? P.x : e.x + e.vx, e.see || e.st === 'wind' ? P.z : e.z + e.vz, 2.6, dt);
    if (e.st === 'wind') { e.warn = true; halt(e, dt); const u = 1 - e.t / 1.05; e.laser = 0.05 + u * 0.9; if (e.t > 0.25) { e.ax = P.x; e.ay = P.y + 8; e.az = P.z; } if ((e.t -= dt) <= 0) { e.warn = false; e.laser = 0; e.st = 'go'; e.cool = rand(1.9, 3); const y = e.y + T.tall * 0.5, x = e.x + Math.cos(e.yaw) * 14, z = e.z + Math.sin(e.yaw) * 14, dx = e.ax - x, dy = e.ay - y, dz = e.az - z, l = Math.hypot(dx, dy, dz) || 1, v = 300; Shots.fire({ x, y, z, vx: dx / l * v, vy: dy / l * v, vz: dz / l * v, dmg: 34, rad: 48, w: 2.4, len: 14, by: e }); Sound.shot(4, 0.6); } return; }
    if (e.st === 'stomp') { e.warn = true; halt(e, dt); if ((e.t -= dt) <= 0) { e.st = 'go'; e.warn = false; e.cool = 1.6; stomp(e, 70, 26); } return; }
    if (e.see && e.cool <= 0) { if (d < 50) { e.st = 'stomp'; e.t = 0.6; return; } if (d < T.range) { e.st = 'wind'; e.t = 1.05; return; } } if (e.see && d < 210) strafe(e, T.speed * 0.6, dt, 200); else follow(e, Foes.flow, T.speed, dt);
  },
  boss(e, dt) {
    const P = e.target, T = e.T, d = Math.hypot(P.x - e.x, P.z - e.z), mad = e.hp < e.max * 0.5; e.cool -= dt * (mad ? 1.5 : 1); if (e.st !== 'stomp') face(e, P.x, P.z, 2.2, dt);
    if (e.st === 'wind') { e.warn = true; halt(e, dt); e.laser = e.move === 'rocket' ? 1 - e.t : 0; e.ax = P.x; e.ay = P.y + 8; e.az = P.z; if ((e.t -= dt) <= 0) { e.st = e.move; e.burst = e.move === 'rocket' ? (mad ? 5 : 3) : mad ? 5 : 3; e.t = 0; e.laser = 0; } return; }
    if (e.st === 'rocket') { halt(e, dt); if ((e.t -= dt) <= 0) { e.t = 0.28; bolt(e, 290, 26, 0.05, { rad: 46, w: 2.8, len: 16 }); Sound.shot(4, .5); if (--e.burst <= 0) { e.st = 'go'; e.warn = false; e.cool = 1.8; } } return; }
    if (e.st === 'fan') { halt(e, dt); if ((e.t -= dt) <= 0) { e.t = 0.35; for (let i = -3; i <= 3; i++) { const a = e.yaw + i * 0.14, y = e.y + 30, l = Math.hypot(d, P.y + 10 - y) || 1; Shots.fire({ x: e.x + Math.cos(a) * 20, y, z: e.z + Math.sin(a) * 20, vx: Math.cos(a) * d / l * 260, vy: (P.y + 10 - y) / l * 260, vz: Math.sin(a) * d / l * 260, dmg: 11, w: 1.6, by: e }); } if (--e.burst <= 0) { e.st = 'go'; e.warn = false; e.cool = 1.6; } } return; }
    if (e.st === 'stomp') { if(!e.warn)UI.msg('Jump','Shockwave','bad',.75); e.warn = true; halt(e, dt); if ((e.t -= dt) <= 0) { e.st = 'go'; e.warn = false; e.cool = 1.4; stomp(e, 130, 34); } return; }
    if (mad && !e.phase) { e.phase = 1; UI.msg('The Warden calls for backup', '', 'bad', 1.4); for (let i = 0; i < 4; i++) { const [x, z] = Foes.place(200); if (Foes.add('runner', x, z)) Waves.left++; } }
    if (e.cool <= 0 && d < 90) { e.st = 'stomp'; e.t = 0.75; return; } if (e.cool <= 0 && e.see) { e.st = 'wind'; e.t = 0.9; e.move = e.move !== 'rocket' ? 'rocket' : 'fan'; UI.msg(e.move==='fan'?'Spread burst':'Rocket volley',e.move==='fan'?'Slip between the shots':'Keep moving sideways','bad',.85); return; } follow(e, Foes.flow, T.speed * (mad ? 1.4 : 1), dt);
  },
  /** Roller: chases in a straight line, stops, blinks, blows up. */
  roller(e, dt) {
    const t = e.target, d = Math.hypot(t.x - e.x, t.z - e.z), T = e.T; if (e.st === 'wind') { e.warn = Math.sin(e.t * 60) > 0; halt(e, dt); if ((e.t -= dt) <= 0) { const { x, y, z } = e; e.boomed = true; Foes.kill(e, false, null); explode(x, y + 6, z, 52, 30, e); } return; }
    if (d < T.reach && e.see && Math.abs(t.y - e.y) < 24) { e.st = 'wind'; e.t = .42; Sound.tone(1300, .3, 'square', .07, 1900); return; }
    face(e, e.x + e.vx, e.z + e.vz, 8, dt); if (e.see && d < 220 && Math.abs(t.y - e.y) < 10 && Nav.straight(e.x, e.z, t.x, t.z)) go(e, t.x, t.z, T.speed, dt, 2.6); else follow(e, Foes.flow, T.speed * .8, dt);
  },
  /** Lancer: keeps its distance, paints you with a beam, locks it, then fires along the locked line. */
  lancer(e, dt) {
    const t = e.target, T = e.T, d = Math.hypot(t.x - e.x, t.z - e.z); e.cool -= dt; face(e, e.see || e.st === 'wind' ? t.x : e.x + e.vx, e.see || e.st === 'wind' ? t.z : e.z + e.vz, 5, dt);
    if (e.st === 'wind') { e.warn = true; halt(e, dt); if (!e.see && e.t > .3) { e.st = 'go'; e.warn = false; e.laser = 0; e.cool = .8; return; } e.laser = e.t < .3 ? 1 : .15 + (1.3 - e.t) * .4; if (e.t > .3) { e.ax = t.x; e.ay = t.y + P.tall * .6; e.az = t.z; } else if (!e.lock) { e.lock = true; Sound.tone(1500, .12, 'triangle', .12, 2100); }
      if ((e.t -= dt) <= 0) { e.st = 'go'; e.warn = e.lock = false; e.laser = 0; e.cool = rand(2, 3.2); const y = e.y + 14.4, X = e.ax - e.x, Y = e.ay - y, Z = e.az - e.z, l = Math.hypot(X, Y, Z) || 1, dx = X / l, dy = Y / l, dz = Z / l, far = World.ray(e.x, y, e.z, dx, dy, dz, 1400), ox = P.x - e.x, oy = P.y + P.tall * .5 - y, oz = P.z - e.z, b = ox * dx + oy * dy + oz * dz; Beams.trace(e.x + dx * 12, y, e.z + dz * 12, e.x + dx * far, y + dy * far, e.z + dz * far, 1.1, .3, 1); Sound.shot(3, .5);
        if (b > 0 && b < far + 4 && Math.hypot(ox - dx * b, oz - dz * b) < 5.4 && Math.abs(oy - dy * b) < P.tall * .5 + 1) hurtPlayer(32, e.x, e.z, e); if (Math.random() < .7) Brain.hide(e); } return; }
    if (e.cover) { const c = e.cover, l = Math.hypot(c.x - e.x, c.z - e.z); if (l > 8 && (c.t -= dt) > 0 && Nav.straight(e.x, e.z, c.x, c.z)) { go(e, c.x, c.z, T.speed * 1.4, dt); return; } halt(e, dt); if ((c.w -= dt) <= 0) e.cover = null; return; }
    if (e.see && d < T.range) { if (e.cool <= 0 && e.seen > .35) { e.st = 'wind'; e.t = 1.3; return; } strafe(e, T.speed * .8, dt, 380); } else follow(e, Foes.flow, T.speed, dt);
  },
  /** Deathmatch opponent: hunts whoever is nearest, strafes, and misses like a person. */

  bot(e, dt) {
    const D = BOT_LEVEL[settings.diff], g = GUNS[e.gun]; e.cool -= dt; if (e.last > 4) e.hp = Math.min(e.max, e.hp + 18 * dt);
    if (!e.warn && (e.t -= dt) <= 0) { e.t = rand(0.8, 1.4); let best = null, bd = 1e9; for (const t of [P, ...Foes.list]) { if (t === e || (t === P ? t.dead || t.safe > 0 : !t.on || t.born < 0.6)) continue; const q = Math.hypot(t.x - e.x, t.z - e.z) * (World.clear(e.x, e.y + 17, e.z, t.x, t.y + 14, t.z) ? 0.45 : 1) * (t === e.target ? 0.85 : 1); if (q < bd) { bd = q; best = t; } } if (best && best !== e.target) { e.target = best; e.seen = 0; } if (!e.flow) e.flow = new Int16Array(GN * GN); const c = Nav.cell(e.target.x, e.target.z); if (World.h[c] > -300) Nav.flow(c, e.flow); if (G.mode === 'dm') { if (e.gun !== 4 || bd > 80) { if (Math.random() < .1) DM.arm(e); } else e.gun = 2; } }
    const t = e.target, alive = t === P ? !t.dead : t.on, dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz) || 1; face(e, e.see ? t.x : e.x + e.vx, e.see ? t.z : e.z + e.vz, 9, dt);
    if (e.see && alive && d < (e.gun === 2 ? 110 : 420)) { strafe(e, e.T.speed * 0.95, dt, BOT_RANGE[e.gun]); if (e.on2 && Math.random() < dt * 0.5) { e.vy = 118; e.on2 = false; } } else if (e.flow) follow(e, e.flow, e.T.speed, dt);
    if (!alive || !e.see || (t===P && P.safe>0)) { e.warn=false; e.laser=0; return; }
    if (!e.warn) {
      if(e.seen<D[0] || e.cool>0 || d>(e.gun===2?135:580)) return;
      e.warn=true; e.lockTime=(e.hot>G.time?.04:D[1])+(g.scope?.2:0); e.lockId=t.id;
    }
    e.laser=clamp(1-e.lockTime*2,.2,1);
    if((e.lockTime-=dt)>0)return;
    e.warn=false; e.laser=0; e.hot=G.time+1.2; e.cool=Math.max(.1,g.rof*1.35)+g.reload/g.mag;
    /* aims at where you are now; the error grows with distance and with how fast you move, and shrinks the longer you stay in view */
    const lead=Math.min(.6,d/(g.rocket||1200)), off=D[3]*(.55+d/330)*(1+Math.hypot(t.vx,t.vz)/170)*Math.max(.6,1.25-e.seen*.2)*(g.scope?.7:1), wob=()=>(rand(-1,1)+rand(-1,1))*off;
    e.ax=t.x+t.vx*lead+wob(); e.ay=t.y+(t===P?P.tall*.55:12)+wob()*.6; e.az=t.z+t.vz*lead+wob();
    const y=e.y+13;
    if(t.id!==e.lockId || !World.clear(e.x,y,e.z,t.x,t.y+(t===P?P.tall*.55:12),t.z))return;
    const x=e.ax-e.x,h=e.ay-y,z=e.az-e.z,v=(g.rocket||1200)/(Math.hypot(x,h,z)||1);
    Shots.fire({x:e.x,y,z:e.z,vx:x*v,vy:h*v,vz:z*v,by:e,w:g.rocket?2:.65,rad:g.rocket?48:0,
      dmg:g.rocket?60*D[2]:g.dmg*(g.pellets?4:1)*(t===P?D[2]*.62:.75)*(g.scope?.6:1)});
    if(d<500)Sound.shot(e.gun,.25*(1-d/500));



  }
};
function stomp(e, rad, dmg) { const P = G.player, d = Math.hypot(P.x - e.x, P.z - e.z); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; Particles.spawn(e.x + Math.cos(a) * 10, e.y + 3, e.z + Math.sin(a) * 10, Math.cos(a) * rad * 2.4, 12, Math.sin(a) * rad * 2.4, 0.5, 8, 16, R3.dust, 0.8, 0, 0); } Sound.boom(500, 0.6, 0.8); R3.cam.shake = Math.max(R3.cam.shake, 1 - d / (rad * 2)); if (d < rad && P.on && Math.abs(P.y - e.y) < 14 && World.clear(e.x,e.y+9,e.z,P.x,P.y+8,P.z)) { hurtPlayer(dmg, e.x, e.z, e); P.vy = 130; P.on = false; } }

/* ==========================================================================
   PLAYER
   ========================================================================== */
const NG = GUNS.length, DASHES = 2;
const G = { phase: 'menu', mode: 'waves', paused: true, time: 0, acc: 0, frame: 0, later: [], slow: 0, shots: 0, hits: 0, warps: 0, player: null };
const newUps = () => ({ dmg: 1, rate: 1, mag: 1, reload: 1, speed: 1, regen: 1, jumps: 2, leech: 0, boom: 0, rad: 1, armor: 1, crit: 0, siphon: 0, scav: 0, aim: 1, exec: 0, last: 0, dash: 1, nade: 1, hyp: 1 });
const P = G.player = { on: true, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, eye: 17, tall: 20, hp: 100, max: 100, gun: 1, ammo: GUNS.map(() => 0), cool: 0, rel: 0, walk: 0, pace: 0, slide: 0, low: false, jumps: 0, coyote: 0, jumpQ: 0, rj: 0, air: 0, dead: false, last: 99, up: newUps(), dealt: 0, kills: 0, deaths: 0, safe: 0, swap: 0, spread: 0, rec: 0, dash: 0, dashN: DASHES, dashC: 0, dx: 1, dz: 0, nade: 1, meter: 0, hyp: 0, hypK: 0, wallT: 0, wallN: 0, wj: 0, foot: 0 };
/** How fast the rest of the world moves while Hyper is on. */
const slowmo = () => P.hyp > 0 ? .35 : 1;
const GOLD = [1.5, 1.05, .25];
/** Is this rule in force? Every third Survival wave bends one rule, and clearing it pays a second upgrade. */
const twist = k => G.mode === 'waves' && Waves.tw === k;
const magOf = i => Math.round(GUNS[i].mag * P.up.mag);
function spawnPlayer(x, z, yaw) { const y = Math.max(0, World.h[Nav.cell(x, z)]); Object.assign(P, { x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, on: true, hp: P.max, dead: false, slide: 0, low: false, cool: 0, rel: 0, last: 99, jumpQ: 0, jumps: 2, rec: 0, spread: 0, eye: 17, tall: 20, swap: 0, rj: 0, dash: 0, dashN: DASHES, dashC: 0, nade: 1, hyp: 0, wallT: 0, wallN: 0, wj: 0 }); for (let i = 0; i < NG; i++) P.ammo[i] = magOf(i); View.kick = View.ads = View.slide = View.spin = 0; R3.cam.shake = 0; document.body.classList.remove('hyper'); }
function dash() {
  if (P.dead || P.dash > 0) return; if (P.dashN < 1) { Sound.tone(200, .06, 'triangle', .08, 150); return; } let mx = Input.ax(), mz = Input.az(); if (!mx && !mz) mz = 1; const l = Math.hypot(mx, mz), fx = Math.cos(P.yaw), fz = Math.sin(P.yaw);
  P.dx = (fx * mz - fz * mx) / l; P.dz = (fz * mz + fx * mx) / l; P.dash = .17; P.dashN--; P.safe = Math.max(P.safe, .2); P.slide = 0; Sound.dash(); Run.begin(); for (let i = 0; i < 6; i++) Particles.spawn(P.x + rand(-5, 5), P.y + rand(3, 15), P.z + rand(-5, 5), -P.dx * 60, 4, -P.dz * 60, .3, 3, 7, R3.dust, .4, 0, 0);
}
function grenade() {
  if (P.dead || P.nade < 1) return; P.nade = 0; const cp = Math.cos(P.pitch), fx = Math.cos(P.yaw) * cp, fy = Math.sin(P.pitch), fz = Math.sin(P.yaw) * cp, x = P.x - Math.sin(P.yaw) * -1, z = P.z + Math.cos(P.yaw) * -1, y = P.y + P.eye - 1, near = !World.clear(P.x, y, P.z, P.x + fx * 9, y + fy * 9, P.z + fz * 9);
  Shots.fire({ x: near ? P.x : x + fx * 8, y, z: near ? P.z : z + fz * 8, vx: fx * 320 + P.vx * .4, vy: fy * 320 + 62, vz: fz * 320 + P.vz * .4, grav: 260, rad: 78 * P.up.rad, dmg: 120 * P.up.dmg, by: P, nade: true, t: 3, w: 1, len: 1 }); View.dip = .5; Run.begin(); Sound.hiss(300, 1800, .16, .22, .3); Sound.clack();
}
function hyper() {
  if (P.dead || P.hyp > 0 || G.mode === 'run') return; if (P.meter < 1) { UI.toast('Hyper fills up as you score kills'); return; } P.meter = 0; P.hyp = 6; P.hypK = 0; P.rel = 0; P.ammo[P.gun] = Math.max(1, P.ammo[P.gun]); document.body.classList.add('hyper'); Sound.hyper(true); UI.msg('Hyper', '', 'hot', .7);
}
function stepPlayer(dt) {
  P.px = P.x; P.py = P.y; P.pz = P.z; P.last += dt; for (const k of ['safe', 'rj', 'wallT', 'wj']) P[k] = Math.max(0, P[k] - dt); P.nade = Math.min(1, P.nade + dt * P.up.nade / 8); if (P.dashN < DASHES && (P.dashC += dt * P.up.dash) >= 2.4) { P.dashN++; P.dashC = 0; }
  if (P.hyp > 0 && (P.hyp -= dt) <= 0) { P.hyp = 0; document.body.classList.remove('hyper'); Sound.hyper(false); } if (P.dead) return;
  const I = Input, fx = Math.cos(P.yaw), fz = Math.sin(P.yaw); let mx = I.ax(), mz = I.az(), l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; l = 1; } const wx = fx * mz - fz * mx, wz = fz * mz + fx * mx, aim = View.ads > .5;
  const crouch = I.is('crouch'), top = (crouch && P.slide <= 0 ? 48 : 108) * (aim ? .7 : 1) * (P.gun === 5 && View.spin > .5 ? .8 : 1) * P.up.speed; let sp = Math.hypot(P.vx, P.vz);
  if (crouch && !P.low && P.on && sp > 78) { P.slide = .75; const k = Math.max(sp, 184 * P.up.speed) / sp; P.vx *= k; P.vz *= k; Sound.hiss(200, 1500, .4, .16, .3); } P.low = crouch; if (!crouch || sp < 60) P.slide = 0;
  if (P.dash > 0) { P.dash -= dt; const v = P.dash > 0 ? 340 : 165; P.vx = P.dx * v; P.vz = P.dz * v; P.vy = Math.max(P.vy, 0) * .5; if (P.on) { P.jumps = P.up.jumps; P.coyote = .1; } }
  else if (P.on) { P.coyote = .1; P.jumps = P.up.jumps; P.air = 0; P.wallN = 0; const fr = P.slide > 0 ? .9 : sp > top * 1.05 ? 5 : 11; if (P.slide > 0) { P.slide -= dt; const k = Math.max(0, 1 - fr * dt); P.vx = P.vx * k + wx * 70 * dt; P.vz = P.vz * k + wz * 70 * dt; } else { const k = Math.max(0, 1 - fr * dt); P.vx *= k; P.vz *= k; const along = P.vx * wx + P.vz * wz, add = clamp(top * l - along, 0, top * 13 * dt); P.vx += wx * add; P.vz += wz * add; } }
  else { P.coyote -= dt; P.air += dt; const along = P.vx * wx + P.vz * wz, add = clamp(top * .95 * l - along, 0, 340 * dt); P.vx += wx * add; P.vz += wz * add; const d = 1 - .12 * dt; P.vx *= d; P.vz *= d; }
  P.jumpQ -= dt; const wallJ = P.coyote <= 0 && P.wallT > 0 && P.wallN < 3; if (P.jumpQ > 0 && (P.coyote > 0 || wallJ || P.jumps > 1)) { const first = P.coyote > 0; P.vy = first ? 122 : wallJ ? 120 : 112; P.dash = 0;
    if (wallJ) { P.wallN++; P.wallT = 0; P.wj = 1.6; P.vx += P.wnx * 120; P.vz += P.wnz * 120; } else if (!first) { P.jumps--; const s = Math.hypot(P.vx, P.vz); if (l && s < top) { P.vx = lerp(P.vx, wx * top, .6); P.vz = lerp(P.vz, wz * top, .6); } }
    if (!first) for (let i = 0; i < 5; i++) Particles.spawn(P.x, P.y, P.z, rand(-30, 30), -20, rand(-30, 30), .3, 4, 8, R3.smoke, .5, 0, 0); P.on = false; P.coyote = 0; P.jumpQ = 0; P.slide = 0; Sound.hiss(150, 900, .1, .16, .5); Sound.tone(first ? 150 : 210, .09, 'sine', .1, first ? 230 : 330); }
  P.vy -= 270 * dt * (twist('lowg') ? .45 : 1); const was = P.vy; World.move(P, dt, 4.5, P.tall); if (P.wall && !P.on) P.wallT = .14; if (P.land > 85) { R3.cam.dip = Math.min(1, P.land / 300); Sound.hiss(60, 500, .12, Math.min(.35, P.land / 700), .4); } if (P.on && was < 0 && crouch && P.land > 60 && Math.hypot(P.vx, P.vz) > 78) P.low = false; // sliding straight out of a landing
  if (P.on) for (const q of World.pads) if (Math.abs(P.x - q.x) < 11 && Math.abs(P.z - q.z) < 11 && P.y < 3) { P.vy = q.v; P.on = false; P.coyote = 0; P.dash = 0; P.jumps = P.up.jumps; if (q.dx || q.dz) { P.vx = q.dx; P.vz = q.dz; } sparks(q.x, 4, q.z, 10, [1, .6, .3]); Sound.tone(110, .3, 'sine', .3, 420); Sound.hiss(200, 3000, .3, .18, .3); }
  sp = P.pace = P.on ? Math.hypot(P.vx, P.vz) : 0; if (P.slide <= 0) P.walk += sp * dt * .115; const f = Math.floor(P.walk / Math.PI * .5 * 1.0); if (f !== P.foot) { P.foot = f; if (sp > 30 && !crouch) Sound.step(1); } P.eye += ((crouch ? 10 : 17) - P.eye) * Math.min(1, 14 * dt); P.tall = crouch ? 13 : 20;
  if (P.y < -90) { if (duel()) hurtPlayer(999, P.x, P.z, null); else { P.safe = 0; hurtPlayer(G.mode === 'run' ? 0 : 25, P.x, P.z, null); if (!P.dead) { let c = 0, bd = 1e9; for (const o of Nav.open) if (World.h[o] < 60) { const d = Math.hypot(Nav.cx(o) - P.x, Nav.cz(o) - P.z); if (d < bd) { bd = d; c = o; } } P.x = P.px = Nav.cx(c); P.z = P.pz = Nav.cz(c); P.y = P.py = World.h[c]; P.vx = P.vy = P.vz = 0; UI.msg('Mind the gap', '', 'bad', .8); } } }
  if (P.last > 4 / P.up.regen && P.hp < P.max) P.hp = Math.min(P.max, P.hp + 18 * P.up.regen * dt);
  stepGun(dt);
}
function swapTo(i) { if (i === P.gun || P.dead || !GUNS[i] || G.mode === 'gun') return; giveGun(i); settings.gun = i; }
function giveGun(i) { P.prev = P.gun; P.gun = i; P.rel = 0; P.swap = .28; View.spin = View.slide = 0; P.cool = Math.max(P.cool, .28); Sound.clack(); Sound.hiss(400, 2400, .12, .1, .5); }
function reload() { if (P.rel > 0 || P.dead || P.hyp > 0 || P.ammo[P.gun] >= magOf(P.gun)) return; const t = P.rel = GUNS[P.gun].reload * P.up.reload; Sound.clack(t * .12); if (P.gun === 2) for (let i = 1; i < 4; i++) Sound.clack(t * (.15 + i * .2), .11); else Sound.clack(t * .7, .2); Sound.clack(t * .93, .14); }
const mz3 = [0, 0, 0];
function stepGun(dt) {
  const g = GUNS[P.gun], want = Input.aim() && P.rel <= 0 && P.swap <= 0 && P.dash <= 0 ? 1 : 0, auto = settings.auto && Aim.on, held = Input.is('fire') || auto, click = Input.clicked || auto; View.ads += clamp(want - View.ads, -dt * 7, dt * (g.scope ? 6 : 8)); P.swap -= dt; P.cool -= dt; P.spread = Math.max(0, P.spread - dt * .12); View.kick *= Math.exp(-15 * dt); View.slide = Math.max(0, View.slide - dt * 11);
  if (g.spin) { View.spin = clamp(View.spin + (held && P.rel <= 0 && P.swap <= 0 ? dt * 3.4 : -dt * 2.2), 0, 1); View.turn += View.spin * dt * 34; if (held && View.spin < .12 && !View.whir) { View.whir = true; Sound.tone(90, .4, 'sawtooth', .07, 260); } if (!held) View.whir = false; } else if (P.gun === 4) View.turn = approach(View.turn, View.turnTo || 0, dt * 6);
  if (P.rec) { const r = P.rec * Math.min(1, 9 * dt); P.rec -= r; P.pitch -= r * .78; }
  if (P.rel > 0) { if ((P.rel -= dt) <= 0) P.ammo[P.gun] = magOf(P.gun); return; } if (P.swap > 0) return;
  if (P.ammo[P.gun] <= 0) { if (P.cool <= 0) reload(); Input.clicked = false; return; }
  if (P.cool > 0 || !(g.auto ? held || click : click) || (g.spin && View.spin < .75)) return; Input.clicked = false; P.cool = g.rof / P.up.rate / (P.hyp > 0 ? 1.4 : 1); if (P.hyp <= 0) P.ammo[P.gun]--; G.shots++; Run.begin(); for (const q of [...Run.targets]) if (q.on && Math.hypot(q.x - P.x, q.y - P.y - P.eye, q.z - P.z) < 14) Run.hit(q); // standing right in a target
  const a = View.ads, air = P.on ? 0 : .01, spread = (g.scope && a > .5 ? 0 : g.spread * lerp(1, .4, a) + (P.pace > 60 ? .005 : 0) * (1 - a) + air * (1 - a)) + P.spread * (1 - a * .5) * P.up.aim, n = g.pellets || 1; if (g.auto) P.spread = Math.min(.03, P.spread + .0035);
  View.muzzle(mz3); let any = false, head = false; const cp = Math.cos(P.pitch), bx = Math.cos(P.yaw) * cp, by = Math.sin(P.pitch), bz = Math.sin(P.yaw) * cp, rx = -Math.sin(P.yaw), rz = Math.cos(P.yaw), ex = P.x, ey = P.y + P.eye, ez = P.z;
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(Math.random()) * spread, th = Math.random() * TAU, u = Math.cos(th) * r, w = Math.sin(th) * r; let dx = bx + rx * u - by * Math.cos(P.yaw) * w, dy = by + cp * w, dz = bz + rz * u - by * Math.sin(P.yaw) * w; const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
    if (g.rocket) { const far = World.ray(ex, ey, ez, dx, dy, dz, 1500), tx = ex + dx * far - mz3[0], ty = ey + dy * far - mz3[1], tz = ez + dz * far - mz3[2], near = far < 30 || !World.clear(ex, ey, ez, ...mz3) || !World.clear(...mz3, mz3[0] + tx * 0.97, mz3[1] + ty * 0.97, mz3[2] + tz * 0.97), q = near ? 1 : Math.hypot(tx, ty, tz); Shots.fire({ x: near ? ex : mz3[0], y: near ? ey : mz3[1], z: near ? ez : mz3[2], vx: (near ? dx : tx / q) * g.rocket, vy: (near ? dy : ty / q) * g.rocket, vz: (near ? dz : tz / q) * g.rocket, rad: g.rad * P.up.rad, dmg: g.dmg * P.up.dmg, by: P, c: 0, w: 1.6, len: 12 }); continue; }
    let t = World.ray(ex, ey, ez, dx, dy, dz, 2200); const nx = World.hitN[0], ny = World.hitN[1], nz = World.hitN[2], hits = [];
    for (const e of Foes.list) if (e.on) { const q = Foes.ray(e, ex, ey, ez, dx, dy, dz, t, 0.4); if (q >= 0) hits.push([q, e, e.head]); } for (const q of Run.targets) if (q.on) { const ox = q.x - ex, oy = q.y - ey, oz = q.z - ez, b = ox * dx + oy * dy + oz * dz; if (b > 0 && b < t + 6 && ox * ox + oy * oy + oz * oz - b * b < 49) hits.push([b, q, false]); }
    hits.sort((p, q) => p[0] - q[0]); const hitW = !hits.length || g.pierce; if (hits.length && !g.pierce) { hits.length = 1; t = hits[0][0]; }
    for (const [d, e, h] of hits) { any = true; if (!e.T) { Run.hit(e); continue; } head = head || h; const fall = g.pellets ? clamp(1.35 - d / 260, 0.25, 1) : P.gun === 0 ? clamp(1.3 - d / 900, 0.6, 1) : 1; e.lastBy = P; Foes.hurt(e, g.dmg * P.up.dmg * fall * (h ? g.hs : 1), h, P, dx, dz); sparks(ex + dx * d, ey + dy * d, ez + dz * d, 3, YEL); }
    if (hitW && t < 2200) { sparks(ex + dx * t + nx, ey + dy * t + ny, ez + dz * t + nz, n > 1 ? 1 : 4, YEL, 45); if (n < 2) Particles.spawn(ex + dx * t + nx * 2, ey + dy * t + ny * 2, ez + dz * t + nz * 2, nx * 15, ny * 15 + 6, nz * 15, 0.5, 3, 7, R3.dust, 0.5, 0, 0); }
    if (n < 2 || i % 2 === 0) Beams.trace(mz3[0], mz3[1], mz3[2], ex + dx * t, ey + dy * t, ez + dz * t, g.pierce ? 0.9 : 0.35, g.pierce ? 0.28 : 0.07, g.pierce ? 2 : 0);
  }
  if (any) G.hits++; View.slide = 1; if (P.gun === 4) View.turnTo = (View.turnTo || 0) + TAU / 6; View.kick = settings.reduced ? .2 : Math.min(1, g.kick * 18 + .22) * (1 - .5 * a); const k = g.kick * P.up.aim * (settings.reduced ? .4 : 1) * lerp(1, .75, a); P.pitch = clamp(P.pitch + k, -1.5, 1.5); P.rec += k; P.yaw += rand(-.3, .3) * k; if (P.gun === 2) { P.vx -= bx * 25; P.vz -= bz * 25; } if (g.dmg > 30 || g.pellets) R3.cam.shake = Math.max(R3.cam.shake, .25);
  Particles.spawn(mz3[0], mz3[1], mz3[2], P.vx, P.vy * .5, P.vz, .05, g.auto ? 2.6 : 4.4, 6, YEL, .9, 1, 0); if (R3.tier || G.shots & 1) Particles.spawn(mz3[0], mz3[1], mz3[2], P.vx + bx * 20, 9, P.vz + bz * 20, .5, 1.6, 5, R3.smoke, .22, 0, 0); if (P.gun !== 4) casing(rx, rz, bx, bz); Sound.shot(P.gun, .8);
}
/** A spent case flips out to the right. */
function casing(rx, rz, bx, bz) { const c = chunks[chunkN = (chunkN + 1) % chunks.length], q = View.mm; c.x = q[12] + q[0] + q[4] + rx * .5; c.y = q[13] + q[5]; c.z = q[14] + q[2] + q[6] + rz * .5; const v = rand(26, 42); c.vx = P.vx + rx * v + bx * 6; c.vz = P.vz + rz * v + bz * 6; c.vy = rand(34, 52); c.a = rand(0, 6); c.b = 0; c.w = rand(-26, 26); c.t = 1; c.k = 3; c.col = YEL; c.s = P.gun === 2 ? .8 : .5; }
function hurtPlayer(dmg, fx, fz, by) {
  if (twist('glass') && dmg > 0 && by) dmg *= 2;
  if (P.dead || P.safe > 0 || (G.phase !== 'play') || G.mode === 'run' || dmg <= 0) return; if (G.mode === 'waves') dmg *= Math.min(1, .45 + .07 * Waves.n); dmg *= P.up.armor; P.hp -= dmg; P.last = 0; R3.cam.shake = Math.max(R3.cam.shake, Math.min(.6, dmg / 60)); Hud.pain(dmg, fx, fz); Sound.tone(130, .16, 'sine', .4, 60); Sound.hiss(100, 900, .12, .3, .3);
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.hyp = 0; document.body.classList.remove('hyper'); P.deaths++; Combo.drop(); Sound.boom(800, .8, .6); if (duel()) DM.playerDied(by); else endGame(false); }
}
/** Health kits dropped by what you beat. */
const Packs = { list: [], clear() { this.list = []; }, drop(x, y, z) { if (y > -20 && this.list.length < 8) this.list.push({ x, y, z, t: 14 }); },
  step(dt) { for (const q of [...this.list]) { const g = World.ground(q.x, q.z, q.y, 0); q.y = Math.max(g, q.y - 60 * dt); q.t -= dt; const got = !P.dead && P.hp < P.max && Math.hypot(q.x - P.x, q.z - P.z) < 13 && Math.abs(q.y - P.y) < 20; if (got) { P.hp = Math.min(P.max, P.hp + 25); Sound.tone(520, .1, 'sine', .22, 780); Sound.tone(780, .14, 'sine', .2, 1040, .09); UI.toast('+25 health'); } if (got || q.t <= 0) this.list.splice(this.list.indexOf(q), 1); } } };
/** Soft help for trackpads: slows the view near a robot and follows it a little. Never turns by itself when nothing moves. */
const Aim = { on: false, t: null, ang: 9,
  find() { this.t = null; this.on = false; let best = 0.16; const cp = Math.cos(P.pitch), fx = Math.cos(P.yaw) * cp, fy = Math.sin(P.pitch), fz = Math.sin(P.yaw) * cp, ex = P.x, ey = P.y + P.eye, ez = P.z;
    const test = (o, y, r) => { const dx = o.x - ex, dy = y - ey, dz = o.z - ez, d = Math.hypot(dx, dy, dz) || 1, a = Math.acos(clamp((dx * fx + dy * fy + dz * fz) / d, -1, 1)), size = r / d; if (a - size < best && d < 900) { best = Math.max(0, a - size); this.t = o; this.ty = y; this.on = a < size * 0.8 && d < (P.gun === 2 ? 110 : 700) && World.clear(ex, ey, ez, o.x, y, o.z); } };
    for (const e of Foes.list) if (e.on && (duel() ? World.clear(ex, ey, ez, e.x, e.y + 14, e.z) : e.see || e.T.fly)) test(e, e.y + (e.T.fly ? 0 : e.T.tall * 0.62), e.T.r); for (const q of Run.targets) if (q.on && World.clear(ex, ey, ez, q.x, q.y, q.z)) test(q, q.y, 6); this.ang = best; },
  slow() { return settings.assist && this.t ? lerp(0.5, 1, clamp(this.ang / 0.16, 0, 1)) : 1; },
  pull(dt) { if (!settings.assist || !this.t || (!Input.is('fire') && View.ads < 0.5)) return; const o = this.t, dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, dt * 5) * (1 - clamp(this.ang / 0.16, 0, 1)); P.yaw += wrapAngle(Math.atan2(dz, dx) - P.yaw) * k; P.pitch += (Math.atan2(this.ty - P.y - P.eye, d) - P.pitch) * k * 0.7; } };

/* ==========================================================================
   MODES
   ========================================================================== */
const Combo = { n: 0, t: 0, score: 0, best: 0, heads: 0,
  reset() { this.n = this.t = this.score = this.best = this.heads = 0; $('combo').hidden = true; },
  kill(e, head) {
    const air = P.air > .15, names = [], T = e.T; let pts = e.gold ? 1000 : T.pts; const x = (k, s) => { pts *= k; names.push(s); }; this.n++; this.t = 4; this.best = Math.max(this.best, this.n); P.kills++;
    if (head) { x(1.5, 'Headshot'); if (++this.heads >= 15) Goals.hit('heads'); } if (P.rj > 0 && air) { x(1.5, 'Rocket jump'); Goals.hit('rocket'); } else if (P.wj > 0 && air) { x(1.4, 'Wall jump'); Goals.hit('wall'); } else if (air) x(1.25, 'Air shot'); if (P.slide > 0) x(1.25, 'Slide'); if (P.hyp > 0) { if (++P.hypK >= 6) Goals.hit('hyper'); } else if (G.mode !== 'run') { const was = P.meter; P.meter = Math.min(1, P.meter + (duel() ? .34 : .07 + T.pts / 3600 + (head ? .03 : 0)) * P.up.hyp * (twist('charge') ? 4 : 1)); if (was < 1 && P.meter >= 1) { UI.toast('Hyper is ready. Press V'); Sound.tone(330, .3, 'triangle', .2, 990); } }
    pts = Math.round(pts * (1 + (this.n - 1) * .15) / 5) * 5; this.score += pts; if (this.n >= 8) Goals.hit('combo'); if (G.mode === 'waves' && this.score >= 50000) Goals.hit('score');
    put($('cMul'), 'x' + this.n); put($('cName'), names.join(' + ') || (e.gold ? 'Courier' : T.name) || 'Kill'); put($('cPts'), '+' + pts); const c = $('combo'); c.hidden = false; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); Sound.tone(440 * Math.pow(1.08, Math.min(12, this.n)), .14, 'triangle', .18); },
  drop() { this.n = 0; this.t = 0; $('combo').hidden = true; },
  step(dt) { if (this.t > 0 && (this.t -= dt) <= 0) this.drop(); } };
const GOALS = [['wave5', 'Clear wave 5'], ['wave10', 'Clear wave 10'], ['boss', 'Beat the Warden'], ['boss2', 'Beat the Warden twice in one game'], ['forge', 'Beat the Smelter'], ['forge2', 'Beat the Smelter in a Boss fight in 90 seconds'], ['combo', 'Get a x8 combo'], ['heads', '15 headshots in one game'], ['score', 'Score 50,000 in Survival'], ['rocket', 'Kill while rocket jumping'], ['wall', 'Kill after a wall jump'], ['nade', '3 kills with one grenade'], ['hyper', '6 kills in one Hyper'], ['dm', 'Win an Arena match'], ['dmhard', 'Win an Arena match on Hard'], ['gun', 'Win a Gun game'], ['gold', 'Gold medal in Time trial'], ['golds', 'Gold medals in all four arenas'], ['courier', 'Catch a gold courier'], ['twist', 'Clear three twist waves in one game']];
/** Progress changed: session.js puts it on the account a moment later. */
const keep = () => { if (typeof Site !== 'undefined' && Site.changed) Site.changed(); };
const Goals = { done: [], load() { const a = Store.get('goals'); this.done = Array.isArray(a) ? GOALS.map(g => g[0]).filter(k => a.includes(k)) : []; },
  hit(k) { if (this.done.includes(k)) return; this.done.push(k); Store.set('goals', this.done); keep(); const s = SKINS.find(q => q[2] === this.done.length); UI.toast('Goal done: ' + GOALS.find(g => g[0] === k)[1] + (s ? '. New colour: ' + s[0] : '')); } };
const UPS = [['Hot rounds', '+25% damage', u => u.dmg *= 1.25], ['Overclock', '+30% fire rate', u => u.rate *= 1.30], ['Deep mags', '+50% magazine size', u => u.mag *= 1.5], ['Quick hands', '40% shorter reloads', u => u.reload *= .6], ['Plating', '+30 health', () => { P.max += 30; }], ['Self repair', 'Health comes back 60% faster', u => u.regen *= 1.6], ['Light boots', '+15% speed', u => u.speed *= 1.15], ['Third jump', 'One more jump in the air', u => u.jumps++], ['Quick step', 'Dashes come back 50% faster', u => u.dash *= 1.5], ['Chain reaction', 'Robots you beat may explode', u => u.boom++], ['Headhunter', 'Headshots heal you', u => u.leech++], ['Bigger blast', 'Grenades and rockets reach 25% further', u => u.rad *= 1.25], ['Deep pockets', 'Grenades come back 60% faster', u => u.nade *= 1.6], ['Overdrive', 'Hyper fills 40% faster', u => u.hyp *= 1.4], ['Hardened shell', 'Take 15% less damage', u => u.armor *= .85], ['Lucky shot', '12% chance to deal double damage', u => u.crit += .12], ['Siphon', 'Every robot you beat heals 6', u => u.siphon += 6], ['Scavenger', 'Beating a robot puts rounds back in your gun', u => u.scav++], ['Steady hands', '30% less spread and kick', u => u.aim *= .7], ['Finisher', '+40% damage to robots under a third health', u => u.exec += .4], ['Last stand', '+35% damage while you are under 40 health', u => u.last += .35]];
const HINTS = { 1: 'Headshots, air shots and slides score more', 2: 'Rollers explode: shoot them before they reach you', 3: 'Bulwark: shoot the head or get behind it', 4: 'Lancer: when the red beam locks, dash', 6: 'Ogre: hit the head to break its aim' };
/* one bent rule per twist wave: id, name, what it does */
const TWISTS = [['lowg', 'Low gravity', 'Jump twice as high. Fall slowly'], ['glass', 'Glass cannon', 'You hit twice as hard. So do they'], ['heads', 'Heads only', 'Body shots barely scratch. Aim high'], ['swarm', 'Swarm', 'Twice the robots, half as tough'], ['charge', 'Overcharged', 'Hyper fills four times faster. Press V'], ['fuse', 'Short fuse', 'Every robot blows up when it falls']];
const Waves = { tw: null, bag: [], bonus: 0, twists: 0, goldT: 0,
  /** Draw from a shuffled bag, so every twist turns up before one repeats. */
  drawTwist() { if (!this.bag.length) this.bag = TWISTS.slice().sort(() => Math.random() - .5); return this.bag.pop(); },
  courier() { const [x, z] = Foes.place(200), e = Foes.add('runner', x, z); if (!e) return; Object.assign(e, { gold: true, life: 20, hp: 85 + this.n * 7, max: 85 + this.n * 7, col: [1.25, .82, .16], t: 0, gx: null }); UI.msg('Gold courier', 'Catch it for a free upgrade. 20 seconds', 'gold', 1.8); [660, 880, 1175, 1568].forEach((f, i) => Sound.tone(f, .16, 'triangle', .2, f, i * .09)); },
  caught(e, mine) { sparks(e.x, e.y + 8, e.z, 26, GOLD, 170); if (!mine || P.dead) return; const u = pick(UPS); u[2](P.up); P.meter = 1; P.nade = 1; P.hp = Math.min(P.max, P.hp + 40); Goals.hit('courier'); UI.msg(u[0], u[1] + '. Hyper is full', 'gold', 2); [784, 988, 1175, 1568].forEach((f, i) => Sound.tone(f, .3, 'triangle', .22, f, i * .08)); },
  escaped(e) { e.on = false; sparks(e.x, e.y + 8, e.z, 14, GOLD, 90); if (G.phase === 'play') UI.toast('The courier got away'); },
  n: 0, left: 0, queue: [], t: 0, rest: 0, bosses: 0,
  start() { this.tw = null; this.bag = []; this.bonus = this.twists = this.goldT = 0; this.second = false; this.n = 0; this.left = 0; this.bosses = 0; this.queue = []; this.rest = 1.2; this.state = 'rest'; },
  begin() {
    this.n++; this.state = 'fight'; this.t = .5; const n = this.n, q = this.queue = []; let money = 5 + n * 3.2 + n * n * .12; const shop = [['runner', 1, 1], ['shooter', 1.6, 1], ['drone', 1.7, 2], ['roller', 1.2, 2], ['shield', 3, 3], ['lancer', 2.6, 4], ['heavy', 6, 6]].filter(s => s[2] <= n), nu = shop[shop.length - 1];
    if (n % 5 === 0) { q.push(n % 10 ? 'boss' : 'forge'); money *= n % 10 ? .45 : .2; } if (nu[2] === n && n > 1) { q.push(nu[0]); money -= nu[1]; } while (money >= 1) { const s = pick(shop); if (s[1] <= money + .5) { q.push(s[0]); money -= s[1]; } } const T = n % 3 === 0 && n % 5 ? this.drawTwist() : null; this.tw = T && T[0]; if (this.tw === 'swarm') for (const k of [...q]) if (k !== 'heavy') q.push(k);
    this.goldT = n > 1 && n % 5 && (n % 4 === 0 || Math.random() < .3) ? 5 : 0; this.left = q.length; if (T) UI.msg(T[1], T[2], 'hot', 2.6); else if (n % 10) UI.msg('Wave ' + n, n % 5 === 0 ? 'The Warden is here. Hit the red core' : HINTS[n] || '', '', 1.8); Sound.tone(110, .5, 'sawtooth', .12, 220); Sound.tone(330, .3, 'triangle', .2, 660);
  },
  step(dt) {
    if (this.state === 'rest') { if ((this.rest -= dt) <= 0 && !Forge.go((this.n + 1) % 10 === 0)) this.begin(); return; } const cap = Math.min(12, 5 + this.n) + (this.tw === 'swarm' ? 2 : 0); if (this.goldT > 0 && (this.goldT -= dt) <= 0) this.courier();
    if (this.queue.length && (this.t -= dt) <= 0) { this.t = Math.max(0.35, 1.1 - this.n * 0.06); if (this.queue[0] === 'forge') { if (Forge.spawn()) this.queue.shift(); } else if (Foes.count() < cap) { const [x, z] = Foes.place(this.queue[0] === 'boss' ? 330 : 260); if (Foes.add(this.queue[0], x, z)) this.queue.shift(); } }
    if (!this.queue.length && Foes.count() === 0) { this.goldT = 0; if (this.tw) { this.bonus = 1; if (++this.twists >= 3) Goals.hit('twist'); } this.left = 0; this.state = 'rest'; this.rest = 1.6; if (this.n >= 5) Goals.hit('wave5'); if (this.n >= 10) Goals.hit('wave10'); Shots.clear(); if (!P.dead) P.hp = Math.min(P.max, P.hp + 40); G.later.push([0.7, () => UI.upgrade()]); }
  } };
const LADDER = [1, 5, 2, 4, 3, 0], STEP_KILLS = 2;
/** Arena and Gun game share the rivals, the scoreboard and the respawns. */
const DM = { goal: 20, me: 0, respawn: 0,
  gunFor: k => LADDER[Math.min(NG - 1, Math.floor(k / STEP_KILLS))],
  arm(e) { e.gun = G.mode === 'gun' ? this.gunFor(e.sc.kills) : pick([0, 1, 1, 2, 3, 4, 5]); },
  start() { this.goal = G.mode === 'gun' ? NG * STEP_KILLS : 20; this.me = 0; this.respawn = 0; this.waiting = []; BOTS.forEach((b, i) => { const [x, z] = Foes.place(200), e = Foes.add('bot', x, z); e.sc = { name: b[0], col: hex(b[1]), kills: 0, deaths: 0 }; e.name = b[0]; e.col = e.sc.col; this.arm(e); e.t = .1 * i; }); if (G.mode === 'gun') P.gun = this.gunFor(0); UI.msg('First to ' + this.goal, G.mode === 'gun' ? 'Two kills for each weapon' : '', '', 1.6); },
  scored(by) { if (by === P) { this.me++; if (G.mode === 'gun' && this.me < this.goal) { const g = this.gunFor(this.me); if (g !== P.gun) { giveGun(g); P.ammo[g] = magOf(g); UI.toast('Next weapon: ' + GUNS[g].name); } } } else { by.sc.kills++; if (G.mode === 'gun') by.gun = this.gunFor(by.sc.kills); } },
  died(e, by) { e.sc.deaths++; const ok = by === P || (by && by.sc && by !== e); if (ok) { this.scored(by); Hud.feed(by === P ? 'You' : by.name, e.name, by === P); } else Hud.feed('', e.name); if (by === P && Math.random() < .5) Packs.drop(e.x, e.y + 6, e.z); this.waiting.push([2, e.sc]); this.check(); },
  playerDied(by) { const ok = by && by.sc; if (ok) this.scored(by); Hud.feed(ok ? by.name : '', 'You', true); this.respawn = 2; UI.msg('You are down', ok ? by.name + ' got you with the ' + GUNS[by.gun].name : '', 'bad', 1.8); this.check(); },
  board() { return [{ name: 'You', kills: this.me, deaths: P.deaths, me: true }, ...Foes.list.filter(e => e.on && e.sc).map(e => e.sc), ...this.waiting.map(w => w[1])].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths); },
  check() { if (G.phase === 'play' && this.board()[0].kills >= this.goal) endGame(this.board()[0].me); },
  step(dt) { for (const w of [...this.waiting]) if ((w[0] -= dt) <= 0) { const [x, z] = Foes.place(180), e = Foes.add('bot', x, z); if (e) { e.sc = w[1]; e.name = e.sc.name; e.col = e.sc.col; this.arm(e); e.t = 0; this.waiting.splice(this.waiting.indexOf(w), 1); } } if (P.dead && (this.respawn -= dt) <= 0) { const [x, z] = Foes.place(200); spawnPlayer(x, z, Math.atan2(-z, -x)); P.safe = 1.5; } } };
/** Target run: five groups of targets, then the green finish. The clock starts on the first move or shot. */
const Run = { targets: [], flag: null, group: 0, time: 0, going: false, ghost: null, ghostOn: false, pose: { x: 0, y: 0, z: 0, yaw: 0 }, rec: [], recT: 0,
  clear() { this.targets = []; this.flag = null; this.ghostOn = false; this.going = false; },
  key: () => 'run.' + World.map.id,
  start() { this.group = 0; this.time = 0; this.going = false; this.rec = []; this.recT = 0; this.flag = null; const b = Store.get(this.key()); this.ghost = b && Number.isFinite(b.t) && Array.isArray(b.d) && b.d.length % 4 === 0 && b.d.every(Number.isFinite) ? b : null; this.show(); UI.msg('Shoot every target', 'The clock starts when you move', '', 2); },
  pos(t) { const x = (t[0] + 0.5) * CS - HALF, z = (t[1] + 0.5) * CS - HALF; return { x, z, y: Math.max(0, World.h[t[1] * GN + t[0]]) + t[2], on: true }; },
  show() { const M = World.map; if (this.group < M.targets.length) this.targets = M.targets[this.group].map(t => this.pos(t)); else { this.targets = []; this.flag = this.pos([...M.finish, 0]); UI.msg('Get to the flag', '', 'best', 1); } },
  begin() { if (G.mode === 'run' && !this.going && G.phase === 'play') this.going = true; },
  hit(q) { q.on = false; if (P.gun === 4) G.hits++; Hud.hit(false, true); breakUp(q.x, q.y, q.z, [.85, .25, .12], 5, 60); sparks(q.x, q.y, q.z, 10, YEL, 120); Sound.tone(900, 0.1, 'triangle', 0.25, 1400); if (!this.targets.some(t => t.on)) { this.group++; this.show(); } },
  medals() { if (this.par && this.parOf === World.map) return this.par; const M = World.map; let d = 0, n = 0, x = (M.start[0] + 0.5) * CS - HALF, z = (M.start[1] + 0.5) * CS - HALF; for (const g of M.targets) { let cx = 0, cz = 0; for (const t of g) { const p = this.pos(t); cx += p.x / g.length; cz += p.z / g.length; n++; } d += Math.hypot(cx - x, cz - z); x = cx; z = cz; } const f = this.pos([...M.finish, 0]); d += Math.hypot(f.x - x, f.z - z); this.parOf = M; const b = (d / 112 + n * 0.62) * (M.gold || 1); return this.par = [b * 1.7, b * 1.3, b].map(v => Math.round(v * 2) / 2); },
  medal(t) { const m = this.medals(); return t <= m[2] ? 2 : t <= m[1] ? 1 : t <= m[0] ? 0 : -1; },
  step(dt) {
    if (!this.going) { if (Math.hypot(P.vx, P.vz) > 8 || !P.on) this.going = true; else return; } this.time += dt; if ((this.recT -= dt) <= 0) { this.recT += 0.08; if (this.rec.length < 12000) this.rec.push(Math.round(P.x), Math.round(P.y), Math.round(P.z), Math.round(P.yaw * 50)); }
    const g = this.ghost; this.ghostOn = false; if (g) { const f = this.time / 0.08, i = Math.floor(f), n = g.d.length / 4; if (i < n - 1) { const a = i * 4, u = f - i, o = this.pose, d = g.d; o.x = lerp(d[a], d[a + 4], u); o.y = lerp(d[a + 1], d[a + 5], u); o.z = lerp(d[a + 2], d[a + 6], u); o.yaw = lerp(d[a + 3], d[a + 7], u) / 50; this.ghostOn = Math.hypot(o.x - P.x, o.z - P.z) > 14; } }
    const f = this.flag; if (f && Math.hypot(P.x - f.x, P.z - f.z) < 16 && Math.abs(P.y - f.y) < 24) { const old = this.ghost; this.was = old ? old.t : 0; if (!old || this.time < old.t) Store.set(this.key(), { t: +this.time.toFixed(3), d: this.rec }); if (this.medal(this.time) === 2) { Goals.hit('gold'); const g = new Set([].concat(Store.get('hs.golds') || [])); g.add(World.map.id); Store.set('hs.golds', [...g]); if (MAPS.every(m => g.has(m.id))) Goals.hit('golds'); } endGame(true); }
  } };
const clock = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(2); };
const RULES = { waves: Waves, dm: DM, gun: DM, run: Run, boss: Forge.run };
function startGame(mode) {
  if (typeof Site !== 'undefined') Site.recordPlay().catch(() => {});
  UI.picking = false;
  G.mode = mode; G.phase = 'play'; G.paused = false; G.later = []; G.shots = G.hits = 0; Forge.clear(); Forge.scene(mode === 'boss'); Foes.clear(); Shots.clear(); Packs.clear(); Run.clear(); Particles.clear(); Combo.reset(); Hud.reset(); for (const c of chunks) c.t = 0;
  P.up = newUps(); P.max = 100; P.kills = P.deaths = P.dealt = 0; P.meter = 0; P.gun = settings.gun; P.prev = settings.gun ? 0 : 1; const s = World.map.start; spawnPlayer((s[0] + .5) * CS - HALF, (s[1] + .5) * CS - HALF, s[2]); P.safe = 1; P.swap = .28; View.col.set(hex(SKINS[settings.skin][1])); View.show = true;
  $('msg').classList.remove('show'); $('game').hidden = false; document.body.dataset.mode = mode; UI.show(null); Input.lock(); RULES[mode].start(); Run.medals();
  if (!Store.get('hs.tip')) { UI.toast('Shift to dash. Jump off walls. G for a grenade'); Store.set('hs.tip', 1); }
}
/** A saved best, or null when it is missing or damaged. */
const best = (key, ...need) => { const b = Store.get(key); return b && typeof b === 'object' && need.every(k => Number.isFinite(b[k])) ? b : null; };
function saveWaves() { if (G.mode !== 'waves' || G.phase !== 'play' || !Combo.score) return; const k = bestKey('waves'), o = best(k, 's', 'w'); if (!o || Combo.score > o.s) { Store.set(k, { s: Combo.score, w: Waves.n }); keep(); } }
const bestKey = (mode, map = MAPS[settings.map].id) => `best.${mode}.${map}` + (mode === 'dm' || mode === 'gun' ? '.' + settings.diff : '');
const nth = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
function endGame(won) {
  if (G.phase !== 'play') return; G.phase = 'over'; G.slow = .9; P.hyp = 0; document.body.classList.remove('hyper'); const vs = duel(), key = bestKey(G.mode), old = best(key, ...(vs ? ['w', 'k'] : ['s', 'w'])); let title = '', info = '', rows = [], fresh = false; const acc = G.shots ? Math.round(100 * Math.min(1, G.hits / G.shots)) : 0;
  if (G.mode === 'waves') { const w = Waves.n, s = Combo.score; fresh = !old || s > old.s; if (fresh) { Store.set(key, { s, w }); keep(); } title = `Wave ${w}`; rows = [['Score', s.toLocaleString('en')], ['Robots beaten', P.kills], ['Headshots', Combo.heads], ['Best combo', 'x' + Combo.best], ['Accuracy', acc + '%']]; info = fresh ? 'New best score' : `Best: ${old.s.toLocaleString('en')} on wave ${old.w}`; }
  else if (vs) { const b = DM.board(), at = b.findIndex(q => q.me) + 1; if (won) { Goals.hit(G.mode); if (settings.diff === 2 && G.mode === 'dm') Goals.hit('dmhard'); } const o = old || { w: 0, k: 0 }; Store.set(key, { w: o.w + (won ? 1 : 0), k: Math.max(o.k, DM.me) }); title = won ? 'You win' : `You came ${nth(at)}`; rows = b.map(q => [q.name, `${q.kills} / ${q.deaths}`, q.me]); info = `Kills / deaths. Your accuracy: ${acc}%`; }
  else if (G.mode === 'boss') { const t = Forge.run.time, was = Forge.best(); fresh = won && Forge.keepBest(t); if (won && t <= 90) Goals.hit('forge2'); title = won ? clock(t) : 'The Smelter wins'; info = won ? fresh ? 'The Smelter is down. New best time' : `The Smelter is down. Best: ${clock(was)}` : `It had ${Math.max(1, Math.ceil(100 * Forge.run.left))}% of its armour left`; rows = [['Time', clock(t)], ['Damage done', Math.round(P.dealt).toLocaleString('en')], ['Best time', Forge.best() ? clock(Forge.best()) : '-'], ['Accuracy', acc + '%']]; }
  else { const t = Run.time, m = Run.medal(t), md = Run.medals(); fresh = !Run.was || t < Run.was; title = clock(t); info = (m >= 0 ? ['Bronze', 'Silver', 'Gold'][m] + ' medal. ' : '') + (fresh ? 'New best time' : `Best: ${clock(Run.was)}`); rows = [['Gold', clock(md[2])], ['Silver', clock(md[1])], ['Bronze', clock(md[0])], ['Accuracy', acc + '%']]; }
  if (G.mode !== 'waves' && won) { Sound.tone(440, .5, 'triangle', .25, 440); Sound.tone(660, .6, 'triangle', .25, 660, .14); Sound.tone(880, .8, 'triangle', .25, 880, .28); } G.later.push([won ? 1 : 1.5, () => { put($('resMode'), MODES[G.mode][0] + ' / ' + (G.mode === 'waves' ? MAPS[settings.map] : World.map).name); put($('resTitle'), title); put($('resInfo'), info); $('boards').innerHTML = rows.map(r => `<tr class="${r[2] ? 'me' : ''}"><td>${r[0]}</td><td>${r[1]}</td></tr>`).join(''); G.paused = true; Input.free(); $('game').hidden = true; UI.show('results'); }]);
}

/* ==========================================================================
   HUD, MENUS, INPUT
   ========================================================================== */
const Hud = { nums: [], ni: 0, dirs: [], di: 0, marks: [], hitT: 0, pain_: 0, feedT: [],
  init() { const mk = (p, n, c) => Array.from({ length: n }, () => { const d = document.createElement(c === 'dir' ? 'i' : 'div'); if (c !== 'dir') d.className = c; $(p).append(d); return { d, t: 0 }; }); this.nums = mk('nums', 14, 'dmg'); this.dirs = mk('dirs', 4, 'dir'); this.marks = mk('marks', 5, 'mark'); for (const m of this.marks) m.d.hidden = true; $('slots').innerHTML = GUNS.map((g, i) => `<i>${i + 1}</i>`).join(''); },
  reset() { for (const n of [...this.nums, ...this.dirs]) { n.t = 0; n.d.style.opacity = 0; } for (const m of this.marks) m.d.hidden = true; this.pain_ = this.hitT = 0; $('feed').textContent = ''; $('hurt').style.opacity = 0; $('hitm').style.opacity = 0; },
  number(e, v, head, block) { let n = this.nums.find(q => q.t > 0.45 && q.e === e.id && q.head === head && !block); if (n) n.v += v; else { n = this.nums[this.ni = (this.ni + 1) % this.nums.length]; n.v = v; n.ox = rand(-14, 14); } n.e = e.id; n.head = head; n.t = 0.75; n.x = e.x; n.y = e.y + e.T.tall + (e.T.fly ? 2 : 5); n.z = e.z; n.d.textContent = Math.max(1, Math.round(n.v)); n.d.className = 'dmg' + (head ? ' head' : block ? ' block' : ''); },
  hit(head, kill) { this.hitT = kill ? 0.3 : 0.16; $('hitm').className = kill ? 'kill' : head ? 'head' : ''; },
  pain(d, x, z) { this.pain_ = Math.min(1, this.pain_ + 0.2 + d / 60); const n = this.dirs[this.di = (this.di + 1) % 4]; n.t = 1; n.x = x; n.z = z; },
  /** One line of the kill list; built from text, so names are never read as HTML. */
  feed(a, b, me) { const d = document.createElement('div'); if (me) d.className = 'me'; for (const [t, s] of a ? [['b', a], ['i', ''], ['span', b]] : [['span', b], ['small', 'fell']]) { const q = document.createElement(t); q.textContent = s; d.append(q); } $('feed').append(d); while ($('feed').children.length > 5) $('feed').firstChild.remove(); this.feedT.push([4, d]); },
  project(x, y, z) { const v = R3.vp, w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [(v[0] * x + v[4] * y + v[8] * z + v[12]) / w, (v[1] * x + v[5] * y + v[9] * z + v[13]) / w, w]; },
  set(k, el, f) { if (this[k] !== f) { this[k] = f; el.style.transform = `scaleX(${f})`; } },
  update(dt) {
    const W = innerWidth, H = innerHeight, g = GUNS[P.gun], a = View.ads, scope = g.scope && a > 0.4;
    for (const n of this.nums) if (n.t > 0) { n.t -= dt; n.y += dt * 14; const p = this.project(n.x, n.y, n.z); n.d.style.opacity = p[2] > 0 ? clamp(n.t * 3, 0, 1) : 0; n.d.style.transform = `translate(${((p[0] + 1) / 2 * W + n.ox) | 0}px,${((1 - p[1]) / 2 * H) | 0}px) translate(-50%,-50%)`; }
    for (const n of this.dirs) if (n.t > 0) { n.t -= dt; n.d.style.opacity = clamp(n.t * 1.5, 0, 1); n.d.style.transform = `rotate(${wrapAngle(Math.atan2(n.z - P.z, n.x - P.x) - P.yaw)}rad)`; }
    for (let i = this.feedT.length - 1; i >= 0; i--) if ((this.feedT[i][0] -= dt) <= 0) { this.feedT[i][1].remove(); this.feedT.splice(i, 1); }
    if (this.hitT > 0) { this.hitT -= dt; $('hitm').style.opacity = this.hitT > 0 ? 1 : 0; } const low = P.hp / P.max < 0.35 ? 0.35 : 0; this.pain_ = Math.max(0, this.pain_ - dt * 1.6); const o = Math.max(low, this.pain_).toFixed(2); if (o !== this._o) $('hurt').style.opacity = this._o = o;
    const cr = $('cross'), gap = Math.round(5 + (g.spread * 260 + P.spread * 420 + (P.on ? 0 : 5)) * (1 - a * 0.6)); if (gap !== this._g) cr.style.setProperty('--g', (this._g = gap) + 'px'); cr.hidden = scope || P.dead; cr.classList.toggle('dot', a > .6 && P.gun !== 2); cr.classList.toggle('on', Aim.on); $('scope').hidden = !scope; View.show = !scope && !P.dead;
    put($('hp'), '' + Math.ceil(P.hp)); const hb = (P.hp / P.max).toFixed(3); if (hb !== this._h) { $('hpBar').style.transform = `scaleX(${this._h = hb})`; $('life').classList.toggle('low', hb < 0.35); }
    const u = P.rel > 0 ? 1 - P.rel / (g.reload * P.up.reload) : P.hyp > 0 ? 1 : P.ammo[P.gun] / magOf(P.gun); this.set('_a', $('ammoBar'), u.toFixed(3)); put($('ammo'), P.hyp > 0 ? '∞' : '' + P.ammo[P.gun]); put($('mag'), '/ ' + magOf(P.gun)); put($('gname'), P.rel > 0 ? 'Reloading' : g.name); if (this._s !== P.gun) { this._s = P.gun;[...$('slots').children].forEach((s, i) => s.classList.toggle('on', i === P.gun)); }
    const dn = P.dashN + (P.dashN < DASHES ? P.dashC / 2.4 : 0); this.set('_d0', $('dash0'), clamp(dn, 0, 1).toFixed(2)); this.set('_d1', $('dash1'), clamp(dn - 1, 0, 1).toFixed(2)); this.set('_n', $('nadeBar'), P.nade.toFixed(2)); this.set('_y', $('hyperBar'), (P.hyp > 0 ? P.hyp / 6 : P.meter).toFixed(3)); const rdy = P.meter >= 1; if (rdy !== this._r) $('hyperBox').classList.toggle('ready', this._r = rdy);
    if (G.mode === 'waves') { put($('iTop'), 'Wave ' + Math.max(1, Waves.n)); put($('iSub'), `${Combo.score.toLocaleString('en')} points\n${Waves.state === 'fight' ? Waves.left < 1 ? 'Catch the courier' : Waves.left + (Waves.left === 1 ? ' robot left' : ' robots left') : 'Get ready'}${Waves.tw ? '\n' + TWISTS.find(t => t[0] === Waves.tw)[1] : ''}`); } else if (duel()) { const b = DM.board(), f = b.find(q => !q.me); put($('iTop'), DM.me + ' / ' + DM.goal); put($('iSub'), `${f.name} has ${f.kills}` + (G.mode === 'gun' && DM.me < DM.goal - STEP_KILLS ? `\nNext: ${GUNS[DM.gunFor(DM.me + STEP_KILLS)].name}` : '')); } else if (G.mode === 'boss') { put($('iTop'), clock(Forge.run.time)); put($('iSub'), 'Boss fight\n' + (Forge.best() ? 'Best ' + clock(Forge.best()) : 'The Foundry')); } else { put($('iTop'), clock(Run.time)); put($('iSub'), `Group ${Math.min(5, Run.group + 1)} of 5\n${Run.ghost ? 'Best ' + clock(Run.ghost.t) : 'Gold ' + clock(Run.medals()[2])}`); }
    const boss = Foes.list.find(e => e.on && e.T.boss); $('bossbar').hidden = !boss; if (boss) { put($('bossName'), boss.T.name); put($('bossState'), boss.st === 'stun' ? 'Stunned' : ''); } if (boss) $('bossHp').style.transform = `scaleX(${clamp(boss.hp / boss.max, 0, 1).toFixed(3)})`;
    // arrows to the last robots, the targets or the finish
    let k = 0; const show = (x, y, z, goal) => { if (k >= 5) return; const m = this.marks[k++], p = this.project(x, y, z); let X = p[0], Y = p[1]; if (p[2] < 0) { X = -X; Y = -1; } const off = p[2] < 0 || Math.abs(X) > 0.94 || Math.abs(Y) > 0.9; if (p[2] < 0) { const l = Math.max(Math.abs(X), 0.2); X = X / l; } X = clamp(X, -0.94, 0.94); Y = clamp(Y, -0.8, 0.88); m.d.hidden = false; const c = goal ? 'mark goal' : 'mark'; if (m.c !== c) m.d.className = m.c = c; m.d.style.transform = `translate(${((X + 1) / 2 * W) | 0}px,${((1 - Y) / 2 * H) | 0}px) rotate(${off ? Math.atan2(-X, -Y * H / W) : 0}rad)`; };
    if (G.phase === 'play') { if (G.mode === 'waves') for (const e of Foes.list) if (e.on && e.gold) show(e.x, e.y + 24, e.z, true); if (G.mode === 'waves' && Waves.left <= 3 || G.mode === 'boss') for (const e of Foes.list) if (e.on && !e.gold) show(e.x, e.y + (e.T.fly ? 10 : e.T.tall + 9), e.z, false); if (G.mode === 'run') { for (const q of Run.targets) if (q.on) show(q.x, q.y + 11, q.z, true); if (Run.flag) show(Run.flag.x, Run.flag.y + 64, Run.flag.z, true); } } for (; k < 5; k++) this.marks[k].d.hidden = true;
  } };
const Input = { keys: new Set(), mouse: [false, false], clicked: false, toggle: false, locked: false, dx: 0, dy: 0,
  MAP: { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyC: 'crouch', ControlLeft: 'crouch', KeyF: 'fire' },
  is(a) { if (a === 'fire' && this.mouse[0]) return true; for (const k of this.keys) if (this.MAP[k] === a) return true; return false; },
  aim() { return this.toggle; }, aimT: 0, aimWas: false,
  /** The aim button. A quick tap keeps you scoped in until the next tap; holding it scopes in for as long as you hold. Trackpads send a two-finger tap as an instant press and release, so holding alone never worked there. */
  aimDown() { this.aimWas = this.toggle; this.aimT = performance.now(); this.toggle = settings.aimKey === 'hold' ? true : !this.aimWas; if (settings.aimKey === 'auto' && this.aimWas) this.aimT = 0; },
  aimUp() { if (settings.aimKey === 'hold') this.toggle = false; else if (settings.aimKey === 'auto' && this.aimT && performance.now() - this.aimT > 280) this.toggle = false; },
  ax() { return (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0); }, az() { return (this.is('up') ? 1 : 0) - (this.is('down') ? 1 : 0); },
  clear() { this.keys.clear(); this.mouse[0] = this.mouse[1] = this.clicked = this.toggle = false; this.dx = this.dy = 0; },
  lock() { try { const p = R3.cv.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { const q = R3.cv.requestPointerLock(); if (q && q.catch) q.catch(() => UI.toast('Drag to look, or use the arrow keys')); } catch (e) { /* arrow keys still work */ } }); } catch (e) { /* arrow keys still work */ } },
  free() { this.clear(); if (document.pointerLockElement) document.exitPointerLock(); },
  look(dt) { const zoomed = lerp(1, settings.scope, View.ads), k = 0.0021 * settings.sens * zoomed * Aim.slow() / (1 + View.ads * (GUNS[P.gun].zoom - 1)), q = this.keys, ax = (q.has('ArrowRight') ? 1 : 0) - (q.has('ArrowLeft') ? 1 : 0), ay = (q.has('ArrowUp') ? 1 : 0) - (q.has('ArrowDown') ? 1 : 0); this.hold_ = ax || ay ? Math.min(1, (this.hold_ || 0.25) + dt * 2.6) : 0; const r = 2.9 * settings.turn * zoomed * this.hold_ * dt * Aim.slow() / (1 + View.ads * (GUNS[P.gun].zoom - 1) * 0.8); if (!P.dead) { P.yaw = wrapAngle(P.yaw + this.dx * k + ax * r); P.pitch = clamp(P.pitch - this.dy * k + ay * r * 0.7, -1.5, 1.5); } View.sx += (clamp(-this.dx * 0.02, -0.5, 0.5) - View.sx) * Math.min(1, 10 * dt); View.sy += (clamp(this.dy * 0.02, -0.4, 0.4) - View.sy) * Math.min(1, 10 * dt); this.dx = this.dy = 0; } };
const UI = { open: 'menu', mode: 'waves', msgT: 0, toastT: 0, from: 'menu',
  show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; this.open = id; this.t0 = performance.now(); if (id) { Input.clear(); this.sync(); const f = $(id).querySelector('.btn.go, .m-tile') || $(id).querySelector('button'); if (f) f.focus({ preventScroll: true }); } else if (document.activeElement) document.activeElement.blur(); },
  msg(a, b, c, t) { put($('mBig'), a); put($('mSub'), b || ''); $('mSub').hidden = !b; $('msg').className = 'show pop ' + (c || ''); this.msgT = t; },
  toast(t) { $('toast').textContent = t; $('toast').hidden = false; this.toastT = 3.2; },
  upgrade() { if (G.phase !== 'play') return; this.picking = true; G.paused = true; Input.free(); const extra = Waves.bonus > 0 && Waves.tw; put($('upTitle'), `Wave ${Waves.n} cleared`); put($('upSub'), extra ? 'Twist beaten: pick two upgrades' : Waves.second ? 'Pick your second one' : 'Pick one upgrade'); const pool = UPS.slice().sort(() => Math.random() - .5).slice(0, 3), box = $('cards'); box.textContent = ''; pool.forEach((u, i) => { const b = document.createElement('button'); b.className = 'btn' + (i ? '' : ' go'); b.innerHTML = `<kbd>${i + 1}</kbd><strong>${u[0]}</strong><small>${u[1]}</small>`; b.onclick = () => { if (this.open !== 'upgrade') return; this.picking = false; u[2](P.up); if (P.hp > 0) P.hp = Math.min(P.max, P.hp + 30); for (let k = 0; k < NG; k++) P.ammo[k] = magOf(k); P.rel = 0; Sound.click(); if (Waves.bonus > 0) { Waves.bonus--; Waves.second = true; this.upgrade(); return; } Waves.second = false; Waves.tw = null; Waves.rest = 1.4; G.paused = false; this.show(null); Input.lock(); Sound.click(); }; box.append(b); }); this.show('upgrade'); },
  sync() {
    for (const b of document.querySelectorAll('[data-set]')) { const k = b.dataset.set; if (!b.children.length) for (const o of b.dataset.opts.split(',')) { const [v, t] = o.split(':'), q = document.createElement('button'); q.textContent = t; q.dataset.v = v; q.onclick = () => { settings[k] = v === 'true' ? true : v === 'false' ? false : /^\d$/.test(v) ? +v : v; saveSettings(); if (k === 'gfx') Gov.apply(); if (k === 'muted') { Sound.start(); Sound.volume(); } document.body.classList.toggle('calm', settings.reduced); this.sync(); Sound.click(); }; b.append(q); } for (const q of b.children) q.setAttribute('aria-pressed', String(settings[k]) === q.dataset.v); }
    for (const r of document.querySelectorAll('[data-range]')) { const k = r.dataset.range; r.value = settings[k]; r.oninput = () => { settings[k] = +r.value; Sound.volume(); saveSettings(); }; }
    View.col.set(hex(SKINS[settings.skin][1])); if (this.open === 'select') this.select(); if (this.open === 'pause') $('pauseInfo').innerHTML = `<span>${MODES[G.mode][0]}</span><span>${World.map.name}</span><span>${GUNS[P.gun].name}</span>`;
    if (this.open === 'menu') { const g = GUNS[settings.gun]; put($('mLoad'), g.name); put($('mKind'), g.kind); put($('mMap'), MAPS[settings.map].name); const n = Goals.done.length, N = GOALS.length; put($('gDone'), '' + n); put($('gText'), `Goals ${n} / ${N}`); $('gBar').style.setProperty('--p', n / N); $('mGoals').innerHTML = n < N ? '<h4><span>Next goals</span></h4>' + GOALS.filter(q => !Goals.done.includes(q[0])).slice(0, 3).map(q => `<div>${q[1]}</div>`).join('') : '<h4><span>Every goal is done</span></h4>'; }
  },
  select() {
    const mode = this.mode; put($('selTitle'), MODES[mode][0]); $('tracks').parentElement.hidden = mode === 'boss'; $('diffBox').hidden = mode !== 'dm' && mode !== 'gun'; $('gunBox').hidden = mode === 'gun';
    const box = $('tracks'); if (!box.children.length) MAPS.forEach((m, i) => { const b = document.createElement('button'); b.className = 'card'; b.style.setProperty('--i', i); b.innerHTML = `<img src="art-hs-${m.id}.jpg?v=20261226a" alt="" width="640" height="360"><div><b>${m.name}</b><span></span></div>`; b.onclick = () => { if (settings.map === i) return; settings.map = i; saveSettings(); World.load(i); this.sync(); Sound.click(); }; box.append(b); });
    const bestOf = m => { const vs = mode === 'dm' || mode === 'gun', b = mode === 'run' ? best('run.' + m.id, 't') : best(bestKey(mode, m.id), ...(vs ? ['w', 'k'] : ['s', 'w'])); return !b ? 'Not played yet' : mode === 'run' ? 'Best ' + clock(b.t) : vs ? `${b.w} ${b.w === 1 ? 'win' : 'wins'}` : `${(+b.s || 0).toLocaleString('en')}, wave ${b.w}`; };
    [...box.children].forEach((b, i) => { b.setAttribute('aria-pressed', i === settings.map); b.querySelector('span').textContent = bestOf(MAPS[i]); }); put($('trackinfo'), (mode === 'boss' ? Forge.map : MAPS[settings.map]).note);
    const g = $('startGun'); if (!g.children.length) GUNS.forEach((q, i) => { const b = document.createElement('button'); b.style.setProperty('--i', i); b.className = 'setup-ride'; b.innerHTML = `<i style="background-position:0 ${i * 20}%"></i><strong>${q.name}</strong>`; b.onclick = () => { settings.gun = i; saveSettings(); this.sync(); Sound.clack(); }; g.append(b); }); [...g.children].forEach((b, i) => b.setAttribute('aria-pressed', i === settings.gun));
    const q = GUNS[settings.gun], all = mode === 'gun'; put($('gunName'), all ? 'Every weapon' : q.name); put($('gunInfo'), all ? 'You start with the ' + GUNS[LADDER[0]].name + ' and work your way through.' : q.kind);
    $('gunSpecs').innerHTML = all ? '' : [['Damage', q.pellets ? `${q.pellets} x ${q.dmg}` : q.dmg], ['Rounds a minute', Math.round(60 / q.rof)], ['Magazine', q.mag]].map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('');
    const p = $('paints'), n = Goals.done.length; if (!p.children.length) SKINS.forEach((s, i) => { const b = document.createElement('button'); b.style.background = s[1]; b.onclick = () => { settings.skin = i; saveSettings(); this.sync(); }; b.setAttribute('aria-label', s[0]); p.append(b); }); [...p.children].forEach((b, i) => { b.setAttribute('aria-pressed', i === settings.skin); b.disabled = n < SKINS[i][2]; b.title = SKINS[i][0] + (b.disabled ? `: finish ${SKINS[i][2]} goals` : ''); });
    const nx = SKINS.find(s => s[2] > n); put($('goalTitle'), `Goals ${n} / ${GOALS.length}`); $('goals').innerHTML = (nx ? `<p>${nx[0]} unlocks at ${nx[2]} goals.</p>` : '') + GOALS.map(q => `<div class="${Goals.done.includes(q[0]) ? 'got' : ''}">${q[1]}</div>`).join('');
    $('medals').hidden = mode !== 'run' && mode !== 'boss'; if (mode === 'boss') { const t = Forge.best(); $('medals').innerHTML = `<span>${t ? 'Best ' + clock(t) : 'Not beaten yet'}</span>`; } if (mode === 'run') { const m = Run.medals(); $('medals').innerHTML = ['Gold', 'Silver', 'Bronze'].map((t, i) => `<span><i class="medal m${2 - i}"></i>${t} ${clock(m[2 - i])}</span>`).join(''); }
  },
  move(dx, dy) { const list = [...document.querySelectorAll(`#${this.open} button, #${this.open} input`)].filter(b => !b.disabled && b.offsetParent), a = document.activeElement; if (!list.includes(a)) { if (list[0]) list[0].focus(); return; } const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best = null, bd = 1e9; for (const b of list) { if (b === a) continue; const q = b.getBoundingClientRect(), u = q.left + q.width / 2 - x, v = q.top + q.height / 2 - y, along = u * dx + v * dy, side = Math.abs(u * dy) + Math.abs(v * dx); if (along < 4) continue; const d = along + side * 2.2; if (d < bd) { bd = d; best = b; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); } }
};
{ const tabs = [...document.querySelectorAll('.s-tab')], panes = document.querySelector('.s-body').children; tabs.forEach((b, i) => { b.onclick = () => tabs.forEach((x, k) => { x.setAttribute('aria-selected', String(k === i)); panes[k].hidden = k !== i; }); }); }
let eraseArm = 0;
function act(a) {
  Sound.start(); if (a !== 'resume') Sound.click();
  const leave = () => { Forge.clear(); G.phase = 'menu'; G.paused = true; P.hyp = 0; document.body.classList.remove('hyper'); Foes.clear(); Shots.clear(); Packs.clear(); Run.clear(); Particles.clear(); for (const c of chunks) c.t = 0; $('game').hidden = true; };
  switch (a) {
    case 'waves': case 'dm': case 'gun': case 'run': case 'boss': UI.mode = a; Forge.scene(a === 'boss'); UI.show('select'); break;
    case 'play': startGame(UI.mode); break;
    case 'settings': UI.from = UI.open; UI.show('settings'); break;
    case 'back': UI.show(UI.from); break;
    case 'menu': leave(); Forge.scene(false); UI.show('menu'); break;
    case 'quit': saveWaves(); UI.mode = G.mode; leave(); Forge.scene(G.mode === 'boss'); UI.show('select'); break;
    case 'pause': if (G.phase === 'play' && !UI.open) { G.paused = true; Input.free(); UI.show('pause'); } break;
    case 'resume': if (UI.picking) { UI.show('upgrade'); break; } G.paused = false; UI.show(null); Input.lock(); last = 0; break;
    case 'again': saveWaves(); startGame(G.mode); break;
    case 'all': saveWaves(); location.href = 'index.html?v=20261226a#play'; break;
    case 'erase': if (performance.now() - eraseArm > 4000) { eraseArm = performance.now(); UI.toast('Press again to erase scores, ghosts and goals'); break; } Store.clear(); if (typeof Site !== 'undefined' && Site.forget) Site.forget('h'); Goals.load(); settings = loadSettings(); UI.sync(); UI.toast('Hypershot data erased'); break;
  }
}
/* A key or click left over from the fight must not choose anything on a screen that just opened. */
for (const t of ['keydown', 'keyup', 'click']) addEventListener(t, e => { if ((UI.open === 'upgrade' || UI.open === 'results') && performance.now() - UI.t0 < 500 || (UI.open && e.repeat && (e.code === 'Space' || e.code === 'Enter'))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
document.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  const c = e.code; if (c === 'KeyM' && !e.repeat) { settings.muted = !settings.muted; saveSettings(); Sound.start(); Sound.volume(); UI.toast(settings.muted ? 'Sound muted' : 'Sound on'); if (UI.open) UI.sync(); return; }
  if (UI.open === 'pause' && c === 'Escape' && e.repeat) return; if (UI.open) { const range = e.target.type === 'range', d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[c]; if (d && !(range && d[0])) { e.preventDefault(); UI.move(...d); } else if (!e.repeat) { if (c === 'Escape') { const o = UI.open; if (o === 'pause') act('resume'); else if (o === 'settings') act('back'); else if (o === 'select') act('menu'); else if (o === 'results') act('quit'); else if (o === 'upgrade') UI.show('pause'); } else if (c === 'KeyP' && UI.open === 'pause') act('resume'); else if (UI.open === 'upgrade' && /^Digit[123]$/.test(c)) $('cards').children[+c[5] - 1].click(); } return; }
  if (!(e.ctrlKey && c !== 'ControlLeft') && !e.metaKey && !/^F\d/.test(c)) e.preventDefault(); if (e.repeat) return; Sound.start(); Input.keys.add(c); if (c === 'KeyF') Input.clicked = true; if (c === 'KeyE' || c === 'KeyZ') Input.aimDown();
  if (c === 'Space') P.jumpQ = .14; else if (c === 'ShiftLeft' || c === 'ShiftRight') dash(); else if (c === 'KeyG') grenade(); else if (c === 'KeyV' || c === 'KeyX') hyper(); else if (c === 'KeyR') { if (G.mode === 'run' && P.ammo[P.gun] >= magOf(P.gun)) startGame('run'); else reload(); } else if (/^Digit[1-6]$/.test(c)) swapTo(+c[5] - 1); else if (c === 'KeyQ') swapTo(P.prev || 0); else if (c === 'Escape' || c === 'KeyP') act('pause');
});
addEventListener('keyup', e => { Input.keys.delete(e.code); if (e.code === 'KeyE' || e.code === 'KeyZ') Input.aimUp(); });
addEventListener('mousedown', e => { if (UI.open || G.phase !== 'play') return; if (!document.pointerLockElement && e.button!==1) Input.lock(); if (e.button === 0) { Input.mouse[0] = Input.clicked = true; } else if (e.button === 2) { Input.mouse[1] = true; Input.aimDown(); } });
addEventListener('mouseup', e => { if (e.button === 0) Input.mouse[0] = false; else if (e.button === 2) { Input.mouse[1] = false; Input.aimUp(); } });
addEventListener('mousemove', e => { if ((document.pointerLockElement || (e.buttons && G.phase==='play')) && !UI.open && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) { Input.dx += e.movementX; Input.dy += e.movementY; } });
let wheelT = 0; addEventListener('wheel', e => { if (UI.open || !e.deltaY || performance.now() - wheelT < 160) return; wheelT = performance.now(); swapTo((P.gun + (e.deltaY > 0 ? 1 : NG - 1)) % NG); }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.phase === 'play' && !UI.open) act('pause'); });
addEventListener('blur', () => { Input.clear(); act('pause'); }); document.addEventListener('visibilitychange', () => { if (document.hidden) act('pause'); });
addEventListener('resize', () => R3.resize());

/* ---------- graphics level, shared with the race game ---------- */
/* Chromebooks and small laptops: stay on the light renderer (no HDR, bloom or world shadows) and start a step lower. */
const WEAK = (() => { const nv = navigator; return /CrOS|Android|Mobile/.test(nv.userAgent) || (nv.deviceMemory && nv.deviceMemory <= 4) || (nv.hardwareConcurrency && nv.hardwareConcurrency <= 4); })();
/* Frame governor: steps quality down when frames run late, and back up once there has been room for a while. */
const Gov = { sum: 0, n: 0, late: 0, good: 0, cap: 5, tried: 0, weak: null,
  gpu() { if (this.weak !== null) return this.weak; let w = WEAK ? 1 : 0; try { const gl = R3.gl, e = gl.getExtension('WEBGL_debug_renderer_info'), r = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; if (/SwiftShader|llvmpipe|Basic Render/i.test(r)) w = 2; else if (/Mali|PowerVR|Adreno|UHD|HD Graphics|Celeron|GMA/i.test(r)) w = Math.max(w, 1); } catch (e) { /* keep the guess */ } return this.weak = w; },
  start() { const w = this.gpu(), s = w === 2 ? 0 : w ? (navigator.deviceMemory && navigator.deviceMemory <= 4 ? 1 : 2) : 4; return Math.min(settings.level >= 0 ? settings.level : s, this.cap); },
  apply() { this.cap = { auto: this.gpu() ? 2 : 5, low: 1, med: 3, high: 5 }[settings.gfx]; this.late = this.good = this.n = this.sum = 0; R3.setLevel(settings.gfx === 'auto' ? this.start() : this.cap); },
  tick(real) { // judged over short windows, so one hitch changes nothing
    if (real > 1 || settings.gfx !== 'auto') return; const was = R3.level; this.judge(real); if (R3.level !== was) { settings.level = R3.level; saveSettings(); } },
  judge(real) { this.sum += real; if (++this.n < 40 && this.sum < 1.2) return; if (this.n < 12) { this.sum = this.n = 0; return; } const avg = this.sum / this.n; this.sum = this.n = 0; this.avg = avg;
    if (avg > 0.0205) { this.good = 0; if ((++this.late >= 2 || avg > 0.034) && R3.level > 0) { if (this.tried === R3.level) this.cap = Math.max(0, R3.level - 1); R3.setLevel(R3.level - (avg > 0.034 ? 2 : 1)); this.late = 0; } }
    else { this.late = 0; if (avg < 0.0178) this.good++; if (this.good > 14 && R3.level < this.cap) { this.good = 0; R3.setLevel(R3.level + 1); this.tried = R3.level; } }
  } };
/* ---------- the loop ---------- */
function simStep() {
  G.time += DT; for (let i = G.later.length - 1; i >= 0; i--) if ((G.later[i][0] -= DT) <= 0) { const f = G.later.splice(i, 1)[0][1]; f(); } if (G.paused) return; stepPlayer(DT); Shots.step(DT); Packs.step(DT); Combo.step(DT);
  if ((G.odd = !G.odd)) Foes.step(DT * 2 * slowmo()); for (const c of chunks) if (c.t > 0) { c.t -= DT; c.vy -= 260 * DT; c.x += c.vx * DT; c.y += c.vy * DT; c.z += c.vz * DT; c.a += c.w * DT; c.b += c.w * .7 * DT; if (c.vy < 0) { const g = World.ground(c.x, c.z, c.y, 0), r = c.k === 3 ? .4 : 1.2; if (c.y < g + r) { c.y = g + r; c.vy *= -.4; c.vx *= .6; c.vz *= .6; c.w *= .5; } } }
  if (G.phase === 'play') { RULES[G.mode].step(DT); Forge.step(DT); }
}
/** You, standing in the chosen arena with the chosen gun, behind the menus. */
const Hero = { show: true, on: true, on2: true, id: 1, type: 'bot', T: TYPES.bot, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vz: 0, yaw: 0, walk: 0, pace: 0, hurt: 0, born: 9, warn: false, col: [1, 1, 1], gun: 1,
  place() { const s = World.map.show; this.x = this.px = (s[0] + .5) * CS - HALF; this.z = this.pz = (s[1] + .5) * CS - HALF; this.y = this.py = Math.max(0, World.h[s[1] * GN + s[0]]) - .5; this.yaw = s[2]; this.gun = settings.gun; this.col = [...View.col]; } };
function camera(al, dt) {
  const C = R3.cam; if (G.phase === 'menu') { Hero.place(); const asp = innerWidth / innerHeight, wide = asp > 1.05, sway = settings.reduced ? 0 : Math.sin(G.time * .22) * .12, a = Hero.yaw + .42 + sway, r = wide ? 46 : 66, look = a + Math.PI - (wide ? Math.min(.36, asp * .19) : 0), dn = wide ? -.05 : .1; C.x = Hero.x + Math.cos(a) * r; C.z = Hero.z + Math.sin(a) * r; C.y = Hero.y + 14; C.tx = C.x + Math.cos(look); C.tz = C.z + Math.sin(look); C.ty = C.y + dn; C.fov = .7; Object.assign(focus, { rx: Hero.x, ry: Hero.z, rz: 0, ra: a + Math.PI }); View.show = false; return; }
  const calm = settings.reduced, s = calm ? 0 : C.shake * C.shake * .05 + C.shake * .006, t = G.time * 37, yaw = P.yaw + Math.sin(t) * s, pit = clamp(P.pitch + Math.cos(t * 1.3) * s, -1.52, 1.52), cp = Math.cos(pit); C.shake = Math.max(0, C.shake - dt * 2.4); C.dip = Math.max(0, (C.dip || 0) - dt * 5);
  C.x = lerp(P.px, P.x, al); C.y = lerp(P.py, P.y, al) + P.eye - (calm ? 0 : C.dip * 3) - (P.dead ? 11 : 0) + (P.on && P.slide <= 0 && !calm ? Math.abs(Math.sin(P.walk * .5)) * .35 * (1 - View.ads) : 0); C.z = lerp(P.pz, P.z, al); C.tx = C.x + Math.cos(yaw) * cp; C.ty = C.y + Math.sin(pit); C.tz = C.z + Math.sin(yaw) * cp;
  const g = GUNS[P.gun], asp = innerWidth / innerHeight, h = settings.fov * Math.PI / 180, base = 2 * Math.atan(Math.tan(h / 2) / Math.max(1, asp)), fast = calm ? 0 : clamp((Math.hypot(P.vx, P.vz) - 115) / 160, 0, 1) + (P.hyp > 0 ? .5 : 0); C.kf = lerp(C.kf || 0, fast, Math.min(1, dt * 8)); C.fov = 2 * Math.atan(Math.tan(base / 2) / lerp(1, g.zoom, View.ads) * (1 + C.kf * .13)); View.u = P.rel > 0 ? clamp(1 - P.rel / (g.reload * P.up.reload), .001, 1) : 0; const swap = clamp(P.swap / .28, 0, 1);
  View.dip = Math.max(swap * swap * (3 - 2 * swap), View.dip - dt * 4, View.u ? Math.sin(Math.PI * View.u) * .16 : 0) * (settings.reduced ? .5 : 1); View.lean += ((P.slide > 0 ? .5 : (Input.ax() * .06)) - View.lean) * Math.min(1, dt * 9);
  Object.assign(focus, { rx: C.x, ry: C.z, rz: P.y, ra: P.yaw });
}
let last = 0, dbg = null, dbT = 0, dbN = 0, dbW = 0;
function frame(now) {
  requestAnimationFrame(frame); const t0 = dbg ? performance.now() : 0, real = last ? (now - last) / 1000 : 0; let dt = clamp(real, 0, .1), ran = false; last = now; G.frame++; if (R3.drawn && UI.open && G.frame % 2) { UI.tick(dt); return; } // screens draw at half rate
  if (G.phase === 'menu') G.time += dt * 2;
  if (!G.paused) { if (G.phase === 'play') { Aim.find(); Input.look(dt); Aim.pull(dt); } const sd = G.slow > 0 ? (G.slow -= dt, dt * 0.35) : dt; G.acc += sd; while (G.acc >= DT) { simStep(); G.acc -= DT; ran = true; } dt = sd; if (ran) Input.clicked = Input.clicked && P.cool > 0 && P.cool < 0.12; }
  const al = G.acc / DT, live = G.paused ? 0 : dt; camera(al, live); Particles.update(live); R3.render(al, live); R3.drawn = true; if (!G.paused && !$('game').hidden) Hud.update(real > 0.1 ? 0.1 : real); UI.tick(real); if (!G.paused) Gov.tick(real);
  if (dbg) { dbT += real; dbN++; dbW = Math.max(dbW, real); if (dbN >= 30) { put(dbg, `${Math.round(dbN / dbT)} fps  worst ${(dbW * 1000).toFixed(1)} ms  js ${(performance.now() - t0).toFixed(2)} ms  level ${R3.level}  ${R3.W}x${R3.H}  ${R3.stat[0]} draws  ${(R3.stat[1] / 1000).toFixed(0)}k tris`); dbT = dbN = dbW = 0; } }
}
UI.tick = function (dt) { if (this.msgT > 0 && (this.msgT -= dt) <= 0) $('msg').classList.remove('show'); if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').hidden = true; };
if (R3.init($('view'))) { makeArt(); Goals.load(); if (SKINS[settings.skin][2] > Goals.done.length) settings.skin = 0; document.body.classList.toggle('calm', settings.reduced); Hud.init(); Gov.apply(); World.load(settings.map); if (/debug/.test(location.hash)) { dbg = $('debug'); dbg.hidden = false; } UI.show('menu'); if (location.hash === '#settings') act('settings'); requestAnimationFrame(frame); }
else { $('menu').innerHTML = '<div class="hs-nogl"><h2>Hypershot needs WebGL 2</h2><p class="lede">Turn on hardware acceleration in your browser settings, then reload.</p><button class="btn go" data-act="all">All games</button></div>'; }
