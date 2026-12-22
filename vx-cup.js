/* vx-cup.js - Riot Cup: four races, one table, one trophy.
   The same five rivals turn up at every round and carry their points, so a bad race matters and a
   good one can be answered. Progress is saved after every round; you can leave and come back. */
(() => {
'use strict';
const $ = id => document.getElementById(id), KEY = 'vx.cup', PTS = [15, 12, 10, 8, 6, 4], LAPS = 2;
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const RIVALS = [['Okafor', 4], ['Lindqvist', 3.4], ['Moreau', 2.6], ['Tanaka', 2], ['Reyes', 1.4]]; // name, how good
const CUPS = [
  { id: 'sun', name: 'Sunrise Cup', note: 'Four flowing tarmac circuits.', tracks: ['meadow', 'coast', 'sakura', 'canyon'], coins: 2000, xp: 1200 },
  { id: 'dust', name: 'Dust Cup', note: 'Dirt bikes, big jumps, no mercy.', tracks: ['mx', 'dunes', 'timber', 'quarry'], coins: 2500, xp: 1500 },
  { id: 'night', name: 'Midnight Cup', note: 'Faster rivals. Finish top 3 in the Sunrise Cup to enter.', tracks: ['bowl', 'crimson', 'glacier', 'neonmile'], coins: 5000, xp: 2600, pace: 2, after: 'sun' }
].filter(c => c.tracks.every(t => TRACKS.some(q => q.id === t)));
const CUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h4c0 4-1.6 6.6-4.6 7.2A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1a5 5 0 0 1-3.4-2.7C4.600 11.600 3 9 3 5h4zm0 4H5.200c.3 1.500.9 2.500 1.800 3zm10 3c.9-.5 1.500-1.500 1.800-3H17z"/></svg>';
const PLACE = ['gold', 'silver', 'bronze'], nth = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
let S = { on: null, won: {} };
const take = o => { if (o && typeof o === 'object') { S = { on: null, won: {} }; S.won = o.won && typeof o.won === 'object' ? o.won : {}; const a = o.on, c = a && CUPS.find(q => q.id === a.id); if (c && Number.isInteger(a.round) && a.round >= 0 && a.round < c.tracks.length && a.pts && typeof a.pts === 'object') S.on = a; } };
try { take(JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* private mode */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* full */ } if (VX.changed) VX.changed(); };
const cupOf = () => S.on && CUPS.find(c => c.id === S.on.id), mode = VX.modes.find(m => m.id === 'cup');
const trackIx = id => TRACKS.findIndex(t => t.id === id), points = n => (S.on && +S.on.pts[n]) || 0, top3 = id => S.won[id] >= 1 && S.won[id] <= 3;
const locked = c => !!c.after && !top3(c.after) && !(VX.Prog && VX.Prog.vip);
let live = false, scored = null, picked = CUPS[0].id; // live: the race on screen is a cup round

/* ---------- the cup screen ---------- */
const sec = el('section', 'screen'); sec.id = 'cup'; sec.hidden = true;
sec.innerHTML = '<div class="d-top"><button type="button" class="btn slim c-back">Back</button><h2>Riot Cup</h2></div><div class="c-head"><h3></h3><p></p><table class="c-table"></table></div><div class="c-foot"><div class="c-cups"></div><div class="c-bar"><div class="c-rounds"></div><div class="c-acts"><button type="button" class="btn c-quit">Start over</button><button type="button" class="btn go c-go">Start</button></div></div></div>';
$('results').after(sec); const q = s => sec.querySelector(s);
q('.c-back').onclick = () => UI.show('menu', false);
q('.c-quit').onclick = () => { if (q('.c-quit').dataset.sure) { S.on = null; save(); draw(); } else { q('.c-quit').dataset.sure = 1; q('.c-quit').textContent = 'Lose this cup?'; } };
q('.c-go').onclick = () => { const c = CUPS.find(k => k.id === picked); if (locked(c)) return; if (!S.on || S.on.id !== c.id) { S.on = { id: c.id, round: 0, pts: {}, last: null }; save(); } go(); };
const maps = new Map(); // a track's outline is drawn once
function thumb(id) { if (!maps.has(id)) { const cv = el('canvas'); UI.preview(cv, built(trackIx(id))); maps.set(id, cv); } return maps.get(id); }
function standings() { return ['You', ...RIVALS.map(r => r[0])].map(n => ({ n, p: points(n) })).sort((a, b) => b.p - a.p || (a.n === 'You' ? -1 : b.n === 'You' ? 1 : 0)); }
const tableHtml = (gain = {}) => standings().map((r, i) => `<tr class="${r.n === 'You' ? 'me' : ''}"><td>${i + 1}</td><td>${r.n}</td><td>${gain[r.n] ? '+' + gain[r.n] : ''}</td><td>${r.p}</td></tr>`).join('');
function draw() {
  const cups = q('.c-cups'), c = CUPS.find(k => k.id === picked), on = S.on && S.on.id === c.id ? S.on : null, best = S.won[c.id]; cups.innerHTML = '';
  CUPS.forEach((k, i) => { const w = S.won[k.id], b = el('button', 'c-cup' + (w <= 3 ? ' ' + PLACE[w - 1] : ''), `${CUP}<strong>${k.name}</strong><small>${locked(k) ? 'Locked' : S.on && S.on.id === k.id ? `Round ${S.on.round + 1} of ${k.tracks.length}` : w ? 'Best finish: ' + nth(w) : 'Not entered yet'}</small>`); b.type = 'button'; b.style.setProperty('--i', i); b.setAttribute('aria-pressed', String(k.id === picked)); b.classList.toggle('locked', locked(k)); b.onclick = () => { picked = k.id; draw(); [...q('.c-cups').children][i].focus({ preventScroll: true }); }; cups.append(b); });
  q('.c-head h3').textContent = c.name; q('.c-head p').textContent = `${c.note} ${LAPS} laps each. Winner takes ${(best === 1 ? Math.round(c.coins * 0.4) : c.coins).toLocaleString('en')} coins.`; q('.c-table').innerHTML = on && on.round ? tableHtml() : '';
  const R = q('.c-rounds'); R.innerHTML = ''; c.tracks.forEach((id, i) => { const d = el('div', 'c-round' + (on && i < on.round ? ' done' : on && i === on.round ? ' now' : '')), cv = el('canvas'), src = thumb(id); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); d.append(cv, el('span', '', `${i + 1}. ${TRACKS[trackIx(id)].name}`)); R.append(d); });
  const g = q('.c-go'), other = S.on && S.on.id !== c.id; g.disabled = locked(c); g.textContent = locked(c) ? 'Locked' : on ? `Race round ${on.round + 1}` : other ? `Leave ${cupOf().name} and start` : 'Start the cup'; const z = q('.c-quit'); z.hidden = !on; z.textContent = 'Start over'; delete z.dataset.sure;
}
function open() { live = false; if (S.on) picked = S.on.id; draw(); UI.mode = 'race'; UI.show('cup', false); attract(); }

/* ---------- racing a round ---------- */
/** A ride that may run on this surface: yours if it can, else the closest one you own. */
function suit(dirt) {
  const me = settings.vehicle, V = CONFIG.vehicles, P = VX.Prog; if (fits(V[me], dirt)) return true;
  const own = V.map((v, i) => i).filter(i => !V[i].hidden && fits(V[i], dirt) && (!P || P.owns(i))).sort((a, b) => Math.abs(ladder(a) - ladder(me)) - Math.abs(ladder(b) - ladder(me))); if (!own.length) return false;
  settings.vehicle = own[0]; saveSettings(); UI.toast(`${V[own[0]].name} picked: this cup runs on ${dirt ? 'dirt' : 'tarmac'}.`); return true;
}
let wait = 0;
function go() {
  const c = cupOf(); if (!c) return open(); const ix = trackIx(c.tracks[S.on.round]); settings.track = ix; if (!suit(!!TRACKS[ix].dirt)) { UI.toast('You need a ride for this surface first.'); return; } saveSettings();
  const v = settings.vehicle, my = ++wait, t0 = performance.now(); if (VX.Car && VX.Car.wantModel) VX.Car.wantModel(v);
  const ready = () => { if (my !== wait || (UI.open !== 'cup' && UI.open !== 'results')) return; const st = VX.Car ? VX.Car.modelState(v) : 'ready'; if (st === 'ready') return begin(c); if (st === 'error' || performance.now() - t0 > 40000) { UI.toast('That ride could not load. Pick another one in the garage.'); draw(); return; } q('.c-go').textContent = 'Loading your ride'; setTimeout(ready, 150); }; ready();
}
function begin(c) { VX.setMode('cup'); mode.pace = c.pace; live = true; scored = null; startSession('race'); }
/** Each rival drives a different grid strength per round, near their own level, and keeps their colour. */
const _start = startSession;
startSession = function (m) { // eslint-disable-line no-global-assign
  if (VX.modeId !== 'cup' || m !== 'race') live = false; const r = _start.apply(this, arguments); if (!live) return r;
  const c = cupOf(), order = RIVALS.map((q, i) => [q[0], i, q[1] + Math.random() * 2.6]).sort((a, b) => b[2] - a[2]); let k = 0;
  for (const car of G.cars) { if (car === G.player) continue; const o = order[k++ % order.length]; car.name = o[0]; car.color = (settings.color + 1 + o[1]) % 6; car.paint = new Float32Array(hex(PAINTS[car.color].hex)); if (VX.dressCar) VX.dressCar(car); }
  setTimeout(() => { if (live && !UI.open) UI.toast(`${c.name}, round ${S.on.round + 1} of ${c.tracks.length}. Points: ${PTS.join(', ')}.`); }, 1200); return r;
};
/** Rivals still on the road when you finish are timed from their pace so far, so the points are final at once. */
function settle() {
  const full = G.trk.L * CONFIG.race.laps; for (const c of G.cars) if (!c.finished) { c.finished = true; c.finishT = Math.max(G.player.finishT + 0.05, G.raceT * full / Math.max(1, c.total)); }
}
const card = el('aside', 'c-side'); card.hidden = true; document.body.append(card);
function score() {
  if (scored) return; const c = cupOf(); if (!c) return; const L = G.cars.slice().sort((a, b) => a.finishT - b.finishT), gain = {};
  L.forEach((car, i) => { const n = car === G.player ? 'You' : car.name; gain[n] = PTS[i] || 0; S.on.pts[n] = points(n) + gain[n]; }); S.on.round++;
  const over = S.on.round >= c.tracks.length, table = tableHtml(gain), pos = standings().findIndex(r => r.n === 'You') + 1; scored = { over, pos };
  card.className = 'c-side' + (over ? ' over' + (pos <= 3 ? ' ' + PLACE[pos - 1] : '') : '');
  let prize = ''; if (over) { const first = !(S.won[c.id] === 1), k = pos === 1 ? (first ? 1 : 0.4) : pos === 2 ? 0.4 : pos === 3 ? 0.25 : 0.1, coins = Math.round(c.coins * k / 10) * 10, xp = Math.round(c.xp * k / 10) * 10; if (VX.Prog && VX.Prog.award) VX.Prog.award(coins, xp); prize = `<p class="c-prize">+${coins.toLocaleString('en')} coins, +${xp.toLocaleString('en')} XP</p>`; S.won[c.id] = Math.min(S.won[c.id] || 9, pos); S.on = null; }
  save(); card.innerHTML = (over && pos <= 3 ? CUP : '') + `<h3>${over ? (pos === 1 ? `You won the ${c.name}` : `${nth(pos)} in the ${c.name}`) : `${c.name}, after round ${S.on.round} of ${c.tracks.length}`}</h3>${prize}<table class="c-table">${table}</table>`;
  if (over && pos === 1) setTimeout(() => { Sound.jingle(true); if (!settings.reduced) confetti(G.player); }, 700);
}
const btn = a => document.querySelector(`#results [data-a="${a}"]`), names = new Map();
const label = (a, s) => { const b = btn(a); if (!b) return; if (!names.has(a)) names.set(a, b.textContent); b.textContent = s || names.get(a); };
const _table = raceTable; raceTable = function () { if (live && G.player.finished) settle(); const r = _table.apply(this, arguments); if (live && G.player.finished) { score(); dress(); } return r; }; // eslint-disable-line no-global-assign
/** The buttons and the points table beside the race result. */
function dress() {
  if (G.duel) { card.hidden = true; return; } // a race with friends has its own buttons
  const on = live, over = !!(scored && scored.over), c = cupOf(); card.hidden = !on || !scored; btn('next-track').hidden = on; btn('quit').hidden = on && over; btn('menu').hidden = on && !over; // leaving goes to the cup screen, one step from the menu
  label('again', !on ? '' : over ? 'Back to the cups' : c && S.on.round < c.tracks.length ? 'Next: ' + TRACKS[trackIx(c.tracks[S.on.round])].name : ''); label('quit', on ? 'Leave, keep my points' : '');
}
const _show = UI.show;
UI.show = function (id) {
  const r = _show.apply(this, arguments); if (id === 'results') dress(); else card.hidden = true;
  if (id === 'pause') { const b = document.querySelector('#pause [data-a="quit"] .p-l'); if (b) b.textContent = live ? 'Leave the cup' : 'Change track'; }
  return r;
};
const _act = act;
act = function (a) { // eslint-disable-line no-global-assign
  if (live) {
    if (UI.open === 'results' && (a === 'again' || a === 'restart')) { if (scored && scored.over) return open(); return go(); }
    if (a === 'quit') { G.paused = false; return open(); } if (a === 'menu' || a === 'trial' || a === 'race') live = false;
  }
  return _act.apply(this, arguments);
};
window.act = act;
const _back = UI.back; UI.back = function () { if (this.open === 'cup') return UI.show('menu', false); return _back.apply(this, arguments); };
/* the menu tile says where you are in a cup */
const tileText = () => { const e = document.querySelector('.m-tile[data-mode="cup"] small'), c = cupOf(); if (e) e.textContent = c ? `${c.name}, round ${S.on.round + 1} of ${c.tracks.length}.` : mode.sub; };
if (VX.Prog) VX.Prog.onChange.add(tileText); VX.afterBoot.push(tileText);
VX.cup = { CUPS, PTS, CUP, PLACE, nth, thumb, trackIx, suit, /** Progress from the account. Never swapped in the middle of a round. */ load(o) { if (live) return; take(o); if (UI.open === 'cup') draw(); tileText(); }, open, get state() { return S; }, get live() { return live; } };
})();
