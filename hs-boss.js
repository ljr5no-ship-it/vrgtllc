'use strict';
/* hs-boss.js - Hypershot: the Smelter, a two-legged furnace, and the Foundry it lives in.
   It comes every tenth wave of Survival and has its own place in the menu. Loaded before hs-game.js.
   Four moves, each with a way out: it charges (stand in front of a column and dodge: the crash stuns it), sweeps a
   low beam (jump, or hide behind something), throws slag (leave the circles) and slams the floor (jump). */
THEMES.forge = { sky: '#5d6773', hor: '#cfa680', sun: [0.46, 0.7, 0.36], sunC: [1.26, 1.02, 0.78], amb: [0.47, 0.47, 0.53], fog: 0.00034, ground: '#4c4742', dust: '#8d8278', smoke: '#b9aea4', head: 0 };

BODY.forge = b => {
  const HOT = [1, .4, .09], RIM = [.2, .2, .22];
  b.box(0, 30, 0, 7, 4, 8, DK); for (const s of [-1, 1]) b.cyl([0, 30, s * 7], [0, 30, s * 14], 4, GR, M_METAL, 3.6, 12); b.cyl([0, 33, 0], [0, 38, 0], 8.4, GR, M_METAL, 9.4, 16);
  b.beam([0, 37, 0], [0, 64, 0], 12.5, 15, P1, M_PAINT, 1.12); b.box(0, 65.4, 0, 12, 1.6, 14.5, DK); for (const s of [-1, 1]) { b.box(12.4, 59, s * 9, 2, 4.2, 5, P1, M_PAINT); b.box(14.5, 59, s * 9, .3, .8, 3.6, DK); b.box(0, 50, s * 16, 7, 8.4, .8, GR); for (let i = 0; i < 4; i++) b.box(0, 45 + i * 3.2, s * 16.9, 5.6, .7, .4, DK); }
  // the furnace: a thick collar, the fire behind it and four bars
  b.cyl([11, 45, 0], [18, 45, 0], 10.6, RIM, M_METAL, 9.6, 20); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.ball([17.6, 45 + Math.cos(a) * 8.8, Math.sin(a) * 8.8], .75, MT, M_METAL, .75, .75, 6); } b.cyl([18, 45, 0], [18.2, 45, 0], 7.6, HOT, M_GLOW, 7.6, 18); b.cyl([18.2, 45, 0], [18.3, 45, 0], 4, [1, .68, .3], M_GLOW, 4, 14); for (const z of [-4.8, -1.6, 1.6, 4.8]) b.beam([19, 45 - Math.sqrt(66 - z * z), z], [19, 45 + Math.sqrt(66 - z * z), z], .5, .5, DK, M_METAL);
  b.beam([7, 66, 0], [5, 74, 0], 5, 5, P1, M_PAINT, .82); b.box(9.4, 70.6, 0, 1.6, 1.5, 4, RB); b.box(11, 70.8, 0, .2, .5, 3.2, EYE, M_GLOW); b.box(9, 67.2, 0, 2.4, 1.3, 3.6, GR);
  for (const s of [-1, 1]) { b.cyl([-11, 58, s * 7.5], [-14, 86, s * 8.5], 3.4, GR, M_METAL, 3, 14); for (const y of [70, 80]) b.cyl([-12.9 - (y - 70) * .1, y, s * 8], [-13.1 - (y - 70) * .1, y + 1.4, s * 8.1], 3.8, DK, M_METAL, 3.8, 14); b.cyl([-14, 86, s * 8.5], [-14.1, 87.4, s * 8.55], 3.9, DK, M_METAL, 3.9, 14); b.cyl([-14.1, 87.4, s * 8.55], [-14.1, 87.5, s * 8.55], 2.6, RB, M_FLAT, 2.6, 12);
    b.ball([0, 61, s * 21], 8.6, P1, M_PAINT, 8, 7.2, 16); b.box(0, 68, s * 21, 5.6, .9, 4.4, DK); b.cyl([0, 58, s * 23], [2, 44, s * 26], 4, GR, M_METAL, 3.6, 14); b.ball([2, 44, s * 26], 4.6, DK, M_METAL, 4.6, 4.4, 14); b.cyl([2, 44, s * 26], [9, 30, s * 25.5], 4.2, GR, M_METAL, 4.8, 14); b.beam([3.6, 44, s * 28.6], [9.6, 31, s * 28.4], 4.2, 1.6, P1, M_PAINT, 1.1); b.beam([-1.4, 40, s * 23], [4.6, 29, s * 22.6], .9, .9, LT, M_METAL, 1);
    b.box(11, 22.5, s * 25.4, 7.4, 7, 6.4, P1, M_PAINT); b.box(11, 15, s * 25.4, 6.8, 1.2, 5.8, DK); b.box(18.6, 22.5, s * 25.4, .8, 6, 5.4, MT, M_METAL); for (const y of [19.5, 25.5]) b.box(11, y, s * 31.9, 6, .7, .3, DK); }
  b.box(-13, 50, 0, 3.4, 9, 9, GR); for (let i = 0; i < 5; i++) b.box(-16.6, 43 + i * 3.4, 0, .4, .9, 7.4, DK); for (const s of [-1, 1]) b.cyl([-13, 41, s * 5], [-6, 34, s * 7], 1.3, MT, M_METAL, 1.3, 8);
};
LEGS.titan = L => [b => { b.ball([0, 0, 0], 5, DK, M_METAL, 5, 4.4, 14); b.beam([0, 1, 0], [0, -L, 0], 4.6, 4.6, P1, M_PAINT, .82); b.cyl([-4.6, -2, 0], [-3, -L + 2, 0], 1, LT, M_METAL, 1, 8); b.cyl([0, -L, -4.4], [0, -L, 4.4], 3.6, DK, M_METAL, 3.6, 14); },
  b => { b.cyl([0, 0, 0], [0, -L + 2, 0], 3, GR, M_METAL, 2.7, 12); b.beam([1.8, -.6, 0], [1.4, -L + 4.6, 0], 3.9, 3.7, P1, M_PAINT, .84); b.box(1.6, -L + 1.9, 0, 7.4, 1.9, 5, DK); b.box(-1, -L + 4.2, 0, 3.4, 1.2, 3.8, GR); b.cyl([4.6, -L + 8.4, 0], [6.6, -L + 8.4, 0], 2.1, DK, M_METAL, 1.9, 12); b.cyl([6.6, -L + 8.4, 0], [6.8, -L + 8.4, 0], 1.35, [1, .16, .1], M_GLOW, 1.35, 10); /* where the beam comes from */ for (const z of [-3, 0, 3]) b.box(9.4, -L + 1.5, z, 1.6, 1.4, 1.1, GR); }];
TYPES.forge = { name: 'The Smelter', boss: true, hp: 2500, speed: 48, r: 19, tall: 76, top: 72, hr: 9, hy: 45, hx: 15, ly: 10, leg: 'titan', legs: [[0, 30, 11.5, 15.4, 0, -1], [0, 30, -11.5, 15.4, Math.PI, -1]], col: '#3f464c', pts: 5000, range: 900 };
TYPES.forge.legs0 = 15.4 * 1.64;

const Forge = {
  /** The Foundry: a walled hall with six things to crash into and three pools of melt. */
  map: { id: 'forge', name: 'The Foundry', theme: 'forge', note: 'The Smelter shrugs off body shots. Bait its charge into a column, then hit the furnace while it is stunned.', floor: M_CONC, fc: '#77716a', edge: 'mill',
    mats: { wall: ['#6d6861', M_CONC, null], steel: ['#6f757b', M_CORR, '#c7912e'], col: ['#8a847b', M_CONC, null], ingot: ['#8d9297', M_FLAT, null], ramp: ['#74777a', M_CONC, null] },
    start: [30, 44, -1.57], show: [27, 40, 5.4], lava: [[28, 28, 4, 4], [12, 26, 4, 8], [44, 26, 4, 8]],
    make(m) {
      m.box(10, 10, 40, 2, 120, 'wall'); m.box(10, 48, 40, 2, 120, 'wall'); m.box(10, 12, 2, 36, 120, 'wall'); m.box(48, 12, 2, 36, 120, 'wall');
      for (const x of [20, 38]) for (const z of [20, 38]) m.box(x, z, 2, 2, 120, 'col'); m.box(28, 21, 4, 2, 22, 'ingot'); m.box(28, 37, 4, 2, 22, 'ingot');
      m.box(12, 12, 5, 5, 34, 'steel'); m.ramp(17, 13, 4, 3, 0, 34, 'X'); m.box(43, 43, 5, 5, 34, 'steel'); m.ramp(39, 44, 4, 3, 0, 34, 'x'); m.crate(45, 13); m.crate(43, 13); m.crate(45, 15); m.barrels(42, 16); m.crate(13, 45); m.crate(15, 45); m.crate(13, 43); m.barrels(17, 43);
      m.pad(24, 15, 205); m.pad(35, 15, 205); m.pad(24, 44, 205); m.pad(35, 44, 205);
      m.deco((b, W) => {
        const raw = Mesher.prototype.box, hz = hex('#d2a02c'), dk = hex('#3b3d40'), st = hex('#7f858a'), hot = [.98, .36, .06], mid = [.84, .24, .04], crust = [.17, .1, .075];
        for (const [x, z, w, d] of Forge.map.lava) { for (let i = 0; i < w * 4; i++) for (let j = 0; j < d * 4; j++) { const X = W(x) + i * 5, Z = W(z) + j * 5, k = Math.sin(X * .11 + Math.sin(Z * .083) * 2.1) + Math.sin(Z * .127 - X * .052 + Math.sin(X * .19) * .9) + Math.sin(X * .41 + Z * .37) * .35, u = clamp((k + .75) / 2, 0, 1), c = k < -.95 ? crust : mid.map((v, q) => lerp(v, hot[q], u)); b.quad([X, .5, Z], [X + 5, .5, Z], [X + 5, .5, Z + 5], [X, .5, Z + 5], c, k < -.95 ? M_PLAIN : M_GLOW); }
          const cx = W(x + w / 2), cz = W(z + d / 2); for (const s of [-1, 1]) { raw.call(b, cx, 1.2, cz + s * (d * 10 + 1.5), w * 10 + 3, 1.2, 1.8, dk, M_PLAIN); raw.call(b, cx + s * (w * 10 + 1.5), 1.2, cz, 1.8, 1.2, d * 10 + 3, dk, M_PLAIN); raw.call(b, cx, .3, cz + s * (d * 10 + 8), w * 10 + 13, .3, 4, hz, M_HAZ); raw.call(b, cx + s * (w * 10 + 8), .3, cz, 4, .3, d * 10 + 4, hz, M_HAZ); } }
        for (const x of [21, 39]) for (const z of [21, 39]) { raw.call(b, W(x), 11, W(z), 20.5, 6, 20.5, hz, M_HAZ); raw.call(b, W(x), 2, W(z), 22.5, 2, 22.5, dk, M_PLAIN); raw.call(b, W(x), 116, W(z), 23, 5, 23, dk, M_PLAIN); }
        for (const z of [22, 38]) for (let i = 0; i < 4; i++) for (const y of [7.6, 15]) raw.call(b, W(28.5 + i), y, W(z), .7, .5, 20.6, dk, M_PLAIN);
        // roof trusses, the crane and the ladle over the middle
        for (const z of [15, 25, 35, 45]) { b.beam([W(11), 124, W(z)], [W(49), 124, W(z)], 3, 3, st, M_PLAIN); b.beam([W(11), 150, W(z)], [W(49), 150, W(z)], 2.2, 2.2, st, M_PLAIN); for (let k = 0; k < 19; k++) b.beam([W(11 + k * 2), k & 1 ? 150 : 124, W(z)], [W(13 + k * 2), k & 1 ? 124 : 150, W(z)], 1, 1, st, M_PLAIN); }
        for (const x of [27, 33]) b.beam([W(x), 118, W(12)], [W(x), 118, W(48)], 2.4, 3, hz, M_PLAIN); raw.call(b, W(30), 122, W(30), 74, 5, 22, dk, M_PLAIN); for (const s of [-1, 1]) b.beam([W(30) + s * 22, 118, W(30)], [W(30) + s * 26, 92, W(30)], .7, .7, dk, M_PLAIN); b.cyl([W(30), 62, W(30)], [W(30), 94, W(30)], 18, hex('#57534f'), M_METAL, 25, 20); b.cyl([W(30), 93, W(30)], [W(30), 96, W(30)], 27, dk, M_METAL, 27, 20); b.cyl([W(30), 66, W(30)], [W(30), 69, W(30)], 20.4, hz, M_HAZ, 20.9, 20);
        // the walls: ribs, a pipe run and warm windows high up
        for (let k = 0; k < 9; k++) { const u = W(14 + k * 4); for (const s of [-1, 1]) { raw.call(b, u, 60, s * 361 , 3.4, 60, 3, st, M_PLAIN); raw.call(b, s * 361, 60, u, 3, 60, 3.4, st, M_PLAIN); if (k < 8) { raw.call(b, u + 40, 94, s * 361, 24, 9, .8, [.93, .74, .5], M_GLOW); raw.call(b, u + 40, 94, s * 360, .8, 9, .8, dk, M_PLAIN); raw.call(b, s * 361, 94, u + 40, .8, 9, 24, [.93, .74, .5], M_GLOW); raw.call(b, s * 360, 94, u + 40, .8, 9, .8, dk, M_PLAIN); } } }
        for (const s of [-1, 1]) for (const [y, r, c] of [[52, 4, '#8a5a3c'], [62, 2.6, '#6f757b']]) { b.cyl([-356, y, s * 352], [356, y, s * 352], r, hex(c), M_METAL, r, 10); b.cyl([s * 352, y, -356], [s * 352, y, 356], r, hex(c), M_METAL, r, 10); }
        World.word(b, 'CASTING 4', W(30), 76, W(12) + 5, 0, 3.4, hex('#e6ddcf'));
      });
      for (const [x, z] of [[24, 24], [36, 24], [24, 36], [36, 36]]) m.lamp(x, z, 66);
    },
    spawns: [[14, 21], [45, 21], [14, 38], [45, 38], [25, 13], [34, 13], [25, 46], [34, 46]], targets: [], finish: [30, 30] },

  marks: [], lobs: [], fires: [], burnT: 0, moving: false,
  clear() { this.marks = []; this.lobs = []; this.fires = []; this.burnT = 0; this.moving = false; const f = document.getElementById('fade'); if (f) f.classList.remove('on'); },
  get here() { return World.map === this.map; },
  /** Put the player at the arena's start with the health they had. */
  enter() { const s = World.map.start, hp = P.hp; Foes.clear(); Shots.clear(); Packs.clear(); this.clear(); spawnPlayer((s[0] + .5) * CS - HALF, (s[1] + .5) * CS - HALF, s[2]); P.hp = hp; P.safe = 1.4; },
  /** Survival: go to the Foundry, or back. True while on the way. */
  go(want) {
    const to = want ? this.map : MAPS[settings.map]; if (World.map === to) return false; if (this.moving) return true;
    this.moving = true; P.safe = 3; UI.msg(to.name, want ? 'Something is waiting there' : 'Back to work', '', 1.7); Sound.boom(300, .8, .5); document.getElementById('fade').classList.add('on');
    G.later.push([.4, () => { World.load(want ? this.map : settings.map); this.enter(); Waves.rest = .7; }]); return true;
  },
  /** The scene behind the menus. */
  scene(boss) { const to = boss ? this.map : MAPS[settings.map]; if (World.map !== to) World.load(boss ? this.map : settings.map); },
  spawn() { const e = Foes.add('forge', 0, -280); if (e) { e.cool = 1.6; e.next = 1; UI.msg('The Smelter', 'Bait its charge into a column', 'bad', 2.4); Sound.boom(240, 1, .8); } return e; },

  /** Pools, burning patches and slag in the air. */
  step(dt) {
    if (!this.here) return; let burn = false;
    if (!P.dead && P.on && P.y < 4) for (const [x, z, w, d] of this.map.lava) if (P.x > x * CS - HALF && P.x < (x + w) * CS - HALF && P.z > z * CS - HALF && P.z < (z + d) * CS - HALF) burn = true;
    for (let i = this.lobs.length - 1; i >= 0; i--) { const q = this.lobs[i]; q.t += dt; if (Math.random() < dt * 24) Particles.spawn(...this.at(q), rand(-6, 6), rand(0, 12), rand(-6, 6), .6, 5, 11, SMK, .5, 0, 0); if (q.t < q.T) continue; this.lobs.splice(i, 1); const g = World.ground(q.x, q.z, 60, 1); explode(q.x, g + 2, q.z, 40, 20, q.e); this.fires.push({ x: q.x, y: g, z: q.z, r: 26, t: q.mad ? 6 : 4.5 }); if (this.fires.length > 12) this.fires.shift(); }
    for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i]; if ((f.t -= dt) <= 0) { this.fires.splice(i, 1); continue; } if (Math.random() < dt * (R3.tier ? 9 : 4)) Particles.spawn(f.x + rand(-16, 16), f.y + 2, f.z + rand(-16, 16), rand(-3, 3), rand(18, 34), rand(-3, 3), rand(.4, .8), 5, 1, [1, .5, .16], .6, 1, 0); if (!P.dead && P.on && Math.abs(P.y - f.y) < 5 && Math.hypot(P.x - f.x, P.z - f.z) < f.r) burn = true; }
    this.burnT = Math.max(0, this.burnT - dt); if (burn && this.burnT <= 0) { this.burnT = .4; hurtPlayer(8, P.x + rand(-9, 9), P.z + rand(-9, 9), null); Sound.hiss(1500, 7000, .22, .22, .3); sparks(P.x, P.y + 2, P.z, 5, RED, 50); }
  },
  at(q) { const u = q.t / q.T; return [lerp(q.x0, q.x, u), lerp(q.y0, 2, u) + Math.sin(u * Math.PI) * 120, lerp(q.z0, q.z, u)]; },
  draw(R, U, m) {
    if (!this.here) return; const put3 = (mesh, x, y, z, k, a = 0) => { pose(m, x, y, z, a, 0, 0); for (let i = 0; i < 12; i++) m[i] *= k; R.one(U, mesh, m); };
    for (const q of this.lobs) { put3(Art.mark, q.x, World.ground(q.x, q.z, 60, 1) + .5, q.z, 26 * (.55 + .45 * q.t / q.T), G.time); const p = this.at(q); put3(Art.slag, p[0], p[1], p[2], 5, G.time * 5); }
    for (const f of this.fires) put3(Art.melt, f.x, f.y + .45, f.z, f.r * Math.min(1, f.t / .8), f.x);
  },
  art() {
    Art.mark = mkMesh(b => { for (let i = 0; i < 28; i++) { if (i % 7 === 6) continue; const a = i / 28 * TAU, e = (i + 1) / 28 * TAU, p = (t, r) => [Math.cos(t) * r, 0, Math.sin(t) * r]; b.quad(p(a, 1), p(e, 1), p(e, .84), p(a, .84), [1, .55, .12], M_GLOW); } });
    Art.slag = mkMesh(b => { b.ball([0, 0, 0], 1, [.96, .38, .08], M_GLOW, .9, 1, 10); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box(Math.cos(a) * .75, i & 1 ? .4 : -.3, Math.sin(a) * .75, .32, .26, .32, [.2, .12, .09], M_PLAIN); } });
    Art.melt = mkMesh(b => { const r = i => 1 - .16 * ((i * 5) % 4) / 3, p = (i, k, y) => { const a = i / 18 * TAU; return [Math.cos(a) * r(i % 18) * k, y, Math.sin(a) * r(i % 18) * k]; }; for (let i = 0; i < 18; i++) { b.quad(p(i, 1, 0), p(i + 1, 1, 0), p(i + 1, .8, .004), p(i, .8, .004), [.2, .11, .08], M_PLAIN); b.quad(p(i, .8, .004), p(i + 1, .8, .004), p(i + 1, 0, .004), p(i, 0, .004), i % 3 ? [.93, .33, .06] : [.8, .23, .04], M_GLOW); } });
  },

  /* ---------- how it fights ---------- */
  brain(e, dt) {
    const t = e.target, T = e.T, dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz) || 1, mad = e.hp < e.max * .5, set = (st, time) => { e.st = st; e.t = time; };
    e.cool -= dt * (mad ? 1.35 : 1); e.lean = lerp(e.lean || 0, e.st === 'charge' ? .3 : e.st === 'aim' ? -.12 : e.st === 'stun' ? .34 : 0, Math.min(1, dt * 7)); if (e.bite > 0) e.bite -= dt;
    if (Math.random() < dt * (e.st === 'stun' ? 16 : mad ? 9 : 4)) { const c = Math.cos(e.yaw), s = Math.sin(e.yaw), k = Math.random() < .5 ? 8.5 : -8.5; Particles.spawn(e.x - c * 14 - s * k, e.y + 88, e.z - s * 14 + c * k, rand(-4, 4), rand(24, 40), rand(-4, 4), rand(.8, 1.4), 7, 20, SMK, .5, 0, 0); }
    // a health pack for every fifth of its armour
    const lost = Math.floor((1 - e.hp / e.max) * 5); if (lost > (e.gave || 0)) { e.gave = lost; const a = rand(0, 6); Packs.drop(e.x + Math.cos(a) * 34, e.y + 8, e.z + Math.sin(a) * 34); }
    if (mad && !e.phase) { e.phase = 1; e.col = hex('#6e3a24'); UI.msg('The furnace is overheating', 'Faster now, and it has help', 'bad', 1.8); Sound.boom(300, 1, .8); for (const k of ['roller', 'runner', 'roller']) { const [x, z] = Foes.place(200); if (Foes.add(k, x, z) && G.mode === 'waves') Waves.left++; } }
    if (e.st === 'stun') { halt(e, dt); e.warn = false; if (Math.random() < dt * 14) sparks(e.x + rand(-10, 10), e.y + rand(40, 66), e.z + rand(-10, 10), 4, YEL, 60); if ((e.t -= dt) <= 0) { set('go', 0); e.cool = .7; } return; }
    if (e.st === 'aim') { e.warn = true; halt(e, dt); if (e.t > .22) face(e, t.x + (t.vx || 0) * .25, t.z + (t.vz || 0) * .25, 3.4, dt); if ((e.t -= dt) <= 0) { set('charge', 0); e.go = [Math.cos(e.yaw), Math.sin(e.yaw)]; e.run = Math.min(640, d + 170); e.hit = false; e.fast = 0; e.lx = e.x; e.lz = e.z; Sound.boom(500, .5, .6); } return; }
    if (e.st === 'charge') {
      const v = mad ? 390 : 340, [gx, gz] = e.go; e.fast += dt; e.wants = false; const slow = e.fast > .12 && Math.hypot(e.x - e.lx, e.z - e.lz) < v * dt * .55, far = World.ray(e.x, e.y + 60, e.z, gx, 0, gz, 90), near = far < 46 && Math.max(Math.abs(e.x + gx * far), Math.abs(e.z + gz * far)) > 345; e.lx = e.x; e.lz = e.z; if (e.on2) { e.vx = gx * v; e.vz = gz * v; } e.run -= v * dt; if (Math.random() < dt * 30) Particles.spawn(e.x, e.y + 3, e.z, rand(-20, 20), rand(6, 22), rand(-20, 20), .6, 9, 20, R3.dust, .7, 0, 0);
      if (!e.hit && !P.dead && d < T.r + 9 && Math.abs(P.y - e.y) < 40) { e.hit = true; hurtPlayer(28, e.x, e.z, e); const side = gx * dz - gz * dx > 0 ? 1 : -1; P.vx += gx * 190 - gz * side * 160; P.vz += gz * 190 + gx * side * 160; P.vy = 120; P.on = false; R3.cam.shake = 1; }
      if (e.wall && slow && this.solid(e, gx, gz)) { e.vx = e.vz = 0; set('stun', mad ? 3 : 3.8); e.warn = false; UI.msg('Stunned', 'Hit the furnace', 'best', 1.5); breakUp(e.x + gx * 20, e.y + 40, e.z + gz * 20, [.5, .47, .43], 14, 90); sparks(e.x + gx * 20, e.y + 40, e.z + gz * 20, 22, YEL, 160); Sound.boom(900, 1, 1); Sound.tone(90, .6, 'square', .3, 40); R3.cam.shake = Math.max(R3.cam.shake, 1.1); return; }
      if (e.run <= 0 || near || e.fast > 2.4) { set('go', 0); e.warn = false; e.vx *= .25; e.vz *= .25; e.cool = 1.1; } return;
    }
    if (e.st === 'tosweep') { e.warn = true; halt(e, dt); face(e, e.x + Math.cos(e.a0), e.z + Math.sin(e.a0), 4, dt); e.laser = .25; this.beam(e); if ((e.t -= dt) <= 0) { set('sweep', 0); e.yaw = e.a0; e.back = mad ? 1 : 0; Sound.tone(150, 1.6, 'sawtooth', .2, 170); } return; }
    if (e.st === 'sweep') {
      halt(e, dt); e.warn = true; e.yaw += e.dir * (mad ? 1.75 : 1.5) * dt; e.t += (mad ? 1.75 : 1.5) * dt; e.laser = 1.5; const L = this.beam(e), c = Math.cos(e.yaw), s = Math.sin(e.yaw), on = dx * c + dz * s, off = Math.abs(dx * s - dz * c); sparks(e.ax, e.ay, e.az, 1, RED, 70);
      if (on > 0 && on < L + 4 && off < 5.5 && P.y < e.y + 11.5 && P.y + P.tall > e.y + 8 && e.bite <= 0 && !P.dead) { e.bite = .7; hurtPlayer(20, e.x, e.z, e); }
      if (e.t > 2.7) { if (e.back-- > 0) { e.dir *= -1; e.t = 0; Sound.tone(150, 1.6, 'sawtooth', .2, 170); return; } e.laser = 0; e.warn = false; set('go', 0); e.cool = 1.2; } return;
    }
    if (e.st === 'lob') { halt(e, dt); face(e, t.x, t.z, 2.4, dt); e.warn = true; if ((e.t -= dt) <= 0) { e.t = .24; this.lob(e, mad); if (--e.burst <= 0) { set('go', 0); e.warn = false; e.cool = 1.5; } } return; }
    if (e.st === 'slam') { halt(e, dt); e.warn = true; if ((e.t -= dt) <= 0) { set('go', 0); e.warn = false; e.cool = 1.1; stomp(e, 150, 24); } return; }
    face(e, t.x, t.z, 2.1, dt);
    if (e.cool <= 0) {
      if (d < 78 && e.prev !== 'slam') { e.prev = 'slam'; set('slam', .75); UI.msg('Jump', 'Floor slam', 'bad', .75); return; }
      const see = World.clear(e.x, e.y + 40, e.z, t.x, t.y + 14, t.z), can = [see && d < 560 ? 'charge' : '', 'sweep', 'lob', see && d < 560 ? 'charge' : ''].filter(k => k && k !== e.prev), k = e.next ? (e.next = 0, see ? 'charge' : 'lob') : pick(can.length ? can : ['lob']); e.prev = k;
      if (k === 'charge') { set('aim', mad ? .8 : 1.05); UI.msg('Charge', 'Dodge it into a column', 'bad', 1); Sound.tone(70, .9, 'sawtooth', .3, 210); }
      else if (k === 'sweep') { e.dir = Math.random() < .5 ? 1 : -1; e.a0 = Math.atan2(dz, dx) - e.dir * 1.35; set('tosweep', .95); UI.msg('Beam', 'Jump over it', 'bad', 1); Sound.tone(420, .9, 'triangle', .2, 900); }
      else { set('lob', .5); e.burst = mad ? 6 : 4; UI.msg('Slag', 'Get out of the circles', 'bad', 1); }
      return;
    }
    if (d > 70) follow(e, Foes.flow, T.speed * (mad ? 1.35 : 1), dt); else halt(e, dt);
  },
  /** Something to crash into straight ahead? The outer walls do not count: it brakes for those. */
  solid(e, gx, gz) { for (const s of World.near(e.x + gx * 24, e.z + gz * 24)) { if (s.y1 < 14 || s.ax >= 0 || Math.max(Math.abs(s.x0 + s.x1), Math.abs(s.z0 + s.z1)) / 2 > 370) continue; const x = e.x + gx * 10, z = e.z + gz * 10; if (x > s.x0 - 21 && x < s.x1 + 21 && z > s.z0 - 21 && z < s.z1 + 21) return true; } return false; },
  beam(e) { const c = Math.cos(e.yaw), s = Math.sin(e.yaw), y = e.y + e.T.ly, L = World.ray(e.x, y, e.z, c, 0, s, 900); e.ax = e.x + c * L; e.ay = y; e.az = e.z + s * L; return L; },
  lob(e, mad) { const k = e.burst % 2 ? .55 : 0, x = clamp(P.x + P.vx * k + rand(-22, 22), -345, 345), z = clamp(P.z + P.vz * k + rand(-22, 22), -345, 345), c = Math.cos(e.yaw), s = Math.sin(e.yaw); this.lobs.push({ e, mad, t: 0, T: 1.35, x0: e.x - c * 12, y0: e.y + 86, z0: e.z - s * 12, x, z }); Sound.boom(700, .25, .35); Particles.spawn(e.x - c * 14, e.y + 90, e.z - s * 14, 0, 30, 0, .4, 14, 26, SMK, .8, 0, 0); },
  /** Its armour: full damage only through the furnace door, and far more while it is stunned. */
  armour(e, dmg, head) { return dmg * (e.st === 'stun' ? (head ? 1.6 : 1) : head ? .5 : .28); },

  /** Boss fight, from the menu: just the two of you and a clock. */
  run: { time: 0, won: 0,
    start() { P.max = P.hp = 150; this.time = 0; this.won = 0; Forge.clear(); Forge.spawn(); },
    step(dt) { if (this.won) { if ((this.won -= dt) <= 0) endGame(true); return; } if (P.dead) return; this.time += dt; const e = Foes.list.find(q => q.on && q.T.boss); if (e) { this.left = e.hp / e.max; return; } this.left = 0; this.won = 1.3; for (const q of Foes.list) if (q.on) Foes.kill(q, false, null); } },
  best() { const b = best('best.waves.forge', 's', 'w'); return b && b.s > 0 ? (1e6 - b.s) / 1000 : 0; }, // kept like a score, so accounts carry it over: a faster time is a higher number
  keepBest(t) { const s = Math.round(1e6 - Math.min(t, 990) * 1000), o = Forge.best(); if (o && o <= t) return false; Store.set('best.waves.forge', { s, w: 1 }); keep(); return true; }
};
