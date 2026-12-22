/* vx-board.js - the best lap of every player, for every track.
   Time-trial laps are sent to the leaderboard by themselves. The three owner-only cars do not count. */
(() => {
'use strict';
const $ = id => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
const B = () => typeof Site !== 'undefined' && Site.Board && Site.user ? Site.Board : null, clock = ms => fmt(ms / 1000);
const carName = id => { const v = CONFIG.vehicles.find(q => q.id === id); return v ? v.name : ''; }, trackOf = id => TRACKS.findIndex(t => t.id === id);
/** Too quick to be a real lap: nobody averages more than this. */
const real = (row, i) => row.ms / 1000 > built(i).L / 1150;
const top = async i => (await B().top(TRACKS[i].id)).filter(r => real(r, i));

/* every finished time-trial lap */
const _lap = lapDone;
lapDone = function (c) { // eslint-disable-line no-global-assign
  const T = c.eventT, v = CONFIG.vehicles[c.veh], r = _lap.apply(this, arguments); if (c === G.player && G.trk.def && !v.only && B() && B().lap(G.trk.def.id, T, v.id)) best.set(G.trk.def.id, 0); return r;
};

/* ---------- the leaderboard screen ---------- */
const sec = el('section', 'screen'); sec.id = 'board'; sec.hidden = true;
sec.innerHTML = '<div class="d-top"><button type="button" class="btn slim b-back">Back</button><h2>Leaderboards</h2></div><div class="b-main"><nav class="b-tracks" aria-label="Track"></nav><div class="b-body"><div class="b-head"><canvas></canvas><div><h3></h3><p></p></div><button type="button" class="btn go b-race">Set a time</button></div><p class="b-note" role="status"></p><ol class="b-list"></ol></div></div>';
$('results').after(sec); const q = s => sec.querySelector(s); let at = 0, run = 0, from = 'menu';
TRACKS.forEach((t, i) => { const b = el('button', '', t.name); b.type = 'button'; b.append(el('small', '', t.dirt ? 'Dirt' : 'Tarmac')); b.style.setProperty('--i', Math.min(i, 12)); b.onclick = () => show(i); q('.b-tracks').append(b); });
q('.b-back').onclick = () => UI.show(from, false);
q('.b-race').onclick = () => { settings.track = at; saveSettings(); VX.playMode('trial'); };
function row(r, n) {
  const li = el('li', r.me ? 'me' : ''), face = el('i', 'ava'); li.style.setProperty('--i', Math.min(n, 12)); face.style.backgroundImage = `url("${String(Site.Look.face(r.avatar, r.id)).replace(/"/g, '%22')}")`;
  li.append(el('span', 'n', n), face, el('b', '', r.name + (r.me ? ' (you)' : '')), el('small', '', carName(r.car)), el('span', 't', clock(r.ms))); return li;
}
async function show(i) {
  at = i; const t = TRACKS[i], my = ++run, note = q('.b-note'), list = q('.b-list'); [...q('.b-tracks').children].forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); if (k === i) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  q('.b-head h3').textContent = t.name; const cv = q('canvas'), src = VX.cup && VX.cup.thumb(t.id); if (src) { cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); }
  q('.b-head p').textContent = 'Best single lap in time trial, any car you can unlock.'; list.textContent = ''; note.textContent = 'Loading times';
  try {
    if (!B()) throw new Error('Sign in to see the leaderboards.'); const all = await top(i); if (my !== run) return; const mine = all.findIndex(r => r.me); note.textContent = !all.length ? 'Nobody has set a time here yet. Be the first.' : (all.length === 1 ? '1 driver.' : all.length + ' drivers.') + (mine >= 0 ? ` You are ${ordinal(mine + 1)}.` : ' You have no time here yet.');
    all.slice(0, 50).forEach((r, k) => list.append(row(r, k + 1))); if (mine >= 50) list.append(row(all[mine], mine + 1));
  } catch (e) { if (my === run) note.textContent = 'The times could not be loaded. ' + e.message; }
}
function open(i = settings.track, back = 'menu') { from = back; UI.show('board', false); show(TRACKS[i] ? i : 0); }
const _back = UI.back; UI.back = function () { if (this.open === 'board') return UI.show(from, false); return _back.apply(this, arguments); };

/* ---------- where you stand, after a time trial and while choosing a track ---------- */
const best = new Map(); // track id -> its quickest line, or 0 while unknown
const line = el('button', 'b-rank'); line.type = 'button'; line.hidden = true; line.onclick = () => open(settings.track, 'results');
async function rank() {
  line.hidden = true; if (G.mode !== 'trial' || !G.laps.length || !B() || VX.modeId === 'drift') return; const i = settings.track, host = $('list'); host.after(line); line.textContent = 'Checking the leaderboard'; line.hidden = false;
  if (CONFIG.vehicles[G.player.veh].only) { line.textContent = 'Owner-only cars are not on the leaderboard. See the times'; return; }
  try { const all = await top(i), n = all.findIndex(r => r.me); if (UI.open !== 'results') return; line.textContent = n < 0 ? 'See the leaderboard' : `${ordinal(n + 1)} of ${all.length} on the ${TRACKS[i].name} leaderboard` + (n > 0 ? `, ${((all[n].ms - all[n - 1].ms) / 1000).toFixed(3)} s behind ${all[n - 1].name}` : ''); } catch (e) { line.textContent = 'The leaderboard could not be reached'; }
}
async function hint() {
  if (UI.open !== 'select' || UI.mode !== 'trial' || !B()) return; const i = settings.track, id = TRACKS[i].id, put = () => { const e = $('trackinfo'); if (best.get(id) && settings.track === i && UI.open === 'select' && !e.textContent.includes('Online best')) e.textContent += best.get(id); };
  if (best.get(id)) return put(); if (best.has(id) && best.get(id) !== 0) return; best.set(id, ''); try { const r = (await top(i))[0]; best.set(id, r ? ` Online best: ${clock(r.ms)} by ${r.me ? 'you' : r.name}.` : 0); put(); } catch (e) { best.delete(id); }
}
const _sync = UI.sync; UI.sync = function () { const r = _sync.apply(this, arguments); hint(); return r; };
const _show = UI.show; UI.show = function (id) { const r = _show.apply(this, arguments); if (id === 'results') rank(); return r; };
const nav = document.querySelector('.m-top'), first = nav && nav.querySelector('.m-link'); if (first) { const b = first.cloneNode(true); b.querySelector('span:last-child').textContent = 'Leaderboards'; b.onclick = () => open(); first.after(b); }
VX.board = { open, top };
})();