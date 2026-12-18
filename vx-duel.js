/* vx-duel.js - race a friend with a share code.
   One player makes a race and gets a six-letter code; friends type it in. Everyone in the
   lobby shows up live; the host picks the circuit and starts. Each player drives their own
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
sec.innerHTML = `<div class="d-card ui2-card">
  <div class="ui2-head"><button type="button" class="ui2-back ui2-ico d-back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>Race a friend</h2></div>
  <div class="d-start">
    <p class="s-note">Make a race and send the code to your friends, or type the code a friend sent you. Up to ${MAX} drivers.</p>
    <button type="button" class="btn go d-make">Create a race</button>
    <div class="d-or">or join one</div>
    <form class="d-join"><input class="d-in" maxlength="6" autocomplete="off" spellcheck="false" placeholder="CODE" aria-label="Race code"><button class="btn d-go">Join</button></form>
  </div>
  <div class="d-lobby" hidden>
    <div class="d-codebox"><small>Race code</small><b class="d-code"></b><button type="button" class="btn d-copy">Copy</button></div>
    <h3>Drivers</h3><ul class="d-list"></ul>
    <label class="d-trackrow">Circuit <select class="d-track"></select></label>
    <p class="d-wait s-note"></p>
    <div class="d-acts"><button type="button" class="btn go d-startbtn">Start race</button><button type="button" class="btn d-leave">Leave</button></div>
  </div>
  <p class="d-err" role="alert"></p>
</div>`;
document.body.append(sec);
const q = s => sec.querySelector(s);
const css = `
html.vx body.ui2 #duel:not([hidden]){display:grid!important;place-items:center;padding:24px!important;background:rgba(5,6,10,.72)!important;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
#duel .d-card{width:min(520px,100%);padding:26px}
#duel .btn{width:100%;margin:0!important;padding:15px 18px!important;border-radius:12px!important;border:0!important;background:rgba(255,255,255,.06)!important;box-shadow:inset 0 0 0 1px var(--u-ln)!important;color:var(--u-tx)!important;font-weight:700!important;font-size:16px!important;letter-spacing:.06em;text-transform:uppercase;clip-path:none!important}
#duel .btn:hover{background:rgba(255,255,255,.11)!important}
#duel .btn.go{background:var(--u-acc)!important;color:var(--u-ink)!important;box-shadow:none!important}
#duel .btn:disabled{opacity:.45;cursor:not-allowed}
#duel .d-or{margin:18px 0 10px;font-size:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--u-tx2);text-align:center}
#duel .d-join{display:grid;grid-template-columns:1fr 120px;gap:8px}
#duel .d-in{height:52px;border-radius:12px;border:0;background:rgba(0,0,0,.35);box-shadow:inset 0 0 0 1px var(--u-ln2);color:var(--u-tx);font:inherit;font-size:24px;font-weight:800;letter-spacing:.35em;text-align:center;text-transform:uppercase}
#duel .d-in:focus{outline:2px solid var(--u-acc)}
#duel .d-codebox{display:grid;grid-template-columns:1fr auto;align-items:center;gap:4px 12px;padding:16px 18px;border-radius:14px;background:rgba(255,208,46,.08);box-shadow:inset 0 0 0 1px rgba(255,208,46,.25)}
#duel .d-codebox small{grid-column:1/-1;font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--u-tx2)}
#duel .d-code{font-size:40px;font-weight:800;letter-spacing:.28em;color:var(--u-acc)}
#duel .d-copy{width:auto!important;padding:12px 18px!important}
#duel h3{margin:20px 0 8px;font-size:12px;letter-spacing:.2em;color:var(--u-tx2)}
#duel .d-list{list-style:none;margin:0;padding:0}
#duel .d-list li{display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid var(--u-ln);font-weight:700}
#duel .d-list li small{margin-left:auto;font-weight:500;color:var(--u-tx2)}
#duel .d-list li em{font-style:normal;font-size:10px;letter-spacing:.14em;padding:3px 7px;border-radius:5px;background:var(--u-acc);color:var(--u-ink)}
#duel .d-trackrow{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px;font-weight:700}
#duel .d-track{flex:1;max-width:280px;height:44px;border-radius:10px;border:0;padding:0 12px;background:rgba(0,0,0,.35);box-shadow:inset 0 0 0 1px var(--u-ln2);color:var(--u-tx);font:inherit;font-size:15px}
#duel .d-acts{display:grid;grid-template-columns:2fr 1fr;gap:8px;margin-top:14px}
#duel .d-err{min-height:1em;margin:12px 0 0;color:#ff9aa6;font-size:14px}
.d-tags{position:fixed;inset:0;pointer-events:none;z-index:3}
.d-tags span{position:absolute;transform:translate(-50%,-100%);padding:3px 8px;border-radius:6px;background:rgba(8,9,13,.75);color:#fff;font-weight:700;font-size:12px;white-space:nowrap}
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
const err = t => { q('.d-err').textContent = t || ''; };

for (const [i, t] of TRACKS.entries()) { const o = document.createElement('option'); o.value = i; o.textContent = t.name + (t.dirt ? ' (dirt)' : ''); q('.d-track').append(o); }

function open() {
  if (!online()) { UI.toast('Sign in to race friends.'); return; }
  err(''); show(); UI.show('duel');
  setTimeout(() => (ch ? q('.d-startbtn') : q('.d-make')).focus(), 30);
}
function show() { q('.d-start').hidden = !!ch; q('.d-lobby').hidden = !ch; if (ch) syncLobby(); }
q('.d-back').onclick = () => { UI.show('menu'); };
q('.d-make').onclick = () => join(makeCode());
q('.d-join').onsubmit = e => { e.preventDefault(); const c = q('.d-in').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return err('Codes are six letters and numbers.'); join(c); };
q('.d-in').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
q('.d-copy').onclick = async () => { try { await navigator.clipboard.writeText(code); UI.toast('Code copied: ' + code); } catch (e) { UI.toast('Your code is ' + code); } };
q('.d-leave').onclick = () => { leave(); show(); };
q('.d-track').onchange = () => { if (isHost()) ch.track(me()); };
q('.d-startbtn').onclick = () => {
  if (!isHost() || roster.length < 2) return;
  const track = +q('.d-track').value;
  ch.send({ type: 'broadcast', event: 'start', payload: { track, by: Site.user.id } });
  go(track);
};

const me = () => ({ name: myName(), veh: settings.vehicle, at: joinedAt, track: +q('.d-track').value });
const isHost = () => !!roster.length && roster[0].id === Site.user.id;

function join(c) {
  leave(); err(''); code = c; joinedAt = Date.now();
  ch = Site.db.channel('vx-duel-' + code, { config: { presence: { key: Site.user.id }, broadcast: { self: false } } });
  ch.on('presence', { event: 'sync' }, () => {
    const st = ch.presenceState(); roster = Object.entries(st).map(([id, m]) => ({ id, ...m[0] })).sort((a, b) => a.at - b.at);
    if (roster.length > MAX && roster.findIndex(r => r.id === Site.user.id) >= MAX) { leave(); show(); err('That race is full.'); return; }
    syncLobby();
  });
  ch.on('broadcast', { event: 'start' }, ({ payload: p }) => { if (p && roster[0] && p.by === roster[0].id && Number.isInteger(p.track) && TRACKS[p.track]) go(p.track); });
  ch.on('broadcast', { event: 'pose' }, ({ payload: p }) => pose(p));
  ch.on('broadcast', { event: 'done' }, ({ payload: p }) => { const e = p && peers.get(p.id); if (e && Number.isFinite(p.finishT)) { e.finished = true; e.finishT = p.finishT; if (UI.open === 'results') table(); } });
  ch.subscribe(s => { if (s === 'SUBSCRIBED') ch.track(me()); else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { err('Could not connect. Check your connection and try again.'); leave(); show(); } });
  show();
}
function leave() { if (ch) { try { Site.db.removeChannel(ch); } catch (e) { /* gone */ } } ch = null; roster = []; peers.clear(); racing = false; tags.innerHTML = ''; }
function syncLobby() {
  if (!ch) return;
  q('.d-code').textContent = code;
  const host = isHost();
  q('.d-list').innerHTML = roster.map((r, i) => `<li>${esc(r.name || 'Driver')}${i === 0 ? ' <em>HOST</em>' : ''}${r.id === Site.user.id ? ' (you)' : ''}<small>${esc((CONFIG.vehicles[r.veh] || {}).name || '')}</small></li>`).join('') || '<li>Connecting…</li>';
  const sel = q('.d-track'); sel.disabled = !host;
  if (!host && roster[0] && Number.isInteger(roster[0].track)) sel.value = roster[0].track;
  q('.d-startbtn').hidden = !host;
  q('.d-startbtn').disabled = roster.length < 2;
  q('.d-wait').textContent = host ? (roster.length < 2 ? 'Send the code to a friend. The race can start once someone joins.' : 'Everyone is in. Start when ready.') : 'Waiting for the host to start the race.';
}

/* ---------- the race ---------- */
function go(track) {
  if (starting) return; starting = true;
  VX.Prog?.keepLegal(); VX.setMode?.('race');
  settings.track = track; racing = true; peers.clear();
  for (const r of roster) if (r.id !== Site.user.id) peers.set(r.id, { name: r.name || 'Driver', car: null, pose: null, total: 0, laps: 0, finished: false, finishT: 0, seen: 0 });
  const n = CONFIG.race.rivals; CONFIG.race.rivals = 0;
  try { startSession('race'); restart(false); } finally { CONFIG.race.rivals = n; starting = false; }
  G.duel = true;
}
function pose(p) {
  if (!racing || !p || typeof p.id !== 'string') return;
  const e = peers.get(p.id); if (!e || p.track !== G.trk?.id || !Array.isArray(p.v) || p.v.length !== 13 || !p.v.every(Number.isFinite)) return;
  if (!e.car || e.car.veh !== p.veh) { if (!CONFIG.vehicles[p.veh] || !PAINTS[p.color]) return; e.car = newCar(p.veh, p.color); [e.car.rx, e.car.ry, e.car.rz] = p.v; e.car.bf = [1, 0, 0]; e.car.bu = [0, 1, 0]; }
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
  if (id === 'menu' && ch) syncLobby();
  return r;
};
VX.duel = { open, get code() { return code; } };
// the home page's "Race a friend" card opens race.html?duel=1
if (new URLSearchParams(location.search).has('duel')) VX.afterBoot.push(() => setTimeout(() => { if (online()) open(); else if (typeof Site !== 'undefined') Site.onUser(u => { if (u && !ch) open(); }); }, 400));
})();
