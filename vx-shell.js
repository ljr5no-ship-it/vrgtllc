/* vx-shell.js - VergentX interface for the racing games: one flat, quiet design system.
   Dark panels, upright type, a single yellow accent. Restyles the engine's own screens
   and rebuilds the event screen around the car instead of covering it. */
(() => {
'use strict';
document.documentElement.classList.add('vx');
const css = `
html.vx{--bg:#070a1c;--s1:#0c1130;--s2:#141b44;--s3:#1c2558;--ln:rgba(170,185,255,.10);--ln2:rgba(170,185,255,.2);--tx:#f3f5fb;--tx2:#97a1c6;--acc:#ffd02e;--accInk:#151000;--ok:#5fe08f}
html.vx body,html.vx button,html.vx input{font-style:normal;letter-spacing:0}
html.vx .screen h2{font-size:clamp(28px,3.2vw,40px);letter-spacing:-.01em;text-transform:uppercase}
html.vx .screen h3{font-size:12px;letter-spacing:.18em;color:var(--tx2);font-weight:700;margin:18px 0 8px}
html.vx .plate{background:rgba(7,10,28,.84);box-shadow:inset 0 0 0 1px var(--ln);clip-path:none;border-radius:6px;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
html.vx .dark{background:rgba(5,7,20,.9);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
html.vx .btn,html.vx #menu .btn:not(.go),html.vx .screen .btn.slim{clip-path:none;border-radius:6px;background:var(--s2);background-image:none;box-shadow:inset 0 0 0 1px var(--ln2);padding:12px 22px 13px;font-size:17px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;min-width:0;color:var(--tx);transition:background .15s,color .15s,transform .15s,box-shadow .15s}
html.vx .btn:hover,html.vx .btn:focus-visible{background:var(--s3);color:var(--tx);box-shadow:inset 0 0 0 1px var(--ln2)}
html.vx .btn.go{background:var(--acc);color:var(--accInk);box-shadow:none}
html.vx .btn.go:hover,html.vx .btn.go:focus-visible{background:#ffe266;color:var(--accInk);box-shadow:0 8px 24px rgba(255,208,46,.25)}
html.vx .btn.warn{background:#3a1420;box-shadow:inset 0 0 0 1px #ff6b7a55}
html.vx .btn small{text-transform:none;letter-spacing:0;font-weight:500;font-size:14px;color:var(--tx2)}
html.vx .btn.go small{color:#4a3e00}
html.vx .slim{padding:9px 16px 10px;font-size:14px}
html.vx .pick button{clip-path:none;border-radius:4px;background:var(--s1);box-shadow:inset 0 0 0 1px var(--ln);font-size:15px;font-weight:600}
html.vx .pick button[aria-pressed=true]{background:var(--tx);color:var(--bg)}
html.vx .screen button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
@media(prefers-reduced-motion:no-preference){html.vx body:not(.calm) .screen:not([hidden]){animation:vxIn .28s cubic-bezier(.2,.8,.2,1)}}
@keyframes vxIn{from{opacity:0;translate:0 10px}}

/* main menu: a list, not a stack of boxes */
html.vx #menu{background:linear-gradient(90deg,rgba(5,7,20,.95) 0,rgba(5,7,20,.86) 360px,rgba(5,7,20,0) 780px);padding-left:clamp(28px,6vw,96px)}
html.vx #menu::before{display:none}
html.vx #menu h1{font-size:clamp(52px,6.4vw,92px);font-style:italic;letter-spacing:-.035em;filter:none}
html.vx #menu h1 span{display:none}
html.vx #menu .lede{font-size:12px;letter-spacing:.24em;color:var(--tx2);margin:12px 0 34px;text-shadow:none;font-weight:700}
html.vx #menu .btn,html.vx #menu .btn:not(.go),html.vx #menu .btn.go{background:none;box-shadow:none;border-radius:0;padding:9px 0 9px 20px;margin:0 0 2px;font-size:clamp(24px,2.3vw,30px);letter-spacing:.02em;min-width:min(360px,80vw);color:var(--tx);position:relative}
html.vx #menu .btn::before{content:"";position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:2px;background:var(--acc);transform:scaleY(0);transition:transform .2s cubic-bezier(.2,.8,.2,1)}
html.vx #menu .btn:hover,html.vx #menu .btn:focus-visible{transform:translateX(8px);color:#fff;outline:none}
html.vx #menu .btn:hover::before,html.vx #menu .btn:focus-visible::before{transform:scaleY(1)}
html.vx #menu .btn.go{color:var(--acc)}
html.vx #menu .btn small{font-size:14px;font-weight:500;color:var(--tx2);margin-top:2px;letter-spacing:0;text-transform:none}
html.vx #menu .btn.slim{font-size:14px;letter-spacing:.16em;color:var(--tx2);margin-top:22px}
html.vx #menu .vx-lvl{position:absolute;right:clamp(18px,3vw,40px);top:clamp(18px,3vh,34px)}

/* event screen: tracks left, car in the middle, details right */
html.vx #select{background:none;grid-template:auto minmax(0,1fr) auto/minmax(280px,340px) minmax(0,1fr) minmax(280px,340px);gap:18px 26px;padding:22px clamp(16px,2.4vw,34px) 20px}
html.vx #select header{gap:16px}
html.vx #select header h2{margin-right:auto}
html.vx #tracks{grid-template-columns:1fr;gap:2px;align-content:start;overflow:auto;padding:8px;background:rgba(5,7,20,.88);box-shadow:inset 0 0 0 1px var(--ln);border-radius:8px;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);scrollbar-width:thin;scrollbar-color:var(--s3) transparent}
html.vx #tracks .card{display:grid;grid-template-columns:78px minmax(0,1fr);align-items:center;gap:12px;clip-path:none;background:transparent;box-shadow:none;border-radius:6px;padding:6px 8px;text-align:left;transition:background .15s}
html.vx #tracks .card canvas{width:78px;height:48px!important;border-radius:4px;background:var(--s1)}
html.vx #tracks .card div{padding:0}
html.vx #tracks .card b{font-size:16px;font-weight:700;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.vx #tracks .card span{font-size:13px;color:var(--tx2);font-weight:500}
html.vx #tracks .card:hover{background:var(--s1)}
html.vx #tracks .card[aria-pressed=true],html.vx .screen #tracks .card[aria-pressed=true]{background:var(--s2);box-shadow:inset 3px 0 var(--acc)}
html.vx #garage{grid-column:3;align-self:stretch;overflow:auto;padding:22px 22px 18px;background:rgba(5,7,20,.88);box-shadow:inset 0 0 0 1px var(--ln);border-radius:8px;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);scrollbar-width:thin}
html.vx #select #vehicles,html.vx #select #paints,html.vx #select #garage>h3:has(+#vehicles),html.vx #select #garage>h3:has(+#paints){display:none}
html.vx #garage .vx-track{font-size:28px;font-weight:700;line-height:1.05;letter-spacing:-.01em;text-transform:uppercase}
html.vx #garage .vx-blurb{font-size:15px;color:var(--tx2);font-weight:500;line-height:1.45;margin-top:8px}
html.vx #garage .vx-tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}
html.vx #garage .vx-tags span{font-size:11px;letter-spacing:.14em;text-transform:uppercase;padding:4px 8px;border-radius:4px;background:var(--s2);color:var(--tx2);font-weight:700}
html.vx #targets{font-size:15px;margin:0}
html.vx #targets td{padding:8px 0;border-bottom:1px solid var(--ln);font-weight:600}
html.vx #targets td:last-child{font-variant-numeric:tabular-nums;font-style:italic}
html.vx #goals div{font-size:14px;font-weight:500;color:var(--tx2);padding:5px 0}
html.vx #goals div.got{color:var(--ok)}
html.vx #select footer{display:grid;grid-template-columns:minmax(280px,340px) minmax(0,1fr) minmax(280px,340px);gap:26px;align-items:end;background:none}
html.vx #trackinfo{display:none}
html.vx #select footer .btn.go{grid-column:3;font-size:24px;padding:16px 22px;letter-spacing:.12em;width:100%}
html.vx .vx-garagebtn{justify-self:start}
html.vx .vx-ride{grid-column:2;justify-self:center;width:min(560px,100%);text-align:center}
html.vx .vx-ride .row{display:flex;align-items:center;justify-content:center;gap:18px}
html.vx .vx-ride .arr{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgba(5,7,20,.7);box-shadow:inset 0 0 0 1px var(--ln2);font-size:22px;color:var(--tx);transition:background .15s,transform .15s}
html.vx .vx-ride .arr:hover{background:var(--acc);color:var(--accInk);transform:scale(1.06)}
html.vx .vx-ride .nm{min-width:260px;padding:8px 18px 10px;border-radius:8px;background:radial-gradient(closest-side,rgba(5,7,20,.7),rgba(5,7,20,0))}
html.vx .vx-ride .nm b{display:block;font-size:30px;line-height:1;font-weight:700;text-transform:uppercase;text-shadow:0 2px 18px rgba(0,0,0,.6)}
html.vx .vx-ride .nm small{display:block;margin-top:6px;font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:var(--tx2);font-weight:700;text-shadow:0 1px 8px rgba(0,0,0,.8)}
html.vx .vx-ride .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:14px;padding:12px 16px;background:rgba(5,7,20,.8);border-radius:8px;box-shadow:inset 0 0 0 1px var(--ln);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
html.vx .vx-ride .stats div{text-align:left;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--tx2);font-weight:700}
html.vx .vx-ride .stats i{display:block;height:4px;margin-top:6px;border-radius:2px;background:var(--s3);overflow:hidden}
html.vx .vx-ride .stats i::after{content:"";display:block;height:100%;width:var(--v);background:var(--tx);border-radius:2px;transition:width .5s cubic-bezier(.2,.8,.2,1)}
html.vx .vx-ride .dots{display:flex;justify-content:center;gap:5px;margin-top:10px}
html.vx .vx-ride .dots i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.25);transition:all .2s}
html.vx .vx-ride .dots i.on{width:18px;border-radius:3px;background:var(--acc)}
@media (max-width:1040px){
 html.vx #select{grid-template:none/1fr;background:rgba(5,7,20,.6)}
 html.vx #tracks{grid-template-columns:repeat(auto-fill,minmax(220px,1fr));max-height:none}
 html.vx #garage{grid-column:1}
 html.vx #select footer{grid-template-columns:1fr;position:sticky;bottom:0;padding-top:10px;background:linear-gradient(transparent,rgba(5,7,20,.95) 30%)}
 html.vx .vx-ride,html.vx #select footer .btn.go{grid-column:1}
 html.vx .vx-garagebtn{display:none}
}

/* in-race HUD */
html.vx #times,html.vx #speedo,html.vx #pos,html.vx #right,html.vx #delta{border-radius:8px}
html.vx #times .now,html.vx #speedo b,html.vx #pos b,html.vx #delta b{font-style:italic}
html.vx #speedo{padding:10px 18px 12px}
html.vx #boost{border-radius:2px;overflow:hidden}

/* pause, results, settings */
html.vx #pause,html.vx #results,html.vx #confirm{padding-left:clamp(28px,7vw,120px)}
html.vx #pause .btn,html.vx #results .btn,html.vx #confirm .btn{width:min(360px,86vw);text-align:left;margin-bottom:8px}
html.vx #list td{border-bottom:1px solid var(--ln);font-weight:600}
html.vx #list .me{background:var(--acc);color:var(--accInk)}
html.vx #gear button{font:700 15px inherit;border-radius:4px;background:var(--s2);border:1px solid var(--ln2)}
html.vx #toast{border-radius:6px;clip-path:none}
`;
const st = document.createElement('style'); st.textContent = css; document.head.append(st);
const $ = id => document.getElementById(id), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };

/* ride carousel under the car, a garage shortcut, and a proper track panel */
let ride = null;
function buildSelect() {
  const foot = document.querySelector('#select footer'); if (!foot || ride) return;
  const g = el('button', 'btn vx-garagebtn', 'Garage'); g.onpick = () => VX.garage && VX.garage.open();
  ride = el('div', 'vx-ride', `<div class="row"><button class="arr" aria-label="Previous ride">&#8249;</button><div class="nm"><select class="ride-select" aria-label="Select a ride"></select><small></small></div><button class="arr" aria-label="Next ride">&#8250;</button></div><div class="stats"></div><div class="dots"></div>`);
  const [prev, next] = ride.querySelectorAll('.arr'), step = d => { const n = CONFIG.vehicles.length, b = $('vehicles').children[(settings.vehicle + d + n) % n]; if (b && b.onpick) b.onpick(); UI.sync(); };
  prev.onpick = () => step(-1); next.onpick = () => step(1);
  const picker = ride.querySelector('select');
  for (const [index, vehicle] of CONFIG.vehicles.entries()) {
    const option = el('option');
    option.value = index;
    option.textContent = vehicle.name;
    picker.append(option);
  }
  picker.onchange = () => {
    $('vehicles').children[Number(picker.value)]?.onpick?.();
    syncSelect();
  };
  picker.addEventListener('keydown', event => {
    if (event.key !== 'Escape') event.stopPropagation();
  });
  foot.prepend(g); foot.insertBefore(ride, foot.querySelector('.btn.go'));
  const info = el('div', 'vx-trackhead', '<div class="vx-track"></div><div class="vx-blurb"></div><div class="vx-tags"></div>'); $('garage').prepend(info);
  // the old header garage button is redundant here now
  const old = $('gxSelBtn'); if (old) old.remove();
}
const KIND = { car: 'Car', bike: 'Bike' }, LV = ['', 'Easy', 'Medium', 'Fast', 'Hard'];
function syncSelect() {
  if (!ride || UI.open !== 'select') return;
  const v = settings.vehicle, def = CONFIG.vehicles[v], st = VX.Car && VX.Car.stats ? VX.Car.stats(v) : null;
  ride.querySelector('select').value = v; ride.querySelector('.nm small').textContent = (def.moto ? 'Dirt bike' : KIND[def.kind] || 'Car') + ' · ' + def.note.replace(/\.$/, '');
  ride.querySelector('.stats').innerHTML = st ? [['Speed', st.top], ['Accel', st.accel], ['Grip', st.grip], ['Drift', st.drift]].map(([k, n]) => `<div>${k}<i style="--v:${n}%"></i></div>`).join('') : '';
  ride.querySelector('.dots').innerHTML = CONFIG.vehicles.map((_, i) => `<i class="${i === v ? 'on' : ''}"></i>`).join('');
  const t = TRACKS[settings.track], b = built(settings.track), head = document.querySelector('.vx-trackhead');
  head.querySelector('.vx-track').textContent = t.name; head.querySelector('.vx-blurb').textContent = t.blurb || '';
  head.querySelector('.vx-tags').innerHTML = [`${(b.L * 0.11 / 1000).toFixed(1)} km`, LV[t.level] || '', t.dirt ? 'Dirt' : 'Tarmac', t.open ? 'Jumps' : ''].filter(Boolean).map(s => `<span>${s}</span>`).join('');
}
const _sync = UI.sync.bind(UI); UI.sync = function () { const r = _sync.apply(this, arguments); try { syncSelect(); } catch (e) { console.error(e); } return r; };
const _show = UI.show; UI.show = function (id) { const r = _show.apply(this, arguments); if (id === 'select') { buildSelect(); syncSelect(); } return r; };
VX.afterBoot.push(() => { buildSelect(); const gt = $('goalTitle'); if (gt) gt.textContent = gt.textContent.replace('Â', ''); });
})();
