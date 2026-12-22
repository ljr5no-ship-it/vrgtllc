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
const vip = () => !!(VX.Prog && VX.Prog.vip), bossOf = r => inRegion(r).find(q => q.type === 'boss');
const regionOpen = r => r === 0 || vip() || (total() >= REGIONS[r].gate && !!((S[bossOf(r - 1).id] | 0) & 1));
const isOpen = q => { if (!regionOpen(q.r)) return false; if (vip()) return true; const L = inRegion(q.r), i = L.indexOf(q); return i <= 0 || !!((S[L[i - 1].id] | 0) & 1); };
const nextUp = () => RACES.find(q => isOpen(q) && !(S[q.id] & 1)) || RACES.find(q => isOpen(q) && starsOf(q) < 3) || RACES[0];
const pay = r => 200 + r * 100, bossPay = r => 2000 * (r + 1);

const mode = { id: 'career', name: 'Career', sub: '', base: 'race', icon: 'flag', main: true };
{ const i = VX.modes.findIndex(m => m.id === 'career'); if (i >= 0) Object.assign(VX.modes[i], { ...mode, sub: VX.modes[i].sub }); else VX.modes.push(mode); }
const M = VX.modes.find(m => m.id === 'career');
let live = false, scored = null, picked = nextUp().id, before = null, st = { style: 0, combo: 0 }, caught = 0, wait = 0;

/* ---------- the map ---------- */
const W = 620, H = 560, SPOT = [[78, 420], [176, 470], [280, 420], [226, 318], [118, 262], [212, 178], [342, 212], [470, 292]]; // eight stops in each region
const spot = q => [q.r * W + SPOT[q.k][0] + (q.r % 2 ? 20 : 0), q.r % 2 ? H + 40 - SPOT[q.k][1] : SPOT[q.k][1]];
const sec = el('section', 'screen'); sec.id = 'career'; sec.hidden = true;
sec.innerHTML = `<div class="d-top"><button type="button" class="btn slim k-back">Back</button><h2>Career</h2><span class="k-total">${STAR}<b></b></span></div><div class="k-map" tabindex="-1"><div class="k-world"></div></div><div class="k-info"><canvas width="230" height="130"></canvas><div class="k-what"><small></small><h3></h3><p></p></div><ul class="k-goals"></ul><div class="k-go"><small></small><button type="button" class="btn go">Race</button></div></div>`;
$('results').after(sec); const q = s => sec.querySelector(s), world = q('.k-world'), map = q('.k-map');
world.style.setProperty('--ratio', REGIONS.length * W / H);
{ // coastlines: a soft blob for each region, joined by a causeway
  const rnd = seeded(77); let s = `<svg viewBox="0 0 ${REGIONS.length * W} ${H}" preserveAspectRatio="none" aria-hidden="true">`;
  REGIONS.forEach((R, r) => { const cx = r * W + W / 2 - 6, cy = H / 2 + 34, P = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, k = 0.9 + rnd() * 0.16; P.push([cx + Math.cos(a) * 286 * k, cy + Math.sin(a) * 226 * k]); }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2].map(v => v.toFixed(1)).join(' '), d = 'M' + mid(P[25], P[0]) + P.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, P[(i + 1) % 26])}`).join('') + 'Z';
    s += `<path d="${d}" fill="none" stroke="rgba(140,180,220,.10)" stroke-width="34"/><path class="land" data-r="${r}" d="${d}" fill="${R.land}" stroke="rgba(255,255,255,.22)" stroke-width="1.5"/>`;
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, m = rnd() * 0.78, x = cx + Math.cos(a) * 270 * m, y = cy + Math.sin(a) * 205 * m, w = 16 + rnd() * 26; s += `<path d="M${(x - w).toFixed(0)} ${y.toFixed(0)}l${w.toFixed(0)} ${(-w * 0.9).toFixed(0)}l${w.toFixed(0)} ${(w * 0.9).toFixed(0)}z" fill="rgba(255,255,255,.055)"/><path d="M${x.toFixed(0)} ${(y - w * 0.9).toFixed(0)}l${w.toFixed(0)} ${(w * 0.9).toFixed(0)}h${(-w).toFixed(0)}z" fill="rgba(0,0,0,.13)"/>`; } });
  world.innerHTML = s + '<g class="k-road"></g></svg>';
}
const nodes = new Map(), titles = [];
REGIONS.forEach((R, r) => { const h = el('div', 'k-title'); h.style.left = (r * W + W / 2) / (REGIONS.length * W) * 100 + '%'; world.append(h); titles.push(h); });
for (const c of RACES) { const [x, y] = spot(c), b = el('button', 'k-node' + (c.type === 'boss' ? ' boss' : '')); b.type = 'button'; b.style.left = x / (REGIONS.length * W) * 100 + '%'; b.style.top = y / H * 100 + '%'; b.style.setProperty('--i', c.k); b.onclick = () => { picked = c.id; draw(); }; b.ondblclick = () => go(); world.append(b); nodes.set(c.id, b); }
map.addEventListener('wheel', e => { if (!e.deltaX && e.deltaY) { map.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
{ let sx = null, s0 = 0, moved = false; map.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; sx = e.clientX; s0 = map.scrollLeft; moved = false; }); addEventListener('pointermove', e => { if (sx == null) return; if (Math.abs(e.clientX - sx) > 6) moved = true; if (moved) map.scrollLeft = s0 - (e.clientX - sx); }); addEventListener('pointerup', () => { sx = null; }); map.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true); }
const small = q('.k-info canvas');
function draw() {
  const now = nextUp(); let road = '';
  RACES.forEach((c, i) => {
    const b = nodes.get(c.id), open = isOpen(c), n = S[c.id] | 0; b.classList.toggle('locked', !open); b.classList.toggle('done', !!(n & 1)); b.classList.toggle('next', c === now && !(n & 1)); b.setAttribute('aria-pressed', String(c.id === picked));
    b.innerHTML = `<span class="dot">${open ? c.type === 'boss' ? 'VS' : c.k + 1 : LOCK}</span><span class="st">${[1, 2, 4].map(k => `<i class="${n & k ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
    b.setAttribute('aria-label', `${c.region.name}, race ${c.k + 1}: ${c.T.name}, ${TRACKS[trackIx(c.track)].name}. ${open ? bits(n) + ' of 3 stars' : 'Locked'}`);
    const nx = RACES[i + 1]; if (nx) { const [x, y] = spot(c), [u, v] = spot(nx), bend = c.r === nx.r ? 18 : 0, mx = (x + u) / 2 + (v - y) / 200 * bend, my = (y + v) / 2 - (u - x) / 200 * bend; road += `<path class="${isOpen(nx) ? 'on' : ''}" d="M${x} ${y}Q${mx.toFixed(0)} ${my.toFixed(0)} ${u} ${v}"/>`; }
  });
  q('.k-road').innerHTML = road; q('.k-total b').textContent = `${total()} / ${RACES.length * 3}`;
  REGIONS.forEach((R, r) => { const open = regionOpen(r), got = inRegion(r).reduce((n, c) => n + starsOf(c), 0); titles[r].classList.toggle('locked', !open); titles[r].innerHTML = `<b>${R.name}</b><small>${open ? `${got} of ${inRegion(r).length * 3} stars` : total() < R.gate ? `Needs ${R.gate} stars and a win over ${REGIONS[r - 1].boss}` : `Beat ${REGIONS[r - 1].boss} to enter`}</small>`; world.querySelector(`.land[data-r="${r}"]`).style.opacity = open ? 1 : 0.38; });
  const c = byId.get(picked), tr = TRACKS[trackIx(c.track)], n = S[c.id] | 0, open = isOpen(c), src = VX.cup.thumb(c.track), x = small.getContext('2d'), f = Math.min(small.width / src.width, small.height / src.height);
  x.clearRect(0, 0, small.width, small.height); x.drawImage(src, (small.width - src.width * f) / 2, (small.height - src.height * f) / 2, src.width * f, src.height * f);
  q('.k-what small').textContent = `${c.region.name}, race ${c.k + 1}`; q('.k-what h3').textContent = c.T.name; q('.k-what p').textContent = `${tr.name}. ${c.T.how}${tr.dirt ? ' Dirt bikes.' : ''}${c.cap ? ` Class ${c.cap} or lower.` : ''}`;
  q('.k-goals').innerHTML = c.goals.map((g, i) => `<li class="${n & 1 << i ? 'on' : ''}">${STAR}<span>${g[2]}</span></li>`).join('');
  const left = 3 - bits(n); q('.k-go small').textContent = !open ? 'Win a star in the race before it' : left ? `${pay(c.r).toLocaleString('en')} coins for each new star` : 'All three stars won'; const g = q('.k-go .btn'); g.disabled = !open; g.textContent = !open ? 'Locked' : n ? 'Race again' : 'Race';
}
const centre = (smooth = true) => { const b = nodes.get(picked); if (b) map.scrollTo({ left: b.offsetLeft - map.clientWidth / 2, behavior: smooth && !settings.reduced ? 'smooth' : 'auto' }); };
function open(id) {
  live = false; if (before != null) { settings.vehicle = before; before = null; saveSettings(); } picked = id || nextUp().id; draw(); UI.mode = 'race'; UI.show('career', false); attract(); centre(false); nodes.get(picked).focus({ preventScroll: true });
}
q('.k-back').onclick = () => UI.show('menu', false); q('.k-go .btn').onclick = () => go();

/* ---------- racing ---------- */
/** Puts you in a car this race allows: yours if it fits, else the best one you own that does. */
function suit(c) {
  const V = CONFIG.vehicles, dirt = !!TRACKS[trackIx(c.track)].dirt, cap = c.cap ? CLASS.indexOf(c.cap) : 9, good = i => !V[i].hidden && fits(V[i], dirt) && (dirt || classOf(V[i]) <= cap) && (!VX.Prog || VX.Prog.owns(i)), me = settings.vehicle;
  if (good(me)) return true; const own = V.map((v, i) => i).filter(good).sort((a, b) => ladder(b) - ladder(a)); if (!own.length) return false;
  if (before == null) before = me; settings.vehicle = own[0]; saveSettings(); UI.toast(`${V[own[0]].name} picked: ${dirt ? 'this race runs on dirt' : `class ${c.cap} or lower only`}.`); return true;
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
