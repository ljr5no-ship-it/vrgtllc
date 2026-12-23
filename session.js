'use strict';
// For a few hours sign-ins were kept under another name; put them back so nobody has to sign in twice.
try { const v = localStorage.getItem('vx-auth'), k = 'sb-nduqwzfszygscsdmkxlp-auth-token'; if (v) { localStorage.setItem(k, v); localStorage.removeItem('vx-auth'); } } catch (e) { /* storage is off */ }

/* VergentX accounts, shared by every page: sign-in, who is online, friends, chat, announcements and your look.
   Uses the same backend as the VergentGames community site, so one account works on both.
   The key below is the public browser key; what each person may read or change is enforced by the database's own rules. */
const Site = (() => {
  const URL_ = 'https://nduqwzfszygscsdmkxlp.supabase.co', KEY = 'sb_publishable_s26i_co_VWYz01Exw1J2lg_nodyE_Wo';
  const ADMIN = 'kryzixs'; // this account's announcements reach everyone; only its owner can change them
  const DOING = { home: 'In the lobby', race: 'Racing in Apex Riot', gtk: 'Cruising in GTK', shooter: 'Playing Hypershot', watch: 'Watching YouTube' };
  const script = document.currentScript, page = script.dataset.page === 'race' && new URLSearchParams(location.search).has('gtk') ? 'gtk' : script.dataset.page, gated = page !== 'home';
  let db = null;
  try { db = window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); } catch (e) { /* the library was blocked */ }

  const people = new Map(), watchers = new Set(), userFns = new Set();
  let user = null, me = null, channel = null, channelFor, online = [], live = false, extra = {};

  const need = () => { if (!db) throw new Error('The sign-in service could not be loaded. Check your connection and reload.'); };
  const tell = () => { for (const f of watchers) f(online, live); };
  const ok = async q => { const { data, error } = await q; if (error) throw new Error(friendly(error)); return data; };

  /* ---------- profiles ---------- */
  const COLS = 'id,username,display_name,avatar_url,is_guest,status';
  async function names(ids) {
    const want = user ? [...new Set(ids)].filter(id => id && !people.has(id)) : [];
    for (let i = 0; i < want.length; i += 150) { const data = await ok(db.from('profiles').select(COLS).in('id', want.slice(i, i + 150))); for (const p of data || []) people.set(p.id, p); }
  }
  const nameOf = p => p ? p.display_name || p.username : 'Player';
  async function byName(name) {
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return null;
    const rows = await ok(db.from('profiles').select(COLS).ilike('username', name.replace(/_/g, '\\_')).limit(2));
    const p = (rows || []).find(r => r.username.toLowerCase() === name.toLowerCase()); if (p) people.set(p.id, p); return p || null;
  }

  /* ---------- presence: one shared channel, also tells others which race room you are in ---------- */
  async function sync(ch) {
    const state = ch.presenceState(), ids = Object.keys(state);
    try { await names(ids); } catch (e) { /* show them without a name */ }
    if (ch !== channel) return;
    online = ids.map(id => {
      const p = people.get(id), metas = state[id], m = metas[metas.length - 1] || {}, at = metas.map(x => x.page).filter(k => Object.hasOwn(DOING, k)).pop();
      return { id, name: nameOf(p), avatar: p && p.avatar_url || '', guest: !!(p && p.is_guest), me: !!user && id === user.id, page: at || '', active: metas.some(x => x.on === 1) ? true : metas.some(x => x.on === 0) ? false : null, room: typeof m.room === 'string' ? m.room.slice(0, 12) : '', doing: at ? DOING[at] : 'On VergentGames' };
    }).sort((a, b) => b.me - a.me || a.guest - b.guest || a.name.localeCompare(b.name));
    live = true; tell();
  }
  function connect() {
    const who = user ? user.id : null;
    if (!db || (channel && channelFor === who)) return;
    if (channel) db.removeChannel(channel);
    channelFor = who; live = false; online = [];
    const ch = channel = db.channel('vg-presence', who ? { config: { presence: { key: who } } } : undefined);
    ch.on('presence', { event: 'sync' }, () => { sync(ch); }).subscribe(status => {
      if (ch !== channel) return;
      if (status === 'SUBSCRIBED') { if (who) mark(); } else { live = false; tell(); }
    });
  }

  /* ---------- in the tab, or only open somewhere ---------- */
  const here = () => document.visibilityState === 'visible' && document.hasFocus();
  let told = null, hereTimer = 0;
  const mark = () => { if (channel && user) { told = here(); channel.track({ at: Date.now(), page, on: told ? 1 : 0, ...extra }); } };
  /** Focus flickers when a frame or a dialog takes it, so wait a moment before telling anyone. */
  const look = () => { clearTimeout(hereTimer); hereTimer = setTimeout(() => { if (told !== null && here() !== told) mark(); }, 1200); };
  for (const e of ['focus', 'blur', 'pageshow']) addEventListener(e, look); document.addEventListener('visibilitychange', look);

  /* ---------- sign-in ---------- */
  const BANNED = 'This account has been banned.', NO_SETUP = 'The database setup for this has not been run yet.';
  const email = name => name.toLowerCase() + '@vergent.local';
  function friendly(error) {
    const m = error && error.message || '';
    if (/invalid login/i.test(m)) return 'Wrong username or password.';
    if (/banned/i.test(m)) return BANNED;
    if (/could not find the function|PGRST202/i.test(m + (error && error.code || ''))) return NO_SETUP;
    if (/already registered/i.test(m)) return 'That username is taken.';
    if (/rate.?limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.';
    if (/fetch|network|timeout/i.test(m)) return 'The server could not be reached. Check your connection.';
    if (/row-level|permission/i.test(m)) return 'You are not allowed to do that.';
    return m || 'Something went wrong. Try again.';
  }
  const run = async job => { need(); const { data, error } = await job(); if (error) throw new Error(friendly(error)); return data; };

  /** Pages other than the sign-in page need a real account: anyone else is sent there and comes back after. */
  function gate(u) {
    if (!gated) return true;
    if (u && !u.is_anonymous) { document.documentElement.classList.remove('vx-wait'); return true; }
    location.replace('index.html?v=20261226a&next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search + location.hash));
    return false;
  }
  if (gated && !db) { document.documentElement.classList.remove('vx-wait'); addEventListener('DOMContentLoaded', () => { document.body.innerHTML = '<p style="font:600 20px/1.5 sans-serif;color:#fff;padding:40px;max-width:36em">VergentX needs its account service, which could not be loaded. Check your connection, then reload.</p>'; }); }

  /* ---------- your account's standing: a ban signs you out, and coins from the admin are paid in on whichever page is open ---------- */
  const Status = {
    timer: 0, busy: false, again: false,
    async check() {
      clearTimeout(this.timer); if (!user) return; this.timer = setTimeout(() => this.check(), 45000); if (this.busy) { this.again = true; return; } this.busy = true;
      try {
        const who = user.id, s = await ok(db.rpc('vx_my_status')); if (!s || !user || user.id !== who) return;
        if (s.banned) { try { sessionStorage.setItem('vx.why', BANNED); } catch (e) { /* storage off */ } await db.auth.signOut({ scope: 'local' }); return; }
        if (+s.coins > 0) {
          if (page === 'race' && !(window.VX && VX.Prog && VX.Prog.gift)) { clearTimeout(this.timer); this.timer = setTimeout(() => this.check(), 1500); return; } // the game is still loading
          localStorage.setItem('vx.test', '1'); localStorage.removeItem('vx.test'); // nowhere to keep them: leave them waiting
          const n = Number(await ok(db.rpc('vx_claim_coins'))); if (n > 0) this.pay(n);
        }
      } catch (e) { /* not set up yet, or offline: try again later */ } finally { this.busy = false; if (this.again) { this.again = false; this.check(); } }
    },
    /** Adds coins to the Apex Riot wallet, from any page. */
    pay(n, why = 'A gift from the admin') {
      if (window.VX && VX.Prog && VX.Prog.gift) { VX.Prog.gift(n, why); return; }
      let p = null; try { p = JSON.parse(localStorage.getItem('vx.prog2')); } catch (e) { /* unreadable: start again */ } if (!p || typeof p !== 'object') p = {};
      p.coins = Math.max(0, +p.coins || 0) + n; p._t = Date.now(); localStorage.setItem('vx.prog2', JSON.stringify(p)); dispatchEvent(new Event('vx-coins')); Sync.changed();
      const t = document.createElement('div'); t.setAttribute('role', 'status'); t.textContent = '+' + n.toLocaleString('en') + ' coins. ' + why;
      t.style.cssText = 'position:fixed;z-index:2147483000;left:50%;top:84px;transform:translateX(-50%);max-width:calc(100vw - 24px);padding:14px 24px;background:#0d1016f2;border-left:4px solid #e8b64c;color:#f0c766;font:600 20px/1.3 "Segoe UI",Roboto,system-ui,sans-serif;pointer-events:none;transition:opacity .3s';
      document.body.append(t); setTimeout(() => { t.style.opacity = 0; }, 4600); setTimeout(() => t.remove(), 5000);
    },
    /** The admin's page tells the player's open pages to look now instead of at the next check. */
    nudge(id) { if (user && id === user.id) this.check(); else if (Notice.ch) Notice.ch.send({ type: 'broadcast', event: 'coins', payload: { to: id } }); }
  };

  /* ---------- time played: only seconds in front of the player count ----------
     Every 10 minutes pays coins, a little more each time that day, and the total has its own milestones. */
  const Play = (() => {
    const K = 'vx.play', EACH = 600, HOURS = [[1, 1000], [3, 2500], [5, 4000], [10, 8000], [25, 20000], [50, 40000], [100, 100000]]; let seen = Date.now(), n = 0;
    for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(e, () => { seen = Date.now(); }, { passive: true, capture: true });
    const read = () => { let o = null; try { o = JSON.parse(localStorage.getItem(K)); } catch (e) { /* storage off */ } return { t: 0, m: 0, d: '', s: 0, ...(o && typeof o === 'object' ? o : {}) }; }, bonus = k => Math.min(1000, 250 + 100 * (k - 1));
    /** Pads are not in the events above, and a game in a frame keeps its events to itself. */
    const busy = () => { if (document.activeElement && document.activeElement.tagName === 'IFRAME') return true; try { for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g && (g.buttons.some(b => b.pressed) || g.axes.some(a => Math.abs(a) > 0.4))) seen = Date.now(); } catch (e) { /* not allowed */ } return Date.now() - seen < 120000; };
    const text = s => { const m = Math.floor(s / 60), h = Math.floor(m / 60); return h ? h + ' h ' + m % 60 + ' min' : m + ' min'; };
    setInterval(() => {
      if (!user || !here() || !busy()) return; const o = read(), day = new Date().toISOString().slice(0, 10); if (o.d !== day) { o.d = day; o.s = 0; } o.t++; o.s++;
      const hit = o.s % EACH === 0 ? bonus(o.s / EACH) : 0, goal = HOURS.find(([h]) => h > o.m && o.t >= h * 3600); if (goal) o.m = goal[0];
      try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { return; } // nowhere to count it, so nothing to pay
      if (goal) Status.pay(goal[1] + hit, goal[0] + (goal[0] === 1 ? ' hour played' : ' hours played')); else if (hit) Status.pay(hit, 'Play bonus: ' + text(o.s) + ' today'); if (++n % 60 === 0) { Sync.changed(); dispatchEvent(new Event('vx-play')); }
    }, 1000);
    return { get seconds() { return read().t; }, text: () => text(read().t), /** What the next 10 minutes pay, and how far off that is. */ next() { const o = read(), s = o.d === new Date().toISOString().slice(0, 10) ? o.s : 0; return { coins: bonus(Math.floor(s / EACH) + 1), mins: Math.ceil((EACH - s % EACH) / 60) }; }, HOURS };
  })();

  /** True when the admin has unlocked everything for this account. Remembered here, so it also works offline. */
  let full = false;
  async function checkFull() {
    if (!user) { full = false; return; } const id = user.id, was = full; try { full = localStorage.getItem('vx.full') === id; } catch (e) { /* storage off */ }
    try { const s = await Board.granted(); if (!user || user.id !== id) return; full = s.has(Board.short(id)); if (full) localStorage.setItem('vx.full', id); else localStorage.removeItem('vx.full'); } catch (e) { /* offline: keep what we knew */ }
    if (was !== full) { try { if (window.VX && VX.Prog && VX.Prog.refresh) VX.Prog.refresh(); } catch (e) { console.error(e); } dispatchEvent(new Event('vx-coins')); }
  }
  let lastId, started = false;
  function start() {
    if (started || !db) return; started = true;
    db.auth.onAuthStateChange((event, session) => setTimeout(async () => { // the library asks for no calls inside this callback
      let next = session ? session.user : null;
      if (next && next.is_anonymous) { await db.auth.signOut({ scope: 'local' }).catch(() => {}); next = null; } // guests must now make an account
      if (!gate(next)) return;
      const id = next ? next.id : null; user = next; if (id === lastId) return; lastId = id; me = null;
      if (id) { try { await Promise.all([names([id]), checkFull()]); me = people.get(id) || null; } catch (e) { /* keep going */ } }
      connect(); Social.reset(); Notice.check();
      for (const f of userFns) f(next);
      Status.check();
    }, 0));
  }

  /* ---------- friends ---------- */
  const Social = {
    list: [], fns: new Set(), ch: null, dmFns: new Set(),
    reset() {
      if (this.ch) { db.removeChannel(this.ch); this.ch = null; } this.list = [];
      if (!user) return this.tell();
      this.ch = db.channel('vx-mine-' + user.id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => this.load())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'recipient_id=eq.' + user.id }, async e => { const m = e.new; try { await names([m.author_id]); } catch (x) { /* nameless */ } for (const f of this.dmFns) f(m); })
        .subscribe();
      this.load();
    },
    async load() {
      if (!user) return;
      try { const rows = await ok(db.from('friendships').select('id,requester_id,addressee_id,status,created_at')); await names(rows.flatMap(r => [r.requester_id, r.addressee_id]));
        this.list = rows.map(r => { const other = r.requester_id === user.id ? r.addressee_id : r.requester_id, p = people.get(other); return { id: r.id, user: other, name: nameOf(p), avatar: p && p.avatar_url || '', state: r.status === 'accepted' ? 'friend' : r.requester_id === user.id ? 'sent' : 'asked' }; }).sort((a, b) => a.name.localeCompare(b.name));
      } catch (e) { /* keep the old list */ }
      this.tell();
    },
    tell() { for (const f of this.fns) f(this.list); }
  };

  /* ---------- chat: the shared lobby room, and private messages between friends ---------- */
  const Chat = {
    room: null,
    async lobby() {
      if (this.room) return this.room;
      const rows = await ok(db.from('rooms').select('id,name,is_private').eq('is_private', false).order('created_at', { ascending: true }).limit(20));
      const r = (rows || []).find(x => /lobby/i.test(x.name)) || (rows || [])[0]; if (!r) throw new Error('There is no public chat room yet.'); return this.room = r;
    },
    async history(q) {
      let s = db.from('messages').select('id,author_id,recipient_id,room_id,body,created_at,deleted_at').order('created_at', { ascending: false }).limit(60);
      s = q.room ? s.eq('room_id', q.room) : s.is('room_id', null).or(`and(author_id.eq.${user.id},recipient_id.eq.${q.dm}),and(author_id.eq.${q.dm},recipient_id.eq.${user.id})`);
      const rows = (await ok(s)).reverse(); await names(rows.map(m => m.author_id)); return rows;
    },
    listen(q, fn) {
      const ch = db.channel('vx-chat-' + (q.room || q.dm) + '-' + Math.random().toString(36).slice(2, 8));
      if (q.room) ch.on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: 'room_id=eq.' + q.room }, async e => { const m = e.new; if (!m || !m.id) return; try { await names([m.author_id]); } catch (x) { /* nameless */ } fn(m, e.eventType); });
      else ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'author_id=eq.' + user.id }, e => { if (e.new.recipient_id === q.dm) fn(e.new, 'INSERT'); });
      ch.subscribe(); const mine = m => { if (!q.room && m.author_id === q.dm) fn(m, 'INSERT'); }; Social.dmFns.add(mine);
      return () => { db.removeChannel(ch); Social.dmFns.delete(mine); };
    },
    send(q, body) {
      body = String(body).trim().slice(0, 500); if (!body) return Promise.resolve();
      return ok(db.from('messages').insert(q.room ? { room_id: q.room, body } : { recipient_id: q.dm, body })).catch(e => { if (/rate_limited/.test(e.message)) throw new Error('Slow down a little.'); throw e; });
    }
  };

  /* ---------- announcements: kept in the admin account's own profile, which only its owner can change ----------
     A quick one is wiped from there a few seconds after it is posted; its number starts with 0.
     A saved one stays, and shows on every page load, until it is cleared. */
  const Notice = {
    text: '', revision: '', admin: null, timer: 0, ch: null, fns: new Set(), seen: new Set(), wipeT: 0, MARK: '\u{1F4E2} ',
    async check() {
      if (!user) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.check(), 45000);
      try { const p = this.admin ? await ok(db.from('profiles').select('id,username,about').eq('id', this.admin.id).maybeSingle()) : await byName(ADMIN).then(r => r && ok(db.from('profiles').select('id,username,about').eq('id', r.id).maybeSingle()));
        if (!p || p.username.toLowerCase() !== ADMIN) return;
        this.admin = p;
        const encoded = (p.about || '').startsWith('📢') ? p.about.slice(2).trim() : '';
        const fresh = /^\[([a-z0-9]+)\] ([\s\S]*)$/.exec(encoded);
        const text = fresh ? fresh[2] : encoded;
        const revision = fresh ? fresh[1] : text;
        if (revision !== this.revision) {
          const quick = text && revision[0] === '0', old = quick && Date.now() - parseInt(revision, 36) > 60000; // never wiped, because the admin closed the page
          this.revision = revision; this.text = quick ? '' : text;
          for (const fn of this.fns) fn(this.text);
          if (old) { if (Site.isAdmin) this.wipe(p.about); }
          else if (!text || !this.seen.has(revision)) show(text, revision); // a saved one that comes back after a quick one is not shown twice
          this.seen.add(revision);
        }
      } catch (e) { /* try again later */ }
      if (!this.ch) { this.ch = db.channel('vx-announce'); this.ch.on('broadcast', { event: 'ping' }, () => setTimeout(() => this.check(), 300)).on('broadcast', { event: 'coins' }, e => { if (user && e.payload && e.payload.to === user.id) { Status.check(); checkFull(); } }).subscribe(); }
    },
    async post(text, keep = true) {
      if (!Site.isAdmin) throw new Error('Only the admin can post announcements.');
      text = String(text).trim().slice(0, 290); clearTimeout(this.wipeT);
      const about = text ? this.MARK + '[' + (keep ? '' : '0') + Date.now().toString(36) + '] ' + text : '';
      if (text && !keep) { const r = await ok(db.from('profiles').select('about').eq('id', user.id).single()), was = r.about || ''; if (!/^\S+ \[0/.test(was)) localStorage.setItem('vx.notice.keep', was); } else localStorage.removeItem('vx.notice.keep'); // a saved one goes back up afterwards
      await ok(db.from('profiles').update({ about }).eq('id', user.id).select('id').single());
      if (text && !keep) this.wipeT = setTimeout(() => this.wipe(about), 6000);
      if (this.ch) this.ch.send({ type: 'broadcast', event: 'ping', payload: {} }); await this.check();
    },
    /** Delete a quick announcement, unless something newer has replaced it. */
    async wipe(about, tries = 5) {
      try { await ok(db.from('profiles').update({ about: localStorage.getItem('vx.notice.keep') || '' }).eq('id', user.id).eq('about', about).select('id')); localStorage.removeItem('vx.notice.keep'); }
      catch (e) { if (tries > 1) this.wipeT = setTimeout(() => this.wipe(about, tries - 1), 3000); }
    }
  };
  function show(text, revision) {
    // a saved announcement shows on every page load; dismissing it only hides it on this page
    let bar = document.getElementById('vx-notice');
    if (!text) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'vx-notice'; bar.setAttribute('role', 'status');
      bar.innerHTML = '<b>Announcement</b><p></p><button type="button" aria-label="Dismiss announcement">OK</button>';
      const css = document.createElement('style'); css.textContent = '#vx-notice{position:fixed;z-index:2147483000;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);width:min(560px,calc(100vw - 24px));display:grid;grid-template-columns:1fr auto;gap:1px 16px;align-items:center;padding:12px 12px 12px 18px;background:#0d0e11;border:1px solid #4c515d;border-left:4px solid #2b8cff;border-radius:2px;color:#f6f3e8;font:400 15px/1.45 "Segoe UI",Roboto,system-ui,sans-serif;animation:vxdrop .2s ease-out}#vx-notice[hidden]{display:none}#vx-notice b{color:#8fc4ff;font-size:13px;font-weight:700}#vx-notice p{grid-column:1;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}#vx-notice button{grid-row:1/3;grid-column:2;min-height:36px;padding:0 14px;border:1px solid #4c515d;border-radius:2px;background:#272a31;color:inherit;font:inherit;font-weight:550;cursor:pointer}#vx-notice button:hover{background:#363a44}@keyframes vxdrop{from{opacity:0}}#vx-notice.vx-out{opacity:0;transition:opacity .3s}';
      document.head.append(css); const lobbyHeader = page === 'home' && document.querySelector('#lobby .top'); if (lobbyHeader) lobbyHeader.after(bar); else document.body.append(bar);
      bar.querySelector('button').onclick = () => { bar.hidden = true; try { localStorage.setItem('vx.notice.seen', bar.dataset.t); } catch (e) { /* storage off */ } };
    }
    bar.dataset.t = revision; bar.querySelector('p').textContent = text; bar.hidden = false; bar.classList.remove('vx-out');
    // slide in, stay a few seconds, slide away; a new announcement brings it back
    clearTimeout(bar._t); clearTimeout(bar._h); bar._t = setTimeout(() => { bar.classList.add('vx-out'); bar._h = setTimeout(() => { bar.hidden = true; bar.classList.remove('vx-out'); bar.querySelector('p').textContent = ''; }, 420); }, 5000);
  }

  /* ---------- your look: an avatar picture, and rider and car colours the games read ---------- */
  const portraitBase = new URL('models/', document.currentScript?.src || location.href);
  const Look = {
    PORTRAITS: ['#c59370', '#a76748', '#7a452f', '#543125'],
    portraitUrl(L) { return new URL('driver-' + (L.tone || 0) + '.webp', portraitBase).href; },
    profileUrl(L) { return L.helmetAvatar ? this.url(L) : this.portraitUrl(L); },
    COLORS: ['#13bcb2', '#ffac23', '#dc3159', '#9983ff', '#eff5ff', '#202431', '#ffd02e', '#1668e0', '#12a84f', '#ff6a13', '#ff3d9a', '#7a3cff'],
    DEFAULT: { helmet: 6, visor: 1, suit: 7, stripe: 4, pattern: 0, num: 7, boots: 5, build: 1, tone: 0, helmetAvatar: false },
    read() { try { const o = JSON.parse(localStorage.getItem('vx.look')); if (o && typeof o === 'object') return this.clean(o); } catch (e) { /* none yet */ } return { ...this.DEFAULT }; },
    clean(o) { const r = { ...this.DEFAULT }, n = this.COLORS.length; for (const k of ['helmet', 'visor', 'suit', 'stripe', 'boots']) if (Number.isInteger(o[k]) && o[k] >= 0 && o[k] < n) r[k] = o[k]; if (Number.isInteger(o.pattern) && o.pattern >= 0 && o.pattern < 4) r.pattern = o.pattern; if (Number.isInteger(o.num) && o.num >= 0 && o.num <= 99) r.num = o.num; if (Number.isInteger(o.build) && o.build >= 0 && o.build < 3) r.build = o.build; if (Number.isInteger(o.tone) && o.tone >= 0 && o.tone < this.PORTRAITS.length) r.tone = o.tone; r.helmetAvatar = o.helmetAvatar === true; return r; },
    /** A helmet badge as an SVG picture: shown in lists here and as the profile picture on VergentGames. */
    svg(L) {
      const c = i => this.COLORS[i], H = c(L.helmet), V = c(L.visor), S = c(L.suit), T = c(L.stripe);
      // a three-quarter racing helmet over the rider's shoulders, shaded with colour-free overlays
      const shell = 'M25 62C21 33 39 13 63 13c24 0 39 19 36 45-1 13-6 22-12 27l-46 2c-9-5-15-14-16-25z';
      const pat = [`<path d="M52 8c8 0 14 2 18 4l-6 76H50z" fill="${T}"/><path d="M76 10l3 2-8 76h-3z" fill="${T}"/>`,
        `<path d="M16 44 62 16l46 26v12L62 30 16 58z" fill="${T}"/>`,
        `<circle cx="47" cy="34" r="10" fill="${T}"/><circle cx="72" cy="28" r="5" fill="${T}"/><circle cx="31" cy="50" r="4" fill="${T}"/>`,
        `<path d="M18 60C20 26 46 12 70 14c18 2 30 14 32 30l-5 2C93 30 82 21 68 20 47 18 28 32 25 60z" fill="${T}"/>`][L.pattern];
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs>`
        + `<radialGradient id="bg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#22306e"/><stop offset="1" stop-color="#090d24"/></radialGradient>`
        + `<radialGradient id="hi" cx=".32" cy=".22" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`
        + `<linearGradient id="sh" x1="0" y1="0" x2=".35" y2="1"><stop offset=".45" stop-opacity="0"/><stop offset="1" stop-opacity=".55"/></linearGradient>`
        + `<linearGradient id="vz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient>`
        + `<linearGradient id="su" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-opacity=".45"/><stop offset=".5" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient>`
        + `<clipPath id="cl"><path d="${shell}"/></clipPath></defs>`
        + `<rect width="120" height="120" fill="url(#bg)"/>`
        // shoulders, collar and chest number
        + `<path d="M4 120c2-20 12-30 30-34l26-4 26 4c18 4 28 14 30 34z" fill="${S}"/><path d="M4 120c2-20 12-30 30-34l26-4 26 4c18 4 28 14 30 34z" fill="url(#su)"/>`
        + `<path d="M22 120c2-14 8-24 16-28l6 28zM98 120c-2-14-8-24-16-28l-6 28z" fill="${T}" opacity=".9"/>`
        + `<path d="M40 86c10 6 30 6 40 0l2 8c-12 6-32 6-44 0z" fill="#111521"/>`
        + `<text x="60" y="114" text-anchor="middle" font-family="Bahnschrift,'Arial Narrow',Arial,sans-serif" font-weight="700" font-style="italic" font-size="17" fill="#fff" stroke="#000" stroke-opacity=".35" stroke-width="2" paint-order="stroke">${L.num}</text>`
        // helmet shell with design, light and shadow
        + `<path d="${shell}" fill="${H}"/><g clip-path="url(#cl)">${pat}</g><path d="${shell}" fill="url(#hi)"/><path d="${shell}" fill="url(#sh)"/>`
        // chin bar and vents
        + `<path d="M33 66c16 6 44 6 64-2l-5 16c-4 6-10 8-18 8H46c-7 0-12-4-14-10z" fill="${H}"/><path d="M33 66c16 6 44 6 64-2l-5 16c-4 6-10 8-18 8H46c-7 0-12-4-14-10z" fill="#000" opacity=".28"/>`
        + `<path d="M55 78h20M57 82h16" stroke="#0b0e18" stroke-width="2.4" stroke-linecap="round"/>`
        // visor with a sky reflection and a gloss line
        + `<path d="M29 50c14-10 52-12 70-3l-2 16c-20 8-50 8-66 2z" fill="#0b0e18"/><path d="M31 51c14-9 50-11 66-3l-2 13c-19 7-46 7-62 2z" fill="${V}"/><path d="M31 51c14-9 50-11 66-3l-2 13c-19 7-46 7-62 2z" fill="url(#vz)"/>`
        + `<path d="M38 52c12-5 34-6 48-2" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round" fill="none"/>`
        + `<circle cx="27" cy="56" r="4" fill="#1b2030"/><circle cx="27" cy="56" r="1.6" fill="#8a93a8"/>`
        + `<path d="${shell}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.2"/></svg>`;
    },
    url(L) { return 'data:image/svg+xml,' + encodeURIComponent(this.svg(L)); },
    /** A picture for anyone: their own avatar if it is a safe kind of link, else a helmet made from their id. */
    face(url, id) {
      if (typeof url === 'string' && /^(data:image\/svg\+xml,|https:\/\/)/.test(url) && !url.includes('.webp?none')) return url;
      let h = 7; for (const ch of String(id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const n = this.COLORS.length;
      return this.url({ helmet: h % n, visor: 5, suit: (h >> 4) % n, stripe: 4, pattern: (h >> 8) % 4, num: (h >> 12) % 100 });
    },
    async save(L) {
      L = this.clean(L); try { localStorage.setItem('vx.look', JSON.stringify(L)); localStorage.setItem('vrgtllc.style', JSON.stringify([0, [0, 1, 2, 3, 4, 5].includes(L.suit) ? L.suit : 5, [0, 1, 2, 3, 4, 5].includes(L.stripe) ? L.stripe : 4])); } catch (e) { /* storage off */ }
      if (!user) return; const avatarUrl = Board.keep(this.profileUrl(L)); await ok(db.from('profiles').update({ avatar_url: avatarUrl }).eq('id', user.id)); await ok(db.auth.updateUser({ data: { vx_look: L } }));
      people.set(user.id, { ...people.get(user.id), avatar_url: avatarUrl }); if (me) me.avatar_url = avatarUrl;
    },
    /** Picks up a look saved on another device. */
    fromAccount() { const o = user && user.user_metadata && user.user_metadata.vx_look; if (o) { const L = this.clean(o); try { localStorage.setItem('vx.look', JSON.stringify(L)); } catch (e) { /* storage off */ } } }
  };

  /* ---------- progress on the account ----------
     Coins, level, rides, upgrades, looks, cups, tokens and goals live in this browser and in one small record on the account.
     Coins and XP are merged as "what changed here since the last sync", so two devices add up instead of overwriting each other. */
  const Sync = (() => {
    const K = { prog: 'vx.prog2', cup: 'vx.cup', tok: 'vx.tokens', car: 'vx.car', goals: 'afterimage.v2.goals3', hs: 'scrapstorm.v1.goals', way: 'vx.career', play: 'vx.play' }, BEST = 'scrapstorm.v1.best.waves.', MAPS_ = ['dock', 'roof', 'ice', 'sand', 'forge'], STATE = 'vx.sync', KEEP = 'vx.keep.';
    const UPG = ['eng', 'turbo', 'gears', 'nitro', 'tires', 'susp', 'brakes', 'drift', 'dirt', 'weight', 'cage'], GOAL = { w: 'win', l: 'clean', g: 'gold', c: 'combo', f: 'flips', a: 'air' }, LOOK = ['paint', 'accent', 'rim', 'rims', 'livery', 'spoiler', 'kit', 'num'];
    const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, int = v => Math.max(0, Math.round(+v || 0));
    const canon = v => Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => k + ':' + canon(v[k])).join() + '}' : JSON.stringify(v), same = (a, b) => canon({ ...a, i: 0 }) === canon({ ...b, i: 0 });
    /** This browser's progress as one small record. */
    function collect() {
      const p = obj(get(K.prog)), c = obj(get(K.cup)), t = obj(get(K.tok)), car = obj(get(K.car)), g = obj(get(K.goals)), h = get(K.hs), r = { x: int(p.xp), c: int(p.coins), r: int(p.races), w: int(p.wins), s: int(p.streak), l: String(p.lastDay || ''), d: String(p.day || ''), q: (Array.isArray(p.daily) ? p.daily : []).map(d => [d.id, int(d.p), d.done ? 1 : 0]), o: (Array.isArray(p.owned) ? p.owned.slice() : []).sort(), u: {}, k: {}, v: { ...obj(c.won) }, n: c.on || null, g: {}, h: (Array.isArray(h) ? h.slice() : []).sort(), b: {}, m: {}, mt: int(car._t), y: {}, pt: int(obj(get(K.play)).t), pm: int(obj(get(K.play)).m) }, way = obj(get(K.way));
      for (const id in way) if (way[id] & 7) r.y[id] = way[id] & 7;
      for (const [id, u] of Object.entries(obj(p.upg))) { const s = UPG.map(k => Math.min(5, int(u && u[k]))).join(''); if (+s) r.u[id] = s; }
      for (const id in t) if (t[id] & 7) r.k[id] = t[id] & 7;
      for (const id in g) if (Array.isArray(g[id])) { const s = Object.keys(GOAL).filter(k => g[id].includes(GOAL[k])).join(''); if (s) r.g[id] = s; }
      for (const m of MAPS_) { const b = get(BEST + m); if (b && Number.isFinite(b.s) && Number.isFinite(b.w)) r.b[m] = [b.s, b.w]; }
      for (const id in car) if (id !== '_t' && car[id] && typeof car[id] === 'object') r.m[id] = LOOK.map(k => car[id][k]);
      return r;
    }
    const letters = (a = '', b = '') => Object.keys(GOAL).filter(k => (a + b).includes(k)).join(''), each = (a, b, f) => { const r = {}; for (const k of new Set([...Object.keys(obj(a)), ...Object.keys(obj(b))])) r[k] = f(obj(a)[k], obj(b)[k]); return r; };
    /** L: this browser, A: the account, B: what both last agreed on (or null). */
    function merge(L, A, B, wipe = '') {
      const sum = k => B ? Math.max(0, int(A[k]) + int(L[k]) - int(B[k])) : Math.max(int(A[k]), int(L[k])), later = (L.l || '') === (A.l || '') ? { l: L.l || '', s: Math.max(int(L.s), int(A.s)) } : (L.l || '') > (A.l || '') ? { l: L.l, s: int(L.s) } : { l: A.l, s: int(A.s) }, Aq = Array.isArray(A.q) ? A.q : [];
      const day = (L.d || '') === (A.d || '') ? { d: L.d || '', q: L.q.map(a => { const b = Aq.find(z => z[0] === a[0]); return b ? [a[0], Math.max(a[1], int(b[1])), a[2] || b[2] ? 1 : 0] : a; }) } : (L.d || '') > (A.d || '') ? { d: L.d, q: L.q } : { d: A.d, q: Aq }, newer = L.mt >= int(A.mt) ? [A.m, L.m] : [L.m, A.m];
      return { x: sum('x'), c: sum('c'), r: sum('r'), w: sum('w'), s: later.s, l: later.l, d: day.d, q: day.q, o: [...new Set([...L.o, ...(Array.isArray(A.o) ? A.o : [])])].sort(), u: each(L.u, A.u, (a = '', b = '') => UPG.map((k, i) => Math.max(+a[i] || 0, +b[i] || 0)).join('')), k: each(L.k, A.k, (a, b) => (a | b) & 7), v: each(L.v, A.v, (a, b) => Math.min(a || 9, b || 9)),
        n: B ? canon(L.n) !== canon(B.n || null) ? L.n : A.n || null : L.n || A.n || null, g: wipe.includes('g') ? L.g : each(L.g, A.g, letters), h: wipe.includes('h') ? L.h : [...new Set([...L.h, ...(Array.isArray(A.h) ? A.h : [])])].sort(), b: wipe.includes('h') ? L.b : each(L.b, A.b, (a, b) => !b || (a && a[0] >= b[0]) ? a : b), m: { ...obj(newer[0]), ...obj(newer[1]) }, mt: Math.max(L.mt, int(A.mt)),
        y: each(L.y, A.y, (a, b) => (a | b) & 7), pt: B && B.pt != null && A.pt != null ? sum('pt') : Math.max(int(A.pt), int(L.pt)), pm: Math.max(int(A.pm), int(L.pm)) }; // a page from before these existed drops them: this browser's copy wins
    }
    /** Put a merged record back into this browser, and into the game that is open. */
    function apply(r) {
      const now = Date.now(), up = {}, look = { _t: r.mt }, goals = {}, V = window.VX || {}; for (const id in r.u) up[id] = Object.fromEntries(UPG.map((k, i) => [k, +r.u[id][i] || 0])); for (const id in r.m) look[id] = Object.fromEntries(LOOK.map((k, i) => [k, r.m[id][i]])); for (const id in r.g) goals[id] = [...r.g[id]].map(k => GOAL[k]).filter(Boolean);
      const prog = { ...obj(get(K.prog)), xp: r.x, coins: r.c, races: r.r, wins: r.w, streak: r.s, lastDay: r.l, day: r.d, daily: r.q.map(q => ({ id: q[0], p: q[1], done: !!q[2] })), owned: r.o, upg: up, _t: now }, cup = { on: r.n, won: r.v };
      put(K.prog, prog); put(K.cup, cup); put(K.tok, r.k); put(K.car, look); put(K.goals, goals); put(K.hs, r.h); put(K.way, r.y || {}); put(K.play, { ...obj(get(K.play)), t: int(r.pt), m: int(r.pm) }); for (const m in r.b) put(BEST + m, { s: r.b[m][0], w: r.b[m][1] });
      for (const f of [() => V.Prog && V.Prog.load(prog), () => V.cup && V.cup.load(cup), () => V.career && V.career.load(r.y), () => V.tokens && V.tokens.load(r.k), () => V.Car && V.Car.load({ ...look, _t: now }), () => typeof Goals !== 'undefined' && Goals.load(), () => typeof UI !== 'undefined' && UI.open === 'menu' && UI.sync()]) try { f(); } catch (e) { console.error(e); }
      dispatchEvent(new Event('vx-coins'));
    }
    /** Several people can share one computer: each account gets its own copy. Returns true when the copy was switched. */
    function claim(uid) {
      const st = obj(get(STATE)), keys = [...Object.values(K), ...MAPS_.map(m => BEST + m), STATE]; if (!st.uid) { put(STATE, { uid }); return false; } if (st.uid === uid) return false;
      const old = {}; for (const k of keys) { const v = localStorage.getItem(k); if (v != null) old[k] = v; } if (!put(KEEP + st.uid, old)) return false; // no room for a copy: leave everything alone
      const mine = obj(get(KEEP + uid)); for (const k of keys) { if (typeof mine[k] === 'string') localStorage.setItem(k, mine[k]); else localStorage.removeItem(k); } localStorage.removeItem(KEEP + uid); if (obj(get(STATE)).uid !== uid) put(STATE, { uid }); return true;
    }
    let timer = 0, busy = false, again = false, wait = 4000;
    async function run() {
      clearTimeout(timer); if (!user || !db) return; if (busy) { again = true; return; } busy = true; const uid = user.id;
      try {
        const { data, error } = await db.auth.getUser(); if (error || !data || !data.user) throw error || new Error('no answer'); if (!user || user.id !== uid || data.user.id !== uid) return; // the freshest copy, not the one stored at sign-in
        const st = obj(get(STATE)); if (st.uid !== uid) return; const A = data.user.user_metadata && data.user.user_metadata.vx_save, L = collect(), B = A && st.pend && A.i === st.pend.i ? st.pend : st.base || null, M = A && typeof A === 'object' ? merge(L, A, B, st.wipe) : L;
        if (!same(M, L)) apply(M); if (A && same(M, A)) { put(STATE, { uid, base: M }); wait = 4000; return; }
        M.i = Math.random().toString(36).slice(2, 10); put(STATE, { uid, base: A || null, pend: M, wipe: st.wipe || '' }); const res = await db.auth.updateUser({ data: { vx_save: M } }); if (res.error) throw res.error;
        const s2 = obj(get(STATE)); if (s2.uid === uid) put(STATE, { uid, base: M }); wait = 4000;
      } catch (e) { if (user) { timer = setTimeout(run, wait); wait = Math.min(120000, wait * 2); } /* offline: this browser still has everything */ } finally { busy = false; if (again) { again = false; changed(); } }
    }
    function changed() { if (!user) return; clearTimeout(timer); timer = setTimeout(run, 2500); }
    return { run, changed, claim, collect, merge, /** Erased here on purpose: do not bring it back from the account. */ forget(k) { const st = obj(get(STATE)); if (!st.uid) return; st.wipe = (st.wipe || '') + k; put(STATE, st); changed(); } };
  })();

  /* ---------- lap times and games played ----------
     Kept by each player in their own public profile row, behind a # on the picture address (pictures ignore it).
     Everyone can read them, only the owner can write them. */
  const Board = (() => {
    const TAG = '#vx1.', GAMES = ['race', 'shooter', 'gtk'], NONE = '?none', key = () => 'vx.board.' + user.id; let timer = 0, busy = false, again = false, cache = null, cacheT = 0, fails = 0;
    const read = url => { const d = { n: {}, t: {}, u: [] }, s = String(url || '').split(TAG)[1]; if (!s) return d; const [n, ...t] = s.split('~'); for (const r of t) if (r[0] === '!') d.u = r.slice(1).split('.').filter(k => /^[0-9a-f]{12}$/.test(k)); n.split('-').forEach((v, i) => { const c = parseInt(v, 36); if (GAMES[i] && c > 0) d.n[GAMES[i]] = c; }); for (const r of t) { const m = /^([a-z0-9]{1,16})-([0-9a-z]{1,7})-([a-z0-9]{1,12})$/.exec(r); if (m) d.t[m[1]] = [parseInt(m[2], 36), m[3]]; } return d; };
    const pack = d => TAG + GAMES.map(g => Math.max(0, d.n[g] | 0).toString(36)).join('-') + Object.keys(d.t).sort().map(k => '~' + k + '-' + d.t[k][0].toString(36) + '-' + d.t[k][1]).join('') + (d.u && d.u.length ? '~!' + d.u.join('.') : '');
    const best = (a, b) => { const t = { ...a }; for (const k in b) if (!t[k] || b[k][0] < t[k][0]) t[k] = b[k]; return t; };
    const local = () => { try { const o = JSON.parse(localStorage.getItem(key())); if (o && o.add && o.t) return o; } catch (e) { /* none yet */ } return { add: {}, t: {} }; }, store = o => { try { localStorage.setItem(key(), JSON.stringify(o)); } catch (e) { /* full */ } };
    async function push() {
      clearTimeout(timer); if (!user || !db) return; if (busy) { again = true; return; } busy = true; const uid = user.id;
      try {
        const rows = await ok(db.from('profiles').select('avatar_url').eq('id', uid).limit(1)); if (!user || user.id !== uid || !rows || !rows.length) return; const url = rows[0].avatar_url || '', d = read(url), mine = local(), sent = { ...mine.add }; for (const g in sent) d.n[g] = (d.n[g] | 0) + sent[g]; d.t = best(d.t, mine.t);
        const next = (url.split(TAG)[0] || Look.portraitUrl(Look.DEFAULT) + NONE) + pack(d); if (next !== url && (Object.keys(d.n).length || Object.keys(d.t).length)) { await ok(db.from('profiles').update({ avatar_url: next }).eq('id', uid)); if (me && user && user.id === uid) { me.avatar_url = next; people.set(uid, { ...people.get(uid), avatar_url: next }); } cache = null; }
        const now = local(); for (const g in sent) { now.add[g] = (now.add[g] | 0) - sent[g]; if (now.add[g] <= 0) delete now.add[g]; } now.t = best(now.t, d.t); store(now); fails = 0;
      } catch (e) { if (user && ++fails < 6) timer = setTimeout(push, 15000 * fails); /* kept here until it goes through */ } finally { busy = false; if (again) { again = false; soon(); } }
    }
    const soon = () => { clearTimeout(timer); timer = setTimeout(push, 1500); };
    async function all() { if (cache && Date.now() - cacheT < 45000) return cache; need(); const rows = await ok(db.from('profiles').select(COLS).eq('is_guest', false).like('avatar_url', '%' + TAG + '%').limit(1000)) || []; cacheT = Date.now(); return cache = rows.map(p => ({ id: p.id, name: nameOf(p), avatar: p.avatar_url, ...read(p.avatar_url) })); }
    const short = id => String(id).replace(/-/g, '').slice(0, 12);
    /** Players the admin gave everything to. The list sits in the admin's own profile row, which only the admin can write. */
    async function granted() { const rows = await ok(db.from('profiles').select('avatar_url').ilike('username', ADMIN).limit(1)); return new Set(rows && rows[0] ? read(rows[0].avatar_url).u : []); }
    async function grant(id, on) {
      if (!api.isAdmin) throw new Error('Only the admin can do this.'); for (let i = 0; busy && i < 60; i++) await new Promise(r => setTimeout(r, 100)); if (busy) throw new Error('Busy. Try again.'); busy = true;
      try {
        const rows = await ok(db.from('profiles').select('avatar_url').eq('id', user.id).limit(1)); if (!rows || !rows.length) throw new Error('Your profile could not be read.'); const url = rows[0].avatar_url || '', d = read(url), k = short(id); d.u = d.u.filter(x => x !== k); if (on) d.u.push(k);
        const next = (url.split(TAG)[0] || Look.portraitUrl(Look.DEFAULT) + NONE) + pack(d); await ok(db.from('profiles').update({ avatar_url: next }).eq('id', user.id)); if (me) { me.avatar_url = next; people.set(user.id, { ...people.get(user.id), avatar_url: next }); } cache = null;
      } finally { busy = false; if (again) { again = false; soon(); } }
    }
    return { TAG, NONE, read, pack, push, soon, short, granted, grant,
      played(g) { if (!user) return; const o = local(); o.add[g] = (o.add[g] | 0) + 1; store(o); soon(); },
      /** A finished lap: kept when it beats your best on this track. */
      lap(track, seconds, car) { if (!user || !/^[a-z0-9]{1,16}$/.test(track) || !/^[a-z0-9]{1,12}$/.test(car)) return false; const ms = Math.round(seconds * 1000), o = local(); if (!(ms > 0) || (o.t[track] && o.t[track][0] <= ms)) return false; o.t[track] = [ms, car]; store(o); cache = null; soon(); return true; },
      mine: () => user ? local().t : {},
      /** Everyone's best on one track, quickest first. Your own newest time counts at once. */
      async top(track) { const rows = (await all()).filter(p => p.t[track]).map(p => ({ id: p.id, name: p.name, avatar: p.avatar, ms: p.t[track][0], car: p.t[track][1], me: !!user && p.id === user.id })), o = user && local().t[track]; if (o) { const r = rows.find(p => p.me); if (!r) rows.push({ id: user.id, name: nameOf(me), avatar: me && me.avatar_url, ms: o[0], car: o[1], me: true }); else if (o[0] < r.ms) { r.ms = o[0]; r.car = o[1]; } } return rows.sort((a, b) => a.ms - b.ms); },
      async totals() { const rows = await all(); return GAMES.map(game => ({ game, plays: rows.reduce((n, p) => n + (p.n[game] | 0), 0) })); },
      /** A new picture keeps the numbers behind it. */
      keep(url) { const o = user ? read(me && me.avatar_url) : { n: {}, t: {}, u: [] }; return Object.keys(o.n).length || Object.keys(o.t).length || o.u.length ? url.split(TAG)[0] + pack(o) : url; } };
  })();

  let carT = 0; const metaT = {};
  const api = {
    ok: !!db, get db() { return db; }, page, ADMIN, Look, Chat, Board, Sync,
    /** Something worth keeping changed: put it on the account soon. */
    play: Play, changed: () => Sync.changed(), forget: k => Sync.forget(k),
    get user() { return user; }, get me() { return me; }, get full() { return full; },
    get isAdmin() { return !!(me && !me.is_guest && me.username.toLowerCase() === ADMIN); },
    /** Accounts made so far: all, in the last 7 days, in the last 24 hours. The last two are null if sign-up dates cannot be read. */
    async accountCounts() {
      need(); if (!api.isAdmin) throw new Error('Only the admin can see this.');
      const count = async days => {
        let q = db.from('profiles').select('id', { count: 'exact', head: true }).eq('is_guest', false);
        if (days) q = q.gte('created_at', new Date(Date.now() - days * 864e5).toISOString());
        const { count: n, error } = await q; if (error || n == null) throw new Error(friendly(error)); return n;
      };
      const [all, week, day] = await Promise.all([count(0), count(7).catch(() => null), count(1).catch(() => null)]); return { all, week, day };
    },
    /* admin tools: the database checks who is asking, so these fail for anyone else */
    async findPlayers(q) {
      need(); q = String(q || '').trim().replace(/[^A-Za-z0-9_]/g, ''); let s = db.from('profiles').select(COLS).eq('is_guest', false);
      if (q) s = s.ilike('username', '%' + q.replace(/_/g, '\\_') + '%'); return ok(s.order('username').order('id').limit(20));
    },
    async bans() { need(); const rows = await ok(db.rpc('vx_admin_bans')) || []; await names(rows.map(r => r.player)); return rows.map(r => ({ ...(people.get(r.player) || { username: 'Deleted player' }), id: r.player })); },
    async setBan(id, ban) { need(); await ok(db.rpc('vx_admin_set_ban', { target: id, ban: !!ban })); },
    /** One gift holds up to a million coins, so a bigger one goes out in parts, a few at a time. */
    async giveCoins(id, n, progress) {
      need(); if (!Number.isInteger(n) || n < 1 || n > 1e8) throw new Error('Give between 1 and 100,000,000 coins.'); let left = n, sent = 0, bad = null;
      const worker = async () => { while (left > 0 && !bad) { const part = Math.min(1e6, left); left -= part; try { await ok(db.rpc('vx_admin_give_coins', { target: id, amount: part })); sent += part; if (progress) progress(sent); } catch (e) { bad = bad || e; } } };
      await Promise.all([1, 2, 3, 4, 5].map(worker)); if (sent) Status.nudge(id); if (bad) throw sent ? new Error('Only ' + sent.toLocaleString('en') + ' coins went through. ' + bad.message) : bad;
    },
    granted: () => Board.granted(), async unlockAll(id, on) { need(); await Board.grant(id, on); Status.nudge(id); },
    /** The database's own counter when it is there, else the sum of what every player keeps. */
    async playCounts() { need(); try { return await ok(db.rpc('vx_play_counts')); } catch (e) { if (e.message !== NO_SETUP) throw e; const t = await Board.totals(); t.own = true; return t; } },
    async recordPlay() {
      if (!user || user.is_anonymous || !['race', 'shooter', 'gtk'].includes(page)) return;
      Board.played(page); await ok(db.rpc('vx_record_play', { game_key: page }));
    },
    directory(offset = 0) {
      need();
      if (!user) return Promise.resolve([]);
      return ok(db.from('profiles').select(COLS).eq('is_guest', false)
        .order('username').order('id').range(offset, offset + 23));
    },
    profile: id => people.get(id) || null, names, nameOf, byName,
    onUser(fn) { if (!db) { fn(null); return; } userFns.add(fn); if (lastId !== undefined) fn(user); start(); },
    onOnline(fn) { watchers.add(fn); fn(online, live); start(); },
    onFriends(fn) { Social.fns.add(fn); fn(Social.list); },
    onDirect(fn) { Social.dmFns.add(fn); return () => Social.dmFns.delete(fn); },
    onNotice(fn) { Notice.fns.add(fn); fn(Notice.text); },
    /** Extra presence details, such as the race room you are in. */
    setStatus(o) { extra = o || {}; mark(); },
    async myName() { for (let i = 0; i < 5 && user; i++) { if (me) return nameOf(me); await names([user.id]).catch(() => {}); me = people.get(user.id) || null; if (me) return nameOf(me); await new Promise(r => setTimeout(r, 400)); } return 'Player'; },
    signIn: (name, password) => run(() => db.auth.signInWithPassword({ email: email(name), password })),
    async signUp(name, password) {
      if (!await run(() => db.rpc('username_available', { _username: name }))) throw new Error('That username is taken.');
      return run(() => db.auth.signUp({ email: email(name), password, options: { data: { username: name } } }));
    },
    signOut: () => run(() => db.auth.signOut({ scope: 'local' })),
    async addFriend(name) {
      need(); const p = await byName(name.trim()); if (!p) throw new Error('Nobody is called ' + name.trim() + '.'); if (p.id === user.id) throw new Error('That is you.');
      if (Social.list.some(f => f.user === p.id)) throw new Error('Already on your list.'); await ok(db.from('friendships').insert({ addressee_id: p.id })); await Social.load();
    },
    acceptFriend: async id => { await ok(db.from('friendships').update({ status: 'accepted' }).eq('id', id)); await Social.load(); },
    removeFriend: async id => { await ok(db.from('friendships').delete().eq('id', id)); await Social.load(); },
    postNotice: (t, keep) => Notice.post(t, keep),
    /** Small extras kept on the account. Progress goes through Sync. */
    saveMeta(key, value) { if (!user || !/^vx_[a-z0-9]+$/.test(key)) return; clearTimeout(metaT[key]); const data = JSON.parse(JSON.stringify(value)); metaT[key] = setTimeout(() => db.auth.updateUser({ data: { [key]: data } }).catch(() => {}), 1500); },
    saveCar(store) { if (!user) return; clearTimeout(carT); const data = JSON.parse(JSON.stringify(store)); carT = setTimeout(() => db.auth.updateUser({ data: { vx_car: data } }).catch(() => {}), 1500); },
    get notice() { return Notice.text; }
  };
  if (gated) start(); // game pages check the account straight away
  api.onUser(u => { if (!u) return; Look.fromAccount();
    // redraw a picture saved by the old helmet drawing, once the profile row is in
    setTimeout(() => { const a = me && me.avatar_url; if (user && typeof a === 'string' && a.startsWith('data:image/svg+xml,') && !a.includes('clipPath') && u.user_metadata && u.user_metadata.vx_look) { const url = Board.keep(Look.url(Look.clean(u.user_metadata.vx_look))); db.from('profiles').update({ avatar_url: url }).eq('id', user.id).then(() => { me.avatar_url = url; people.set(user.id, { ...people.get(user.id), avatar_url: url }); }, () => {}); } }, 4000);
    if (Sync.claim(u.id) && gated) { location.reload(); return; } Sync.run(); setTimeout(() => Board.push(), 5000); });
  return api;
})();
window.Site = Site;
