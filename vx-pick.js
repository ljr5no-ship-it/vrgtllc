/* vx-pick.js - every ride on one page: pictures, search, filters and sorting. One click picks a ride.
   VX.pick.open({ title, ok(i) -> '' or the reason it can't be used, onPick(i) }). VX.pick.art(el, i) paints a ride's picture. */
(() => {
'use strict';
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const SHEET = 'ae86 db5 etype charger turbo rx7 m3 challenger nsx supra r34 cayman corvette camaro lp500 m4 urus r8 c12 gtr db11 viperacr f40 xj220 amggt gt3rs huracan m570 taycan sesto turbos countach c8 centenario svj p720 veneno zonda divo veyron gemera regera gt lvn one1 agera tuatara pulse venom vetted viper ridge volt stroker nomad'.split(' '), COLS = 8, ROWS = Math.ceil(SHEET.length / COLS); // art-cars.jpg, in this order
const V = CONFIG.vehicles, num = n => n.toLocaleString('en'), TWO = { Aston: 'Aston Martin' };
const brand = v => { const w = v.name.split(' ')[0]; return v.only ? 'Owner only' : v.kind !== 'car' ? 'Bikes' : TWO[w] || w; };
function art(e, i) { const k = SHEET.indexOf(V[i].id); e.classList.add('ride-art'); e.style.backgroundImage = k < 0 ? 'none' : 'url(art-cars.jpg?v=20261225a)'; e.style.backgroundSize = COLS * 100 + '% ' + ROWS * 100 + '%'; e.style.backgroundPosition = (k % COLS) / (COLS - 1) * 100 + '% ' + Math.floor(k / COLS) / (ROWS - 1) * 100 + '%'; }
const box = el('section', 'ride-pick'); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Choose a ride');
box.innerHTML = `<header><button type="button" class="btn slim rp-back">Back</button><h2></h2><span class="rp-coins"></span></header>
<div class="rp-bar"><input type="search" placeholder="Search cars" aria-label="Search cars" autocomplete="off" spellcheck="false"><div class="pick rp-own" role="group" aria-label="Show"></div><div class="pick rp-class" role="group" aria-label="Class"></div>
<label>Make <select class="rp-make"></select></label><label>Sort <select class="rp-sort"><option value="slow">Slowest first</option><option value="fast">Fastest first</option><option value="price">Cheapest first</option><option value="name">A to Z</option></select></label></div>
<p class="rp-count" role="status"></p><div class="rp-grid"></div>`;
document.body.append(box);
const q = s => box.querySelector(s), grid = q('.rp-grid'), search = q('input'), make = q('.rp-make'), sort = q('.rp-sort'), cards = new Map();
let O = {}, from = null, own = 'all', cls = '', armed = -1;
const shown = () => V.map((v, i) => i).filter(i => !V[i].hidden), price = i => VX.Prog ? VX.Prog.price(i) : null;
const group = (host, list, get, set) => { for (const [val, name] of list) { const b = el('button', '', name); b.type = 'button'; b.dataset.v = val; b.onclick = () => { set(val); draw(); }; host.append(b); } return () => { for (const b of host.children) b.setAttribute('aria-pressed', String(b.dataset.v === get())); }; };
const syncOwn = group(q('.rp-own'), [['all', 'All'], ['mine', 'Owned'], ['locked', 'Not owned']], () => own, x => { own = x; }), syncCls = group(q('.rp-class'), [['', 'Any class'], ...'DCBASX'.split('').map(c => [c, c])], () => cls, x => { cls = cls === x ? '' : x; });
function card(i) {
  const v = V[i], b = el('button', 'rp-card', `<i></i><span class="pi pi-${v.real.pi[0].toLowerCase()}">${v.real.pi}</span><b></b><small>${num(v.real.hp)} hp, ${v.real.top} km/h</small><em></em>`);
  b.type = 'button'; art(b.firstChild, i); b.querySelector('b').textContent = v.name; b.onclick = () => pick(i); return b;
}
function pick(i) {
  const p = price(i);
  if (p) { // not owned yet: the first click asks, the second buys
    if (!p.coins || VX.Prog.coins < p.coins) { UI.toast(p.coins ? `${V[i].name} costs ${num(p.coins)} coins${p.lvl ? ' or level ' + p.lvl : ''}. You have ${num(VX.Prog.coins)}.` : `${V[i].name} unlocks at level ${p.lvl}.`); return; }
    if (armed !== i) { armed = i; draw(); return; }
    armed = -1; if (!VX.Prog.buy(i)) return; UI.toast(V[i].name + ' is yours.'); try { Sound.jingle(true); } catch (e) { /* muted */ } if (O.ok && O.ok(i)) { draw(); return; }
  } else if (O.ok && O.ok(i)) { UI.toast(O.ok(i)); return; }
  const f = O.onPick; close(); VX.Car.wantModel(i); if (f) f(i);
}
function draw() {
  syncOwn(); syncCls(); const all = shown(), makes = [...new Set(all.map(i => brand(V[i])))].sort(), want = ['', ...makes].join('|');
  if (make.dataset.k !== want) { const old = make.value; make.dataset.k = want; make.innerHTML = '<option value="">All makes</option>'; for (const m of makes) { const o = el('option'); o.value = o.textContent = m; make.append(o); } make.value = makes.includes(old) ? old : ''; }
  const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean), cost = i => { const p = price(i); return p ? p.coins || p.lvl * 500 : 0; };
  const list = all.filter(i => (own === 'all' || (own === 'mine') === !price(i)) && (!cls || V[i].real.pi[0] === cls) && (!make.value || brand(V[i]) === make.value) && words.every(w => (V[i].name + ' ' + brand(V[i])).toLowerCase().includes(w)));
  list.sort({ slow: (a, b) => ladder(a) - ladder(b), fast: (a, b) => ladder(b) - ladder(a), price: (a, b) => cost(a) - cost(b) || ladder(a) - ladder(b), name: (a, b) => V[a].name.localeCompare(V[b].name) }[sort.value]);
  if (O.ok) list.sort((a, b) => !!O.ok(a) - !!O.ok(b)); // rides this race allows come first
  q('.rp-count').textContent = list.length ? `${list.length} of ${all.length} rides. You own ${all.filter(i => !price(i)).length}.` : 'Nothing matches. Try another make or clear the search.';
  q('.rp-coins').textContent = VX.Prog ? num(VX.Prog.coins) + ' coins' : '';
  const nodes = list.map((i, n) => { let b = cards.get(i); if (!b) cards.set(i, b = card(i)); const p = price(i), no = !p && O.ok ? O.ok(i) : '', now = i === settings.vehicle, e = b.querySelector('em');
    b.style.setProperty('--i', Math.min(n, 14)); b.classList.toggle('locked', !!p); b.classList.toggle('no', !!no); b.classList.toggle('arm', armed === i); b.setAttribute('aria-pressed', String(now));
    e.textContent = p ? armed === i ? `Click again to buy, ${num(p.coins)} coins` : p.coins ? `${num(p.coins)} coins${p.lvl ? ', or level ' + p.lvl : ''}` : `Level ${p.lvl}` : no || (now ? 'Driving now' : 'Owned'); return b; });
  grid.replaceChildren(...nodes);
}
function open(o = {}) { O = o; armed = -1; from = document.activeElement; box.hidden = false; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); q('h2').textContent = o.title || 'All cars'; search.value = ''; own = 'all'; cls = ''; make.value = ''; draw(); grid.scrollTop = 0; const now = cards.get(settings.vehicle); if (now && now.isConnected) { now.scrollIntoView({ block: 'center' }); now.focus({ preventScroll: true }); } else search.focus(); }
function close() { if (box.hidden) return; box.hidden = true; O = {}; if (from && from.isConnected) from.focus({ preventScroll: true }); from = null; }
search.oninput = make.onchange = sort.onchange = () => { armed = -1; draw(); grid.scrollTop = 0; }; q('.rp-back').onclick = close;
addEventListener('keydown', e => { // while this page is open the game underneath hears nothing
  if (box.hidden) return; e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); return close(); }
  if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,input,select')], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } return; }
  const c = document.activeElement; if (!c || !c.classList.contains('rp-card') || !/^Arrow/.test(e.key)) return; e.preventDefault(); const L = [...grid.children], per = Math.max(1, L.filter(b => b.offsetTop === L[0].offsetTop).length), n = L[L.indexOf(c) + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -per, ArrowDown: per }[e.key]]; if (n) n.focus();
}, true);
VX.pick = { open, close, art, brand, get on() { return !box.hidden; } };

/* ---------- where it opens from ---------- */
const take = i => { settings.vehicle = i; saveSettings(); if (!fits(V[i], TRACKS[settings.track].dirt)) { settings.track = TRACKS.findIndex(t => fits(V[i], t.dirt)); saveSettings(); } showroom(); UI.sync(); if (VX.Prog) for (const f of VX.Prog.onChange) f(); };
const btn = (text, fn, c = 'btn slim') => { const b = el('button', c, text); b.type = 'button'; b.onclick = fn; return b; };
const ride = document.querySelector('.m-ride'); if (ride) ride.append(btn('Change car', () => open({ title: 'Choose your ride', onPick: take }), 'btn slim m-change'));
const _show = UI.show; UI.show = function (id) { close(); const r = _show.apply(this, arguments); if (id === 'select') { const rail = document.querySelector('.setup-rail'); if (rail && !rail.querySelector('.rp-open')) rail.append(btn('See all cars', () => open({ title: 'Choose your ride', onPick: i => { VX.chooseRide(i); } }), 'btn slim rp-open')); } return r; };
})();