/* vx-xmas.js - a little Christmas: a few drifting snowflakes and a Santa hat on the logo.
   Shows from 1 December to 6 January by itself. Never on top of a race or a fight, and the flakes
   stay away when motion is reduced. Add ?xmas to a page's address to see it at any time. */
(() => {
'use strict';
const d = new Date(), on = d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6) || new URLSearchParams(location.search).has('xmas'); if (!on) return;
const css = document.createElement('style');
css.textContent = `.x-hat { position: relative; display: inline-block; overflow: visible; }
.x-hat > svg { position: absolute; left: .02em; top: -.36em; width: 1.02em; height: .78em; transform: rotate(14deg); transform-origin: 20% 100%; fill: none; stroke: none; overflow: visible; pointer-events: none; }
.x-snow { position: fixed; inset: 0; z-index: 4; overflow: hidden; pointer-events: none; contain: strict; }
.x-snow svg { position: absolute; top: -26px; left: var(--x); width: var(--s); height: var(--s); fill: none; stroke: #fff; stroke-width: 1.5; stroke-linecap: round; opacity: var(--o); animation: x-fall var(--t) var(--d) linear infinite; }
@keyframes x-fall { to { transform: translate3d(var(--w), calc(100vh + 52px), 0) rotate(var(--r)); } }
.vx-game .x-snow { display: none; } .vx-game:has(#menu:not([hidden])) .x-snow { display: block; }
body:has(#player:not([hidden])) .x-snow { display: none; }
.reduce-motion .x-snow, .calm .x-snow { display: none; } @media (prefers-reduced-motion: reduce) { .x-snow { display: none; } }`;
document.head.append(css);
const HAT = '<svg viewBox="0 0 40 30" aria-hidden="true"><path d="M5 22C7 10 15 3 24 4c6 .7 10 5 12 12l-4.500 1.500C30 13 28 11.500 26 11.500c2 3.500 3.500 7 4 11z" fill="#d3202c"/><path d="M24 4c6 .7 10 5 12 12l-4.500 1.500C30 13 28 11.500 26 11.500 25 9 24.500 6 24 4z" fill="#a81722"/><rect x="2" y="20.500" width="31" height="7.500" rx="3.700" fill="#fff"/><circle cx="34.500" cy="18.500" r="4" fill="#fff"/></svg>';
const FLAKE = '<path d="M12 2v20M3.300 7l17.400 10M3.300 17L20.700 7M12 5.500l-2.500-2M12 5.500l2.500-2M12 18.500l-2.500 2M12 18.500l2.500 2M6.300 8.700l-3 .8M6.300 8.700L5.600 5.600M17.700 15.300l3-.8M17.700 15.300l.7 3.100M6.300 15.300l-3-.8M6.300 15.300l-.7 3.100M17.700 8.700l3 .8M17.700 8.700l.7-3.100"/>';
function dress() {
  for (const x of document.querySelectorAll('.logo b, .m-brand b i')) if (!x.classList.contains('x-hat')) { x.classList.add('x-hat'); x.insertAdjacentHTML('beforeend', HAT); }
  if (document.querySelector('.x-snow')) return; const s = document.createElement('div'); s.className = 'x-snow'; s.setAttribute('aria-hidden', 'true'); let h = '';
  for (let i = 0; i < 16; i++) { const r = (n, m) => (n + Math.random() * m).toFixed(1); h += `<svg viewBox="0 0 24 24" style="--x:${(i * 6.25 + Math.random() * 5).toFixed(1)}%;--s:${r(9, 11)}px;--o:${(0.22 + Math.random() * 0.36).toFixed(2)};--t:${r(13, 13)}s;--d:-${r(0, 26)}s;--w:${r(-50, 100)}px;--r:${r(-200, 400)}deg">${FLAKE}</svg>`; }
  s.innerHTML = h; document.body.append(s);
}
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => setTimeout(dress, 0)); else setTimeout(dress, 0);
})();
