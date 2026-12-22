/* vx-career.js - Career: one big map, six regions, eight races in each.
   Every race has three goals and each goal is a star. The first goal opens the next race, beating a
   region's boss (with enough stars) opens the next region. Rivals are matched to the car you bring,
   so any car can do it; some races only allow slower classes. Stars are saved on the account. */
(() => {
'use strict';
const $ = id => document.getElementById(id), KEY = 'vx.career';
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.500.9-4.700 4.600 1.100 6.500L12 17.500l-5.800 3.100 1.100-6.500L2.600 9.500l6.500-.9z"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z"/></svg>';
const TYPE = {
  classic: { name: 'Classic race', laps: 2, rivals: 5, how: '2 laps, 5 rivals.' },
  sprint: { name: 'Sprint', laps: 1, rivals: 5, how: '1 flat-out lap, 5 rivals.' },
  long: { name: 'Endurance', laps: 4, rivals: 5, how: '4 laps, 5 rivals.' },
  elim: { name: 'Elimination', laps: 3, rivals: 3, elim: true, how: 'Last place is knocked out every lap.' },
  hunted: { name: 'Hunted', laps: 2, rivals: 1, how: 'You get a head start. Do not get passed.' },
  drift: { name: 'Drift attack', base: 'trial', drift: 60, how: '60 seconds. Chain drifts for points.' },
  boss: { name: 'Boss race', laps: 2, rivals: 1, how: 'You against the best driver in the region.' }
};
/* track, race type, highest class allowed */
const REGIONS = [
  { name: 'Sunset Coast', gate: 0, pace: 0, boss: 'Marina', land: '#2b4a43', races: [['meadow', 'classic'], ['coast', 'sprint'], ['bowl', 'classic'], ['mx', 'classic'], ['meadow', 'drift'], ['coast', 'elim'], ['bowl', 'hunted'], ['coast', 'boss']] },
  { name: 'Red Canyon', gate: 10, pace: 1, boss: 'Dusty', land: '#59402f', races: [['canyon', 'classic'], ['dunes', 'classic'], ['canyon', 'sprint', 'C'], ['quarry', 'sprint'], ['canyon', 'drift'], ['meadow', 'hunted'], ['bowl', 'elim'], ['canyon', 'boss']] },
  { name: 'Frozen North', gate: 22, pace: 1, boss: 'Freya', land: '#4f6274', races: [['glacier', 'classic'], ['frost', 'classic'], ['glacier', 'elim'], ['glacier', 'sprint', 'B'], ['timber', 'sprint'], ['glacier', 'drift'], ['coast', 'long'], ['glacier', 'boss']] },
  { name: 'Mount Sakura', gate: 36, pace: 1, boss: 'Takumi', land: '#4b3d52', races: [['sakura', 'classic'], ['sakura', 'sprint', 'C'], ['sakura', 'drift'], ['ember', 'classic'], ['meadow', 'elim'], ['sakura', 'hunted'], ['canyon', 'long', 'A'], ['sakura', 'boss']] },
  { name: 'Crimson Peaks', gate: 52, pace: 2, boss: 'Vex', land: '#552f33', races: [['crimson', 'classic'], ['ember', 'sprint'], ['crimson', 'elim'], ['bowl', 'long'], ['crimson', 'drift'], ['quarry', 'classic'], ['crimson', 'hunted'], ['crimson', 'boss']] },
  { name: 'Neon City', gate: 70, pace: 2, boss: 'Zero', land: '#2c3560', races: [['neonmile', 'classic'], ['neonmile', 'sprint', 'A'], ['neonmile', 'drift'], ['bowl', 'hunted'], ['mx', 'long'], ['neonmile', 'elim'], ['crimson', 'long'], ['neonmile', 'boss']] }
];
const trackIx = id => TRACKS.findIndex(t => t.id === id), CLASS = 'DCBASX', classOf = v => v.real ? CLASS.indexOf(v.real.pi[0]) : -1;
const RACES = []; // flat list; a race's id is its region and place, so saves survive edits to the table
REGIONS.forEach((R, r) => R.races.forEach(([track, type, cap], k) => {
  const T = TYPE[type], goals = [], n = r * 8 + k, extra = [['clean', 0, 'Do not hit a wall'], ['style', 800 + r * 300, `Score ${(800 + r * 300).toLocaleString('en')} style`], ['margin', 2, 'Win by 2 seconds'], ['combo', 4, 'Reach a x4 combo']][n % 4];
  if (type === 'drift') [1000, 2500, 5000].forEach(s => { const v = Math.round(s * (1 + r * 0.15) / 100) * 100; goals.push(['style', v, `Score ${v.toLocaleString('en')} points`]); });
  else if (type === 'boss') goals.push(['place', 1, `Beat ${R.boss}`], ['margin', 1.5, 'Win by 1.5 seconds'], ['clean', 0, 'Do not hit a wall']);
  else if (type === 'hunted') goals.push(['place', 1, 'Finish in front'], ['margin', 2, 'Escape by 2 seconds'], extra[0] === 'margin' ? ['clean', 0, 'Do not hit a wall'] : extra);
  else goals.push(['place', type === 'elim' ? 2 : 3, type === 'elim' ? 'Reach the top 2' : 'Finish in the top 3'], ['place', 1, 'Win the race'], extra);
  if (trackIx(track) >= 0) RACES.push({ id: r + '.' + k, r, k, track, type, cap, T, goals, region: R });
}));
const byId = new Map(RACES.map(q => [q.id, q]));

/* ---------- saved stars: a bit for each goal ---------- */
let S = {};
const clean = o => { const r = {}; if (o && typeof o === 'object') for (const q of RACES) { const n = o[q.id] & 7; if (n) r[q.id] = n; } return r; };
try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* private mode */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* full */ } if (VX.changed) VX.changed(); };
const bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1), starsOf = q => bits(S[q.id] | 0), total = () => RACES.reduce((n, q) => n + starsOf(q), 0), inRegion = r => RACES.filter(q => q.r === r);
const bossOf = r => inRegion(r).find(q => q.type === 'boss');
const regionOpen = r => r === 0 || (total() >= REGIONS[r].gate && !!((S[bossOf(r - 1).id] | 0) & 1));
const isOpen = q => { if (!regionOpen(q.r)) return false; const L = inRegion(q.r), i = L.indexOf(q); return i <= 0 || !!((S[L[i - 1].id] | 0) & 1); };
const nextUp = () => RACES.find(q => isOpen(q) && !(S[q.id] & 1)) || RACES.find(q => isOpen(q) && starsOf(q) < 3) || RACES[0];
const pay = r => 200 + r * 100, bossPay = r => 2000 * (r + 1);

const mode = { id: 'career', name: 'Career', sub: '', base: 'race', icon: 'flag', main: true };
{ const i = VX.modes.findIndex(m => m.id === 'career'); if (i >= 0) Object.assign(VX.modes[i], { ...mode, sub: VX.modes[i].sub }); else VX.modes.push(mode); }
const M = VX.modes.find(m => m.id === 'career');
let live = false, scored = null, picked = nextUp().id, before = null, st = { style: 0, combo: 0 }, caught = 0, wait = 0;

/* ---------- the map: a chapter for each region, its eight races along one road ---------- */
const ICO = { classic: '<path d="M5 21V4h13l-2.500 4L18 12H5"/>', sprint: '<path d="M13 2L5 14h6l-1 8 9-12h-6z"/>', long: '<path d="M4 12a4 4 0 0 1 8 0 4 4 0 0 0 8 0 4 4 0 0 0-8 0 4 4 0 0 1-8 0z"/>', elim: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 8.500l7 7m0-7l-7 7"/>', hunted: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>', drift: '<path d="M3 17c5 0 5-10 9-10s4 10 9 10M16 13l5 4-5 4"/>', boss: '<path d="M3 8l4.500 4L12 5l4.500 7L21 8l-2 11H5z"/>' };
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
const SPOT = [[7.5, 66], [19.5, 36], [31.5, 68], [43.5, 38], [56, 66], [67.500, 34], [79.500, 64], [92, 40]]; // percent of the road area
const sec = el('section', 'screen'); sec.id = 'career'; sec.hidden = true;
sec.innerHTML = `<div class="k-art" aria-hidden="true"><i></i><i></i></div><div class="d-top"><button type="button" class="btn slim k-back">Back</button><h2>Career</h2><span class="k-coins"></span><span class="k-total">${STAR}<b></b></span></div>
<nav class="k-chaps" aria-label="Chapters"></nav>
<div class="k-map" tabindex="-1"><div class="k-head"><small></small><h3></h3><p></p></div><div class="k-world"><svg class="k-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg></div></div>
<div class="k-info"><canvas width="230" height="130"></canvas><div class="k-what"><small></small><h3></h3><p></p></div><ul class="k-goals"></ul><button type="button" class="k-ride" title="Change car"><i></i><span><small>Your ride</small><b></b><em>Change car</em></span></button><div class="k-go"><small></small><button type="button" class="btn go">Race</button></div></div>`;
$('results').after(sec); const q = s => sec.querySelector(s), world = q('.k-world'), map = q('.k-map'), chaps = q('.k-chaps'), arts = q('.k-art').children;
const nodes = new Map(); let chap = -1, seen = null; // the chapter on screen, and the races that were open last time you looked
REGIONS.forEach((R, r) => { const b = el('button', 'k-chap', `<i style="background-image:url(art-career-${r}.jpg)"></i><span><small>Chapter ${r + 1}</small><b>${R.name}</b><em></em></span><u><s></s></u>`); b.type = 'button'; b.style.setProperty('--i', r); b.onclick = () => { const L = inRegion(r); picked = (L.find(c => isOpen(c) && !(S[c.id] & 1)) || L.find(c => starsOf(c) < 3) || L[0]).id; draw(); }; chaps.append(b); });
const small = q('.k-info canvas');
const outline = (cv, id) => { const src = VX.cup.thumb(id), x = cv.getContext('2d'), f = Math.min(cv.width / src.width, cv.height / src.height); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(src, (cv.width - src.width * f) / 2, (cv.height - src.height * f) / 2, src.width * f, src.height * f); };
/** A smooth road through the stops, one piece for each stretch. */
const stretch = i => { const p = k => SPOT[Math.max(0, Math.min(7, k))], [x0] = p(i), [x1] = p(i + 1), y0 = p(i)[1], y1 = p(i + 1)[1], m = (x0 + x1) / 2; return `M${x0} ${y0}C${m} ${y0} ${m} ${y1} ${x1} ${y1}`; };
function chapter(r) {
  const same = chap === r; chap = r; if (same) return;
  const on = arts[0].classList.contains('on') ? 1 : 0; arts[on].style.backgroundImage = `url(art-career-${r}.jpg)`; arts[on].classList.add('on'); arts[1 - on].classList.remove('on');
  for (const b of nodes.values()) b.remove(); nodes.clear();
  for (const c of inRegion(r)) { const b = el('button', 'k-node' + (c.type === 'boss' ? ' boss' : ''), `<span class="k-plate"><canvas width="150" height="78"></canvas><i class="k-num">${c.k + 1}</i><i class="k-type">${icon(c.type)}</i><i class="k-lock">${LOCK}</i></span><b></b><span class="st"></span>`); b.type = 'button'; b.style.left = SPOT[c.k][0] + '%'; b.style.top = SPOT[c.k][1] + '%'; b.style.setProperty('--i', c.k); b.querySelector('b').textContent = c.type === 'boss' ? c.region.boss : c.T.name; outline(b.querySelector('canvas'), c.track); b.onclick = () => { picked = c.id; draw(); }; b.ondblclick = () => go(); world.append(b); nodes.set(c.id, b); }
  sec.classList.remove('k-turn'); void sec.offsetWidth; sec.classList.add('k-turn');
}
function draw() {
  const c = byId.get(picked), R = c.region, now = nextUp(), L = inRegion(c.r); chapter(c.r); const openNow = new Set(RACES.filter(isOpen).map(x => x.id));
  let road = ''; L.forEach((x, i) => {
    const b = nodes.get(x.id), open = openNow.has(x.id), n = S[x.id] | 0, fresh = open && seen && !seen.has(x.id); b.classList.toggle('locked', !open); b.classList.toggle('done', !!(n & 1)); b.classList.toggle('next', x === now && !(n & 1)); b.classList.toggle('fresh', !!fresh); b.setAttribute('aria-pressed', String(x.id === picked));
    b.querySelector('.st').innerHTML = [1, 2, 4].map(k => `<i class="${n & k ? 'on' : ''}">${STAR}</i>`).join('');
    b.setAttribute('aria-label', `${R.name}, race ${x.k + 1}: ${x.T.name}, ${TRACKS[trackIx(x.track)].name}. ${open ? bits(n) + ' of 3 stars' : 'Locked'}`);
    if (i < 7) { const d = stretch(i), on = openNow.has(L[i + 1].id); road += `<path class="bed" d="${d}"/><path class="lane${on ? ' on' : ''}${on && seen && !seen.has(L[i + 1].id) ? ' fresh' : ''}" pathLength="1" d="${d}"/>`; }
  });
  seen = openNow; q('.k-road').innerHTML = road; q('.k-total b').textContent = `${total()} / ${RACES.length * 3}`; q('.k-coins').textContent = VX.Prog ? VX.Prog.coins.toLocaleString('en') + ' coins' : '';
  REGIONS.forEach((X, r) => { const b = chaps.children[r], open = regionOpen(r), got = inRegion(r).reduce((n, x) => n + starsOf(x), 0), max = inRegion(r).length * 3; b.classList.toggle('locked', !open); b.setAttribute('aria-pressed', String(r === c.r)); b.querySelector('em').innerHTML = open ? `${got} of ${max} stars` : `${LOCK}${X.gate} stars`; b.querySelector('s').style.transform = `scaleX(${got / max})`; });
  const open = isOpen(c), rOpen = regionOpen(c.r), won = L.filter(x => S[x.id] & 1).length, n = S[c.id] | 0, tr = TRACKS[trackIx(c.track)];
  q('.k-head small').textContent = `Chapter ${c.r + 1}`; q('.k-head h3').textContent = R.name; q('.k-head p').textContent = !rOpen ? gateText(c.r) : won === L.length ? `Every race won. ${R.boss} is beaten.` : `${won} of ${L.length} races won. ${R.boss} is waiting at the end.`;
  outline(small, c.track); q('.k-what small').textContent = `Race ${c.k + 1}, ${tr.name}`; q('.k-what h3').textContent = c.type === 'boss' ? `Boss: ${R.boss}` : c.T.name; q('.k-what p').textContent = `${c.T.how}${tr.dirt ? ' Dirt bikes.' : ''}${c.cap ? ` Class ${c.cap} or lower.` : ''}`;
  q('.k-goals').innerHTML = c.goals.map((g, i) => `<li class="${n & 1 << i ? 'on' : ''}">${STAR}<span>${g[2]}</span></li>`).join('');
  const i = rideFor(c), kr = q('.k-ride'); kr.disabled = false; if (i >= 0) VX.pick.art(kr.firstChild, i); kr.querySelector('b').textContent = i >= 0 ? CONFIG.vehicles[i].name : 'No ride fits yet';
  const left = 3 - bits(n), prize = c.type === 'boss' && !(n & 1) ? bossPay(c.r) : 0; q('.k-go small').textContent = !rOpen ? gateText(c.r) : !open ? `Finish race ${c.k} first` : left ? `${(pay(c.r) * left + prize + 500).toLocaleString('en')} coins to win` : 'All three stars won'; const g = q('.k-go .btn'); g.disabled = !open; g.textContent = !open ? 'Locked' : n ? 'Race again' : 'Race';
}
const gateText = r => r === 0 ? '' : total() < REGIONS[r].gate ? `Needs ${REGIONS[r].gate} stars and a win over ${REGIONS[r - 1].boss}` : `Beat ${REGIONS[r - 1].boss} to open this chapter`;
const centre = (smooth = true) => { const b = nodes.get(picked); if (b) map.scrollTo({ left: b.offsetLeft - map.clientWidth / 2, behavior: smooth && !settings.reduced ? 'smooth' : 'auto' }); const t = chaps.children[chap]; if (t) chaps.scrollTo({ left: t.offsetLeft - chaps.clientWidth / 2 + t.clientWidth / 2 }); };
function open(id) {
  live = false; if (before != null) { settings.vehicle = before; before = null; saveSettings(); } picked = id || nextUp().id; draw(); UI.mode = 'race'; UI.show('career', false); attract(); centre(false); nodes.get(picked).focus({ preventScroll: true });
}
q('.k-ride').onclick = () => { const c = byId.get(picked); VX.pick.open({ title: 'Choose a ride for this race', ok: i => whyNot(c, i), onPick: i => { settings.vehicle = i; before = null; saveSettings(); draw(); } }); };q('.k-back').onclick = () => UI.show('menu', false); q('.k-go .btn').onclick = () => go();

/* ---------- racing ---------- */
/** Why a ride can't enter a race, or nothing if it can. */
const whyNot = (c, i) => { const v = CONFIG.vehicles[i], dirt = !!TRACKS[trackIx(c.track)].dirt; return !fits(v, dirt) ? dirt ? 'Dirt bikes only' : 'Cars only' : !dirt && c.cap && classOf(v) > CLASS.indexOf(c.cap) ? `Class ${c.cap} or lower` : ''; };
const rideFor = c => { const V = CONFIG.vehicles, good = i => !V[i].hidden && !whyNot(c, i) && (!VX.Prog || VX.Prog.owns(i)); if (good(settings.vehicle)) return settings.vehicle; const L = V.map((v, i) => i).filter(good).sort((a, b) => ladder(b) - ladder(a)); return L.length ? L[0] : -1; };
/** Puts you in a car this race allows: yours if it fits, else the best one you own that does. */
function suit(c) {
  const me = settings.vehicle, i = rideFor(c); if (i < 0) return false; if (i === me) return true;
  if (before == null) before = me; settings.vehicle = i; saveSettings(); UI.toast(`${CONFIG.vehicles[i].name} picked: ${TRACKS[trackIx(c.track)].dirt ? 'this race runs on dirt' : `class ${c.cap} or lower only`}.`); return true;
}
function go(id = picked) {
  const c = byId.get(id); if (!c || !isOpen(c)) return; picked = c.id; if (before != null) { settings.vehicle = before; before = null; } settings.track = trackIx(c.track); if (!suit(c)) { UI.toast('You need a ride for this race first.'); return; } saveSettings();
  const v = settings.vehicle, my = ++wait, t0 = performance.now(); if (VX.Car && VX.Car.wantModel) VX.Car.wantModel(v);
  const ready = () => { if (my !== wait || (UI.open !== 'career' && UI.open !== 'results')) return; const s = VX.Car ? VX.Car.modelState(v) : 'ready'; if (s === 'ready') return begin(c); if (s === 'error' || performance.now() - t0 > 40000) { UI.toast('That ride could not load. Pick another one in the garage.'); open(c.id); return; } q('.k-go .btn').textContent = 'Loading your ride'; setTimeout(ready, 150); }; ready();
}
function begin(c) { Object.assign(M, { laps: c.T.laps, rivals: c.T.rivals, elim: !!c.T.elim, drift: c.T.drift || 0, base: c.T.base || 'race', pace: c.region.pace }); VX.setMode('career'); live = true; startSession(M.base); }
const race = () => byId.get(picked);
const _start = startSession;
startSession = function (m) { // eslint-disable-line no-global-assign
  if (VX.modeId !== 'career' || m !== M.base) live = false; const r = _start.apply(this, arguments); if (!live) return r;
  const c = race(), solo = G.cars.find(k => k !== G.player); if (solo && c.type === 'boss') solo.name = c.region.boss; if (solo && c.type === 'hunted') solo.name = 'The hunter';
  setTimeout(() => { if (live && !UI.open) UI.toast(c.goals.map(g => g[2]).join('. ') + '.'); }, 1200); return r;
};
const _restart = restart;
restart = function () { // eslint-disable-line no-global-assign
  const r = _restart.apply(this, arguments); scored = null; caught = 0; st = { style: 0, combo: 0 };
  if (live && race().type === 'hunted') { const h = G.cars.find(k => k !== G.player); placeCar(G.player, G.trk, -30, 0); if (h) placeCar(h, G.trk, -400, 0); R3.cam.snap = true; }
  return r;
};
const _add = Combo.add; Combo.add = function (name, pts) { const n = this.n; _add.call(this, name, pts); if (this.n !== n) { st.style += pts * this.n; st.combo = Math.max(st.combo, this.n); } };
const _step = simStep;
simStep = function () { // eslint-disable-line no-global-assign
  const r = _step.apply(this, arguments); if (!live || G.phase !== 'run' || G.paused || G.player.finished || race().type !== 'hunted') return r;
  const p = G.player, h = G.cars.find(k => k !== p); if (!h) return r; caught = h.total > p.total + 12 ? caught + DT : 0; if (caught < 1) return r;
  p.out = true; p.finished = true; p.finishT = G.raceT; G.place = 2; p.brain = makeBrain(G.trk, { pace: 0.8 }, p.spec); $('hud').hidden = true; UI.show('results'); raceTable(); $('rTitle').textContent = 'Caught'; $('rSub').textContent = 'The hunter got past you. Use boost on the straights to stay clear.'; return r;
};
/** Seconds to whoever was second, worked out from how far they still had to go. */
function margin() { const full = G.trk.L * CONFIG.race.laps; let m = 99; for (const c of G.cars) { if (c === G.player) continue; const t = c.finished ? c.finishT : G.raceT * full / Math.max(1, c.total); m = Math.min(m, t - G.player.finishT); } return m; }
const card = el('aside', 'c-side k-side'); card.hidden = true; document.body.append(card);
function score() {
  const c = race(), drift = c.type === 'drift'; if (scored || !(drift ? G.raceT >= c.T.drift - 0.2 : G.player.finished)) return;
  const place = G.player.out && c.type !== 'elim' ? 99 : G.place, won = !drift && place === 1 && !G.player.out, got = c.goals.map(([k, v]) => k === 'place' ? place <= v : k === 'style' ? st.style >= v : k === 'combo' ? st.combo >= v : k === 'margin' ? won && margin() >= v : Combo.clean && (drift || place < 99)), old = S[c.id] | 0, main = got[0];
  let now = old; got.forEach((g, i) => { if (g && (main || i === 0)) now |= 1 << i; }); // the first goal counts the rest
  const fresh = bits(now) - bits(old), wasOpen = REGIONS.map((_, r) => regionOpen(r)); let coins = fresh * pay(c.r); if (fresh && now === 7) coins += 500; const first = c.type === 'boss' && now & 1 && !(old & 1); if (first) coins += bossPay(c.r);
  S[c.id] = now; if (!now) delete S[c.id]; if (fresh) save(); if (coins && VX.Prog && VX.Prog.award) VX.Prog.award(coins, fresh * 150);
  const opened = REGIONS.findIndex((_, r) => !wasOpen[r] && regionOpen(r)), i = RACES.indexOf(c), nx = RACES[i + 1]; scored = { next: nx && isOpen(nx) ? nx : null, main };
  card.innerHTML = `<h3>${first ? `You beat ${c.region.boss}` : main ? 'Race complete' : 'No star this time'}</h3><ul class="k-goals">${c.goals.map((g, k) => `<li class="${now & 1 << k ? 'on' : ''}${now & 1 << k && !(old & 1 << k) ? ' new' : ''}" style="--i:${k}">${STAR}<span>${g[2]}</span></li>`).join('')}</ul>${coins ? `<p class="c-prize">+${coins.toLocaleString('en')} coins</p>` : ''}${opened > 0 ? `<p class="k-open">${REGIONS[opened].name} is open</p>` : ''}`;
  if (fresh) setTimeout(() => { try { Sound.jingle(first || now === 7); } catch (e) { /* muted */ } if (first && !settings.reduced) confetti(G.player); }, 500);
}
const btn = a => document.querySelector(`#results [data-a="${a}"]`), text = (a, s) => { const b = btn(a); if (b) b.textContent = s; };
let own = false; const plain = { again: 'Go again', 'next-track': 'Next circuit', quit: 'Choose another track' };
function dress() {
  if (!live || G.duel) { card.hidden = true; if (own) { own = false; for (const a in plain) text(a, plain[a]); if (btn('next-track')) btn('next-track').hidden = !!(VX.cup && VX.cup.live); } return; }
  own = true; score(); card.hidden = !scored; const nx = scored && scored.main && scored.next; btn('menu').hidden = true; btn('quit').hidden = false; text('again', nx ? 'Next race' : 'Try again'); text('next-track', 'Race this again'); btn('next-track').hidden = !nx; text('quit', 'Back to the map');
}
const _table = raceTable; raceTable = function () { const r = _table.apply(this, arguments); if (live && UI.open === 'results') dress(); return r; }; // eslint-disable-line no-global-assign
const _show = UI.show;
UI.show = function (id) { const r = _show.apply(this, arguments); if (id === 'results') { if (!live || !G.player.out) dress(); if (live) setTimeout(dress, 0); } else { card.hidden = true; if (own) { const keep = live; live = false; dress(); live = keep; } } if (id === 'pause' && live) { const b = document.querySelector('#pause [data-a="quit"] .p-l'); if (b) b.textContent = 'Back to the map'; } return r; };
const _act = act;
act = function (a) { // eslint-disable-line no-global-assign
  if (live) {
    if (UI.open === 'results') { const c = race(); if (a === 'again') { const nx = scored && scored.main && scored.next; return go(nx ? nx.id : c.id); } if (a === 'restart' || a === 'next-track') return go(c.id); }
    if (a === 'quit') { G.paused = false; const c = race(); return open(scored && scored.main && scored.next ? scored.next.id : c.id); }
    if (a === 'menu') { live = false; if (before != null) { settings.vehicle = before; before = null; saveSettings(); } }
  }
  return _act.apply(this, arguments);
};
window.act = act;
const _back = UI.back; UI.back = function () { if (this.open === 'career') return UI.show('menu', false); return _back.apply(this, arguments); };
const tileText = () => { const e = document.querySelector('.m-tile[data-mode="career"] small'), c = nextUp(); if (e) e.textContent = total() ? `${total()} of ${RACES.length * 3} stars. Next: ${c.region.name}, race ${c.k + 1}.` : `${RACES.length} races across six regions. Win stars, beat the bosses.`; };
if (VX.Prog) VX.Prog.onChange.add(tileText); VX.afterBoot.push(tileText);
VX.career = { open: () => open(), go, RACES, REGIONS, total, isOpen, begin: id => { picked = id; begin(byId.get(id)); }, /** Progress from the account. */ load(o) { S = clean(o); if (UI.open === 'career') draw(); tileText(); }, get state() { return S; }, get live() { return live; }, get scored() { return scored; } };
})();
