'use strict';
/* hs-engine.js - Hypershot: maths, mesh builder, shaders, particles, renderer, settings and sound. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const approach = (v, target, step) => v < target ? Math.min(v + step, target) : Math.max(v - step, target);
const wrapAngle = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
/** Small seeded random generator, so scenery is the same on every visit. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const makeStore = P => {
  let ls = null;
  try { ls = window.localStorage; ls.getItem(P); } catch (e) { ls = null; }
  return {
    get(k) { try { const r = ls && ls.getItem(P + k); return r ? JSON.parse(r) : null; } catch (e) { return null; } },
    set(k, v) { if (!ls) return false; try { ls.setItem(P + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { ls.removeItem(P + k); } catch (e) { /* nothing stored */ } },
    clear() { try { for (const k of Object.keys(ls)) if (k.startsWith(P)) ls.removeItem(k); } catch (e) { /* nothing stored */ } }
  };
};
const wardrobe=(()=>{
 const colors=['#13bcb2','#ffac23','#dc3159','#9983ff','#eff5ff','#202431'],labels=['Mint','Amber','Crimson','Violet','Ice','Carbon'];
 let outfit=[0,0,4];try{const old=JSON.parse((localStorage).getItem('vrgtllc.style'));if(Array.isArray(old)&&old.length===3&&old.every((v,i)=>Number.isInteger(v)&&v>=0&&v<(i?6:2)))outfit=old}catch{}
 function draw(){
 outfit[0]=0;
 ['jacket','trim'].forEach((id,index)=>{const i=index+1;const button=document.getElementById(id);if(!button)return;
 button.innerHTML='<i style="background:'+colors[outfit[i]]+'"></i>'+(i===1?'Jacket ':'Gloves ')+labels[outfit[i]];
 button.onclick=e=>{e.stopPropagation();outfit[i]=(outfit[i]+1)%colors.length;try{(localStorage).setItem('vrgtllc.style',JSON.stringify(outfit))}catch{}draw();refreshOutfit()}
 })}
 draw();return i=>hex(colors[outfit[i]])
})();
function releaseOutfitMesh(m){if(m){R3.free(m);}}

const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const shade = (c, k) => [clamp(c[0] * k, 0, 1), clamp(c[1] * k, 0, 1), clamp(c[2] * k, 0, 1)];
const M_FLAT = 0, M_GROUND = 1, M_ROAD = 2, M_GLOW = 3, M_PAINT = 4, M_GLASS = 5, M_METAL = 6, M_DIRT = 7;
/* world surfaces, drawn by the shader */
const M_CONC = 8, M_CORR = 9, M_HAZ = 10, M_WOOD = 11, M_WIN = 12, M_TILE = 13, M_STONE = 14, M_PLAIN = 15, M_WATER = 17;

const THEMES = {
  port: { sky: '#4a86c4', hor: '#f3d3ac', sun: [-0.62, 0.46, 0.42], sunC: [1.5, 1.16, 0.82], amb: [0.5, 0.53, 0.62], fog: 0.00022, ground: '#6b6f72', dust: '#a9a59b', smoke: '#d9d6d0', head: 0 },
  city: { sky: '#1f3260', hor: '#d9906c', sun: [0.82, 0.2, 0.36], sunC: [1.15, 0.68, 0.44], amb: [0.44, 0.47, 0.66], fog: 0.00026, ground: '#22252e', dust: '#8b8794', smoke: '#a7a3b0', head: 0.36 },
  snow: { sky: '#6f9cc4', hor: '#e2ebf2', sun: [-0.6, 0.44, 0.45], sunC: [1.18, 1.07, 0.94], amb: [0.55, 0.63, 0.76], fog: 0.00036, ground: '#dfe8ef', dust: '#ffffff', smoke: '#f2f6fa', head: 0, flakes: 1 },
  ruin: { sky: '#3d86c9', hor: '#f4ddb4', sun: [0.5, 0.62, -0.42], sunC: [1.42, 1.17, 0.86], amb: [0.55, 0.52, 0.54], fog: 0.0002, ground: '#d0a468', dust: '#dfbd8a', smoke: '#e9dcc6', head: 0 }
};
/* ---------- matrices (column-major, written in place: no allocation per frame) ---------- */
const mat = () => new Float32Array(16);
function mul(o, a, b) {
  for (let c = 0; c < 4; c++) {
    const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w;
  }
}
function perspective(o, fov, asp, n, f) {
  const t = 1 / Math.tan(fov / 2); o.fill(0);
  o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
}
function ortho(o, r, n, f) { o.fill(0); o[0] = o[5] = 1 / r; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; }
function lookAt(o, ex, ey, ez, tx, ty, tz, ux, uy, uz) {
  let fx = tx - ex, fy = ty - ey, fz = tz - ez, l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l;
  let sx = fy * uz - fz * uy, sy = fz * ux - fx * uz, sz = fx * uy - fy * ux; l = 1 / Math.hypot(sx, sy, sz); sx *= l; sy *= l; sz *= l;
  const vx = sy * fz - sz * fy, vy = sz * fx - sx * fz, vz = sx * fy - sy * fx;
  o[0] = sx; o[4] = sy; o[8] = sz; o[12] = -(sx * ex + sy * ey + sz * ez);
  o[1] = vx; o[5] = vy; o[9] = vz; o[13] = -(vx * ex + vy * ey + vz * ez);
  o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * ex + fy * ey + fz * ez;
  o[3] = o[7] = o[11] = 0; o[15] = 1;
}
/** Model matrix: local +x forward, +y up, +z right; yaw, then pitch (nose up), then roll (right side down). */
function pose(o, x, y, z, yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const ux = -sp * cy, uy = cp, uz = -sp * sy, rx = -sy, rz = cy;
  o[0] = cp * cy; o[1] = sp; o[2] = cp * sy; o[3] = 0;
  o[4] = ux * cr + rx * sr; o[5] = uy * cr; o[6] = uz * cr + rz * sr; o[7] = 0;
  o[8] = rx * cr - ux * sr; o[9] = -uy * sr; o[10] = rz * cr - uz * sr; o[11] = 0;
  o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
}

/* ---------- mesh builder: position, normal, colour, material = 10 floats per vertex ---------- */
class Mesher {
  constructor(cap = 4096) { this.a = new Float32Array(cap * 10); this.n = 0; this.at(0, 0, 0, 0, 1); }
  at(x, y, z, yaw = 0, s = 1) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(yaw) * s; this.s = Math.sin(yaw) * s; this.k = s; return this; }
  v(p, nx, ny, nz, col, m) {
    if ((this.n + 1) * 10 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const a = this.a, i = this.n++ * 10, k = this.k;
    a[i] = this.ox + p[0] * this.c - p[2] * this.s; a[i + 1] = this.oy + p[1] * k; a[i + 2] = this.oz + p[0] * this.s + p[2] * this.c;
    a[i + 3] = (nx * this.c - nz * this.s) / k; a[i + 4] = ny; a[i + 5] = (nx * this.s + nz * this.c) / k;
    a[i + 6] = col[0]; a[i + 7] = col[1]; a[i + 8] = col[2]; a[i + 9] = m;
  }
  tri(p, q, r, col, m = 0) {
    const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = r[0] - p[0], by = r[1] - p[1], bz = r[2] - p[2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = 1 / (Math.hypot(nx, ny, nz) || 1);
    this.v(p, nx * l, ny * l, nz * l, col, m); this.v(q, nx * l, ny * l, nz * l, col, m); this.v(r, nx * l, ny * l, nz * l, col, m);
  }
  quad(p, q, r, s, col, m = 0) { this.tri(p, q, r, col, m); this.tri(p, r, s, col, m); }
  /** Flat quad whose normal is forced to point up, whatever the winding. */
  ground(p, q, r, s, col, m, n) {
    for (const v of [p, q, r, p, r, s]) this.v(v, n[0], n[1], n[2], col, m);
  }
  box(cx, cy, cz, hx, hy, hz, col, m = 0) { this.beam([cx - hx, cy, cz], [cx + hx, cy, cz], hy, hz, col, m); }
  /** Box stretched from p to q; hy/hz are half thicknesses, taper scales the far end. */
  beam(p, q, hy, hz, col, m = 0, taper = 1) {
    let dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; const l = 1 / (Math.hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l;
    let sx, sy = 0, sz; if (Math.abs(dy) > 0.98) { sx = 0; sz = 1; } else { const h = 1 / Math.hypot(dx, dz); sx = -dz * h; sz = dx * h; }
    const ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx, sg = uy < 0 ? -1 : 1, c = [];
    for (const [e, t] of [[p, 1], [q, taper]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
      c.push([e[0] + (sx * a * hz + ux * sg * b * hy) * t, e[1] + (sy * a * hz + uy * sg * b * hy) * t, e[2] + (sz * a * hz + uz * sg * b * hy) * t]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.outQuad(c[i], c[j], c[4 + j], c[4 + i], p, q, col, m); }
    this.outQuad(c[0], c[1], c[2], c[3], q, q, col, m); this.outQuad(c[4], c[5], c[6], c[7], p, p, col, m);
  }
  outQuad(a, b, c, d, p, q, col, m) { // wind so the normal faces away from the segment p-q
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, mz = (p[2] + q[2]) / 2;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const o = (uy * vz - uz * vy) * (a[0] + c[0] - 2 * mx) + (uz * vx - ux * vz) * (a[1] + c[1] - 2 * my) + (ux * vy - uy * vx) * (a[2] + c[2] - 2 * mz);
    if (o >= 0) this.quad(a, b, c, d, col, m); else this.quad(d, c, b, a, col, m);
  }
  cone(x, y, z, r, h, n, col, m = 0, r2 = 0) {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, b = (i + 1) / n * TAU, p = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], q = [x + Math.cos(b) * r, y, z + Math.sin(b) * r];
      const p2 = [x + Math.cos(a) * r2, y + h, z + Math.sin(a) * r2], q2 = [x + Math.cos(b) * r2, y + h, z + Math.sin(b) * r2];
      this.tri(p, p2, q, col, m); if (r2) { this.tri(q, p2, q2, col, m); this.tri(p2, [x, y + h, z], q2, col, m); }
    }
  }
  /** Lumpy low-poly ball. */
  blob(x, y, z, r, ry, col, rnd, rough = 0.2, seg = 7, m = 0) {
    const R = 4, ring = [];
    for (let i = 0; i <= R; i++) { const t = i / R * Math.PI, row = []; for (let j = 0; j < seg; j++) {
      const a = (j + i * 0.5) / seg * TAU, k = r * (1 - rough * rnd()), s = Math.sin(t);
      row.push([x + Math.cos(a) * s * k, y - Math.cos(t) * ry * (i === 0 || i === R ? 1 : k / r), z + Math.sin(a) * s * k]); } ring.push(row); }
    for (let i = 0; i < R; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, c = shade(col, 0.78 + 0.12 * i);
      this.outQuad(ring[i][j], ring[i][k], ring[i + 1][k], ring[i + 1][j], [x, y, z], [x, y, z], c, m); }
  }
  /** Smooth surface through a grid of points (rows of equal length). */
  grid(rows, col, m) {
    const R = rows.length, C = rows[0].length, nrm = (i, j) => {
      const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(R - 1, i + 1)][j], c = rows[i][Math.max(0, j - 1)], d = rows[i][Math.min(C - 1, j + 1)];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = 1 / (Math.hypot(nx, ny, nz) || 1); return [nx * l, ny * l, nz * l]; };
    const N = rows.map((r, i) => r.map((_, j) => nrm(i, j)));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const n = N[i + a][j + b]; this.v(rows[i + a][j + b], n[0], n[1], n[2], col, m); }
  }
  data() { return this.a.subarray(0, this.n * 10); }
}

/* ---------- shaders ---------- */
const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; // normal and colour are packed bytes
uniform mat4 uVP,uM,uSh; out vec3 vW,vN,vC,vP; out vec4 vS; flat out int vM;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vP=aP; vN=mat3(uM)*aN; vC=aC.rgb; vM=int(aC.a*255.+.5); vS=uSh*w; gl_Position=uVP*w; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vC,vP; in vec4 vS; flat in int vM; out vec4 o;
uniform vec3 uEye,uSun,uSunC,uAmb,uSky,uHor,uPaint,uHeadP,uHeadD; uniform float uFog,uHead,uBrake; uniform vec4 uGhost; uniform float uHDR; uniform sampler2DShadow uMap; uniform sampler2D uNz; uniform float uTexel,uTm;
float ns(vec2 p){ return texture(uNz,p/256.).r; }
vec3 sky(vec3 d){ vec3 c=mix(uHor,uSky,smoothstep(0.,.55,d.y)); float s=max(dot(d,uSun),0.),s2=s*s,s4=s2*s2,s12=s4*s4*s4; float a=s12*s12; a*=a; a*=a; a*=a; return c+uSunC*(a*a*.7+s12*.05); }
/* painted-on detail for every world surface; cheap enough for the light renderer too */
vec3 glw=vec3(0.);
void pat(inout vec3 c, vec3 N, float dist){
  vec3 a=abs(N); bool side=a.y<.6; vec2 q=!side?vW.xz:a.x>a.z?vW.zy:vW.xy; float k=1.-smoothstep(260.,1000.,dist);
  if(vM==8){ c*=.72+.48*(ns(q*.16)*.6+ns(q*.9+7.)*.4);
    if(side){ vec2 g=abs(fract(q/vec2(40.,24.))-.5)*vec2(40.,24.); c*=1.-.34*k*(1.-smoothstep(.1,.45,min(20.-g.x,12.-g.y))); vec2 h=(fract(q/vec2(20.,12.))-.5)*vec2(20.,12.); c*=1.-.38*k*(1.-smoothstep(.35,.65,length(h))); c*=.82+.3*ns(vec2(q.x*.5,q.y*.02)); } }
  else if(vM==9){ if(side){ float r=abs(fract(q.x/5.)-.5)*2.; c*=mix(.9,.60+.52*smoothstep(.2,.62,r),k); float n=ns(q*vec2(.35,.09)+31.); c=mix(c,c*vec3(.60,.42,.32),smoothstep(.62,.8,n)*.55); } else c*=.76+.3*ns(q*.3); }
  else if(vM==10){ c=mix(vec3(.02),c,step(.5,fract((q.x+q.y)/9.))); c*=.75+.35*ns(q*.5); }
  else if(vM==11){ float p=(side?q.y:q.x)/4.5, b=floor(p); c*=.62+.34*ns(vec2(b*17.+3.,b*5.))+.26*ns(side?q*vec2(.12,1.7):q*vec2(1.7,.12)); c*=1.-.5*k*smoothstep(.86,.97,abs(fract(p)-.5)*2.); }
  else if(vM==12){ if(side){ vec2 z=vec2(11.,15.), w=floor(q/z), f=fract(q/z); float on=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8), r=texelFetch(uNz,ivec2(mod(w+vec2(floor(vP.x*.01)*7.,floor(vP.z*.01)*13.),256.)),0).r; c*=.8+.3*ns(q*.2);
      if(uHead>.2){ c=mix(c,vec3(.012,.016,.03),on*.8); glw=mix(vec3(1.,.66,.34),vec3(.62,.76,1.),step(.86,r))*on*step(.60,r)*(.35+.6*r); } else c=mix(c,uHor*uHor*.16,on*.85); } }
  else if(vM==13){ vec2 g=abs(fract(q/20.)-.5)*20.; c*=.76+.40*(ns(q*.07)*.6+ns(q*.9)*.4); c*=1.-.32*k*(1.-smoothstep(.12,.5,10.-max(g.x,g.y))); }
  else if(vM==14){ float row=floor(q.y/11.); vec2 w=vec2(q.x/24.+.5*mod(row,2.),q.y/11.), g=abs(fract(w)-.5)*vec2(24.,11.); c*=.72+.28*texelFetch(uNz,ivec2(mod(floor(w)*vec2(7.,13.),256.)),0).r+.26*ns(q*.6); c*=1.-.42*k*(1.-smoothstep(.15,.65,min(12.-g.x,5.5-g.y))); }
  else if(vM==17){ float n=ns(vW.xz*.035+uTm*vec2(.9,.5))+ns(vW.zx*.06-uTm*vec2(.7,1.1)); c*=.8+.25*n; }
  if(side&&(vM==8||vM==9||vM==14||vM==0)) c*=.74+.26*smoothstep(0.,14.,vW.y);
}
void main(){
  vec3 V=uEye-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(vM!=1&&vM!=2&&vM!=7&&dot(N,V)<0.) N=-N;
  if(uGhost.a>0.){ float rim=1.-abs(dot(N,V)); float scan=.82+.18*sin(vW.y*2.6); o=vec4(uGhost.rgb*(.42+1.15*rim*rim)*scan,1.)*uGhost.a*(.55+.45*rim); return; }
  vec3 c=vM==4?uPaint*vC:vC; c*=c; vec3 sp=vS.xyz/vS.w*.5+.5; float sh=1.;
  if(vM>7) pat(c,N,dist);
#ifdef LOW
  if(vM==1) c*=.74+.52*ns(vW.xz*.12); else if(vM==7) c*=.6+.72*ns(vW.xz*.2); else if(vM==2) c*=.86+.28*ns(vW.xz*.5);
  if(sp.x>0.&&sp.x<1.&&sp.y>0.&&sp.y<1.&&sp.z<1.) sh=texture(uMap,vec3(sp.xy,sp.z-.0012));
#else
  float spec=0.,gl=0.;
  if(vM==1){ float n=ns(vW.xz*.045)*.6+ns(vW.xz*.31)*.4; float f=ns(vW.xz*2.1), k=1.-smoothstep(60.,420.,dist); c*=.80+.30*n+.20*(f-.5)*k; N=normalize(N+vec3(f-.5,0.,ns(vW.zx*2.1+9.)-.5)*.3*k); }
  else if(vM==0&&distance(vP,vW)<.05){ vec3 a=abs(N); vec2 q=a.y>.6?vW.xz:a.x>a.z?vW.zy:vW.xy; float k=1.-smoothstep(200.,900.,dist), n=ns(q*.21)*.6+ns(q*1.3+5.)*.4, s=ns(vec2(q.x*1.1,q.y*.07)); c*=mix(1.,.72+.38*n+.20*s,.35+.65*k);
    if(a.y<.6){ vec2 g=abs(fract(q/vec2(26.,17.))-.5)*vec2(26.,17.); float e=min(13.-g.x,8.5-g.y); c*=1.-.42*k*(1.-smoothstep(.10,.34,e)); c*=.80+.20*smoothstep(0.,9.,q.y); }
    N=normalize(N+vec3(n-.5,ns(q.yx*.8)-.5,ns(q*.8+3.)-.5)*.26*k); spec=.12; gl=24.; } /* walls: panels, streaks, grime at the foot */
  else if(vM==2){ float n=ns(vW.xz*1.7)*.5+ns(vW.xz*.06)*.5; c*=.82+.36*n; spec=.10; gl=20.; }
  else if(vM==8||vM==14){ vec2 q=abs(N.y)>.6?vW.xz:vW.xy+vW.zy; N=normalize(N+vec3(ns(q*.8)-.5,ns(q*.7+3.)-.5,ns(q*.9+9.)-.5)*.22*(1.-smoothstep(160.,700.,dist))); spec=.06; gl=18.; } else if(vM==9||vM==10){ spec=.24; gl=30.; } else if(vM==13){ spec=.12; gl=26.; }
  else if(vM==17){ N=normalize(N+vec3(ns(vW.xz*.09+uTm*2.)-.5,0.,ns(vW.zx*.11-uTm*1.7)-.5)*.5); spec=.9; gl=140.; }
  else if(vM==7){ float n=ns(vW.xz*.09)*.5+ns(vW.xz*.55)*.5; c*=.66+.6*n; }
  else if(vM==4){ spec=.5; gl=90.; c*=.88+.2*ns(vP.xy*5.+vP.z*3.); } else if(vM==5){ spec=.5; gl=130.; } else if(vM==6){ spec=.35; gl=36.; }
  if(sp.x>0.&&sp.x<1.&&sp.y>0.&&sp.y<1.&&sp.z<1.){ float b=.0012; sh=0.; for(int i=0;i<4;i++) sh+=texture(uMap,vec3(sp.xy+vec2(float(i&1)-.5,float(i>>1)-.5)*1.6*uTexel,sp.z-b)); sh*=.25;
    vec2 e=abs(sp.xy-.5)*2.; sh=mix(sh,1.,smoothstep(.85,1.,max(e.x,e.y))); }
#endif
  float nl=max(dot(N,uSun),0.); vec3 skyT=mix(vec3(1.),normalize(uSky*uSky+.02)*1.6,.32), gnd=uHor*uHor*.6+.06; float hy=N.y*.5+.5; vec3 light=uAmb*mix(gnd*1.1,skyT,hy)*(.8+.06*hy)+uSunC*1.12*nl*sh;
  if(uHead>0.){ vec3 d=vW-uHeadP; float l=length(d); float cone=smoothstep(.80,.97,dot(d/l,uHeadD)); light+=vec3(1.,.93,.78)*uHead*cone*1.15*exp(-l*.0042)*(.35+.65*max(dot(N,-d/l),0.)); }
  vec3 col=c*light;
#ifdef LOW
  if(vM==17){ float f=1.-max(dot(N,V),0.); col=mix(col,uHor*uHor*.8,f*f*.7); }
  if(vM==4||vM==5){ float f=1.-max(dot(N,V),0.); col+=uHor*uHor*f*f*.22; }
#else
  if(gl>0.){ vec3 H=normalize(uSun+V); col+=uSunC*spec*pow(max(dot(N,H),0.),gl)*sh; if(vM==17){ float f=.03+.9*pow(1.-max(dot(N,V),0.),4.); vec3 e=sky(vec3(-V.x,abs(V.y)*.8+.03,-V.z)); col=mix(col,e*e,min(f,.85)); } if(vM>=4&&vM<7){ float f=.04+.96*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y)*.9+.02; vec3 e=sky(R); float dark=smoothstep(-.15,.12,reflect(-V,N).y); e=mix(vec3(.16),e,dark); col+=e*e*(vM==6?.34:vM==5?f*.9+.07:f*.85+.055); } }
#endif
  if(vM==3){ float b=vC.r>.8&&vC.g<.1?mix(.55,1.5,uBrake):1.; col=c*b; }
  col+=glw;
  float fg=1.-exp(-dist*dist*uFog*uFog*1.6-dist*uFog*.18);
#ifdef LOW
  vec3 hz=uHor;
#else
  vec3 hz=sky(normalize(vec3(-V.x,max(-V.y,0.)*.4,-V.z)));
#endif
  col=mix(col,hz*hz,fg*(vM==3?.6:1.));
  if(uHDR>.5) o=vec4(col,1.); else { col=col/(1.+.22*dot(col,vec3(.333))); o=vec4(sqrt(col),1.); }
}`;
const VS_SKY = `#version 300 es
out vec2 p; void main(){ p=vec2(float(gl_VertexID&1)*4.-1.,float(gl_VertexID>>1)*4.-1.); gl_Position=vec4(p,1.,1.); }`;
const FS_SKY = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform vec3 uF,uR,uU,uSky,uHor,uSun,uSunC; uniform vec2 uT; uniform float uNight,uHDR; uniform sampler2D uNz;
float h2(vec2 q){ q=fract(q*vec2(.1031,.1030)); q+=dot(q,q.yx+33.33); return fract((q.x+q.y)*q.x); }
float ns(vec2 q){ return textureLod(uNz,q/256.,0.).r; }
void main(){ vec3 d=normalize(uF+uR*p.x*uT.x+uU*p.y*uT.y); vec3 c=mix(uHor,uSky,smoothstep(0.,.55,d.y)); float s=max(dot(d,uSun),0.);
  if(d.y>.02){ vec2 q=d.xz/(d.y+.12)*2.2; float n=ns(q+vec2(91.,37.))*.55+ns(q*2.3)*.3+ns(q*5.1)*.15; float k=smoothstep(.5,.85,n)*smoothstep(.02,.2,d.y); c=mix(c,mix(uHor*1.05+.06,vec3(1.),.35)*(uNight>.5?.28:1.),k*.65);
    if(uNight>.5){ vec2 g=floor(d.xz/(d.y+.3)*170.); c+=step(.9965,h2(g))*(1.-k)*.7; } }
  c+=uSunC*(pow(s,900.)*1.2+pow(s,14.)*.07)*(uNight>.5?.5:1.); o=vec4(uHDR>.5?c*c:c,1.); }`;
const VS_D = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uVP,uM; void main(){ gl_Position=uVP*uM*vec4(aP,1.); }`;
const FS_D = `#version 300 es
precision mediump float; void main(){}`;
const VS_P = `#version 300 es
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform float uS; out vec4 c; void main(){ gl_Position=uVP*vec4(aP.xyz,1.); gl_PointSize=clamp(aP.w*uS/gl_Position.w,1.,400.); c=aC; }`;
const FS_P = `#version 300 es
precision mediump float; in vec4 c; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d); o=c*a; }`;
const VS_K = `#version 300 es
layout(location=0) in vec4 aP; uniform mat4 uVP; out float a; void main(){ gl_Position=uVP*vec4(aP.xyz,1.); gl_Position.z-=.0004*gl_Position.w; a=aP.w; }`;
const FS_K = `#version 300 es
precision mediump float; in float a; out vec4 o; uniform vec3 uC; void main(){ o=vec4(uC*a,a); }`;

// Post: bloom and filmic grading on an HDR image.
const FS_B = `#version 300 es
precision highp float; uniform sampler2D uT; uniform vec2 uD; uniform float uCut; out vec4 o;
void main(){ vec2 q=gl_FragCoord.xy*uD; vec2 px=1./vec2(textureSize(uT,0)); vec3 c=vec3(0.);
  if(uCut>0.){ for(int i=0;i<4;i++){ vec3 s=min(texture(uT,q+(vec2(float(i&1),float(i>>1))-.5)*px*2.).rgb,vec3(8.)); float l=max(s.r,max(s.g,s.b)); c+=s*smoothstep(uCut,uCut*2.,l); } c*=.25; }
  else { vec2 d=uCut<-1.5?vec2(0.,px.y):vec2(px.x,0.); float w=0.; for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)*.09); c+=texture(uT,q+d*float(i)*1.35).rgb*k; w+=k; } c/=w; } o=vec4(c,1.); }`;
const FS_F = `#version 300 es
precision highp float; uniform sampler2D uT; uniform vec2 uD; out vec4 o;
void main(){ vec2 q=gl_FragCoord.xy*uD; vec3 c=texture(uT,q).rgb; vec2 v=q-.5; c*=1.-dot(v,v)*.5; c*=1.08;
  c=clamp((c*(2.2*c+.08))/(c*(2.05*c+.62)+.13),0.,1.); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); o=vec4(pow(max(c,0.),vec3(.4545)),1.); }`;

/* ---------- pooled particles ---------- */
const PMAX = 900;
const Particles = {
  x: new Float32Array(PMAX), y: new Float32Array(PMAX), z: new Float32Array(PMAX), vx: new Float32Array(PMAX), vy: new Float32Array(PMAX), vz: new Float32Array(PMAX),
  t: new Float32Array(PMAX), life: new Float32Array(PMAX), s0: new Float32Array(PMAX), s1: new Float32Array(PMAX), r: new Float32Array(PMAX), g: new Float32Array(PMAX), b: new Float32Array(PMAX),
  a: new Float32Array(PMAX), add: new Uint8Array(PMAX), grav: new Float32Array(PMAX), next: 0, buf: new Float32Array(PMAX * 8), count: 0,
  spawn(x, y, z, vx, vy, vz, life, s0, s1, col, alpha, add, grav) {
    const i = this.next; this.next = (i + 1) % PMAX;
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.t[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    this.r[i] = col[0]; this.g[i] = col[1]; this.b[i] = col[2]; this.a[i] = alpha; this.add[i] = add; this.grav[i] = grav;
  },
  clear() { this.life.fill(0); this.t.fill(1); },
  update(dt) {
    let n = 0; const b = this.buf, drag = Math.exp(-1.6 * dt);
    for (let i = 0; i < PMAX; i++) {
      if (this.t[i] >= this.life[i]) continue;
      this.t[i] += dt; const u = Math.min(1, this.t[i] / this.life[i]);
      this.vy[i] -= this.grav[i] * dt; if (!this.grav[i]) { this.vx[i] *= drag; this.vy[i] *= drag; this.vz[i] *= drag; }
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      const a = this.a[i] * (1 - u) * Math.min(1, u * 12 + 0.2), o = n++ * 8;
      b[o] = this.x[i]; b[o + 1] = this.y[i]; b[o + 2] = this.z[i]; b[o + 3] = lerp(this.s0[i], this.s1[i], u);
      b[o + 4] = this.r[i] * a; b[o + 5] = this.g[i] * a; b[o + 6] = this.b[i] * a; b[o + 7] = this.add[i] ? 0 : a;
    }
    this.count = n;
  }
};

/* ---------- renderer ---------- */
const R3 = {
  gl: null, ok: false, W: 1, H: 1, dpr: 1, quality: 1, touch: false, ghostMax: 3,
  init(canvas) {
    this.cv = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
    canvas.addEventListener('webglcontextrestored', () => { this.setup(); restoreWorld(); });
    this.setup();
    this.vp = mat(); this.proj = mat(); this.view = mat(); this.sh = mat(); this.sv = mat(); this.sp = mat(); this.m = mat(); this.m2 = mat(); this.m3 = mat(); this.id = mat(); pose(this.id, 0, 0, 0, 0, 0, 0);
    this.cam = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, yaw: 0, fov: 1.1, shake: 0, t: 0, h: 0, snap: true, ux: 0, uy: 1, uz: 0 };
    return true;
  },
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  },
  /** Upload 10-float vertices as 20 packed bytes. Equal corners are shared through an index buffer, so the GPU transforms each one once. */
  mesh(data, cast = true) {
    const gl = this.gl, n = data.length / 10, buf = new ArrayBuffer((n + 1) * 20), f = new Float32Array(buf), s = new Int8Array(buf), u = new Uint8Array(buf), W = new Uint32Array(buf), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    let cap = 16; while (cap < n * 1.7) cap <<= 1; const table = new Int32Array(cap).fill(-1), ix = new Uint32Array(n); let used = 0;
    for (let i = 0; i < n; i++) { const o = i * 10, q = used * 5, w = used * 20; for (let k = 0; k < 3; k++) { const v = f[q + k] = data[o + k] + 0; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; }
      const x = data[o + 3], y = data[o + 4], z = data[o + 5], l = 127 / (Math.sqrt(x * x + y * y + z * z) || 1); s[w + 12] = x * l; s[w + 13] = y * l; s[w + 14] = z * l;
      for (let k = 0; k < 3; k++) u[w + 16 + k] = clamp(data[o + 6 + k], 0, 1) * 255 + 0.5; u[w + 19] = data[o + 9];
      let h = Math.imul(W[q], 73856093) ^ Math.imul(W[q + 1], 19349663) ^ Math.imul(W[q + 2], 83492791) ^ Math.imul(W[q + 3], 2654435761) ^ Math.imul(W[q + 4], 40503); h = (h ^ (h >>> 15)) & (cap - 1);
      for (;;) { const t = table[h]; if (t < 0) { table[h] = used; ix[i] = used++; break; } const p = t * 5; if (W[p] === W[q] && W[p + 1] === W[q + 1] && W[p + 2] === W[q + 2] && W[p + 3] === W[q + 3] && W[p + 4] === W[q + 4]) { ix[i] = t; break; } h = (h + 1) & (cap - 1); } }
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), small = used < 65536; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 0, used * 20), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, small ? new Uint16Array(ix) : ix, gl.STATIC_DRAW);
    for (let l = 0; l < 3; l++) gl.enableVertexAttribArray(l); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16); gl.bindVertexArray(null);
    return { vao, vb, ib, n, nv: used, it: small ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, cast, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, cz: (a[2] + b[2]) / 2, r: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 };
  },
  draw(m) { const gl = this.gl; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.it, 0); },
  free(m) { if (!m) return; const gl = this.gl; for (const b of [m.vb, m.ib]) gl.deleteBuffer(b); gl.deleteVertexArray(m.vao); },
  /** Cut one big triangle soup into map squares so off-screen parts are skipped; bare ground casts no shadow. */
  split(data) {
    const tri = data.length / 30, key = new Int32Array(tri), size = new Map(), out = [];
    for (let i = 0; i < tri; i++) { const o = i * 30, k = ((Math.floor((data[o] + data[o + 10] + data[o + 20]) / 1200) + 512) * 1024 + Math.floor((data[o + 2] + data[o + 12] + data[o + 22]) / 1200) + 512) * 2 + (data[o + 9] === M_GROUND || data[o + 9] === M_TILE || data[o + 9] === M_WATER ? 1 : 0); key[i] = k; size.set(k, (size.get(k) || 0) + 1); }
    for (const [k, n] of size) size.set(k, { a: new Float32Array(n * 30), n: 0 });
    for (let i = 0; i < tri; i++) { const c = size.get(key[i]); c.a.set(data.subarray(i * 30, i * 30 + 30), c.n); c.n += 30; }
    for (const [k, c] of size) out.push(this.mesh(c.a, !(k & 1))); return out;
  },
  setup() {
    const gl = this.gl; this.progs = {}; this.PS = this.program(VS_SKY, FS_SKY); this.PD = this.program(VS_D, FS_D); this.PP = this.program(VS_P, FS_P); this.PK = this.program(VS_K, FS_K); this.hdr = !!gl.getExtension('EXT_color_buffer_float'); this.fb = null; this.smT = null;
    this.empty = gl.createVertexArray();
    // tiling noise, so the shaders read texture instead of computing it per pixel
    const px = new Uint8Array(65536), rnd = seeded(9); for (let i = 0; i < 65536; i++) px[i] = rnd() * 256; this.nzT = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.nzT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    const dyn = (bytes, spec) => { const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW); spec.forEach(([s, st, o], l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, st, o); }); return { vao, vb }; };
    this.pm = dyn(PMAX * 32, [[4, 32, 0], [4, 32, 16]]); this.SK = 2400; this.skq = new Float32Array(24); this.skN = 0; this.skUsed = 0; this.km = dyn(this.SK * 96, [[4, 16, 0]]);
    this.world = []; this.ok = true; this.W = this.H = 1; this.tier = -1; this.setLevel(this.level);
  },
  /** Quality ladder. Tier 0 draws straight to the screen with the cheap shader; tiers 1 and 2 add world shadows, bloom and smoothing. */
  LEVELS: [[0, 0.53], [0, 0.69], [0, 0.86], [1, 0.8], [1, 1], [2, 1]], level: 2, tier: -1,
  setLevel(n) {
    this.level = n = clamp(n, 0, 5); const [t, q] = this.LEVELS[n], gl = this.gl; this.quality = q;
    if (t !== this.tier) { this.tier = t; this.SM = [512, 1024, 2048][t]; if (this.smT) { gl.deleteTexture(this.smT); gl.deleteFramebuffer(this.smF); }
      this.smT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.smT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.SM, this.SM);
      for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.smF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.smF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.smT, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const P = this.progs; if (t === 0) this.P = P.low || (P.low = this.program(VS, FS.replace('\n', '\n#define LOW\n'))); else { this.P = P.full || (P.full = this.program(VS, FS)); this.PB = P.b || (P.b = this.program(VS_SKY, FS_B)); this.PF = P.f || (P.f = this.program(VS_SKY, FS_F)); }
      this.W = this.H = 0; }
    this.resize();
  },
  setTheme(name, dirt) {
    const T = this.T = THEMES[name]; this.sky = new Float32Array(hex(T.sky)); this.hor = new Float32Array(hex(T.hor)); const l = Math.hypot(...T.sun); this.sun = new Float32Array(T.sun.map(v => v / l)); this.sunC = new Float32Array(T.sunC); this.amb = new Float32Array(T.amb);
    this.dust = hex(T.dust); this.smoke = hex(T.smoke); this.skC = new Float32Array(dirt ? [0.16, 0.1, 0.06] : T.flakes ? [0.25, 0.3, 0.36] : [0.04, 0.04, 0.045]);
    this.clearSkids(); Particles.clear(); this.cam.snap = true;
  },
  clearSkids() { this.skN = this.skUsed = 0; },
  /** One dark tire mark quad in a ring buffer on the GPU. */
  skid(x1, y1, z1, x2, y2, z2, w, a) {
    const gl = this.gl, q = this.skq, dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w; let k = 0;
    const p = (x, y, z) => { q[k++] = x; q[k++] = y; q[k++] = z; q[k++] = a; };
    p(x1 + nx, y1, z1 + nz); p(x2 + nx, y2, z2 + nz); p(x2 - nx, y2, z2 - nz); p(x1 + nx, y1, z1 + nz); p(x2 - nx, y2, z2 - nz); p(x1 - nx, y1, z1 - nz);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.km.vb); gl.bufferSubData(gl.ARRAY_BUFFER, this.skN * 96, q); this.skN = (this.skN + 1) % this.SK; this.skUsed = Math.min(this.SK, this.skUsed + 1);
  },
  resize() {
    if (!this.ok) return; this.dpr = Math.min(window.devicePixelRatio || 1, [1, 1.25, 2][this.tier]) * this.quality;
    const w = Math.max(1, Math.round(innerWidth * this.dpr)), h = Math.max(1, Math.round(innerHeight * this.dpr));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    if (this.W !== w || this.H !== h) { this.W = w; this.H = h; this.targets(); }
  },
  /** Multisampled HDR target plus two small bloom pyramids. Falls back to direct drawing if unsupported. */
  targets() {
    const gl = this.gl; if (!this.hdr || !this.ok) return; if (!this.tier && !this.fb) return;
    if (this.fb) { for (const f of this.fb.f) gl.deleteFramebuffer(f); for (const x of this.fb.t) gl.deleteTexture(x); for (const r of this.fb.r) gl.deleteRenderbuffer(r); this.fb = null; } if (!this.tier) return;
    const F = this.fb = { f: [], t: [], r: [], w: [], h: [] }, ms = Math.min(this.tier === 1 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
    const tex = (w, h) => { const x = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); F.f.push(f); F.t.push(x); F.w.push(w); F.h.push(h); };
    const W = this.W, H = this.H, q = k => [Math.max(1, W >> k), Math.max(1, H >> k)]; tex(W, H); tex(...q(2)); tex(...q(2)); tex(...q(4)); tex(...q(4)); // tier 1 uses a single bloom size
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); F.ms = f; F.f.push(f);
    for (const [fmt, at] of [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); F.r.push(r); }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.hdr = false; this.fb = null; } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  post() {
    const gl = this.gl, F = this.fb; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.f[0]); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.empty); gl.useProgram(this.PB.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.PB.u.uT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); gl.useProgram(this.PF.p); const U = this.PF.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, F.t[0]); gl.uniform1i(U.uT, 0); gl.uniform2f(U.uD, 1 / this.W, 1 / this.H); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
  },
  visible(m) { // bounding sphere against the view frustum
    const v = this.vp;
    for (let i = 0; i < 5; i++) { const ax = i >> 1, s = i & 1 ? -1 : 1, r = i === 4 ? 2 : ax;
      const a = v[3] + s * v[r], b = v[7] + s * v[4 + r], c = v[11] + s * v[8 + r], d = v[15] + s * v[12 + r];
      if (a * m.cx + b * m.cy + c * m.cz + d < -m.r * Math.hypot(a, b, c)) return false; }
    return true;
  },
};
const $ = (() => { const c = {}; return id => c[id] || (c[id] = document.getElementById(id)); })();
const put = (el, t) => { if (el._t !== t) el.textContent = el._t = t; };
const DT = 1 / 120, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const Store = makeStore('scrapstorm.v1.'), Shared = makeStore('afterimage.v2.');
const SHARED = { gfx: 'auto', volume: 0.7, muted: true, reduced: false, quiet: 1 };
const OWN = { sens: 1, turn: 1, assist: true, auto: false, aimKey: 'auto', scope: 1, fov: 95, diff: 1, skin: 0, gun: 1, map: 0, level: -1 };
function loadSettings() {
  const s = { ...SHARED, ...OWN }, a = Shared.get('settings') || {}, b = Store.get('settings') || {};
  try { s.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* older browser */ }
  for (const k in SHARED) if (typeof a[k] === typeof SHARED[k]) s[k] = a[k]; if (!a.quiet) { s.muted = true; s.quiet = 1; }
  for (const k in OWN) if (typeof b[k] === typeof OWN[k]) s[k] = b[k];
  const r = (k, lo, hi) => { s[k] = Number.isFinite(s[k]) ? clamp(s[k], lo, hi) : { ...SHARED, ...OWN }[k]; }; r('sens', 0.2, 3); r('scope', 0.3, 2); if (!['auto', 'hold', 'tap'].includes(s.aimKey)) s.aimKey = 'auto'; r('turn', 0.4, 2.5); r('fov', 75, 110); r('volume', 0, 1);
  for (const [k, n] of [['diff', 3], ['skin', 10], ['gun', 6], ['map', 4]]) s[k] = Math.floor(clamp(+s[k] || 0, 0, n - 1)); if (!['auto', 'low', 'med', 'high'].includes(s.gfx)) s.gfx = 'auto'; return s;
}
let settings = loadSettings();
function saveSettings() { const a = Shared.get('settings') || {}, b = {}; for (const k in SHARED) a[k] = settings[k]; for (const k in OWN) b[k] = settings[k]; Shared.set('settings', a); Store.set('settings', b); }

/* ---------- sound: short made-up noises, nothing before the first input ---------- */
const Sound = {
  ctx: null,
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {}); return; } if (settings.muted) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { const c = this.ctx = new AC(), comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(comp); this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.volume(); } catch (e) { this.ctx = null; }
  },
  volume() { if (this.ctx) this.master.gain.setTargetAtTime(settings.muted ? 0 : settings.volume * 0.8, this.ctx.currentTime, 0.02); },
  tone(f, dur, type = 'square', vol = 0.15, f2 = f, at = 0) { if (!this.ctx || settings.muted) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a); a.connect(this.master); o.start(t); o.stop(t + dur); },
  boom(f, dur, vol) { if (!this.ctx || settings.muted) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(90, t + dur); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(a); a.connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur); },
  /** Filtered noise: hi and lo cut away the ends, sweep moves the top down. */
  hiss(lo, hi, dur, vol, sweep = 1, at = 0) { if (!this.ctx || settings.muted) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), h = c.createBiquadFilter(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; h.type = 'highpass'; h.frequency.value = lo; b.type = 'lowpass'; b.frequency.setValueAtTime(hi, t); b.frequency.exponentialRampToValueAtTime(Math.max(60, hi * sweep), t + dur); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(h); h.connect(b); b.connect(a); a.connect(this.master); s.start(t, Math.random() * 0.6); s.stop(t + dur); },
  /** A gunshot is a sharp crack, a body, a low thump and a short echo. */
  shot(i, vol = 1) { const [crack, body, dur, thump, tv, tail] = [[5200, 2300, .11, 190, .34, .16], [6000, 2700, .085, 170, .3, .14], [3600, 1500, .2, 105, .6, .34], [7000, 1900, .24, 88, .62, .62], [1500, 800, .22, 74, .6, .3], [4600, 2000, .08, 140, .36, .12]][i];
    this.hiss(1800, crack * 2, .025, .5 * vol); this.hiss(90, body, dur, .55 * vol, .22); this.tone(thump, dur * 1.1, 'sine', tv * vol, thump * .45); this.hiss(200, body * .6, tail, .13 * vol, .3, .03); },
  step(vol) { this.hiss(120, 900, .05, .07 * vol, .4); },
  clack(at = 0, v = .16) { this.hiss(1500, 7000, .03, v, .6, at); this.tone(900, .03, 'square', v * .16, 420, at); },
  dash() { this.hiss(300, 5200, .26, .3, .12); },
  hyper(on) { if (on) { this.tone(720, .7, 'sawtooth', .09, 90); this.tone(120, .8, 'sine', .4, 48); this.hiss(200, 6000, .7, .22, .05); } else { this.tone(110, .4, 'sine', .3, 330); this.hiss(200, 1200, .35, .12, 4); } },
  click() { this.tone(520, 0.035, 'triangle', 0.09, 760); }
};