/* vx-race.js - what makes a race read well and end well:
   - Rewind: hold Q to wind a mistake back, three times a race.
   - Braking line: arrows on the road that show where you are too fast for the next bend.
   - Gaps to the rival ahead and behind, and a callout when you pass someone.
   - Photo finish: time slows when the flag is close and so is somebody else.
   - A camera sweep over the grid during the countdown.
   Everything here is for solo driving; a race with friends shares one clock, so time never bends there. */
(() => {
'use strict';
const $ = id => document.getElementById(id), HZ = CONFIG.sim.hz;
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const solo = () => G.mode === 'race' && !G.duel, racing = () => solo() && G.phase === 'run' && !G.player.finished;

/* ---------- time ---------- */
const clockwork = { ease: 1, photo: false };
/** How fast the world runs this frame. frame() multiplies its step by this. */
VX.pace = dt => {
  if (G.duel || G.phase !== 'run') { clockwork.ease = 1; return 1; }
  clockwork.ease = Math.min(1, clockwork.ease + dt / 0.8);
  if (RW.on) return 1;
  return (clockwork.photo && !G.player.finished ? 0.36 : 1) * (0.3 + 0.7 * clockwork.ease);
};

/* ---------- rewind ---------- */
const EVERY = Math.max(1, Math.round(HZ / 20)), RATE = HZ / EVERY, SECONDS = 7, MAX = Math.round(RATE * SECONDS), USES = 3;
const SMOOTH = new Set(['x', 'y', 'z', 'flip', 'whip', 'sus', 'steer', 'yaw', 'fwd', 'slip', 'charge', 'boost']);
const SKIP = new Set(['rx', 'ry', 'rz', 'ra', 'px', 'py', 'pz', 'pa', 'pitch', 'roll', 'spin', 'veh', 'color', 'skX', 'skY', 'skZ', 'skA', 'skOn', 'emit', 'flipShown', 'lastFwd', 'lonA', 'landT']);
const EXTRA = ['nm', 'bump', 'chTop', 'heldB', 'heldH', 'brakeWas', 'softT', 'landK'], BRAIN = ['off', 'offWant', 'stuck', 'rev', 'err', 'errIn', 'mul'], COMBO = ['n', 'pts', 't', 'best', 'flips'];
const RW = { on: false, held: false, left: USES, f: 0, from: 0, n: 0, head: 0, tick: 0, cars: 0, keys: [], ring: [], speed: 0 };
VX.Rewind = RW;
const at = k => RW.ring[(RW.head - RW.n + k + MAX * 2) % MAX];               // k = 0 is the oldest moment kept
function forget() { RW.n = RW.head = RW.tick = 0; RW.on = false; RW.cars = G.cars.length; document.body.classList.remove('rewinding'); }
/** The list of numbers that describe a car; read off a real one, so new physics fields are picked up by themselves. */
function learn() {
  const c = G.player; RW.keys = [...new Set([...Object.keys(c).filter(k => !SKIP.has(k) && (typeof c[k] === 'number' || typeof c[k] === 'boolean')), ...EXTRA])];
  const size = RW.cars * (RW.keys.length + 3 + BRAIN.length); if (!RW.ring.length || RW.ring[0].c.length !== size) RW.ring = Array.from({ length: MAX }, () => ({ c: new Float64Array(size), g: new Float64Array(14) }));
}
function keep() {
  const s = RW.ring[RW.head], b = s.c, K = RW.keys; RW.head = (RW.head + 1) % MAX; RW.n = Math.min(MAX, RW.n + 1); let o = 0;
  for (const c of G.cars) { for (let i = 0; i < K.length; i++) { const v = c[K[i]]; b[o++] = v === undefined ? NaN : +v; } for (let i = 0; i < 3; i++) b[o++] = c.sectorT[i]; for (const k of BRAIN) b[o++] = c.brain ? c.brain[k] : 0; }
  const g = s.g; g[0] = G.raceT; g[1] = G.lastTime == null ? NaN : G.lastTime; g[2] = G.sessionBest == null ? NaN : G.sessionBest; g[3] = G.laps.length; g[4] = G.place; for (let i = 0; i < COMBO.length; i++) g[5 + i] = Combo[COMBO[i]];
}
const TYPES = new Map(); // which fields are flags
function put1(c, k, v) { if (Number.isNaN(v)) return; if (!TYPES.has(k)) TYPES.set(k, typeof c[k] === 'boolean'); c[k] = TYPES.get(k) ? v > 0.5 : v; }
/** Put every car where it was at moment f (fractions blend two moments). */
function pose(f) {
  const i = Math.min(RW.n - 1, Math.floor(f)), A = at(i).c, B = at(Math.min(RW.n - 1, i + 1)).c, u = f - i, K = RW.keys; let o = 0;
  for (const c of G.cars) {
    c.px = c.x; c.py = c.y; c.pz = c.z; c.pa = c.a;
    for (let q = 0; q < K.length; q++, o++) { const k = K[q]; if (k === 'a') { c.a = A[o] + wrapAngle(B[o] - A[o]) * u; } else put1(c, k, SMOOTH.has(k) ? A[o] + (B[o] - A[o]) * u : A[o]); }
    for (let q = 0; q < 3; q++) c.sectorT[q] = A[o++]; for (const k of BRAIN) { if (c.brain) c.brain[k] = A[o]; o++; }
    if (Math.abs(c.a - c.pa) > Math.PI) c.pa = c.a; c.skOn = false; c.hit = 0; c.land = 0; c.event = 0;
  }
}
function start() {
  if (RW.on || !racing() || UI.open || G.paused || G.cars.length !== RW.cars) return;
  if (!RW.left) { UI.toast('No rewinds left in this race.'); return; } if (RW.n < RATE) { UI.toast('Nothing to rewind yet.'); return; }
  RW.on = true; RW.f = RW.from = RW.n - 1; RW.speed = 0.4; clockwork.photo = false; document.body.classList.add('rewinding'); chip(); $('msg').classList.remove('show');
  Sound.tone(900, 0, 0.5, 'sawtooth', 0.05, 160); Sound.tone(420, 0, 0.7, 'triangle', 0.14, 90); if (VX.rumble) VX.rumble(0, 0.5, 200);
}
function step() {
  RW.speed = Math.min(2.6, RW.speed + 5 / HZ); RW.f = Math.max(0, RW.f - RW.speed * RATE / HZ); pose(RW.f); if (RW.n - RW.f > 2 && (RW.tick++ % 24) === 0) Sound.tone(300 - (RW.tick % 96), 0, 0.09, 'triangle', 0.06, 190);
  const back = (RW.from - RW.f) / RATE; if (RW.f <= 0 || (!RW.held && back > 1.6)) finish();
}
function finish() {
  const k = Math.max(0, Math.min(RW.n - 1, Math.round(RW.f))), g = at(k).g; pose(k); for (const c of G.cars) { c.px = c.x; c.py = c.y; c.pz = c.z; c.pa = c.a; }
  G.raceT = g[0]; G.lastTime = Number.isNaN(g[1]) ? null : g[1]; G.sessionBest = Number.isNaN(g[2]) ? null : g[2]; G.laps.length = Math.min(G.laps.length, g[3]); G.place = g[4]; G.wrongT = 0;
  COMBO.forEach((q, i) => { Combo[q] = g[5 + i]; }); Combo.clean = false; $('combo').hidden = !Combo.n; if (Combo.n) { $('cMul').textContent = 'x' + Combo.n; $('cPts').textContent = Combo.pts * Combo.n; }
  RW.head = (RW.head - (RW.n - 1 - k) + MAX * 2) % MAX; RW.n = k + 1; RW.on = false; RW.left--; RW.tick = 0; clockwork.ease = 0; passed.clear(); hint = 0; R3.clearSkids(); document.body.classList.remove('rewinding'); chip();
  Sound.tone(160, 0, 0.25, 'triangle', 0.2, 520);
}

/* the counter beside the speedometer, and the tint while winding back */
const chipEl = el('div', 'rw-chip', '<kbd>Q</kbd><span>Rewind</span><i></i><i></i><i></i>'), veil = el('div', 'rw-veil', '<b>Rewind</b>'); chipEl.hidden = true; $('hud').append(chipEl); $('hud').after(veil);
const tbtn = el('button', 'small rw-touch', 'Rewind'); tbtn.type = 'button'; $('touch').append(tbtn);
let hint = 0;
function chip() { [...chipEl.querySelectorAll('i')].forEach((d, i) => { d.className = i < RW.left ? 'on' : ''; }); chipEl.classList.toggle('none', !RW.left); }
function crashed() { if (!RW.left || hint > 0 || RW.n < RATE) return; hint = 3; chipEl.classList.remove('call'); void chipEl.offsetWidth; chipEl.classList.add('call'); }
addEventListener('keydown', e => { if (e.code !== 'KeyQ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || UI.open || G.phase !== 'run') return; RW.held = true; start(); });
addEventListener('keyup', e => { if (e.code === 'KeyQ') RW.held = false; }); addEventListener('blur', () => { RW.held = false; });
tbtn.addEventListener('pointerdown', e => { e.preventDefault(); RW.held = true; start(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) tbtn.addEventListener(n, () => { RW.held = false; });
let padWas = false; const _pad = Input.pad; Input.pad = function () { _pad.apply(this, arguments); let on = false; try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected && p.buttons[2] && p.buttons[2].pressed) on = true; } catch (e) { /* no pad */ } if (on !== padWas) { padWas = RW.held = on; if (on && !UI.open) start(); } };

/* ---------- gaps and overtakes ---------- */
const gaps = el('div', 'gaps', '<div class="up"><i></i><span></span><b></b></div><div class="dn"><i></i><span></span><b></b></div>'); gaps.hidden = true; $('pos').append(gaps);
const passed = new Map(); let ahead = null, behind = null, gapT = 0;
function gapStep() {
  const p = G.player; ahead = behind = null;
  for (const c of G.cars) { if (c === p || c.finished) continue; const d = c.total - p.total; if (d > 0) { if (!ahead || d < ahead.total - p.total) ahead = c; } else if (!behind || d > behind.total - p.total) behind = c;
    let m = passed.get(c); if (!m) passed.set(c, m = { front: d > 0, t: 0 }); m.t -= 1 / HZ; if (m.front && d < -16) { m.front = false; if (G.raceT > 2 && m.t <= 0) { m.t = 6; Combo.add('Passed ' + c.name, 60); } } else if (!m.front && d > 16) { m.front = true; if (G.raceT > 2 && m.t <= 0) { m.t = 4; gaps.firstChild.classList.remove('lost'); void gaps.offsetWidth; gaps.firstChild.classList.add('lost'); } } }
}
function row(e, c, d, v) { e.style.visibility = c ? '' : 'hidden'; if (!c) return; const s = Math.abs(d) / Math.max(90, v), t = s > 9.9 ? '9.9+' : s.toFixed(1); const [i, n, b] = e.children; if (n.textContent !== c.name) { n.textContent = c.name; i.style.background = PAINTS[c.color] ? PAINTS[c.color].hex : '#fff'; } if (b.textContent !== t) b.textContent = t; e.classList.toggle('near', s < 0.6); }
function gapDraw() { const p = G.player; row(gaps.firstChild, ahead, ahead ? ahead.total - p.total : 0, p.fwd); row(gaps.lastChild, behind, behind ? behind.total - p.total : 0, behind ? behind.fwd : 1); }

/* ---------- photo finish ---------- */
function photo() {
  const p = G.player; if (clockwork.photo || p.laps !== CONFIG.race.laps - 1 || p.gate !== CHECKPOINTS || p.fwd < 200) return; const left = G.trk.L - p.s; if (left > 190 || left < 0) return;
  for (const c of G.cars) if (c !== p && !c.finished && Math.abs(c.total - p.total) < 60) { clockwork.photo = true; Sound.tone(220, 0, 0.9, 'sine', 0.22, 70); return; }
}
const _table = raceTable;
raceTable = function () { // eslint-disable-line no-global-assign
  const r = _table.apply(this, arguments), p = G.player; if (!solo() || !p.finished || p.out) return r;
  let near = null; for (const c of G.cars) if (c !== p && c.finished && (!near || Math.abs(c.finishT - p.finishT) < Math.abs(near.finishT - p.finishT))) near = c;
  if (near && Math.abs(near.finishT - p.finishT) < 0.35) $('rSub').textContent = `Photo finish: ${Math.abs(near.finishT - p.finishT).toFixed(3)} s ${near.finishT > p.finishT ? 'ahead of' : 'behind'} ${near.name}. Best lap ${fmt(G.sessionBest)}`;
  return r;
};

/* ---------- braking line ---------- */
const N_ARROW = 40, GAP = 30, line = { v: null, vao: null, buf: new Float32Array(N_ARROW * 12 * 7), prog: null };
function plan() { const p = G.player; line.v = null; if (!p || !G.trk || settings.line === 'off') return; const t = G.trk, v = line.v = makeBrain(t, { pace: 1 }, p.spec).v, N = t.N;
  for (let i = 2 * N - 1; i >= 0; i--) { const a = i % N, b = (i + 1) % N; v[a] = Math.min(v[a], Math.sqrt(v[b] * v[b] + 340 * t.ds)); } // the brakes bite late and hard; a person needs the warning about half a second sooner
}
VX.line = R => {
  const p = G.player, t = G.trk; if (!line.v || settings.line === 'off' || (G.phase !== 'run' && G.phase !== 'count') || p.finished || t !== R.trk || line.v.length !== t.N) return;
  const gl = R.gl; if (!line.prog) {
    line.prog = R.program(`#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; out vec4 c; void main(){ gl_Position=uVP*vec4(aP,1.); gl_Position.z-=.0005*gl_Position.w; c=aC; }`, `#version 300 es
precision mediump float; in vec4 c; out vec4 o; void main(){ o=vec4(c.rgb*c.a,c.a); }`);
    line.vao = gl.createVertexArray(); line.vb = gl.createBuffer(); gl.bindVertexArray(line.vao); gl.bindBuffer(gl.ARRAY_BUFFER, line.vb); gl.bufferData(gl.ARRAY_BUFFER, line.buf.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  }
  const v = Math.max(0, p.fwd), full = settings.line === 'full', B = line.buf, first = Math.ceil((p.s + 34) / GAP), reach = Math.min(N_ARROW, Math.ceil((210 + v * 0.95) / GAP)); let o = 0, n = 0;
  const spot = (s, side) => { const q = ((s % t.L) + t.L) % t.L / t.ds, i = Math.floor(q) % t.N, j = (i + 1) % t.N, u = q - Math.floor(q), off = lerp(t.lineOff[i], t.lineOff[j], u) + side, x = lerp(t.x[i], t.x[j], u) + t.nx[i] * off, y = lerp(t.y[i], t.y[j], u) + t.ny[i] * off; return [x, hillAt(t, x, y) + reliefAt(t, s, off) + 0.55, y]; };
  for (let k = 0; k < reach; k++) {
    const s = (first + k) * GAP, d = s - p.s, w = line.v[Math.floor(((s % t.L) + t.L) % t.L / t.ds) % t.N], over = v / Math.max(60, w) - 1, hot = smooth(0.07, 0.17, over), warm = smooth(0.005, 0.045, over); // how much too fast you are for that spot
    let a = full ? lerp(0.5, 0.9, warm) : warm * 0.9; a *= Math.min(1, (d - 30) / 40) * (1 - smooth(reach * GAP * 0.72, reach * GAP, d)); if (a < 0.02) continue;
    const r = lerp(lerp(0.2, 1, warm), 1, hot), g = lerp(lerp(0.58, 0.72, warm), 0.13, hot), b = lerp(lerp(1, 0.12, warm), 0.08, hot), tip = spot(s + 10, 0), mid = spot(s + 1, 0), L = spot(s - 3, -9), R1 = spot(s - 3, 9), L2 = spot(s - 12, -9), R2 = spot(s - 12, 9);
    for (const q of [tip, L, L2, tip, L2, mid, tip, R1, R2, tip, R2, mid]) { B[o++] = q[0]; B[o++] = q[1]; B[o++] = q[2]; B[o++] = r; B[o++] = g; B[o++] = b; B[o++] = a; } n++;
  }
  if (!n) return; gl.useProgram(line.prog.p); gl.uniformMatrix4fv(line.prog.u.uVP, false, R.vp); gl.bindVertexArray(line.vao); gl.bindBuffer(gl.ARRAY_BUFFER, line.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, B, 0, o); gl.drawArrays(gl.TRIANGLES, 0, n * 12);
};

/* ---------- the camera sweep over the grid ---------- */
const _cam = camera;
camera = function () { // eslint-disable-line no-global-assign
  const r = _cam.apply(this, arguments); if (G.phase !== 'count' || settings.reduced || settings.view === 2 || !clockwork.intro) return r;
  const k = 1 - clamp(G.countT / CONFIG.countdown.full, 0, 1), u = 1 - smooth(0, 0.8, k); if (u <= 0) return r;
  const C = R3.cam, p = G.player, n = G.cars.length, a = p.ra + u * 2.5, d = 62 + u * (n > 1 ? 74 : 26), cx = p.rx + Math.cos(p.ra) * u * (n > 1 ? 70 : 8), cz = p.ry + Math.sin(p.ra) * u * (n > 1 ? 70 : 8), e = smooth(0, 0.5, u);
  const x = cx - Math.cos(a) * d, z = cz - Math.sin(a) * d, y = Math.max(p.rz + 20 + u * 16, hillAt(G.trk, x, z) + 12); C.x = lerp(C.x, x, e); C.z = lerp(C.z, z, e); C.y = lerp(C.y, y, e); C.tx = lerp(C.tx, cx, e); C.tz = lerp(C.tz, cz, e); C.ty = lerp(C.ty, p.rz + 6, e); return r;
};

/* ---------- hooks ---------- */
const _restart = restart;
restart = function (quick = true) { // eslint-disable-line no-global-assign
  const r = _restart.apply(this, arguments); forget(); learn(); RW.left = USES; RW.held = false; hint = 0; passed.clear(); ahead = behind = null; clockwork.photo = false; clockwork.ease = 1; clockwork.intro = !quick; plan(); chip(); chipEl.hidden = !solo(); gaps.hidden = !solo(); tbtn.hidden = !solo(); gapDraw(); return r;
};
const _step = simStep;
simStep = function () { // eslint-disable-line no-global-assign
  if (RW.on) { if (racing()) return step(); RW.on = false; document.body.classList.remove('rewinding'); }
  const r = _step.apply(this, arguments); if (!racing()) return r;
  const p = G.player; if (G.cars.length !== RW.cars) { forget(); learn(); passed.clear(); }
  if (RW.tick++ % EVERY === 0) keep(); if (hint > 0) hint -= 1 / HZ;
  if ((p.onWall && p.hit > 190) || p.wob >= 0.99) crashed();
  gapStep(); photo(); return r;
};
const _hud = UI.hud; UI.hud = function (dt) { const r = _hud.apply(this, arguments); if (solo() && (gapT -= dt) <= 0) { gapT = 0.2; gapDraw(); } return r; };
const _sync = UI.sync; UI.sync = function () { const r = _sync.apply(this, arguments); if (G.player && G.phase === 'run' && !!line.v !== (settings.line !== 'off')) plan(); return r; };
const _put = respawnCar; respawnCar = function (c) { const r = _put.apply(this, arguments); if (c === G.player && racing()) crashed(); return r; }; // eslint-disable-line no-global-assign
let told = false; const _start = startSession;
startSession = function () { // eslint-disable-line no-global-assign
  const r = _start.apply(this, arguments); if (!told && settings.muted) { told = true; setTimeout(() => { if (settings.muted && !UI.open) UI.toast('Sound is off. Press M to hear the engines.'); }, 6500); } return r;
};
})();
