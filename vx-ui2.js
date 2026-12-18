/* vx-ui2.js - the VergentX game interface, rebuilt.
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

const css = `
html.vx body.ui2{--u-bg:#07080c;--u-p:rgba(14,16,23,.78);--u-p2:rgba(24,27,38,.92);--u-ln:rgba(255,255,255,.08);--u-ln2:rgba(255,255,255,.16);--u-tx:#f4f5f8;--u-tx2:#9aa1b5;--u-acc:#ffd02e;--u-ink:#141000;--u-r:14px}
html.vx body.ui2 .ui2-ico svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}

/* ---------- main menu ---------- */
html.vx body.ui2 #menu:not([hidden]){display:grid!important;grid-template:auto 1fr auto/1fr;padding:clamp(18px,3vh,32px) clamp(18px,3.4vw,48px) clamp(18px,4vh,40px)!important;background:linear-gradient(180deg,rgba(7,8,12,.82) 0,rgba(7,8,12,0) 190px),linear-gradient(0deg,rgba(7,8,12,.92) 0,rgba(7,8,12,.5) 230px,rgba(7,8,12,0) 380px)!important;align-content:stretch;justify-items:stretch;text-align:left;overflow:hidden}
html.vx body.ui2 #menu::before,html.vx body.ui2 #menu::after{display:none!important}
html.vx body.ui2 #menu > h1,html.vx body.ui2 #menu > .lede,html.vx body.ui2 #menu > .btn{display:none!important}
html.vx body.ui2 .m-top{display:flex;align-items:center;gap:16px;min-width:0}
html.vx body.ui2 .m-brand{margin-right:auto;line-height:1}
html.vx body.ui2 .m-brand b{display:block;font-size:clamp(30px,3.2vw,44px);font-weight:800;letter-spacing:-.02em;color:var(--u-tx);text-transform:uppercase}
html.vx body.ui2 .m-brand b i{font-style:normal;color:var(--u-acc)}
html.vx body.ui2 .m-brand small{display:block;margin-top:6px;font-size:12px;font-weight:700;letter-spacing:.3em;color:var(--u-tx2);text-transform:uppercase}
html.vx body.ui2 .m-link{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 16px;border-radius:21px;background:var(--u-p);box-shadow:inset 0 0 0 1px var(--u-ln);color:var(--u-tx);font-weight:700;font-size:13px;line-height:1;font-family:inherit;letter-spacing:.12em;text-transform:uppercase;cursor:pointer;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
html.vx body.ui2 .m-link:hover,html.vx body.ui2 .m-link:focus-visible{background:var(--u-p2);box-shadow:inset 0 0 0 1px var(--u-ln2);outline:none}
html.vx body.ui2 #menu .vx-lvl{position:static!important;height:54px;padding:0 18px 0 7px;border-radius:27px;background:var(--u-p);box-shadow:inset 0 0 0 1px var(--u-ln);gap:12px}
html.vx body.ui2 #menu .vx-lvl .n{width:40px;height:40px;background:var(--u-acc);color:var(--u-ink);box-shadow:none;font-weight:800}
html.vx body.ui2 #menu .vx-lvl small{letter-spacing:.08em;font-size:11px}
html.vx body.ui2 #menu .vx-lvl i{width:150px;height:4px;background:rgba(255,255,255,.1)}
html.vx body.ui2 .vx-coins{display:inline-flex;align-items:center;gap:7px;margin-left:6px;padding-left:14px;border-left:1px solid var(--u-ln2);font-size:17px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--u-tx)}
html.vx body.ui2 .vx-coins::before{content:"";width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#ffd02e 45%,#c98f00);box-shadow:inset 0 0 0 2px rgba(120,80,0,.35)}
html.vx body.ui2 #menu .vx-lvl .st{font-size:12px;color:var(--u-tx2)}

html.vx body.ui2 .m-tiles{grid-row:3;display:grid;grid-template-columns:1.55fr repeat(4,1fr);gap:12px;align-items:stretch}
html.vx body.ui2 .m-tile{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:clamp(132px,19vh,178px);padding:18px 18px 16px;border-radius:var(--u-r);background:var(--u-p);box-shadow:inset 0 0 0 1px var(--u-ln);color:var(--u-tx);text-align:left;cursor:pointer;overflow:hidden;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);transition:transform .18s cubic-bezier(.2,.8,.2,1),background .18s,box-shadow .18s}
html.vx body.ui2 .m-tile .ui2-ico{position:absolute;left:18px;top:18px;width:30px;height:30px;color:var(--u-tx2);transition:color .18s}
html.vx body.ui2 .m-tile b{font-size:clamp(20px,1.7vw,26px);font-weight:800;letter-spacing:.01em;text-transform:uppercase;line-height:1}
html.vx body.ui2 .m-tile small{margin-top:6px;font-size:13px;font-weight:500;color:var(--u-tx2);line-height:1.3}
html.vx body.ui2 .m-tile::after{content:"";position:absolute;left:18px;right:18px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--u-acc);transform:scaleX(0);transform-origin:left;transition:transform .22s cubic-bezier(.2,.8,.2,1)}
html.vx body.ui2 .m-tile:hover,html.vx body.ui2 .m-tile:focus-visible{transform:translateY(-4px);background:var(--u-p2);box-shadow:inset 0 0 0 1px var(--u-ln2),0 18px 40px rgba(0,0,0,.35);outline:none}
html.vx body.ui2 .m-tile:hover::after,html.vx body.ui2 .m-tile:focus-visible::after{transform:scaleX(1)}
html.vx body.ui2 .m-tile:hover .ui2-ico,html.vx body.ui2 .m-tile:focus-visible .ui2-ico{color:var(--u-acc)}
html.vx body.ui2 .m-tile.main{background:var(--u-acc);color:var(--u-ink);box-shadow:none}
html.vx body.ui2 .m-tile.main .ui2-ico,html.vx body.ui2 .m-tile.main small{color:rgba(20,16,0,.72)}
html.vx body.ui2 .m-tile.main b{font-size:clamp(30px,2.8vw,44px)}
html.vx body.ui2 .m-tile.main::after{background:var(--u-ink)}
html.vx body.ui2 .m-tile.main:hover{background:#ffdb4d}
html.vx body.ui2 .m-tile .tag{position:absolute;right:14px;top:16px;padding:4px 8px;border-radius:6px;background:rgba(255,255,255,.08);font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--u-tx2)}
html.vx body.ui2 .m-tile.main .tag{background:rgba(0,0,0,.12);color:var(--u-ink)}

html.vx body.ui2 .m-side{grid-row:2;max-height:100%;overflow:hidden;justify-self:end;align-self:start;margin-top:16px;display:grid;gap:10px;width:min(320px,100%)}
html.vx body.ui2 #menu .vx-daily{position:static!important;width:auto;border-radius:var(--u-r);background:var(--u-p);box-shadow:inset 0 0 0 1px var(--u-ln);padding:16px 18px}
html.vx body.ui2 #menu .vx-daily div i{background:rgba(255,255,255,.08)}
html.vx body.ui2 #menu .vx-daily div i::after{background:var(--u-acc)}
html.vx body.ui2 #menu .vx-daily div.done i::after{background:#5fe08f}
html.vx body.ui2 .m-ride{border-radius:var(--u-r);background:var(--u-p);box-shadow:inset 0 0 0 1px var(--u-ln);padding:14px 18px;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
html.vx body.ui2 .m-ride small{display:block;font-size:11px;font-weight:700;letter-spacing:.18em;color:var(--u-tx2);text-transform:uppercase}
html.vx body.ui2 .m-ride b{display:block;margin-top:5px;font-size:20px;font-weight:800;text-transform:uppercase}
html.vx body.ui2 .m-ride p{margin:6px 0 0;font-size:13px;color:var(--u-tx2)}
html.vx body.ui2 .m-ride p em{font-style:normal;color:var(--u-acc);font-weight:700}
@media (max-width:900px){
 html.vx body.ui2 .m-tiles{grid-template-columns:1fr 1fr}
 html.vx body.ui2 .m-tile.main{grid-column:1/-1}
 html.vx body.ui2 .m-tile{min-height:96px}
 html.vx body.ui2 .m-side{display:none}
 html.vx body.ui2 #menu .vx-lvl i{width:70px}
 html.vx body.ui2 .m-link span{display:none}
}

/* ---------- shared: screens as cards ---------- */
html.vx body.ui2 #settings,html.vx body.ui2 #pause,html.vx body.ui2 #results,html.vx body.ui2 #confirm{background:rgba(5,6,10,.72)!important;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
html.vx body.ui2 .ui2-card{background:var(--u-p2);box-shadow:inset 0 0 0 1px var(--u-ln),0 30px 80px rgba(0,0,0,.45);border-radius:18px}
html.vx body.ui2 .ui2-head{display:flex;align-items:center;gap:14px;margin-bottom:18px}
html.vx body.ui2 .ui2-head h2{margin:0!important;font-size:28px!important;font-weight:800;letter-spacing:0;text-transform:uppercase}
html.vx body.ui2 .ui2-back{width:42px;height:42px;flex:none;display:grid;place-items:center;border-radius:50%;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px var(--u-ln);color:var(--u-tx);cursor:pointer;padding:10px}
html.vx body.ui2 .ui2-back:hover,html.vx body.ui2 .ui2-back:focus-visible{background:var(--u-acc);color:var(--u-ink);outline:none}

/* ---------- settings ---------- */
html.vx body.ui2 #settings:not([hidden]){display:grid!important;place-items:center;padding:24px!important;overflow:auto}
html.vx body.ui2 #settings > .btn,html.vx body.ui2 #settings > h2{display:none!important}
html.vx body.ui2 .s-wrap{display:grid;grid-template-columns:210px minmax(0,1fr);width:min(980px,100%);height:min(640px,calc(100vh - 48px));overflow:hidden}
html.vx body.ui2 .s-nav{padding:22px 14px;border-right:1px solid var(--u-ln);display:flex;flex-direction:column;gap:4px}
html.vx body.ui2 .s-nav .ui2-head{padding:0 6px}
html.vx body.ui2 .s-nav .ui2-head h2{font-size:22px!important}
html.vx body.ui2 .s-tab{display:block;width:100%;text-align:left;padding:12px 14px;border-radius:10px;background:none;color:var(--u-tx2);font-weight:700;font-size:15px;line-height:1;font-family:inherit;cursor:pointer}
html.vx body.ui2 .s-tab:hover{background:rgba(255,255,255,.04);color:var(--u-tx)}
html.vx body.ui2 .s-tab[aria-selected=true]{background:rgba(255,208,46,.12);color:var(--u-acc)}
html.vx body.ui2 .s-tab:focus-visible{outline:2px solid var(--u-acc)}
html.vx body.ui2 .s-body{padding:26px 30px;overflow:auto;scrollbar-width:thin}
html.vx body.ui2 .s-body h3{margin:0 0 14px!important;font-size:12px!important;letter-spacing:.2em!important;color:var(--u-tx2)!important}
html.vx body.ui2 .s-body .cols{display:block!important;margin:0!important;max-width:none!important}
html.vx body.ui2 .s-body .line{display:flex!important;align-items:center;justify-content:space-between;gap:16px;min-height:56px;margin:0!important;padding:8px 0;border-bottom:1px solid var(--u-ln);font-size:16px!important;font-weight:600}
html.vx body.ui2 .s-body .pick{display:inline-flex!important;gap:3px;padding:3px;margin:0!important;border-radius:10px;background:rgba(255,255,255,.05)}
html.vx body.ui2 .s-body .pick button{min-width:0;border:0!important;outline:0;padding:8px 14px!important;border-radius:8px!important;background:none!important;box-shadow:none!important;color:var(--u-tx2)!important;font-weight:700!important;font-size:14px!important;line-height:1!important;font-family:inherit!important;clip-path:none!important}
html.vx body.ui2 .s-body .pick button:hover{color:var(--u-tx)!important}
html.vx body.ui2 .s-body .pick button[aria-pressed=true]{background:var(--u-tx)!important;color:var(--u-bg)!important}
html.vx body.ui2 .s-body input[type=range]{width:220px;accent-color:var(--u-acc)}
html.vx body.ui2 .s-body table{width:100%;border-collapse:collapse;font-size:15px!important}
html.vx body.ui2 .s-body td{padding:13px 0;border-bottom:1px solid var(--u-ln);font-weight:600}
html.vx body.ui2 .s-body td:last-child{text-align:right;color:var(--u-tx2);font-weight:500}
html.vx body.ui2 .s-body [data-ghosts] > div{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:56px;padding:8px 0;border-bottom:1px solid var(--u-ln);font-weight:600}
html.vx body.ui2 .s-body [data-ghosts] > div .pick{margin:0!important}
html.vx body.ui2 .s-body #gear{display:grid;gap:10px;margin:0}
html.vx body.ui2 .s-body #gear button{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:12px;border:0;background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1px var(--u-ln);font-weight:700;font-size:16px;line-height:1;font-family:inherit;color:var(--u-tx);text-align:left}
html.vx body.ui2 .s-body #gear button:hover{background:rgba(255,255,255,.09)}
html.vx body.ui2 .s-body #gear i{width:22px;height:22px;border-radius:6px;border:0;margin:0}
html.vx body.ui2 .s-note{font-size:15px;color:var(--u-tx2);line-height:1.5;margin:0 0 16px}
html.vx body.ui2 .s-body .btn.warn{background:rgba(255,80,100,.14)!important;box-shadow:inset 0 0 0 1px rgba(255,80,100,.35)!important;color:#ff9aa6!important;border-radius:10px!important}
@media (max-width:760px){
 html.vx body.ui2 .s-wrap{grid-template-columns:1fr;height:auto}
 html.vx body.ui2 .s-nav{flex-direction:row;flex-wrap:wrap;border-right:0;border-bottom:1px solid var(--u-ln)}
 html.vx body.ui2 .s-nav .ui2-head{width:100%}
 html.vx body.ui2 .s-tab{width:auto}
 html.vx body.ui2 .s-body .line{flex-wrap:wrap}
}

/* ---------- pause, results, confirm ---------- */
html.vx body.ui2 #pause:not([hidden]),html.vx body.ui2 #results:not([hidden]),html.vx body.ui2 #confirm:not([hidden]){display:grid!important;place-items:center;padding:24px!important;overflow:auto}
html.vx body.ui2 #pause .pause-panel{background:var(--u-p2)!important;box-shadow:inset 0 0 0 1px var(--u-ln),0 30px 80px rgba(0,0,0,.45)!important;border-radius:18px!important;padding:26px!important;clip-path:none!important;width:min(760px,100%)}
html.vx body.ui2 #pause h2,html.vx body.ui2 #results h2,html.vx body.ui2 #confirm h2{font-size:30px!important;font-weight:800;text-transform:uppercase;margin:0 0 16px!important}
html.vx body.ui2 .ui2-stack{display:grid;gap:8px;width:100%}
html.vx body.ui2 #pause .btn,html.vx body.ui2 #results .btn,html.vx body.ui2 #confirm .btn{width:100%!important;margin:0!important;padding:15px 18px!important;border-radius:12px!important;background:rgba(255,255,255,.05)!important;box-shadow:inset 0 0 0 1px var(--u-ln)!important;color:var(--u-tx)!important;font-weight:700!important;font-size:16px!important;line-height:1!important;font-family:inherit!important;letter-spacing:.06em!important;text-transform:uppercase;text-align:left;clip-path:none!important;transform:none!important}
html.vx body.ui2 #pause .btn:hover,html.vx body.ui2 #results .btn:hover,html.vx body.ui2 #confirm .btn:hover,html.vx body.ui2 #pause .btn:focus-visible,html.vx body.ui2 #results .btn:focus-visible{background:rgba(255,255,255,.1)!important;outline:none}
html.vx body.ui2 #pause .btn.go,html.vx body.ui2 #results .btn.go,html.vx body.ui2 #confirm .btn.go{background:var(--u-acc)!important;color:var(--u-ink)!important;box-shadow:none!important}
html.vx body.ui2 #confirm .btn.warn{color:#ff9aa6!important}
html.vx body.ui2 .r-card,html.vx body.ui2 .c-card{width:min(620px,100%);padding:28px}
html.vx body.ui2 #results .lede{color:var(--u-tx2);font-size:15px}
html.vx body.ui2 #results #list{width:100%;margin:14px 0}
html.vx body.ui2 #results #list td{padding:10px 8px;border-bottom:1px solid var(--u-ln)}
html.vx body.ui2 #results #list .me{background:rgba(255,208,46,.14)!important;color:var(--u-acc)!important}
html.vx body.ui2 .vx-tally{width:100%!important}
html.vx body.ui2 .vx-tally .lv .n{background:transparent!important}
html.vx body.ui2 .vx-tally .lv .xpbar i{background:rgba(255,255,255,.08)!important}
html.vx body.ui2 #toast{background:var(--u-p2)!important;box-shadow:inset 0 0 0 1px var(--u-ln2),0 14px 40px rgba(0,0,0,.4)!important;border-radius:12px!important;border:0!important;color:var(--u-tx)!important}
html.vx body.ui2 .vx-tally .r.coin b{color:#ffe27a}
html.vx body.ui2 .r-acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:18px}
html.vx body.ui2 .r-acts .btn.go{grid-column:1/-1;text-align:center!important}

/* ---------- race setup ---------- */
html.vx body.ui2 #select .setup-rail{background:var(--u-p)!important;box-shadow:inset 0 0 0 1px var(--u-ln)!important;border-radius:var(--u-r)!important;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
html.vx body.ui2 #select .setup-tabs{background:rgba(255,255,255,.05)!important;border-radius:10px!important;padding:3px!important;box-shadow:none!important}
html.vx body.ui2 #select .setup-tabs button{border-radius:8px!important;border:0!important;box-shadow:none!important;background:none!important;color:var(--u-tx2)!important}
html.vx body.ui2 #select .setup-tabs button[aria-pressed=true]{background:var(--u-tx)!important;color:var(--u-bg)!important}
html.vx body.ui2 #select .setup-ride{background:transparent!important;border:0!important;box-shadow:none!important;border-radius:10px!important}
html.vx body.ui2 #select .setup-ride:hover{background:rgba(255,255,255,.05)!important}
html.vx body.ui2 #select .setup-ride[aria-pressed=true]{background:rgba(255,208,46,.1)!important;box-shadow:inset 3px 0 0 var(--u-acc)!important}
html.vx body.ui2 #select footer{display:flex!important;align-items:center;gap:10px;box-sizing:border-box;max-width:100%;min-width:0;padding:10px 10px 10px 22px!important;background:var(--u-p)!important;border-radius:18px!important;box-shadow:inset 0 0 0 1px var(--u-ln)!important;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
html.vx body.ui2 #select footer .setup-stage-copy{flex:1;min-width:0;background:none!important;box-shadow:none!important;border:0!important;padding:0!important;margin:0!important}
html.vx body.ui2 #select footer .setup-stage-copy strong{display:block;font-size:22px;font-weight:800;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.vx body.ui2 #select footer .setup-stage-copy small{display:block;margin-top:4px;font-size:13px;color:var(--u-tx2)}
html.vx body.ui2 #select footer .btn{flex:none;width:auto!important;min-width:0!important;height:52px;margin:0!important;padding:0 22px!important;display:inline-flex;align-items:center;justify-content:center;font-size:15px!important;letter-spacing:.1em!important;grid-column:auto!important}
html.vx body.ui2 #select footer .btn[hidden]{display:none!important}
html.vx body.ui2 #select footer .btn.go{min-width:190px!important;font-size:18px!important}
html.vx body.ui2 #select #tracks{background:none!important;box-shadow:none!important;padding:0!important;gap:4px!important}
html.vx body.ui2 #select #tracks .card{display:grid!important;grid-template-columns:76px minmax(0,1fr)!important;align-items:center;gap:14px;padding:7px 10px 7px 7px!important;border:0!important;border-radius:12px!important;background:transparent!important;box-shadow:none!important;outline:none!important;transform:none!important;clip-path:none!important}
html.vx body.ui2 #select #tracks .card canvas{width:76px!important;height:46px!important;border-radius:8px!important;background:rgba(255,255,255,.04)!important}
html.vx body.ui2 #select #tracks .card b{font-size:16px!important;font-weight:700;color:var(--u-tx)}
html.vx body.ui2 #select #tracks .card span{display:flex!important;align-items:center;justify-content:space-between;font-size:13px!important;color:var(--u-tx2)!important}
html.vx body.ui2 #select #tracks .card:hover{background:rgba(255,255,255,.05)!important}
html.vx body.ui2 #select #tracks .card:focus-visible{box-shadow:0 0 0 2px var(--u-acc)!important}
html.vx body.ui2 #select header .btn,html.vx body.ui2 #select footer .btn:not(.go){background:var(--u-p)!important;box-shadow:inset 0 0 0 1px var(--u-ln2)!important;border:0!important;border-radius:12px!important;color:var(--u-tx)!important}
html.vx body.ui2 #select footer .btn.go{border-radius:12px!important;border:0!important}
html.vx body.ui2 #select #tracks .card[aria-pressed=true]{background:rgba(255,208,46,.12)!important;box-shadow:inset 3px 0 0 var(--u-acc)!important}
html.vx body.ui2 #select #tracks .card[aria-pressed=true] b{color:var(--u-acc)}
html.vx body.ui2 #select .setup-details{border-top:1px solid var(--u-ln)!important;color:var(--u-tx2)}
html.vx body.ui2 #select .btn:disabled{opacity:.5;cursor:not-allowed}
html.vx body.ui2 #select .setup-group{margin:14px 6px 6px;font-size:11px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--u-tx2)}
html.vx body.ui2 #select .setup-group:first-child{margin-top:4px}
html.vx body.ui2 #select .setup-rides{overflow:auto;scrollbar-width:thin}
html.vx body.ui2 #select .setup-ride.locked strong{color:var(--u-tx2)}
html.vx body.ui2 #select .setup-ride.locked small{color:var(--u-acc)!important}
html.vx body.ui2 #select .setup-ride.locked strong::after{content:"";display:inline-block;width:10px;height:12px;margin-left:8px;vertical-align:-1px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 12'%3E%3Cpath d='M2 5V3.5a3 3 0 016 0V5h1v7H1V5zm1.5 0h3V3.5a1.5 1.5 0 00-3 0z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 12'%3E%3Cpath d='M2 5V3.5a3 3 0 016 0V5h1v7H1V5zm1.5 0h3V3.5a1.5 1.5 0 00-3 0z'/%3E%3C/svg%3E") center/contain no-repeat}
html.vx body.ui2 #select .btn.go.buy:disabled{background:rgba(255,255,255,.08)!important;color:var(--u-tx2)!important;cursor:not-allowed}
/* ---------- track list fix + redesign ---------- */
html.vx body.ui2 #select #tracks .card[hidden],html.vx body.ui2 #select .setup-ride[hidden]{display:none!important}
html.vx body.ui2 #select header{align-items:center!important;padding-top:4px}
html.vx body.ui2 #select header h2{font-size:30px!important;font-weight:800;letter-spacing:0!important}
html.vx body.ui2 #select .setup-rail{padding:18px 12px 14px!important;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}
html.vx body.ui2 #select .setup-rail *{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}
html.vx body.ui2 #select ::-webkit-scrollbar{width:8px;background:transparent}
html.vx body.ui2 #select ::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16);border-radius:4px}
html.vx body.ui2 #select ::-webkit-scrollbar-track,html.vx body.ui2 #select ::-webkit-scrollbar-button{display:none;background:transparent}
html.vx body.ui2 #select .setup-title{padding:0 8px;font-size:20px!important;font-weight:800;text-transform:uppercase}
html.vx body.ui2 #select .setup-description{padding:0 8px;color:var(--u-tx2)!important}
html.vx body.ui2 #select #tracks .card{position:relative;margin:0 2px;transition:background .18s,transform .18s cubic-bezier(.2,.8,.2,1)!important}
html.vx body.ui2 #select #tracks .card:hover{transform:translateX(4px)!important}
html.vx body.ui2 #select #tracks .card canvas{transition:transform .25s cubic-bezier(.2,.8,.2,1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
html.vx body.ui2 #select #tracks .card:hover canvas,html.vx body.ui2 #select #tracks .card[aria-pressed=true] canvas{transform:scale(1.06)}
html.vx body.ui2 #select #tracks .card .medal{width:12px!important;height:12px!important}

/* ---------- animations ---------- */
@keyframes u2Up{from{opacity:0;transform:translateY(18px)}}
@keyframes u2Left{from{opacity:0;transform:translateX(-26px)}}
@keyframes u2Pop{from{opacity:0;transform:scale(.94)}}
@keyframes u2Fade{from{opacity:0}}
@keyframes u2Shine{0%{background-position:-160% 0}60%,100%{background-position:260% 0}}
@keyframes u2Pulse{0%,100%{box-shadow:0 0 0 0 rgba(255,208,46,.45)}50%{box-shadow:0 0 0 10px rgba(255,208,46,0)}}
@media (prefers-reduced-motion:no-preference){
 html.vx body.ui2:not(.calm) #menu:not([hidden]) .m-top{animation:u2Fade .5s both}
 html.vx body.ui2:not(.calm) #menu:not([hidden]) .m-tile{animation:u2Up .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 55ms + 80ms)}
 html.vx body.ui2:not(.calm) #menu:not([hidden]) .m-side > *{animation:u2Left .5s cubic-bezier(.2,.8,.2,1) both;animation-name:u2Fade}
 html.vx body.ui2:not(.calm) #select:not([hidden]) .setup-rail{animation:u2Left .45s cubic-bezier(.2,.8,.2,1) both}
 html.vx body.ui2:not(.calm) #select:not([hidden]) footer{animation:u2Up .45s .08s cubic-bezier(.2,.8,.2,1) both}
 html.vx body.ui2:not(.calm) #select:not([hidden]) #tracks .card:not([hidden]),html.vx body.ui2:not(.calm) #select:not([hidden]) .setup-ride{animation:u2Left .4s cubic-bezier(.2,.8,.2,1) both}
 html.vx body.ui2:not(.calm) #select #tracks .card:nth-child(2),html.vx body.ui2:not(.calm) #select .setup-ride:nth-child(3){animation-delay:.04s}
 html.vx body.ui2:not(.calm) #select #tracks .card:nth-child(3),html.vx body.ui2:not(.calm) #select .setup-ride:nth-child(4){animation-delay:.08s}
 html.vx body.ui2:not(.calm) #select #tracks .card:nth-child(4),html.vx body.ui2:not(.calm) #select .setup-ride:nth-child(5){animation-delay:.12s}
 html.vx body.ui2:not(.calm) #select #tracks .card:nth-child(5),html.vx body.ui2:not(.calm) #select .setup-ride:nth-child(6){animation-delay:.16s}
 html.vx body.ui2:not(.calm) #select #tracks .card:nth-child(n+6),html.vx body.ui2:not(.calm) #select .setup-ride:nth-child(n+7){animation-delay:.2s}
 html.vx body.ui2:not(.calm) .ui2-card,html.vx body.ui2:not(.calm) #pause:not([hidden]) .pause-panel{animation:u2Pop .32s cubic-bezier(.2,.9,.3,1.1) both}
 html.vx body.ui2:not(.calm) #pause:not([hidden]) .btn,html.vx body.ui2:not(.calm) #results:not([hidden]) .btn{animation:u2Up .4s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 45ms + 90ms)}
 html.vx body.ui2:not(.calm) .s-body > .cols > :not([hidden]){animation:u2Fade .25s both}
 html.vx body.ui2 .m-tile.main::before,html.vx body.ui2 #select footer .btn.go:not(:disabled)::before{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.45) 50%,transparent 65%) no-repeat;background-size:60% 100%;animation:u2Shine 3.6s ease-in-out infinite;pointer-events:none}
 html.vx body.ui2 #select footer .btn.go:not(:disabled){position:relative;overflow:hidden;animation:u2Pulse 2.4s ease-in-out infinite}
}
html.vx body.ui2 .m-tile:active,html.vx body.ui2 .btn:active,html.vx body.ui2 .m-link:active{transform:scale(.97)!important;transition-duration:.06s!important}

/* ---------- menu: Race large on the left, the other modes in a 4 x 2 grid ---------- */
html.vx body.ui2 .m-top{flex-wrap:wrap}
html.vx body.ui2 .m-tiles{display:grid!important;grid-template-columns:minmax(240px,1.35fr) repeat(4,minmax(0,1fr))!important;grid-auto-rows:auto;gap:10px!important;overflow:visible!important;padding:0!important;margin:0!important}
html.vx body.ui2 .m-tile{min-height:0!important;height:auto;padding:14px 16px 14px 60px!important;justify-content:center!important;display:flex!important}
html.vx body.ui2 .m-tile .ui2-ico{left:16px!important;top:50%!important;width:28px!important;height:28px!important;transform:translateY(-50%)}
html.vx body.ui2 .m-tile b{font-size:clamp(16px,1.25vw,20px)!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:4px}
html.vx body.ui2 .m-tile small{margin-top:4px!important;font-size:12.5px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.vx body.ui2 .m-tile .tag{top:10px!important;right:10px!important;padding:3px 6px!important;font-size:9px!important}
html.vx body.ui2 .m-tile:not(.main):has(.tag:not(:empty)) b{padding-right:52px}
html.vx body.ui2 .m-tile.main{grid-row:1 / 3;padding:20px 22px!important;justify-content:flex-end!important;min-height:clamp(150px,22vh,200px)!important}
html.vx body.ui2 .m-tile.main .ui2-ico{left:22px!important;top:20px!important;transform:none!important;width:30px!important;height:30px!important}
html.vx body.ui2 .m-tile.main b{font-size:clamp(34px,3vw,48px)!important;white-space:normal}
html.vx body.ui2 .m-tile.main small{white-space:normal;font-size:14px!important}
html.vx body.ui2 .m-tile.main .tag{top:18px!important;right:18px!important}
html.vx body.ui2 .m-tile.friend .ui2-ico{color:#7fd8ff}
html.vx body.ui2 .m-tile .tag:empty{display:none}
@media (max-width:1100px){html.vx body.ui2 .m-tiles{grid-template-columns:minmax(200px,1.2fr) repeat(2,minmax(0,1fr))!important}html.vx body.ui2 .m-tile.main{grid-row:1 / 5}}
@media (max-width:700px){html.vx body.ui2 .m-tiles{grid-template-columns:1fr 1fr!important}html.vx body.ui2 .m-tile.main{grid-row:auto;grid-column:1 / -1;min-height:110px!important}}
/* ---------- motion for everything you can press ---------- */
html.vx body.ui2 button,html.vx body.ui2 .btn,html.vx body.ui2 [role=button],html.vx body.ui2 select,html.vx body.ui2 input,html.vx body.ui2 a{transition:transform .18s cubic-bezier(.2,.8,.2,1),background-color .18s,border-color .18s,color .18s,box-shadow .2s,filter .18s}
html.vx body.ui2 button:not(:disabled):hover,html.vx body.ui2 .btn:not(:disabled):hover{filter:brightness(1.12)}
html.vx body.ui2 .m-tile:hover,html.vx body.ui2 .m-link:hover,html.vx body.ui2 #results .btn:not(:disabled):hover,html.vx body.ui2 #settings button:not(:disabled):hover,html.vx body.ui2 #duel button:not(:disabled):hover,html.vx body.ui2 #select footer .btn:not(:disabled):hover,html.vx body.ui2 #select header .btn:hover{transform:translateY(-2px)}
html.vx body.ui2 .m-tile:hover{box-shadow:0 14px 34px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.12)}
html.vx body.ui2 .m-tile:hover .ui2-ico{transform:scale(1.18) rotate(-6deg);color:var(--u-acc)}
html.vx body.ui2 .m-tile.main:hover .ui2-ico{color:inherit;transform:scale(1.12) rotate(-8deg)}
html.vx body.ui2 .m-tile .ui2-ico{transition:transform .3s cubic-bezier(.3,1.6,.5,1),color .2s}
html.vx body.ui2 .m-link:hover .ui2-ico{transform:rotate(-12deg) scale(1.1)}
html.vx body.ui2 .m-link .ui2-ico{transition:transform .25s cubic-bezier(.3,1.6,.5,1)}
html.vx body.ui2 .setup-ride:hover{transform:translateX(4px)}
html.vx body.ui2 .setup-ride{transition:transform .18s cubic-bezier(.2,.8,.2,1),background .18s!important}
html.vx body.ui2 button:focus-visible,html.vx body.ui2 .btn:focus-visible,html.vx body.ui2 input:focus-visible,html.vx body.ui2 select:focus-visible{outline:2px solid var(--u-acc)!important;outline-offset:2px;box-shadow:0 0 0 6px rgba(255,208,46,.15)}
html.vx body.ui2 input[type=text]:focus,html.vx body.ui2 input:not([type]):focus{box-shadow:0 0 0 4px rgba(255,208,46,.18)}
html.vx body.ui2 input[type=range]{accent-color:var(--u-acc)}
html.vx body.ui2 input[type=range]:active{transform:scaleY(1.15)}
html.vx body.ui2 [aria-pressed=true],html.vx body.ui2 [aria-selected=true]{animation:u2Sel .32s cubic-bezier(.3,1.5,.5,1)}
@keyframes u2Sel{40%{transform:scale(1.04)}}
html.vx body.ui2 .u2-rip{position:absolute;border-radius:50%;pointer-events:none;background:currentColor;opacity:.22;transform:scale(0);animation:u2Rip .55s ease-out forwards}
@keyframes u2Rip{to{transform:scale(1);opacity:0}}
html.vx body.ui2 .vx-coins.bump{animation:u2Coin .6s cubic-bezier(.3,1.6,.5,1)}
@keyframes u2Coin{30%{transform:scale(1.25);color:var(--u-acc)}}
@media (prefers-reduced-motion:reduce){html.vx body.ui2 *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
/* ---------- pause ---------- */
html.vx body.ui2 #pause .pause-panel{display:grid!important;grid-template-columns:minmax(380px,1fr) minmax(250px,300px);gap:24px;width:min(820px,calc(100vw - 32px))!important;max-height:calc(100vh - 32px);overflow:auto;padding:30px!important;background:linear-gradient(160deg,rgba(32,35,48,.96),rgba(16,18,26,.96))!important}
html.vx body.ui2 #pause .pause-panel.no-ghosts{grid-template-columns:1fr}
html.vx body.ui2 #pause .pause-actions{display:block!important;width:auto!important;min-width:0}
html.vx body.ui2 #pause h2::after,html.vx body.ui2 #pause h2::before{display:none!important}
html.vx body.ui2 .p-head small{display:block;font-size:12px;font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:var(--u-acc)}
html.vx body.ui2 .p-head h2{margin:6px 0 12px!important;font-size:34px!important;font-weight:800;text-transform:none!important;letter-spacing:-.01em!important}
html.vx body.ui2 .p-meta{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:22px}
html.vx body.ui2 .p-meta span{padding:6px 11px;border-radius:20px;background:rgba(255,255,255,.07);font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--u-tx2)}
html.vx body.ui2 .p-meta span:first-child{background:rgba(255,208,46,.14);color:var(--u-acc)}
html.vx body.ui2 #pause .btn{position:relative;display:flex!important;align-items:center;gap:12px}
html.vx body.ui2 #pause .btn .ui2-ico{width:22px;height:22px;flex:none}
html.vx body.ui2 #pause .btn kbd{margin-left:auto;padding:3px 8px;border-radius:6px;background:rgba(0,0,0,.18);font:inherit;font-size:11px;letter-spacing:.1em;opacity:.75}
html.vx body.ui2 #pause .btn.go{height:66px;padding:0 22px!important;font-size:20px!important;margin-bottom:10px!important}
html.vx body.ui2 #pause .btn.go .ui2-ico svg{fill:currentColor;stroke:none}
html.vx body.ui2 .p-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
html.vx body.ui2 .p-grid .btn{flex-direction:column;align-items:flex-start!important;justify-content:space-between;gap:16px!important;height:96px;padding:16px!important;transition:background .18s,transform .18s cubic-bezier(.2,.8,.2,1)!important}
html.vx body.ui2 .p-grid .btn:hover{transform:translateY(-3px)!important}
html.vx body.ui2 .p-grid .btn .ui2-ico{color:var(--u-tx2);transition:color .18s}
html.vx body.ui2 .p-grid .btn:hover .ui2-ico{color:var(--u-acc)}
html.vx body.ui2 .p-grid .btn kbd{position:absolute;right:12px;top:12px}
html.vx body.ui2 #pause .btn[hidden]{display:none!important}
html.vx body.ui2 #pause .pause-ghosts{align-self:start;min-width:0;margin:0!important;padding:18px!important;border-radius:14px;background:rgba(255,255,255,.04)!important;border:1px solid rgba(255,255,255,.08)!important}
html.vx body.ui2 #pause .pause-ghosts h2,html.vx body.ui2 #pause .pause-ghosts h3{margin:0 0 12px!important;font-size:13px!important;letter-spacing:.2em!important;color:var(--u-acc)!important;text-transform:uppercase}
html.vx body.ui2 #pause .pause-ghosts button{padding:7px 10px!important;font-size:12px!important}
html.vx body.ui2 #pause .pause-ghosts [hidden]{display:none!important}
html.vx body.ui2 #pause .p-grid .btn{min-width:0;overflow:hidden}
html.vx body.ui2 #pause .p-grid .btn span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
html.vx body.ui2 #pause .btn.go kbd{flex:none}
@media (max-width:760px){html.vx body.ui2 #pause .pause-panel{grid-template-columns:1fr}}
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

/* ---------- main menu ---------- */
const menu = $('menu');
const find = a => menu.querySelector(`.btn[data-a="${a}"]`);
function tile(cls, icon, title, sub, onpick, tag) {
  const b = el('button', 'm-tile ' + cls, `<span class="ui2-ico">${ICON[icon]}</span>${tag ? `<span class="tag">${tag}</span>` : ''}<b></b><small></small>`);
  b.type = 'button'; b.querySelector('b').textContent = title; b.querySelector('small').textContent = sub;
  b.onclick = onpick; return b;
}
const top = el('div', 'm-top', '<div class="m-brand"><b>Vergent<i>X</i></b><small>Apex Riot</small></div>');
const games = el('button', 'm-link', `<span class="ui2-ico" style="width:16px;height:16px">${ICON.back}</span><span>All games</span>`);
games.type = 'button'; games.onclick = () => find('all')?.click();
const link = (icon, label, fn) => { const b = el('button', 'm-link', `<span class="ui2-ico" style="width:16px;height:16px">${ICON[icon]}</span><span>${label}</span>`); b.type = 'button'; b.onclick = fn; return b; };
top.append(link('garage', 'Garage', () => (VX.garage ? VX.garage.open() : find('race')?.click())), link('settings', 'Settings', () => find('settings')?.click()), games);
const tiles = el('div', 'm-tiles');
const modes = VX.modes || [{ id: 'race', name: 'Race', sub: '3 laps against 5 rivals.', base: 'race', icon: 'flag', main: true }, { id: 'trial', name: 'Time trial', sub: 'Chase your ghost.', base: 'trial', icon: 'timer' }];
const start = m => VX.playMode ? VX.playMode(m.id) : find(m.base)?.click();
modes.forEach((m, i) => { const b = tile(m.main ? 'main' : '', m.icon in ICON ? m.icon : 'flag', m.name, m.sub, () => start(m), m.main ? 'Earn coins' : m.id === 'drift' ? 'Coins' : m.id === 'elim' || m.id === 'pro' ? 'Hard' : ''); b.style.setProperty('--i', i); tiles.append(b);
  if (i === 0) { const d = tile('friend', 'duel', 'Race a friend', 'Share a code and race head to head.', () => VX.duel ? VX.duel.open() : UI.toast('Friend races are loading. Try again in a moment.'), 'Online'); d.style.setProperty('--i', 1); tiles.append(d); } });
[...tiles.children].forEach((b, i) => b.style.setProperty('--i', i));
const side = el('div', 'm-side');
const ride = el('div', 'm-ride', '<small>Your ride</small><b></b><p></p>');
side.append(ride);
menu.prepend(top);
menu.append(side, tiles);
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
  meta.innerHTML = ''; for (const s of [m ? m.name : (G.mode === 'race' ? 'Race' : 'Time trial'), G.trk ? G.trk.def.name : '', v ? v.name : '']) if (s) meta.append(el('span', '', s.replace(/[<>&]/g, '')));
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

/* press ripple on anything clickable, and a bounce when coins change */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  addEventListener('pointerdown', e => {
    const el = e.target.closest?.('button, .btn, .m-tile, .m-link, #tracks .card, .setup-ride, [role=button]');
    if (!el || el.disabled || document.body.classList.contains('calm')) return;
    const r = el.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2, s = document.createElement('span');
    s.className = 'u2-rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.overflow = 'hidden'; el.append(s); setTimeout(() => s.remove(), 600);
  }, true);
  let last = null;
  setInterval(() => { const c = VX.Prog?.coins; if (c == null) return; if (last != null && c !== last) document.querySelectorAll('.vx-coins').forEach(x => { x.classList.remove('bump'); void x.offsetWidth; x.classList.add('bump'); }); last = c; }, 400);
})();

/* every pop-up message clears itself within 5 seconds */
(() => { const t = UI.toast; if (t) UI.toast = function (msg, dur) { return t.call(this, msg); };
  const m = UI.msg; if (m) UI.msg = function (big, sub, cls, dur) { return m.call(this, big, sub, cls, dur == null ? dur : Math.min(dur, 5)); }; })(); // game timers count seconds