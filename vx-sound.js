/* VergentX sound. Every engine is built from its own firing strokes: the right number of cylinders, firing order and exhaust
   for each ride, recorded once into short loops at three engine speeds. While driving, the loops are pitched and blended by
   RPM and throttle, so a race costs a handful of buffer players and no per-sample work. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, CL = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
  const even = n => Array.from({ length: n }, (_, i) => i / n);
  // fire: strokes as fractions of one full cycle; cyc: crank turns per cycle; amp: how unequal the strokes sound (the burble)
  // pipe: exhaust resonances [Hz, ring in ms, level]; hiss: combustion noise; gears: top of each gear as a share of top speed
  const E = {
    single: { fire: [0], cyc: 2, amp: [1], pipe: [[92, 26, 1], [186, 15, .8], [410, 8, .55], [1150, 3, .3]], hiss: .34, idle: 1900, red: 12800, gears: [.26, .44, .62, .81, 1.02], lug: .34, pop: .5 },
    thumper: { fire: [0], cyc: 2, amp: [1], pipe: [[70, 32, 1], [148, 20, .85], [330, 10, .5], [900, 3.4, .24]], hiss: .30, idle: 1600, red: 10800, gears: [.27, .46, .64, .82, 1.02], lug: .36, pop: .55 },
    stroke2: { fire: [0], cyc: 1, amp: [1], pipe: [[165, 13, .7], [520, 9, 1], [1240, 5, .6], [2600, 2, .25]], hiss: .30, idle: 1700, red: 10600, gears: [.25, .42, .6, .8, 1.02], lug: .4, pop: .25 },
    v4: { fire: [0, .125, .5, .625], cyc: 2, amp: [1, .8, .94, .76], pipe: [[130, 14, .9], [340, 9, .9], [980, 4, .5], [2300, 2, .2]], hiss: .22, idle: 1800, red: 14500, gears: [.38, .53, .66, .79, .9, 1.02], lug: .45, pop: .4 },
    triple: { fire: [0], cyc: 2, amp: [1], pipe: [[104, 22, 1], [230, 13, .85], [560, 7, .6], [1500, 3, .3]], hiss: .32, idle: 1900, red: 12000, gears: [.3, .47, .63, .81, 1.02], lug: .38, pop: .6 },
    v8: { fire: even(8), cyc: 2, amp: [1, .62, .9, .98, .55, .94, .66, .84], pipe: [[58, 34, 1], [122, 22, .95], [275, 11, .55], [820, 4, .2]], hiss: .2, idle: 750, red: 6600, gears: [.22, .36, .52, .7, .86, 1.03], lug: .4, pop: .6 },
    hemi: { fire: even(8), cyc: 2, amp: [1, .5, .92, 1, .46, .96, .56, .8], pipe: [[48, 42, 1], [104, 27, 1], [230, 13, .5], [640, 5, .16]], hiss: .2, idle: 700, red: 6400, gears: [.2, .33, .47, .64, .82, 1.03], lug: .4, pop: .5, whine: .05 },
    i6: { fire: even(6), cyc: 2, amp: [1, .9, .96, .88, .98, .92], pipe: [[84, 22, .9], [215, 14, 1], [560, 7, .5], [1500, 3, .2]], hiss: .2, idle: 950, red: 8000, gears: [.22, .37, .54, .72, .87, 1.03], lug: .42, pop: .7, turbo: 1 },
    rotary: { fire: even(4), cyc: 2, amp: [1, .84, .97, .8], pipe: [[118, 16, .7], [390, 10, 1], [930, 6, .7], [2100, 2.4, .3]], hiss: .3, idle: 1050, red: 8600, gears: [.27, .45, .65, .84, 1.03], lug: .44, pop: .9, turbo: .8 },
    v12: { fire: even(12), cyc: 2, amp: [1, .93, .97, .9, .99, .94, .96, .91, 1, .92, .98, .9], pipe: [[110, 14, .7], [330, 10, 1], [880, 6, .7], [2200, 2.6, .3]], hiss: .16, idle: 1000, red: 9400, gears: [.24, .36, .49, .62, .74, .87, 1.03], lug: .46, pop: .7 },
    w16: { fire: even(16), cyc: 2, amp: [1, .7, .92, .76, .98, .72, .9, .8, 1, .68, .94, .74, .96, .75, .9, .82], pipe: [[52, 34, 1], [140, 20, .9], [340, 9, .45], [900, 4, .16]], hiss: .24, idle: 850, red: 6800, gears: [.2, .32, .45, .58, .72, .86, 1.03], lug: .44, pop: .4, turbo: 1.4 },
    flatv8: { fire: even(8), cyc: 2, amp: [1, .94, .97, .92, 1, .93, .98, .91], pipe: [[96, 18, .8], [270, 12, 1], [740, 6, .6], [1900, 2.6, .25]], hiss: .2, idle: 1050, red: 8500, gears: [.22, .34, .47, .6, .73, .87, 1.03], lug: .46, pop: .8, turbo: 1.2 },
    i4: { fire: even(4), cyc: 2, amp: [1, .9, .97, .86], pipe: [[106, 17, .8], [300, 10, 1], [820, 5, .6], [1900, 2.4, .28]], hiss: .26, idle: 900, red: 7700, gears: [.28, .46, .66, .84, 1.03], lug: .42, pop: .5 },
    i4bike: { fire: even(4), cyc: 2, amp: [1, .93, .98, .9], pipe: [[150, 12, .8], [420, 7, 1], [1150, 4, .6], [2700, 2, .25]], hiss: .2, idle: 1500, red: 14500, gears: [.38, .53, .67, .8, .91, 1.02], lug: .42, pop: .4 },
    nav8: { fire: even(8), cyc: 2, amp: [1, .9, .96, .88, .98, .91, .95, .87], pipe: [[88, 20, .8], [246, 13, 1], [690, 6, .6], [1800, 2.6, .28]], hiss: .2, idle: 1000, red: 8400, gears: [.22, .36, .51, .67, .84, 1.03], lug: .45, pop: .55 },
    blown: { fire: even(8), cyc: 2, amp: [1, .58, .92, .98, .52, .95, .62, .84], pipe: [[52, 38, 1], [114, 25, 1], [250, 12, .55], [720, 5, .2]], hiss: .22, idle: 720, red: 6600, gears: [.2, .32, .46, .61, .78, 1.03], lug: .4, pop: .75, whine: .11 },
    motor: { electric: true, idle: 0, red: 14000, gears: [1.05], lug: 0, pop: 0 }
  };
  const OF = { viper: 'single', ridge: 'thumper', nomad: 'thumper', bee: 'i4bike', stroker: 'stroke2', volt: 'motor', mx: 'v4', rx7: 'rotary', challenger: 'hemi', corvette: 'v8', vetted: 'v8', gtr: 'i6', ae86: 'i4', charger: 'hemi', camaro: 'blown', f40: 'flatv8', m3: 'nav8', m4: 'i6', urus: 'v8', c8: 'v12', svj: 'v12', gt: 'w16', lvn: 'w16', divo: 'w16', veyron: 'w16', supra: 'i6', c12: 'v12', huracan: 'v12', sesto: 'v12', countach: 'v12', centenario: 'v12', veneno: 'v12', zonda: 'v12', gemera: 'flatv8', regera: 'flatv8', one1: 'flatv8', agera: 'flatv8', tuatara: 'flatv8', venom: 'v8', db5: 'i6', etype: 'i6', turbo: 'i6', nsx: 'nav8', r34: 'i6', cayman: 'i6', lp500: 'v12', r8: 'nav8', xj220: 'flatv8', viperacr: 'blown', gt3rs: 'nav8', db11: 'v12', amggt: 'v8', m570: 'flatv8', turbos: 'i6', taycan: 'motor', p720: 'flatv8', pulse: 'flatv8' };
  const LAYERS = [.22, .52, .88], cache = {};

  /** Record one engine at a steady speed as a seamless loop: each stroke is a thump ringing through the exhaust, plus a puff of noise. */
  function record(ctx, e, rpm, load) {
    const sr = ctx.sampleRate, one = 60 / rpm * e.cyc, cycles = Math.max(4, Math.round(.55 / one)), n = Math.round(one * cycles * sr), out = new Float32Array(n);
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
    const tail = Math.min(n, Math.round(sr * .16)), per = one / e.fire.length, choke = CL(per / .012, .35, 1); // strokes closer together ring for less time
    for (let c = 0; c < cycles; c++) e.fire.forEach((at, k) => {
      const start = Math.round((c + at + rnd() * .0045 / e.fire.length) * one * sr), a = e.amp[k] * (1 + rnd() * (load ? .07 : .16)) * (load ? 1 : .62), ph = rnd() * .25;
      for (const [f, ms, lv] of e.pipe) { const w = TAU * f * (1 + rnd() * .012) / sr, d = Math.exp(-1 / (ms * choke * .001 * sr)), L = lv * a * (f > 300 && !load ? .4 : 1); let v = L; for (let i = 0; i < tail && v > .0006; i++, v *= d) out[(start + i + n) % n] += Math.sin(w * i + ph) * v * Math.min(1, i / 9); }
      let v = e.hiss * a * (load ? 1 : .5), lp = 0; const d = Math.exp(-1 / (.0052 * choke * sr)); for (let i = 0; i < tail && v > .0006; i++, v *= d) { lp += (rnd() - lp) * .34; out[(start + i + n) % n] += lp * v * 2.2; }
    });
    let mean = 0, pow = 0; for (const x of out) mean += x; mean /= n; for (let i = 0; i < n; i++) { out[i] -= mean; pow += out[i] * out[i]; }
    const g = .30 / Math.sqrt(pow / n), b = ctx.createBuffer(1, n, sr), ch = b.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = Math.tanh(out[i] * g * (load ? 1.7 : 1.2)) / (load ? 1.35 : 1.15);
    return { b, rpm };
  }
  function electric(ctx) { // two motor tones and gear mesh, one loop
    const sr = ctx.sampleRate, n = sr, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / n * TAU; d[i] = .30 * Math.sin(t * 120) + .16 * Math.sin(t * 240 + Math.sin(t * 20) * .3) + .13 * Math.sin(t * 720) + .07 * Math.sin(t * 1080 + Math.sin(t * 60) * .5) + .05 * Math.sin(t * 1440); } return { b, rpm: 6000 };
  }
  const take = (ctx, key, i, load) => { const k = key + i + load; if (cache[k]) return cache[k]; const e = E[key]; return cache[k] = e.electric ? electric(ctx) : record(ctx, e, mix(e.idle, e.red, LAYERS[i]), load); };

  /** Gearbox and flywheel: turns road speed and throttle into engine speed. */
  class Drive {
    constructor() { this.key = ''; }
    fit(key) { if (this.key === key) return false; this.key = key; this.e = E[key]; this.gear = 0; this.rpm = this.e.idle; this.cut = 0; this.load = 0; this.spool = 0; this.shift = 0; return true; }
    step(c, dt) {
      const e = this.e, r = Math.abs(c.fwd) / c.spec.maxSpeed, gas = c.air > 0 && !e.electric ? c.inp.throttle * .9 : c.inp.throttle, Q = e.gears; this.shift = 0;
      if (this.cut > 0) this.cut -= dt;
      else if (this.gear < Q.length - 1 && r > Q[this.gear] * (gas > .5 ? .985 : .84)) { this.gear++; this.cut = .11; this.shift = 1; }
      else if (this.gear > 0 && r < Q[this.gear - 1] * (gas > .5 ? .80 : .66)) { this.gear--; this.cut = .07; this.shift = -1; }
      const lock = e.idle * .6 + (e.red - e.idle * .6) * r / Q[this.gear]; // engine speed when the clutch is home
      let want = this.gear === 0 ? Math.max(lock, mix(e.idle, e.red * e.lug, gas)) : lock;
      if (c.air > 0) want = mix(want, e.red * 1.0, gas * .75); else if (c.loose > .2) want += (e.red - want) * .22 * c.loose * gas; // wheels off the ground or spinning
      if (G.phase === 'count') want = mix(e.idle, e.red * .74, gas); // blipping on the grid
      want = CL(want, e.idle, e.red * (c.boost > 0 ? 1.04 : 1));
      this.rpm += (want - this.rpm) * (1 - Math.exp(-dt * (this.cut > 0 ? 22 : want > this.rpm ? 13 : 8)));
      if (this.rpm > e.red * .985 && gas > .5 && !e.electric) this.rpm -= e.red * .035 * Math.random(); // rev limiter
      const L = this.cut > 0 ? .08 : gas; this.load += (L - this.load) * (1 - Math.exp(-dt * (L > this.load ? 20 : 11)));
      this.spool += ((gas * CL((this.rpm - e.idle) / (e.red - e.idle) * 1.4, 0, 1)) - this.spool) * (1 - Math.exp(-dt * (gas > this.spool ? 2.2 : 6)));
    }
  }
  /** One engine you can hear: up to three speed loops, each with an on-throttle and an off-throttle take. */
  class Voice {
    constructor(S, layers) { const c = S.ctx, g = v => { const n = c.createGain(); n.gain.value = v; return n; }; this.S = S; this.layers = layers; this.src = [];
      this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.Q.value = .5; this.body = c.createBiquadFilter(); this.body.type = 'lowshelf'; this.body.frequency.value = 130; this.body.gain.value = 5; this.out = g(0);
      this.pan = c.createStereoPanner ? c.createStereoPanner() : null; this.tone.connect(this.body); this.body.connect(this.out); if (this.pan) { this.out.connect(this.pan); this.pan.connect(S.eng); } else this.out.connect(S.eng); this.drive = new Drive(); }
    fit(key) { if (!this.drive.fit(key)) return; const c = this.S.ctx; for (const s of this.src) { s.g.gain.setTargetAtTime(0, c.currentTime, .02); s.n.stop(c.currentTime + .15); }
      this.src = []; const e = E[key], add = (i, load) => { const t = take(c, key, i, load), n = c.createBufferSource(), a = c.createGain(); a.gain.value = 0; n.buffer = t.b; n.loop = true; n.connect(a); a.connect(this.tone); n.start(0, Math.random() * t.b.duration); this.src.push({ n, g: a, i, load, rpm: t.rpm }); };
      if (e.electric) add(0, 1); else for (const i of this.layers) for (const load of this.layers.length > 1 ? [0, 1] : [1]) add(i, load); }
    update(c, dt, vol, pan, pitch) {
      const S = this.S, d = this.drive, e = d.e, k = (d.rpm - e.idle) / (e.red - e.idle), L = d.load, one = this.layers.length === 1;
      for (const s of this.src) { S.set(s.n.playbackRate, CL(d.rpm / s.rpm * pitch, .08, 4), .018); if (e.electric) { S.set(s.g.gain, .25 + .75 * L, .03); continue; }
        let w = 1; if (!one) { const a = LAYERS[s.i], lo = LAYERS[s.i - 1], hi = LAYERS[s.i + 1]; w = k < a ? (lo === undefined ? 1 : CL((k - lo) / (a - lo), 0, 1)) : hi === undefined ? 1 : CL((hi - k) / (hi - a), 0, 1); w = Math.sin(w * Math.PI / 2) * (s.load ? Math.sin(L * Math.PI / 2) : Math.cos(L * Math.PI / 2) * .8); } S.set(s.g.gain, w, .025); }
      S.set(this.tone.frequency, e.electric ? 2200 + k * 5200 : 620 + k * 3400 + L * 3600, .04);
      S.set(this.out.gain, vol * (e.electric ? .05 + .30 * k + .16 * L : .40 + .24 * k + .36 * L), .03); if (this.pan) S.set(this.pan.pan, pan, .06);
    }
    hush() { this.S.set(this.out.gain, 0, .05); }
  }

  Object.assign(Sound, {
    start() {
      if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try {
        const c = this.ctx = new AC(), g = v => { const n = c.createGain(); n.gain.value = v; return n; };
        const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18; comp.connect(c.destination); this.master = g(0); this.master.connect(comp);
        const len = c.sampleRate * 2, noise = c.createBuffer(1, len, c.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noise = noise;
        const grit = c.createBuffer(1, len, c.sampleRate), q = grit.getChannelData(0); let v = 0; for (let i = 0; i < len; i++) { if (Math.random() < .0016) v = .4 + Math.random() * .6; v *= .985; q[i] = (Math.random() * 2 - 1) * (v + .07); } // stones and clods hitting the guards
        const loop = (buf, type, f, Q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; const a = g(0); s.connect(b); b.connect(a); a.connect(this.master); s.start(0, Math.random()); return { b, a, s }; };
        this.road = loop(noise, 'lowpass', 220, .4); this.screech = loop(noise, 'bandpass', 1050, 7); this.scrub = loop(noise, 'bandpass', 2100, 3.5); this.rumble = loop(noise, 'lowpass', 240, .8); this.gravel = loop(grit, 'bandpass', 1500, .5);
        this.wind = loop(noise, 'bandpass', 560, .5); this.jet = loop(noise, 'bandpass', 1500, .9); this.air = loop(noise, 'bandpass', 420, .35);
        this.eng = g(.62); this.eng.connect(this.master); this.whistle = c.createOscillator(); this.whistle.type = 'sine'; this.whistleG = g(0); this.whistle.connect(this.whistleG); this.whistleG.connect(this.master); this.whistle.start();
        this.mine = new Voice(this, [0, 1, 2]); this.near = new Voice(this, [1]); this.last = 0; this.volume();
      } catch (e) { console.warn('Sound is off:', e); this.ctx = null; }
    },
    burst(f, dur, vol, type = 'bandpass', q = 1, f2 = f) { const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b); b.connect(a); a.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + .02); },
    chirp() { const f = 2600 + Math.random() * 1500, n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * .1), i * .13, .08, 'sine', .012, f * 1.25); },
    update(c, live) {
      if (!this.ctx) return; const now = this.ctx.currentTime, dt = CL(now - this.last, 0, .1); this.last = now;
      if (!live || !c) { if (this.quiet) return; this.quiet = true; this.mine.hush(); this.near.hush(); this.set(this.whistleG.gain, 0); for (const l of [this.road, this.screech, this.scrub, this.rumble, this.gravel, this.wind, this.jet, this.air]) this.set(l.a.gain, 0, .05); return; }
      this.quiet = false; const id = CONFIG.vehicles[c.veh].id, M = this.mine, D = M.drive, v = Math.abs(c.fwd), r = v / c.spec.maxSpeed;
      M.fit(OF[id] || 'v8'); const was = D.load; D.step(c, dt); M.update(c, dt, 1, 0, 1); const e = D.e, k = (D.rpm - e.idle) / (e.red - e.idle);
      if (D.shift && !e.electric) this.burst(c.spec.bike ? 1400 : 700, .05, .10, 'bandpass', 1.2, 300); // gear engaging
      if (e.turbo) { this.set(this.whistle.frequency, 1700 + D.spool * 5200, .06); this.set(this.whistleG.gain, D.spool * D.spool * .016 * e.turbo, .05); if (was > .6 && (D.shift > 0 || c.inp.throttle < .2) && D.spool > .45 && now - (this.bov || 0) > .5) { this.bov = now; this.burst(3400, .26, .10 * e.turbo, 'bandpass', .8, 900); } } else this.set(this.whistleG.gain, 0);
      if (e.pop && D.load < .25 && k > .42 && Math.random() < dt * 11 * e.pop) this.burst(240 + Math.random() * 420, .055, .14 + Math.random() * .24, 'lowpass', 2, 90); // crackle on the overrun
      // the closest rival, panned to where they are
      let best = null, bd = 420; for (const o of G.cars) if (o !== c && !o.ghost) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < bd) { bd = d; best = o; } }
      if (best) { this.near.fit(OF[CONFIG.vehicles[best.veh].id] || 'v8'); this.near.drive.step(best, dt); const dx = best.x - c.x, dy = best.y - c.y, a = c.a ?? c.h ?? 0, rel = Math.abs(best.fwd) - v; this.near.update(best, dt, .5 * Math.pow(1 - bd / 420, 1.6), CL((-Math.sin(a) * dx + Math.cos(a) * dy) / 160, -.8, .8), CL(1 + rel * .0002, .92, 1.08)); } else if (this.near.drive.e) this.near.hush();
      // tyres, surface and air
      const ground = c.air > 0 ? 0 : 1, grass = c.grass > .4, dirt = !!(G.trk && G.trk.dirt), loose = grass || dirt ? 1 : 0, slip = CL(Math.abs(c.slip) * 2.2 - .3, 0, 1) * CL((v - 80) / 140, 0, 1) * ground, brake = c.inp.brake * CL((v - 160) / 260, 0, 1) * ground, tyre = c.spec.bike ? .55 : 1;
      this.set(this.road.a.gain, ground * (1 - loose) * Math.min(1, v / 420) * .26); this.set(this.road.b.frequency, 150 + v * .9);
      this.set(this.screech.a.gain, loose ? 0 : (slip * .34 + brake * .07) * tyre); this.set(this.screech.b.frequency, (820 + slip * 330 + r * 160) * (c.spec.bike ? 1.25 : 1) * (1 + Math.random() * .04)); this.set(this.scrub.a.gain, loose ? 0 : slip * .10 * tyre);
      this.set(this.rumble.a.gain, loose * ground * Math.min(1, v / 260) * (.34 + slip * .34)); this.set(this.rumble.b.frequency, 130 + v * .5);
      this.set(this.gravel.a.gain, loose * ground * Math.min(1, v / 300) * (dirt && !grass ? .42 : .22) * (.55 + slip + c.inp.throttle * .3)); this.set(this.gravel.b.frequency, (grass ? 2600 : 1300) + v * 1.1);
      this.set(this.wind.a.gain, r * r * (c.spec.bike ? .24 : .13) * (ground ? 1 : 1.35)); this.set(this.wind.b.frequency, 380 + v * .9); this.set(this.jet.a.gain, c.boost > 0 ? .2 : 0, .07);
      const night = !!(R3.T && (R3.T.night || R3.T.flakes)); this.set(this.air.a.gain, .028 + .014 * Math.sin(now * .37) + .008 * Math.sin(now * .91), .4); // open air
      if (!night && !settings.reduced && v < 260 && Math.random() < dt * .22) this.chirp();
    }
  });
  VX.sound = { E, OF, record, Drive };
})();
