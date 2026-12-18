/* vx-garage.js - VergentX garage: a character-creator style screen for your ride.
   Step rail on the left, options panel, the live 3D car in the middle, a spec sheet on the right.
   Works in Apex Riot and GTK; uses VX.Car from vx-cars.js. */
(() => {
'use strict';
if (!VX.Car) return;
const $ = id => document.getElementById(id), el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calm = () => settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- styles ---------- */
const css = `
html.vx body #vxgarage{--line:rgba(170,185,255,.16);background:none}
html.vx body.vx-apex #vxgarage .gx-panel{background:#0c1130;box-shadow:none;border:1px solid var(--line);backdrop-filter:none}
html.vx body.vx-apex #vxgarage .gx-right{left:22px;right:auto;top:24px;width:min(245px,20vw);padding:16px 18px}
html.vx body.vx-apex #vxgarage .gx-right .gx-specs{display:none}
html.vx body.vx-apex #vxgarage .gx-left{right:22px;left:auto;top:136px;width:min(376px,32vw);bottom:82px;padding:22px}
html.vx body.vx-apex #vxgarage .gx-rail{left:auto;right:22px;top:24px;width:min(376px,32vw);display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:6px;gap:4px;box-sizing:border-box}
html.vx body.vx-apex #vxgarage .gx-step{min-width:0;min-height:43px;padding:4px 2px;border-radius:6px;transform:none}
html.vx body.vx-apex #vxgarage .gx-step b{font-size:12px;letter-spacing:.02em}
html.vx body.vx-apex #vxgarage .gx-actions{left:auto;right:22px;bottom:20px;width:min(376px,32vw);gap:8px}
html.vx body.vx-apex #vxgarage .gx-actions button{flex:1;min-width:0}
html.vx body.vx-apex #vxgarage .gx-tools{left:22px;right:auto;bottom:20px;align-items:flex-start}
html.vx body.vx-apex #vxgarage .gx-tools button{border-radius:6px;border-color:var(--line);background:#0c1130;box-shadow:none}
html.vx body.vx-apex #vxgarage .gx-views{background:#0c1130;border:1px solid var(--line);border-radius:7px;padding:5px 8px}
html.vx body.vx-apex #vxgarage .gx-views button[aria-pressed=true]{background:#ffd02e;color:#070a1c}
html.vx body.vx-apex #vxgarage .gx-rand{background:#0c1130;border:1px solid var(--line);box-shadow:none}
html.vx body.vx-apex #vxgarage .gx-orn{display:none}
html.vx body.vx-apex #vxgarage .gx-body{margin-top:10px}
html.vx body.vx-apex #vxgarage .gx-title{font-size:clamp(24px,2.2vw,34px)}
@media(max-width:860px),(max-height:520px){
 html.vx body.vx-apex #vxgarage .gx-panel{box-sizing:border-box}
 html.vx body.vx-apex #vxgarage .gx-right{display:none}
 html.vx body.vx-apex #vxgarage .gx-rail,html.vx body.vx-apex #vxgarage .gx-left{position:relative;inset:auto;width:auto;margin:6px 12px 12px}
 html.vx body.vx-apex #vxgarage .gx-left{padding:16px}
 html.vx body.vx-apex #vxgarage .gx-actions{position:sticky;inset:auto 0 0;width:auto;padding:10px 12px;background:#070a1c}
 html.vx body.vx-apex #vxgarage .gx-tools{left:12px;right:12px;bottom:auto;justify-content:space-between}
}

#vxgarage .gx-part{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:0 0 15px;padding:0;border:0;min-width:0}
#vxgarage .gx-part legend{padding:0 0 8px}
#vxgarage .gx-part .gx-pill{min-height:38px;margin:0;text-align:left;white-space:normal;font-size:13px}
#vxgarage .gx-pill[aria-pressed=true]{background:#ffd02e;border-color:#ffd02e;color:#070a1c}
#vxgarage .gx-box,#vxgarage .gx-embw{display:none}
#vxgarage .gx-part button:disabled{opacity:.45}

#vxgarage{padding:0;overflow:hidden;background:radial-gradient(70% 80% at 50% 55%,transparent 40%,rgba(6,10,30,.55) 100%);--gold:#ffd02e;--line:rgba(255,208,46,.38);--line2:rgba(120,240,218,.2);--ink:#0a1130;font-style:normal}
#vxgarage *{font-style:normal}
#vxgarage .gx-stage{position:absolute;inset:0;cursor:grab;touch-action:none}
#vxgarage .gx-stage:active{cursor:grabbing}
.gx-left{left:clamp(150px,13vw,190px);top:clamp(14px,3.5vh,40px);bottom:clamp(90px,12vh,120px);width:clamp(330px,26vw,400px);padding:22px 26px 20px;display:flex;flex-direction:column}
.gx-right{right:clamp(12px,1.6vw,26px);top:clamp(14px,3.5vh,40px);width:clamp(280px,21vw,330px);padding:16px 22px 20px;text-align:center;max-height:calc(100% - 150px);overflow:auto;scrollbar-width:none}
.gx-actions{position:absolute;left:50%;bottom:clamp(14px,2.4vh,26px);transform:translateX(-50%);display:flex;gap:16px;z-index:2}
.gx-tools{position:absolute;right:clamp(12px,1.6vw,26px);bottom:clamp(14px,2.4vh,26px);display:flex;flex-direction:column;align-items:flex-end;gap:10px;z-index:2}
.gx-enter .gx-left{animation:gxSlideL .55s cubic-bezier(.2,.8,.2,1) both}
.gx-enter .gx-right{animation:gxSlideR .55s .08s cubic-bezier(.2,.8,.2,1) both}
.gx-enter .gx-rail .gx-step{animation:gxSlideL .45s both}
.gx-enter .gx-actions{animation:gxUp .5s .15s both}
.gx-enter .gx-tools{animation:gxUp .5s .22s both}
#gxMenuBtn small,#gxSelBtn small{color:#b9c6ee}
@media (max-width:1180px){.gx-left{left:132px;width:320px}.gx-step small{display:none}.gx-right{width:270px}}
@media (max-width:860px),(max-height:520px){
 #vxgarage{overflow:auto;touch-action:pan-y}
 #vxgarage .gx-stage{position:sticky;top:0;height:44vh;display:block}
 .gx-rail{position:static;transform:none;flex-direction:row;overflow-x:auto;gap:4px;padding:6px 10px;background:rgba(7,11,32,.94);scrollbar-width:none}
 .gx-step{flex:none;padding:4px 10px 4px 4px}.gx-step i{width:28px;height:28px}.gx-step b{font-size:13px}
 .gx-panel{position:relative;left:auto;right:auto;top:auto;bottom:auto;width:auto;max-height:none;margin:0 10px 12px}
 .gx-left{padding:16px 16px 22px}.gx-body{overflow:visible}
 .gx-actions{position:sticky;bottom:0;left:0;transform:none;justify-content:center;padding:10px;background:linear-gradient(transparent,rgba(7,11,32,.95) 30%);gap:10px}
 .gx-big{min-width:0;flex:1;max-width:220px;font-size:17px;padding:11px 16px}
 .gx-tools{position:absolute;top:calc(44vh - 54px);bottom:auto;right:10px;flex-direction:row;align-items:center}
 .gx-views,.gx-rand>span{display:none}
 .gx-title{font-size:24px}
}
@media (prefers-reduced-motion:reduce){#vxgarage *{animation:none!important;transition:none!important}}

`;
document.head.append(el('style', null, css)); if (!document.querySelector('link[href^="vx-ui.css"]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = 'vx-ui.css?v=20261218e'; document.head.prepend(l); }

/* ---------- icons ---------- */
const I = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4L19 7"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M3 15l2-5c.6-1.5 1.6-2 3-2h7c1.6 0 2.6.6 3.4 2L21 15v3h-2M5 18H3v-3m4 3h10"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
  bike: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5L9 9h5l4.5 7.5M14 9l-2 7.5H5.5M13 5h3l2 4"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',
  stripe: '<svg viewBox="0 0 24 24"><path d="M4 20L14 4M10 20L20 4"/></svg>',
  wheel: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M12 14.5V21M3 12h6.5M14.5 12H21"/></svg>',
  wing: '<svg viewBox="0 0 24 24"><path d="M3 8h18l-2 3H5zM8 11v7M16 11v7"/></svg>',
  flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4m0 0h12l-2 4 2 4H5"/></svg>',
  hash: '<svg viewBox="0 0 24 24"><path d="M9 3L7 21M17 3l-2 18M4 8.5h17M3 15.5h17"/></svg>',
  kit: '<svg viewBox="0 0 24 24"><path d="M3 16h18M5 16l2-6h10l2 6M8 10l1-3h6l1 3"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  dirt: '<svg viewBox="0 0 24 24"><path d="M2 19l6-8 4 5 3-3 7 6z"/></svg>',
  road: '<svg viewBox="0 0 24 24"><path d="M7 3L3 21M17 3l4 18M12 4v3M12 10v3M12 16v4"/></svg>',
  dice: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r=".8"/><circle cx="15" cy="15" r=".8"/><circle cx="15" cy="9" r=".8"/><circle cx="9" cy="15" r=".8"/></svg>',
  zin: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M11 8v6M8 11h6M16 16l4 4"/></svg>',
  zout: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M8 11h6M16 16l4 4"/></svg>',
  rl: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/></svg>',
  rr: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/></svg>',
  shade: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>'
};
const emblem = kind => `<svg class="gx-emb" viewBox="0 0 120 120"><defs><linearGradient id="gxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset="1" stop-color="#c79400"/></linearGradient></defs>
  <path d="M60 6l44 18v30c0 28-19 48-44 60C35 102 16 82 16 54V24z" fill="#0b1338" stroke="url(#gxg)" stroke-width="3"/>
  <path d="M60 16l34 14v24c0 22-15 38-34 48-19-10-34-26-34-48V30z" fill="none" stroke="rgba(120,240,218,.45)" stroke-width="1.5"/>
  <g transform="translate(60 58) scale(2.1)" fill="none" stroke="url(#gxg)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${kind === 'car' || kind === 'formula'
    ? '<path d="M-10 3l2-5c.6-1.5 1.6-2 3-2h7c1.6 0 2.6.6 3.4 2L8 3v3H6M-8 6h-2V3m4 3h10"/><circle cx="-6" cy="6" r="2"/><circle cx="4" cy="6" r="2"/>'
    : '<circle cx="-7" cy="4" r="3.5"/><circle cx="7" cy="4" r="3.5"/><path d="M-7 4l3.5-7h5l4.5 7M1.5-3l-2 7h-6.5M.5-7h3l2 4"/>'}</g>
  <path d="M30 104h60" stroke="url(#gxg)" stroke-width="2"/><path d="M60 98l5 6-5 6-5-6z" fill="#ffd02e"/></svg>`;

/* ---------- colour helpers ---------- */
const toHsl = h => { const [r, g, b] = hex(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let hh = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; } return [hh, s, l]; };
const fromHsl = (h, s, l) => { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); };
const ACCENTS = ['#15171c', '#eef0ee', '#ffd02e', '#e0a100', '#d81f26', '#1668e0', '#45e6c8', '#ff6a13', '#ff3d9a', '#7a3cff', '#12683f', '#8a8f98'];
const RIMS = ['#c9ccd1', '#8a8f98', '#3a3d44', '#15171c', '#e0a100', '#b87333', '#eef0ee', '#d81f26', '#1668e0', '#45e6c8', '#ff6a13', '#7a3cff'];
const NAMES = { '#15171c': 'Gloss black', '#eef0ee': 'White', '#ffd02e': 'Vergent yellow', '#e0a100': 'Gold', '#d81f26': 'Red', '#1668e0': 'Blue', '#45e6c8': 'Mint', '#ff6a13': 'Orange', '#ff3d9a': 'Pink', '#7a3cff': 'Violet', '#12683f': 'Green', '#8a8f98': 'Gunmetal', '#c9ccd1': 'Silver', '#3a3d44': 'Graphite', '#b87333': 'Bronze' };
PAINTS.forEach(p => { NAMES[p.hex.toLowerCase()] = p.name; });
const colName = h => NAMES[h] || 'Custom ' + h.toUpperCase();
const tuneOf = v => (VX.Prog && VX.Prog.tuned ? VX.Prog.tuned(v) : { ...CONFIG.car, ...CONFIG.vehicles[v].tune });
const baseOf = v => ({ ...CONFIG.car, ...CONFIG.vehicles[v].tune });
const kmhOf = (v, boost) => Math.round(tuneOf(v)[boost ? 'boostMaxSpeed' : 'maxSpeed'] * CONFIG.car.kmh);
const KINDS = { car: 'Car', formula: 'Open-wheel racer', gp: 'Superbike', moto: 'Dirt bike' };

/* ---------- state ---------- */
const STEPS = [
  { id: 'ride', name: 'Ride', icon: I.car, sub: v => CONFIG.vehicles[v].name, cam: { yaw: 0.78, pitch: 0.2 } },
  { id: 'tune', name: 'Upgrades', icon: I.bolt, sub: v => kmhOf(v) + ' km/h', cam: { yaw: 0.95, pitch: 0.16 } },
  { id: 'paint', name: 'Paint', icon: I.drop, sub: (v, L) => colName(L.paint), cam: { yaw: 0.62, pitch: 0.26 } },
  { id: 'accent', name: 'Accent', icon: I.stripe, sub: (v, L) => colName(L.accent), cam: { yaw: 1.4, pitch: 0.22 } },
  { id: 'wheels', name: 'Wheels', icon: I.wheel, sub: (v, L) => VX.Car.options(v).rims[L.rims], cam: { yaw: 1.05, pitch: 0.08, zoom: 0.84, wheel: true } },
  { id: 'aero', name: 'Aero', icon: I.wing, sub: (v, L) => VX.Car.options(v).spoiler[L.spoiler], cam: { yaw: 2.45, pitch: 0.24 } },
  { id: 'livery', name: 'Livery', icon: I.flag, sub: (v, L) => VX.Car.options(v).livery[L.livery], cam: { yaw: 1.57, pitch: 0.14 } },
  { id: 'review', name: 'Review', icon: I.star, sub: () => 'Save your build', cam: { yaw: 0.7, pitch: 0.2, spin: true } }
];
const S = { on: false, step: 0, veh: 0, drafts: {}, hist: [], histAt: -1, seen: new Set(), from: null, onDone: null,
  cam: { yaw: 0.8, pitch: 0.2, dist: 90, zoom: 1, tyaw: 0.8, tpitch: 0.2, tzoom: 1, h: 4, idle: 0, drag: null, spin: false, wx: 0 } };
const draft = () => S.drafts[S.veh] || (S.drafts[S.veh] = VX.Car.get(S.veh));

function countTo(node, v) { const from = +node.textContent || 0; if (calm() || from === v) { node.textContent = v; return; } const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / 600), e = 1 - Math.pow(1 - k, 3); node.textContent = Math.round(from + (v - from) * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

/* ---------- DOM ---------- */
const root = el('section', 'screen', ''); root.id = 'vxgarage'; root.classList.add('gx-root'); root.hidden = true; root.setAttribute('aria-label', 'Garage');
root.innerHTML = `<div class="gx-stage" aria-hidden="true"></div>
<nav class="gx-rail" aria-label="Garage steps"></nav>
<div class="gx-panel gx-left"><i class="gx-c a"></i><i class="gx-c b"></i><i class="gx-c c"></i><i class="gx-c d"></i>
  <h2 class="gx-title"></h2><i class="gx-orn"></i><p class="gx-sub"></p><i class="gx-orn"></i>
  <div class="gx-body"></div>
  <div class="gx-box"><h3></h3><p></p><button class="gx-pill" data-x="change">Change ride</button></div></div>
<div class="gx-panel gx-right"><i class="gx-c a"></i><i class="gx-c b"></i><i class="gx-c c"></i><i class="gx-c d"></i>
  <div class="gx-embw"></div><div class="gx-name"></div><div class="gx-kind"></div>
  <div class="gx-stats"></div><div class="gx-badges"></div><i class="gx-orn"></i>
  <div class="gx-specs"><h4>Build sheet</h4><div class="gx-sheet"></div></div></div>
<div class="gx-actions"><button class="gx-big" data-x="back">Back</button><button class="gx-big go" data-x="save">Save build</button></div>
<div class="gx-tools">
  <div class="gx-cams"><button data-x="zin" aria-label="Zoom in">${I.zin}</button><button data-x="zout" aria-label="Zoom out">${I.zout}</button><button data-x="rl" aria-label="Rotate left">${I.rl}</button><button data-x="rr" aria-label="Rotate right">${I.rr}</button></div>
  <div class="gx-views"><button data-view="0" aria-pressed="true">Front</button><button data-view="1" aria-pressed="false">Side</button><button data-view="2" aria-pressed="false">Rear</button></div>
  <div class="gx-rand"><button class="gx-arrow" data-x="undo" aria-label="Previous look">&#8249;</button><button class="gx-dice" data-x="rand" aria-label="Randomise look">${I.dice}</button><span>Randomise look</span><button class="gx-arrow" data-x="redo" aria-label="Next look">&#8250;</button></div>
</div>`;
document.body.append(root);
const q = s => root.querySelector(s);

/* ---------- rendering the panels ---------- */
function rail() {
  const nav = q('.gx-rail'), L = draft(); nav.innerHTML = '';
  STEPS.forEach((st, i) => { const b = el('button', 'gx-step' + (S.seen.has(i) && i !== S.step ? ' done' : ''), `<i>${I.check}</i><span><b>${st.name}</b><small></small></span>`);
    b.querySelector('small').textContent = st.sub(S.veh, L); b.setAttribute('aria-current', i === S.step); b.style.animationDelay = i * 0.04 + 's'; b.onpick = () => go(i); nav.append(b); });
}
function stepper(icon, label, value, onMinus, onPlus) {
  const r = el('div', 'gx-row', `<span class="gx-ico">${icon}</span><span class="gx-lab"></span><button class="gx-pm" aria-label="Previous">&minus;</button><span class="gx-val"></span><button class="gx-pm" aria-label="Next">+</button>`);
  r.querySelector('.gx-lab').textContent = label; r.querySelector('.gx-val').textContent = value;
  const [m, p] = r.querySelectorAll('.gx-pm'); m.setAttribute('aria-label', label + ': previous'); p.setAttribute('aria-label', label + ': next'); m.onpick = onMinus; p.onpick = onPlus; return r;
}
function swatches(list, cur, onPick, lockAt) {
  const w = el('div', 'gx-sw'), gn = lockAt ? Goals.count() : 0;
  list.forEach((h, i) => { const b = el('button'); b.style.background = h; b.style.animationDelay = i * 0.02 + 's'; const locked = lockAt && gn < lockAt[i];
    b.disabled = !!locked; b.title = colName(h) + (locked ? `: finish ${lockAt[i]} goals to unlock` : ''); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', h.toLowerCase() === cur); b.onpick = () => onPick(h.toLowerCase()); w.append(b); });
  return w;
}
function picker(cur, onPick, label) {
  const [h, s, l] = toHsl(cur), box = el('div');
  const mk = (name, min, max, val, trk) => { const r = el('label', 'gx-range', `<span>${name}</span><input type="range" min="${min}" max="${max}" value="${val}">`); r.querySelector('input').style.setProperty('--trk', trk); r.querySelector('input').setAttribute('aria-label', label + ' ' + name.toLowerCase()); return r; };
  const saturation = mk('Saturation', 0, 100, Math.round(s * 100), 'linear-gradient(90deg,#777,#d62849)');
  const hue = mk('Hue', 0, 359, Math.round(h), 'linear-gradient(90deg,#f22,#ff2,#2f2,#2ff,#22f,#f2f,#f22)'), lit = mk('Shade', 8, 88, Math.round(l * 100), `linear-gradient(90deg,#000,${fromHsl(h, Math.max(s, 0.75), 0.5)},#fff)`);
  const upd = () => { const H = +hue.querySelector('input').value, Lv = +lit.querySelector('input').value / 100; lit.querySelector('input').style.setProperty('--trk', `linear-gradient(90deg,#000,${fromHsl(H, 0.8, 0.5)},#fff)`); onPick(fromHsl(H, +saturation.querySelector('input').value / 100, Lv), true); };
  hue.querySelector('input').addEventListener('input', upd); lit.querySelector('input').addEventListener('input', upd);
  box.append(el('div', 'gx-h', 'Custom colour'), hue, saturation, lit); saturation.querySelector('input').addEventListener('input', upd); return box;
}
function partChoices(label, key, choices, look) {
  const group = el('fieldset', 'gx-part');
  const legend = el('legend', 'gx-h');
  legend.textContent = label;
  group.append(legend);
  choices.forEach((name, index) => {
    const locked = VX.Prog?.locked(key, index);
    const button = el('button', 'gx-pill');
    button.type = 'button';
    button.textContent = locked ? name + ' / Lv ' + VX.Prog.needFor(key, index) : name;
    button.disabled = !!locked && look[key] !== index;
    button.setAttribute('aria-pressed', String(look[key] === index));
    button.onpick = () => { look[key] = index; change(); };
    group.append(button);
  });
  return group;
}
function body() {
  const B = q('.gx-body'), L = draft(), op = VX.Car.options(S.veh), id = STEPS[S.step].id; B.innerHTML = ''; B.scrollTop = 0;
  const v = CONFIG.vehicles[S.veh], add = n => { B.append(n); return n; };
  if (id === 'ride') {
    add(el('div', 'gx-h', 'Cars'));
    const list = (kind) => { const w = el('div'); w.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:0 4px 8px';
      CONFIG.vehicles.forEach((o, i) => { if ((o.kind === 'car') !== (kind === 'car') || !usable(i)) return; const b = el('button', 'gx-pill'); b.style.cssText = 'border-radius:6px;padding:8px 10px;text-align:left;font-size:14px'; b.textContent = o.name; b.setAttribute('aria-pressed', String(i === S.veh)); b.onpick = () => setRide(i); w.append(b); }); return w; };
    add(list('car')); add(el('div', 'gx-h', 'Bikes')); add(list('bike'));
  } else if (id === 'tune') {
    const b = baseOf(S.veh), u = tuneOf(S.veh), up = n => Math.round(n * CONFIG.car.kmh);
    const hero = add(el('div', 'gx-speed', `<div><small>Top speed</small><b>${up(u.maxSpeed)}</b><em>km/h</em></div><div><small>With boost</small><b>${up(u.boostMaxSpeed)}</b><em>km/h</em></div>`));
    const gain = up(u.maxSpeed) - up(b.maxSpeed); if (gain > 0) hero.append(el('p', 'gx-gain', `+${gain} km/h from upgrades`));
    const bars = add(el('div', 'gx-perf'));
    [['Speed', u.maxSpeed / 700], ['Acceleration', u.accel / 900], ['Grip', u.gripMax / 2400], ['Braking', u.brake / 1300]].forEach(([n, f]) => { const r = el('div', '', `<span>${n}</span><i><s style="--v:${Math.round(Math.min(1, f) * 100)}%"></s></i>`); bars.append(r); });
    if (!VX.Prog || !VX.Prog.UPG) return;
    const ups = VX.Prog.upgrades(S.veh), coins = VX.Prog.coins;
    add(el('div', 'gx-h', VX.Prog.vip ? 'Upgrades · maxed on your account' : `Upgrades · <b class="gx-coin">${coins.toLocaleString()}</b> coins`));
    VX.Prog.UPG.forEach((g, i) => { const lv = ups[g.id], cost = VX.Prog.upgCost(S.veh, g.id);
      const r = add(el('div', 'gx-upg', `<div><b></b><small></small></div><span class="gx-pips">${Array.from({ length: VX.Prog.UPG_MAX }, (_, k) => `<i class="${k < lv ? 'on' : ''}"></i>`).join('')}</span><button class="gx-pill"></button>`));
      r.style.animationDelay = i * 0.05 + 's'; r.querySelector('b').textContent = g.name; r.querySelector('small').textContent = g.note;
      const btn = r.querySelector('button'); btn.textContent = cost == null ? 'Maxed' : `${cost.toLocaleString()} coins`; btn.disabled = cost == null || coins < cost;
      if (cost != null && coins < cost) btn.title = 'Win races and set records to earn coins';
      btn.onpick = () => { if (VX.Prog.buyUpg(S.veh, g.id)) { if (G.player && G.player.veh === S.veh) G.player.spec = VX.Prog.spec(S.veh); toast(`${g.name} upgraded to stage ${lv + 1}`); change(); } }; });
  } else if (id === 'paint') {
    add(el('div', 'gx-h', 'Factory paints'));
    add(swatches(PAINTS.map(p => p.hex), L.paint, h => { L.paint = h; change(); }, PAINT_AT));
    add(picker(L.paint, (h, live) => { L.paint = h; change(live); }, 'Paint'));
  } else if (id === 'accent') {
    add(el('div', 'gx-h', 'Stripes, trim and calipers'));
    add(swatches(ACCENTS, L.accent, h => { L.accent = h; change(); }));
    add(picker(L.accent, (h, live) => { L.accent = h; change(live); }, 'Accent'));
  } else if (id === 'wheels') {
    add(partChoices('Rim style', 'rims', op.rims, L));
    add(el('div', 'gx-h', 'Rim colour'));
    add(swatches(RIMS, L.rim, h => { L.rim = h; change(); }));
    add(picker(L.rim, (h, live) => { L.rim = h; change(live); }, 'Rim'));
  } else if (id === 'aero') {
    add(partChoices(VX.Car.kind(S.veh) === 'gp' ? 'Screen' : VX.Car.kind(S.veh) === 'moto' ? 'Guards' : 'Spoiler', 'spoiler', op.spoiler, L));
    add(partChoices('Body kit', 'kit', op.kit, L));
    if (op.spoiler.length < 2 && op.kit.length < 2) add(el('p', 'gx-sub', 'This ride runs a fixed aero package.')).style.marginTop = '14px';
  } else if (id === 'livery') {
    add(partChoices('Design', 'livery', op.livery, L));
    const num = add(stepper(I.hash, 'Race number', String(L.num), () => { L.num = (L.num + 99) % 100; change(); }, () => { L.num = (L.num + 1) % 100; change(); }));
    holdRepeat(num);
    add(el('p', 'gx-sub', 'Designs are painted in your <b>accent</b> colour.')).style.marginTop = '14px';
  } else if (id === 'review') {
    const rows = [[I.car, 'Ride', v.name], [I.drop, 'Paint', colName(L.paint)], [I.stripe, 'Accent', colName(L.accent)], [I.wheel, 'Rims', op.rims[L.rims]], [I.wing, 'Aero', op.spoiler[L.spoiler] + ' / ' + op.kit[L.kit]], [I.flag, 'Livery', op.livery[L.livery] + ' #' + L.num]];
    rows.forEach(([ic, a, b], i) => { const r = el('div', 'gx-row', `<span class="gx-ico">${ic}</span><span class="gx-lab"></span><span></span><span class="gx-val" style="grid-column:span 2;text-align:right"></span>`); r.querySelector('.gx-lab').textContent = a; r.querySelector('.gx-val').textContent = b; r.style.animationDelay = i * 0.05 + 's'; B.append(r); });
    const p = el('div', 'gx-pills'); const s = el('button', 'gx-pill', 'Save build'); s.onpick = save; const d = el('button', 'gx-pill', 'Factory look'); d.onpick = () => { S.drafts[S.veh] = VX.Car.DEFAULT(S.veh); change(); }; p.append(d, s); B.append(p);
  }
  [...B.querySelectorAll('.gx-row')].forEach((r, i) => { if (!r.style.animationDelay) r.style.animationDelay = i * 0.05 + 's'; });
}
function holdRepeat(row) { for (const b of row.querySelectorAll('.gx-pm')) { let t = null; const stop = () => { clearTimeout(t); clearInterval(t); t = null; };
  b.addEventListener('pointerdown', () => { stop(); t = setTimeout(() => { t = setInterval(() => b.onpick(), 70); }, 380); }); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, stop); } }
function right(animate) {
  const v = CONFIG.vehicles[S.veh], kind = VX.Car.kind(S.veh), st0 = VX.Car.stats(S.veh), L = draft(), op = VX.Car.options(S.veh), t = tuneOf(S.veh), b0 = baseOf(S.veh);
  const st = { ...st0, top: Math.min(100, Math.round(st0.top * t.maxSpeed / b0.maxSpeed)), accel: Math.min(100, Math.round(st0.accel * t.accel / b0.accel)), grip: Math.min(100, Math.round(st0.grip * t.gripMax / b0.gripMax)) };
  q('.gx-embw').innerHTML = emblem(kind);
  q('.gx-name').textContent = v.name; q('.gx-kind').textContent = KINDS[kind] + ' · ' + v.note;
  const S2 = q('.gx-stats'); if (!S2.children.length) S2.innerHTML = ['TOP', 'ACC', 'GRIP', 'DRIFT', 'DIRT'].map(k => `<div><small>${k}</small><b>0</b><i></i></div>`).join('');
  [st.top, st.accel, st.grip, st.drift, st.offroad].forEach((n, i) => { const d = S2.children[i]; countTo(d.querySelector('b'), n); d.querySelector('i').style.setProperty('--v', n + '%'); });
  const badges = [[kind === 'car' || kind === 'formula' ? I.car : I.bike, kind === 'car' || kind === 'formula' ? 'Four wheels' : 'Two wheels'], [t.dirtGrip >= 0.95 ? I.dirt : I.road, t.dirtGrip >= 0.95 ? 'Dirt pro' : 'Tarmac'], [I.bolt, v.id === 'volt' || v.id === 'pulse' ? 'Electric' : 'Combustion']];
  q('.gx-badges').innerHTML = badges.map(([ic, n]) => `<div class="gx-badge">${ic}<span>${n}</span></div>`).join('');
  const kmh = Math.round(t.maxSpeed * CONFIG.car.kmh), boost = Math.round(t.boostMaxSpeed * CONFIG.car.kmh);
  q('.gx-sheet').innerHTML = [['Top speed', `${kmh} km/h`], ['With boost', `${boost} km/h`], ['Paint', colName(L.paint)], ['Accent', colName(L.accent)], ['Rims', `${op.rims[L.rims]}, ${colName(L.rim).toLowerCase()}`], ['Aero', `${op.spoiler[L.spoiler]}, ${op.kit[L.kit].toLowerCase()}`], ['Livery', `${op.livery[L.livery]} #${L.num}`]]
    .map(([a, b]) => `<div>${esc(a)} - <span>${esc(b)}</span></div>`).join('');
}
function head(animate) {
  const st = STEPS[S.step], v = CONFIG.vehicles[S.veh], subs = { tune: 'Speed, and coin upgrades for this ride', ride: `<b>${CONFIG.vehicles.filter((o, i) => o.kind === 'car' && usable(i)).length}</b> cars, <b>${CONFIG.vehicles.filter((o, i) => o.kind !== 'car' && usable(i)).length}</b> bikes in your garage`, paint: 'Body colour', accent: 'Stripes, trim and calipers', wheels: 'Rim style and colour', aero: 'Wings and body kits', livery: 'Graphics and race number', review: 'Check it over, then save' };
  q('.gx-title').textContent = st.name === 'Ride' ? 'Choose your ride' : st.name;
  q('.gx-sub').innerHTML = subs[st.id];
  q('.gx-box h3').textContent = v.name; const p = q('.gx-box p'); p.textContent = v.note + ' ' + tip();
}
const tip = () => ({ tune: 'Upgrades stay with this ride and work in every mode.', ride: 'Every ride keeps its own build.', paint: 'More factory paints unlock as you finish goals.', accent: 'The accent colour paints stripes, numbers and brake calipers.', wheels: 'Drag the car to look around it.', aero: 'Aero parts are cosmetic: handling stays fair online.', livery: 'Hold + or - to spin through numbers.', review: 'Your build is saved to your account.' })[STEPS[S.step].id];
function render(animate) { rail(); head(animate); body(); right(animate); }

/* ---------- actions ---------- */
function change(live) {
  const L = draft(); if (G.player) VX.Car.dress(G.player, L);
  if (!live) { S.hist = S.hist.slice(0, S.histAt + 1); S.hist.push(JSON.stringify(L)); if (S.hist.length > 40) S.hist.shift(); S.histAt = S.hist.length - 1; }
  if (live) { rail(); right(false); for (const v of q('.gx-body').querySelectorAll('.gx-val')) v.classList.remove('bump'); return; }
  const before = [...q('.gx-body').querySelectorAll('.gx-val')].map(n => n.textContent); body(); right(false); rail();
  [...q('.gx-body').querySelectorAll('.gx-val')].forEach((n, i) => { if (before[i] !== undefined && before[i] !== n.textContent) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); } });
  syncTools(); try { Sound.click(); } catch (e) { /* no audio */ }
}
function syncTools() { q('[data-x=undo]').disabled = S.histAt <= 0; q('[data-x=redo]').disabled = S.histAt >= S.hist.length - 1; }
function go(i) { S.seen.add(S.step); S.step = (i + STEPS.length) % STEPS.length; const c = STEPS[S.step].cam; S.cam.tyaw = c.yaw; S.cam.tpitch = c.pitch; S.cam.tzoom = c.zoom || 1; S.cam.spin = !!c.spin; S.cam.wheel = !!c.wheel; S.cam.idle = 0; render(true); }
function setRide(i) {
  if (i === S.veh) return; S.veh = i; settings.vehicle = i; saveSettings(); VX.Car.wantModel(i); if (VX.GAME === 'gtk' && VX.gtkSetRide) VX.gtkSetRide(i); else showroom(); VX.Car.dress(G.player, draft());
  S.hist = [JSON.stringify(draft())]; S.histAt = 0; syncTools(); fitCam(); render(true);
}
const usable = i => !CONFIG.vehicles[i].hidden && (!VX.Prog || VX.Prog.owns(i));
const pickRide = d => { const n = CONFIG.vehicles.length; let i = S.veh; for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (usable(i)) return setRide(i); } };
function save() {
  if (VX.Prog) for (const [v, L] of Object.entries(S.drafts)) for (const k of ['rims', 'livery', 'spoiler', 'kit']) if (VX.Prog.locked(k, L[k]) && VX.Car.get(+v)[k] !== L[k]) { toast('Reach level ' + VX.Prog.needFor(k, L[k]) + ' to unlock that ' + VX.Prog.PARTS[k]); return; }
  for (const [v, L] of Object.entries(S.drafts)) VX.Car.set(+v, L);
  const L = draft(); const pi = PAINTS.findIndex(p => p.hex.toLowerCase() === L.paint); if (pi >= 0 && Goals.count() >= PAINT_AT[pi]) { settings.color = pi; saveSettings(); }
  toast('Build saved'); setTimeout(() => close(true), calm() ? 0 : 650);
}
function toast(s) { const t = el('div', 'gx-toast'); t.textContent = s; root.append(t); setTimeout(() => t.remove(), 2300); }
function fitCam() { const kind = VX.Car.kind(S.veh); S.cam.dist = kind === 'gp' || kind === 'moto' ? 64 : 92; S.cam.h = kind === 'gp' || kind === 'moto' ? 8 : 4.5; const a = VX.Car.artFor ? null : null; void a;
  const art = G.player && G.player.art; S.cam.wx = art && art.wheels ? art.wheels[0][0] : 10; }

/* ---------- open / close ---------- */
function open(opts = {}) {
  S.from = UI.open || null; S.onDone = opts.onDone || null; S.veh = settings.vehicle; S.drafts = {}; S.seen = new Set(); S.step = 0;
  if (VX.GAME !== 'gtk') showroom(); VX.Car.dress(G.player, draft());
  S.hist = [JSON.stringify(draft())]; S.histAt = 0; syncTools();
  S.on = true; fitCam(); const c = STEPS[0].cam; Object.assign(S.cam, { yaw: c.yaw + 1.2, tyaw: c.yaw, pitch: 0.35, tpitch: c.pitch, zoom: 1.35, tzoom: 1, spin: false, wheel: false, idle: 0 });
  UI.show('vxgarage', !!S.from); root.classList.remove('gx-enter'); void root.offsetWidth; root.classList.add('gx-enter');
  render(true);
}
function close(saved) {
  if (!S.on) return; S.on = false;
  if (!saved) { VX.Car.dressPlayer(); }
  const done = S.onDone; S.onDone = null;
  if (done) { UI.show(null, false); done(saved); return; }
  if (S.from === 'select') { UI.show('select', false); showroom(); } else act('menu');
}
VX.garage = { open, close, get on() { return S.on; } };

/* ---------- input ---------- */
root.addEventListener('click', e => { const b = e.target.closest('[data-x],[data-view]'); if (!b || b.disabled) return; const x = b.dataset.x;
  if (b.dataset.view) { for (const o of root.querySelectorAll('[data-view]')) o.setAttribute('aria-pressed', o === b); const p = [[0.75, 0.2], [1.57, 0.1], [2.5, 0.22]][+b.dataset.view]; S.cam.tyaw = p[0]; S.cam.tpitch = p[1]; S.cam.idle = 0; return; }
  if (x === 'back') close(false); else if (x === 'save') save(); else if (x === 'change') go(0);
  else if (x === 'zin') S.cam.tzoom = Math.max(0.45, S.cam.tzoom * 0.8); else if (x === 'zout') S.cam.tzoom = Math.min(1.6, S.cam.tzoom * 1.25);
  else if (x === 'rl') { S.cam.tyaw -= 0.6; S.cam.idle = 0; } else if (x === 'rr') { S.cam.tyaw += 0.6; S.cam.idle = 0; }
  else if (x === 'rand') { S.drafts[S.veh] = VX.Car.random(S.veh); const gn = Goals.count(), L = draft(); if (PAINTS.some((p, i) => p.hex.toLowerCase() === L.paint && gn < PAINT_AT[i])) L.paint = PAINTS[Math.floor(Math.random() * 6)].hex.toLowerCase(); change(); }
  else if (x === 'undo' || x === 'redo') { S.histAt = clamp(S.histAt + (x === 'undo' ? -1 : 1), 0, S.hist.length - 1); S.drafts[S.veh] = JSON.parse(S.hist[S.histAt]); VX.Car.dress(G.player, draft()); body(); right(false); rail(); syncTools(); }
});
const stage = q('.gx-stage');
stage.addEventListener('pointerdown', e => { S.cam.drag = { x: e.clientX, y: e.clientY, yaw: S.cam.tyaw, pitch: S.cam.tpitch }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', e => { const d = S.cam.drag; if (!d) return; S.cam.tyaw = d.yaw + (e.clientX - d.x) * 0.008; S.cam.tpitch = clamp(d.pitch + (e.clientY - d.y) * 0.004, -0.02, 0.9); S.cam.idle = 0; });
for (const ev of ['pointerup', 'pointercancel']) stage.addEventListener(ev, () => { S.cam.drag = null; });
stage.addEventListener('wheel', e => { e.preventDefault(); S.cam.tzoom = clamp(S.cam.tzoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.45, 1.6); }, { passive: false });
addEventListener('keydown', e => { if (!S.on) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(false); } else if (e.key === 'q' || e.key === 'Q') go(S.step - 1); else if (e.key === 'e' || e.key === 'E') go(S.step + 1); }, true);

/* ---------- camera: orbit the car, keep it centred in the free space ---------- */
const render0 = R3.render; let last = performance.now();
R3.render = function (cars, n, gh, g, focus) {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.on && G.player) {
    const c = S.cam, p = G.player, k = 1 - Math.exp(-dt * 6);
    c.idle += dt; if ((c.spin || c.idle > 6) && !c.drag) c.tyaw += dt * 0.18;
    c.yaw += (c.tyaw - c.yaw) * k; c.pitch += (c.tpitch - c.pitch) * k; c.zoom += (c.tzoom - c.zoom) * k;
    const dist = c.dist * c.zoom, fx = Math.cos(p.ra), fz = Math.sin(p.ra), lx = c.wheel ? c.wx * 0.85 : 0;
    const cx = p.rx + fx * lx, cy = p.rz + c.h * (c.wheel ? 0.6 : 1), cz = p.ry + fz * lx, a = p.ra + c.yaw;
    const C = R3.cam; C.x = cx + Math.cos(a) * Math.cos(c.pitch) * dist; C.z = cz + Math.sin(a) * Math.cos(c.pitch) * dist; C.y = cy + Math.sin(c.pitch) * dist;
    C.tx = cx; C.ty = cy; C.tz = cz; C.ux = 0; C.uy = 1; C.uz = 0; C.fov = 0.62;
    // shift the view so the car sits in the middle of the space the panels leave free
    const W = innerWidth, H = innerHeight, mobile = W <= 860 || H <= 520;
    const rebuilt = document.body.classList.contains('vx-apex');
    const L = mobile ? 0 : rebuilt ? 0 : q('.gx-left').getBoundingClientRect().right;
    const Rr = mobile ? W : q(rebuilt ? '.gx-left' : '.gx-right').getBoundingClientRect().left;
    const free = mobile ? W / 2 : (L + Rr) / 2, sx = (free - W / 2) / (W / 2), sy = mobile ? (H / 2 - H * 0.23) / (H / 2) : -0.04; // where the car should sit, in screen units (up is positive)
    if (mobile) { const k2 = Math.max(1, 1.45 * (W / H) ** -0.6); C.x = cx + (C.x - cx) * k2; C.y = cy + (C.y - cy) * k2; C.z = cz + (C.z - cz) * k2; }
    const fw = [C.tx - C.x, C.ty - C.y, C.tz - C.z], fl = Math.hypot(fw[0], fw[1], fw[2]), rx = -fw[2] / Math.hypot(fw[0], fw[2]), rz = fw[0] / Math.hypot(fw[0], fw[2]);
    const th = Math.tan(C.fov / 2), sideK = -sx * fl * th * (W / H), upK = -sy * fl * th;
    for (const key of ['x', 'tx']) C[key] += rx * sideK; for (const key of ['z', 'tz']) C[key] += rz * sideK; C.ty += upK; // tilt rather than lift, so the camera never dips under the ground
  }
  return render0.call(this, cars, n, gh, g, focus);
};

/* ---------- entry points in the menus ---------- */
const _back = UI.back.bind(UI); UI.back = function () { if (this.open === 'vxgarage') return close(false); return _back(); };
const _act = act; act = function (a) { if (a === 'garage') return open(); return _act.apply(this, arguments); }; // eslint-disable-line no-global-assign
window.act = act;
VX.afterBoot.push(() => {
  const menu = $('menu'), race = menu && menu.querySelector('[data-a=race]');
  if (race) { const b = el('button', 'btn', 'Garage'); b.id = 'gxMenuBtn'; b.onpick = () => open(); const header = document.querySelector('.apex-header'); if (header) header.append(b); else menu.insertBefore(b, menu.querySelector('[data-a=all]')); }
  const hdr = document.querySelector('#select header');
  if (hdr) { const b = el('button', 'btn slim', 'Garage'); b.id = 'gxSelBtn'; b.style.marginLeft = 'auto'; b.onpick = () => open(); hdr.append(b); }
});
})();

/* speed readout and upgrades */
(() => { const s = document.createElement('style'); s.textContent = `
.gx-speed{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:2px 4px 6px}
.gx-speed div{padding:14px 16px;border-radius:12px;background:linear-gradient(150deg,rgba(255,208,46,.16),rgba(255,255,255,.03));border:1px solid rgba(255,208,46,.22);animation:gxRise .45s both}
.gx-speed div+div{background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.08);animation-delay:.06s}
.gx-speed small{display:block;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#aab0c4}
.gx-speed b{font-size:40px;font-weight:800;line-height:1.05;color:#fff;font-variant-numeric:tabular-nums}
.gx-speed em{margin-left:6px;font-style:normal;font-size:13px;font-weight:700;color:#ffd02e}
.gx-gain{grid-column:1/-1;margin:0;font-size:13px;font-weight:700;color:#57e39a}
.gx-perf{display:grid;gap:8px;margin:12px 4px 16px}
.gx-perf div{display:grid;grid-template-columns:104px 1fr;align-items:center;gap:10px;font-size:13px;font-weight:700;color:#cfd3e0}
.gx-perf i{height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden}
.gx-perf s{display:block;height:100%;width:var(--v);border-radius:4px;background:linear-gradient(90deg,#ffb100,#ffd02e);animation:gxGrow .7s cubic-bezier(.2,.8,.2,1) both}
.gx-upg{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:12px;margin:0 4px 8px;padding:11px 12px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);animation:gxRise .4s both;transition:background .18s,transform .18s}
.gx-upg:hover{background:rgba(255,255,255,.07);transform:translateX(3px)}
.gx-upg{grid-template-columns:minmax(0,1fr) auto auto!important;gap:8px!important}.gx-upg b{display:block;font-size:15px;color:#fff}.gx-upg small{display:block;font-size:11.5px;line-height:1.25;color:#9aa1b5}
.gx-pips{display:flex;gap:4px}.gx-pips i{width:7px;height:16px;border-radius:3px;background:rgba(255,255,255,.12);transform:skewX(-12deg)}
.gx-pips i.on{background:#ffd02e;box-shadow:0 0 8px rgba(255,208,46,.5)}
.gx-upg .gx-pill{min-width:0;margin:0!important;padding:8px 10px!important;font-size:12px!important;white-space:nowrap}
.gx-coin{color:#ffd02e}
@keyframes gxRise{from{opacity:0;transform:translateY(10px)}}
@keyframes gxGrow{from{width:0}}
@media (prefers-reduced-motion:reduce){.gx-speed div,.gx-perf s,.gx-upg{animation:none}}`; document.head.append(s); })();