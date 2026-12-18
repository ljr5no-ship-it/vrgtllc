/* Invite-only driving rooms. Remote cars are visual peers with local physics kept separate. */
(() => {
  const peers = new Map();
  const roomPattern = /^[A-Z0-9]{12}$/;
  let room = new URLSearchParams(location.search).get('room') || '';
  let channel, ready = false, request = 0, last = 0, status;
  const originalRender = R3.render;
  R3.render = function(cars, count, ghosts, ghostCount, focus) {
    const now = performance.now();
    const live = [];
    for (const [id, entry] of peers) {
      if (now - entry.received > 4000) { peers.delete(id); continue; }
      if (entry.track !== G.trk?.id || G.phase !== 'run') continue;
      const c = entry.car, p = entry.pose, blend = .18;
      c.rx = lerp(c.rx,p[0],blend);
      c.ry = lerp(c.ry,p[1],blend);
      c.rz = lerp(c.rz,p[2],blend);
      c.ra += wrapAngle(p[3]-c.ra)*blend;
      c.spin = p[4];
      live.push(c);
    }
    originalRender.call(this, live.length ? [...cars.slice(0,count),...live] : cars,
      count+live.length,ghosts,ghostCount,focus);
    if (!ready || G.phase !== 'run' || G.paused || now-last<100 || !G.player || !Site.user) return;
    const c = G.player;
    last=now;
    channel.send({type:'broadcast',event:'pose',payload:{
      id: Site.user.id, track:G.trk.id, vehicle:c.veh,color:c.color,
      pose:[c.rx,c.ry,c.rz,c.ra,c.spin]
    }}).catch(() => {});
  };

  function connect() {
    if (!Site.user || !roomPattern.test(room) || channel) return;
    const attempt=++request;
    channel = Site.db.channel('vx-drive-' + room);
    channel.on('broadcast',{event:'pose'},({payload:p})=>{
      if (!p || typeof p.id !== 'string' || p.id === Site.user?.id || p.id.length > 64 ||
          p.track !== G.trk?.id || !Number.isInteger(p.vehicle) || !CONFIG.vehicles[p.vehicle] ||
          !Number.isInteger(p.color) || !PAINTS[p.color] || !Array.isArray(p.pose) ||
          p.pose.length !== 5 || !p.pose.every(v=>Number.isFinite(v)&&Math.abs(v)<1e7)) return;
      let entry=peers.get(p.id);
      if (!entry && peers.size>=12) return;
      if (!entry || entry.track !== p.track || entry.car.veh !== p.vehicle || entry.car.color !== p.color) {
        const c=newCar(p.vehicle,p.color);
        [c.rx,c.ry,c.rz,c.ra,c.spin]=p.pose;
        entry={car:c,track:p.track};
        peers.set(p.id,entry);
      }
      entry.pose=p.pose;
      entry.received=performance.now();
    }).subscribe(state=>{
      if (attempt!==request) return;
      ready=state==='SUBSCRIBED';
      status.textContent=ready?'Room connected. Share the invite link.':'Connecting to room…';
    });
  }
  VX.afterBoot.push(() => {
    if (!R3.ok || typeof Site==='undefined' || !Site.ok) return;
    const panel=document.querySelector('#pause .pause-panel');
    const box=document.createElement('div');
    box.className='room-tools';
    box.innerHTML='<button type="button" class="btn">Copy driving-room invite</button><p role="status"></p>';
    panel.append(box);
    status=box.querySelector('p');
    box.querySelector('button').onclick=async()=>{
      if (!Site.user) return;
      if (!roomPattern.test(room)) {
        room=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
      }
      const url=new URL(location.href);
      url.searchParams.set('room',room);
      history.replaceState(null,'',url);
      connect();
      try { await navigator.clipboard.writeText(url.href); status.textContent='Invite link copied.'; }
      catch { status.textContent=url.href; }
    };
    Site.onUser(u=>{
      if (u) connect();
      else if (channel) {
        ++request;
        Site.db.removeChannel(channel);
        peers.clear();
        ready=false;
        channel=null;
      }
    });
  });
})();
