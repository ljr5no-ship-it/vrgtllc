'use strict';
/* hs-world.js - Hypershot: the four arenas, the kit they are built from, collision and path finding.
   10 units are about one metre. x and z are the ground, y is up. Cells are 20 units; an arena is 60 x 60 cells.
   Slopes rise at most 10 units per cell. Anything up to 38 high takes one jump, up to 56 takes two. */
const CS = 20, GN = 60, HALF = CS * GN / 2, STEP = 11;
/* 5 x 7 block letters for signs, one number per row */
const FONT = { H: [17, 17, 17, 31, 17, 17, 17], Y: [17, 17, 10, 4, 4, 4, 4], P: [30, 17, 17, 30, 16, 16, 16], E: [31, 16, 16, 30, 16, 16, 31], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], O: [14, 17, 17, 17, 17, 17, 14], T: [31, 4, 4, 4, 4, 4, 4], V: [17, 17, 17, 17, 17, 10, 4], G: [14, 17, 16, 23, 17, 17, 15], N: [17, 25, 21, 19, 17, 17, 17], D: [30, 17, 17, 17, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], K: [17, 18, 20, 24, 20, 18, 17], I: [14, 4, 4, 4, 4, 4, 14], A: [14, 17, 17, 31, 17, 17, 17], 4: [2, 6, 10, 18, 31, 2, 2], 7: [31, 1, 2, 4, 8, 8, 8] };
const PAINT_COLS = ['#a63a2c', '#2f5f8f', '#3f6f52', '#c07a2a', '#d3d0c6'];

const MAPS = [
  { id: 'dock', name: 'Drydock', theme: 'port', note: 'Container lanes under a gantry crane, a ship deck to hold and a warehouse to flank through.', floor: M_TILE, fc: '#74777a', edge: 'quay',
    mats: { hull: ['#8a3129', M_FLAT, '#e4ded0'], conc: ['#8f908d', M_CONC, null], steel: ['#c98a22', M_FLAT, null], cabin: ['#dcd9cf', M_FLAT, null], shed: ['#5d7280', M_CORR, null], ramp: ['#6f757a', M_CONC, null] },
    start: [8, 54, -0.9], show: [39, 34, 5.89],
    make(m) {
      m.box(6, 2, 48, 6, 50, 'hull'); m.ramp(9, 8, 4, 5, 0, 50, 'Z'); m.ramp(47, 8, 4, 5, 0, 50, 'Z'); m.cont(15, 3, 'x', 0, 50); m.cont(23, 5, 'x', 1, 50); m.cont(33, 3, 'x', 2, 50); m.box(41, 3, 4, 4, 46, 'cabin', 50);
      for (const [x, z] of [[20, 19], [38, 19], [20, 39], [38, 39]]) m.box(x, z, 2, 2, 170, 'steel');
      m.cont(26, 27, 'x', 3); m.cont(30, 27, 'x', 1); m.cont(26, 29, 'x', 2); m.cont(30, 29, 'x', 0); m.ramp(23, 27, 3, 4, 0, 28, 'x'); m.ramp(34, 27, 3, 4, 0, 28, 'X'); m.cont(28, 28, 'x', 4, 28);
      m.cont(6, 17, 'z', 1); m.cont(6, 17, 'z', 2, 28); m.cont(11, 19, 'z', 0); m.cont(15, 16, 'x', 3); m.cont(6, 26, 'z', 4); m.cont(12, 27, 'x', 1); m.cont(12, 27, 'x', 0, 28); m.crate(17, 23); m.crate(15, 32); m.cont(7, 34, 'x', 2); m.cont(14, 36, 'z', 3);
      m.cont(51, 17, 'z', 3); m.cont(46, 19, 'z', 2); m.cont(46, 19, 'z', 4, 28); m.cont(42, 16, 'x', 1); m.cont(51, 27, 'z', 0); m.cont(43, 27, 'x', 2); m.crate(41, 23); m.crate(43, 33); m.cont(48, 34, 'x', 1); m.cont(44, 36, 'z', 0);
      m.cont(28, 14, 'x', 2); m.crate(26, 21); m.crate(32, 21); m.barrels(25, 14); m.barrels(34, 14); m.barrels(30, 35);
      for (const x of [22, 32]) m.box(x, 44, 6, 1, 64, 'shed'); m.box(28, 44, 4, 1, 26, 'shed', 38); for (const x of [22, 37]) for (const z of [45, 53]) m.box(x, z, 1, 4, 64, 'shed'); m.box(22, 57, 16, 1, 64, 'shed'); m.roof(22, 44, 16, 14, 64, 5, 'shed');
      m.box(23, 53, 6, 4, 32, 'conc'); m.ramp(29, 53, 4, 4, 0, 32, 'X'); m.crate(33, 47); m.crate(25, 47);
      m.cont(12, 45, 'z', 1); m.cont(5, 44, 'x', 3); m.crate(15, 53); m.barrels(5, 49); m.cont(46, 44, 'z', 2); m.cont(50, 45, 'x', 0); m.crate(42, 53); m.cont(49, 51, 'x', 4); m.barrels(55, 49);
      m.pad(18, 13, 215); m.pad(41, 13, 215); m.pad(20, 30, 200); m.pad(39, 30, 200);
      m.deco((b, W) => { const y = 172, c = hex('#c98a22'), d = hex('#3a3f45'); for (const z of [20, 40]) { b.beam([W(8), y, W(z)], [W(52), y, W(z)], 5, 4, c); b.beam([W(8), y + 34, W(z)], [W(52), y + 34, W(z)], 2, 2, c); for (let k = 0; k < 22; k++) b.beam([W(8 + k * 2), y + (k & 1 ? 34 : 0), W(z)], [W(10 + k * 2), y + (k & 1 ? 0 : 34), W(z)], 1.1, 1.1, c); }
        for (const x of [21, 39]) b.beam([W(x), y, W(20)], [W(x), y, W(40)], 4, 4, c); b.box(W(33), y - 12, W(30), 26, 9, 22, d); b.beam([W(26), y + 2, W(20)], [W(26), y + 2, W(40)], 3, 3, d); b.box(W(26), y - 7, W(26), 16, 6, 14, hex('#dcd9cf'), M_FLAT); for (const [q, s] of [[-12, -8], [12, -8], [-12, 8], [12, 8]]) b.beam([W(26) + q, y - 12, W(26) + s], [W(26) + q * .5, 118, W(26) + s], .4, .4, d); b.box(W(26), 116, W(26), 38, 2.4, 14, hex('#b8332a'), M_HAZ);
        World.word(b, 'HYPERSHOT', W(30), 25, W(8) + .6, 0, 4.2, hex('#ece6d8')); World.word(b, 'DOCK 7', W(30), 52, W(44) - .6, 2, 3.2, hex('#ece6d8')); });
      for (const [x, z] of [[18, 25], [42, 25], [18, 42], [42, 42]]) m.lamp(x, z, 78);
    },
    spawns: [[4, 13], [56, 13], [56, 32], [4, 32], [56, 56], [19, 57], [41, 57], [30, 11], [30, 24], [4, 41], [20, 34], [40, 35], [30, 50]],
    targets: [[[12, 51, 16], [17, 49, 20], [19, 43, 16], [9, 42, 18]], [[30, 48, 16], [25, 55, 18], [35, 50, 16], [30, 41, 20]], [[24, 28, 16], [30, 29, 16], [30, 33, 20], [36, 24, 16]], [[41, 20, 20], [49, 25, 16], [45, 29, 18], [54, 22, 16]], [[50, 11, 18], [40, 5, 16], [29, 6, 18], [20, 6, 18]]], finish: [12, 6] },

  { id: 'roof', name: 'Highrise', theme: 'city', note: 'Nine rooftops at sunset. Mind the gaps: the street is a long way down.', floor: M_TILE, fc: '#5c606b', edge: 'parapet', drop: true,
    mats: { shed: ['#7c7a78', M_CONC, null], ac: ['#9aa0a6', M_CORR, '#d8a13a'], glass: ['#46607a', M_FLAT, null], tank: ['#7a5136', M_WOOD, null], pad: ['#4a4e57', M_CONC, null], ramp: ['#6b6e74', M_CONC, null], wall: ['#6b5f5a', M_STONE, null] },
    start: [5, 5, 0.8], show: [17, 17, 3.927],
    make(m) {
      for (const x of [19, 37]) { m.hole(x, 1, 4, 13); m.hole(x, 18, 4, 25); m.hole(x, 47, 4, 12); } for (const z of [19, 37]) { m.hole(1, z, 8, 4); m.hole(13, z, 15, 4); m.hole(32, z, 15, 4); m.hole(51, z, 8, 4); }
      m.box(26, 26, 8, 8, 10, 'pad'); m.box(23, 32, 2, 3, 28, 'ac'); m.box(35, 24, 2, 3, 28, 'ac');
      m.box(11, 3, 5, 4, 40, 'shed'); m.ramp(11, 7, 4, 4, 0, 40, 'Z'); m.box(3, 12, 4, 2, 26, 'ac'); m.box(13, 14, 3, 2, 26, 'ac');
      m.box(25, 3, 10, 5, 30, 'glass'); m.ramp(25, 8, 3, 3, 0, 30, 'Z'); m.tank(32, 12); m.box(25, 14, 3, 2, 26, 'ac');
      m.box(44, 3, 5, 5, 40, 'shed'); m.ramp(49, 3, 4, 4, 0, 40, 'X'); m.box(54, 11, 2, 4, 26, 'ac'); m.box(43, 12, 4, 2, 26, 'ac');
      m.box(3, 25, 6, 6, 40, 'shed'); m.ramp(9, 26, 4, 4, 0, 40, 'X'); m.box(4, 34, 4, 2, 26, 'ac'); m.box(15, 31, 2, 4, 26, 'ac');
      m.box(51, 27, 6, 6, 40, 'shed'); m.ramp(47, 28, 4, 4, 0, 40, 'x'); m.box(43, 25, 2, 3, 26, 'ac'); m.box(43, 34, 4, 2, 26, 'ac');
      m.box(3, 50, 5, 6, 40, 'glass'); m.ramp(8, 51, 4, 4, 0, 40, 'X'); m.box(12, 43, 3, 2, 26, 'ac'); m.tank(14, 53);
      m.box(26, 47, 8, 4, 30, 'shed'); m.ramp(34, 47, 3, 4, 0, 30, 'X'); m.box(24, 54, 3, 2, 26, 'ac'); m.box(32, 54, 3, 2, 26, 'ac');
      m.box(46, 46, 6, 6, 40, 'glass'); m.ramp(46, 52, 4, 4, 0, 40, 'Z'); m.box(55, 44, 2, 4, 26, 'ac'); m.box(42, 54, 3, 2, 26, 'ac');
      m.pad(17, 9, 190, 150, 0); m.pad(42, 9, 190, -150, 0); m.pad(17, 49, 190, 150, 0); m.pad(42, 49, 190, -150, 0); m.pad(16, 28, 190, 150, 0); m.pad(43, 30, 190, -150, 0);
      m.deco((b, W) => { const w = hex('#dcdcd6'); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, e = (i + 1) / 28 * TAU, x = W(30), z = W(30); b.quad([x + Math.cos(a) * 62, 10.3, z + Math.sin(a) * 62], [x + Math.cos(e) * 62, 10.3, z + Math.sin(e) * 62], [x + Math.cos(e) * 57, 10.3, z + Math.sin(e) * 57], [x + Math.cos(a) * 57, 10.3, z + Math.sin(a) * 57], w, M_PLAIN); } for (const s of [-1, 1]) b.box(W(30), 10.2, W(30) + s * 17, 25, .2, 4, w, M_PLAIN); b.box(W(30), 10.2, W(30), 4, .2, 17, w, M_PLAIN);
        for (const [x, z] of [[14, 5], [46, 5], [6, 28], [54, 30], [30, 49]]) { b.beam([W(x) + 30, 40, W(z) + 30], [W(x) + 30, 96, W(z) + 30], .7, .7, [.3, .32, .35], 0, .5); b.box(W(x) + 30, 97, W(z) + 30, .9, .9, .9, [1, .16, .1], M_GLOW); }
        const x = W(30), z = W(1) + 4; b.box(x, 78, z, 128, 26, 2.5, hex('#23262d')); for (const s of [-96, 0, 96]) b.box(x + s, 26, z, 3, 28, 3, hex('#3a3e46')); World.word(b, 'HYPERSHOT', x, 78, z + 3, 0, 4.3, hex('#ffb489'), M_GLOW); });
    },
    spawns: [[4, 16], [17, 3], [24, 16], [35, 9], [56, 3], [42, 16], [3, 36], [17, 25], [57, 36], [42, 31], [4, 43], [18, 57], [24, 42], [35, 57], [56, 56], [42, 42], [30, 24]],
    targets: [[[13, 5, 16], [5, 13, 20], [14, 15, 20], [17, 6, 16]], [[30, 5, 16], [26, 15, 22], [30, 12, 18], [35, 16, 16]], [[46, 5, 16], [55, 13, 20], [45, 13, 22], [57, 16, 16]], [[54, 30, 16], [44, 26, 20], [30, 30, 22], [36, 25, 18]], [[6, 28, 16], [16, 33, 20], [13, 44, 22], [5, 53, 16]]], finish: [29, 49] },

  { id: 'ice', name: 'Blacksite', theme: 'snow', note: 'A hangar in the middle with bunkers above it. Long lines for the sniper, short ones inside.', floor: M_GROUND, fc: '#dde6ed', edge: 'cliff',
    mats: { conc: ['#8b949b', M_CONC, '#c7862c'], dark: ['#58626b', M_CONC, null], hang: ['#66757f', M_CORR, null], steel: ['#7d868c', M_CORR, null], jet: ['#4a5258', M_FLAT, null], ramp: ['#8b949b', M_CONC, null] },
    start: [30, 56, -1.57], show: [31, 50, 1.571],
    make(m) {
      for (const z of [22, 37]) for (const x of [20, 32]) m.box(x, z, 8, 1, 72, 'hang'); for (const x of [20, 39]) for (const z of [23, 33]) m.box(x, z, 1, 4, 72, 'hang'); for (const z of [22, 37]) m.box(28, z, 4, 1, 32, 'hang', 40); m.roof(20, 22, 20, 16, 72, 6, 'hang');
      m.box(27, 28, 6, 3, 20, 'jet'); m.crate(23, 24); m.crate(35, 34); m.crate(35, 24); m.box(21, 34, 6, 3, 36, 'steel'); m.ramp(27, 34, 4, 3, 0, 36, 'X');
      m.box(4, 4, 14, 12, 40, 'conc'); m.ramp(18, 7, 4, 4, 0, 40, 'X'); m.ramp(7, 16, 4, 4, 0, 40, 'Z'); m.box(5, 5, 6, 5, 26, 'dark', 40); m.crate(13, 12, 2, 2, 18, 40);
      m.box(42, 4, 14, 12, 40, 'conc'); m.ramp(38, 7, 4, 4, 0, 40, 'x'); m.ramp(49, 16, 4, 4, 0, 40, 'Z'); m.box(49, 5, 6, 5, 26, 'dark', 40); m.crate(45, 12, 2, 2, 18, 40);
      m.box(27, 5, 6, 4, 60, 'dark'); m.box(23, 13, 4, 2, 26, 'conc'); m.box(33, 13, 4, 2, 26, 'conc');
      m.box(4, 24, 5, 10, 40, 'conc'); m.ramp(9, 27, 4, 4, 0, 40, 'X'); m.box(51, 24, 5, 10, 40, 'conc'); m.ramp(47, 27, 4, 4, 0, 40, 'x');
      m.box(12, 42, 6, 3, 28, 'conc'); m.box(42, 42, 6, 3, 28, 'conc'); m.cont(21, 43, 'z', 0); m.cont(37, 43, 'z', 1); m.sand(27, 43, 6); m.box(5, 44, 4, 6, 36, 'dark'); m.box(51, 44, 4, 6, 36, 'dark'); m.box(14, 50, 5, 4, 34, 'dark'); m.box(41, 50, 5, 4, 34, 'dark'); m.crate(24, 51); m.crate(34, 51); m.barrels(20, 40); m.barrels(39, 40); m.sand(12, 22, 4); m.sand(44, 22, 4);
      m.pad(16, 20, 215); m.pad(43, 20, 215); m.pad(16, 38, 215); m.pad(43, 38, 215); m.pad(30, 18, 200);
      m.deco((b, W) => { const x = W(30), z = W(7), g = hex('#c8d0d6'), d = hex('#4a5258'); b.cone(x, 60, z, 20, 26, 14, d, M_PLAIN, 13); for (let r = 0; r < 4; r++) for (let i = 0; i < 18; i++) { const P = (u, a) => { const q = u * 15, y = q * q / 46, c = Math.cos(a) * q, s = Math.sin(a) * q; return [x + c, 104 + y * .5 + s * .74, z + y * .84 - s * .5 + 8]; }, a = i / 18 * TAU, e = (i + 1) / 18 * TAU; b.quad(P(r, a), P(r, e), P(r + 1, e), P(r + 1, a), shade(g, .9 + (i & 1) * .08), M_PLAIN); } b.beam([x, 86, z], [x, 106, z + 6], 5, 5, d); b.beam([x, 106, z + 8], [x, 124, z + 46], .8, .8, d);
        const y = 20, J = hex('#5b646b'), X = W(30), Z = W(29.5); b.beam([X - 74, y, Z], [X + 60, y, Z], 7, 9, J, M_FLAT, .3); for (const s of [-1, 1]) { b.quad([X - 26, y + 3, Z + s * 9], [X + 14, y + 3, Z + s * 9], [X - 14, y + 1, Z + s * 62], [X - 30, y + 1, Z + s * 62], shade(J, .9), M_PLAIN); b.quad([X - 72, y + 6, Z + s * 7], [X - 52, y + 6, Z + s * 7], [X - 72, y + 34, Z + s * 16], [X - 82, y + 34, Z + s * 16], J, M_PLAIN); } b.beam([X + 14, y + 7, Z], [X + 40, y + 5, Z], 4, 5, hex('#141a20'), M_GLASS, .4);
        World.word(b, 'SITE 4', W(30), 52, W(38) + .7, 0, 4, hex('#e8edf0')); });
      for (const [x, z] of [[19, 19], [41, 19], [19, 41], [41, 41]]) m.lamp(x, z, 74);
    },
    spawns: [[24, 3], [36, 3], [3, 20], [56, 20], [3, 38], [56, 38], [13, 57], [47, 57], [30, 11], [16, 30], [44, 30], [3, 54], [56, 54], [30, 25]],
    targets: [[[30, 48, 16], [22, 45, 18], [38, 45, 18], [30, 41, 22]], [[16, 51, 16], [14, 43, 18], [6, 46, 16], [12, 38, 16]], [[23, 35, 16], [30, 29, 22], [36, 26, 16], [24, 28, 20]], [[6, 28, 16], [10, 13, 18], [8, 7, 16], [16, 6, 18]], [[30, 14, 20], [44, 8, 18], [52, 7, 16], [46, 18, 18]]], finish: [53, 29] },

  { id: 'sand', name: 'Old Temple', theme: 'ruin', note: 'Stairs climb to the shrine from every side. Hold the top or pick people off it.', floor: M_GROUND, fc: '#cfa66c', edge: 'ruin',
    mats: { stone: ['#d2b283', M_STONE, null], brick: ['#b98a5c', M_STONE, '#e6cf9f'], ramp: ['#c9a878', M_STONE, null], dark: ['#8c6a48', M_STONE, null] },
    start: [6, 6, 0.8], show: [46, 17, 5.89],
    make(m) {
      for (let i = 0; i < 5; i++) m.box(20 + i * 2, 20 + i * 2, 20 - i * 4, 20 - i * 4, 10, 'stone', i * 10); for (const x of [28, 31]) for (const z of [28, 31]) m.pillar(x, z, 44, 50); m.roof(27.5, 27.5, 5, 5, 94, 6, 'stone');
      for (const x of [6, 45]) { m.box(x, 14, 9, 2, 40, 'stone'); m.box(x, 44, 9, 2, 40, 'stone'); } for (const x of [13, 45]) { m.box(x, 6, 2, 6, 28, 'dark'); m.box(x, 48, 2, 6, 28, 'dark'); }
      for (let z = 22; z < 39; z += 4) { m.pillar(14, z, 62); m.pillar(45, z, 62); } for (let x = 22; x < 39; x += 5) { m.pillar(x, 17, z17); m.pillar(x, 42, z17); }
      m.box(3, 24, 6, 12, 40, 'brick'); m.ramp(9, 28, 4, 4, 0, 40, 'X'); m.box(51, 24, 6, 12, 40, 'brick'); m.ramp(47, 28, 4, 4, 0, 40, 'x');
      m.box(24, 3, 12, 6, 36, 'brick'); m.ramp(20, 4, 4, 4, 0, 36, 'x'); m.ramp(36, 4, 4, 4, 0, 36, 'X'); m.box(24, 51, 12, 6, 36, 'brick'); m.ramp(20, 52, 4, 4, 0, 36, 'x'); m.ramp(36, 52, 4, 4, 0, 36, 'X');
      for (const x of [18, 40]) for (const z of [13, 45]) m.crate(x, z); m.box(28, 13, 4, 2, 24, 'dark'); m.box(28, 45, 4, 2, 24, 'dark'); m.box(5, 19, 4, 2, 20, 'dark'); m.box(51, 39, 4, 2, 20, 'dark'); m.box(5, 39, 4, 2, 20, 'dark'); m.box(51, 19, 4, 2, 20, 'dark'); m.box(26, 5, 3, 2, 20, 'dark', 36); m.box(31, 53, 3, 2, 20, 'dark', 36);
      m.pad(17, 19, 215); m.pad(42, 19, 215); m.pad(17, 40, 215); m.pad(42, 40, 215);
      m.deco((b, W) => { for (const [x, z] of [[4, 11], [17, 9], [41, 9], [56, 11], [4, 48], [17, 50], [42, 50], [56, 48], [11, 20], [49, 41]]) World.palm(b, W(x + .5), W(z + .5), 56 + (x * 7 + z * 3) % 26, x * 1.3 + z); for (const x of [14.5, 45.5]) b.beam([W(x), 65, W(21)], [W(x), 65, W(39)], 4, 9, hex('#c9a878'), M_STONE); World.word(b, 'HYPERSHOT', W(30), 23, W(9) + .7, 0, 2.7, hex('#8a653f'), M_PLAIN); });
    },
    spawns: [[4, 22], [56, 22], [4, 37], [56, 37], [17, 3], [43, 3], [17, 57], [43, 57], [30, 12], [30, 48], [10, 11], [50, 11], [10, 52], [50, 52], [18, 30], [41, 30]],
    targets: [[[14, 8, 16], [10, 15, 16], [19, 14, 20], [16, 18, 16]], [[27, 6, 16], [33, 7, 16], [30, 14, 16], [24, 24, 16]], [[30, 30, 14], [36, 25, 16], [46, 30, 22], [54, 30, 16]], [[46, 50, 16], [50, 45, 16], [41, 46, 20], [33, 54, 16]], [[27, 54, 16], [19, 46, 20], [10, 45, 16], [6, 30, 16]]], finish: [30, 30] }
];
const z17 = 46;

const World = {
  solids: [], grid: [], pads: [], hole: new Uint8Array(GN * GN), h: new Float32Array(GN * GN), map: null,
  /** Block letters on a wall. way: 0 faces +z, 1 faces +x, 2 faces -z, 3 faces -x. (x, y, z) is the middle. */
  word(b, s, x, y, z, way, k, col, m = M_PLAIN) {
    const n = s.length * 6 - 1, rx = [1, 0, -1, 0][way], rz = [0, -1, 0, 1][way];
    for (let i = 0; i < s.length; i++) { const f = FONT[s[i]]; if (!f) continue; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (f[r] >> (4 - c) & 1) { let e = c; while (e < 4 && f[r] >> (3 - e) & 1) e++; const u = (i * 6 + (c + e) / 2 + .5 - n / 2) * k, v = (3 - r) * k, w = (e - c + 1) * k / 2; b.box(x + rx * u, y + v, z + rz * u, rx ? w : .5, k / 2 + .02, rz ? w : .5, col, m); c = e; } }
  },
  palm(b, x, z, h, a) {
    const T = hex('#8a6a46'), L = hex('#5f8a3c'); let p = [x, -2, z]; for (let i = 1; i <= 5; i++) { const q = [x + Math.cos(a) * i * i * .5, h * i / 5, z + Math.sin(a) * i * i * .5]; b.beam(p, q, 2.6 - i * .22, 2.6 - i * .22, shade(T, .88 + (i & 1) * .14), M_PLAIN, .94); p = q; }
    for (let i = 0; i < 9; i++) { const r = a + i / 9 * TAU, c = Math.cos(r), s = Math.sin(r), dip = i & 1 ? .5 : 1; let o = p; for (let k = 1; k <= 4; k++) { const u = k / 4, q = [p[0] + c * u * 30, p[1] + 7 * Math.sin(u * 2.2) - u * u * 19 * dip, p[2] + s * u * 30], w0 = 4.6 * Math.sin(Math.min(1, (k - 1) / 4 + .28) * Math.PI), w1 = k === 4 ? .3 : 4.6 * Math.sin((u + .1) * Math.PI * .86), g = shade(L, .8 + .1 * k); for (const e of [-1, 1]) b.quad(o, q, [q[0] - s * w1 * e, q[1] - w1 * .5, q[2] + c * w1 * e], [o[0] - s * w0 * e, o[1] - w0 * .5, o[2] + c * w0 * e], shade(g, e > 0 ? 1 : .86), M_PLAIN); o = q; } }
  },
  load(i) {
    const M = this.map = typeof i === 'number' ? MAPS[i] : i; i = MAPS.indexOf(M); this.solids = []; this.pads = []; this.hole.fill(0); R3.setTheme(M.theme, false); const T = R3.T, b = new Bevel(60000), raw = Mesher.prototype.box, rnd = seeded(i * 77 + 5), W = c => c * CS - HALF, snow = M.theme === 'snow', white = hex('#eef4f8');
    const add = (x, z, w, d, y0, y1, ha = 0, hb = 0, ax = -1) => this.solids.push({ x0: W(x), x1: W(x + w), z0: W(z), z1: W(z + d), y0, y1, ha, hb, ax });
    const m = {
      hole: (x, z, w, d) => { for (let j = z; j < z + d; j++) for (let k = x; k < x + w; k++) this.hole[j * GN + k] = 1; },
      deco: f => f(b, W),
      box: (x, z, w, d, h, st, y = 0) => { add(x, z, w, d, y, y + h); const S = M.mats[st], c = hex(S[0]), cx = W(x + w / 2), cz = W(z + d / 2), hx = w * 10, hz = d * 10; raw.call(b, cx, y + h / 2, cz, hx, h / 2, hz, c, S[1]);
        const lip = shade(c, S[1] === M_CORR ? .7 : 1.12), step = h <= 12; if (!step) for (const s of [-1, 1]) { raw.call(b, cx, y + h - 1.3, cz + s * hz, hx + .7, 1.35, .7, lip, M_PLAIN); raw.call(b, cx + s * hx, y + h - 1.3, cz, .7, 1.35, hz + .7, lip, M_PLAIN); } else raw.call(b, cx, y + h - .5, cz, hx + .5, .55, hz + .5, shade(c, 1.1), S[1]);
        if (S[2] && h <= 38) for (const s of [-1, 1]) { raw.call(b, cx, y + h - 4, cz + s * (hz + .15), hx - .5, 1.1, .2, hex(S[2]), M_PLAIN); raw.call(b, cx + s * (hx + .15), y + h - 4, cz, .2, 1.1, hz - .5, hex(S[2]), M_PLAIN); }
        if (snow && y + h < 90) raw.call(b, cx, y + h + .5, cz, hx - 1.2, .55, hz - 1.2, white, M_GROUND);
        if (st === 'ac') { for (let k = 0; k < Math.max(w, d) - 1; k++) { const px = w > d ? cx - hx + 20 + k * 20 : cx, pz = w > d ? cz : cz - hz + 20 + k * 20; b.cyl([px, y + h, pz], [px, y + h + 2.4, pz], 7.4, shade(c, .5), M_PLAIN); b.cyl([px, y + h + 2.4, pz], [px, y + h + 2.6, pz], 6.4, [.06, .06, .07], M_PLAIN); } }
        if (st === 'glass') { for (let k = 1; k < w; k++) for (const s of [-1, 1]) raw.call(b, cx - hx + k * 20, y + h / 2, cz + s * hz, .8, h / 2, .8, [.75, .77, .8], M_PLAIN); for (let k = 1; k < d; k++) for (const s of [-1, 1]) raw.call(b, cx + s * hx, y + h / 2, cz - hz + k * 20, .8, h / 2, .8, [.75, .77, .8], M_PLAIN); }
        if (st === 'shed' && M.drop) for (const s of [-1, 1]) { raw.call(b, cx, y + 12, cz + s * (hz + .2), 6.5, 12, .5, hex('#3c4148'), M_PLAIN); raw.call(b, cx, y + 27, cz + s * (hz + .4), 3, .8, .8, [1, .74, .42], M_GLOW); }
        if (st === 'cabin') for (const s of [-1, 1]) { raw.call(b, cx, y + h * .72, cz + s * hz, hx - 4, 5, .7, [.06, .09, .12], M_GLASS); raw.call(b, cx + s * hx, y + h * .72, cz, .7, 5, hz - 4, [.06, .09, .12], M_GLASS); }
        if (st === 'steel' && h > 100) for (const s of [-1, 1]) { raw.call(b, cx, y + 14, cz, hx + .4, 6, hz + .4, hex('#e0a92c'), M_HAZ); break; }
        if (st === 'dark' && snow) for (const s of [-1, 1]) raw.call(b, cx, y + h * .62, cz + s * hz, hx - 6, 2.2, .6, [.03, .04, .05], M_GLASS); },
      roof: (x, z, w, d, y, t, st) => { add(x, z, w, d, y, y + t); const S = M.mats[st], cx = W(x + w / 2), cz = W(z + d / 2); raw.call(b, cx, y + t / 2, cz, w * 10 + 3, t / 2, d * 10 + 3, shade(hex(S[0]), .8), S[1]); if (snow) raw.call(b, cx, y + t + .6, cz, w * 10, .7, d * 10, white, M_GROUND); if (w > 8) for (let k = 1; k < w / 4; k++) raw.call(b, W(x + k * 4), y - 2.4, cz, 1.4, 2.4, d * 10 - 2, [.2, .22, .25], M_PLAIN); },
      /** Shipping container, 4 x 2 cells and 28 high. */
      cont: (x, z, ax, ci, y = 0) => { const w = ax === 'x' ? 4 : 2, d = 6 - w, h = 28, cx = W(x + w / 2), cz = W(z + d / 2), hx = w * 10, hz = d * 10, c = hex(PAINT_COLS[ci]), f = shade(c, .72); add(x, z, w, d, y, y + h); raw.call(b, cx, y + 14, cz, hx - 1, 13.4, hz - 1, c, M_CORR);
        for (const s of [-1, 1]) for (const t of [-1, 1]) { raw.call(b, cx + s * (hx - .9), y + 14, cz + t * (hz - .9), 1, 14, 1, f, M_PLAIN); raw.call(b, cx, y + 14 + s * 13.1, cz + t * (hz - .9), hx, .95, 1, f, M_PLAIN); raw.call(b, cx + t * (hx - .9), y + 14 + s * 13.1, cz, 1, .95, hz, f, M_PLAIN); }
        const e = (u, v, hu, hv, t, cc) => ax === 'x' ? raw.call(b, cx + hx - .5, y + v, cz + u, t, hv, hu, cc, M_PLAIN) : raw.call(b, cx + u, y + v, cz + hz - .5, hu, hv, t, cc, M_PLAIN); e(0, 14, 17.6, 12, .4, shade(c, .92)); e(0, 14, .3, 12, .7, [.08, .08, .09]); for (const u of [-12, -5, 5, 12]) { e(u, 14, .5, 12, 1.1, [.66, .67, .68]); e(u + 1.4, 11, 1.9, .6, 1.2, [.66, .67, .68]); }
        if (snow) raw.call(b, cx, y + h + .5, cz, hx - 2, .5, hz - 2, white, M_GROUND); },
      crate: (x, z, w = 2, d = 2, h = 20, y = 0) => { add(x, z, w, d, y, y + h); const cx = W(x + w / 2), cz = W(z + d / 2), hx = w * 10, hz = d * 10, c = hex('#a67c4c'), f = shade(c, .74); raw.call(b, cx, y + h / 2, cz, hx - 1.2, h / 2 - .6, hz - 1.2, c, M_WOOD); for (const s of [-1, 1]) for (const t of [-1, 1]) { raw.call(b, cx + s * (hx - 1), y + h / 2, cz + t * (hz - 1), 1.3, h / 2, 1.3, f, M_PLAIN); raw.call(b, cx, y + h / 2 + s * (h / 2 - 1.2), cz + t * (hz - .8), hx, 1.2, .9, f, M_PLAIN); raw.call(b, cx + t * (hx - .8), y + h / 2 + s * (h / 2 - 1.2), cz, .9, 1.2, hz, f, M_PLAIN); } for (const t of [-1, 1]) { b.beam([cx - hx + 2, y + 2, cz + t * (hz - .7)], [cx + hx - 2, y + h - 2, cz + t * (hz - .7)], 1.1, .5, f, M_PLAIN); b.beam([cx + t * (hx - .7), y + 2, cz - hz + 2], [cx + t * (hx - .7), y + h - 2, cz + hz - 2], 1.1, .5, f, M_PLAIN); } if (snow) raw.call(b, cx, y + h + .3, cz, hx - 2, .4, hz - 2, white, M_GROUND); },
      barrels: (x, z) => { add(x, z, 1, 1, 0, 15); const cx = W(x + .5), cz = W(z + .5); [[-4.6, -4.4, '#33597a'], [4.8, -3.6, '#a63a2c'], [.2, 5, '#33597a']].forEach(([u, v, c]) => { c = hex(c); b.cyl([cx + u, 0, cz + v], [cx + u, 15, cz + v], 4.7, c, M_PLAIN, 4.7, 14); for (const y of [5, 10, 14.4]) b.cyl([cx + u, y - .4, cz + v], [cx + u, y + .4, cz + v], 4.95, shade(c, .8), M_PLAIN, 4.95, 14); }); },
      sand: (x, z, w) => { add(x, z, w, 1, 0, 14); const c = hex('#b5a583'); for (let r = 0; r < 3; r++) for (let k = 0; k < w * 2 - (r & 1); k++) b.ball([W(x) + 5 + k * 10 + (r & 1) * 5, 2.6 + r * 4.6, W(z + .5)], 5.9, shade(c, .86 + rnd() * .2), M_PLAIN, 2.9, 7.6 - r * 1.4, 8); },
      pillar: (x, z, h, y = 0) => { add(x, z, 1, 1, y, y + h); const cx = W(x + .5), cz = W(z + .5), c = hex('#d8bd90'); raw.call(b, cx, y + 2.5, cz, 10, 2.5, 10, shade(c, .9), M_PLAIN); b.cyl([cx, y + 5, cz], [cx, y + h - 5, cz], 7.6, c, M_STONE, 6.6, 14); raw.call(b, cx, y + h - 2.5, cz, 10, 2.5, 10, shade(c, .95), M_PLAIN); b.cyl([cx, y + h - 8, cz], [cx, y + h - 5, cz], 6.6, shade(c, .92), M_PLAIN, 9, 14); },
      tank: (x, z) => { add(x, z, 3, 3, 0, 84); const cx = W(x + 1.5), cz = W(z + 1.5), c = hex('#7a5136'); for (const s of [-1, 1]) for (const t of [-1, 1]) raw.call(b, cx + s * 18, 14, cz + t * 18, 1.6, 14, 1.6, [.2, .21, .23], M_PLAIN); raw.call(b, cx, 28, cz, 27, 1.4, 27, [.2, .21, .23], M_PLAIN); b.cyl([cx, 29, cz], [cx, 72, cz], 25, c, M_WOOD, 24, 20); for (const y of [36, 48, 60, 70]) b.cyl([cx, y - .5, cz], [cx, y + .5, cz], 25.3, [.16, .15, .15], M_PLAIN, 25.2, 20); b.cone(cx, 72, cz, 27, 13, 20, hex('#4f4a48'), M_PLAIN, 1); },
      lamp: (x, z, h) => { const cx = W(x), cz = W(z), c = [.24, .26, .28]; b.cyl([cx, 0, cz], [cx, h, cz], 1.5, c, M_PLAIN, .9, 8); for (const s of [-1, 1]) { b.beam([cx, h - 2, cz], [cx + s * 13, h + 2, cz], .7, .7, c, M_PLAIN); raw.call(b, cx + s * 14, h + 2, cz, 5, .9, 2.6, c, M_PLAIN); raw.call(b, cx + s * 14, h + .9, cz, 4.3, .3, 2, [1, .93, .8], M_GLOW); } },
      ramp: (x, z, w, d, lo, hi, way) => { const ax = way === 'x' || way === 'X' ? 0 : 1, up = way === 'x' || way === 'z', ha = up ? lo : hi, hb = up ? hi : lo; add(x, z, w, d, 0, hi, ha, hb, ax); const S = M.mats.ramp, x0 = W(x), x1 = W(x + w), z0 = W(z), z1 = W(z + d), y = (px, pz) => ax ? (pz === z0 ? ha : hb) : (px === x0 ? ha : hb), c = hex(S[0]);
        const A = [x0, y(x0, z0), z0], B = [x1, y(x1, z0), z0], D = [x1, y(x1, z1), z1], E = [x0, y(x0, z1), z1], g = p => [p[0], 0, p[2]], mid = [(x0 + x1) / 2, lo * 0.5, (z0 + z1) / 2]; b.outQuad(A, B, D, E, mid, mid, shade(c, 1.05), S[1]); for (const [p, q] of [[A, B], [B, D], [D, E], [E, A]]) b.outQuad(p, q, g(q), g(p), mid, mid, shade(c, .9), S[1]);
        const n = (ax ? d : w) * 4; for (let k = 0; k < n; k++) { const u = (k + .5) / n, yy = lerp(ha, hb, u) + .12; if (ax) raw.call(b, (x0 + x1) / 2, yy, lerp(z0, z1, u), w * 10 - 3, .25, .5, shade(c, .66), M_PLAIN); else raw.call(b, lerp(x0, x1, u), yy, (z0 + z1) / 2, .5, .25, d * 10 - 3, shade(c, .66), M_PLAIN); }
        for (const s of [-1, 1]) { const p = ax ? [(x0 + x1) / 2 + s * (w * 10 - 1), ha + 1, z0] : [x0, ha + 1, (z0 + z1) / 2 + s * (d * 10 - 1)], q = ax ? [p[0], hb + 1, z1] : [x1, hb + 1, p[2]]; b.beam(p, q, 1.6, 1.2, shade(c, 1.14), M_PLAIN); } },
      pad: (x, z, v, dx = 0, dz = 0) => { this.pads.push({ x: W(x + 0.5), z: W(z + 0.5), v, dx, dz }); }
    };
    M.make(m);
    for (const [x, z, w, d] of [[-2, -2, GN + 4, 3], [-2, GN - 1, GN + 4, 3], [-2, 1, 3, GN - 2], [GN - 1, 1, 3, GN - 2]]) add(x, z, w, d, 0, 500);
    this.edge(b, raw, M, rnd, W);
    for (const p of this.pads) { b.cyl([p.x, 0, p.z], [p.x, 1.4, p.z], 9.6, [.13, .14, .16], M_PLAIN, 9, 16); b.cyl([p.x, 1.4, p.z], [p.x, 1.9, p.z], 7, hex('#ff7a3c'), M_PLAIN, 6.6, 16); b.cyl([p.x, 1.9, p.z], [p.x, 2.3, p.z], 4.2, [.95, .93, .88], M_PLAIN, 4, 16); }
    // floor, in runs of cells where there are no gaps
    const fc = hex(M.fc), big = M.drop ? 1 : 5; for (let z = 0; z < GN; z += big) for (let x = 0; x < GN; x += big) { if (this.hole[z * GN + x]) continue; let w = big; if (big === 1) while (x + w < GN && !this.hole[z * GN + x + w]) w++; const c = big === 1 ? fc : shade(fc, 0.97 + rnd() * 0.06); b.ground([W(x), 0, W(z)], [W(x + w), 0, W(z)], [W(x + w), 0, W(z + big)], [W(x), 0, W(z + big)], c, M.floor, [0, 1, 0]); if (big === 1) x += w - 1; }
    if (M.drop) { const wl = hex('#4a4f5e'), lp = hex('#8b8d92'), H = (x, z) => x >= 0 && z >= 0 && x < GN && z < GN && this.hole[z * GN + x]; // the walls of each roof, as long runs
      for (const [ax, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) for (let i = 0; i < GN; i++) for (let j = 0; j < GN; j++) { const on = k => { const x = ax ? k : i, z = ax ? i : k; return k < GN && !this.hole[z * GN + x] && H(x + (ax ? 0 : s), z + (ax ? s : 0)); }; if (!on(j)) continue; let e = j; while (on(e + 1)) e++; const len = (e - j + 1) * 10, mid = W((j + e + 1) / 2), at = W(i + (s > 0 ? 1 : 0)); if (ax) { raw.call(b, mid, -150, at, len, 150, .8, wl, M_WIN); raw.call(b, mid, .5, at, len, .9, 1.6, lp, M_PLAIN); } else { raw.call(b, at, -150, mid, .8, 150, len, wl, M_WIN); raw.call(b, at, .5, mid, 1.6, .9, len, lp, M_PLAIN); } j = e; } }
    this.far(b, raw, M, rnd);
    for (const q of R3.world) R3.free(q); R3.world = R3.split(b.data());
    // collision lookup in 60-unit squares
    const K = this.K = Math.ceil(2 * HALF / 60) + 4; this.grid = Array.from({ length: K * K }, () => []); const g = v => clamp(Math.floor((v + HALF) / 60) + 2, 0, K - 1);
    this.solids.forEach(s => { for (let z = g(s.z0 - 8); z <= g(s.z1 + 8); z++) for (let x = g(s.x0 - 8); x <= g(s.x1 + 8); x++) this.grid[z * K + x].push(s); });
    Nav.build();
  },
  /** What the player sees where the arena ends. */
  edge(b, raw, M, rnd, W) {
    const L = HALF - 20, side = f => { for (const [ax, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) f(ax, s, (u, v, y = 0) => ax ? [s * (L + v), y, u] : [u, y, s * (L + v)]); };
    if (M.edge === 'quay') side((ax, s, at) => { for (let u = -L; u < L; u += 40) { const p = at(u + 20, 8), c = hex('#a9a69c'); raw.call(b, p[0], 9, p[2], ax ? 7 : 19.4, 9, ax ? 19.4 : 7, c, M_CONC); raw.call(b, p[0], 19, p[2], ax ? 4 : 19.4, 2, ax ? 19.4 : 4, hex('#e0a92c'), M_HAZ); } for (let u = -L; u <= L; u += 40) { const p = at(u, 8); raw.call(b, p[0], 40, p[2], 1, 21, 1, [.35, .37, .4], M_PLAIN); } for (const y of [32, 46, 60]) { const p = at(0, 8); raw.call(b, p[0], y, p[2], ax ? .5 : L, .5, ax ? L : .5, [.4, .42, .45], M_PLAIN); } });
    else if (M.edge === 'parapet') side((ax, s, at) => { const p = at(0, 6), c = hex('#8c7a70'); raw.call(b, p[0], 12, p[2], ax ? 6 : L + 12, 12, ax ? L + 12 : 6, c, M_STONE); raw.call(b, p[0], 25, p[2], ax ? 7.4 : L + 13, 1.4, ax ? L + 13 : 7.4, hex('#b0aba4'), M_PLAIN); for (let u = -L; u <= L; u += 60) { const q = at(u, 6); raw.call(b, q[0], 40, q[2], .8, 15, .8, [.3, .32, .35], M_PLAIN); } for (const y of [36, 45, 54]) raw.call(b, p[0], y, p[2], ax ? .5 : L, .5, ax ? L : .5, [.36, .38, .41], M_PLAIN); });
    else if (M.edge === 'cliff') side((ax, s, at) => { for (let u = -L - 60; u < L + 60; u += 52) { const h = 90 + rnd() * 90, p = at(u + rnd() * 20, 44 + rnd() * 20), c = shade(hex('#8794a0'), .85 + rnd() * .25); b.cone(p[0], -8, p[2], 62, h, 6, c, M_STONE, 24 + rnd() * 14); b.cone(p[0], h - 12, p[2], 32, 16, 6, hex('#eef4f8'), M_PLAIN, 12); } const p = at(0, 5); raw.call(b, p[0], 14, p[2], ax ? 5 : L, 14, ax ? L : 5, hex('#8b949b'), M_CONC); raw.call(b, p[0], 29, p[2], ax ? 4.6 : L, 1, ax ? L : 4.6, hex('#eef4f8'), M_PLAIN); });
    else if (M.edge !== 'mill') side((ax, s, at) => { for (let u = -L; u < L; u += 40) { const h = 44 + rnd() * 52 + (rnd() < .2 ? 40 : 0), p = at(u + 20, 14), c = shade(hex('#caa674'), .9 + rnd() * .18); raw.call(b, p[0], h / 2, p[2], ax ? 13 : 20, h / 2, ax ? 20 : 13, c, M_STONE); if (rnd() < .5) raw.call(b, p[0], h + 5, p[2], ax ? 8 : 8, 5, ax ? 8 : 8, shade(c, .94), M_STONE); } });
  },
  /** Scenery outside the walls. Never reached, only seen. */
  far(b, raw, M, rnd) {
    const ring = (n, r0, r1, f) => { for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.7) / n * TAU, r = lerp(r0, r1, rnd()); f(Math.cos(a) * r, Math.sin(a) * r, i, a); } }, gc = hex(R3.T.ground), y = M.drop ? -300 : -1.5;
    const sea = M.theme === 'port'; for (const [x, z, w, d] of [[0, -2600, 4300, 2010], [0, 2600, 4300, 2010], [-2445, 0, 1855, 600], [2445, 0, 1855, 600]]) b.ground([x - w, y, z - d], [x + w, y, z - d], [x + w, y, z + d], [x - w, y, z + d], sea ? hex('#3c6a80') : gc, sea ? M_WATER : M_GROUND, [0, 1, 0]);
    if (sea) {
      ring(15, 2700, 3700, (x, z) => b.blob(x, -40, z, 420 + rnd() * 260, 150 + rnd() * 170, hex('#7f93a0'), rnd, .18, 9, M_PLAIN));
      for (const [x, z, a] of [[-1250, 500, .4], [1400, -300, 1.8], [500, 1500, 2.9]]) { b.at(x, 0, z, a); const c = hex('#2f4a63'); b.beam([-230, 14, 0], [250, 14, 0], 30, 42, c, M_PLAIN, .7); for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) { const n = 1 + Math.floor(rnd() * 3); raw.call(b, -110 + k * 36, 44 + n * 13, -26 + j * 26, 16.5, n * 13, 12.4, hex(PAINT_COLS[Math.floor(rnd() * 5)]), M_PLAIN); } raw.call(b, -185, 80, 0, 22, 44, 34, hex('#e4e0d6'), M_PLAIN); b.at(0, 0, 0); }
      for (const [x, z, a] of [[-900, -900, .8], [1000, 950, 2.4], [-980, 1050, 4]]) { b.at(x, 0, z, a); const c = hex('#c98a22'); for (const s of [-50, 50]) for (const t of [-34, 34]) b.beam([s, -4, t], [s * .8, 230, t], 5, 5, c, M_PLAIN); b.beam([-120, 236, 0], [250, 236, 0], 8, 20, c, M_PLAIN); b.beam([0, 236, 0], [0, 320, 0], 5, 5, c, M_PLAIN); b.beam([0, 318, 0], [240, 246, 0], 1.6, 1.6, c, M_PLAIN); b.at(0, 0, 0); }
    } else if (M.theme === 'ruin') {
      ring(26, 1200, 3000, (x, z) => b.blob(x, -30, z, 260 + rnd() * 340, 50 + rnd() * 90, shade(hex('#d8ae72'), .92 + rnd() * .12), rnd, .1, 11, M_PLAIN)); ring(13, 2000, 3300, (x, z) => { let r = 170 + rnd() * 190, h = 0; for (let k = 0; k < 4; k++) { const q = 70 + rnd() * 80; b.cone(x, h, z, r, q, 9, shade(hex(k & 1 ? '#c58a55' : '#b67b49'), .9 + rnd() * .2), M_PLAIN, r * .88); h += q; r *= .82; } }); ring(34, 690, 960, (x, z, i) => { if (Math.abs(x) < 660 && Math.abs(z) < 660) return; World.palm(b, x, z, 60 + rnd() * 40, i * 2.1); });
    } else if (M.theme === 'forge') {
      ring(18, 700, 1700, (x, z, i) => { const h = 220 + rnd() * 330, c = shade(hex(i % 3 ? '#7a726a' : '#8a5f4a'), .85 + rnd() * .2); if (i % 3) b.cyl([x, 0, z], [x, h, z], 26 + rnd() * 16, c, M_PLAIN, 16, 14); else raw.call(b, x, h * .35, z, 90, h * .35, 60, c, M_CORR); });
    } else if (M.theme === 'snow') {
      ring(22, 1900, 3100, (x, z) => { const h = 460 + rnd() * 760, r = 420 + rnd() * 280; b.cone(x, -10, z, r, h * .56, 8, shade(hex('#7e8f9f'), .92 + rnd() * .15), M_PLAIN, r * .45); b.cone(x, h * .56 - 12, z, r * .46, h * .46, 8, hex('#f0f5f9'), M_PLAIN, 6); });
      ring(80, 760, 1500, (x, z) => { if (Math.abs(x) < 720 && Math.abs(z) < 720) return; const h = .9 + rnd() * .7; b.cyl([x, -2, z], [x, 16 * h, z], 4, hex('#5a4636'), M_PLAIN, 3, 6); for (let k = 0; k < 4; k++) { b.cone(x, (10 + k * 22) * h, z, (34 - k * 7.5) * h, 34 * h, 7, shade(hex('#33564a'), .84 + k * .1), M_PLAIN); b.cone(x, (25 + k * 22) * h, z, (19 - k * 4.4) * h, 19.6 * h, 7, hex('#e6eef3'), M_PLAIN); } });
    } else ring(74, 760, 2900, (x, z, i, a) => { const w = 54 + rnd() * 70, d = 54 + rnd() * 70, h = 40 + rnd() * (i % 5 ? 330 : 700), c = shade(hex(pick0(rnd, ['#4a5266', '#5a5058', '#3f4a5e', '#665a58'])), .85 + rnd() * .3); if (Math.abs(x) < 640 + w && Math.abs(z) < 640 + d) return; raw.call(b, x, h / 2 - 150, z, w, h / 2 + 150, d, c, M_WIN); raw.call(b, x, h + 2, z, w + 2, 3, d + 2, shade(c, .8), M_PLAIN); if (i % 3 === 0) { raw.call(b, x, h + 24, z, w * .5, 22, d * .5, c, M_WIN); b.beam([x, h + 40, z], [x, h + 110, z], 1.6, 1.6, [.25, .26, .3], M_PLAIN, .4); raw.call(b, x, h + 111, z, 2, 2, 2, [1, .16, .1], M_GLOW); } });
  },
  near(x, z) { const K = this.K; return this.grid[clamp(Math.floor((z + HALF) / 60) + 2, 0, K - 1) * K + clamp(Math.floor((x + HALF) / 60) + 2, 0, K - 1)]; },
  isHole(x, z) { const i = Math.floor((x + HALF) / CS), j = Math.floor((z + HALF) / CS); return i >= 0 && j >= 0 && i < GN && j < GN && !!this.hole[j * GN + i]; },
  top(s, x, z) { if (s.ax < 0) return s.y1; const u = s.ax ? (z - s.z0) / (s.z1 - s.z0) : (x - s.x0) / (s.x1 - s.x0); return lerp(s.ha, s.hb, clamp(u, 0, 1)); },
  /** Highest standable surface under a round foot of radius r, no more than one step above y. */
  ground(x, z, y, r) { let h = this.isHole(x, z) ? -400 : 0; for (const s of this.near(x, z)) if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) { const t = this.top(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)); if (t <= y + STEP && t > h) h = t; } return h; },
  /** Move a body (feet at y) by its velocity: slides along walls, steps up small ledges, bumps its head on roofs. */
  move(o, dt, r, tall) {
    o.x += o.vx * dt; o.z += o.vz * dt; o.wall = false;
    for (let pass = 0; pass < 2; pass++) for (const s of this.near(o.x, o.z)) { const cx = clamp(o.x, s.x0, s.x1), cz = clamp(o.z, s.z0, s.z1), dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r || s.y0 >= o.y + tall - .05 || this.top(s, cx, cz) <= o.y + STEP) continue;
      let nx, nz, k; if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; k = r - d; } else { const a = o.x - s.x0, b = s.x1 - o.x, c = o.z - s.z0, e = s.z1 - o.z, q = Math.min(a, b, c, e); nx = q === a ? -1 : q === b ? 1 : 0; nz = nx ? 0 : q === c ? -1 : 1; k = q + r; }
      o.x += nx * k; o.z += nz * k; const v = o.vx * nx + o.vz * nz; if (v < 0) { o.vx -= v * nx; o.vz -= v * nz; } o.wall = true; o.wnx = nx; o.wnz = nz; }
    const was = o.y, g = this.ground(o.x, o.z, o.y, r * 0.6); o.y += o.vy * dt; o.gy = g;
    if (o.vy > 0) for (const s of this.near(o.x, o.z)) if (s.y0 > 0 && was + tall <= s.y0 + .05 && o.y + tall > s.y0 && o.x > s.x0 - r && o.x < s.x1 + r && o.z > s.z0 - r && o.z < s.z1 + r) { o.y = s.y0 - tall; o.vy = 0; }
    if (o.vy <= 0 && (o.y <= g || (o.on && was - g < 9 && g > -300))) { o.land = o.on ? 0 : -o.vy; o.y = g; o.vy = 0; o.on = true; } else { o.on = false; o.land = 0; }
  },
  hitN: [0, 1, 0],
  /** Distance along a ray to the first solid, or max. */
  ray(x, y, z, dx, dy, dz, max) {
    let best = max; const n = this.hitN; if (dy < 0) { const t = -y / dy; if (t > 0 && t < best && !this.isHole(x + dx * t, z + dz * t)) { best = t; n[0] = 0; n[1] = 1; n[2] = 0; } }
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    for (const s of this.solids) {
      let a = (s.x0 - x) * ix, b = (s.x1 - x) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b), ax = 0; a = (s.z0 - z) * iz; b = (s.z1 - z) * iz; const z0 = Math.min(a, b), z1 = Math.max(a, b); if (z0 > t0) { t0 = z0; ax = 2; } if (z1 < t1) t1 = z1; if (t1 < 0 || t0 > t1 || t0 > best) continue;
      a = (s.y0 - y) * iy; b = (s.y1 - y) * iy; const y0 = Math.min(a, b), y1 = Math.max(a, b); if (y0 > t0) { t0 = y0; ax = 1; } if (y1 < t1) t1 = y1; if (t1 < 0 || t0 > t1) continue;
      if (s.ax >= 0) { const L = s.ax ? s.z1 - s.z0 : s.x1 - s.x0, k = (s.hb - s.ha) / L, p = y - s.ha - k * (s.ax ? z - s.z0 : x - s.x0), q = dy - k * (s.ax ? dz : dx); if (Math.abs(q) < 1e-9) { if (p > 0) continue; } else { const t = -p / q; if (q < 0) { if (t > t0) { t0 = t; ax = 3; } } else if (t < t1) t1 = t; } if (t0 > t1 || t1 < 0) continue; }
      if (t0 < 0 || t0 >= best) { if (t0 < 0 && t1 > 0) return 0; continue; } best = t0; n[0] = ax === 0 ? -Math.sign(dx) : 0; n[1] = ax === 1 ? -Math.sign(dy) : ax === 3 ? 1 : 0; n[2] = ax === 2 ? -Math.sign(dz) : 0;
    }
    return best;
  },
  clear(x, y, z, X, Y, Z) { const dx = X - x, dy = Y - y, dz = Z - z, d = Math.hypot(dx, dy, dz) || 1; return this.ray(x, y, z, dx / d, dy / d, dz / d, d) >= d - 0.01; }
};
const restoreWorld = () => { makeArt(); if (World.map) World.load(World.map); };

/* ---------- finding the way: a flow field per goal, walked one cell at a time ---------- */
const Nav = {
  q: new Int32Array(GN * GN * 8), cost: new Float32Array(GN * GN), inq: new Uint8Array(GN * GN), open: [],
  cell(x, z) { return clamp(Math.floor((z + HALF) / CS), 0, GN - 1) * GN + clamp(Math.floor((x + HALF) / CS), 0, GN - 1); },
  cx: c => (c % GN + 0.5) * CS - HALF, cz: c => (Math.floor(c / GN) + 0.5) * CS - HALF,
  build() {
    const h = World.h; for (let c = 0; c < GN * GN; c++) { if (World.hole[c]) { h[c] = -400; continue; } const x = this.cx(c), z = this.cz(c); let y = 0; for (let k = 0; k < 4; k++) for (const s of World.near(x, z)) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) { const t = World.top(s, x, z); if (s.y0 <= y + 30 && t > y) y = t; } h[c] = y; }
    const f = new Int16Array(GN * GN), M = World.map; this.flow(M.start[1] * GN + M.start[0], f); this.open = []; for (let c = 0; c < f.length; c++) if (f[c] >= 0) this.open.push(c);
  },
  /** Extra cost of stepping from cell a to its neighbour b, or -1 if impossible. Up to 62 units can be jumped. */
  step(a, b) { const h = World.h, d = h[b] - h[a]; return h[b] < -300 || d > 56 || d < -170 ? -1 : d > 12 ? 40 : d < -14 ? 6 : 0; },
  /** Fill out[cell] with the next cell on the way to goal (-1: no way). */
  flow(goal, out) {
    out.fill(-1); const { q, cost, inq } = this, h = World.h, n = q.length; cost.fill(1e9); inq.fill(0); let a = 0, b = 0; if (h[goal] < -300) return; q[b++] = goal; cost[goal] = 0; out[goal] = goal;
    while (a !== b) { const c = q[a]; a = (a + 1) % n; inq[c] = 0; const x = c % GN, z = (c - x) / GN, k = cost[c];
      for (let i = 0; i < 8; i++) { const dx = NX[i], dz = NZ[i], X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= GN || Z >= GN) continue; const m = Z * GN + X, s = this.step(m, c); if (s < 0) continue;
        if (dx && dz) { if (s) continue; const p = z * GN + X, r = Z * GN + x; if (Math.abs(h[p] - h[m]) > 12 || Math.abs(h[r] - h[m]) > 12 || Math.abs(h[p] - h[c]) > 12 || Math.abs(h[r] - h[c]) > 12) continue; }
        const t = k + (dx && dz ? 14 : 10) + s; if (t < cost[m]) { cost[m] = t; out[m] = c; if (!inq[m]) { inq[m] = 1; q[b] = m; b = (b + 1) % n; } } } }
  },
  /** Can something walk straight from a to b without a wall, ledge or gap? */
  straight(x, z, X, Z) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / 9); let p = this.cell(x, z); for (let i = 1; i <= n; i++) { const c = this.cell(lerp(x, X, i / n), lerp(z, Z, i / n)); if (c !== p && Math.abs(World.h[c] - World.h[p]) > 12) return false; p = c; } return true; }
};
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NZ = [0, 0, 1, -1, 1, -1, 1, -1];
