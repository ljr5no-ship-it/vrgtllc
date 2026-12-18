/* GTK uses Apex Riot's driving model. Blender's map and route data share one coordinate system. */
(() => {
  if (!new URLSearchParams(location.search).has('gtk')) return;

  let layout, worldGeometry, obstacles, session, panel, view, speedLabel, ready = false;

  const fmtTime = s => s.toFixed(2) + ' s';
  const distance = (x,z,p) => Math.hypot(x-p[0],z-p[1]);
  const axisAngle = (a,b) => Math.atan2(b[1]-a[1],b[0]-a[0]);
  function insideShore(x,z) {
    let inside = false;
    for (let i=0,j=layout.shore.length-1;i<layout.shore.length;j=i++) {
      const [ax,az]=layout.shore[i], [bx,bz]=layout.shore[j];
      if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
    }
    return inside;
  }
  function onDirt(x,z) {
    const points=layout.dirt.points;
    const radius=layout.dirt.width*.61;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
      if(distance(x,z,[a[0]+dx*t,a[1]+dz*t])<radius)return true;
    }
    return false;
  }
  function createCityTrack() {
    return buildTrack({
      id:'gtk-harbor-v2', name:'Harbor District', theme:'day', gtk:true,
      half:115, wall:15000, hills:0, grip:1, start:layout.loop[0], pts:layout.loop
    });
  }
  function installWorld(track) {
    for (const m of R3.world) { R3.gl.deleteVertexArray(m.vao); R3.gl.deleteBuffer(m.vb); }
    R3.trk=track;
    R3.world=R3.split(worldGeometry,false);
    for (const mesh of R3.world) mesh.cast=false;
    R3.setTheme('day',false);
  }

  const originalTrack=R3.setTrack;
  R3.setTrack=function(track) {
    if (track.def.gtk && worldGeometry) return installWorld(track);
    return originalTrack.call(this,track);
  };

  function stage(id, trackPlay=true) {
    const course=layout.events.find(e=>e.id===id);
    G.player=newCar(settings.vehicle,settings.color);
    G.cars=[G.player];
    VX.Car.dressPlayer();
    const start=course?.route[0] || layout.spawn;
    const next=course?.route[1] || layout.heading;
    function place(c,x,z) {
      placeCar(c,G.trk,0,0);
      c.x=c.px=c.rx=x; c.y=c.py=c.ry=z; c.a=c.pa=c.ra=axisAngle(start,next);
      c.z=c.pz=c.rz=0;
      projectGlobal(G.trk,c);
    }
    let rival;
    place(G.player,...start);
    if (course) {
      rival=newCar(settings.vehicle,(settings.color+1)%PAINTS.length);
      const angle=axisAngle(start,next), lane=course.id==='drag'?23:17;
      place(rival,start[0]+Math.sin(angle)*lane,start[1]-Math.cos(angle)*lane);
      G.cars.push(rival);
    }
    session={id,course,rival,gate:1,rivalGate:1,countdown:course?3:0,time:0};
    G.phase='run'; G.paused=false; G.mode='gtk'; G.raceT=0;
    for (const ghost of G.ghosts) ghost.on=false;
    R3.cam.snap=true;
    UI.show(null,false);
    $('hud').hidden=true;
    view.textContent=course?course.title+' · Get ready':'Free drive';
    const rideSelect=panel.querySelector('select'); rideSelect.value=settings.vehicle; rideSelect.disabled=Boolean(course);
    for (const button of panel.querySelectorAll('button[data-event]')) {
      button.setAttribute('aria-pressed',String(button.dataset.event===id));
    }
    if (trackPlay && typeof Site!=='undefined') Site.recordPlay().catch(()=>{});
  }

  function stopCar(car,x,z) {
    car.x=x;car.y=z;car.vx*= -.14;car.vy*= -.14;
    if (Math.hypot(car.vx,car.vy)<4) car.vx=car.vy=0;
    projectGlobal(G.trk,car);
  }

  function updateRival(dt) {
    const {course,rival}=session;
    const target=course.route[session.rivalGate];
    if (!target) return;
    rival.px=rival.x; rival.py=rival.y; rival.pa=rival.a;
    const dx=target[0]-rival.x, dz=target[1]-rival.y, length=Math.hypot(dx,dz);
    rival.a=Math.atan2(dz,dx);
    const pace=course.id==='drag'?320:course.id==='street'?250:167;
    const speed=pace*Math.min(1,.24+session.time/2.4);
    if (length<=speed*dt) {
      [rival.x,rival.y]=target;
      if (++session.rivalGate===course.route.length) session.rivalTime=session.time;
    } else {
      rival.x+=dx/length*speed*dt; rival.y+=dz/length*speed*dt;
    }
    rival.fwd=session.rivalTime?0:speed;
  }

  function reached(car, x,z, point, radius) {
    const dx=car.x-x,dz=car.y-z;
    const t=clamp(((point[0]-x)*dx+(point[1]-z)*dz)/(dx*dx+dz*dz||1),0,1);
    return distance(x+dx*t,z+dz*t,point)<radius;
  }

  const originalSim=simStep;
  simStep=function() {
    if (!ready) return originalSim();
    const car=G.player, x=car.x, z=car.y;
    Input.apply(car.inp);
    if (session.countdown>0) {
      session.countdown-=DT;
      view.textContent=session.course.title+' · '+(session.countdown>0?Math.ceil(session.countdown):'Go');
      return;
    }
    G.trk.grip=onDirt(x,z) ? (car.spec.moto ? .94 : .79) : 1;
    stepCar(car,G.trk,DT);
    if (!insideShore(car.x,car.y) || obstacles.some(([cx,cz,w,d])=>
      Math.abs(car.x-cx)<w+8 && Math.abs(car.y-cz)<d+8)) stopCar(car,x,z);
    if (!session.course || session.finished) return;
    session.time+=DT;
    updateRival(DT);
    const {course}=session, target=course.route[session.gate];
    if (reached(car,x,z,target,course.id==='dirt'?48:68)) {
      if (++session.gate===course.route.length) {
        session.finished=true;
        const place=session.rivalTime?'2nd':'1st';
        let record='';
        try {
          const key='vx.gtk.best.'+course.id+'.'+CONFIG.vehicles[car.veh].id;
          const best=Number(localStorage.getItem(key));
          if (!best || session.time<best) { localStorage.setItem(key,String(session.time)); record=' · Personal best'; }
        } catch {}
        panel.querySelector('select').disabled=false;
        view.textContent=course.title+' · '+place+' · '+fmtTime(session.time)+record;
        return;
      }
    }
    view.textContent=course.title+' · '+session.gate+'/'+(course.route.length-1)+' · '+fmtTime(session.time);
  };

  const originalAct=act;
  act=function(action) {
    if (!ready) return originalAct(action);
    if (action==='restart') return stage(session.id,false);
    if (action==='quit' || action==='menu') return location.assign('index.html#play');
    return originalAct(action);
  };

  function paintMinimap(canvas) {
    const ctx=canvas.getContext('2d');
    const x0=Math.min(...layout.shore.map(p=>p[0])), x1=Math.max(...layout.shore.map(p=>p[0]));
    const z0=Math.min(...layout.shore.map(p=>p[1])), z1=Math.max(...layout.shore.map(p=>p[1]));
    const scale=Math.min((canvas.width-14)/(x1-x0),(canvas.height-14)/(z1-z0));
    ctx.fillStyle='#0b1425';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.save();ctx.translate(7-x0*scale,7-z0*scale);ctx.scale(scale,scale);
    const path=(pts)=>{ctx.beginPath();pts.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));};
    path(layout.shore);ctx.closePath();ctx.fillStyle='#222f49';ctx.fill();
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#657394';
    for(const road of layout.roads){ctx.lineWidth=road.width*.40;path(road.points);ctx.stroke();}
    ctx.strokeStyle='#92a09b';ctx.lineWidth=24;path(layout.dirt.points);ctx.stroke();
    const dot=(p,c,r)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);ctx.fill();};
    if(session.course&&!session.finished) {
      const pts=session.course.route.slice(Math.max(0,session.gate-1));
      ctx.lineWidth=22;ctx.strokeStyle='#ffd02e';path(pts);ctx.stroke();
      dot(session.course.route[session.gate],'#ffd02e',65);
    }
    dot([G.player.x,G.player.y],'#f3f5fb',54);
    ctx.restore();
  }

  VX.afterBoot.push(async()=>{
    if(!R3.ok)return;
    document.title='GTK / Harbor District';
    document.body.classList.add('gtk-mode');
    const overlay=document.createElement('div');
    overlay.className='gtk-loading';overlay.setAttribute('role','status');overlay.textContent='Loading Harbor District…';
    document.body.append(overlay);
    try {
      const [response,mesh]=await Promise.all([fetch('models/harbor-layout.json?v=20261218c'),VX.importGeometry('models/harbor-v2.glb')]);
      if(!response.ok)throw new Error('Map layout could not be loaded');
      layout=await response.json(); obstacles=[...layout.buildings,...layout.solids]; worldGeometry=mesh.data();
      panel=document.createElement('section');panel.className='gtk-events';
      panel.setAttribute('aria-label','Harbor District events');
      panel.innerHTML='<header><strong>Harbor District</strong><a href="index.html#play">Lobby</a></header><label class="gtk-ride">Ride <select aria-label="Choose ride"></select></label><canvas width="270" height="172" aria-label="Harbor District map"></canvas><div class="gtk-telemetry"><p aria-live="polite"></p><span class="gtk-speed"></span></div><div class="gtk-actions"><button class="btn" data-event="free">Free drive</button><button class="btn" data-event="drag">Quay drag</button><button class="btn" data-event="street">Street race</button><button class="btn" data-event="dirt">Dirt sprint</button><button class="btn" data-a="pause">Pause</button></div>';
      document.body.append(panel);
      view=panel.querySelector('p');speedLabel=panel.querySelector('.gtk-speed');
      const rides=panel.querySelector('select');
      for(const [index,ride] of CONFIG.vehicles.entries()) {
        const option=document.createElement('option');
        option.value=index;option.textContent=ride.name;rides.append(option);
      }
      rides.value=settings.vehicle;
      rides.onchange=()=>{
        settings.vehicle=Number(rides.value);
        saveSettings();
        stage('free',false);
      };
      for(const b of panel.querySelectorAll('[data-event]'))b.onclick=()=>{if(!UI.open){Sound.start();stage(b.dataset.event);}};
      G.trk=createCityTrack();
      document.body.append(document.getElementById("touch"));
      installWorld(G.trk);
      ready=true;
      stage('free',false);
      overlay.remove();
      const canvas=panel.querySelector('canvas');
      let lastMap=0;
      function draw(now){
        requestAnimationFrame(draw);
        if(now-lastMap<90||G.paused)return;
        lastMap=now;
        paintMinimap(canvas);
        speedLabel.textContent=Math.round(Math.abs(G.player.fwd)*.25)+' km/h';
      }
      requestAnimationFrame(draw);
    } catch(error) {
      overlay.textContent='Harbor District could not load. Reload to try again.';
      console.error(error);
    }
  });
})();
