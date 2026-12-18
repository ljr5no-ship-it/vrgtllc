/* vx-feel.js - what makes driving feel fast: speed streaks and vignette, a gear readout,
   a kick on every upshift, exhaust pops when you lift, a whoosh and flash on boost,
   and controller rumble. Pure presentation: it never changes the physics. */
(() => {
'use strict';
const ELECTRIC = new Set(['volt', 'pulse']);
const css = `
#vxfx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
#vxvig{position:absolute;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(ellipse at 50% 55%,transparent 52%,rgba(2,4,14,.78) 100%);transition:opacity .25s}
#vxflash{position:absolute;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(ellipse at 50% 60%,rgba(255,230,140,.0) 30%,rgba(255,214,80,.35) 100%)}
#speedo .vx-gear{position:absolute;left:16px;top:12px;display:flex;flex-direction:column;align-items:center;font-size:10px;letter-spacing:.14em;font-weight:700;color:var(--tx2,#97a1c6);line-height:1}
#speedo .vx-gear b{font-size:30px;color:#fff;margin-top:4px;font-style:italic;letter-spacing:0}
#speedo .vx-rpm{display:flex;gap:2px;margin-top:6px}
#speedo .vx-rpm i{flex:1;height:5px;border-radius:1px;background:rgba(255,255,255,.12)}
#speedo .vx-rpm i.on{background:#f3f5fb}#speedo .vx-rpm i.on.hi{background:#ffd02e}#speedo .vx-rpm i.on.red{background:#ff4d5e}
#speedo{position:absolute}
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
const fx = Object.assign(document.createElement('canvas'), { id: 'vxfx' }), vig = Object.assign(document.createElement('div'), { id: 'vxvig' }), flash = Object.assign(document.createElement('div'), { id: 'vxflash' });
const view = document.getElementById('view'); view.after(fx, vig, flash);
const g2 = fx.getContext('2d');
const streaks = Array.from({ length: 46 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), s: 0.6 + Math.random() * 0.8 }));
let gearEl = null, rpmEl = null, lastGear = 0, lastGas = 0, wasBoost = false, popCool = 0, last = performance.now(), boostFlash = 0, shiftT = 0;

function hudBits() {
  const sp = document.getElementById('speedo'); if (!sp || gearEl) return;
  gearEl = document.createElement('div'); gearEl.className = 'vx-gear'; gearEl.innerHTML = 'GEAR<b>1</b>';
  rpmEl = document.createElement('div'); rpmEl.className = 'vx-rpm'; rpmEl.innerHTML = '<i></i>'.repeat(12);
  sp.append(gearEl); sp.insertBefore(rpmEl, document.getElementById('boost'));
}
function pop(n) {
  const S = Sound; if (!S.ctx || settings.muted) return; const c = S.ctx;
  for (let k = 0; k < n; k++) {
    const t = c.currentTime + k * (0.05 + Math.random() * 0.05), s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain();
    s.buffer = S.noise; f.type = 'bandpass'; f.frequency.value = 160 + Math.random() * 220; f.Q.value = 1.2;
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(0.55, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(f); f.connect(a); a.connect(S.master); s.start(t, Math.random()); s.stop(t + 0.09);
  }
}
function exhaust(c, n) {
  const ca = Math.cos(c.ra), sa = Math.sin(c.ra), tail = -c.spec.length * 0.5;
  for (let i = 0; i < n; i++) { const s = (i % 2 ? 1 : -1) * 4; Particles.spawn(c.rx + ca * tail - sa * s, c.rz + 3, c.ry + sa * tail + ca * s, c.vx * 0.8 - ca * 60, 6, c.vy * 0.8 - sa * 60, 0.08 + Math.random() * 0.06, 2.6, 0.4, FLAME, 0.95, 1, 0); }
}
function rumble(strong, weak, ms) {
  try { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of list) if (p && p.vibrationActuator && p.vibrationActuator.playEffect) p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); } catch (e) { /* no pad */ }
}
VX.rumble = rumble;

function step(dt) {
  const c = G.player, live = !UI.open && !G.paused && (G.phase === 'run' || G.phase === 'sand' || G.phase === 'count') && c;
  if (fx.width !== innerWidth || fx.height !== innerHeight) { fx.width = innerWidth; fx.height = innerHeight; }
  g2.clearRect(0, 0, fx.width, fx.height);
  if (!live) { vig.style.opacity = 0; flash.style.opacity = 0; return; }
  hudBits();
  const top = c.spec.maxSpeed, sp = Math.abs(c.fwd), r = sp / top, boost = c.boost > 0, calm = settings.reduced;
  // gears: the same five-gear map the engine sound uses
  const bike = c.spec.bike, gear = sp < 8 ? 1 : Math.min(5, Math.floor(Math.min(0.999, r) * 5) + 1), fr = Math.min(0.999, r) * 5 - (gear - 1);
  if (gearEl) { gearEl.lastChild.textContent = c.fwd < -5 ? 'R' : bike && ELECTRIC.has(CONFIG.vehicles[c.veh].id) ? 'E' : gear;
    const lit = Math.round(clamp(0.18 + fr * 0.82, 0, 1) * 12); [...rpmEl.children].forEach((i, k) => { i.className = k < lit ? 'on' + (k >= 10 ? ' red' : k >= 8 ? ' hi' : '') : ''; }); }
  if (gear > lastGear && lastGear && G.phase !== 'count' && !bike) { shiftT = 0.12; Sound.tone(70, 0, 0.06, 'square', 0.1, 45); if (!calm) R3.cam.shake = Math.min(1, R3.cam.shake + 0.08); rumble(0.25, 0.1, 60); }
  lastGear = gear; shiftT = Math.max(0, shiftT - dt);
  // lifting off at high revs: a few pops and a flicker of flame
  const gas = c.inp.throttle; popCool = Math.max(0, popCool - dt);
  if (lastGas > 0.5 && gas < 0.1 && fr > 0.45 && sp > 200 && !bike && !ELECTRIC.has(CONFIG.vehicles[c.veh].id) && popCool === 0) { const n = 2 + (Math.random() * 3 | 0); pop(n); exhaust(c, n * 2); popCool = 0.9; }
  lastGas = gas;
  // boost: whoosh, flash, rumble
  if (boost && !wasBoost) { boostFlash = 1; Sound.tone(180, 0, 0.35, 'sawtooth', 0.12, 900); rumble(0.5, 0.6, 220); }
  wasBoost = boost; boostFlash = Math.max(0, boostFlash - dt * 2.6);
  flash.style.opacity = calm ? 0 : (boostFlash * 0.9).toFixed(3);
  if (c.hit > 60) rumble(clamp(c.hit / 400, 0.2, 1), 0.3, 140); if (c.land > 120) rumble(clamp(c.land / 900, 0.2, 0.8), 0.2, 120); if (c.drifting && G.phase !== 'count') rumble(0, 0.12, 40);
  // speed streaks and vignette
  const k = calm ? 0 : clamp((r - 0.55) / 0.45, 0, 1) * 0.8 + (boost ? 0.5 : 0);
  vig.style.opacity = (Math.min(1, k) * 0.85).toFixed(3);
  if (k > 0.02) {
    const W = fx.width, H = fx.height, cx = W / 2, cy = H * 0.52, R0 = Math.hypot(W, H) * 0.5;
    g2.lineCap = 'round';
    for (const s of streaks) {
      s.r += dt * (1.6 + r * 2.2) * s.s; if (s.r > 1) { s.r = 0.25 + Math.random() * 0.2; s.a = Math.random() * Math.PI * 2; s.s = 0.6 + Math.random() * 0.8; }
      const ca = Math.cos(s.a), sa = Math.sin(s.a), r1 = R0 * s.r, len = R0 * (0.06 + 0.16 * k) * s.s, r2 = r1 + len;
      if (Math.abs(sa) * r1 < H * 0.12 && Math.abs(ca) * r1 < W * 0.18) continue; // keep the middle clear
      g2.strokeStyle = boost ? `rgba(255,222,120,${0.32 * k * s.r})` : `rgba(235,242,255,${0.26 * k * s.r})`; g2.lineWidth = 1 + 1.6 * s.s * k;
      g2.beginPath(); g2.moveTo(cx + ca * r1, cy + sa * r1 * 0.8); g2.lineTo(cx + ca * r2, cy + sa * r2 * 0.8); g2.stroke();
    }
  }
}
const render0 = R3.render;
R3.render = function () { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; try { step(dt); } catch (e) { console.error(e); } return render0.apply(this, arguments); };
})();
