/* vx-modes.js - game modes on top of the engine's two (race and time trial).
   A mode is a preset (laps, rivals, rival pace) plus, for two of them, a rule that runs
   every physics step: Elimination knocks out last place each lap, Drift attack is 90
   seconds of style points. The menu shows them as cards; VX.playMode(id) starts one. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const MODES = [
  { id: 'race', name: 'Race', sub: '3 laps against 5 rivals. Win for coins.', base: 'race', icon: 'flag', main: true },
  { id: 'sprint', name: 'Sprint', sub: 'One flat-out lap against 5 rivals.', base: 'race', laps: 1, icon: 'bolt' },
  { id: 'elim', name: 'Elimination', sub: 'Last place is knocked out every lap.', base: 'race', rivals: 3, laps: 3, elim: true, icon: 'x' },
  { id: 'duel1', name: '1 v 1', sub: 'One fast rival. Nowhere to hide.', base: 'race', rivals: 1, pace: 2, icon: 'vs' },
  { id: 'pro', name: 'Pro grid', sub: '5 rivals on hard. Big wins only.', base: 'race', pace: 2, icon: 'crown' },
  { id: 'endurance', name: 'Endurance', sub: '6 laps. Consistency wins.', base: 'race', laps: 6, icon: 'clock' },
  { id: 'drift', name: 'Drift attack', sub: '90 seconds. Style points pay coins.', base: 'trial', drift: 90, icon: 'drift' },
  { id: 'trial', name: 'Time trial', sub: 'Chase your ghost. Records pay coins.', base: 'trial', icon: 'timer' }
];
const DEF = { laps: CONFIG.race.laps, rivals: CONFIG.race.rivals };
let cur = MODES[0];
const pick = id => MODES.find(m => m.id === id) || MODES[0];
VX.modes = MODES; VX.modeId = 'race';
VX.setMode = id => { cur = pick(id); VX.modeId = cur.id; };
VX.playMode = id => { VX.setMode(id); act(cur.base); const h = $('selTitle'); if (h) h.textContent = cur.name; };

/* apply the preset when a session starts */
const _start = startSession;
startSession = function (mode) { // eslint-disable-line no-global-assign
  if (cur.base !== mode) VX.setMode(mode === 'trial' ? 'trial' : 'race');
  CONFIG.race.laps = cur.laps || DEF.laps;
  if (CONFIG.race.rivals !== 0) CONFIG.race.rivals = cur.rivals ?? DEF.rivals; // 0 only while a friend race starts
  drift.score = 0; elimDone = 0;
  const r = _start.apply(this, arguments);
  if (cur.elim || cur.drift) UI.toast(cur.elim ? 'Elimination: whoever is last when the leader finishes a lap is out.' : 'Drift attack: chain drifts and near misses. 90 seconds.');
  return r;
};
const _brain = rivalBrain;
rivalBrain = function (i) { // eslint-disable-line no-global-assign
  if (cur.pace == null || G.duel) return _brain.apply(this, arguments);
  const keep = settings.rivals; settings.rivals = cur.pace; try { return _brain.apply(this, arguments); } finally { settings.rivals = keep; }
};

/* ---------- elimination ---------- */
let elimDone = 0;
function elimTick() {
  const live = G.cars.filter(c => !c.out); if (live.length < 2) return;
  const lead = Math.max(...live.map(c => c.laps || 0));
  if (lead <= elimDone || lead >= CONFIG.race.laps) return;
  elimDone = lead;
  const last = live.slice().sort((a, b) => (a.total || 0) - (b.total || 0))[0];
  if (last === G.player) {
    const p = G.player; p.out = true; p.finished = true; p.finishT = G.raceT; G.place = live.length;
    p.brain = makeBrain(G.trk, { pace: 0.8 }, p.spec); $('hud').hidden = true; UI.show('results'); raceTable();
    $('rTitle').textContent = 'Eliminated'; $('rSub').textContent = `Knocked out on lap ${lead}. Out in ${ordinal(G.place)} place.`;
  } else {
    last.out = true; G.cars.splice(G.cars.indexOf(last), 1);
    UI.msg((last.name || 'Rival') + ' is out', (live.length - 1) + ' left', 'bad', 1.8);
  }
}

/* ---------- drift attack ---------- */
const drift = { score: 0 };
const hud = document.createElement('div'); hud.className = 'vx-drift'; hud.hidden = true;
hud.innerHTML = '<small>Drift attack</small><b>0:90</b><span>0</span>';
document.body.append(hud);
document.head.append(Object.assign(document.createElement('style'), { textContent: `
.vx-drift{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:16px;padding:10px 20px;border-radius:14px;background:rgba(14,16,23,.82);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#f4f5f8;font-weight:800;pointer-events:none}
.vx-drift small{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#9aa1b5}
.vx-drift b{font-size:26px;font-variant-numeric:tabular-nums}
.vx-drift span{font-size:26px;color:#ffd02e;font-variant-numeric:tabular-nums}
.vx-drift.low b{color:#ff8a8a}` }));
const _add = Combo.add;
Combo.add = function (name, pts) { const before = this.n; _add.call(this, name, pts); if (cur.drift && this.n !== before) drift.score += pts * this.n; };
function driftTick() {
  const left = Math.max(0, cur.drift - G.raceT);
  hud.hidden = false; hud.classList.toggle('low', left < 10);
  const sec = Math.ceil(left); hud.children[1].textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  hud.children[2].textContent = Math.round(drift.score).toLocaleString('en');
  if (left > 0) return;
  hud.hidden = true; G.paused = true; act('finish');
  const key = 'vx.drift.' + G.trk.id, best = +(localStorage.getItem(key) || 0), s = Math.round(drift.score);
  if (s > best) try { localStorage.setItem(key, String(s)); } catch (e) { /* full */ }
  $('rTitle').textContent = 'Drift score ' + s.toLocaleString('en');
  $('rSub').textContent = s > best ? (best ? 'New best on ' + G.trk.def.name + '. Old best ' + best.toLocaleString('en') + '.' : 'First score on ' + G.trk.def.name + '.') : 'Your best here: ' + best.toLocaleString('en') + '.';
}
const _restart = restart;
restart = function () { drift.score = 0; elimDone = 0; for (const c of G.cars) c.out = false; return _restart.apply(this, arguments); }; // eslint-disable-line no-global-assign

const _step = simStep;
simStep = function () { // eslint-disable-line no-global-assign
  const r = _step.apply(this, arguments);
  if (G.phase === 'run' && !G.paused && !G.duel) {
    if (cur.elim && G.mode === 'race' && !G.player.finished) elimTick();
    if (cur.drift && G.mode === 'trial') driftTick();
  }
  if (!cur.drift || G.phase !== 'run' || UI.open) hud.hidden = true;
  return r;
};
})();
