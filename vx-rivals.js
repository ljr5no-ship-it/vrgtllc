/* vx-rivals.js - five rivals, five ways to drive.
   The name decides the style, in every solo race and every cup round, so you can learn who to pass where. */
(() => {
'use strict';
const STYLE = {
  Okafor: { tag: 'Blocker', note: 'Brakes late and closes the door', brain: { brake: 0.98, look: 0.14 }, block: true },
  Lindqvist: { tag: 'Steady', note: 'Never makes a mistake', brain: { wobble: 0, look: 0.16 }, calm: true },
  Moreau: { tag: 'Careful', note: 'Brakes early, quick through the bend', brain: { brake: 0.52, corner: 1.05, wobble: 2 } },
  Tanaka: { tag: 'Drifter', note: 'Slides the tight bends for boost', brain: { drift: { radius: 480, turn: 0.55, exit: 0.3, speed: 1.1 } } },
  Reyes: { tag: 'Wild', note: 'Fast until it goes wrong', brain: { corner: 1.03, brake: 0.95, wobble: 11 }, pace: 1.05, wild: true }
};
const styleOf = c => c && c !== G.player && !c.net ? STYLE[c.name] : null;
VX.rivalStyle = name => STYLE[name] || null;

/** Rebuild each driver's plan for the lap around their style, at the pace the grid already gave them. */
const _start = startSession;
startSession = function () { // eslint-disable-line no-global-assign
  const r = _start.apply(this, arguments);
  if (G.mode === 'race' && !G.duel && !(VX.cup && VX.cup.live)) { const names = Object.keys(STYLE).map((n, i) => [n, -i * 0.7 + Math.random() * 2.6]).sort((a, b) => b[1] - a[1]); let k = 0; for (const c of G.cars) if (c !== G.player && STYLE[c.name]) c.name = names[k++ % names.length][0]; } // a different grid each time, but the best stay near the front
  if (G.mode === 'race' && !G.duel) for (const c of G.cars) { const s = styleOf(c); if (!s || !c.brain) continue; const o = c.brain.opt; c.brain = makeBrain(G.trk, { ...o, ...s.brain, pace: (o.pace || 1) * (s.pace || 1) }, c.spec); c.brain.style = s; if (s.wild) c.brain.errIn = 5 + Math.random() * 6; }
  intro(); return r;
};
/** Blocker: when somebody is right behind, move across to where they are. */
const _drive = driveAI;
driveAI = function (c, trk, cars, n, dt) { // eslint-disable-line no-global-assign
  _drive.apply(this, arguments); const b = c.brain; if (!cars || !b || !b.style || !b.style.block || b.offWant || c.fwd < 160) return; let best = null, near = 150;
  for (let i = 0; i < n; i++) { const o = cars[i]; if (o === c) continue; let gap = c.s - o.s; if (gap < -trk.L / 2) gap += trk.L; else if (gap > trk.L / 2) gap -= trk.L; if (gap > 30 && gap < near && o.fwd > c.fwd - 30) { near = gap; best = o; } }
  if (best && Math.abs(trk.curv[c.si]) < 1 / 500) { const lim = trk.half * 0.55, to = clamp(best.dist * best.side, -lim, lim) - trk.lineOff[c.si]; b.off = approach(b.off, to, 105 * dt); } // only on the straights: in a bend they need the line themselves
};
const _mood = rivalMood;
rivalMood = function (cars) { // eslint-disable-line no-global-assign
  const was = cars.map(c => c.brain ? c.brain.errIn : 0); _mood.apply(this, arguments);
  cars.forEach((c, i) => { const b = c.brain, s = b && b.style; if (!s) return; if (s.calm) b.err = 0; else if (s.wild && b.errIn > was[i]) { b.errIn = 5 + Math.random() * 7; b.err = 0.4 + Math.random() * 0.5; } });
};

/* who you are up against, shown over the countdown */
const box = document.createElement('aside'); box.className = 'rv-list'; box.hidden = true; document.getElementById('hud').append(box); let gone = 0;
function intro() {
  clearTimeout(gone); const L = G.mode === 'race' && !G.duel ? G.cars.filter(styleOf) : []; box.hidden = !L.length; box.textContent = ''; if (!L.length) return; const h = document.createElement('small'); h.textContent = L.length > 1 ? 'Your rivals' : 'Your rival'; box.append(h);
  L.forEach((c, i) => { const s = styleOf(c), d = document.createElement('div'), n = document.createElement('b'), t = document.createElement('span'), k = document.createElement('i'); d.style.setProperty('--i', i); k.style.background = PAINTS[c.color] ? PAINTS[c.color].hex : '#fff'; n.textContent = c.name; t.textContent = s.note; d.append(k, n, t); box.append(d); });
  box.classList.remove('out'); const wait = () => { if (box.hidden) return; if (G.phase === 'count' || G.paused) { gone = setTimeout(wait, 300); return; } gone = setTimeout(() => { box.classList.add('out'); gone = setTimeout(() => { box.hidden = true; }, 400); }, 900); }; gone = setTimeout(wait, 1500);
}
const _restart = restart; restart = function () { const r = _restart.apply(this, arguments); if (G.phase === 'count' && arguments[0] !== false) { clearTimeout(gone); box.hidden = true; } return r; }; // eslint-disable-line no-global-assign
/* the style beside each name in the results */
const _table = raceTable;
raceTable = function () { const r = _table.apply(this, arguments); if (!G.duel) for (const td of document.querySelectorAll('#list td:nth-child(2)')) { const s = STYLE[td.textContent]; if (s) { const e = document.createElement('small'); e.className = 'rv-tag'; e.textContent = s.tag; td.append(' ', e); } } return r; }; // eslint-disable-line no-global-assign
})();