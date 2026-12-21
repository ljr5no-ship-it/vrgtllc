/* vx-duel.js - race a friend with a share code.
   One player makes a race and gets a six-letter code; friends type it in. Everyone in the
   lobby picks a car from their garage and marks themselves ready; the host also picks the
   track and starts. Each player drives their own
   physics; positions travel over a Supabase realtime channel named after the code, and the
   other drivers are drawn on track and counted in the standings. No rivals, 3 laps. */
(() => {
'use strict';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 6;
const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => ABC[b % ABC.length]).join('');
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const online = () => typeof Site !== 'undefined' && Site.ok && Site.user;
const myName = () => (Site.me && Site.me.username) || 'Driver';

let ch = null, code = '', joinedAt = 0, roster = [], racing = false, lastSend = 0, starting = false;
const peers = new Map(); // id -> { name, car, pose, total, laps, finished, finishT, seen }

/* ---------- lobby screen ---------- */
const sec = document.createElement('section');
sec.className = 'screen dark'; sec.id = 'duel'; sec.hidden = true;
sec.innerHTML = `<div class="d-top"><button type="button" class="btn slim d-back">Back</button><h2>Race a friend</h2></div>
<div class="d-side">
  <div class="d-start">
    <h3>Race a friend</h3>
    <p class="s-note">Make a race and send the code to your friends, or type the code a friend sent you. Up to ${MAX} drivers.</p>
    <button type="button" class="btn go d-make">Create a race</button>
    <div class="d-or">or join one</div>
    <form class="d-join"><input class="d-in" maxlength="6" autocomplete="off" spellcheck="false" placeholder="CODE" aria-label="Race code"><button class="btn d-go">Join</button></form>
  </div>
  <div class="d-lobby" hidden>
    <h3 class="d-name"></h3><dl class="specs d-specs"></dl>
    <div class="d-codebox" style="margin-top:18px"><small>Race code</small><b class="d-code"></b><button type="button" class="btn slim d-copy">Copy</button></div>
    <ul class="d-list"></ul>
  </div>
  <p class="d-err" role="alert"></p>
</div>
<div class="d-rides" hidden>
  <div class="d-tabs" role="tablist"><button type="button" role="tab" data-t="car">Choose your car</button><button type="button" role="tab" data-t="track">Track</button></div>
  <div class="d-row d-cars"></div><div class="d-row d-tracks" hidden></div>
  <div class="d-acts"><p class="d-wait s-note"></p><button type="button" class="btn d-leave">Leave</button><button type="button" class="btn d-ready">Ready</button><button type="button" class="btn go d-startbtn">Start race</button></div>
</div>`;
document.body.append(sec);
const q = s => sec.querySelector(s);
const err = t => { q('.d-err').textContent = t || ''; };

/* ---------- car and track select ---------- */
let track = 0, ready = false, tab = 'car', drawn = '';
const isMine = i => !CONFIG.vehicles[i].hidden && (!VX.Prog || VX.Prog.owns(i));
const myRides = () => CONFIG.vehicles.map((v, i) => i).filter(isMine).sort((a, b) => ladder(a) - ladder(b)); // slowest first
const suits = i => fits(CONFIG.vehicles[i], TRACKS[track].dirt);
/** If the host moves to a surface your ride can't race on, put you in your quickest one that can. */
function suit() { if (suits(settings.vehicle)) return; const o = myRides().filter(suits); if (o.length) pick(o[o.length - 1], true); }
function pick(i, quiet) {
  if (!suits(i) || !isMine(i)) return; settings.vehicle = i; saveSettings(); VX.Car.wantModel(i); if (UI.open === 'duel') showroom(); if (!quiet) try { Sound.click(); } catch (e) { /* muted */ }
  syncLobby(); send(); VX.enter?.(q('.d-specs'));
}
const send = () => { if (ch) ch.track(me()); };
function rows() {
  const cars = q('.d-cars'), tr = q('.d-tracks'), key = [track, myRides().join()].join('|');
  if (drawn !== key) { drawn = key; cars.innerHTML = ''; myRides().forEach((i, n) => { const v = CONFIG.vehicles[i], b = document.createElement('button'); b.type = 'button'; b.className = 'setup-ride'; b.dataset.i = i; b.style.setProperty('--i', n); b.disabled = !suits(i);
      b.innerHTML = `<strong>${esc(v.name)}</strong><small>${suits(i) ? v.real.hp.toLocaleString('en') + ' hp, ' + v.real.top + ' km/h' : TRACKS[track].dirt ? 'Tarmac only' : 'Dirt only'}</small><i class="pi pi-${v.real.pi[0].toLowerCase()}">${v.real.pi}</i>`; b.onclick = () => pick(i); cars.append(b); }); }
  if (!tr.children.length) TRACKS.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.style.setProperty('--i', Math.min(i, 9)); b.innerHTML = `<canvas></canvas><div><b>${esc(t.name)}</b><span>${t.dirt ? 'Dirt' : 'Paved'}</span></div>`; b.onclick = () => { if (!isHost()) return; track = i; suit(); syncLobby(); send(); }; tr.append(b);
    const src = $('tracks').children[i]?.querySelector('canvas'), c = b.firstChild; if (src && src.width) { c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); } });
  for (const b of cars.children) b.setAttribute('aria-pressed', String(+b.dataset.i === settings.vehicle));
  [...tr.children].forEach((b, i) => { b.setAttribute('aria-pressed', String(i === track)); b.disabled = !isHost(); });
  cars.hidden = tab !== 'car'; tr.hidden = tab !== 'track';
  for (const b of q('.d-tabs').children) { b.setAttribute('aria-selected', String(b.dataset.t === tab)); if (b.dataset.t === 'track') b.textContent = 'Track: ' + TRACKS[track].name; }
}
for (const b of q('.d-tabs').children) b.onclick = () => { tab = b.dataset.t; rows(); q(tab === 'car' ? '.d-cars' : '.d-tracks').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); };
for (const r of sec.querySelectorAll('.d-row')) r.addEventListener('wheel', e => { if (!e.deltaX) r.scrollLeft += e.deltaY; }, { passive: true });
q('.d-ready').onclick = () => { ready = !ready; syncLobby(); send(); };

function open() {
  if (!online()) { UI.toast('Sign in to race friends.'); return; }
  err(''); show(); UI.show('duel');
  setTimeout(() => (ch ? q('.d-startbtn') : q('.d-make')).focus(), 30);
}
function show() { q('.d-start').hidden = !!ch; q('.d-lobby').hidden = q('.d-rides').hidden = !ch; if (ch) syncLobby(); }
q('.d-back').onclick = () => { UI.show('menu'); };
const backTo = UI.back.bind(UI); UI.back = function () { return this.open === 'duel' ? UI.show('menu') : backTo(); };
q('.d-make').onclick = () => join(makeCode());
q('.d-join').onsubmit = e => { e.preventDefault(); const c = q('.d-in').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return err('Codes are six letters and numbers.'); join(c); };
q('.d-in').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
q('.d-copy').onclick = async () => { try { await navigator.clipboard.writeText(code); UI.toast('Code copied: ' + code); } catch (e) { UI.toast('Your code is ' + code); } };
q('.d-leave').onclick = () => { leave(); show(); };
q('.d-startbtn').onclick = () => {
  if (!isHost() || roster.length < 2 || !allReady()) return;
  ch.send({ type: 'broadcast', event: 'start', payload: { track, by: Site.user.id } });
  go(track);
};

const me = () => ({ name: myName(), veh: settings.vehicle, at: joinedAt, track, ready });
const allReady = () => roster.every(r => r.id === Site.user.id || r.ready);
const isHost = () => !!roster.length && roster[0].id === Site.user.id;

function join(c) {
  leave(); err(''); code = c; joinedAt = Date.now(); track = settings.track; ready = false; tab = 'car'; VX.Prog?.keepLegal();
  ch = Site.db.channel('vx-duel-' + code, { config: { presence: { key: Site.user.id }, broadcast: { self: false } } });
  ch.on('presence', { event: 'sync' }, () => {
    const st = ch.presenceState(); roster = Object.entries(st).map(([id, m]) => ({ id, ...m[0] })).sort((a, b) => a.at - b.at);
    if (roster.length > MAX && roster.findIndex(r => r.id === Site.user.id) >= MAX) { leave(); show(); err('That race is full.'); return; }
    syncLobby();
  });
  ch.on('broadcast', { event: 'start' }, ({ payload: p }) => { if (p && roster[0] && p.by === roster[0].id && Number.isInteger(p.track) && TRACKS[p.track]) go(p.track); });
  ch.on('broadcast', { event: 'pose' }, ({ payload: p }) => pose(p));
  ch.on('broadcast', { event: 'done' }, ({ payload: p }) => { const e = p && peers.get(p.id); if (e && Number.isFinite(p.finishT)) { e.finished = true; e.finishT = p.finishT; if (UI.open === 'results') table(); } });
  ch.subscribe(s => { if (s === 'SUBSCRIBED') send(); else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { err('Could not connect. Check your connection and try again.'); leave(); show(); } });
  show();
}
function leave() { if (ch) { try { Site.db.removeChannel(ch); } catch (e) { /* gone */ } } ch = null; roster = []; peers.clear(); racing = false; tags.innerHTML = ''; }
function syncLobby() {
  if (!ch) return;
  q('.d-code').textContent = code;
  const host = isHost();
  if (!host && roster[0] && TRACKS[roster[0].track] && roster[0].track !== track) { track = roster[0].track; suit(); }
  const name = CONFIG.vehicles[settings.vehicle].name;
  if (q('.d-name').textContent !== name) { q('.d-name').textContent = name; q('.d-specs').innerHTML = VX.specRow(settings.vehicle).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
  const html = roster.map((r, i) => `<li><b>${esc(r.name || 'Driver')}${r.id === Site.user.id ? ' (you)' : ''}${i === 0 ? '<em>Host</em>' : ''}</b><small>${esc((CONFIG.vehicles[r.veh] || {}).name || '')}</small><span class="st${r.ready || i === 0 ? ' rdy' : ''}">${i === 0 ? '' : r.ready ? 'Ready' : 'Choosing'}</span></li>`).join('') || '<li><b>Connecting…</b></li>';
  if (q('.d-list').dataset.html !== html) { q('.d-list').innerHTML = html; q('.d-list').dataset.html = html; }
  rows();
  const go = q('.d-startbtn'), rd = q('.d-ready'); go.hidden = !host; rd.hidden = host; go.disabled = roster.length < 2 || !allReady(); rd.textContent = ready ? 'Ready' : 'Ready up'; rd.classList.toggle('is-ready', ready);
  q('.d-wait').textContent = host ? (roster.length < 2 ? 'Send the code to a friend. The race can start once someone joins.' : allReady() ? 'Everyone is ready.' : 'Waiting for everyone to pick a car and ready up.') : ready ? 'Waiting for the host to start the race.' : 'Pick your car, then ready up.';
}

/* ---------- the race ---------- */
function go(at) {
  if (starting) return; starting = true; track = at; ready = false;
  VX.Prog?.keepLegal(); suit(); VX.setMode?.('race');
  settings.track = at; racing = true; peers.clear();
  for (const r of roster) if (r.id !== Site.user.id) peers.set(r.id, { name: r.name || 'Driver', car: null, pose: null, total: 0, laps: 0, finished: false, finishT: 0, seen: 0 });
  const n = CONFIG.race.rivals; CONFIG.race.rivals = 0;
  try { startSession('race'); restart(false); } finally { CONFIG.race.rivals = n; starting = false; }
  G.duel = true;
}
function pose(p) {
  if (!racing || !p || typeof p.id !== 'string') return;
  const e = peers.get(p.id); if (!e || p.track !== G.trk?.id || !Array.isArray(p.v) || p.v.length !== 13 || !p.v.every(Number.isFinite)) return;
  if (!e.car || e.car.veh !== p.veh) { if (!CONFIG.vehicles[p.veh] || !PAINTS[p.color]) return; VX.Car.wantModel(p.veh); e.car = newCar(p.veh, p.color); [e.car.rx, e.car.ry, e.car.rz] = p.v; e.car.bf = [1, 0, 0]; e.car.bu = [0, 1, 0]; }
  e.pose = p.v; e.total = +p.total || 0; e.laps = +p.laps || 0; e.seen = performance.now();
}
const tags = document.createElement('div'); tags.className = 'd-tags'; document.body.append(tags);
const origRender = R3.render;
R3.render = function (cars, count, ghosts, gc, focus) {
  const live = [];
  if (racing && G.duel && (G.phase === 'run' || G.phase === 'count')) {
    const now = performance.now();
    for (const e of peers.values()) {
      if (!e.car || !e.pose || now - e.seen > 5000) continue;
      const c = e.car, p = e.pose, k = 0.25;
      c.rx += (p[0] - c.rx) * k; c.ry += (p[1] - c.ry) * k; c.rz += (p[2] - c.rz) * k;
      c.ra = p[3]; c.spin = p[4]; c.steer = p[5]; c.roll = p[6];
      for (let i = 0; i < 3; i++) { c.bf[i] += (p[7 + i] - c.bf[i]) * k; c.bu[i] += (p[10 + i] - c.bu[i]) * k; }
      live.push(c);
    }
  }
  const r = origRender.call(this, live.length ? [...cars.slice(0, count), ...live] : cars, count + live.length, ghosts, gc, focus);
  if (racing && G.duel) duelTick(live);
  return r;
};
function duelTick(live) {
  const p = G.player; if (!p || !ch) return;
  const now = performance.now();
  if ((G.phase === 'run' || G.phase === 'count') && now - lastSend > 80) {
    lastSend = now;
    ch.send({ type: 'broadcast', event: 'pose', payload: { id: Site.user.id, track: G.trk.id, veh: p.veh, color: p.color, total: p.total || 0, laps: p.laps || 0,
      v: [p.rx, p.ry, p.rz, p.ra, p.spin || 0, p.steer || 0, p.roll || 0, p.bf ? p.bf[0] : 1, p.bf ? p.bf[1] : 0, p.bf ? p.bf[2] : 0, p.bu ? p.bu[0] : 0, p.bu ? p.bu[1] : 1, p.bu ? p.bu[2] : 0] } }).catch(() => {});
  }
  // standings: count friends ahead of you
  if (G.phase === 'run' && !p.finished) { let ahead = 0; for (const e of peers.values()) if (e.finished || e.total > (p.total || 0)) ahead++; const local = G.cars.filter(c => c !== p && (c.finished || c.total > p.total)).length; G.place = 1 + local + ahead; }
  // name tags over the other drivers
  let html = '';
  const m = R3.vp, W = innerWidth, H = innerHeight;
  if (m) for (const e of peers.values()) { if (!e.car || !e.pose) continue; const x = e.car.rx, y = e.car.rz + 16, z = e.car.ry, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < 1) continue;
    const sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; if (Math.abs(sx) > 1.1 || Math.abs(sy) > 1.1) continue;
    html += `<span style="left:${((sx + 1) / 2 * W).toFixed(0)}px;top:${((1 - sy) / 2 * H).toFixed(0)}px">${esc(e.name)}</span>`; }
  if (tags.innerHTML !== html) tags.innerHTML = html;
}
/* finishing: tell the others, then show everyone in the table */
const origRaceTable = raceTable;
function table() {
  origRaceTable();
  if (!G.duel) return;
  const p = G.player, rows = [{ name: 'You', me: true, finished: p.finished, t: p.finishT, total: p.total }];
  for (const e of peers.values()) rows.push({ name: e.name, finished: e.finished, t: e.finishT, total: e.total });
  rows.sort((a, b) => (a.finished ? 0 : 1) - (b.finished ? 0 : 1) || (a.finished ? a.t - b.t : b.total - a.total));
  G.place = rows.findIndex(r => r.me) + 1;
  $('rTitle').textContent = G.place === 1 ? 'You won' : 'You finished ' + ordinal(G.place);
  $('list').innerHTML = rows.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.finished ? (i ? '+' + (r.t - rows[0].t).toFixed(3) : fmt(r.t)) : 'Still racing'}</td></tr>`).join('');
}
raceTable = table; // eslint-disable-line no-global-assign
const prevShow = UI.show;
UI.show = function (id) {
  if (id === 'results' && G.duel && G.player?.finished) { let k = 1; for (const e of peers.values()) if (e.finished && e.finishT < G.player.finishT) k++; G.place = k; }
  if (id === 'results' && G.duel && ch && G.player?.finished) ch.send({ type: 'broadcast', event: 'done', payload: { id: Site.user.id, finishT: G.player.finishT } }).catch(() => {});
  if (id === 'menu' || id === 'select') { if (G.duel) { G.duel = false; racing = false; tags.innerHTML = ''; } }
  const r = prevShow.apply(this, arguments);
  if (id === 'duel') { showroom(); } if ((id === 'menu' || id === 'duel') && ch) syncLobby();
  return r;
};
VX.duel = { open, get code() { return code; } };
// the home page's "Race a friend" card opens race.html?duel=1
if (new URLSearchParams(location.search).has('duel')) VX.afterBoot.push(() => setTimeout(() => { if (online()) open(); else if (typeof Site !== 'undefined') Site.onUser(u => { if (u && !ch) open(); }); }, 400));
})();
