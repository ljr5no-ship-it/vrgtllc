/* vx-prog.js - progression: XP and levels, garage parts that unlock as you level,
   three daily challenges, a daily streak, and a reward tally after every session.
   Saved in this browser and, when signed in, on the account. */
(() => {
'use strict';
const KEY = 'vx.prog', today = () => new Date().toISOString().slice(0, 10);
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
  { id: 'eng', name: 'Engine', note: 'Raises top speed' },
  { id: 'turbo', name: 'Turbo', note: 'Harder launch, faster boost' },
  { id: 'tires', name: 'Tyres', note: 'More grip, sharper steering' },
  { id: 'weight', name: 'Weight', note: 'Quicker off the line, shorter braking' }
];
const UPG_MAX = 5, UPG_COST = [500, 1000, 1800, 3000, 4500];
function boost(s, u) {
  const e = u.eng || 0, t = u.turbo || 0, g = u.tires || 0, w = u.weight || 0;
  s.maxSpeed *= 1 + 0.03 * e; s.boostMaxSpeed *= 1 + 0.025 * e + 0.02 * t;
  s.accel *= 1 + 0.06 * t + 0.03 * w; s.brake *= 1 + 0.04 * w;
  s.gripMax *= 1 + 0.05 * g; s.gripRate *= 1 + 0.04 * g; s.steerHigh *= 1 + 0.03 * g; if (s.driftGripMax) s.driftGripMax *= 1 + 0.04 * g;
  return s;
}

/* ---------- the roster: start in the Revuelto, earn the rest ---------- */
const RETIRED = new Set(['ray', 'iron', 'rally', 'f10']);      // kept in the data so old saves load, never offered
const STARTER = 'c8';
/* lvl: free once you reach it. coins: buy it earlier. */
const PRICE = { pulse: { lvl: 5, coins: 6000 }, gt: { lvl: 10, coins: 12000 } };
CONFIG.vehicles.forEach(v => { if (RETIRED.has(v.id)) v.hidden = true; });
const idOf = i => CONFIG.vehicles[i] && CONFIG.vehicles[i].id;
const starter = () => Math.max(0, CONFIG.vehicles.findIndex(v => v.id === STARTER));
/* the owner's accounts have every ride and part */
const VIP = new Set(['kryzixs12', 'kryzixs', 'kvrgt']);
const vip = () => { try { const n = typeof Site !== 'undefined' && Site.me && Site.me.username; return !!n && VIP.has(String(n).toLowerCase()); } catch (e) { return false; } };
// paints unlock by goals: the owner accounts have them all
if (typeof Goals !== 'undefined' && Goals.count) { const gc = Goals.count; Goals.count = function () { return vip() ? 999 : gc.apply(this, arguments); }; }
function owns(i) {
  const v = CONFIG.vehicles[i]; if (!v || v.hidden) return false;
  if (vip()) return true;
  if (v.kind === 'bike' || v.id === STARTER) return true;
  const p = PRICE[v.id]; if (!p) return true;
  return P.owned.includes(v.id) || (p.lvl && levelOf(P.xp).lvl >= p.lvl);
}
/** Never leave the player sitting in a ride they can't drive. */
function keepLegal() { if (!owns(settings.vehicle)) { settings.vehicle = starter(); try { saveSettings(); } catch (e) { /* not ready */ } } }
keepLegal();
function rollDaily() {
  const d = today(); if (P.day === d && P.daily.length === 3) return;
  let h = 0; for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const pool = DAILY.slice(), pick = [];
  while (pick.length < 3) { h = (h * 1103515245 + 12345) >>> 0; pick.push(pool.splice(h % pool.length, 1)[0].id); }
  P.day = d; P.daily = pick.map(id => ({ id, p: 0, done: false }));
}
function save() { P._t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* full */ } if (window.Site && Site.saveMeta) try { Site.saveMeta('vx_prog', P); } catch (e) { /* offline */ } }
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
  onChange: new Set(),
  /* ---------- performance upgrades, bought with coins, kept per ride ---------- */
  UPG, UPG_MAX,
  upgrades(i) { const o = P.upg[idOf(i)] || {}, out = {}; for (const u of UPG) out[u.id] = vip() ? UPG_MAX : Math.max(0, Math.min(UPG_MAX, o[u.id] | 0)); return out; },
  upgCost(i, key) { const l = this.upgrades(i)[key]; return l >= UPG_MAX ? null : UPG_COST[l]; },
  buyUpg(i, key) { const c = this.upgCost(i, key); if (c == null || P.coins < c) return false; P.coins -= c; const o = P.upg[idOf(i)] || (P.upg[idOf(i)] = {}); o[key] = (o[key] | 0) + 1; save(); badge(); return true; },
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
  const rows = [], race = G.mode === 'race', lv0 = levelOf(P.xp).lvl;
  if (race) { const pl = G.place || 6, base = [600, 420, 300, 200, 140, 100][Math.min(5, pl - 1)]; rows.push([pl === 1 ? 'Victory' : 'Finished ' + ordinal(pl), base]); P.races++; if (pl === 1) P.wins++; bump('races', 1); if (pl === 1) bump('win', 1); if (pl <= 3) bump('podium', 1); if (Combo.clean) rows.push(['Clean race', 150]); }
  else { S.laps = (G.laps || []).length; if (S.laps) rows.push([S.laps + (S.laps === 1 ? ' lap' : ' laps'), Math.min(8, S.laps) * 90]); bump('laps', S.laps);
    try { const rec = recordFor(G.trk, G.player.veh), med = G.trk.med[G.player.veh], m = medalOf(med, rec.time); if (m > S.startMedal) { rows.push(['New ' + MEDALS[m] + ' medal', [300, 500, 800, 1200][m]]); if (m >= 2) bump('medal', 1); } } catch (e) { /* none */ } }
  if (S.style > 0) rows.push(['Style ' + S.style.toLocaleString('en'), Math.min(800, Math.round(S.style / 8))]);
  bump('style', S.style, true); bump('near', S.near); bump('drift', S.drift); bump('combo', S.comboTop, true);
  const d = today(); if (P.lastDay !== d && rows.length) { const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10); P.streak = P.lastDay === y ? P.streak + 1 : 1; P.lastDay = d; rows.push([`Day ${P.streak} streak`, Math.min(700, 100 * P.streak)]); }
  for (const x of P.daily) if (x.fresh) { x.fresh = false; rows.push(['Daily: ' + DAILY.find(q => q.id === x.id).text, 500]); }
  /* coins: for winning and for beating your own record */
  const cash = [];
  if (race && G.place === 1) cash.push(['Race win', 500]); else if (race && G.place <= 3) cash.push(['Podium', G.place === 2 ? 200 : 100]);
  try { const best = recordFor(G.trk, G.player.veh).time; if (best != null && (S.startBest == null || best < S.startBest - 1e-6)) cash.push([S.startBest == null ? 'First record on this track' : 'New record', 250]); } catch (e) { /* no record */ }
  if (VX.modeId === 'drift' && S.style > 0) cash.push(['Drift score', Math.min(900, Math.round(S.style / 8))]);
  const coins = cash.reduce((a, r) => a + r[1], 0); P.coins += coins;
  if (!rows.length && !coins) return;
  const total = rows.reduce((a, r) => a + r[1], 0), from = P.xp; P.xp += total; save();
  tally(rows, from, P.xp, lv0, cash);
}

/* ---------- the tally on the results screen ---------- */
const css = `
.vx-tally{margin:22px 0 10px;width:min(460px,90vw)}
.vx-tally .r{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(170,185,255,.1);font-size:16px;font-weight:600;opacity:0;transform:translateX(-12px);transition:opacity .3s,transform .3s}
.vx-tally .r.in{opacity:1;transform:none}
.vx-tally .r b{color:#ffd02e;font-variant-numeric:tabular-nums}
.vx-tally .lv{display:flex;align-items:center;gap:14px;margin-top:16px}
.vx-tally .lv .n{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-size:22px;font-weight:700;background:#141b44;box-shadow:inset 0 0 0 2px #ffd02e;flex:none}
.vx-tally .lv .xpbar{flex:1}
.vx-tally .lv .xpbar small{display:flex;justify-content:space-between;font-size:12px;letter-spacing:.14em;color:#97a1c6;text-transform:uppercase;font-weight:700}
.vx-tally .lv .xpbar i{display:block;height:8px;margin-top:7px;border-radius:4px;background:#1c2558;overflow:hidden}
.vx-tally .lv .xpbar i::after{content:"";display:block;height:100%;width:var(--w,0%);background:#ffd02e;border-radius:4px;transition:width .8s cubic-bezier(.2,.8,.2,1)}
.vx-up{margin-top:14px;padding:12px 16px;border-radius:8px;background:#ffd02e;color:#151000;font-weight:700;font-size:18px;animation:vxUp .5s cubic-bezier(.2,1.4,.4,1) both}
.vx-up small{display:block;font-size:14px;font-weight:600;margin-top:2px}
@keyframes vxUp{from{opacity:0;transform:scale(.85)}}
.vx-lvl{display:flex;align-items:center;gap:12px;padding:10px 16px 10px 10px;border-radius:40px;background:rgba(5,7,20,.82);box-shadow:inset 0 0 0 1px rgba(170,185,255,.14);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font-weight:700}
.vx-lvl .n{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:17px;background:#141b44;box-shadow:inset 0 0 0 2px #ffd02e}
.vx-lvl small{display:block;font-size:11px;letter-spacing:.16em;color:#97a1c6;text-transform:uppercase}
.vx-lvl i{display:block;width:140px;height:5px;margin-top:5px;border-radius:3px;background:#1c2558;overflow:hidden}
.vx-lvl i::after{content:"";display:block;height:100%;width:var(--w);background:#ffd02e}
.vx-lvl .st{margin-left:6px;padding-left:12px;border-left:1px solid rgba(170,185,255,.15);font-size:13px;color:#f3f5fb}
.vx-daily{position:absolute;right:clamp(18px,3vw,40px);bottom:clamp(18px,4vh,40px);width:300px;padding:16px 18px;border-radius:10px;background:rgba(5,7,20,.84);box-shadow:inset 0 0 0 1px rgba(170,185,255,.14);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.vx-daily h4{font-size:11px;letter-spacing:.18em;color:#97a1c6;margin:0 0 10px;display:flex;justify-content:space-between;font-weight:700}
.vx-daily div{font-size:14px;font-weight:600;padding:7px 0}
.vx-daily div i{display:block;height:3px;margin-top:6px;border-radius:2px;background:#1c2558;overflow:hidden}
.vx-daily div i::after{content:"";display:block;height:100%;width:var(--w);background:#f3f5fb}
.vx-daily div.done{color:#5fe08f}.vx-daily div.done i::after{background:#5fe08f}
@media (max-width:860px){.vx-daily{display:none}.vx-lvl i{width:90px}}
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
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
        for (const [id, p] of Object.entries(PRICE)) if (p.lvl && p.lvl > lv0 && p.lvl <= L1.lvl) { const v = CONFIG.vehicles.find(x => x.id === id); if (v) got.unshift('ride: ' + v.name); }
        const up = document.createElement('div'); up.className = 'vx-up'; up.innerHTML = `Level ${L1.lvl}<small></small>`; up.querySelector('small').textContent = got.length ? 'Unlocked in the garage: new ' + [...new Set(got)].join(', ') : 'Keep going: more garage parts unlock as you level.'; box.append(up);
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
  const L = levelOf(P.xp); lvlEl.innerHTML = `<span class="n">${L.lvl}</span><div><small>Level ${L.lvl} · ${L.into.toLocaleString('en')} / ${L.span.toLocaleString('en')} XP</small><i style="--w:${L.into / L.span * 100}%"></i></div><span class="vx-coins" title="Coins: win races and set records to earn them">${P.coins.toLocaleString('en')}</span>${P.streak ? `<span class="st">${P.streak}-day streak</span>` : ''}`;
  for (const fn of Prog.onChange) try { fn(); } catch (e) { /* ignore */ }
  const left = Math.max(0, Math.ceil((new Date(today() + 'T00:00:00Z').getTime() + 864e5 - Date.now()) / 36e5));
  dayEl.innerHTML = `<h4><span>DAILY CHALLENGES</span><span>${left} H LEFT</span></h4>` + Prog.daily().map(d => `<div class="${d.done ? 'done' : ''}"><span></span> <small style="float:right;color:#97a1c6">${d.done ? '+500 XP' : Math.min(d.p, d.n).toLocaleString('en') + ' / ' + d.n.toLocaleString('en')}</small><i style="--w:${Math.min(1, d.p / d.n) * 100}%"></i></div>`).join('');
  [...dayEl.querySelectorAll('div > span')].forEach((s, i) => { s.textContent = (Prog.daily()[i].done ? '✓ ' : '') + Prog.daily()[i].text; });
}
VX.afterBoot.push(badge);
})();
