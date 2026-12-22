/* vx-shell.js - VergentX interface for the racing games: one flat, quiet design system.
   Dark panels, upright type, a single yellow accent. Restyles the engine's own screens
   and rebuilds the event screen around the car instead of covering it. */
(() => {
'use strict';
document.documentElement.classList.add('vx');
const $ = id => document.getElementById(id), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };

/* Race setup keeps the live vehicle visible for both choices. */
const setup = $('select');
const roadGroup = v => v.both ? (TRACKS[settings.track].dirt ? 'dirt' : 'paved') : v.moto ? 'dirt' : 'paved';
const kindOf = v => v.moto ? 'Dirt bike' : v.only ? 'Owner only' : v.kind === 'car' ? 'Car' : 'Road bike';
const specRow = i => { const r = CONFIG.vehicles[i].real, t = VX.Prog && VX.Prog.tuned ? VX.Prog.tuned(i) : CONFIG.vehicles[i].tune; return r ? [['Class', r.pi], ['Power', r.hp.toLocaleString('en') + ' hp'], ['Top speed', Math.round(t.maxSpeed * CONFIG.vehicles[i].tune.kmh) + ' km/h'], ['0-100 km/h', r.t.toFixed(1) + ' s'], ['Weight', r.kg.toLocaleString('en') + ' kg']] : []; };
VX.specRow = specRow; VX.chooseRide = i => choose(i); VX.kindOf = kindOf;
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
  VX.cards?.();
  if (name === 'track') {
    let fallback = null;
    for (const card of $('tracks').children) {
      card.hidden = !fits(getRide(), card.dataset.surface === 'dirt');
      card.__again = false;
      if (!card.hidden && !fallback) fallback = card;
    }
    if ($('tracks').children[settings.track]?.hidden && fallback) fallback.onpick();
  }
  syncSelect();
}
function choose(index) {
  const ride = CONFIG.vehicles[index];
  if (!fits(ride, TRACKS[settings.track].dirt)) settings.track = TRACKS.findIndex(t => fits(ride, t.dirt));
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
  const rank = v => v.only ? 1 : v.kind === 'car' ? 0 : v.moto ? 3 : 2, heads = ['Cars', 'Owner only', 'Road bikes', 'Dirt bikes']; let lastRank = -1; // slowest first in each group
  for (const [index, vehicle] of [...CONFIG.vehicles.entries()].sort((a, b) => rank(a[1]) - rank(b[1]) || ladder(a[0]) - ladder(b[0]))) {
    if (vehicle.hidden && !vehicle.only) continue;
    if (rank(vehicle) !== lastRank) { lastRank = rank(vehicle); const h = el('div','setup-group',heads[lastRank]); if (vehicle.only) h.dataset.only = index; list.append(h); }
    const b = el('button','setup-ride');
    b.dataset.index = index;
    b.type = 'button';
    b.dataset.group = roadGroup(vehicle);
    b.append(el('strong','',vehicle.name),el('small','',vehicle.real.hp.toLocaleString('en') + ' hp, ' + vehicle.real.top + ' km/h'),el('i','pi pi-' + vehicle.real.pi[0].toLowerCase(),vehicle.real.pi));
    b.dataset.kind = b.children[1].textContent;
    b.onpick = () => choose(index);
    list.append(b);
  }
  details = el('details','setup-details','<summary>Goals and medals</summary>');
  for (const id of ['goalTitle','goals','targetTitle','targets']) details.append($(id));
  rail.append(heading,note,tabs,list,$('tracks'),details);
  setup.insertBefore(rail,setup.querySelector('footer'));
  // the pickers run sideways: let a normal mouse wheel move them
  for (const strip of [list, $('tracks')]) strip.addEventListener('wheel', e => { if (!e.deltaX) strip.scrollLeft += e.deltaY; }, { passive: true });
  $('garage').hidden = true;
  const header = setup.querySelector('header');
  header.querySelector('[data-a=menu]').removeAttribute('data-a');
  header.querySelector('button').onpick = () => { if (step === 'track') { setStep('ride'); title.setAttribute('tabindex','-1'); title.focus(); } else act('menu'); };
  const foot = setup.querySelector('footer');
  stage = el('div','setup-stage-copy','<strong></strong><small></small><dl class="specs"></dl>');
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
  if (state === 'loading') VX.Car.wantModel(index); // a ride nobody asked for yet is asked for now, never waited on forever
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
    button.hidden = !!CONFIG.vehicles[i].hidden;
    button.setAttribute('aria-pressed', String(i === settings.vehicle));
    button.classList.toggle('locked', !!lock);
    if (i === settings.vehicle && button.dataset.seen !== '1') button.scrollIntoView({ block: 'nearest', inline: 'nearest' }); button.dataset.seen = i === settings.vehicle ? '1' : '';
    button.querySelector('small').textContent = lock ? (lock.lvl ? 'Level ' + lock.lvl + (lock.coins ? ' or ' + lock.coins.toLocaleString('en') + ' coins' : '') : lock.coins.toLocaleString('en') + ' coins') : button.dataset.kind;
  }
  for (const h of list.querySelectorAll('[data-only]')) h.hidden = !!CONFIG.vehicles[h.dataset.only].hidden;
  const lock = VX.Prog && VX.Prog.price(settings.vehicle);
  next.textContent = !lock ? 'Choose track' : lock.coins && VX.Prog.coins >= lock.coins ? 'Buy for ' + lock.coins.toLocaleString('en') + ' coins' : lock.lvl ? 'Locked: level ' + lock.lvl : 'Need ' + lock.coins.toLocaleString('en') + ' coins';
  next.disabled = !!lock && !(lock.coins && VX.Prog.coins >= lock.coins);
  next.classList.toggle('buy', !!lock);
  setup.querySelector('.setup-garage').disabled = !!lock;
  const track = built(settings.track);
  title.textContent = step === 'ride' ? 'Choose your ride' : ride.both ? 'All tracks' : group === 'dirt' ? 'Dirt tracks' : 'Paved circuits';
  description.textContent = step === 'ride' ? 'Slowest first. Cars race the circuits, dirt bikes the dirt.' + (([done, all]) => done < all ? ' Loading cars, ' + done + ' of ' + all + '.' : '')(VX.Car.modelCount()) : track.def.name + ' / ' + (track.L * .00011).toFixed(1) + ' km' + (levels[track.def.level] ? ' / ' + levels[track.def.level] : '');
  stage.firstElementChild.textContent = ride.name;
  const state = VX.Car.modelState(settings.vehicle);
  drive.disabled = state === 'loading';
  drive.textContent = state === 'ready' ? 'Drive' : state === 'loading' ? 'Loading ride' : 'Retry model';
  if (stage.dataset.ride !== ride.id) { stage.dataset.ride = ride.id; stage.lastElementChild.innerHTML = specRow(settings.vehicle).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); VX.enter && VX.enter(stage); }
  stage.children[1].textContent = state === 'error' ? 'The ride model could not load.' : step === 'track' ? track.def.name : ride.note;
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
