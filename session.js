'use strict';
/* Accounts and "who is online", shared by every page.
   Uses the same backend as the VergentGames community site, so one account works on both.
   The key below is the public browser key; access is controlled by the database's own rules. */
const Site = (() => {
  const URL_ = 'https://nduqwzfszygscsdmkxlp.supabase.co', KEY = 'sb_publishable_s26i_co_VWYz01Exw1J2lg_nodyE_Wo';
  const DOING = { home: 'In the lobby', race: 'Racing in Apex Riot', shooter: 'Playing Boltbreakers', watch: 'Watching YouTube' };
  const page = document.currentScript.dataset.page;
  let db = null;
  try { db = window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); } catch (e) { /* the library was blocked: pages still work, without accounts */ }

  const people = new Map(), watchers = new Set();
  let user = null, channel = null, channelFor, online = [], live = false;

  const need = () => { if (!db) throw new Error('The sign-in service could not be loaded. Check your connection and reload.'); };
  const tell = () => { for (const f of watchers) f(online, live); };

  /** Look up names we have not seen yet. Only signed-in visitors may read them. */
  async function names(ids) {
    const want = user ? ids.filter(id => !people.has(id)) : [];
    if (!want.length) return;
    const { data } = await db.from('profiles').select('id,username,display_name,is_guest').in('id', want.slice(0, 200));
    for (const p of data || []) people.set(p.id, p);
  }
  async function sync(ch) {
    const state = ch.presenceState(), ids = Object.keys(state);
    try { await names(ids); } catch (e) { /* show them without a name */ }
    if (ch !== channel) return;
    online = ids.map(id => {
      const p = people.get(id), at = state[id].map(m => m.page).filter(k => Object.hasOwn(DOING, k)).pop();
      return { id, name: p ? p.display_name || p.username : 'Player', guest: !!(p && p.is_guest), me: !!user && id === user.id, doing: at ? DOING[at] : 'On VergentGames' };
    }).sort((a, b) => b.me - a.me || a.guest - b.guest || a.name.localeCompare(b.name));
    live = true; tell();
  }
  /** Join the shared presence channel. Signed-out visitors only listen. */
  function connect() {
    const who = user ? user.id : null;
    if (!db || (channel && channelFor === who)) return;
    if (channel) db.removeChannel(channel);
    channelFor = who; live = false; online = [];
    const ch = channel = db.channel('vg-presence', who ? { config: { presence: { key: who } } } : undefined);
    ch.on('presence', { event: 'sync' }, () => { sync(ch); }).subscribe(status => {
      if (ch !== channel) return;
      if (status === 'SUBSCRIBED') { if (who) ch.track({ at: Date.now(), page }); }
      else { live = false; tell(); }
    });
  }

  const email = name => name.toLowerCase() + '@vergent.local';
  const friendly = error => {
    const m = error && error.message || '';
    if (/invalid login/i.test(m)) return 'Wrong username or password.';
    if (/already registered/i.test(m)) return 'That username is taken.';
    if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.';
    if (/fetch|network|timeout/i.test(m)) return 'The sign-in server could not be reached. Check your connection.';
    return m || 'Something went wrong. Try again.';
  };
  const run = async job => { need(); const { data, error } = await job(); if (error) throw new Error(friendly(error)); return data; };

  return {
    ok: !!db,
    get user() { return user; },
    /** Calls back with the user, or null, now and whenever it changes. */
    onUser(fn) {
      if (!db) { fn(null); return; }
      let last;
      const set = session => { const next = session ? session.user : null, id = next ? next.id : null; user = next; if (id === last) return; last = id; connect(); fn(next); };
      db.auth.onAuthStateChange((event, session) => setTimeout(() => set(session), 0)); // the library asks for no calls inside this callback
    },
    onOnline(fn) { watchers.add(fn); fn(online, live); },
    async myName() {
      for (let i = 0; i < 5 && user; i++) { await names([user.id]); const p = people.get(user.id); if (p) return p.display_name || p.username; await new Promise(r => setTimeout(r, 400)); }
      return 'Player';
    },
    signIn: (name, password) => run(() => db.auth.signInWithPassword({ email: email(name), password })),
    async signUp(name, password) {
      if (!await run(() => db.rpc('username_available', { _username: name }))) throw new Error('That username is taken.');
      return run(() => db.auth.signUp({ email: email(name), password, options: { data: { username: name } } }));
    },
    guest: () => run(() => db.auth.signInAnonymously()),
    signOut: () => run(() => db.auth.signOut({ scope: 'local' }))
  };
})();
if (document.currentScript.dataset.page === 'race' || document.currentScript.dataset.page === 'shooter') Site.onUser(() => {});
