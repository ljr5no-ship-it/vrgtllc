/* vx-ui2.js - builds the Apex Riot menus; all styling lives in vx-game.css.
   One layer on top of the older screens: a top bar with your level and coins, a row of big
   tiles on the main menu, settings in tabs, and card-style pause and results screens.
   It reuses the engine's own buttons (data-a), so every action still goes through act(). */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
document.body.classList.add('ui2');

const ICON = {
  race: '<svg viewBox="0 0 24 24"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg>',
  trial: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 13V9m-3-7h6"/></svg>',
  duel: '<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 20c.6-3.6 2.8-5.6 5.5-5.6s4.9 2 5.5 5.6M14 15c.9-.6 1.9-.9 3-.9 2.3 0 4 1.6 4.5 4.9"/></svg>',
  garage: '<svg viewBox="0 0 24 24"><path d="M4 15l2-5c.4-1 1.2-1.6 2.3-1.6h7.4c1.1 0 1.9.6 2.3 1.6l2 5v4H4z"/><circle cx="8" cy="15.5" r="1.4"/><circle cx="16" cy="15.5" r="1.4"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
  flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
  vs: '<svg viewBox="0 0 24 24"><path d="M3 6l3.5 10L10 6M21 7.5c-.8-1-2-1.5-3.3-1.5-1.6 0-2.9.9-2.9 2.3 0 3.2 6.4 2 6.4 5.4 0 1.4-1.4 2.4-3.2 2.4-1.4 0-2.7-.6-3.4-1.6"/></svg>',
  crown: '<svg viewBox="0 0 24 24"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  drift: '<svg viewBox="0 0 24 24"><path d="M3 17c4 0 5-10 9-10s5 10 9 10"/><circle cx="7" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 13V9m-3-7h6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>',
  restart: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5"/></svg>',
  exit: '<svg viewBox="0 0 24 24"><path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10c0-1.2 1.1-1.8 2.5-1.8s2.5.6 2.5 1.6c0 2.4-5 1.3-5 3.9 0 1 1.1 1.8 2.5 1.8s2.5-.6 2.5-1.8"/></svg>'
};

/* ---------- main menu ---------- */
const menu = $('menu');
const find = a => menu.querySelector(`.btn[data-a="${a}"]`);
function tile(cls, icon, title, sub, onpick, tag, art) {
  const b = el('button', 'm-tile ' + cls, `<i class="art" style="background-image:url(art-mode-${art}.jpg)"></i>${tag ? `<span class="tag">${tag}</span>` : ''}<b></b><small></small>`);
  b.type = 'button'; b.querySelector('b').textContent = title; b.querySelector('small').textContent = sub;
  b.onclick = onpick; return b;
}
const top = el('div', 'm-top', '<div class="m-brand"><b>Vergent<i>X</i></b><small>Apex Riot</small></div>');
const games = el('button', 'm-link', `<span class="ui2-ico">${ICON.back}</span><span>All games</span>`);
games.type = 'button'; games.onclick = () => find('all')?.click();
const link = (icon, label, fn) => { const b = el('button', 'm-link', `<span class="ui2-ico">${ICON[icon]}</span><span>${label}</span>`); b.type = 'button'; b.onclick = fn; return b; };
top.append(link('garage', 'Garage', () => (VX.garage ? VX.garage.open() : find('race')?.click())), link('settings', 'Settings', () => find('settings')?.click()), games);
const tiles = el('div', 'm-tiles');
const modes = VX.modes || [{ id: 'race', name: 'Race', sub: '3 laps against 5 rivals.', base: 'race', icon: 'flag', main: true }, { id: 'trial', name: 'Time trial', sub: 'Chase your ghost.', base: 'trial', icon: 'timer' }];
const start = m => VX.playMode ? VX.playMode(m.id) : find(m.base)?.click();
modes.forEach((m, i) => { const b = tile(m.main ? 'main' : '', m.icon in ICON ? m.icon : 'flag', m.name, m.sub, () => start(m), m.id === 'elim' || m.id === 'pro' ? 'Hard' : '', m.id); b.style.setProperty('--i', i); tiles.append(b);
  if (i === 0) { const d = tile('friend', 'duel', 'Race a friend', 'Share a code and race head to head.', () => VX.duel ? VX.duel.open() : UI.toast('Friend races are loading. Try again in a moment.'), 'Online', 'friend'); d.style.setProperty('--i', 1); tiles.append(d); } });
[...tiles.children].forEach((b, i) => b.style.setProperty('--i', i));
const side = el('div', 'm-side');
const ride = el('div', 'm-ride', '<small>Your ride</small><b></b><p></p>');
side.append(ride);
menu.prepend(top);
menu.append(tiles, side);
function syncMenu() {
  const lvl = menu.querySelector('.vx-lvl'); if (lvl && lvl.parentElement !== top) top.append(lvl);
  const day = menu.querySelector('.vx-daily'); if (day && day.parentElement !== side) side.append(day);
  for (const b of menu.querySelectorAll(':scope > .btn')) b.tabIndex = -1;
  const v = CONFIG.vehicles[settings.vehicle]; if (!v) return;
  ride.querySelector('b').textContent = v.name;
  const P = VX.Prog, next = P && CONFIG.vehicles.map((o, i) => [o, i]).filter(([o, i]) => !o.hidden && P.price(i)).sort((a, b) => { const x = P.price(a[1]), y = P.price(b[1]); return (x.lvl || 99) - (y.lvl || 99) || x.coins - y.coins; })[0];
  const p = ride.querySelector('p');
  if (next) { const pr = P.price(next[1]); p.innerHTML = 'Next unlock: <em></em>'; p.querySelector('em').textContent = next[0].name + (pr.lvl ? ' at level ' + pr.lvl : '') + (pr.coins ? (pr.lvl ? ' or ' : ' for ') + pr.coins.toLocaleString('en') + ' coins' : ''); }
  else p.textContent = v.note;
}
if (VX.Prog) VX.Prog.onChange.add(syncMenu);
VX.afterBoot.push(() => { syncMenu(); setTimeout(syncMenu, 0); });

/* ---------- settings in tabs ---------- */
const S = $('settings');
function buildSettings() {
  if (S.querySelector('.s-wrap')) return;
  const cols = S.querySelector('.cols'), parts = [...cols.children];
  const wrap = el('div', 's-wrap ui2-card'), nav = el('nav', 's-nav'), body = el('div', 's-body');
  const head = el('div', 'ui2-head', `<button type="button" class="ui2-back ui2-ico" aria-label="Back">${ICON.back}</button><h2>Settings</h2>`);
  head.querySelector('button').onclick = () => S.querySelector('[data-a=back]').click();
  nav.setAttribute('role', 'tablist'); nav.append(head);
  const rider = el('div'); rider.append($('gear'), el('p', 's-note', 'Your jacket and gloves, worn on every bike. Click one to change its colour.')); rider.lastChild.style.marginTop = '14px';
  const data = parts[3]; const p = data.querySelector('p'); if (p) p.className = 's-note';
  const panes = [['Sound and display', parts[0]], ['Ghosts', parts[1]], ['Controls', parts[2]], ['Rider', rider], ['Saved data', data]];
  panes.forEach(([name, pane], i) => {
    const t = el('button', 's-tab'); t.type = 'button'; t.textContent = name; t.setAttribute('role', 'tab');
    t.onclick = () => { nav.querySelectorAll('.s-tab').forEach((x, k) => x.setAttribute('aria-selected', String(k === i))); body.querySelectorAll(':scope > .cols > *').forEach((x, k) => { x.hidden = k !== i; }); };
    nav.append(t); cols.append(pane); pane.hidden = i !== 0; if (!i) t.setAttribute('aria-selected', 'true');
  });
  const gh = parts[1]; if (gh && !gh.querySelector('h3')) gh.prepend(el('h3', '', 'Ghosts'));
  body.append(cols); wrap.append(nav, body); S.append(wrap);
}

/* ---------- pause: what you're driving, one big resume, the rest as tiles ---------- */
function buildPause() {
  const P = $('pause'), panel = P.querySelector('.pause-panel'), box = P.querySelector('.pause-actions'); if (!box) return;
  if (!box.querySelector('.p-head')) {
    const head = el('div', 'p-head', '<small>Paused</small><h2>Take a breather</h2><div class="p-meta"></div>');
    const old = box.querySelector('h2'); if (old) old.remove();
    box.prepend(head);
    const label = { resume: ['play', 'Resume', 'Esc'], restart: ['restart', 'Restart', 'R'], settings: ['settings', 'Settings', ''], finish: ['flag', 'Finish session', ''], quit: ['map', 'Change track', ''], all: ['grid', 'All games', ''] };
    const grid = el('div', 'p-grid');
    for (const b of [...box.querySelectorAll('.btn')]) { const k = label[b.dataset.a] || label[b.id === 'finishBtn' ? 'finish' : '']; if (!k) continue;
      b.innerHTML = `<span class="ui2-ico">${ICON[k[0]]}</span><span class="p-l"></span>${k[2] ? '<kbd>' + k[2] + '</kbd>' : ''}`; b.querySelector('.p-l').textContent = k[1];
      if (b.dataset.a !== 'resume') grid.append(b); }
    box.append(grid);
  }
  const meta = box.querySelector('.p-meta'), v = CONFIG.vehicles[G.player ? G.player.veh : settings.vehicle], m = (VX.modes || []).find(x => x.id === VX.modeId);
  meta.innerHTML = ''; for (const s of [m ? m.name : (G.mode === 'race' ? 'Race' : 'Time trial'), G.trk ? (G.trk.def || SB.cur || {}).name : '', v ? v.name : '']) if (s) meta.append(el('span', '', s.replace(/[<>&]/g, '')));
  [...box.querySelectorAll('.btn')].forEach((b, i) => b.style.setProperty('--i', i));
}

/* ---------- pause, results, confirm as cards ---------- */
function buildCards() {
  const R = $('results');
  if (!R.querySelector('.r-card')) {
    const card = el('div', 'r-card ui2-card'), acts = el('div', 'r-acts');
    const kids = [...R.children];
    for (const k of kids) { if (k.classList.contains('btn')) acts.append(k); else card.append(k); }
    card.append(acts); R.append(card);
    const keep = new MutationObserver(() => { for (const k of [...R.children]) if (k !== card) { if (k.classList.contains('btn')) acts.append(k); else card.insertBefore(k, acts); } });
    keep.observe(R, { childList: true });
  }
  const C = $('confirm');
  if (!C.querySelector('.c-card')) { const card = el('div', 'c-card ui2-card'), st = el('div', 'ui2-stack'); for (const k of [...C.children]) (k.classList.contains('btn') ? st : card).append(k); card.append(st); C.append(card); }
}

const prevShow = UI.show;
UI.show = function (id) {
  if (id === 'settings') buildSettings();
  if (id === 'results' || id === 'confirm') buildCards();
  if (id === 'pause') buildPause();
  const r = prevShow.apply(this, arguments);
  if (id === 'menu' || id == null) syncMenu();
  if (id === 'menu') setTimeout(() => tiles.firstElementChild.focus({ preventScroll: true }), 30);
  return r;
};
})();

/* every pop-up message clears itself within 5 seconds */
(() => { const t = UI.toast; if (t) UI.toast = function (msg, dur) { return t.call(this, msg); };
  const m = UI.msg; if (m) UI.msg = function (big, sub, cls, dur) { return m.call(this, big, sub, cls, dur == null ? dur : Math.min(dur, 5)); }; })(); // game timers count seconds