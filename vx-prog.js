/* vx-prog.js - progression: XP and levels, garage parts that unlock as you level,
   three daily challenges, a daily streak, and a reward tally after every session.
   Saved in this browser and, when signed in, on the account. */
/** Progress changed: session.js puts it on the account a moment later. */
VX.changed = () => { try { if (typeof Site !== 'undefined' && Site.changed) Site.changed(); } catch (e) { /* offline: this browser has it */ } };
(() => {
'use strict';
const KEY = 'vx.prog2', today = () => new Date().toISOString().slice(0, 10);
const need = l => 500 + 220 * (l - 1);                 // XP from level l to l+1
const levelOf = xp => { let l = 1; while (xp >= need(l) && l < 99) { xp -= need(l); l++; } return { lvl: l, into: xp, span: need(l) }; };
/* the level each garage part needs; index 0 is always free */
const UNLOCK = { rims: [1, 2, 4, 7, 10], livery: [1, 1, 3, 5, 8, 11, 14], spoiler: [1, 3, 6, 9, 12], kit: [1, 3, 6, 8] };
const PARTS = { rims: 'rim style', livery: 'livery', spoiler: 'aero part', kit: 'body kit' };
const DAILY = [
  { id: 'win', text: 'Win a race', n: 1 }, { id: 'races', text: 'Finish 3 races', n: 3 }, { id: 'style', text: 'Score 2,500 style in one session', n: 2500, max: true },
  { id: 'near', text: 'Get 6 near misses', n: 6 }, { id: 'drift', text: 'Land 12 boost drifts', n: 12 }, { id: 'medal', text: 'Earn a gold medal or better', n: 1 },
  { id: 'podium', text: 'Finish on the podium twice', n: 2 }, { id: 'laps', text: 'Drive 10 time-trial laps', n: 10 }, { id: 'combo', text: 'Reach a x6 combo', n: 6, max: true }
];
let P = { xp: 0, races: 0, wins: 0, streak: 0, lastDay: '', day: '', daily: [], coins: 0, owned: [], _t: 0 };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') P = Object.assign(P, o); } catch (e) { /* private mode */ }
if (!Array.isArray(P.owned)) P.owned = []; if (!P.upg || typeof P.upg !== 'object') P.upg = {}; P.coins = Math.max(0, +P.coins || 0);

/* ---------- upgrades: five steps each; the owner accounts are maxed out ---------- */
const UPG = [
  { id: 'eng', name: 'Engine', group: 'Power', note: 'Raises top speed' },
  { id: 'turbo', name: 'Turbo', group: 'Power', note: 'Harder launch, faster boost' },
  { id: 'gears', name: 'Gearbox', group: 'Power', note: 'Pulls harder all the way up' },
  { id: 'nitro', name: 'Nitrous', group: 'Power', note: 'Boost lasts longer and kicks harder' },
  { id: 'tires', name: 'Tyres', group: 'Handling', note: 'More grip, sharper steering' },
  { id: 'susp', name: 'Suspension', group: 'Handling', note: 'Quicker turn-in, more control in the air' },
  { id: 'brakes', name: 'Brakes', group: 'Handling', note: 'Stops much shorter' },
  { id: 'drift', name: 'Drift kit', group: 'Handling', note: 'Slides charge boost faster and keep more speed' },
  { id: 'dirt', name: 'Off-road kit', group: 'Chassis', note: 'More grip on dirt and grass' },
  { id: 'weight', name: 'Weight', group: 'Chassis', note: 'Quicker off the line, shorter braking' },
  { id: 'cage', name: 'Roll cage', group: 'Chassis', note: 'Walls and bumps cost you less speed' }
];
const UPG_MAX = 5, UPG_COST = [100, 200, 300, 450, 650]; // the same for every ride, from the AE86 to the Venom
/** Fits upgrades u to the numbers s. A missing key counts as stage 0, so old saves still work. */
function boost(s, u) {
  const n = k => u[k] || 0, e = n('eng'), t = n('turbo'), g = n('tires'), w = n('weight'), x = n('nitro'), p = n('susp'), d = n('drift'), o = n('dirt'), c = n('cage');
  const toward = (key, goal, k) => { if (s[key] < goal) s[key] += (goal - s[key]) * k; };
  s.maxSpeed *= 1 + 0.03 * e; s.boostMaxSpeed *= 1 + 0.025 * e + 0.02 * t;
  s.accel *= 1 + 0.06 * t + 0.03 * w + 0.04 * n('gears'); s.brake *= 1 + 0.04 * w + 0.08 * n('brakes');
  s.boostTime *= 1 + 0.1 * x; s.boostAccel *= 1 + 0.06 * x;
  s.gripMax *= 1 + 0.05 * g; s.gripRate *= 1 + 0.04 * g; s.steerHigh *= 1 + 0.03 * g; if (s.driftGripMax) s.driftGripMax *= 1 + 0.04 * g;
  s.steerIn *= 1 + 0.05 * p; s.yawResponse *= 1 + 0.03 * p; s.airSteer *= 1 + 0.1 * p;
  s.chargeTime *= 1 - 0.06 * d; toward('driftKeep', 0.95, 0.1 * d);
  toward('dirtGrip', 1.12, 0.12 * o); toward('dirtPower', 1, 0.14 * o); toward('grassGrip', 0.95, 0.1 * o); toward('grassAccel', 0.95, 0.1 * o); s.grassDrag *= 1 - 0.1 * o;
  s.wallScrub *= 1 - 0.09 * c; s.wallSlide *= 1 - 0.09 * c;
  return s;
}
/* ---------- the roster: start in the slowest car, earn the faster ones ---------- */
const RETIRED = new Set(['ray', 'iron', 'rally', 'f10', 'bee', 'mx']); // our own cars and road bikes: kept in the data so old saves load, never offered
const STARTER = 'ae86', FREE = new Set([STARTER, 'rx7']);
/* lvl: free once you reach it. coins: buy it earlier. */
const PRICE = window.VX_PRICE; // vx-prices.js, shared with the home page
/* secret rides: only the named account sees them; for everyone else they don't exist */
const userName = () => { try { return String(typeof Site !== 'undefined' && Site.me && Site.me.username || '').toLowerCase(); } catch (e) { return ''; } };
CONFIG.vehicles.forEach(v => { if (RETIRED.has(v.id)) v.hidden = true; else if (v.only) Object.defineProperty(v, 'hidden', { get: () => userName() !== v.only }); });
const idOf = i => CONFIG.vehicles[i] && CONFIG.vehicles[i].id;
const starter = () => Math.max(0, CONFIG.vehicles.findIndex(v => v.id === STARTER));
/* the owner's accounts have every ride and part */
const VIP = new Set(window.VX_VIP);
const vip = () => { try { const n = typeof Site !== 'undefined' && Site.me && Site.me.username; return !!n && (Site.full === true || VIP.has(String(n).toLowerCase())); } catch (e) { return false; } };
// paints unlock by goals: the owner accounts have them all
if (typeof Goals !== 'undefined' && Goals.count) { const gc = Goals.count; Goals.count = function () { return vip() ? 999 : gc.apply(this, arguments); }; }
function owns(i) {
  const v = CONFIG.vehicles[i]; if (!v || v.hidden) return false;
  if (vip()) return true;
  if (v.kind === 'bike' || FREE.has(v.id)) return true;
  const p = PRICE[v.id]; if (!p) return true;
  return P.owned.includes(v.id) || (p.lvl && levelOf(P.xp).lvl >= p.lvl);
}
/** Never leave the player sitting in a ride they can't drive. */
function keepLegal() { if (!owns(settings.vehicle)) { settings.vehicle = starter(); try { saveSettings(); } catch (e) { /* not ready */ } } }
const wanted = settings.vehicle; keepLegal();
const signedIn = fn => { const go = () => { if (typeof Site !== 'undefined' && Site.onUser) Site.onUser(fn); }; if (document.readyState === 'loading') addEventListener('DOMContentLoaded', go); else go(); }; // session.js loads after this file
if (settings.vehicle !== wanted) signedIn(u => { let n = 0; const back = () => { if (Site.me) { if (owns(wanted) && !G.paused && (UI.open === 'menu' || UI.open === 'select')) { settings.vehicle = wanted; saveSettings(); VX.Car.wantModel(wanted); showroom(); } badge(); } else if (u && ++n < 20) setTimeout(back, 300); }; back(); });
function rollDaily() {
  const d = today(); if (P.day === d && P.daily.length === 3) return;
  let h = 0; for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const pool = DAILY.slice(), pick = [];
  while (pick.length < 3) { h = (h * 1103515245 + 12345) >>> 0; pick.push(pool.splice(h % pool.length, 1)[0].id); }
  P.day = d; P.daily = pick.map(id => ({ id, p: 0, done: false }));
}
function save() { P._t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* full */ } VX.changed(); }
rollDaily();

const Prog = VX.Prog = {
  get level() { return levelOf(P.xp).lvl; }, get xp() { return P.xp; }, levelOf, need, UNLOCK, PARTS,
  /** level a garage part needs, or 1 */
  needFor: (key, i) => (UNLOCK[key] && UNLOCK[key][i]) || 1,
  locked(key, i) { return !vip() && this.needFor(key, i) > this.level; },
  get vip() { return vip(); },
  daily() { rollDaily(); return P.daily.map(d => ({ ...DAILY.find(x => x.id === d.id), p: d.p, done: d.done })); },
  load(o) { if (o && typeof o === 'object' && (+o._t || 0) > (+P._t || 0)) { P = Object.assign(P, o); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* full */ } badge(); } },
  get streak() { return P.streak; },
  get coins() { return P.coins; },
  owns, keepLegal, starter,
  /** what it takes to get ride i: null when owned */
  price(i) { if (owns(i)) return null; const p = PRICE[idOf(i)] || {}; return { lvl: p.lvl || 0, coins: p.coins || 0 }; },
  buy(i) { const p = this.price(i); if (!p || !p.coins || P.coins < p.coins) return false; P.coins -= p.coins; P.owned.push(idOf(i)); save(); badge(); return true; },
  /** Coins given by the admin. */
  gift(n, why) { P.coins += n; save(); badge(); const t = document.createElement('div'); t.className = 'vx-gift'; t.setAttribute('role', 'status'); t.innerHTML = '<b></b><span></span>'; t.firstChild.textContent = '+' + n.toLocaleString('en') + ' coins'; t.lastChild.textContent = why || 'A gift from the admin'; document.body.append(t); setTimeout(() => t.remove(), 5200); },
  /** Prize money and XP from outside a normal session, like winning a cup. */
  award(n, xp = 0) { P.coins += n; P.xp += xp; save(); badge(); },
  /** The next car to work towards: { name, lvl, coins }, or null when every one is yours. */
  next() { const all = CONFIG.vehicles.map((v, i) => [v, i]).filter(([v, i]) => !v.hidden && this.price(i)).sort((a, b) => { const x = this.price(a[1]), y = this.price(b[1]); return (x.lvl || 99) - (y.lvl || 99) || x.coins - y.coins; })[0]; return all ? { name: all[0].name, ...this.price(all[1]) } : null; },
  onChange: new Set(),
  /** What this account may use changed while the page was open. */
  refresh() { if (typeof G !== 'undefined' && !G.paused && G.phase === 'run') return; keepLegal(); badge(); if (UI.open) UI.sync(); },
  /* ---------- performance upgrades, bought with coins, kept per ride ---------- */
  UPG, UPG_MAX,
  upgrades(i) { const o = P.upg[idOf(i)] || {}, out = {}; for (const u of UPG) out[u.id] = vip() ? UPG_MAX : Math.max(0, Math.min(UPG_MAX, o[u.id] | 0)); return out; },
  upgCost(i, key) { const l = this.upgrades(i)[key]; return l >= UPG_MAX ? null : UPG_COST[l]; },
  buyUpg(i, key) { const c = this.upgCost(i, key); if (c == null || P.coins < c) return false; P.coins -= c; const o = P.upg[idOf(i)] || (P.upg[idOf(i)] = {}); o[key] = (o[key] | 0) + 1; save(); badge(); return true; },
  /** What it costs to max out ride i, and how far the coins in hand would go, cheapest steps first. */
  upgAll(i) { const now = this.upgrades(i), steps = []; for (const u of UPG) for (let l = now[u.id]; l < UPG_MAX; l++) steps.push([UPG_COST[l], u.id]); steps.sort((a, b) => a[0] - b[0]); let left = P.coins, can = 0; for (const s of steps) { if (s[0] > left) break; left -= s[0]; can++; } return { steps, cost: steps.reduce((n, s) => n + s[0], 0), can, spend: P.coins - left }; },
  buyAll(i) { const a = this.upgAll(i); if (!a.can) return 0; const o = P.upg[idOf(i)] || (P.upg[idOf(i)] = {}); for (const [c, k] of a.steps.slice(0, a.can)) { P.coins -= c; o[k] = (o[k] | 0) + 1; } save(); badge(); return a.can; },
  /** ride i's numbers with its upgrades fitted: tune is the raw table, spec the engine's copy */
  tuned(i) { return boost({ ...CONFIG.car, ...CONFIG.vehicles[i].tune }, this.upgrades(i)); },
  spec(i) { return boost({ ...SPECS[i] }, this.upgrades(i)); }
};
const _p = startSession; startSession = function () { keepLegal(); const r = _p.apply(this, arguments); fit(); return r; }; // eslint-disable-line no-global-assign
const _rs = restart; restart = function () { const r = _rs.apply(this, arguments); fit(); return r; }; // eslint-disable-line no-global-assign
function fit() { const c = G.player; if (c && c.veh != null) c.spec = Prog.spec(c.veh); }

/* ---------- what happens in a session ---------- */
let S = null;
const fresh = () => ({ style: 0, near: 0, drift: 0, laps: 0, comboTop: 0, medal: -1, startMedal: -1 });
const _start = startSession; startSession = function () { const r = _start.apply(this, arguments); S = fresh(); try { const rec = recordFor(G.trk, G.player.veh), med = G.trk.med && G.trk.med[G.player.veh]; S.startMedal = med ? medalOf(med, rec.time) : -1; S.startBest = rec.time; } catch (e) { /* no medals yet */ } return r; }; // eslint-disable-line no-global-assign
const _add = Combo.add; Combo.add = function (name, pts) { const before = this.n; _add.call(this, name, pts); if (!S || this.n === before) return; S.style += pts * this.n; S.comboTop = Math.max(S.comboTop, this.n); if (name === 'Near miss') S.near++; if (name === 'Drift') S.drift++; };

function bump(id, v, max) { for (const d of P.daily) if (d.id === id && !d.done) { const def = DAILY.find(x => x.id === id); d.p = max ? Math.max(d.p, v) : d.p + v; if (d.p >= def.n) { d.p = def.n; d.done = true; d.fresh = true; } } }

/** Work out the rewards for the session that just ended and show them. */
function settle() {
  if (!S || S.settled) return; S.settled = true;
  const rows = [], bonus = [], race = G.mode === 'race', lv0 = levelOf(P.xp).lvl;
  if (race) { const pl = G.place || 6, base = [600, 420, 300, 200, 140, 100][Math.min(5, pl - 1)]; rows.push([pl === 1 ? 'Victory' : 'Finished ' + ordinal(pl), base]); P.races++; if (pl === 1) P.wins++; bump('races', 1); if (pl === 1) bump('win', 1); if (pl <= 3 && G.cars.length > 3) bump('podium', 1); if (Combo.clean) rows.push(['Clean race', 150]); }
  else { S.laps = (G.laps || []).length; if (S.laps) rows.push([S.laps + (S.laps === 1 ? ' lap' : ' laps'), Math.min(8, S.laps) * 90]); bump('laps', S.laps);
    try { const rec = recordFor(G.trk, G.player.veh), med = G.trk.med[G.player.veh], m = medalOf(med, rec.time); if (m > S.startMedal) { rows.push(['New ' + MEDALS[m] + ' medal', [300, 500, 800, 1200][m]]); if (m >= 2) bump('medal', 1); } } catch (e) { /* none */ } }
  if (S.style > 0) rows.push(['Style ' + S.style.toLocaleString('en'), Math.min(800, Math.round(S.style / 8))]);
  bump('style', S.style, true); bump('near', S.near); bump('drift', S.drift); bump('combo', S.comboTop, true);
  const d = today(); if (P.lastDay !== d && rows.length) { const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10); P.streak = P.lastDay === y ? P.streak + 1 : 1; P.lastDay = d; rows.push([`Day ${P.streak} streak`, Math.min(700, 100 * P.streak)]); bonus.push([`Day ${P.streak} streak`, Math.min(1500, 200 * P.streak)]); }
  for (const x of P.daily) if (x.fresh) { x.fresh = false; rows.push(['Daily: ' + DAILY.find(q => q.id === x.id).text, 500]); bonus.push(['Daily challenge', 400]); }
  /* coins: for winning and for beating your own record */
  const cash = bonus;
  if (race && G.place === 1) cash.push(['Race win', 900]); else if (race && G.place <= 3 && G.cars.length > 3) cash.push(['Podium', G.place === 2 ? 600 : 450]); else if (race) cash.push(['Race finished', G.raceT < 25 ? 100 : 300]); else if (S.laps && VX.modeId !== 'drift') cash.push([S.laps + (S.laps === 1 ? ' lap' : ' laps') + ' driven', Math.min(8, S.laps) * 80]);
  try { const best = recordFor(G.trk, G.player.veh).time; if (best != null && (S.startBest == null || best < S.startBest - 1e-6)) cash.push([S.startBest == null ? 'First record on this track' : 'New record', 500]); } catch (e) { /* no record */ }
  if (VX.modeId === 'drift' && S.style > 0) cash.push(['Drift score', Math.min(1500, Math.round(S.style / 6))]);
  const coins = cash.reduce((a, r) => a + r[1], 0); P.coins += coins;
  if (!rows.length && !coins) return;
  const total = rows.reduce((a, r) => a + r[1], 0), from = P.xp; P.xp += total; save();
  tally(rows, from, P.xp, lv0, cash);
}

/* ---------- the tally on the results screen ---------- */
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
function tally(rows, from, to, lv0, cash = []) {
  const host = document.getElementById('results'); let box = host.querySelector('.vx-tally'); if (box) box.remove();
  box = document.createElement('div'); box.className = 'vx-tally'; host.querySelector('#list').after(box);
  const calm = settings.reduced, L0 = levelOf(from), L1 = levelOf(to);
  rows = rows.concat(cash.map(r => [r[0], r[1], 1]));
  box.innerHTML = rows.map(([a, b, c]) => `<div class="r${c ? ' coin' : ''}"><span></span><b>+${b.toLocaleString('en')} ${c ? 'coins' : 'XP'}</b></div>`).join('') + `<div class="lv"><span class="n">${L0.lvl}</span><div class="xpbar"><small><span>Level ${L0.lvl}</span><span class="x">${L0.into} / ${L0.span} XP</span></small><i style="--w:${L0.into / L0.span * 100}%"></i></div></div>`;
  [...box.querySelectorAll('.r span')].forEach((s, i) => { s.textContent = rows[i][0]; });
  const rs = [...box.querySelectorAll('.r')]; rs.forEach((r, i) => setTimeout(() => { r.classList.add('in'); try { Sound.tone(520 + i * 70, 0, 0.09, 'triangle', 0.12); } catch (e) { /* muted */ } }, calm ? 0 : 250 + i * 220));
  setTimeout(() => {
    const bar = box.querySelector('.xpbar i'), n = box.querySelector('.lv .n'), x = box.querySelector('.x');
    if (L1.lvl > L0.lvl) {
      bar.style.setProperty('--w', '100%');
      setTimeout(() => { n.textContent = L1.lvl; box.querySelector('.xpbar small span').textContent = 'Level ' + L1.lvl; bar.style.transition = 'none'; bar.style.setProperty('--w', '0%'); void bar.offsetWidth; bar.style.transition = ''; bar.style.setProperty('--w', L1.into / L1.span * 100 + '%'); x.textContent = `${L1.into} / ${L1.span} XP`;
        const got = []; for (const [k, arr] of Object.entries(UNLOCK)) arr.forEach((l, i) => { if (i && l > lv0 && l <= L1.lvl) got.push(PARTS[k]); });
        for (const [id, p] of Object.entries(PRICE)) if (p.lvl && p.lvl > lv0 && p.lvl <= L1.lvl) { const v = CONFIG.vehicles.find(x => x.id === id); if (v) got.unshift(v.name); }
        const up = document.createElement('div'); up.className = 'vx-up'; up.innerHTML = `Level ${L1.lvl}<small></small>`; up.querySelector('small').textContent = got.length ? 'Unlocked in the garage: new ' + (a => a.slice(0, 4).join(', ') + (a.length > 4 ? ' and ' + (a.length - 4) + ' more' : ''))([...new Set(got)]) : 'Keep going: more garage parts unlock as you level.'; box.append(up);
        try { Sound.jingle(true); } catch (e) { /* muted */ } VX.rumble && VX.rumble(0.6, 0.6, 300); }, calm ? 0 : 900);
    } else { bar.style.setProperty('--w', L1.into / L1.span * 100 + '%'); x.textContent = `${L1.into} / ${L1.span} XP`; }
    badge();
  }, calm ? 0 : 300 + rows.length * 220);
}
const _show = UI.show; UI.show = function (id) { const r = _show.apply(this, arguments); if (id === 'results') try { settle(); } catch (e) { console.error(e); } if (id === 'menu' || id === null || id === undefined) badge(); return r; };

/* ---------- level badge and daily list on the main menu ---------- */
let lvlEl = null, dayEl = null;
function badge() {
  const menu = document.getElementById('menu'); if (!menu) return;
  if (!lvlEl) { lvlEl = document.createElement('div'); lvlEl.className = 'vx-lvl'; menu.append(lvlEl); dayEl = document.createElement('div'); dayEl.className = 'vx-daily'; menu.append(dayEl); }
  const L = levelOf(P.xp); lvlEl.innerHTML = `<span class="n">${L.lvl}</span><div><small>Level ${L.lvl} · ${L.into.toLocaleString('en')} / ${L.span.toLocaleString('en')} XP</small><i style="--w:${L.into / L.span * 100}%"></i></div><span class="vx-coins" title="Coins: win races and set records to earn them">${P.coins.toLocaleString('en')}</span><span class="vx-time" title="Time you have spent playing. Every 10 minutes pays coins">${typeof Site !== 'undefined' && Site.play ? Site.play.text() : ''}</span>${P.streak ? `<span class="st">${P.streak}-day streak</span>` : ''}`;
  for (const fn of Prog.onChange) try { fn(); } catch (e) { /* ignore */ }
  const left = Math.max(0, Math.ceil((new Date(today() + 'T00:00:00Z').getTime() + 864e5 - Date.now()) / 36e5));
  dayEl.innerHTML = `<h4><span>DAILY CHALLENGES</span><span>${left} H LEFT</span></h4>` + Prog.daily().map(d => `<div class="${d.done ? 'done' : ''}"><span></span> <small style="float:right">${d.done ? '+400 coins' : Math.min(d.p, d.n).toLocaleString('en') + ' / ' + d.n.toLocaleString('en')}</small><i style="--w:${Math.min(1, d.p / d.n) * 100}%"></i></div>`).join('');
  [...dayEl.querySelectorAll('div > span')].forEach((s, i) => { s.textContent = (Prog.daily()[i].done ? '✓ ' : '') + Prog.daily()[i].text; });
}
// coins paid in while another VergentX page was in front
addEventListener('storage', e => { if (e.key === KEY && e.newValue) try { Prog.load(JSON.parse(e.newValue)); } catch (x) { /* unreadable */ } });
VX.afterBoot.push(badge);
})();
