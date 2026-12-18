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

/* Race setup keeps the live vehicle visible for both choices. */
const setup = $('select');
const roadGroup = v => v.moto ? 'dirt' : 'paved';
let step = 'ride', group = 'paved', list, title, description, next, drive, tabs, details, stage;
const getRide = () => CONFIG.vehicles[settings.vehicle];
function setStep(name) {
  if (name === 'track') group = roadGroup(getRide());
  step = name;
  setup.dataset.step = name;
  tabs.hidden = true; // one list for every ride
  list.hidden = name !== 'ride';
  $('tracks').hidden = name !== 'track';
  details.hidden = name !== 'track';
  next.hidden = name !== 'ride';
  drive.hidden = name !== 'track';
  if (name === 'track') {
    let fallback = null;
    for (const card of $('tracks').children) {
      card.hidden = card.dataset.surface !== group;
      card.__again = false;
      if (!card.hidden && !fallback) fallback = card;
    }
    if ($('tracks').children[settings.track]?.hidden && fallback) fallback.onpick();
  }
  syncSelect();
}
function choose(index) {
  const ride = CONFIG.vehicles[index];
  const dirt = roadGroup(ride) === 'dirt';
  if (!!TRACKS[settings.track].dirt !== dirt) settings.track = TRACKS.findIndex(t => !!t.dirt === dirt);
  $('vehicles').children[index]?.onpick?.();
  VX.Car.wantModel(index);
  syncSelect();
}
function buildSelect() {
  if (list) return;
  setup.classList.add('setup-v3');
  const rail = el('aside','setup-rail');
  const heading = el('h3','setup-title');
  const note = el('p','setup-description');
  title = heading;
  description = note;
  tabs = el('div','setup-tabs');
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','Ride category');
  for (const [key,label] of [['paved','Road rides'],['dirt','Dirt bikes']]) {
    const button = el('button','',label);
    button.type = 'button';
    button.dataset.group = key;
    button.onpick = () => {
      group = key;
      const chosen = CONFIG.vehicles.findIndex((v, i) => roadGroup(v) === key && !v.hidden && (!VX.Prog || VX.Prog.owns(i)));
      if (roadGroup(getRide()) !== key && chosen >= 0) choose(chosen);
      syncSelect();
    };
    tabs.append(button);
  }
  list = el('div','setup-rides');
  const rank = v => v.kind === 'car' ? 0 : v.moto ? 2 : 1, heads = ['Cars', 'Road bikes', 'Dirt bikes']; let lastRank = -1;
  for (const [index, vehicle] of [...CONFIG.vehicles.entries()].sort((a, b) => rank(a[1]) - rank(b[1]) || a[0] - b[0])) {
    if (vehicle.hidden) continue;
    if (rank(vehicle) !== lastRank) { lastRank = rank(vehicle); list.append(el('div','setup-group',heads[lastRank])); }
    const b = el('button','setup-ride');
    b.dataset.index = index;
    b.type = 'button';
    b.dataset.group = roadGroup(vehicle);
    const tn = VX.Prog && VX.Prog.tuned ? VX.Prog.tuned(index) : { ...CONFIG.car, ...vehicle.tune }; b.append(el('strong','',vehicle.name),el('small','',(vehicle.moto ? 'Dirt bike' : vehicle.kind === 'car' ? 'Car' : vehicle.kind === 'formula' ? 'Formula' : 'Road bike') + ' · ' + Math.round(tn.maxSpeed * CONFIG.car.kmh) + ' km/h'));
    b.dataset.kind = b.lastChild.textContent;
    b.onpick = () => choose(index);
    list.append(b);
  }
  details = el('details','setup-details','<summary>Goals and medals</summary>');
  for (const id of ['goalTitle','goals','targetTitle','targets']) details.append($(id));
  rail.append(heading,note,tabs,list,$('tracks'),details);
  setup.insertBefore(rail,setup.querySelector('footer'));
  $('garage').hidden = true;
  const header = setup.querySelector('header');
  header.querySelector('[data-a=menu]').removeAttribute('data-a');
  header.querySelector('button').onpick = () => { if (step === 'track') { setStep('ride'); title.setAttribute('tabindex','-1'); title.focus(); } else act('menu'); };
  const foot = setup.querySelector('footer');
  stage = el('div','setup-stage-copy','<strong></strong><small></small>');
  const g = el('button','btn setup-garage','Garage');
  g.type = 'button';
  g.onpick = () => VX.garage?.open();
  next = el('button','btn go','Choose track');
  next.type = 'button';
  next.onpick = () => { const lock = VX.Prog && VX.Prog.price(settings.vehicle);
    if (lock) { if (lock.coins && VX.Prog.coins >= lock.coins && VX.Prog.buy(settings.vehicle)) { UI.toast(getRide().name + ' is yours.'); try { Sound.jingle(true); } catch (e) { /* muted */ } syncSelect(); } return; }
    setStep('track'); title.setAttribute('tabindex','-1'); title.focus(); };
  drive = foot.querySelector('[data-a=start]');
  drive.removeAttribute('data-a');
  drive.onpick = () => {
    const state = VX.Car.modelState(settings.vehicle);
    if (state === 'ready') act('start');
    else if (state === 'error') { VX.Car.retryModel(settings.vehicle); syncSelect(); }
  };
  foot.prepend(stage,g);
  foot.insertBefore(next,drive);
  $('trackinfo').hidden = true;
  $('gxSelBtn')?.remove();
  setStep(step);
}
/* While the chosen ride's body is still downloading, or failed, nothing stands in for it:
   the stage stays empty and this panel says what is happening, with a Retry on failure. */
let modelBox;
function syncModel() {
  const where = UI.open === 'select' ? 'select' : UI.open === 'vxgarage' ? 'garage' : '';
  const index = settings.vehicle, state = where ? VX.Car.modelState(index) : 'ready';
  if (!modelBox) {
    if (state === 'ready') return;
    modelBox = el('div', 'vx-model', '<b></b><p></p><div class="vx-model-bar"><i></i></div><button class="btn go" type="button">Retry</button>');
    modelBox.setAttribute('role', 'status');
    modelBox.lastElementChild.onclick = () => { VX.Car.retryModel(settings.vehicle); syncModel(); };
    document.body.append(modelBox);
  }
  modelBox.hidden = state === 'ready';
  if (modelBox.hidden) return;
  modelBox.classList.toggle('on-setup', where === 'select');
  const name = CONFIG.vehicles[index].name, failed = state === 'error', p = VX.Car.modelProgress(index);
  modelBox.children[0].textContent = failed ? name + ' did not load' : 'Loading ' + name;
  modelBox.children[1].textContent = failed
    ? (VX.Car.modelError(index) === 'timeout' ? 'The download took too long.' : 'The download failed.') + ' Check your connection and try again.'
    : p >= 0 ? 'Downloading the 3D model, ' + Math.round(p * 100) + '%.' : 'Downloading the 3D model.';
  const bar = modelBox.children[2];
  bar.hidden = failed;
  bar.classList.toggle('spin', !failed && p < 0);
  bar.firstElementChild.style.width = p >= 0 ? Math.round(p * 100) + '%' : '';
  modelBox.lastElementChild.hidden = !failed;
}
VX.Car.onModel(() => syncModel());
const levels = ['', 'Easy', 'Medium', 'Fast', 'Hard'];
function syncSelect() {
  if (!list || UI.open !== 'select') return;
  const ride = getRide();
  for (const button of tabs.children) button.setAttribute('aria-pressed', String(button.dataset.group === group));
  for (const button of list.querySelectorAll('.setup-ride')) {
    const i = +button.dataset.index, lock = VX.Prog && VX.Prog.price(i);
    button.hidden = false;
    button.setAttribute('aria-pressed', String(i === settings.vehicle));
    button.classList.toggle('locked', !!lock);
    button.querySelector('small').textContent = lock ? (lock.lvl ? 'Level ' + lock.lvl + (lock.coins ? ' or ' + lock.coins.toLocaleString('en') + ' coins' : '') : lock.coins.toLocaleString('en') + ' coins') : button.dataset.kind;
  }
  const lock = VX.Prog && VX.Prog.price(settings.vehicle);
  next.textContent = !lock ? 'Choose track' : lock.coins && VX.Prog.coins >= lock.coins ? 'Buy for ' + lock.coins.toLocaleString('en') + ' coins' : lock.lvl ? 'Locked: level ' + lock.lvl : 'Need ' + lock.coins.toLocaleString('en') + ' coins';
  next.disabled = !!lock && !(lock.coins && VX.Prog.coins >= lock.coins);
  next.classList.toggle('buy', !!lock);
  setup.querySelector('.setup-garage').disabled = !!lock;
  const track = built(settings.track);
  title.textContent = step === 'ride' ? 'Choose your ride' : group === 'dirt' ? 'Dirt tracks' : 'Paved circuits';
  description.textContent = step === 'ride' ? 'Cars race the paved circuits, dirt bikes the dirt tracks.' : track.def.name + ' / ' + (track.L * .00011).toFixed(1) + ' km' + (levels[track.def.level] ? ' / ' + levels[track.def.level] : '');
  stage.firstElementChild.textContent = ride.name;
  const state = VX.Car.modelState(settings.vehicle);
  drive.disabled = state === 'loading';
  drive.textContent = state === 'ready' ? 'Drive' : state === 'loading' ? 'Loading ride' : 'Retry model';
  stage.lastElementChild.textContent = state === 'error' ? 'The ride model could not load.' : step === 'track' ? track.def.name : ride.note;
}
const prevSync = UI.sync.bind(UI);
UI.sync = function () { const result = prevSync.apply(this, arguments); syncSelect(); syncModel(); return result; };
const prevShow = UI.show;
UI.show = function (id) { const from = this.open; if (from === 'select' && id !== 'select' && id !== 'vxgarage') VX.Prog?.keepLegal(); const result = prevShow.apply(this, arguments); syncModel();
  if (id === 'pause') { const ghosts = document.querySelector('#pause .pause-ghosts'); if (ghosts) { ghosts.hidden = G.mode !== 'trial'; ghosts.parentElement.classList.toggle('no-ghosts', ghosts.hidden); } }
  if (id === 'select') {
    buildSelect();
    if (from !== 'vxgarage' && !G.paused) { group = roadGroup(getRide()); setStep('ride'); }
    else { group = roadGroup(getRide()); setStep(step); }
  }
  return result;
};
const prevBack = UI.back.bind(UI);
UI.back = function () { if (this.open === 'select' && step === 'track') return setStep('ride'); return prevBack(); };
})();
