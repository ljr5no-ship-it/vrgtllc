/* vx-motion.js - movement for the racing menus and HUD.
   Everything here is a short transform or opacity animation that plays once and stops, so it
   costs a Chromebook nothing while the screen is still. Reduced motion turns it all off.
   Most of the entrances are plain CSS (vx-game.css, "motion"); this file handles what CSS can't see:
   changing cars, counting numbers, the cut between menus and the track, and HUD changes. */
(() => {
'use strict';
const $ = id => document.getElementById(id), calm = () => settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.16,.84,.3,1)';
const play = (e, frames, ms, delay = 0) => { if (e && !calm() && e.animate) return e.animate(frames, { duration: ms, delay, easing: EASE, fill: 'backwards' }); };
VX.play = play;
/** Slide an element's children in one after another. */
VX.enter = (e, from = 'left') => { if (!e) return; const x = from === 'left' ? 'translateX(-26px)' : from === 'right' ? 'translateX(26px)' : 'translateY(22px)';
  [...e.children].forEach((c, i) => play(c, [{ opacity: 0, transform: x }, { opacity: 1, transform: 'none' }], 420, Math.min(i, 12) * 40)); for (const d of e.querySelectorAll('dd')) VX.count(d); };
/** Count a number up inside its text, keeping the words around it. */
VX.count = e => { const full = e.textContent, m = /\d[\d,]*(\.\d+)?/.exec(full); if (!m || calm()) return; const to = parseFloat(m[0].replace(/,/g, '')), dp = m[1] ? m[1].length - 1 : 0, t0 = performance.now(), key = e._n = (e._n || 0) + 1;
  const tick = now => { if (e._n !== key) return; const k = clamp((now - t0) / 650, 0, 1), v = to * (1 - Math.pow(1 - k, 3)); e.textContent = k < 1 ? full.slice(0, m.index) + v.toLocaleString('en', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + full.slice(m.index + m[0].length) : full; if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); };

/* a new ride drives in */
let shown = -1; const _room = showroom;
showroom = window.showroom = function () { const r = _room.apply(this, arguments); if (settings.vehicle !== shown) { shown = settings.vehicle; UI.rollT = calm() ? null : 0; } return r; }; // eslint-disable-line no-global-assign

/* a quick cut to black between the menus and the track */
const cut = document.createElement('div'); cut.id = 'vxcut'; document.body.append(cut);
const drop = ms => play(cut, [{ opacity: 1 }, { opacity: 0 }], ms);
const menus = new Set(['menu', 'select', 'duel', 'vxgarage', 'sandbox']); let where = '';
const _show = UI.show; UI.show = function (id) { const was = where, r = _show.apply(this, arguments); where = id || 'track';
  if (was && was !== where && (menus.has(was) !== menus.has(where))) drop(420);
  if (id === 'select') { VX.enter(document.querySelector('.setup-stage-copy')); cards(); }
  if (id === 'menu') { const c = document.querySelector('.vx-coins'); if (c) VX.count(c); shown = shown < 0 ? -1 : shown; }
  return r; };
function cards() { let i = 0; for (const c of document.querySelectorAll('#select .setup-rides > *, #select #tracks > *')) if (!c.hidden && c.offsetParent) c.style.setProperty('--i', Math.min(14, i++)); }
VX.cards = cards;

/* HUD: position, lap and gear react when they change */
const watch = (id, fn) => { const e = $(id); if (e) new MutationObserver(() => fn(e)).observe(e, { childList: true, characterData: true, subtree: true }); };
watch('pVal', e => play(e, [{ transform: 'scale(1.35)', opacity: .4 }, { transform: 'none', opacity: 1 }], 320));
watch('pLap', e => play(e, [{ transform: 'translateX(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320));
watch('mBig', e => play(e, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260));
watch('toast', e => play(e, [{ opacity: 0, translate: '0 -18px' }, { opacity: 1, translate: '0 0' }], 260));
})();