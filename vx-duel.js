/* vx-duel.js - race a friend with a share code.
   One player makes a race and gets a six-letter code; friends type it in. Everyone picks a car
   and readies up; the host picks the track and starts.
   How a race works:
   - Every friend is a real car in G.cars (marked .net), so bumping, slipstream, places, the map
     and skid marks treat them like any other car. Their position comes from their computer.
   - Each driver sends where their car is, how fast and how it is turning, about 15 times a second.
     Between messages the car is driven forward from the last one, then eased onto the next.
   - The race waits on the grid until everyone has loaded, then all computers count down to the
     same moment and share one race clock, so finish times can be compared.
   - Nobody can pause or restart a shared race. Leaving goes back to the lobby. */
(() => {
'use strict';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 6;
const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => ABC[b % ABC.length]).join('');
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const online = () => typeof Site !== 'undefined' && Site.ok && Site.user;
const myName = () => (Site.me && Site.me.username) || 'Driver';

const DOTS = ['#ff5a4f', '#ffc233', '#4fd18b', '#b98aff', '#ff8ad1']; // each friend's colour on the mini map
const GONE = 6000, WAIT = 10000, COUNT = 3000; // ms: silence before a car is taken off the track, longest wait on the grid, countdown
let ch = null, code = '', joinedAt = 0, made = false, roster = [], findT = 0;
let race = null; // { rid, grid: [ids], peers: Map(id -> driver), t0, born, sent, echoed, told, shown }
/* ---------- lobby screen ---------- */
const sec = document.createElement('section');
sec.className = 'screen dark'; sec.id = 'duel'; sec.hidden = true;
sec.innerHTML = `<div class="d-top"><button type="button" class="btn slim d-back">Back</button><h2>Race a friend</h2><p class="d-cupline" hidden></p></div>
<div class="d-side">
  <div class="d-start">
    <h3>Race a friend</h3>
    <p class="s-note">Make a race and send the code to your friends, or type the code a friend sent you. Up to ${MAX} drivers.</p>
    <button type="button" class="btn go d-make">Create a race</button>
    <div class="d-or">or join one</div>
    <form class="d-join"><input class="d-in" maxlength="6" autocomplete="off" spellcheck="false" placeholder="CODE" aria-label="Race code"><button class="btn d-go">Join</button></form>
  </div>
  <div class="d-lobby" hidden>
    <div class="d-codebox" style="margin-bottom:14px"><small>Race code</small><b class="d-code"></b><button type="button" class="btn slim d-copy">Copy</button></div>
    <h3 class="d-name"></h3><dl class="specs d-specs"></dl>
    <ul class="d-list"></ul>
  </div>
  <p class="d-err" role="alert"></p>
</div>
<div class="d-rides" hidden>
  <div class="d-tabs" role="tablist"><button type="button" role="tab" data-t="car">Choose your car</button><button type="button" role="tab" data-t="track">Track</button><button type="button" role="tab" data-t="cup">Single races</button><button type="button" class="btn slim go d-all">See all cars</button></div>
  <div class="d-row d-cars"></div><div class="d-row d-tracks" hidden></div><div class="d-row d-cups" hidden></div>
  <div class="d-acts"><p class="d-wait s-note"></p><button type="button" class="btn d-leave">Leave</button><button type="button" class="btn d-ready">Ready</button><button type="button" class="btn go d-startbtn">Start race</button></div>
</div>`;
document.body.append(sec);
const q = s => sec.querySelector(s); q('.d-all').onclick = () => VX.pick.open({ title: 'Choose your car', ok: i => suits(i) ? '' : TRACKS[track].dirt ? 'Tarmac only' : 'Dirt only', onPick: i => { pick(i); syncLobby(); const b = q('.d-cars [aria-pressed=true]'); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } });
const err = t => { q('.d-err').textContent = t || ''; };

/* ---------- car and track select ---------- */
let track = 0, ready = false, tab = 'car', drawn = '';
const isMine = i => !CONFIG.vehicles[i].hidden && (!VX.Prog || VX.Prog.owns(i));
const myRides = () => CONFIG.vehicles.map((v, i) => i).filter(isMine).sort((a, b) => ladder(a) - ladder(b)); // slowest first
const suits = i => fits(CONFIG.vehicles[i], TRACKS[track].dirt);
/** If the host moves to a surface your ride can't race on, put you in your quickest one that can. */
function suit() { if (!TRACKS[track]) track = 0; if (suits(settings.vehicle)) return; const o = myRides().filter(suits); if (o.length) pick(o[o.length - 1], true); }
function pick(i, quiet) {
  if (!suits(i) || !isMine(i)) return; settings.vehicle = i; saveSettings(); VX.Car.wantModel(i); if (UI.open === 'duel') showroom(); if (!quiet) try { Sound.click(); } catch (e) { /* muted */ }
  syncLobby(); send(); VX.enter?.(q('.d-specs'));
}
const send = () => { if (ch) ch.track(me()); };
let shown = -1;
function rows() {
  const cars = q('.d-cars'), tr = q('.d-tracks'), key = [track, myRides().join()].join('|');
  if (drawn !== key) { drawn = key; cars.innerHTML = ''; myRides().forEach((i, n) => { const v = CONFIG.vehicles[i], b = document.createElement('button'); b.type = 'button'; b.className = 'setup-ride'; b.dataset.i = i; b.style.setProperty('--i', n); b.disabled = !suits(i);
      b.innerHTML = `<strong>${esc(v.name)}</strong><small>${suits(i) ? v.real.hp.toLocaleString('en') + ' hp, ' + v.real.top + ' km/h' : TRACKS[track].dirt ? 'Tarmac only' : 'Dirt only'}</small><i class="pi pi-${v.real.pi[0].toLowerCase()}">${v.real.pi}</i>`; if (VX.pick) { const pic = document.createElement('span'); pic.className = 'setup-pic'; VX.pick.art(pic, i); b.prepend(pic); } b.onclick = () => pick(i); cars.append(b); if (i === settings.vehicle) requestAnimationFrame(() => { cars.scrollLeft = b.offsetLeft - (cars.clientWidth - b.offsetWidth) / 2; }); }); }
  if (!tr.children.length) TRACKS.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.style.setProperty('--i', Math.min(i, 9)); b.innerHTML = `<canvas></canvas><div><b>${esc(t.name)}</b><span>${t.dirt ? 'Dirt' : 'Paved'}</span></div>`; b.onclick = () => { if (!isHost() || cup) return; track = i; suit(); syncLobby(); send(); }; tr.append(b);
    const src = $('tracks').children[i]?.querySelector('canvas'), c = b.firstChild; if (src && src.width) { c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); } });
  for (const b of cars.children) b.setAttribute('aria-pressed', String(+b.dataset.i === settings.vehicle));
  [...tr.children].forEach((b, i) => { b.setAttribute('aria-pressed', String(i === track)); b.disabled = !isHost() || !!cup; });
  const cu = q('.d-cups'), locked = !isHost() || !!(cup && cup.round && !cup.over); if (!cu.children.length && VX.cup) [{ id: '', name: 'Single races', note: 'The host picks a track each time.' }, ...CUPS()].forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'c-cup'; b.dataset.id = c.id; b.style.setProperty('--i', i); b.innerHTML = `${VX.cup.CUP}<strong>${c.name}</strong><small>${c.tracks ? c.tracks.map(t => TRACKS[VX.cup.trackIx(t)].name).join(', ') : c.note}</small>`; b.onclick = () => setCup(c.id); cu.append(b); });
  for (const b of cu.children) { b.hidden = false; b.setAttribute('aria-pressed', String(b.dataset.id === (cup ? cup.id : ''))); b.disabled = locked && !(isHost() && !b.dataset.id); }
  cars.hidden = tab !== 'car'; tr.hidden = tab !== 'track'; cu.hidden = tab !== 'cup';
  for (const b of sec.querySelectorAll('.d-tabs [data-t]')) { b.setAttribute('aria-selected', String(b.dataset.t === tab)); if (b.dataset.t === 'track') b.textContent = 'Track: ' + TRACKS[track].name; if (b.dataset.t === 'cup') b.textContent = cup ? cupById(cup.id).name : 'Single races'; }
}
for (const b of sec.querySelectorAll('.d-tabs [data-t]')) b.onclick = () => { tab = b.dataset.t; rows(); q({ car: '.d-cars', track: '.d-tracks', cup: '.d-cups' }[tab]).querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); };
for (const r of sec.querySelectorAll('.d-row')) r.addEventListener('wheel', e => { if (!e.deltaX) r.scrollLeft += e.deltaY; }, { passive: true });
q('.d-ready').onclick = () => { ready = !ready; syncLobby(); send(); };

function open() {
  if (!online()) { UI.toast('Sign in to race friends.'); return; }
  err(''); show(); UI.show('duel');
  setTimeout(() => (ch ? q('.d-startbtn') : q('.d-make')).focus(), 30);
}
function show() { shown = -1; q('.d-start').hidden = !!ch; q('.d-lobby').hidden = q('.d-rides').hidden = !ch; if (ch) syncLobby(); }
q('.d-back').onclick = () => { UI.show('menu'); };
const backTo = UI.back.bind(UI); UI.back = function () { return this.open === 'duel' ? UI.show('menu') : backTo(); };
q('.d-make').onclick = () => join(makeCode(), true);
q('.d-join').onsubmit = e => { e.preventDefault(); const c = q('.d-in').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return err('Codes are six letters and numbers.'); join(c); };
q('.d-in').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
q('.d-copy').onclick = async () => { try { await navigator.clipboard.writeText(code); UI.toast('Code copied: ' + code); } catch (e) { UI.toast('Your code is ' + code); } };
q('.d-leave').onclick = () => { leave(); show(); };
q('.d-startbtn').onclick = () => {
  if (!isHost() || !canStart()) return;
  if (cup && cup.over) cup = { id: cup.id, round: 0, pts: {}, gain: {}, names: {}, rid: '', over: false }; if (cup) track = cupTrack();
  VX.Prog?.keepLegal(); suit();
  const grid = [{ ...me(), id: Site.user.id }, ...friends()].map(r => ({ id: r.id, name: String(r.name || 'Driver').slice(0, 24), veh: r.veh, look: r.look }));
  for (let i = grid.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [grid[i], grid[k]] = [grid[k], grid[i]]; } // a fair draw for the grid
  go({ rid: makeCode(), track, by: Site.user.id, grid, cup });
};

const me = () => ({ name: myName(), veh: settings.vehicle, look: VX.Car.get(settings.vehicle), at: made ? 1 : joinedAt, track, ready, busy: !!race, cup });
const friends = () => roster.filter(r => r.id !== Site.user.id && !r.busy); // someone still in the last race is left out, not waited for
const canStart = () => { const f = friends(); return f.length > 0 && f.every(r => r.ready); };
const isHost = () => !!roster.length && roster[0].id === Site.user.id;
const say = (event, payload) => { if (ch) try { Promise.resolve(ch.send({ type: 'broadcast', event, payload })).catch(() => {}); } catch (e) { /* offline for a moment */ } };

/** For the messages that matter: a second copy in case the first is lost. */
const twice = (event, payload) => { const c = ch; say(event, payload); setTimeout(() => { if (ch === c) say(event, payload); }, 450); };

function join(c, create) {
  leave(); err(''); code = c; made = !!create; joinedAt = Date.now(); track = settings.track; cup = null; ready = false; tab = 'car'; VX.Prog?.keepLegal();
  const mine = ch = Site.db.channel('vx-race2-' + code, { config: { presence: { key: Site.user.id }, broadcast: { self: false } } }); let up = false;
  mine.on('presence', { event: 'sync' }, () => {
    if (ch !== mine) return; const st = mine.presenceState();
    roster = Object.entries(st).map(([id, m]) => ({ id, ...m[0] })).filter(r => CONFIG.vehicles[r.veh]).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    if (!race && roster.length > MAX && roster.findIndex(r => r.id === Site.user.id) >= MAX) { leave(); show(); err('That race is full.'); return; }
    syncLobby();
  });
  mine.on('broadcast', { event: 'start' }, ({ payload: p }) => { if (ch === mine && p && !race && roster[0] && p.by === roster[0].id && TRACKS[p.track] && Array.isArray(p.grid) && p.grid.some(g => g && g.id === Site.user.id)) go(p); });
  mine.on('broadcast', { event: 'car' }, ({ payload: p }) => { if (ch === mine) hear(p); });
  mine.on('broadcast', { event: 'score' }, ({ payload: p }) => { const c = ch === mine && cleanCup(p); if (!c || !c.rid || (race ? c.rid !== race.rid || race.scored : !cup || c.id !== cup.id || c.round !== cup.round + 1)) return; scored(c); });
  mine.on('broadcast', { event: 'quit' }, ({ payload: p }) => { const e = race && p && p.rid === race.rid && race.peers.get(p.id); if (e && !e.left) { e.left = true; if (!e.finished) UI.toast(e.name + ' left the race'); table(); } });
  mine.subscribe(s => {
    if (ch !== mine) return;
    if (s === 'SUBSCRIBED') { send(); if (!up && !made) findT = setTimeout(() => { if (ch === mine && !race && roster.length < 2) { leave(); show(); err('No race found with that code. Check the code, and make sure your friend is still in the lobby.'); } }, 5000); up = true; }
    else if (!up && (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT')) { leave(); show(); err('Could not connect. Check your connection and try again.'); } // later drops reconnect by themselves
  });
  show();
}
function leave() { clearTimeout(findT); endRace(); if (ch) { const c = ch; ch = null; try { Site.db.removeChannel(c); } catch (e) { /* gone */ } } roster = []; made = false; }
function syncLobby() {
  if (!ch) return;
  q('.d-code').textContent = code;
  const host = isHost();
  if (!host && roster[0] && !race) { const c = cleanCup(roster[0].cup); if (!c) { if (!roster[0].cup) cup = null; } else if (!cup || c.id !== cup.id || c.round >= cup.round || !c.round) cup = c; } // the host's table
  if (!host && roster[0] && TRACKS[roster[0].track] && roster[0].track !== track) { track = roster[0].track; suit(); }
  if (UI.open === 'duel' && !race && shown !== settings.vehicle) { shown = settings.vehicle; VX.Car.wantModel(shown); showroom(); } // the ride can change without a click: not owned, or wrong for the track
  const name = CONFIG.vehicles[settings.vehicle].name;
  if (q('.d-name').textContent !== name) { q('.d-name').textContent = name; q('.d-specs').innerHTML = VX.specRow(settings.vehicle).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
  const html = roster.map((r, i) => `<li><b>${esc(r.name || 'Driver')}${r.id === Site.user.id ? ' (you)' : ''}${i === 0 ? '<em>Host</em>' : ''}${cup && cup.pts[r.id] != null ? `<span class="pt">${cup.pts[r.id]} pts</span>` : ''}</b><small>${esc((CONFIG.vehicles[r.veh] || {}).name || '')}</small><span class="st${!r.busy && r.ready ? ' rdy' : ''}">${r.busy ? 'Racing' : i === 0 ? '' : r.ready ? 'Ready' : 'Choosing'}</span></li>`).join('') || '<li><b>Connecting…</b></li>';
  if (q('.d-list').dataset.html !== html) { q('.d-list').innerHTML = html; q('.d-list').dataset.html = html; }
  const cl = q('.d-cupline'), cd = cup && cupById(cup.id); cl.hidden = !cd; if (cd) { const L = standing(cup), text = cup.over ? `<b>${esc(L[0] ? L[0].n : 'Nobody')} won the ${cd.name}</b>${host ? 'Start again for a new cup, or pick another one.' : 'The host can start another one.'}` : `<b>${cd.name}, round ${cup.round + 1} of ${cd.tracks.length}</b>${TRACKS[cupTrack()].name}. ${LAPS} laps. Points: ${VX.cup.PTS.join(', ')}.`; if (cl.dataset.html !== text) { cl.innerHTML = text; cl.dataset.html = text; } }
  rows();
  const go = q('.d-startbtn'), rd = q('.d-ready'); go.hidden = !host; rd.hidden = host; go.disabled = !canStart(); go.textContent = !cup ? 'Start race' : cup.over ? 'Start a new cup' : cup.round ? 'Start round ' + (cup.round + 1) : 'Start the cup'; rd.textContent = ready ? 'Ready' : 'Ready up'; rd.classList.toggle('is-ready', ready);
  q('.d-wait').textContent = host ? (roster.length < 2 ? 'Send the code to a friend. The race can start once someone joins.' : !friends().length ? 'Your friends are still finishing the last race.' : canStart() ? 'Everyone is ready.' : 'Waiting for everyone to pick a car and ready up.') : ready ? 'Waiting for the host to start the race.' : 'Pick your car, then ready up.';
}

/* ---------- a cup with friends: four tracks, points after each, one winner ----------
   The host picks the cup. After every race the first driver still here adds up the points and sends the table to everyone;
   the host also keeps it in the lobby, so someone who joins late or drops out for a moment sees the same thing. */
const LAPS = 2, PRIZE = [1500, 700, 400], CUPS = () => VX.cup ? VX.cup.CUPS : [], cupById = id => CUPS().find(c => c.id === id) || null;
let cup = null; // { id, round, pts: {player: points}, names, gain, rid: the race these points came from, over }
/** Someone else's copy, checked before use. */
function cleanCup(o) {
  const c = o && cupById(o.id); if (!c || !Number.isInteger(o.round) || o.round < 0 || o.round > c.tracks.length) return null; const nums = q => { const r = {}; for (const [k, v] of Object.entries(q && typeof q === 'object' ? q : {}).slice(0, 12)) if (Number.isInteger(v) && v >= 0 && v <= 999) r[k] = v; return r; }, names = {}; for (const [k, v] of Object.entries(o.names && typeof o.names === 'object' ? o.names : {}).slice(0, 12)) names[k] = String(v).slice(0, 24);
  return { id: c.id, round: o.round, pts: nums(o.pts), gain: nums(o.gain), names, rid: typeof o.rid === 'string' ? o.rid.slice(0, 12) : '', over: o.round >= c.tracks.length };
}
const cupTrack = () => { const c = cup && cupById(cup.id); return c ? VX.cup.trackIx(c.tracks[cup.over ? 0 : cup.round]) : -1; };
const standing = c => Object.keys(c.pts).map(id => ({ id, n: c.names[id] || 'Driver', p: c.pts[id], g: c.gain[id] || 0 })).sort((a, b) => b.p - a.p || b.g - a.g || (a.id < b.id ? -1 : 1));
/** Host only: which cup, or null for single races. */
function setCup(id) { if (!isHost()) return; cup = id ? { id, round: 0, pts: {}, gain: {}, names: {}, rid: '', over: false } : null; if (cup) { track = cupTrack(); suit(); } syncLobby(); send(); }
/** The table after a race. rows: finishers in order, then the rest. */
function score(rows) {
  if (!race || !race.cup || race.scored) return; const c = { ...race.cup, pts: { ...race.cup.pts }, names: { ...race.cup.names }, gain: {} }; rows.forEach((r, i) => { const g = r.finished ? VX.cup.PTS[i] || 0 : 0; c.gain[r.id] = g; c.pts[r.id] = (c.pts[r.id] || 0) + g; c.names[r.id] = r.plain; });
  c.round++; c.rid = race.rid; c.over = c.round >= cupById(c.id).tracks.length; twice('score', c); scored(c);
}
const paid = new Set(); // races whose prize was given
function scored(c) {
  if (race && race.rid === c.rid) race.scored = true; cup = c; const L = standing(c), i = L.findIndex(r => r.id === Site.user.id);
  if (c.over && i >= 0 && !paid.has(c.rid)) { paid.add(c.rid); const coins = L.length > 1 ? PRIZE[i] || 150 : 0; c.prize = coins; if (coins && VX.Prog) VX.Prog.award(coins, coins); if (i === 0) setTimeout(() => { Sound.jingle(true); if (!settings.reduced && race) confetti(G.player); }, 600); }
  board(); send(); syncLobby();
}
const card = document.createElement('aside'); card.className = 'c-side'; card.hidden = true; document.body.append(card);
/** The points beside the race result. */
function board() {
  const on = !!(race && race.cup && UI.open === 'results'); card.hidden = !on; if (!on) return; const def = cupById(race.cup.id), done = race.scored && cup && cup.rid === race.rid, c = done ? cup : race.cup, L = standing(c), me_ = L.findIndex(r => r.id === Site.user.id), won = done && cup.over;
  const html = (won && me_ >= 0 && me_ < 3 ? VX.cup.CUP : '') + `<h3>${won ? (me_ === 0 ? `You won the ${def.name}` : `${esc(L[0].n)} won the ${def.name}`) : done ? `${def.name}, after round ${c.round} of ${def.tracks.length}` : `${def.name}, round ${c.round + 1} of ${def.tracks.length}`}</h3>${won && cup.prize ? `<p class="c-prize">+${cup.prize.toLocaleString('en')} coins</p>` : ''}${done ? '' : '<p class="s-note">Points are added when everyone has finished.</p>'}<table class="c-table">${L.map((r, i) => `<tr class="${r.id === Site.user.id ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.n)}</td><td>${done && r.g ? '+' + r.g : ''}</td><td>${r.p}</td></tr>`).join('')}</table>`;
  if (card.dataset.html !== html) { card.dataset.html = html; card.innerHTML = html; } card.classList.toggle('over', !!won); VX.cup.PLACE.forEach((p, i) => card.classList.toggle(p, !!won && me_ === i));
}

/* ---------- starting a race ---------- */
function go(p) {  const grid = p.grid.filter(g => g && typeof g.id === 'string' && CONFIG.vehicles[g.veh]).slice(0, MAX); if (!grid.some(g => g.id === Site.user.id)) return;
  track = p.track; ready = false; VX.setMode?.('race'); settings.track = track; UI.mode = 'race'; CONFIG.race.laps = 3;
  const c0 = cleanCup(p.cup), inCup = c0 && !c0.over && VX.cup.trackIx(cupById(c0.id).tracks[c0.round]) === p.track ? c0 : null; if (inCup) cup = inCup;
  race = { cup: inCup, scored: false, rid: p.rid, by: p.by, start: p, grid: grid.map(g => g.id), peers: new Map(), t0: null, born: performance.now(), sent: 0, echoed: 0, told: 0, shown: 0 };
  const n = CONFIG.race.rivals; CONFIG.race.rivals = 0; G.duel = true;
  try { startSession('race'); } finally { CONFIG.race.rivals = n; }
  CONFIG.race.laps = inCup ? LAPS : 3; if (inCup) for (const g of grid) { inCup.names[g.id] = String(g.name || 'Driver').slice(0, 24); inCup.pts[g.id] = inCup.pts[g.id] || 0; }
  let k = 0; G.cars = grid.map(g => {
    if (g.id === Site.user.id) return G.player;
    VX.Car.wantModel(g.veh); const c = newCar(g.veh, 0), e = { id: g.id, name: String(g.name || 'Driver').slice(0, 24), car: c, col: DOTS[k++ % DOTS.length], snap: null, off: Infinity, ping: null, best: Infinity, seen: 0, ready: false, left: false, away: false, finished: false, finishT: 0, total: 0 };
    VX.Car.dress(c, g.look); c.net = e; c.name = e.name; race.peers.set(g.id, e); return c; });
  restart(false); // everyone lists the cars in the same order, so everyone gets their own grid slot
  G.countT = 99; $('legend').hidden = false; UI.msg('Get ready', 'Waiting for everyone to load', '', 99); send(); tick();
}
/** Stop being in the race, and tell the others if it was not over. */
function endRace() {
  if (!race) return; if (race.cup && !race.scored && G.player) { const now = performance.now(); if (![...race.peers.values()].some(e => here(e, now))) score(results(now)); } // the last one out turns off the lights
  card.hidden = true; twice('quit', { rid: race.rid, id: Site.user.id });
  race = null; G.duel = false; for (const t of tags.values()) t.remove(); tags.clear(); $('legend').innerHTML = ''; $('msg').classList.remove('show'); G.cars = G.cars.filter(c => !c.net); if (ch) send();
}
function toLobby() { endRace(); G.paused = false; UI.show(ch ? 'duel' : 'menu', false); }

/* ---------- messages ---------- */
const R = n => Math.round(n * 1000) / 1000, N = 19;
function tell(now) {
  const p = G.player, hid = document.hidden, still = hid || G.paused, i = p.inp; race.sent = now;
  const m = { rid: race.rid, id: Site.user.id, s: Math.round(now), ok: VX.Car.modelState(p.veh) !== 'loading' || now - race.born > WAIT / 2, away: hid,
    v: [p.x, p.y, p.z, p.a, still ? 0 : p.vx, still ? 0 : p.vy, still ? 0 : p.yaw, still ? 0 : p.fwd, p.steer, p.slip, p.air, still ? 0 : p.vz, p.boost, p.flip || 0, p.whip || 0, p.grass, p.total, p.laps, (i.throttle > 0 ? 1 : 0) | (i.brake > .1 ? 2 : 0) | (i.hand ? 4 : 0) | (p.drifting ? 8 : 0)].map(R) };
  if (race.t0 != null) m.c = Math.round(now - race.t0); // the race clock
  if (p.finished) m.f = R(p.finishT);
  if (now - race.echoed > 1000) { race.echoed = now; m.r = {}; for (const e of race.peers.values()) if (e.echo) m.r[e.id] = [e.echo[0], Math.round(now - e.echo[1])]; } // lets each friend work out their ping
  say('car', m);
}
function hear(p) {
  if (!race || !p || p.rid !== race.rid) return; const e = race.peers.get(p.id), v = p.v, now = performance.now();
  if (!e || !Array.isArray(v) || v.length !== N || !v.every(Number.isFinite) || !Number.isFinite(p.s)) return;
  const back = e.left || (e.seen && now - e.seen > GONE); e.left = false; e.seen = now; e.ready = !!p.ok; e.away = !!p.away; e.echo = [p.s, now];
  const r = p.r && p.r[Site.user.id]; if (Array.isArray(r) && r.every(Number.isFinite)) { const ms = now - r[0] - r[1]; if (ms >= 0 && ms < 10000) { e.ping = e.ping == null ? ms : e.ping * .6 + ms * .4; e.best = Math.min(e.best + 1, ms); } }
  e.off = Math.min(e.off + .2, now - p.s); // the quickest message shows how far apart the two clocks are
  if (!e.snap || p.s > e.snap.s) { e.snap = { s: p.s, v }; e.total = v[16]; }
  const c = e.car; if (Number.isFinite(p.f) && p.f > 0 && !e.finished) { e.finished = c.finished = true; e.finishT = c.finishT = p.f; table(); }
  if (back) e.fresh = true;
  if (Number.isFinite(p.c)) { const t0 = now - p.c - trip(e); if (race.t0 == null) race.t0 = t0; else if (G.phase === 'count' && p.id === leader()) race.t0 += (t0 - race.t0) * .3; } // count down to the same moment
}
const trip = e => Number.isFinite(e.best) ? e.best / 2 : 40; // one way, in ms
const here = (e, now) => !e.left && (e.seen ? now - e.seen < GONE : now - race.born < WAIT);
/** The first driver on the list who is still here sets the clock. */
function leader() { const now = performance.now(); return [race.by, ...race.grid].find(id => id === Site.user.id || (race.peers.has(id) && here(race.peers.get(id), now))); }

/* ---------- driving the other cars ---------- */
/** Called by the physics for a friend's car, in place of the engine and steering. */
function drive(c, dt) {
  const e = c.net, q = e.snap; c.px = c.x; c.py = c.y; c.pz = c.z; c.pa = c.a; c.hit = c.land = c.event = 0; c.onWall = false; if (!q) return;
  const v = q.v, late = Math.max(0, (performance.now() - q.s - e.off + trip(e)) / 1000), age = Math.min(late, .4), fade = late > .4 ? Math.max(0, 1 - (late - .4) * 2) : 1;
  const h = v[6] * age, ca = Math.cos(h), sa = Math.sin(h), cb = Math.cos(h / 2), sb = Math.sin(h / 2);
  c.vx = (v[4] * ca - v[5] * sa) * fade; c.vy = (v[4] * sa + v[5] * ca) * fade; c.yaw = v[6] * fade; c.fwd = v[7] * fade;
  const x = v[0] + (v[4] * cb - v[5] * sb) * age, y = v[1] + (v[4] * sb + v[5] * cb) * age, a = v[3] + h, z = v[2] + v[11] * age;
  if (e.fresh !== false || Math.hypot(x - c.x, y - c.y) > 260) { e.fresh = false; c.x = c.px = x; c.y = c.py = y; c.z = c.pz = z; c.a = c.pa = a; c.skOn = false; } // first message, or put back on the track
  else { const k = 1 - Math.exp(-9 * dt), d = Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a)); c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.yaw * dt; c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.a += d * k; }
  project(G.trk, c); c.air = v[10]; c.vz = v[11]; const g = groundAt(G.trk, c); c.z = c.air > .05 ? Math.max(g, c.z + (z - c.z) * (1 - Math.exp(-14 * dt))) : g;
  c.steer = v[8]; c.slip = v[9]; c.boost = v[12]; c.flip = v[13]; c.whip = v[14]; c.grass = v[15]; c.total = v[16] + v[7] * age; c.laps = v[17];
  const b = v[18]; c.inp.throttle = b & 1; c.inp.brake = b & 2 ? 1 : 0; c.inp.hand = !!(b & 4); c.drifting = !!(b & 8);
  c.soft = e.away || late > 1; // parked or cut off: other cars drive through it
}
const _step = simStep;
simStep = function () { // eslint-disable-line no-global-assign
  if (race && G.duel) { const now = performance.now();
    if (G.phase === 'count') G.countT = race.t0 == null ? 99 : (race.t0 - now) / 1000 + DT;
    else if (G.phase === 'run') { const t = (now - race.t0) / 1000; if (Math.abs(t - G.raceT) > .1) G.raceT = t; } } // one clock for everyone, also after this tab was hidden
  return _step.apply(this, arguments);
};

/* ---------- once a frame ---------- */
const tags = new Map(), layer = document.createElement('div'); layer.className = 'd-tags'; document.body.append(layer);
function tick() {
  if (!race || !G.player || !(G.phase === 'count' || G.phase === 'run')) return; const now = performance.now(), all = [...race.peers.values()];
  if (now - race.sent > (all.length > 2 ? 100 : 66)) tell(now);
  if (race.t0 == null) {
    if (race.by === Site.user.id && now - race.told > 700) { race.told = now; say('start', race.start); } // in case someone missed it
    if (leader() === Site.user.id && (all.every(e => e.left || e.ready) && now - race.born > 1200 || now - race.born > WAIT)) race.t0 = now + COUNT;
    if (race.t0 != null) tell(now);
  } else if (!race.go) { race.go = true; $('msg').classList.remove('show'); }
  for (const e of all) { const on = here(e, now), i = G.cars.indexOf(e.car); if (!on && i >= 0) G.cars.splice(i, 1); else if (on && i < 0) { G.cars.push(e.car); e.fresh = true; } }
  if (G.player.finished && UI.open === 'results' && now - race.shown > 500) table();
}
const origRender = R3.render;
R3.render = function () { const r = origRender.apply(this, arguments); if (race) { tick(); if (race) label(); } return r; };
setInterval(() => { if (race && document.hidden && G.player) tell(performance.now()); }, 1000); // keeps your place while the tab is hidden
addEventListener('pagehide', () => { if (race) say('quit', { rid: race.rid, id: Site.user.id }); });

/** Names over the other cars. */
function label() {
  const m = R3.vp, W = innerWidth, H = innerHeight, on = !UI.open && m;
  for (const e of race.peers.values()) { let t = tags.get(e.id); if (!t) { t = document.createElement('span'); t.textContent = e.name; t.style.borderBottom = '2px solid ' + e.col; layer.append(t); tags.set(e.id, t); }
    let show = on && G.cars.includes(e.car); if (show) { const x = e.car.rx, y = e.car.rz + 16, z = e.car.ry, w = m[3] * x + m[7] * y + m[11] * z + m[15], sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      show = w > 1 && w < 2600 && Math.abs(sx) < 1.05 && Math.abs(sy) < 1.05; if (show) t.style.transform = `translate(${((sx + 1) / 2 * W).toFixed(1)}px, ${((1 - sy) / 2 * H).toFixed(1)}px) translate(-50%, -100%)`; }
    if (t.hidden === show) t.hidden = !show; }
}
/** Under the mini map: each friend's colour, name and ping. */
function legend() {
  if (!race) return; const now = performance.now(); let html = '';
  for (const e of race.peers.values()) html += `<div><i style="background:${e.col}"></i><span>${esc(e.name)}</span><b>${e.left ? 'Left' : e.finished ? 'Finished' : !e.seen ? 'Joining' : !here(e, now) ? 'Lost' : e.away ? 'Away' : race.t0 == null && !e.ready ? 'Loading' : e.ping == null ? '...' : Math.max(1, Math.round(e.ping)) + ' ms'}</b></div>`;
  const el = $('legend'); if (el.hidden) el.hidden = false; if (race.html !== html || !el.children.length) el.innerHTML = race.html = html;
}

/* ---------- results ---------- */
const origRaceTable = raceTable;
/** Everyone in finishing order: finishers by time, then whoever is furthest. */
function results(now) {
  const p = G.player, rows = [{ id: Site.user.id, plain: myName(), name: myName() + ' (you)', me: true, finished: !!p.finished, t: p.finishT, total: p.total }];
  for (const e of race.peers.values()) rows.push({ id: e.id, plain: e.name, name: e.name, finished: e.finished, t: e.finishT, total: e.car.total, out: !here(e, now) });
  return rows.sort((a, b) => (b.finished ? 1 : 0) - (a.finished ? 1 : 0) || (a.finished ? a.t - b.t : (a.out ? 1 : 0) - (b.out ? 1 : 0) || b.total - a.total));
}
function table() {
  if (!race || !G.duel) return race ? undefined : origRaceTable(); if (UI.open !== 'results' || !G.player.finished) return;
  const now = performance.now(), rows = results(now); race.shown = now;
  G.place = rows.findIndex(r => r.me) + 1; const busy = rows.some(r => !r.finished && !r.out);
  $('rTitle').textContent = G.place === 1 ? 'You won' : 'You finished ' + ordinal(G.place); $('rSub').textContent = `${G.trk.def.name}. Best lap ${fmt(G.sessionBest)}.${busy ? ' Others are still racing.' : ''}`;
  const html = rows.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.finished ? (i ? '+' + (r.t - rows[0].t).toFixed(3) : fmt(r.t)) : r.out ? 'Did not finish' : `Lap ${Math.min(CONFIG.race.laps, Math.floor(Math.max(0, r.total) / G.trk.L) + 1)} of ${CONFIG.race.laps}`}</td></tr>`).join('');
  if (race.table !== html) $('list').innerHTML = race.table = html; // only when something changed, so the rows do not fade in again
  if (race.cup) { if (!busy && !race.scored && leader() === Site.user.id) score(rows); board(); }
}
raceTable = table; // eslint-disable-line no-global-assign

/* ---------- menus during a shared race ---------- */
const word = (b, t) => { const l = b.querySelector('.p-l'); if (l) l.textContent = t; else b.textContent = t; };
function buttons(id) {
  const on = !!race, box = $(id), b = a => box.querySelector(`[data-a="${a}"]`);
  if (id === 'results') { word(b('again'), on ? 'Back to lobby' : 'Go again'); b('next-track').hidden = b('quit').hidden = on; }
  if (id === 'pause') { b('restart').hidden = on; word(b('quit'), on ? 'Leave race' : 'Change track'); const h = box.querySelector('.p-head'); if (h) { h.querySelector('small').textContent = on ? 'Race menu' : 'Paused'; h.querySelector('h2').textContent = on ? 'The race is still going' : 'Take a breather'; } }
}
const _act = act;
act = function (a) { // eslint-disable-line no-global-assign
  if (race && G.duel) {
    if (a === 'pause') { if (!document.hidden) { _act.apply(this, arguments); G.paused = false; } return; } // the race goes on behind the menu
    if (a === 'restart' && !UI.open) { UI.toast('You can\'t restart a race with friends.'); return; }
    if (a === 'restart' || a === 'again') { if (UI.open === 'results') toLobby(); return; }
    if (a === 'quit' || a === 'next-track') { toLobby(); return; }
    if (a === 'menu') leave();
  }
  return _act.apply(this, arguments);
};
window.act = act;
const prevShow = UI.show;
UI.show = function (id) {
  if (race && ['menu', 'select', 'duel', 'sandbox'].includes(id)) endRace();
  if (id && id !== 'duel' && !race && ch && ready) { ready = false; send(); } // you are not ready if you have walked off
  const r = prevShow.apply(this, arguments);
  if (id !== 'results') card.hidden = true;
  if (id === 'results' || id === 'pause') buttons(id);
  if (id === 'duel') { showroom(); show(); } else if (id === 'menu' && ch) syncLobby();
  return r;
};
VX.duel = { open, drive, legend, get code() { return code; }, get size() { return race ? race.grid.length : 1; }, get race() { return race; }, get cup() { return cup; }, setCup };
// the home page's "Race a friend" card opens race.html?duel=1
if (new URLSearchParams(location.search).has('duel')) VX.afterBoot.push(() => setTimeout(() => { if (online()) open(); else if (typeof Site !== 'undefined') Site.onUser(u => { if (u && !ch) open(); }); }, 400));
})();