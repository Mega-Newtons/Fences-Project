// Fences · js/worlds/prison.js
// Stop 2: a state penitentiary exercise yard, 1930s. Troy learns baseball here.
//
// PORTED from reference/prison-yard-1962.html. The modelling, people and ball-game code is the
// original, kept as written. What changed in the port:
//   - uses the shared renderer/camera from scene.js (no OrbitControls, views, URL options or API)
//   - everything is added to `root` so scene.js can show/hide the whole world
//   - built in small slices (await step()) so the page never freezes
//   - 1930s: no bus, no pickup, no floodlight poles; "1962" only survives as the random seed
//     (kept so the layout of people, trees and houses stays the same)
//   - day only, cold and faded (DAY below); shadow map 2048

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function createPrison(renderer) {
  const root = new THREE.Group();
  root.visible = false;
  const fog = new THREE.Fog(0xd8d3c2, 120, 640);

  let tickFn = null, skyMesh = null, starsMesh = null, applyDay = null;

  async function build(step) {
    await step("setup");
    const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
    await step("setup");
    const MOBILE = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 560;
    await step("setup");
    function rng(a){ return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
    await step("setup");
    const R = rng(1962);
    await step("setup");
    const rr=(a,b)=>a+(b-a)*R(), pick=a=>a[Math.floor(R()*a.length)];
    await step("setup");
    const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
    await step("setup");
    const smooth=(a,b,v)=>{ const t=clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); };
    await step("setup");
    const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    await step("setup");
    const angDiff=(a,b)=>{ let d=b-a; while(d>Math.PI)d-=Math.PI*2; while(d<-Math.PI)d+=Math.PI*2; return d; };
    await step("setup");
    const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), V2=(x,y)=>new THREE.Vector2(x,y);
    await step("setup");
    const S45=Math.SQRT1_2;
    await step("setup");
    function makeNoise(seed){ const r=rng(seed), P=new Uint16Array(512), p=[...Array(256).keys()];
      for(let i=255;i>0;i--){ const j=Math.floor(r()*(i+1)); [p[i],p[j]]=[p[j],p[i]]; }
      for(let i=0;i<512;i++) P[i]=p[i&255]; const G=new Float32Array(256); for(let i=0;i<256;i++) G[i]=r();
      return (x,y)=>{ const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, X=xi&255, Y=yi&255;
        const a=G[P[P[X]+Y]], b=G[P[P[X+1]+Y]], c=G[P[P[X]+Y+1]], d=G[P[P[X+1]+Y+1]];
        const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }; }
    await step("setup");
    const N1=makeNoise(11);
    await step("setup");
    function fbm(x,y,o=4){ let s=0,a=.5,f=1,n=0; for(let i=0;i<o;i++){ s+=a*N1(x*f,y*f); n+=a; a*=.5; f*=2.03; } return s/n; }
    await step("setup");
    const STENCIL='"Allerta Stencil", Impact, "Arial Black", sans-serif';
    await step("setup");
    const TYPE='"Special Elite", "Courier New", monospace';
    await step("setup");
    // Canvas textures below use these fonts. step.wait() = waiting, not work (kept out of the timings)
    try{ await step.wait(Promise.race([Promise.all([document.fonts.load('64px "Allerta Stencil"'), document.fonts.load('32px "Special Elite"')]), new Promise(r=>setTimeout(r,2500))])); }catch(e){}
    await step("setup");
    const ANISO=Math.min(8, renderer.capabilities.getMaxAnisotropy());
    await step("geometry helpers");
    const UNIT_BOX=new THREE.BoxGeometry(1,1,1), CYL6=new THREE.CylinderGeometry(1,1,1,6);
    await step("geometry helpers");
    function prep(geo){ const g=geo.index?geo.toNonIndexed():geo.clone();
      for(const k of Object.keys(g.attributes)) if(!['position','normal','uv','color'].includes(k)) g.deleteAttribute(k);
      if(!g.attributes.uv) g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
      if(!g.attributes.normal) g.computeVertexNormals(); g.clearGroups(); return g; }
    await step("geometry helpers");
    function boxUV(g,s){ const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
      for(let i=0;i<p.count;i++){ const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i)); let u,v;
        if(ay>=ax&&ay>=az){u=p.getX(i);v=p.getZ(i);} else if(ax>=az){u=p.getZ(i);v=p.getY(i);} else {u=p.getX(i);v=p.getY(i);}
        uv.setXY(i,u/s,v/s); } uv.needsUpdate=true; }
    await step("geometry helpers");
    function M(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){ return new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V3(sx,sy,sz)); }
    await step("geometry helpers");
    const Mx=(x,z,yaw,y=0)=>M(x,y,z,0,yaw,0);
    await step("geometry helpers");
    const yawOf=m=>Math.atan2(m.elements[8],m.elements[10]);
    await step("geometry helpers");
    function alignM(a,b,sx=1,sz=1){ const d=V3().subVectors(b,a), len=d.length(); const q=new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),d.normalize()); return new THREE.Matrix4().compose(V3().addVectors(a,b).multiplyScalar(.5),q,V3(sx,len,sz)); }
    await step("geometry helpers");
    class Batch{
      constructor(){ this.m=new Map(); }
      add(geo,mat,m,s=0,flat=false){ const g=prep(geo); if(m) g.applyMatrix4(m); if(flat) g.computeVertexNormals(); if(s) boxUV(g,s);
        let l=this.m.get(mat); if(!l){ l=[]; this.m.set(mat,l); } l.push(g); return g; }
      box(mat,base,w,h,d,x,y,z,ry=0,s=0,rx=0,rz=0){ const m=M(x,y,z,rx,ry,rz,w,h,d); return this.add(UNIT_BOX,mat,base?base.clone().multiply(m):m,s); }
      cyl(mat,base,rt,rb,h,x,y,z,seg=12,rx=0,ry=0,rz=0,s=0){ const m=M(x,y,z,rx,ry,rz); return this.add(new THREE.CylinderGeometry(rt,rb,h,seg),mat,base?base.clone().multiply(m):m,s); }
      beam(mat,a,b,t,round=false){ return this.add(round?CYL6:UNIT_BOX,mat,alignM(a,b,t,t)); }
      build(parent,cast=true,receive=true){ for(const [mat,l] of this.m){ const mesh=new THREE.Mesh(mergeGeometries(l,false),mat); mesh.castShadow=cast; mesh.receiveShadow=receive; mesh.matrixAutoUpdate=false; parent.add(mesh); } this.m.clear(); }
    }
    await step("geometry helpers");
    const B=new Batch();
    await step("geometry helpers");
    const WIRE=[];
    await step("geometry helpers");
    const wire=(a,b)=>WIRE.push(a.x,a.y,a.z,b.x,b.y,b.z);
    await step("geometry helpers");
    const CH={p:[],n:[],u:[]};
    await step("geometry helpers");
    function chainQuad(a,b,d,c){ // a,b = bottom edge; d above a; c above b
      const T=.42, len=a.distanceTo(b), h=a.distanceTo(d), v0=a.y/T;
      const n=V3().subVectors(b,a).cross(V3().subVectors(d,a)).normalize();
      const P=[a,b,c,a,c,d], U=[[0,v0],[len/T,v0],[len/T,v0+h/T],[0,v0],[len/T,v0+h/T],[0,v0+h/T]];
      for(let i=0;i<6;i++){ CH.p.push(P[i].x,P[i].y,P[i].z); CH.n.push(n.x,n.y,n.z); CH.u.push(U[i][0],U[i][1]); } }
    await step("procedural textures");
    function canvasTex(w,h,draw,{srgb=true,repeat=true}={}){ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); draw(x,w,h);
      const t=new THREE.CanvasTexture(c); if(srgb) t.colorSpace=THREE.SRGBColorSpace; if(repeat){ t.wrapS=t.wrapT=THREE.RepeatWrapping; } t.anisotropy=ANISO; return t; }
    await step("procedural textures");
    function blob(x,w,h,cx,cy,r,rgb,a){ for(const ox of [-w,0,w]) for(const oy of [-h,0,h]){ const X=cx+ox, Y=cy+oy; if(X+r<0||X-r>w||Y+r<0||Y-r>h) continue;
      const g=x.createRadialGradient(X,Y,0,X,Y,r); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(1,`rgba(${rgb},0)`); x.fillStyle=g; x.fillRect(X-r,Y-r,2*r,2*r); } }
    await step("procedural textures");
    function speckle(x,w,h,n,a){ for(let i=0;i<n;i++){ const v=R()<.5?30:235; x.fillStyle=`rgba(${v},${v},${v},${a*R()})`; const s=.6+R()*1.6; x.fillRect(R()*w,R()*h,s,s); } }
    await step("procedural textures");
    function fitFont(x,text,maxW,size,font){ x.font=`${size}px ${font}`; const m=x.measureText(text).width; if(m>maxW){ size=Math.floor(size*maxW/m); x.font=`${size}px ${font}`; } return size; }
    await step("procedural textures");
    function weather(x,w,h,n=60){ for(let i=0;i<n;i++) blob(x,w,h,R()*w,R()*h,rr(6,40),R()<.6?'90,70,45':'255,250,235',rr(.04,.12)); speckle(x,w,h,w*h/90,.18); }
    await step("procedural textures");
    const texConcrete=canvasTex(512,512,(x,w,h)=>{ x.fillStyle='#a8a499'; x.fillRect(0,0,w,h);
      for(let i=0;i<500;i++) blob(x,w,h,R()*w,R()*h,rr(8,70),R()<.55?'72,68,60':'214,208,196',rr(.03,.09));
      for(let k=0;k<8;k++){ const y=Math.round(k*h/8); x.fillStyle='rgba(70,66,58,.22)'; x.fillRect(0,y,w,2); x.fillStyle='rgba(235,230,220,.10)'; x.fillRect(0,y+2,w,1); }
      for(const vx of [0,w/2]){ x.fillStyle='rgba(55,52,46,.33)'; x.fillRect(vx,0,3,h); }
      for(let i=0;i<70;i++){ const sx=R()*w, len=rr(h*.08,h*.6), sw=rr(1.5,7); const g=x.createLinearGradient(0,0,0,len); g.addColorStop(0,`rgba(48,44,38,${rr(.15,.4)})`); g.addColorStop(1,'rgba(48,44,38,0)'); x.fillStyle=g; x.fillRect(sx,0,sw,len); }
      speckle(x,w,h,9000,.18); });
    await step("procedural textures");
    const texBrick=canvasTex(512,512,(x,w,h)=>{ x.fillStyle='#8c8476'; x.fillRect(0,0,w,h); const rows=24, cols=8, bh=h/rows, bw=w/cols;
      for(let r=0;r<rows;r++){ const off=(r%2)*bw/2; for(let c=-1;c<cols;c++){ x.fillStyle=`hsl(${rr(22,32)},${rr(22,36)}%,${rr(50,62)-(R()<.08?13:0)}%)`; x.fillRect(c*bw+off+1.6,r*bh+1.6,bw-3.2,bh-3.2); } }
      for(let i=0;i<300;i++) blob(x,w,h,R()*w,R()*h,rr(10,60),R()<.6?'60,50,40':'230,220,200',rr(.03,.08)); speckle(x,w,h,7000,.2); });
    await step("procedural textures");
    const texWood=canvasTex(512,512,(x,w,h)=>{ x.fillStyle='#8f8068'; x.fillRect(0,0,w,h); const pl=8, ph=h/pl;
      for(let p=0;p<pl;p++){ const l=rr(-14,10); x.fillStyle=l<0?`rgba(40,34,26,${-l/100})`:`rgba(255,250,235,${l/100})`; x.fillRect(0,p*ph,w,ph); x.fillStyle='rgba(40,32,24,.55)'; x.fillRect(0,p*ph,w,2);
        for(let g=0;g<14;g++){ x.strokeStyle=`rgba(50,40,30,${rr(.05,.16)})`; x.lineWidth=rr(.6,1.6); x.beginPath(); const y0=p*ph+rr(3,ph-3); x.moveTo(0,y0); for(let s=1;s<=8;s++) x.lineTo(s*w/8,y0+Math.sin(s*1.3+g)*rr(.5,2.2)); x.stroke(); } }
      speckle(x,w,h,4000,.15); });
    await step("procedural textures");
    const texRoof=canvasTex(256,256,(x,w,h)=>{ x.fillStyle='#55534e'; x.fillRect(0,0,w,h); for(let i=0;i<80;i++) blob(x,w,h,R()*w,R()*h,rr(8,40),R()<.5?'30,30,28':'120,118,110',rr(.05,.15)); speckle(x,w,h,5000,.3); });
    await step("procedural textures");
    const texSteel=canvasTex(512,512,(x,w,h)=>{ x.fillStyle='#3e5046'; x.fillRect(0,0,w,h);
      for(let i=0;i<120;i++) blob(x,w,h,R()*w,R()*h,rr(10,60),R()<.5?'30,38,34':'90,105,95',rr(.05,.12));
      x.strokeStyle='rgba(20,26,22,.8)'; x.lineWidth=6; x.strokeRect(10,10,w-20,h-20); x.beginPath(); x.moveTo(w/2,10); x.lineTo(w/2,h-10); x.moveTo(10,h/2); x.lineTo(w-10,h/2); x.stroke();
      x.strokeStyle='rgba(140,155,145,.25)'; x.lineWidth=2; x.strokeRect(17,17,w-34,h-34);
      const rivet=(a,b)=>{ x.fillStyle='rgba(15,20,17,.7)'; x.beginPath(); x.arc(a+1,b+1,3.4,0,7); x.fill(); x.fillStyle='rgba(150,165,155,.55)'; x.beginPath(); x.arc(a,b,2.6,0,7); x.fill(); };
      for(let yy=24;yy<h;yy+=26) for(const xx of [24,w/2-13,w/2+13,w-24]) rivet(xx,yy);
      for(let xx=50;xx<w-30;xx+=26) for(const yy of [24,h/2-13,h/2+13,h-24]) rivet(xx,yy);
      for(let i=0;i<40;i++){ const sx=R()*w, sy=R()*h, l=rr(20,120); const g=x.createLinearGradient(0,sy,0,sy+l); g.addColorStop(0,'rgba(120,70,35,.35)'); g.addColorStop(1,'rgba(120,70,35,0)'); x.fillStyle=g; x.fillRect(sx,sy,rr(1,4),l); }
      speckle(x,w,h,3000,.15); },{repeat:false});
    await step("procedural textures");
    const texChain=canvasTex(128,128,(x,w,h)=>{ x.clearRect(0,0,w,h); x.strokeStyle='rgba(196,200,198,1)'; x.lineWidth=3.4; const st=w/4;
      for(let i=-4;i<=8;i++){ x.beginPath(); x.moveTo(i*st,0); x.lineTo(i*st+h,h); x.stroke(); x.beginPath(); x.moveTo(i*st,0); x.lineTo(i*st-h,h); x.stroke(); } });
    await step("procedural textures");
    const texGrass=canvasTex(512,512,(x,w,h)=>{ x.fillStyle='#8c8758'; x.fillRect(0,0,w,h);
      for(let i=0;i<420;i++) blob(x,w,h,R()*w,R()*h,rr(10,70),pick(['104,112,62','150,140,90','120,100,70','92,104,58','168,156,104']),rr(.08,.22));
      for(let i=0;i<5000;i++){ x.strokeStyle=`rgba(${pick(['70,80,40','160,150,95','110,96,62'])},${rr(.15,.4)})`; x.lineWidth=1; const a=R()*w,b=R()*h; x.beginPath(); x.moveTo(a,b); x.lineTo(a+rr(-1.5,1.5),b-rr(2,6)); x.stroke(); }
      speckle(x,w,h,4000,.2); });
    await step("procedural textures");
    const texRoad=canvasTex(256,256,(x,w,h)=>{ x.fillStyle='#a3937a'; x.fillRect(0,0,w,h);
      for(let i=0;i<120;i++) blob(x,w,h,R()*w,R()*h,rr(6,40),R()<.5?'90,78,60':'190,178,150',rr(.06,.16));
      for(const y of [.3,.7]){ const g=x.createLinearGradient(0,h*y-14,0,h*y+14); g.addColorStop(0,'rgba(70,60,46,0)'); g.addColorStop(.5,'rgba(70,60,46,.32)'); g.addColorStop(1,'rgba(70,60,46,0)'); x.fillStyle=g; x.fillRect(0,h*y-14,w,28); }
      speckle(x,w,h,7000,.35); });
    await step("procedural textures");
    const texScore=canvasTex(1024,480,(x,w,h)=>{ x.fillStyle='#2e4535'; x.fillRect(0,0,w,h);
      for(let i=0;i<160;i++) blob(x,w,h,R()*w,R()*h,rr(10,70),R()<.5?'20,30,24':'70,95,78',rr(.05,.14));
      for(let y=0;y<h;y+=60){ x.fillStyle='rgba(10,16,12,.45)'; x.fillRect(0,y,w,2); }
      x.strokeStyle='#e8e0c8'; x.lineWidth=5; x.strokeRect(16,16,w-32,h-32);
      x.fillStyle='#ece4cc'; x.textAlign='center'; x.textBaseline='middle';
      fitFont(x,'REC YARD  ·  SUNDAY LEAGUE',w-120,46,STENCIL); x.fillText('REC YARD  ·  SUNDAY LEAGUE',w/2,64);
      const cols=[...'123456789','R'], x0=320, cw=(w-56-x0)/10;
      x.font=`30px ${TYPE}`; cols.forEach((c,i)=>x.fillText(c,x0+cw*(i+.5),132));
      x.strokeStyle='rgba(232,224,200,.6)'; x.lineWidth=2; x.beginPath(); x.moveTo(40,158); x.lineTo(w-40,158); x.stroke();
      [['D-BLOCK',[0,1,0,0,2,0,1],4],['C-BLOCK',[1,0,0,3,0,0],4]].forEach(([name,s,r],j)=>{ const y=212+j*86;
        x.textAlign='left'; x.fillStyle='#ece4cc'; x.font=`42px ${STENCIL}`; x.fillText(name,46,y);
        x.textAlign='center'; x.font=`46px ${TYPE}`; s.forEach((v,i)=>x.fillText(String(v),x0+cw*(i+.5)+rr(-2,2),y+rr(-2,2)));
        x.fillStyle='#e9c86a'; x.fillText(String(r),x0+cw*9.5,y); });
      x.fillStyle='#ece4cc'; x.font=`28px ${TYPE}`; x.textAlign='center'; x.fillText('BALLS 2     STRIKES 1     OUTS 2',w/2,416);
      speckle(x,w,h,5000,.2); },{repeat:false});
    await step("procedural textures");
    const texPlaque=canvasTex(2048,160,(x,w,h)=>{ x.fillStyle='#d6ccb4'; x.fillRect(0,0,w,h); for(let i=0;i<200;i++) blob(x,w,h,R()*w,R()*h,rr(10,60),R()<.6?'120,110,90':'240,235,220',rr(.04,.1));
      x.strokeStyle='rgba(90,82,66,.6)'; x.lineWidth=4; x.strokeRect(6,6,w-12,h-12); x.textAlign='center'; x.textBaseline='middle'; x.letterSpacing='14px';
      fitFont(x,'STATE   PENITENTIARY',w-180,116,STENCIL); x.fillStyle='rgba(255,250,235,.55)'; x.fillText('STATE   PENITENTIARY',w/2+3,h/2+6); x.fillStyle='#4a4436'; x.fillText('STATE   PENITENTIARY',w/2,h/2+3);
      speckle(x,w,h,6000,.18); },{repeat:false});
    await step("procedural textures");
    const texCellSign=canvasTex(1024,150,(x,w,h)=>{ x.fillStyle='#2f4436'; x.fillRect(0,0,w,h); weather(x,w,h,40); x.strokeStyle='#e6dec6'; x.lineWidth=5; x.strokeRect(8,8,w-16,h-16);
      x.fillStyle='#ece4cc'; x.textAlign='center'; x.textBaseline='middle'; x.letterSpacing='8px'; fitFont(x,'CELL HOUSE 2',w-120,88,STENCIL); x.fillText('CELL HOUSE 2',w/2,h/2+4); },{repeat:false});
    await step("procedural textures");
    const texGateSign=canvasTex(1024,170,(x,w,h)=>{ x.fillStyle='#c99a2e'; x.fillRect(0,0,w,h); weather(x,w,h,50); x.strokeStyle='#1d1b16'; x.lineWidth=7; x.strokeRect(8,8,w-16,h-16);
      x.fillStyle='#1d1b16'; x.textAlign='center'; x.textBaseline='middle'; x.letterSpacing='6px'; fitFont(x,'SALLY PORT · GATE 1',w-110,84,STENCIL); x.fillText('SALLY PORT · GATE 1',w/2,h/2+4); },{repeat:false});
    await step("procedural textures");
    const texFenceSign=canvasTex(512,256,(x,w,h)=>{ x.fillStyle='#ebe5d4'; x.fillRect(0,0,w,h); x.fillStyle='#a5281f'; x.fillRect(0,0,w,76);
      x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#f3eee0'; fitFont(x,'WARNING',w-80,54,STENCIL); x.fillText('WARNING',w/2,41);
      x.fillStyle='#1f1e1b'; fitFont(x,'BEYOND THIS FENCE',w-50,40,STENCIL); x.fillText('NO INMATES',w/2,130); x.fillText('BEYOND THIS FENCE',w/2,190);
      x.strokeStyle='#1f1e1b'; x.lineWidth=6; x.strokeRect(3,3,w-6,h-6); weather(x,w,h,40); },{repeat:false});
    await step("procedural textures");
    const TOWER_NAMES=['TOWER 1','TOWER 2','TOWER 3','TOWER 4','TOWER 5','TOWER 6'];
    await step("procedural textures");
    const texTowerLabels=canvasTex(512,768,(x,w,h)=>{ const rh=h/6; TOWER_NAMES.forEach((s,i)=>{ const y=i*rh; x.fillStyle='#e7dfc6'; x.fillRect(0,y,w,rh); x.strokeStyle='#2b2a26'; x.lineWidth=8; x.strokeRect(8,y+8,w-16,rh-16);
      x.fillStyle='#24231f'; x.textAlign='center'; x.textBaseline='middle'; x.font=`76px ${STENCIL}`; x.fillText(s,w/2,y+rh/2+4); }); weather(x,w,h,50); },{repeat:false});
    await step("procedural textures");
    function bigLetter(ch){ return canvasTex(512,640,(x,w,h)=>{ x.clearRect(0,0,w,h); x.fillStyle='rgba(236,230,214,.95)'; x.textAlign='center'; x.textBaseline='middle'; x.font=`620px ${STENCIL}`; x.fillText(ch,w/2,h/2+34);
      x.globalCompositeOperation='destination-out'; for(let i=0;i<1600;i++){ x.fillStyle=`rgba(0,0,0,${rr(.2,.9)})`; x.beginPath(); x.arc(R()*w,R()*h,rr(.6,4.2),0,7); x.fill(); }
      for(let i=0;i<40;i++){ x.fillStyle='rgba(0,0,0,.5)'; x.fillRect(R()*w,R()*h,rr(1,3),rr(20,90)); } },{repeat:false}); }
    await step("procedural textures");
    const texD=bigLetter('D'), texC=bigLetter('C');
    await step("procedural textures");
    const texTank=canvasTex(2048,368,(x,w,h)=>{ x.fillStyle='#bdbab0'; x.fillRect(0,0,w,h); for(let i=0;i<260;i++) blob(x,w,h,R()*w,R()*h,rr(10,60),R()<.6?'110,105,95':'235,232,225',rr(.05,.12));
      for(let i=0;i<120;i++){ const sx=R()*w, l=rr(30,h); const g=x.createLinearGradient(0,0,0,l); g.addColorStop(0,'rgba(120,80,50,.25)'); g.addColorStop(1,'rgba(120,80,50,0)'); x.fillStyle=g; x.fillRect(sx,0,rr(1,4),l); }
      for(let i=0;i<16;i++){ x.fillStyle='rgba(80,78,72,.35)'; x.fillRect(i*w/16,0,2,h); }
      x.fillStyle='#34332f'; x.textAlign='center'; x.textBaseline='middle'; x.letterSpacing='10px'; x.font=`150px ${STENCIL}`; x.fillText('STATE',w/2,h*.36); fitFont(x,'PENITENTIARY',w*.31,84,STENCIL); x.fillText('PENITENTIARY',w/2,h*.72);
      speckle(x,w,h,8000,.2); });
    await step("procedural textures");
    const texBusText=canvasTex(1024,110,(x,w,h)=>{ x.clearRect(0,0,w,h); x.fillStyle='#ece6d6'; x.textAlign='center'; x.textBaseline='middle'; x.letterSpacing='5px'; fitFont(x,'DEPT. OF CORRECTIONS',w-40,74,STENCIL); x.fillText('DEPT. OF CORRECTIONS',w/2,h/2+3); },{repeat:false});
    await step("procedural textures");
    const texFlag=canvasTex(520,274,(x,w,h)=>{ const sh=h/13; for(let i=0;i<13;i++){ x.fillStyle=i%2?'#f1ece0':'#b3263a'; x.fillRect(0,i*sh,w,sh+1); }
      const cw=w*.4, ch=sh*7; x.fillStyle='#2f3466'; x.fillRect(0,0,cw,ch); x.fillStyle='#f1ece0';
      const star=(cx,cy,r0)=>{ x.beginPath(); for(let k=0;k<10;k++){ const r=k%2?r0*.42:r0, a=-Math.PI/2+k*Math.PI/5; x.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r); } x.closePath(); x.fill(); };
      for(let r=0;r<9;r++){ const n=r%2?5:6; for(let c=0;c<n;c++) star(cw/12*(r%2?2+c*2:1+c*2), ch/10*(r+1), 5.6); } },{repeat:false});
    await step("procedural textures");
    const texClock=canvasTex(256,256,(x,w,h)=>{ x.fillStyle='#efe8d4'; x.beginPath(); x.arc(128,128,124,0,7); x.fill(); x.lineWidth=8; x.strokeStyle='#2a2620'; x.stroke();
      for(let i=0;i<12;i++){ x.save(); x.translate(128,128); x.rotate(i/12*Math.PI*2); x.fillStyle='#2a2620'; x.fillRect(-3.5,-114,7,i%3?16:28); x.restore(); } },{repeat:false});
    await step("procedural textures");
    const texCloud=canvasTex(256,128,(x,w,h)=>{ for(let i=0;i<30;i++){ const cx=rr(40,w-40), cy=rr(48,h-34), r=rr(16,44); const g=x.createRadialGradient(cx,cy,0,cx,cy,r); g.addColorStop(0,'rgba(255,255,255,.5)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(cx-r,cy-r,2*r,2*r); } },{repeat:false});
    await step("procedural textures");
    const texSoft=canvasTex(128,128,(x,w,h)=>{ const g=x.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.45,'rgba(255,255,255,.55)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,w,h); },{repeat:false});
    await step("materials");
    const stdM=o=>new THREE.MeshStandardMaterial(o);
    await step("materials");
    const texBrickStack=texBrick.clone();
    await step("materials");
    texBrickStack.repeat.set(6,16);
    await step("materials");
    texBrickStack.needsUpdate=true;
    await step("materials");
    const MAT={
      concrete:stdM({map:texConcrete,roughness:.95}), concreteDark:stdM({map:texConcrete,color:0xbab5aa,roughness:.95}),
      brick:stdM({map:texBrick,roughness:.92}), brickStack:stdM({map:texBrickStack,roughness:.92}),
      stone:stdM({map:texConcrete,color:0xece2ca,roughness:.9}), roof:stdM({map:texRoof,roughness:1}),
      steel:stdM({color:0x3d4640,roughness:.55,metalness:.55}), steelLight:stdM({color:0x8f938e,roughness:.45,metalness:.65}),
      wood:stdM({map:texWood,roughness:.9}), woodDark:stdM({map:texWood,color:0x8a7a68,roughness:.9}),
      pole:stdM({color:0x5b4a39,roughness:.95}), white:stdM({color:0xf0ede4,roughness:.7}), dark:stdM({color:0x1d1f20,roughness:.8}),
      yellow:stdM({color:0xd9b23a,roughness:.6}), drumGreen:stdM({color:0x4b5a3c,roughness:.7,metalness:.3}), rust:stdM({color:0x7a4a2c,roughness:.8,metalness:.3}),
      rubber:stdM({color:0x1b1b1b,roughness:.9}), chrome:stdM({color:0xd2d4d6,roughness:.25,metalness:.9}),
      glass:stdM({color:0x1f2b33,roughness:.12,metalness:.6,emissive:0x000000}),
      lamp:stdM({color:0xd8d6cc,roughness:.4,emissive:0xfff0c8,emissiveIntensity:0}),
      steelDoor:stdM({map:texSteel,roughness:.6,metalness:.35}),
      chain:stdM({map:texChain,color:0xa8a8a8,transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:.5,metalness:.55}),
      batWood:stdM({color:0xc49a62,roughness:.6}), canvasBag:stdM({color:0xa08c62,roughness:.95}), trunk:stdM({color:0x5a4835,roughness:1}),
      road:stdM({map:texRoad,roughness:1}), tankMetal:stdM({color:0xb4b1a8,roughness:.55,metalness:.35}),
      busWhite:stdM({color:0xe4dfd1,roughness:.5,metalness:.2}), busGreen:stdM({color:0x3f5a46,roughness:.5,metalness:.25}), truck:stdM({color:0x7cada6,roughness:.45,metalness:.25}),
      label:stdM({map:texTowerLabels,roughness:.8}), fenceSign:stdM({map:texFenceSign,roughness:.8}),
      gateSign:stdM({map:texGateSign,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2}), cellSign:stdM({map:texCellSign,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2}),
      busText:stdM({map:texBusText,transparent:true,alphaTest:.3,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2}),
      plaque:stdM({map:texPlaque,roughness:.85,polygonOffset:true,polygonOffsetFactor:-2}),
    };
    await step("materials");
    const crownMat=stdM({color:0xffffff,flatShading:true,roughness:.95});
    await step("yard ground (painted)");
    const X0=-55, Z0=-52, WM=110, HM=98;
    await step("yard ground (painted)");
    function buildYardGround(){
      const SW=2048, SH=Math.round(SW*HM/WM), pxm=SW/WM, lw=640, lh=Math.round(lw*HM/WM);
      const low=document.createElement('canvas'); low.width=lw; low.height=lh; const lc=low.getContext('2d'); const img=lc.createImageData(lw,lh), d=img.data;
      let k=0;
      for(let j=0;j<lh;j++){ const z=Z0+(j+.5)*HM/lh;
        for(let i=0;i<lw;i++,k+=4){ const x=X0+(i+.5)*WM/lw;
          const n=fbm(x*.045,z*.045,4), n2=fbm(x*.21+31,z*.21-17,3), n3=N1(x*1.4+7,z*1.4-3);
          const vx=x, vz=z-28, dH=Math.hypot(vx,vz), dM=Math.hypot(x,z-13.9), fair=(-vz-Math.abs(vx))*S45;
          const dF=Math.min(51-Math.abs(x),42-z,z+52);
          let r,g,b;
          if(dF<0){ const t=.9+.2*n3; r=196*t; g=182*t; b=148*t; }
          else {
            let gr=smooth(.38,.6,n+(n2-.5)*.45); gr+=smooth(8,26,fair)*smooth(28,40,dH)*.28; gr-=(1-smooth(4,12,z+52))*.45;
            const track=smooth(1.8,3.2,dF)*(1-smooth(5.6,7.4,dF)); gr=clamp(gr-track*.95,0,1);
            const dry=smooth(.3,.75,n2); const gR=lerp(100,146,dry), gG=lerp(116,140,dry), gB=lerp(56,82,dry);
            r=lerp(150,gR,gr); g=lerp(132,gG,gr); b=lerp(104,gB,gr);
            r=lerp(r,158,track*.75); g=lerp(g,138,track*.75); b=lerp(b,104,track*.75);
            const e=(n2-.5)*2.6;
            let skin=(1-smooth(20.4+e,21.6+e,dM))*smooth(-6+e*.3,-4.6+e*.3,fair);
            skin=Math.max(skin,1-smooth(6.5+e*.5,7.8+e*.5,dH));
            if(vz>-3&&vz<8.5) skin=Math.max(skin,(1-smooth(11.5+e,13+e,Math.abs(vx)))*(1-smooth(6.5,8,vz)));
            const cl=smooth(.3,.7,n3*.6+n2*.4);
            r=lerp(r,lerp(168,146,cl),skin); g=lerp(g,lerp(118,99,cl),skin); b=lerp(b,lerp(76,63,cl),skin);
            if(z<-49.4&&Math.abs(x)<44.5){ r=172; g=168; b=158; }
            const t=.9+.2*n3; r*=t; g*=t; b*=t;
          }
          d[k]=r; d[k+1]=g; d[k+2]=b; d[k+3]=255;
        } }
      lc.putImageData(img,0,0);
      const c=document.createElement('canvas'); c.width=SW; c.height=SH; const x=c.getContext('2d');
      x.imageSmoothingEnabled=true; x.imageSmoothingQuality='high'; x.drawImage(low,0,0,SW,SH);
      const nc=document.createElement('canvas'); nc.width=nc.height=256; const nx=nc.getContext('2d'), nd=nx.createImageData(256,256);
      for(let i=0;i<nd.data.length;i+=4){ const v=R()*255; nd.data[i]=nd.data[i+1]=nd.data[i+2]=v; nd.data[i+3]=255; } nx.putImageData(nd,0,0);
      x.save(); x.globalAlpha=.16; x.globalCompositeOperation='overlay'; x.fillStyle=x.createPattern(nc,'repeat'); x.fillRect(0,0,SW,SH); x.restore();
      speckle(x,SW,SH,26000,.3);
      // ---- painted details, drawn in metres ----
      x.setTransform(pxm,0,0,pxm,-X0*pxm,-Z0*pxm); x.lineCap='round'; x.lineJoin='round';
      // rake lines in no-man's land
      x.strokeStyle='rgba(120,105,80,.10)'; x.lineWidth=.06;
      for(let o=51.3;o<54.6;o+=.32){ x.beginPath(); x.moveTo(-o,-52); x.lineTo(-o,Math.min(45.5,42+(o-51))); x.moveTo(o,-52); x.lineTo(o,Math.min(45.5,42+(o-51))); x.stroke(); }
      for(let o=42.3;o<45.6;o+=.32){ x.beginPath(); x.moveTo(-54.5,o); x.lineTo(54.5,o); x.stroke(); }
      // worn path from the cell-house door
      for(const [w,a] of [[3.2,.10],[2.2,.12],[1.2,.14]]){ x.strokeStyle=`rgba(120,100,72,${a})`; x.lineWidth=w; x.beginPath(); x.moveTo(0,-49); x.quadraticCurveTo(-3,-30,-2,-18); x.stroke(); }
      // base paths & wear
      x.strokeStyle='rgba(98,64,40,.16)'; x.lineWidth=1.15; x.beginPath(); x.moveTo(0,28); x.lineTo(14.85,13.15); x.lineTo(0,-1.7); x.lineTo(-14.85,13.15); x.closePath(); x.stroke();
      for(const [bx,bz,r] of [[0,28,2.4],[14.85,13.15,1.6],[0,-1.7,1.6],[-14.85,13.15,1.6]]){ x.fillStyle='rgba(98,64,40,.16)'; x.beginPath(); x.ellipse(bx,bz,r,r*.8,0,0,7); x.fill(); }
      x.fillStyle='rgba(118,78,48,.24)'; x.beginPath(); x.arc(0,13.9,3.0,0,7); x.fill();
      // chalk
      x.strokeStyle='rgba(244,240,228,.9)'; x.lineWidth=.12; x.lineCap='butt';
      x.beginPath(); x.moveTo(0,28); x.lineTo(-51,-23); x.moveTo(0,28); x.lineTo(51,-23); x.stroke();
      x.lineWidth=.08; x.strokeRect(-1.585,26.865,1.22,1.83); x.strokeRect(.365,26.865,1.22,1.83);
      x.beginPath(); x.moveTo(-.545,28.7); x.lineTo(-.545,31.1); x.lineTo(.545,31.1); x.lineTo(.545,28.7); x.stroke();
      x.beginPath(); x.moveTo(10.5*S45+.91*S45,28-10.5*S45+.91*S45); x.lineTo(21*S45+.91*S45,28-21*S45+.91*S45); x.stroke();
      for(const sx of [-6,6]){ x.fillStyle='rgba(225,220,204,.35)'; x.beginPath(); x.arc(sx,32.5,.76,0,7); x.fill(); x.strokeStyle='rgba(244,240,228,.7)'; x.lineWidth=.06; x.stroke(); }
      // the dead line
      x.strokeStyle='rgba(232,206,108,.88)'; x.lineWidth=.26; x.lineCap='butt';
      x.beginPath(); x.moveTo(-49.8,-52); x.lineTo(-49.8,40.8); x.lineTo(49.8,40.8); x.lineTo(49.8,-52); x.stroke();
      x.setTransform(1,0,0,1,0,0);
      const gtext=(wx,wz,txt,size,rot,col)=>{ x.save(); x.translate((wx-X0)*pxm,(wz-Z0)*pxm); x.rotate(rot); x.fillStyle=col; x.textAlign='center'; x.textBaseline='middle'; x.letterSpacing=`${size*pxm*.12}px`; x.font=`${size*pxm}px ${STENCIL}`; x.fillText(txt,0,0); x.restore(); };
      for(const z of [-28,2,26]){ gtext(-48.6,z,'DEAD LINE',.62,-Math.PI/2,'rgba(232,206,108,.8)'); gtext(48.6,z,'DEAD LINE',.62,Math.PI/2,'rgba(232,206,108,.8)'); }
      for(const xx of [-30,30]) gtext(xx,39.6,'DEAD LINE',.62,Math.PI,'rgba(232,206,108,.8)');
      const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=ANISO;
      const mat=stdM({map:tex,roughness:1});
      const m=new THREE.Mesh(new THREE.PlaneGeometry(WM,HM).rotateX(-Math.PI/2).translate(X0+WM/2,0,Z0+HM/2),mat); m.receiveShadow=true; root.add(m);
      return mat;
    }
    await step("perimeter walls & fences");
    function buildWalls(){
      const H=8, T=1.2;
      for(const [x1,z1,x2,z2] of [[-55,-52.6,-55,46],[-55,46,55,46],[55,46,55,2.2],[55,-12.2,55,-52.6],[-55,-52.6,-44,-52.6],[44,-52.6,55,-52.6]]){
        const len=Math.hypot(x2-x1,z2-z1), cx=(x1+x2)/2, cz=(z1+z2)/2, yaw=Math.atan2(x2-x1,z2-z1);
        B.box(MAT.concrete,null,T,H,len+T,cx,H/2,cz,yaw,8);
        B.box(MAT.concreteDark,null,T+.45,.32,len+T+.45,cx,H+.16,cz,yaw,8);
        B.box(MAT.concreteDark,null,T+.3,.5,len+T+.3,cx,.25,cz,yaw,8);
        const dir=V3((x2-x1)/len,0,(z2-z1)/len); const perp=V3(dir.z,0,-dir.x); if(perp.x*(0-cx)+perp.z*(-3-cz)<0) perp.negate();
        const n=Math.max(1,Math.round(len/9)); for(let i=1;i<n;i++){ const t=i/n; B.box(MAT.concrete,null,T+.8,H-.3,.7,lerp(x1,x2,t),(H-.3)/2,lerp(z1,z2,t),yaw,8); }
        const np=Math.max(1,Math.round(len/3)); let prev=null;
        for(let i=0;i<=np;i++){ const t=i/np, p=V3(lerp(x1,x2,t),H+.32,lerp(z1,z2,t)), top=p.clone().add(V3(0,.55,0)), end=top.clone().addScaledVector(perp,.75).add(V3(0,.75,0));
          B.beam(MAT.steel,p,top,.06); B.beam(MAT.steel,top,end,.05);
          const pts=[0,1,2,3].map(k=>top.clone().lerp(end,(k+.6)/3.6)); if(prev) for(let k=0;k<4;k++) wire(prev[k],pts[k]); prev=pts; }
      }
    }
    await step("perimeter walls & fences");
    function buildFence(pts,H=3.6){
      for(let s=0;s<pts.length-1;s++){
        const a=V3(pts[s][0],0,pts[s][1]), b=V3(pts[s+1][0],0,pts[s+1][1]), len=a.distanceTo(b), dir=V3().subVectors(b,a).normalize();
        const out=V3(dir.z,0,-dir.x), mid=V3().addVectors(a,b).multiplyScalar(.5); if(out.x*mid.x+out.z*(mid.z+3)<0) out.negate();
        chainQuad(V3(a.x,.04,a.z),V3(b.x,.04,b.z),V3(a.x,H,a.z),V3(b.x,H,b.z));
        B.beam(MAT.steelLight,V3(a.x,H,a.z),V3(b.x,H,b.z),.032,true);
        const np=Math.max(1,Math.round(len/3)); let prev=null;
        for(let i=0;i<=np;i++){ const p=V3().lerpVectors(a,b,i/np); B.cyl(MAT.steelLight,null,.045,.05,H+.1,p.x,(H+.1)/2,p.z,8);
          const top=V3(p.x,H+.05,p.z), end=top.clone().addScaledVector(out,.55).add(V3(0,.55,0)); B.beam(MAT.steelLight,top,end,.03,true);
          const st=[1,2,3].map(k=>top.clone().lerp(end,k/3)); if(prev) for(let k=0;k<3;k++) wire(prev[k],st[k]); prev=st; }
        const c0=V3(a.x,H+.4,a.z).addScaledVector(out,.24), r=.3, pitch=.32, steps=Math.floor(len/pitch*10); let last=null;
        for(let i=0;i<=steps;i++){ const t=i/steps*len, th=i/10*Math.PI*2; const p=c0.clone().addScaledVector(dir,t+Math.cos(th)*.07).addScaledVector(out,Math.cos(th)*r).add(V3(0,Math.sin(th)*r,0)); if(last) wire(last,p); last=p; }
        wire(V3(a.x,.1,a.z),V3(b.x,.1,b.z));
      }
    }
    await step("perimeter walls & fences");
    function buildFenceSigns(){
      const pl=new THREE.PlaneGeometry(.96,.48);
      for(const [x,z,side] of [[-51,-30,'W'],[-51,0,'W'],[-51,24,'W'],[-28,42,'S'],[0,42,'S'],[28,42,'S'],[51,24,'E'],[51,-26,'E']]){
        const yaw=side==='W'?Math.PI/2:side==='E'?-Math.PI/2:Math.PI; const base=Mx(x,z,yaw);
        B.box(MAT.woodDark,base,1.02,.54,.03,0,1.6,.05,0,2); B.add(pl,MAT.fenceSign,base.clone().multiply(M(0,1.6,.075)));
      }
    }
    await step("cell house");
    const WIN=[];
    await step("cell house");
    let flag, flagBase, clockHands;
    await step("cell house");
    function buildCellHouse(){
      const zf=-52, zb=-74, H=17, xh=44, zc=(zf+zb)/2, D=zf-zb;
      B.box(MAT.brick,null,2*xh,H,D,0,H/2,zc,0,2.4);
      B.box(MAT.concreteDark,null,2*xh+.3,1.25,D+.3,0,.625,zc,0,8);
      for(const y of [4.55,8.7,12.9]) B.box(MAT.stone,null,2*xh+.3,.32,D+.3,0,y,zc,0,4);
      B.box(MAT.stone,null,2*xh+.9,.7,D+.9,0,H+.05,zc,0,4);
      B.box(MAT.roof,null,2*xh,.2,D,0,H+.45,zc,0,6);
      for(const [w,d,x,z] of [[2*xh+.3,.4,0,zf+.2],[2*xh+.3,.4,0,zb-.2],[.4,D,-xh+.2,zc],[.4,D,xh-.2,zc]]) B.box(MAT.brick,null,w,1.0,d,x,H+.9,z,0,2.4);
      B.box(MAT.stone,null,2*xh+.5,.14,.62,0,H+1.47,zf+.2,0,4);
      // windows: main block front & sides
      const tiers=[2.45,6.55,10.75,14.95];
      for(const y of tiers){ for(const s of [-1,1]) for(let k=0;k<11;k++) WIN.push([s*(11.4+k*2.65),y,zf,0]);
        for(let k=0;k<7;k++){ WIN.push([xh,y,-55.2-k*2.7,Math.PI/2]); WIN.push([-xh,y,-55.2-k*2.7,-Math.PI/2]); } }
      // painted wing letters
      for(const [lx,t] of [[-41.2,texD],[41.2,texC]]){ const m=new THREE.Mesh(new THREE.PlaneGeometry(2.9,3.6),stdM({map:t,alphaTest:.3,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2})); m.position.set(lx,10.8,zf+.015); m.receiveShadow=true; root.add(m); }
      // roof furniture
      for(const vx of [-34,-20,20,34]){ B.cyl(MAT.steelLight,null,.7,.7,1.4,vx,H+1.25,-63,14); B.add(new THREE.ConeGeometry(.95,.55,14),MAT.steelLight,M(vx,H+2.25,-63)); }
      for(const cx of [-27,27]){ B.box(MAT.brick,null,1.6,3.2,1.6,cx,H+2,-69,0,2.4); B.box(MAT.stone,null,1.9,.25,1.9,cx,H+3.7,-69,0,4); }
      for(const [a,b] of [[-43.5,-9.6],[9.6,43.5]]){ for(let px=a;px<=b+.01;px+=(b-a)/14) B.box(MAT.steel,null,.06,1.0,.06,px,H+2.04,zf+.2); B.box(MAT.steel,null,b-a,.05,.05,(a+b)/2,H+2.52,zf+.2); B.box(MAT.steel,null,b-a,.04,.04,(a+b)/2,H+2.05,zf+.2); }
      // ---- central pavilion ----
      const px=9, pzf=-51, pzb=-75, PH=22, pzc=(pzf+pzb)/2, PD=pzf-pzb;
      B.box(MAT.brick,null,2*px,PH,PD,0,PH/2,pzc,0,2.4);
      B.box(MAT.concreteDark,null,2*px+.3,1.25,PD+.3,0,.625,pzc,0,8);
      for(const y of [4.55,8.7,12.9,17.2]) B.box(MAT.stone,null,2*px+.3,.32,PD+.3,0,y,pzc,0,4);
      for(const sx of [-1,1]) B.box(MAT.stone,null,1.2,PH-1.25,.35,sx*(px-.6),1.25+(PH-1.25)/2,pzf+.17,0,4);
      B.box(MAT.stone,null,2*px+1.0,.8,PD+1.0,0,PH+.1,pzc,0,4);
      B.box(MAT.roof,null,2*px,.2,PD,0,PH+.52,pzc,0,6);
      const tri=new THREE.Shape([V2(-px-.4,0),V2(px+.4,0),V2(0,3.4)]);
      B.add(new THREE.ExtrudeGeometry(tri,{depth:1.4,bevelEnabled:false}),MAT.brick,M(0,PH+.5,pzf-1.0),2.4);
      const ang=Math.atan2(3.4,px+.4), sl=Math.hypot(3.4,px+.4);
      for(const s of [-1,1]) B.box(MAT.stone,null,sl+.5,.3,1.75,s*(px+.4)/2,PH+.55+1.7,pzf-.3,0,4,0,-s*ang);
      for(const y of tiers) for(const x of [-5.4,0,5.4]){ if(x===0&&y===tiers[0]) continue; WIN.push([x,y,pzf,0]); }
      // clock
      const clockFace=new THREE.Mesh(new THREE.CircleGeometry(1.15,40),stdM({map:texClock,roughness:.6})); clockFace.position.set(0,PH+1.85,pzf+.42); root.add(clockFace);
      B.cyl(MAT.stone,null,1.32,1.32,.08,0,PH+1.85,pzf+.36,40,Math.PI/2);
      const hm=new THREE.MeshStandardMaterial({color:0x1d1b18,roughness:.5});
      const hh=new THREE.Mesh(new THREE.BoxGeometry(.1,.62,.03).translate(0,.26,0),hm), mh=new THREE.Mesh(new THREE.BoxGeometry(.065,.95,.03).translate(0,.4,0),hm);
      hh.position.set(0,PH+1.85,pzf+.45); mh.position.set(0,PH+1.85,pzf+.47); root.add(hh,mh); clockHands={hh,mh};
      // plaque, door, sign, lamp
      const pq=new THREE.Mesh(new THREE.PlaneGeometry(14.5,1.13),MAT.plaque); pq.position.set(0,19.7,pzf+.02); pq.receiveShadow=true; root.add(pq);
      B.box(MAT.steelDoor,null,3.2,4.0,.2,0,2.0,pzf+.05);
      B.box(MAT.stone,null,4.2,.5,.5,0,4.25,pzf+.15,0,4); for(const s of [-1,1]) B.box(MAT.stone,null,.5,4.0,.5,s*1.85,2.0,pzf+.15,0,4);
      B.box(MAT.concreteDark,null,5,.18,1.6,0,.09,pzf+.8,0,8);
      B.box(MAT.steel,null,.08,.08,.7,0,4.95,pzf+.4); B.box(MAT.lamp,null,.36,.2,.36,0,4.8,pzf+.75);
      const cs=new THREE.Mesh(new THREE.PlaneGeometry(3.4,.5),MAT.cellSign); cs.position.set(0,5.12,pzf+.03); root.add(cs);
      for(const s of [-1,1]) B.add(new THREE.CylinderGeometry(.3,.06,.55,10).rotateX(Math.PI/2),MAT.steelLight,M(s*8.4,20.7,pzf+.75,.35,s*.45,0));
      // flag
      B.cyl(MAT.steelLight,null,.05,.09,9,0,PH+.6+4.5,-58,8); B.add(new THREE.SphereGeometry(.15,10,8),MAT.yellow,M(0,PH+.6+9.1,-58));
      const fg=new THREE.PlaneGeometry(2.7,1.42,24,12).translate(1.35,0,0);
      flag=new THREE.Mesh(fg,stdM({map:texFlag,side:THREE.DoubleSide,roughness:.85})); flag.position.set(.06,PH+.6+8.2,-58); flag.castShadow=true; root.add(flag);
      flagBase=Float32Array.from(fg.attributes.position.array);
    }
    await step("towers, gate, searchlights");
    const searchlights=[], towerGuards=[];
    await step("towers, gate, searchlights");
    const beamGeo=new THREE.CylinderGeometry(6.5,.3,70,28,1,true).rotateX(Math.PI/2).translate(0,0,35);
    await step("towers, gate, searchlights");
    const beamMat=new THREE.ShaderMaterial({ uniforms:{uOpacity:{value:0},uColor:{value:new THREE.Color(0xfff1cf)}},
      vertexShader:`varying float vV; varying vec3 vN; varying vec3 vP; void main(){ vV=uv.y; vec4 wp=modelMatrix*vec4(position,1.); vP=wp.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader:`uniform float uOpacity; uniform vec3 uColor; varying float vV; varying vec3 vN; varying vec3 vP; void main(){ vec3 v=normalize(cameraPosition-vP); float edge=pow(abs(dot(normalize(vN),v)),1.6); float a=uOpacity*(.25+.75*edge)*pow(1.0-vV,.85)*.62; gl_FragColor=vec4(uColor*a,a); }`,
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide });
    await step("towers, gate, searchlights");
    const poolGeo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    await step("towers, gate, searchlights");
    const poolMat=new THREE.MeshBasicMaterial({map:texSoft,color:0xfff0c8,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,fog:false});
    await step("towers, gate, searchlights");
    function makeSearchlight(){
      const group=new THREE.Group(), yawG=new THREE.Group(), tilt=new THREE.Group();
      const ped=new THREE.Mesh(new THREE.CylinderGeometry(.12,.2,.4,10),MAT.steel); ped.position.y=.2; group.add(ped);
      yawG.position.y=.45; group.add(yawG);
      const yoke=new THREE.Mesh(new THREE.BoxGeometry(.92,.08,.12),MAT.steel); yawG.add(yoke);
      for(const s of [-1,1]){ const a=new THREE.Mesh(new THREE.BoxGeometry(.06,.5,.1),MAT.steel); a.position.set(s*.44,.25,0); yawG.add(a); }
      tilt.position.y=.42; yawG.add(tilt);
      const drum=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.7,18).rotateX(Math.PI/2),MAT.steelLight); tilt.add(drum);
      const lens=new THREE.Mesh(new THREE.CircleGeometry(.33,20),MAT.lamp); lens.position.z=.352; tilt.add(lens);
      const beam=new THREE.Mesh(beamGeo,beamMat); beam.position.z=.36; beam.frustumCulled=false; tilt.add(beam);
      const pool=new THREE.Mesh(poolGeo,poolMat); pool.visible=false; root.add(pool);
      [ped,yoke,drum].forEach(m=>m.castShadow=true);
      return {group,yawG,tilt,beam,pool,lens,ph:R()*10};
    }
    await step("towers, gate, searchlights");
    function buildTower(x,z,idx,{H=12,shaft=true}={}){
      const yaw=Math.atan2(0-x,-3-z), base=Mx(x,z,yaw);
      if(shaft){ B.box(MAT.concrete,base,3.6,H,3.6,0,H/2,0,0,8); for(const y of [3.5,7.5]) B.box(MAT.dark,base,.22,.9,.06,0,y,1.81);
        for(const sx of [-.25,.25]) B.box(MAT.steel,base,.05,H,.05,sx,H/2,-1.95); for(let y=.4;y<H;y+=.35) B.box(MAT.steel,base,.5,.035,.035,0,y,-1.95);
        const lg=new THREE.PlaneGeometry(1.7,.42), uv=lg.attributes.uv; for(let k=0;k<uv.count;k++) uv.setY(k,1-(idx+1)/6+uv.getY(k)/6); B.add(lg,MAT.label,base.clone().multiply(M(0,H-2.3,1.815))); }
      B.box(MAT.concreteDark,base,5.8,.3,5.8,0,H+.15,0,0,8);
      const C=4.2;
      B.box(MAT.concrete,base,C,1.1,C,0,H+.85,0,0,8);
      B.box(MAT.glass,base,C-.12,1.5,C-.12,0,H+2.15,0);
      for(const [mx,mz] of [[1,1],[1,-1],[-1,1],[-1,-1],[0,1],[0,-1],[1,0],[-1,0]]) B.box(MAT.steel,base,.1,1.5,.1,mx*C/2,H+2.15,mz*C/2);
      B.box(MAT.concrete,base,C+.05,.35,C+.05,0,H+3.07,0,0,8);
      B.add(new THREE.ConeGeometry(4.1,1.5,4,1),MAT.roof,base.clone().multiply(M(0,H+4.0,0,0,Math.PI/4,0)),0,true);
      if(!shaft){ const lg=new THREE.PlaneGeometry(1.7,.42), uv=lg.attributes.uv; for(let k=0;k<uv.count;k++) uv.setY(k,1-(idx+1)/6+uv.getY(k)/6); B.add(lg,MAT.label,base.clone().multiply(M(0,H+.85,C/2+.01))); }
      const S=2.85;
      for(let i=-2;i<=2;i++){ const t=i*S/2; for(const [px,pz] of [[t,S],[t,-S],[S,t],[-S,t]]) B.box(MAT.steel,base,.06,1.05,.06,px,H+.82,pz); }
      for(const hh of [H+.85,H+1.33]){ B.box(MAT.steel,base,2*S,.05,.05,0,hh,S); B.box(MAT.steel,base,2*S,.05,.05,0,hh,-S); B.box(MAT.steel,base,.05,.05,2*S,S,hh,0); B.box(MAT.steel,base,.05,.05,2*S,-S,hh,0); }
      const sl=makeSearchlight(); sl.group.position.copy(V3(0,H+4.72,0).applyMatrix4(base)); sl.baseYaw=yaw; root.add(sl.group); searchlights.push(sl);
      const gp=V3(-2.35,H+.3,1.1).applyMatrix4(base);
      const g=addPerson(guardOpts(),gp,yaw,p=>poseRifle(p),{freeze:true,track:false,rifle:true}); g.scan={base:yaw,ph:R()*6}; towerGuards.push(g);
    }
    await step("towers, gate, searchlights");
    function buildGatehouse(){
      const cx=56.5, cz=-5;
      B.box(MAT.concrete,null,7,11.2,14.4,cx,5.6,cz,0,8); B.box(MAT.concreteDark,null,7.6,.4,15,cx,11.3,cz,0,8); B.box(MAT.concreteDark,null,7.3,.6,14.7,cx,.3,cz,0,8);
      for(const fx of [52.9,60.1]){ B.box(MAT.steelDoor,null,.2,5.2,6.2,fx,2.6,cz); B.box(MAT.concreteDark,null,.5,.6,7.2,fx+(fx<56?.1:-.1),5.5,cz,0,8); for(const s of [-1,1]) B.box(MAT.concreteDark,null,.5,5.2,.5,fx+(fx<56?.1:-.1),2.6,cz+s*3.35,0,8); }
      for(const z of [-4.5,4.5]){ WIN.push([53.0,8.4,cz+z,-Math.PI/2]); WIN.push([60.0,8.4,cz+z,Math.PI/2]); }
      const gs=new THREE.Mesh(new THREE.PlaneGeometry(4.6,.76),MAT.gateSign); gs.position.set(52.98,6.4,cz); gs.rotation.y=-Math.PI/2; root.add(gs);
      B.cyl(MAT.steelLight,null,.22,.26,.45,58.6,11.75,cz-6.2,12); B.add(new THREE.ConeGeometry(.32,.3,12),MAT.steelLight,M(58.6,12.15,cz-6.2));
      buildTower(cx,cz,4,{H:11.5,shaft:false});
    }
    await step("diamond & yard furniture");
    const floodSpots=[];
    await step("diamond & yard furniture");
    function buildDiamond(groundMat){
      const g=new THREE.RingGeometry(.001,3.3,40,7).rotateX(-Math.PI/2); const p=g.attributes.position, uv=g.attributes.uv;
      for(let i=0;i<p.count;i++){ const x=p.getX(i), z=p.getZ(i), r=Math.hypot(x,z); p.setY(i,.25*(1-smooth(.85,3.3,r))); uv.setXY(i,(x-X0)/WM,1-(z+13.9-Z0)/HM); }
      g.translate(0,.004,13.9); g.computeVertexNormals(); const mound=new THREE.Mesh(g,groundMat); mound.receiveShadow=true; root.add(mound);
      const sh=new THREE.Shape([V2(-.215,0),V2(.215,0),V2(.215,.215),V2(0,.43),V2(-.215,.215)]);
      B.add(new THREE.ExtrudeGeometry(sh,{depth:.03,bevelEnabled:false}).rotateX(Math.PI/2).translate(0,.03,27.57),MAT.white,null);
      for(const [bx,bz] of [[14.85,13.15],[0,-1.7],[-14.85,13.15]]) B.box(MAT.white,null,.38,.09,.38,bx,.045,bz,Math.PI/4);
      B.box(MAT.white,null,.61,.05,.15,0,.27,13.9);
      for(const s of [-1,1]) B.cyl(MAT.yellow,null,.09,.11,9,s*50.3,4.5,-22.3,10);
    }
    await step("diamond & yard furniture");
    function buildBackstop(){
      const pts=[[-11,30.2],[-5,35],[5,35],[11,30.2]], H=6;
      for(let s=0;s<3;s++){ const a=V3(pts[s][0],0,pts[s][1]), b=V3(pts[s+1][0],0,pts[s+1][1]), len=a.distanceTo(b), yaw=Math.atan2(b.x-a.x,b.z-a.z), mid=V3().addVectors(a,b).multiplyScalar(.5);
        chainQuad(V3(a.x,1.05,a.z),V3(b.x,1.05,b.z),V3(a.x,H,a.z),V3(b.x,H,b.z));
        B.box(MAT.wood,null,.08,1.05,len,mid.x,.525,mid.z,yaw,2.2);
        B.beam(MAT.steelLight,V3(a.x,H,a.z),V3(b.x,H,b.z),.045,true); B.beam(MAT.steelLight,V3(a.x,1.05,a.z),V3(b.x,1.05,b.z),.035,true);
        const np=Math.round(len/2.5); for(let i=0;i<=np;i++){ const p=V3().lerpVectors(a,b,i/np); B.cyl(MAT.steelLight,null,.055,.06,H+.9,p.x,(H+.9)/2,p.z,8); } }
      const a=V3(-5,H,35), b=V3(5,H,35), c=V3(5,H+.9,33.2), d=V3(-5,H+.9,33.2); chainQuad(a,b,d,c);
      B.beam(MAT.steelLight,d,c,.04,true); for(const x of [-5,-2.5,0,2.5,5]) B.beam(MAT.steelLight,V3(x,H,35),V3(x,H+.9,33.2),.035,true);
    }
    await step("diamond & yard furniture");
    function bleacher(x,z,yaw,len=10,rows=5){
      const base=Mx(x,z,yaw), seats=[];
      for(let i=0;i<rows;i++){ const y=.45+i*.42, zz=-i*.78; B.box(MAT.wood,base,len,.06,.3,0,y,zz,0,2.4); B.box(MAT.wood,base,len,.04,.26,0,y-.26,zz+.4,0,2.4); seats.push({y:y+.03,z:zz}); }
      const nf=Math.round(len/2.4), topY=.45+(rows-1)*.42, backZ=-(rows-1)*.78;
      for(let f=0;f<=nf;f++){ const fx=-len/2+.15+f*(len-.3)/nf;
        for(let i=0;i<rows;i++){ const y=.45+i*.42; B.box(MAT.steel,base,.06,y,.06,fx,y/2,-i*.78-.1); }
        B.beam(MAT.steel,V3(fx,0,.45).applyMatrix4(base),V3(fx,topY,backZ-.1).applyMatrix4(base),.06);
        B.box(MAT.steel,base,.05,.9,.05,fx,topY+.45,backZ-.18); }
      B.box(MAT.steel,base,len,.05,.05,0,topY+.9,backZ-.18);
      return {base,seats,len};
    }
    await step("diamond & yard furniture");
    function playerBench(x,z,yaw,len=6){
      const base=Mx(x,z,yaw);
      B.box(MAT.wood,base,len,.06,.38,0,.46,0,0,2.4); B.box(MAT.wood,base,len,.28,.04,0,.86,-.22,0,2.4);
      for(let i=0;i<=3;i++){ const px=-len/2+.25+i*(len-.5)/3; B.box(MAT.steel,base,.05,.46,.05,px,.23,.14); B.box(MAT.steel,base,.05,1.0,.05,px,.5,-.24); }
      const a=V3(-len/2-.5,0,1.5).applyMatrix4(base), b=V3(len/2+.5,0,1.5).applyMatrix4(base);
      chainQuad(V3(a.x,.05,a.z),V3(b.x,.05,b.z),V3(a.x,1.3,a.z),V3(b.x,1.3,b.z)); B.beam(MAT.steelLight,V3(a.x,1.3,a.z),V3(b.x,1.3,b.z),.03,true);
      for(const t of [0,.5,1]){ const p=V3().lerpVectors(a,b,t); B.cyl(MAT.steelLight,null,.035,.035,1.35,p.x,.675,p.z,6); }
      // bat rack, bag, ball bucket
      const lx=len/2+.9; B.box(MAT.woodDark,base,1.25,.08,.26,lx,.05,.42,0,2); B.box(MAT.woodDark,base,1.25,.06,.12,lx,.92,.2,0,2);
      for(const sx of [-.6,.6]) B.box(MAT.woodDark,base,.06,.95,.06,lx+sx,.47,.2);
      for(let i=0;i<5;i++){ const bx=lx-.48+i*.24; B.add(new THREE.CylinderGeometry(.016,.033,1,8),MAT.batWood,alignM(V3(bx,.95,.18).applyMatrix4(base),V3(bx+rr(-.03,.03),.09,.43).applyMatrix4(base))); }
      B.add(new THREE.CapsuleGeometry(.2,.55,4,10).rotateZ(Math.PI/2),MAT.canvasBag,base.clone().multiply(M(-len/2-.7,.2,.5,0,.3,0)));
      B.cyl(MAT.steelLight,base,.2,.17,.34,-len/2-.5,.17,1.0,12); for(let i=0;i<6;i++) B.add(new THREE.SphereGeometry(.05,8,6),MAT.white,base.clone().multiply(M(-len/2-.5+rr(-.1,.1),.36+rr(0,.04),1.0+rr(-.1,.1))));
      return base;
    }
    await step("bat rack, bag, ball bucket");
    function scoreboard(x,z){
      const yaw=Math.atan2(0-x,28-z), base=Mx(x,z,yaw);
      for(const sx of [-3.1,3.1]) B.box(MAT.woodDark,base,.22,5.3,.22,sx,2.65,-.15,0,2);
      B.box(MAT.woodDark,base,7.4,3.5,.14,0,3.6,0,0,2); B.box(MAT.woodDark,base,7.8,.1,.6,0,5.42,.1,0,2);
      const m=new THREE.Mesh(new THREE.PlaneGeometry(7.2,3.375),stdM({map:texScore,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2})); m.applyMatrix4(base.clone().multiply(M(0,3.6,.09))); m.receiveShadow=true; root.add(m);
    }
    await step("bat rack, bag, ball bucket");
    function picnic(x,z,yaw){ const base=Mx(x,z,yaw);
      B.box(MAT.wood,base,2.2,.06,.8,0,.76,0,0,2); for(const s of [-1,1]) B.box(MAT.wood,base,2.2,.05,.28,0,.45,s*.62,0,2);
      for(const s of [-.85,.85]){ B.beam(MAT.woodDark,V3(s,0,-.75).applyMatrix4(base),V3(s,.74,.1).applyMatrix4(base),.07); B.beam(MAT.woodDark,V3(s,0,.75).applyMatrix4(base),V3(s,.74,-.1).applyMatrix4(base),.07); B.box(MAT.woodDark,base,.07,.07,1.5,s,.42,0); }
      return base; }
    await step("bat rack, bag, ball bucket");
    function drum(x,z,mat){ B.cyl(mat,null,.29,.29,.88,x,.44,z,14); for(const y of [.3,.6]) B.cyl(mat,null,.305,.305,.03,x,y,z,14); }
    await step("bat rack, bag, ball bucket");
    function weightPile(cx,cz){ const base=Mx(cx,cz,.35);
      B.box(MAT.woodDark,base,4.6,.08,3.4,0,.04,0,0,2);
      for(const bz of [-.8,.9]){ B.box(MAT.wood,base,.34,.07,1.25,-1.2,.46,bz,0,2); for(const s of [-.5,.5]) B.box(MAT.steel,base,.05,.43,.05,-1.2,.215,bz+s); }
      for(const s of [-1,1]){ B.box(MAT.steel,base,.06,1.1,.06,-1.2+s*.45,.55,-.8-.62); }
      B.cyl(MAT.steelLight,base,.025,.025,1.9,-1.2,1.1,-1.42,8,0,0,Math.PI/2);
      for(const s of [-1,1]) for(const o of [.7,.78]) B.cyl(MAT.dark,base,.22,.22,.06,-1.2+s*o,1.1,-1.42,16,0,0,Math.PI/2);
      for(let i=0;i<6;i++) B.cyl(MAT.dark,base,rr(.12,.22),rr(.12,.22),.05,1.3+rr(-.2,.2),.1+i*.055,1.0,16);
      for(const s of [-1,1]) B.box(MAT.steel,base,.07,2.6,.07,1.3+s*.75,1.3,-1.0); B.cyl(MAT.steelLight,base,.025,.025,1.6,1.3,2.55,-1.0,8,0,0,Math.PI/2);
      return base; }
    await step("people");
    const personMat=stdM({vertexColors:true,roughness:.88});
    await step("people");
    const _col=new THREE.Color();
    await step("people");
    function colorGeo(geo,hex){ const g=prep(geo); _col.set(hex); const n=g.attributes.position.count, a=new Float32Array(n*3); for(let i=0;i<n;i++){ a[i*3]=_col.r; a[i*3+1]=_col.g; a[i*3+2]=_col.b; } g.setAttribute('color',new THREE.BufferAttribute(a,3)); return g; }
    await step("people");
    function pm(list){ const m=new THREE.Mesh(mergeGeometries(list.map(([g,c])=>colorGeo(g,c))),personMat); m.castShadow=true; return m; }
    await step("people");
    const bx3=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z);
    await step("people");
    function makePerson(o){
      const root=new THREE.Group(), hip=new THREE.Group(); root.add(hip); const legs={}, arms={};
      for(const s of [1,-1]){ const thigh=new THREE.Group(); thigh.position.x=.105*s; hip.add(thigh); thigh.add(pm([[bx3(.17,.49,.19,0,-.235,0),o.pants]]));
        const shin=new THREE.Group(); shin.position.y=-.47; thigh.add(shin); shin.add(pm([[bx3(.15,.45,.17,0,-.225,0),o.pants],[bx3(.155,.08,.27,0,-.445,.045),o.shoe||'#2b231c']]));
        legs[s>0?'L':'R']={thigh,shin}; }
      const torso=new THREE.Group(); hip.add(torso);
      const tl=[[bx3(.44,.62,.25,0,.33,0),o.shirt],[bx3(.45,.07,.26,0,.03,0),o.belt||'#2a231b'],[new THREE.CylinderGeometry(.052,.058,.1,8).translate(0,.68,0),o.skin]];
      if(o.chest) tl.push([bx3(.4,.5,.08,0,.36,.15),o.chest]);
      torso.add(pm(tl));
      const head=new THREE.Group(); head.position.y=.7; torso.add(head);
      const hl=[[new THREE.IcosahedronGeometry(.118,1).scale(1,1.08,1).translate(0,.13,0),o.skin]];
      if(o.cap){ if(o.peaked) hl.push([new THREE.CylinderGeometry(.14,.122,.085,14).translate(0,.235,0),o.cap],[bx3(.2,.018,.11,0,.205,.13),'#151515']);
        else hl.push([new THREE.SphereGeometry(.127,12,6,0,Math.PI*2,0,Math.PI*.5).translate(0,.16,0),o.cap],[bx3(.19,.016,.14,0,.168,.15),o.cap]); }
      else hl.push([new THREE.SphereGeometry(.125,12,6,0,Math.PI*2,0,Math.PI*.42).translate(0,.14,-.008),o.hair||'#241a14']);
      if(o.mask) hl.push([bx3(.2,.22,.06,0,.12,.12),'#1c1c1c']);
      head.add(pm(hl));
      for(const s of [1,-1]){ const arm=new THREE.Group(); arm.position.set(.29*s,.6,0); torso.add(arm); const sl=o.sleeve??.6; const al=[[bx3(.12,sl,.13,0,-sl/2,0),o.shirt]];
        if(sl<.59) al.push([bx3(.105,.6-sl,.115,0,-sl-(.6-sl)/2,0),o.skin]); al.push([bx3(.09,.11,.1,0,-.655,0),o.skin]);
        if(o.glove&&s>0) al.push([bx3(.15,.2,.09,0,-.68,.05),'#6a4326']);
        arm.add(pm(al)); arms[s>0?'L':'R']=arm; }
      const p={root,hip,torso,head,legs,arms,o}; resetPose(p); return p;
    }
    await step("people");
    function resetPose(p){ p.hip.position.set(0,.95,0); p.hip.rotation.set(0,0,0); p.torso.rotation.set(0,0,0);
      for(const s of ['L','R']){ p.legs[s].thigh.rotation.set(0,0,0); p.legs[s].shin.rotation.set(0,0,0); p.arms[s].rotation.set(0,0,s==='L'?.07:-.07); } }
    await step("people");
    function freezePerson(p){ p.root.updateMatrixWorld(true); const inv=p.root.matrixWorld.clone().invert(), list=[];
      const under=(o,t)=>{ while(o){ if(o===t) return true; o=o.parent; } return false; };
      p.root.traverse(o=>{ if(o.isMesh&&!under(o,p.head)) list.push(o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld))); });
      const hm=new THREE.Matrix4().multiplyMatrices(inv,p.head.matrixWorld);
      while(p.root.children.length) p.root.remove(p.root.children[0]);
      const body=new THREE.Mesh(mergeGeometries(list),personMat); body.castShadow=true; p.root.add(body);
      hm.decompose(p.head.position,p.head.quaternion,p.head.scale); p.root.add(p.head); p.frozen=true; p.headQ=p.head.quaternion.clone(); }
    await step("people");
    const SKIN=['#f0c8a0','#e2b38c','#c98f63','#a36f49','#7c5034','#5c3b27'], SHIRT=['#8ea7c3','#7f99b8','#9cb3cb','#86a0bd','#e6e1d4','#8b8e90','#a9b9c9'], PANTS=['#33415d','#2c3953','#3c4a66','#2f3b50','#4a4d52'];
    await step("people");
    const HAIR=['#1f1712','#2b2119','#3d2b1d','#59442f','#121010','#6b6258'];
    await step("people");
    function inmate(x={}){ return {shirt:pick(SHIRT),pants:pick(PANTS),skin:pick(SKIN),cap:R()<.3?pick(['#2d3a55','#3b3f44','#26303f']):null,hair:pick(HAIR),sleeve:R()<.5?.6:.33,...x}; }
    await step("people");
    function team(t){ return t==='C'?{shirt:'#ebe7da',pants:pick(PANTS),skin:pick(SKIN),cap:'#22304d',sleeve:.28}:{shirt:pick(['#8ea7c3','#7f99b8','#9cb3cb']),pants:pick(PANTS),skin:pick(SKIN),cap:'#5a5d61',sleeve:.6}; }
    await step("people");
    function guardOpts(){ return {shirt:'#9c9472',pants:'#4a4433',skin:pick(SKIN.slice(0,4)),cap:'#262626',peaked:true,sleeve:.6,belt:'#1f1a14'}; }
    await step("people");
    const trackers=[];
    await step("people");
    function addPerson(o,pos,yaw,poseFn,{freeze=false,track=true,rifle=false,baton=false}={}){
      const p=makePerson(o);
      if(rifle){ const r=pm([[bx3(.05,.08,1.05,0,0,0),'#4a3524'],[bx3(.03,.03,.55,0,.05,.32),'#1d1d1d']]); r.position.set(-.02,.36,.22); r.rotation.set(-1.15,0,.6); p.torso.add(r); }
      if(baton){ const b=pm([[new THREE.CylinderGeometry(.018,.022,.5,6).translate(0,-.2,0),'#1a1a1a']]); b.position.set(0,-.62,.03); b.rotation.x=.25; p.arms.R.add(b); }
      if(poseFn) poseFn(p); p.root.position.copy(pos); p.root.rotation.y=yaw; root.add(p.root); if(freeze) freezePerson(p);
      const e={p,hy:0}; if(track) trackers.push(e); return e; }
    await step("---- poses ----");
    function poseSit(p){ p.hip.position.y=.5; for(const s of ['L','R']){ p.legs[s].thigh.rotation.x=-1.5; p.legs[s].shin.rotation.x=1.5; } p.legs.L.thigh.rotation.z=.08; p.legs.R.thigh.rotation.z=-.08; p.torso.rotation.x=rr(0,.22); p.arms.L.rotation.x=p.arms.R.rotation.x=rr(-.9,-.45); }
    await step("---- poses ----");
    function poseRifle(p){ p.arms.L.rotation.set(-.95,0,-.42); p.arms.R.rotation.set(-.55,0,.3); }
    await step("---- poses ----");
    function poseRun(p,ph,amp){ resetPose(p); const s=Math.sin(ph);
      p.legs.L.thigh.rotation.x=-s*.9*amp; p.legs.R.thigh.rotation.x=s*.9*amp; p.legs.L.shin.rotation.x=Math.max(0,-s)*1.3*amp+.12*amp; p.legs.R.shin.rotation.x=Math.max(0,s)*1.3*amp+.12*amp;
      p.arms.L.rotation.x=s*.85*amp; p.arms.R.rotation.x=-s*.85*amp; p.torso.rotation.x=.18*amp; p.hip.position.y=.95-.05*amp+Math.abs(Math.cos(ph))*.05*amp; }
    await step("---- poses ----");
    function poseThrow(p,k){ resetPose(p); k=clamp(k,0,1.4); const a=smooth(0,.55,k), b=smooth(.55,1,k);
      p.arms.R.rotation.set(lerp(lerp(-.3,2.5,a),5.4,b),0,-.25); p.arms.L.rotation.set(lerp(-1.2,-.2,b),0,.2);
      p.torso.rotation.set(lerp(0,.45,b),lerp(-.5*a,.4,b),0);
      p.legs.L.thigh.rotation.x=lerp(-.3*a,-.5,b); p.legs.L.shin.rotation.x=.2; p.legs.R.thigh.rotation.x=lerp(.1,.45,b); p.legs.R.shin.rotation.x=lerp(.1,.5,b); p.hip.position.y=lerp(.95,.88,b); }
    await step("---- poses ----");
    function posePitcherSet(p){ resetPose(p); p.arms.L.rotation.set(-1.1,0,-.5); p.arms.R.rotation.set(-1.1,0,.5); }
    await step("---- poses ----");
    function posePitcherWindup(p,k){ resetPose(p); const a=smooth(0,.45,k), b=smooth(.45,.75,k), c=smooth(.72,1,k);
      p.legs.L.thigh.rotation.x=-1.35*a*(1-b)-.55*b; p.legs.L.shin.rotation.x=1.5*a*(1-b)+.15*b; p.legs.R.thigh.rotation.x=.25*b; p.legs.R.shin.rotation.x=.35*b;
      p.hip.position.y=.95-.12*b; p.hip.position.z=.35*b+.25*c; p.torso.rotation.y=-.6*a*(1-c); p.torso.rotation.x=.55*c;
      p.arms.L.rotation.set(-1.1*(1-b)-.8*b*(1-c)-.3*c,0,-.5*(1-b)); p.arms.R.rotation.set(lerp(lerp(-1.1,2.2,b),4.3,c),0,.5*(1-b)+.25*b); }
    await step("---- poses ----");
    function posePitcherFollow(p,k){ resetPose(p); const f=smooth(0,.35,k), r=smooth(.45,1,k);
      p.arms.R.rotation.set(lerp(lerp(4.3,5.7,f),Math.PI*2-1.1,r),0,.25*(1-r)+.5*r); p.torso.rotation.x=lerp(.55+.2*f,0,r);
      p.legs.L.thigh.rotation.x=lerp(-.55,0,r); p.legs.L.shin.rotation.x=lerp(.3,0,r); p.legs.R.thigh.rotation.x=lerp(.6,0,r); p.legs.R.shin.rotation.x=lerp(.9,0,r);
      p.hip.position.z=lerp(.6,0,r); p.hip.position.y=lerp(.85,.95,r); p.arms.L.rotation.set(lerp(-.3,-1.1,r),0,lerp(0,-.5,r)); }
    await step("---- poses ----");
    function makeBatter(o){ const p=makePerson(o); const sw=new THREE.Group(); sw.position.y=.45; p.torso.add(sw);
      for(const s of ['L','R']){ const a=p.arms[s]; p.torso.remove(a); a.position.y-=.45; sw.add(a); }
      const bp=new THREE.Group(); bp.position.set(0,-.17,.5); sw.add(bp); bp.add(pm([[new THREE.CylinderGeometry(.034,.017,.86,8).translate(0,.36,0),'#c49a62']]));
      p.swing=sw; p.batPivot=bp; return p; }
    await step("---- poses ----");
    function poseBatter(p,st,T){ resetPose(p);
      p.legs.L.thigh.rotation.set(-.15,0,.16); p.legs.R.thigh.rotation.set(-.15,0,-.16); p.legs.L.shin.rotation.x=p.legs.R.shin.rotation.x=.3; p.hip.position.y=.9; p.torso.rotation.x=.22;
      p.arms.L.rotation.set(-1.0,0,-.45); p.arms.R.rotation.set(-1.0,0,.45);
      const k=(st>=0&&st<=.6)?st/.32:-1;
      if(k<0){ const w=Math.sin(T*2.1)*.06; p.swing.rotation.y=-.35+w; p.batPivot.rotation.set(-.35,0,.8+w); p.torso.rotation.y=-.15; }
      else { const e=Math.min(k,1), ee=e*e*(3-2*e); p.swing.rotation.y=lerp(-.35,3.0,ee); p.batPivot.rotation.set(lerp(-.35,0,ee),0,lerp(.8,1.5,Math.min(1,ee*1.6))); p.torso.rotation.y=lerp(-.15,.7,ee); p.legs.L.thigh.rotation.x=-.15-.25*ee; } }
    await step("outside the walls");
    function road(cx,cz,len,wid,alongX){ const g=new THREE.PlaneGeometry(alongX?len:wid,alongX?wid:len).rotateX(-Math.PI/2), uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++){ const u=uv.getX(i), v=uv.getY(i); if(alongX) uv.setXY(i,u*len/10,v*wid/10); else uv.setXY(i,v*len/10,u*wid/10); }
      g.translate(cx,-.03,cz); B.add(g,MAT.road,null); }
    await step("outside the walls");
    const HC={x:0,z:-10};
    await step("outside the walls");
    function hillH(x,z){ const dx=x-HC.x, dz=z-HC.z, r=Math.hypot(dx,dz); if(r<148) return 0; const a=Math.atan2(dz,dx);
      const prof=smooth(148,250,r), gap=smooth(.05,.3,Math.abs(a));
      return prof*gap*(12+80*Math.pow(fbm(Math.cos(a)*2.4+5,Math.sin(a)*2.4+r*.006,4),1.5)+fbm(dx*.03+3,dz*.03,2)*9); }
    await step("outside the walls");
    function buildHills(){ const radii=[]; for(let r=140;r<900;r+=5+(r-140)*.06) radii.push(r); radii.push(900);
      const TS=240, pos=[], col=[], idx=[], cLow=new THREE.Color('#6f7848'), cHigh=new THREE.Color('#9a8d64'), cWood=new THREE.Color('#4b5936'), t=new THREE.Color();
      for(let j=0;j<radii.length;j++) for(let i=0;i<=TS;i++){ const a=i/TS*Math.PI*2, x=HC.x+Math.cos(a)*radii[j], z=HC.z+Math.sin(a)*radii[j], h=hillH(x,z);
        pos.push(x,h-.4,z); t.copy(cLow).lerp(cHigh,clamp(smooth(10,70,h)*.8+fbm(x*.01,z*.01,2)*.25,0,1)).lerp(cWood,smooth(.5,.68,fbm(x*.018+9,z*.018,3))*smooth(3,18,h)*.85); col.push(t.r,t.g,t.b); }
      for(let j=0;j<radii.length-1;j++) for(let i=0;i<TS;i++){ const a=j*(TS+1)+i, b=a+1, c=a+TS+1, d=c+1; idx.push(a,b,c,b,d,c); }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx); g.computeVertexNormals();
      const m=new THREE.Mesh(g,stdM({vertexColors:true,flatShading:true,roughness:1})); m.receiveShadow=true; root.add(m); }
    await step("outside the walls");
    const KEEP=[[-70,70,-90,62],[55,700,-13,3],[60,84,-24,14],[-106,-54,-117,-93],[10,50,-134,-110],[66,104,-124,-86],[80,112,-40,-18],[60,140,56,90],
      [-131,-93,-72,-24],[-126,-90,-4,44],[-120,-80,61,95],[93,131,-74,-42]];
    await step("outside the walls");
    const blocked=(x,z,m=4)=>KEEP.some(([a,b,c,d])=>x>a-m&&x<b+m&&z>c-m&&z<d+m)||Math.hypot(x-36,z+99)<16;
    await step("outside the walls");
    function buildTrees(){ const pos=[]; let tries=0;
      while(pos.length<560&&tries<40000){ tries++; const a=R()*Math.PI*2, r=rr(76,330), x=HC.x+Math.cos(a)*r, z=HC.z+Math.sin(a)*r;
        if(blocked(x,z)) continue; const grove=fbm(x*.022+40,z*.022,3); if(grove<.47&&R()>.18) continue; pos.push([x,z,R()<.22?1:0]); }
      for(let x=112;x<320;x+=13){ pos.push([x,-16,1]); pos.push([x+6,6,1]); }
      const tg=new THREE.CylinderGeometry(.16,.26,1,6).translate(0,.5,0), cg=new THREE.IcosahedronGeometry(1,1);
      const n=pos.length, nr=pos.filter(p=>!p[2]).length;
      const trunks=new THREE.InstancedMesh(tg,MAT.trunk,n), round=new THREE.InstancedMesh(cg,crownMat,nr), pop=new THREE.InstancedMesh(cg,crownMat,n-nr);
      let ir=0, ip=0; const c=new THREE.Color();
      pos.forEach(([x,z,isPop],i)=>{ const s=rr(.8,1.3), y=hillH(x,z)-.2;
        if(isPop){ const th=1.6*s; trunks.setMatrixAt(i,M(x,y,z,0,0,0,s,th,s)); pop.setMatrixAt(ip,M(x,y+th+5.4*s,z,0,R()*6,0,1.5*s,6*s,1.5*s)); c.setHSL(rr(.2,.26),rr(.25,.38),rr(.24,.33),THREE.SRGBColorSpace); pop.setColorAt(ip++,c); }
        else { const th=rr(2.2,3.6)*s, cr=rr(2.8,4.6)*s; trunks.setMatrixAt(i,M(x,y,z,0,0,0,s*1.3,th,s*1.3)); round.setMatrixAt(ir,M(x,y+th+cr*.6,z,0,R()*6,0,cr,cr*.85,cr)); c.setHSL(rr(.16,.25),rr(.2,.36),rr(.22,.35),THREE.SRGBColorSpace); round.setColorAt(ir++,c); } });
      for(const m of [trunks,round,pop]){ m.castShadow=true; m.receiveShadow=true; root.add(m); } }
    await step("outside the walls");
    function gable(b,w,d,h,y,mat){ const sh=new THREE.Shape([V2(-d/2,0),V2(d/2,0),V2(0,h)]); const g=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:false}).rotateY(Math.PI/2).translate(-w/2,y,0); B.add(g,mat,b,3,true); }
    await step("outside the walls");
    const texInd=canvasTex(1024,128,(x,w,h)=>{ x.clearRect(0,0,w,h); x.fillStyle='rgba(236,230,214,.92)'; x.textAlign='center'; x.textBaseline='middle'; x.letterSpacing='10px'; fitFont(x,'STATE PRISON INDUSTRIES',w-30,96,STENCIL); x.fillText('STATE PRISON INDUSTRIES',w/2,h/2+5);
      x.globalCompositeOperation='destination-out'; for(let i=0;i<900;i++){ x.fillStyle=`rgba(0,0,0,${rr(.2,.9)})`; x.beginPath(); x.arc(R()*w,R()*h,rr(.5,2.6),0,7); x.fill(); } },{repeat:false});
    await step("outside the walls");
    function buildIndustries(cx,cz){ const b=Mx(cx,cz,0);
      B.box(MAT.brick,b,46,8,16,0,4,0,0,2.4); B.box(MAT.concreteDark,b,46.3,1,16.3,0,.5,0,0,8); B.box(MAT.stone,b,46.4,.4,16.4,0,8.1,0,0,4);
      const tooth=new THREE.Shape([V2(0,0),V2(7.66,0),V2(0,2.8)]);
      for(let i=0;i<6;i++){ const x0=-23+i*7.66; B.add(new THREE.ExtrudeGeometry(tooth,{depth:15.6,bevelEnabled:false}),MAT.roof,b.clone().multiply(M(x0,8.3,-7.8)),3,true); B.box(MAT.glass,b,.06,2.5,15.4,x0+.04,9.55,0); }
      for(let i=0;i<9;i++){ const x=-20+i*5; B.box(MAT.glass,b,3.2,3.0,.06,x,4.0,8.02); B.box(MAT.stone,b,3.5,.25,.3,x,2.4,8.1,0,4); for(const dx of [-.8,0,.8]) B.box(MAT.steel,b,.06,3,.1,x+dx,4,8.06); B.box(MAT.steel,b,3.2,.06,.1,x,4.6,8.06); }
      B.box(MAT.steelDoor,b,4.2,4.6,.2,21,2.3,8.05);
      const sg=new THREE.Mesh(new THREE.PlaneGeometry(26,3.25),stdM({map:texInd,alphaTest:.3,roughness:.9,polygonOffset:true,polygonOffsetFactor:-2})); sg.position.set(cx-2,7.0,cz+8.03); root.add(sg);
      B.cyl(MAT.steelLight,b,.45,.45,6,16,11,-3,12); }
    await step("outside the walls");
    function buildMessHall(cx,cz){ const b=Mx(cx,cz,0);
      B.box(MAT.brick,b,34,7,16,0,3.5,0,0,2.4); B.box(MAT.concreteDark,b,34.3,1,16.3,0,.5,0,0,8); B.box(MAT.stone,b,34.6,.35,16.6,0,7.1,0,0,4); gable(b,35,17,4.2,7.2,MAT.roof);
      for(let i=0;i<8;i++){ const x=-14+i*4; WIN.push([x,3.9,cz+8,0]); WIN.push([x,3.9,cz-8,Math.PI]); }
      for(const sx of [-1,1]) B.box(MAT.brick,b,1.2,3,1.2,sx*11,10,2,0,2.4); }
    await step("outside the walls");
    function buildAdmin(cx,cz){ const b=Mx(cx,cz,0);
      B.box(MAT.brick,b,26,9,12,0,4.5,0,0,2.4); B.box(MAT.concreteDark,b,26.3,1,12.3,0,.5,0,0,8); B.box(MAT.stone,b,26.6,.6,12.6,0,9.1,0,0,4); B.box(MAT.roof,b,26,.2,12,0,9.45,0,0,6);
      B.box(MAT.stone,b,10,.8,3.4,0,7.6,7.6,0,4); B.box(MAT.concreteDark,b,10.4,.3,3.8,0,.15,7.8,0,8); B.box(MAT.concreteDark,b,10,.3,3.4,0,.45,7.6,0,8);
      for(const x of [-4,-1.35,1.35,4]) B.cyl(MAT.white,b,.3,.34,7.0,x,3.7,8.7,14);
      B.add(new THREE.ExtrudeGeometry(new THREE.Shape([V2(-5.2,0),V2(5.2,0),V2(0,1.8)]),{depth:3.4,bevelEnabled:false}),MAT.stone,b.clone().multiply(M(0,8.0,5.9)),4);
      for(const y of [2.6,6.3]) for(let i=0;i<10;i++){ const x=-11.25+i*2.5; if(Math.abs(x)<4.6) continue; B.box(MAT.glass,b,1.2,1.8,.06,x,y,6.02); B.box(MAT.stone,b,1.5,.2,.25,x,y-1.0,6.08,0,4); B.box(MAT.white,b,.05,1.8,.08,x,y,6.06); }
      B.box(MAT.woodDark,b,1.8,2.8,.08,0,2.1,6.03,0,2); B.box(MAT.glass,b,1.4,1.4,.06,-2.6,2.6,6.02); B.box(MAT.glass,b,1.4,1.4,.06,2.6,2.6,6.02);
      B.cyl(MAT.steelLight,null,.05,.08,10,cx+11,5,cz+11,8); }
    await step("outside the walls");
    const HOUSE_M=['#ddd5bf','#aac3ba','#cdb98f','#bcc6d0','#d8c0b0'].map(c=>stdM({color:c,roughness:.85}));
    await step("outside the walls");
    function buildHouse(x,z,yaw,k){ const b=Mx(x,z,yaw);
      B.box(MAT.concreteDark,b,9.2,.45,7.2,0,.22,0,0,8); B.box(HOUSE_M[k%5],b,9,2.9,7,0,1.9,0); gable(b,9.9,8,2.3,3.35,MAT.roof);
      for(const wx of [-2.7,2.3]){ B.box(MAT.glass,b,1.3,1.0,.06,wx,2.0,3.52); B.box(MAT.white,b,1.5,.12,.12,wx,1.45,3.55); }
      B.box(MAT.woodDark,b,.95,2.0,.08,-.2,1.45,3.53,0,2); B.box(MAT.concreteDark,b,1.6,.25,1.0,-.2,.12,4.0,0,8); B.box(MAT.brick,b,.7,2.4,.7,2.9,4.6,-1.4,0,2.4);
      for(let i=0;i<5;i++){ const px=-4.5+i*2.25; B.box(MAT.white,b,.08,.8,.08,px,.4,6.2); } B.box(MAT.white,b,9,.06,.04,0,.68,6.2); }
    await step("outside the walls");
    function field(cx,cz,w,d,yaw,kind){ const t=canvasTex(256,256,(x,W,H)=>{ x.fillStyle=kind?'#7d6a4c':'#8a7552'; x.fillRect(0,0,W,H);
        for(let i=0;i<16;i++){ x.fillStyle=kind?`rgba(${pick(['92,120,56','104,128,60','84,108,50'])},.9)`:'rgba(80,62,42,.55)'; x.fillRect(0,i*16+3,W,kind?9:6); }
        speckle(x,W,H,3500,.3); });
      t.repeat.set(w/14,d/14); const g=new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2); const m=new THREE.Mesh(g,stdM({map:t,roughness:1})); m.position.set(cx,-.045,cz); m.rotation.y=yaw; m.receiveShadow=true; root.add(m);
      for(let i=0;i<=Math.round((w+d)*2/6);i++){ const t=i/((w+d)*2)*6*((w+d)*2)/6, per=2*(w+d); let u=(i*6)%per, px,pz; if(u<w){px=-w/2+u;pz=-d/2-1;} else if(u<w+d){px=w/2+1;pz=-d/2+u-w;} else if(u<2*w+d){px=w/2-(u-w-d);pz=d/2+1;} else {px=-w/2-1;pz=d/2-(u-2*w-d);}
        const c=Math.cos(yaw), s2=Math.sin(yaw); B.box(MAT.pole,null,.12,1.1,.12,cx+px*c+pz*s2,.5,cz-px*s2+pz*c); } }
    await step("outside the walls");
    function buildWaterTower(wx,wz){
      const legAt=(sx,sz,y)=>{ const t=y/21.2; return V3(wx+sx*lerp(5.3,4.1,t),y,wz+sz*lerp(5.3,4.1,t)); };
      for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]) B.beam(MAT.steelLight,legAt(sx,sz,0),legAt(sx,sz,21.2),.22,true);
      const order=[[1,1],[1,-1],[-1,-1],[-1,1]];
      for(let i=0;i<4;i++){ const [ax,az]=order[i], [bx,bz]=order[(i+1)%4];
        for(const [y0,y1] of [[1,7],[7,13.5],[13.5,20]]){ B.beam(MAT.steelLight,legAt(ax,az,y0),legAt(bx,bz,y1),.05,true); B.beam(MAT.steelLight,legAt(bx,bz,y0),legAt(ax,az,y1),.05,true); B.beam(MAT.steelLight,legAt(ax,az,y1),legAt(bx,bz,y1),.08,true); } }
      B.cyl(MAT.steelLight,null,.55,.55,20.5,wx,10.25,wz,12);
      B.cyl(MAT.steel,null,6.9,6.9,.14,wx,21.1,wz,40);
      let last=null; for(let i=0;i<=48;i++){ const a=i/48*Math.PI*2, p=V3(wx+Math.cos(a)*6.85,22.1,wz+Math.sin(a)*6.85); if(last) wire(last,p); last=p; if(i%4===0) wire(V3(p.x,21.2,p.z),p); }
      const tank=new THREE.Mesh(new THREE.CylinderGeometry(6.2,6.2,7,48,1,true),stdM({map:texTank,roughness:.55,metalness:.3}));
      tank.position.set(wx,24.7,wz); tank.rotation.y=Math.atan2(0-wx,-3-wz)-Math.PI; tank.castShadow=tank.receiveShadow=true; root.add(tank);
      B.add(new THREE.ConeGeometry(6.2,1.6,48,1,true).rotateX(Math.PI),MAT.tankMetal,M(wx,20.4,wz));
      B.add(new THREE.ConeGeometry(6.55,2.6,48),MAT.tankMetal,M(wx,29.5,wz)); B.add(new THREE.SphereGeometry(.35,10,8),MAT.tankMetal,M(wx,30.95,wz));
    }
    await step("outside the walls");
    const STACK=V3(97,38.4,-101);
    await step("outside the walls");
    function buildPowerhouse(){ const cx=82, cz=-104;
      B.box(MAT.brick,null,24,12,13,cx,6,cz,0,2.4); B.box(MAT.stone,null,24.6,.6,13.6,cx,12.1,cz,0,4); B.box(MAT.roof,null,23.8,.2,12.8,cx,12.45,cz,0,6);
      B.box(MAT.brick,null,14,2.2,4,cx,13.6,cz,0,2.4); B.box(MAT.roof,null,14.6,.2,4.6,cx,14.8,cz,0,6);
      for(let i=0;i<6;i++){ const x=cx-9.5+i*3.8; B.box(MAT.glass,null,1.6,5.2,.08,x,5.4,cz+6.52); B.box(MAT.stone,null,2.0,.3,.3,x,2.7,cz+6.6,0,4);
        for(const dx of [-.4,0,.4]) B.box(MAT.steel,null,.06,5.2,.12,x+dx,5.4,cz+6.56); for(const dy of [-1.3,0,1.3]) B.box(MAT.steel,null,1.6,.06,.12,x,5.4+dy,cz+6.56); }
      const st=new THREE.Mesh(new THREE.CylinderGeometry(1.55,2.5,38,24,1),MAT.brickStack); st.position.set(STACK.x,19,STACK.z); st.castShadow=st.receiveShadow=true; root.add(st);
      B.cyl(MAT.dark,null,1.68,1.68,1.6,STACK.x,37.3,STACK.z,24); B.cyl(MAT.concreteDark,null,3,3,1.2,STACK.x,.6,STACK.z,24,0,0,0,8); }
    await step("outside the walls");
    function buildPoles(){ const poles=[]; for(let x=74;x<330;x+=38) poles.push(V3(x,0,1.8));
      let prev=V3(60.2,9.0,-1.0), prevOff=[-.6,0,.6];
      poles.forEach((p,i)=>{ B.cyl(MAT.pole,null,.12,.16,10.6,p.x,5.3,p.z,8); B.box(MAT.pole,null,.12,.12,2.3,p.x,9.9,p.z); for(const o of [-.9,0,.9]) B.cyl(MAT.white,null,.04,.05,.18,p.x,10.05,p.z+o,6);
        for(let k=0;k<3;k++){ const a=i===0?V3(prev.x,prev.y,prev.z+prevOff[k]):V3(prev.x,10.12,prev.z+[-.9,0,.9][k]), b=V3(p.x,10.12,p.z+[-.9,0,.9][k]); let l=a;
          for(let s=1;s<=8;s++){ const t=s/8, q=V3().lerpVectors(a,b,t); q.y-=Math.sin(t*Math.PI)*.7; wire(l,q); l=q; } }
        prev=p; }); }
    await step("build the scene");
    const groundMat=buildYardGround();
    await step("build the scene");
    buildWalls();
    await step("build the scene");
    buildFence([[-51,-52],[-51,42],[51,42],[51,-52]]);
    await step("build the scene");
    buildFenceSigns();
    await step("build the scene");
    buildCellHouse();
    await step("build the scene");
    buildTower(-55,46,0);
    await step("build the scene");
    buildTower(55,46,1);
    await step("build the scene");
    buildTower(55,-52.6,2);
    await step("build the scene");
    buildTower(-55,-52.6,3);
    await step("build the scene");
    buildTower(-55,-3,5);
    await step("build the scene");
    buildGatehouse();
    await step("build the scene");
    buildDiamond(groundMat);
    await step("build the scene");
    buildBackstop();
    await step("build the scene");
    const benchD=playerBench(-11.3,26.6,3*Math.PI/4), benchC=playerBench(11.3,26.6,-3*Math.PI/4);
    await step("build the scene");
    const bleachL=bleacher(-17.9,29.4,3*Math.PI/4), bleachR=bleacher(17.9,29.4,-3*Math.PI/4);
    await step("build the scene");
    scoreboard(-32,-40);
    await step("build the scene");
    const wp=weightPile(-40.5,15.5);
    await step("build the scene");
    const pt1=picnic(40,13.5,.3), pt2=picnic(41.5,20.5,-.2);
    await step("build the scene");
    drum(-15.2,32.4,MAT.drumGreen);
    await step("build the scene");
    drum(15.6,32.6,MAT.rust);
    await step("build the scene");
    drum(-46.8,24,MAT.drumGreen);
    await step("build the scene");
    drum(48.2,9.5,MAT.rust);
    await step("outside");
    { const og=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000).rotateX(-Math.PI/2),stdM({map:texGrass,roughness:1})); texGrass.repeat.set(2000/14,2000/14); og.position.y=-.06; og.receiveShadow=true; root.add(og); }
    await step("outside");
    road(380,-5,640,9,true);
    await step("outside");
    road(-64,-14,140,6,false);
    await step("outside");
    road(64,-9,150,6,false);
    await step("outside");
    road(100,66,72,5,true);
    await step("outside");
    road(-22,-102,70,5,true);
    await step("outside");
    road(18,-99,7,28,true);
    await step("outside");
    road(0,56,134,6,true);
    await step("outside");
    road(0,-84,134,6,true);
    await step("outside");
    road(72,-5,20,30,true);
    await step("outside");
    buildHills();
    await step("outside");
    buildTrees();
    await step("outside");
    buildIndustries(-80,-105);
    await step("outside");
    buildMessHall(30,-122);
    await step("outside");
    buildAdmin(96,-30);
    await step("outside");
    for(let i=0;i<5;i++) buildHouse(72+i*14.5,75,Math.PI,i);
    await step("outside");
    field(-112,-48,36,44,0,0);
    await step("outside");
    field(-108,20,32,44,.05,1);
    await step("outside");
    field(-100,78,36,28,-.08,0);
    await step("outside");
    field(112,-58,34,28,.1,1);
    await step("outside");
    buildWaterTower(36,-99);
    await step("outside");
    buildPowerhouse();
    await step("outside");
    buildPoles();
    await step("windows (instanced)");
    const winMesh=(()=>{ const n=WIN.length;
      const glassGeo=new THREE.PlaneGeometry(1.0,2.05).translate(0,0,.012);
      const bars=[]; for(let i=0;i<6;i++) bars.push(prep(new THREE.BoxGeometry(.035,2.05,.035).translate(-.42+i*.168,0,.07))); for(const y of [-.55,.55]) bars.push(prep(new THREE.BoxGeometry(1.0,.04,.04).translate(0,y,.07)));
      const trim=[prep(new THREE.BoxGeometry(1.36,.13,.34).translate(0,-1.1,.12)),prep(new THREE.BoxGeometry(1.36,.24,.14).translate(0,1.15,.05)),prep(new THREE.BoxGeometry(.12,2.05,.06).translate(-.56,0,.03)),prep(new THREE.BoxGeometry(.12,2.05,.06).translate(.56,0,.03))];
      const gI=new THREE.InstancedMesh(glassGeo,new THREE.MeshBasicMaterial({color:0xffffff}),n), bI=new THREE.InstancedMesh(mergeGeometries(bars),MAT.steel,n), tI=new THREE.InstancedMesh(mergeGeometries(trim),MAT.stone,n);
      bI.castShadow=tI.castShadow=true; tI.receiveShadow=true;
      WIN.forEach(([x,y,z,yaw],i)=>{ const m=M(x,y,z,0,yaw,0); gI.setMatrixAt(i,m); bI.setMatrixAt(i,m); tI.setMatrixAt(i,m); gI.setColorAt(i,new THREE.Color()); });
      root.add(gI,bI,tI); return gI; })();
    await step("windows (instanced)");
    const SRGB=THREE.SRGBColorSpace;
    await step("windows (instanced)");
    const winDay=WIN.map(()=>new THREE.Color().setHSL(.58,.1,rr(.1,.17),SRGB)), winNight=WIN.map(()=>R()<.62?new THREE.Color().setHSL(rr(.09,.12),rr(.7,.9),rr(.55,.66),SRGB):new THREE.Color().setHSL(.08,.3,rr(.05,.09),SRGB));
    await step("chain-link & wire");
    { const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(CH.p,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(CH.n,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(CH.u,2));
      const m=new THREE.Mesh(g,MAT.chain); m.receiveShadow=true; m.renderOrder=1; root.add(m);
      const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(WIRE,3)); root.add(new THREE.LineSegments(wg,new THREE.LineBasicMaterial({color:0x2e2c28}))); }
    await step("cast");
    const CAST={fielders:[]};
    await step("cast");
    for(const [name,x,z,inf] of [['1B',13.4,9.6,1],['2B',6.4,-1.4,1],['SS',-6.4,-1.4,1],['3B',-13.2,10,1],['LF',-23,-21,0],['CF',0,-32,0],['RF',23,-21,0]]){
      const e=addPerson({...team('C'),glove:true},V3(x,0,z),Math.atan2(-x,28-z),null);
      Object.assign(e,{name,inf:!!inf,home:V3(x,0,z),state:'ready',phase:R()*6,ready:0,throwT:-1,target:null}); CAST.fielders.push(e); }
    await step("cast");
    CAST.pitcher=addPerson({...team('C'),glove:true},V3(0,.25,13.9),0,null);
    await step("cast");
    CAST.pitcher.ft=9;
    await step("cast");
    CAST.catcher=addPerson({...team('C'),glove:true,chest:'#262626',mask:true},V3(0,0,29.15),Math.PI,null);
    await step("cast");
    CAST.catcher.throwT=-1;
    await step("cast");
    addPerson({shirt:'#2a2f3d',pants:'#3a3d44',skin:pick(SKIN),cap:'#1d2230',chest:'#1d1d1d',sleeve:.6},V3(0,0,30.3),Math.PI,p=>{ p.hip.position.y=.88; for(const [s,g] of [['L',1],['R',-1]]){ p.legs[s].thigh.rotation.set(-.45,0,g*.2); p.legs[s].shin.rotation.x=.55; p.arms[s].rotation.set(-.55,0,g*.25); } p.torso.rotation.x=.6; },{freeze:true});
    await step("cast");
    { const p=makeBatter(team('D')); p.root.position.set(-.95,0,27.75); p.root.rotation.y=Math.PI/2; root.add(p.root); CAST.batter={p,hy:0}; trackers.push(CAST.batter); }
    await step("cast");
    { const p=makeBatter(team('D')); p.root.position.set(-6,0,32.5); p.root.rotation.y=Math.PI/2+.5; root.add(p.root); CAST.ondeck={p,hy:0,off:1.3}; }
    await step("benches & bleachers");
    const seatOn=(base,lx,lz,y,o,track=true)=>{ const wp=V3(lx,y-.4,lz).applyMatrix4(base); return addPerson(o,wp,yawOf(base),poseSit,{freeze:true,track}); };
    await step("benches & bleachers");
    for(const lx of [-2.2,-1.1,.6,2.0]) seatOn(benchD,lx,-.02,.49,team('D'));
    await step("benches & bleachers");
    for(const lx of [-1.5,1.3]) seatOn(benchC,lx,-.02,.49,team('C'));
    await step("benches & bleachers");
    for(const bl of [bleachL,bleachR]){ const used=new Set(); for(let k=0;k<9;k++){ let row,sx,key,g=0; do{ row=Math.floor(R()*bl.seats.length); sx=Math.round(rr(-bl.len/2+.7,bl.len/2-.7)/.8)*.8; key=row+':'+sx; }while(used.has(key)&&++g<30); used.add(key); const s=bl.seats[row]; seatOn(bl.base,sx,s.z-.04,s.y,inmate()); } }
    await step("inmates hanging on the backstop");
    for(const x of [-3.2,-1.9,2.6]) addPerson(inmate(),V3(x,0,35.45),Math.PI+rr(-.1,.1),p=>{ p.arms.L.rotation.set(-2.55,0,-.12); p.arms.R.rotation.set(-2.45,0,.12); },{freeze:true});
    await step("standing group on the left-field side and by the weight pile");
    for(const [x,z,yaw] of [[-31,4,1.2],[-29.6,5.4,3.6],[-29.4,3.4,-.6],[-37.5,19.5,2.4],[-43.6,13.6,.9]]) addPerson(inmate(),V3(x,0,z),yaw,p=>{ const g=R(); if(g<.5){ p.arms.L.rotation.set(.15,0,.08); p.arms.R.rotation.set(.15,0,-.08); } else { p.arms.L.rotation.set(-.2,0,.55); p.arms.R.rotation.set(-.2,0,-.55); } p.torso.rotation.x=rr(-.05,.08); },{freeze:true});
    await step("standing group on the left-field side and by the weight pile");
    const lifter=(()=>{ const pos=V3(1.3,0,-.3).applyMatrix4(wp); const e=addPerson(inmate({sleeve:.0001,shirt:'#d9d4c6'}),pos,yawOf(wp)+Math.PI,null,{track:false});
      const bar=pm([[new THREE.CylinderGeometry(.02,.02,1.7,8).rotateZ(Math.PI/2),'#a9aca8'],[new THREE.CylinderGeometry(.19,.19,.06,14).rotateZ(Math.PI/2).translate(-.62,0,0),'#222'],[new THREE.CylinderGeometry(.19,.19,.06,14).rotateZ(Math.PI/2).translate(.62,0,0),'#222']]);
      bar.position.set(-.29,-.68,0); e.p.arms.L.add(bar); return e; })();
    await step("picnic tables");
    for(const [base,spots] of [[pt1,[[-.5,1],[.6,1],[0,-1]]],[pt2,[[.4,-1],[-.6,1]]]]) for(const [lx,side] of spots){ const wpos=V3(lx,.05,side*.68).applyMatrix4(base); addPerson(inmate(),wpos,yawOf(base)+(side>0?Math.PI:0),p=>{ poseSit(p); p.arms.L.rotation.x=p.arms.R.rotation.x=-1.25; },{freeze:true}); }
    await step("yard guard and roof guard (walking)");
    const walkers=[];
    await step("yard guard and roof guard (walking)");
    { const e=addPerson(guardOpts(),V3(-24,0,40),Math.PI/2,null,{baton:true}); walkers.push(Object.assign(e,{a:V3(-26,0,40),b:V3(26,0,40),dir:1,pause:0,phase:0,speed:1.15})); }
    await step("inmates walking the yard loop");
    const LOOP=[V3(-45.4,0,36.8),V3(-45.4,0,-47),V3(45.4,0,-47),V3(45.4,0,36.8)], LOOPLEN=2*(90.8+83.8);
    await step("inmates walking the yard loop");
    function loopAt(s,off,out){ s=((s%LOOPLEN)+LOOPLEN)%LOOPLEN; for(let i=0;i<4;i++){ const a=LOOP[i], b=LOOP[(i+1)%4], l=a.distanceTo(b); if(s<=l){ const d=V3().subVectors(b,a).normalize(); out.lerpVectors(a,b,s/l); out.x+=-d.z*off; out.z+=d.x*off; return Math.atan2(d.x,d.z); } s-=l; } return 0; }
    await step("inmates walking the yard loop");
    const loopers=[];
    await step("inmates walking the yard loop");
    for(const [s0,offs,spd] of [[10,[0,.75],1.05],[70,[.3],1.2],[120,[0,.75],.95],[185,[.4],1.15],[250,[.1],1.0],[300,[0,.7],1.1]]) for(const off of offs){ const pos=V3(), yaw=loopAt(s0,off,pos); const e=addPerson(inmate(),pos,yaw,null,{track:false}); loopers.push(Object.assign(e,{s:s0,off,spd,phase:R()*6})); }
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    for(const x of [-21,-18.6,15.5,24.5]) addPerson(inmate(),V3(x,0,-51.72),rr(-.15,.15),p=>{ p.hip.position.y=.1; for(const s of ['L','R']){ p.legs[s].thigh.rotation.x=-1.5; p.legs[s].shin.rotation.x=rr(0,.5); } p.torso.rotation.x=-.12; p.arms.L.rotation.set(-.25,0,.25); p.arms.R.rotation.set(-.25,0,-.25); },{freeze:true});
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    addPerson(guardOpts(),V3(2.7,0,-50.2),.1,p=>{ p.arms.L.rotation.set(.1,0,.1); p.arms.R.rotation.set(.1,0,-.1); },{freeze:true,baton:true});
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    { const e=addPerson(guardOpts(),V3(-30,17.55,-52.9),Math.PI/2,null,{rifle:true,track:false}); walkers.push(Object.assign(e,{a:V3(-41,17.55,-52.9),b:V3(-13,17.55,-52.9),dir:1,pause:0,phase:0,speed:.9,rifle:true})); }
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    const ballMesh=new THREE.Mesh(new THREE.SphereGeometry(.075,12,8),stdM({color:0xfaf7ee,roughness:.6,emissive:0x2a2a2a}));
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    ballMesh.castShadow=true;
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    root.add(ballMesh);
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    const ballShadow=new THREE.Mesh(new THREE.CircleGeometry(.11,12).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.35,depthWrite:false}));
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    root.add(ballShadow);
    await step("a few men sitting against the cell-house wall, and a guard at the door");
    function setBall(v){ ballMesh.position.copy(v); ballShadow.position.set(v.x,.02+(v.z>12&&v.z<16&&Math.abs(v.x)<3.3?.25*(1-smooth(.85,3.3,Math.hypot(v.x,v.z-13.9))):0),v.z); const h=v.y; ballShadow.material.opacity=.32*(1-smooth(0,14,h)); ballShadow.scale.setScalar(1+h*.08); }
    await step("play logic");
    const _hv=V3(), _tmp=V3();
    await step("play logic");
    function handW(p,side,out=V3()){ p.root.updateMatrixWorld(true); return p.arms[side].localToWorld(out.set(0,-.68,.03)); }
    await step("play logic");
    const PLAY={state:'idle',t:0,wait:1.5,kind:'take',swingT:9,from:V3(),to:V3(),dur:.5,apex:0,land:V3(),rest:V3(),grounder:false,fielder:null,catchable:false};
    await step("play logic");
    function arcBall(s){ _hv.lerpVectors(PLAY.from,PLAY.to,s); _hv.y+=4*PLAY.apex*s*(1-s); setBall(_hv); }
    await step("play logic");
    function startHit(){ const P=PLAY; P.from.copy(ballMesh.position); P.grounder=R()<.38;
      if(P.grounder){ const inf=CAST.fielders.filter(f=>f.inf&&f.state==='ready'); const f=inf.length?pick(inf):CAST.fielders[1]; P.fielder=f;
        P.land.set(f.home.x+rr(-2.2,2.2),.075,f.home.z+rr(-1.2,1.5)); P.rest.copy(P.land); P.dur=.75+P.land.distanceTo(P.from)*.022; f.target=P.land.clone(); f.state='run'; }
      else { const ang=rr(-.7,.7), dist=rr(36,68); P.land.set(clamp(Math.sin(ang)*dist,-46,46),.075,Math.max(28-Math.cos(ang)*dist,-45));
        const dir=V3(P.land.x,0,P.land.z-28).normalize(); P.rest.copy(P.land).addScaledVector(dir,rr(3,8)); P.rest.x=clamp(P.rest.x,-47,47); P.rest.z=Math.max(P.rest.z,-47);
        P.dur=1.7+dist*.032; P.apex=6+dist*.21; let best=null, bd=1e9;
        for(const f of CAST.fielders){ if(f.inf) continue; const d=f.p.root.position.distanceTo(P.land); if(d<bd){ bd=d; best=f; } }
        P.fielder=best; P.catchable=bd/7<P.dur-.15; best.target=(P.catchable?P.land:P.rest).clone(); best.state='run'; }
      P.state='hit'; P.t=0; }
    await step("play logic");
    function pickup(){ const P=PLAY, f=P.fielder, fp=f.p.root.position, b=ballMesh.position; if(Math.hypot(b.x-fp.x,b.z-fp.z)<1.0&&b.y<1.2){ P.state='field'; P.t=0; f.state='hold'; f.throwT=-.35; } }
    await step("play logic");
    function updatePlay(dt){
      const P=PLAY, pit=CAST.pitcher, pp=pit.p, cat=CAST.catcher; P.t+=dt; P.swingT+=dt; pit.ft+=dt;
      if(P.state!=='windup'){ if(pit.ft<.9) posePitcherFollow(pp,pit.ft/.9); else posePitcherSet(pp); }
      switch(P.state){
        case 'idle': setBall(handW(pp,'L')); if(P.t>P.wait){ P.state='windup'; P.t=0; } break;
        case 'windup': { const k=Math.min(P.t/1.1,1); posePitcherWindup(pp,k); setBall(handW(pp,k<.42?'L':'R'));
          if(k>=1){ P.from.copy(handW(pp,'R')); P.to.copy(handW(cat.p,'L')).add(V3(rr(-.12,.12),rr(-.08,.1),0)); P.dur=.52; const r=R(); P.kind=r<.58?'hit':r<.82?'swing':'take';
            P.swingT=P.kind==='take'?9:-(P.dur*.86-.176); P.state='pitch'; P.t=0; pit.ft=0; } break; }
        case 'pitch': { const s=P.t/P.dur; if(P.kind==='hit'&&s>=.86){ startHit(); break; } if(s>=1){ P.state='caught'; P.t=0; break; }
          _hv.lerpVectors(P.from,P.to,s); _hv.y+=Math.sin(s*Math.PI)*.16; setBall(_hv); break; }
        case 'caught': setBall(handW(cat.p,cat.throwT>.12?'R':'L')); if(P.t>.6&&cat.throwT<0) cat.throwT=0;
          if(cat.throwT>=.42){ P.from.copy(handW(cat.p,'R')); P.to.copy(handW(pp,'L')); P.dur=.85; P.apex=1.3; P.state='toss'; P.t=0; } break;
        case 'toss': { const s=P.t/P.dur; _tmp.copy(handW(pp,'L')); P.to.copy(_tmp); arcBall(Math.min(s,1)); if(s>=1){ P.state='idle'; P.t=0; P.wait=rr(1.1,2.2); } break; }
        case 'hit': { const s=Math.min(P.t/P.dur,1), f=P.fielder;
          if(P.grounder){ const e=1-Math.pow(1-s,1.7); _hv.lerpVectors(P.from,P.land,e); _hv.y=.075+Math.abs(Math.sin(e*Math.PI*3.2))*(1-e)*.8; }
          else { _hv.lerpVectors(P.from,P.land,s); _hv.y=lerp(P.from.y,.075,s)+4*P.apex*s*(1-s); }
          setBall(_hv); const fp=f.p.root.position, d=Math.hypot(_hv.x-fp.x,_hv.z-fp.z);
          if(((P.grounder&&s>.55)||(!P.grounder&&P.catchable&&s>.82))&&d<1.15&&_hv.y<2.3){ P.state='field'; P.t=0; f.state='hold'; f.throwT=-.35; break; }
          if(s>=1){ P.state=P.grounder?'loose':'bounce'; P.t=0; } break; }
        case 'bounce': { const s=Math.min(P.t/1.0,1), e=1-Math.pow(1-s,2); _hv.lerpVectors(P.land,P.rest,e); _hv.y=.075+Math.sin(Math.min(s*1.7,1)*Math.PI)*(1-s*.5); setBall(_hv); if(s>=1){ P.state='loose'; P.t=0; } pickup(); break; }
        case 'loose': setBall(P.rest); { const f=P.fielder; f.target=P.rest.clone(); if(f.state==='wait'||f.state==='ready') f.state='run'; } pickup(); break;
        case 'field': { const f=P.fielder; setBall(handW(f.p,f.throwT<.15?'L':'R'));
          if(f.throwT/.42>=.8){ P.from.copy(handW(f.p,'R')); P.to.copy(handW(pp,'L')); const d=P.from.distanceTo(P.to); P.dur=clamp(d/26,.5,2.4); P.apex=d*.05; P.state='throw'; P.t=0; } break; }
        case 'throw': { const s=P.t/P.dur; P.to.copy(handW(pp,'L')); arcBall(Math.min(s,1)); if(s>=1){ P.state='idle'; P.t=0; P.wait=rr(1.6,2.8); } break; }
      }
    }
    await step("play logic");
    function turnTo(o,yaw,k){ o.rotation.y+=angDiff(o.rotation.y,yaw)*Math.min(1,k); }
    await step("play logic");
    function poseFielder(f,dt,pitching){ const p=f.p; f.ready+=((pitching?1:0)-f.ready)*Math.min(1,dt*3); const r=f.ready; resetPose(p);
      for(const [s,g] of [['L',1],['R',-1]]){
        if(f.inf){ p.legs[s].thigh.rotation.set(lerp(-.1,-.85,r),0,g*lerp(.06,.2,r)); p.legs[s].shin.rotation.x=lerp(.15,1.05,r); p.arms[s].rotation.set(lerp(.05,-.75,r),0,g*lerp(.1,.22,r)); }
        else { p.legs[s].thigh.rotation.set(lerp(0,-.35,r),0,g*.08); p.legs[s].shin.rotation.x=lerp(0,.5,r); p.arms[s].rotation.set(lerp(.1,-.45,r),0,g*lerp(.35,.15,r)); } }
      p.hip.position.y=f.inf?lerp(.93,.8,r):lerp(.95,.9,r); p.torso.rotation.x=f.inf?lerp(.05,.5,r):lerp(0,.3,r); }
    await step("play logic");
    function updateFielder(f,dt,pitching){ const p=f.p, pos=p.root.position;
      if(f.state==='run'||f.state==='return'){ const tgt=f.state==='run'?f.target:f.home, dx=tgt.x-pos.x, dz=tgt.z-pos.z, d=Math.hypot(dx,dz);
        if(d<.25) f.state=f.state==='run'?'wait':'ready';
        else { const spd=f.state==='run'?7:2.4, st=Math.min(d,spd*dt); pos.x+=dx/d*st; pos.z+=dz/d*st; turnTo(p.root,Math.atan2(dx,dz),dt*8); f.phase+=dt*(f.state==='run'?11:6.2); poseRun(p,f.phase,f.state==='run'?1:.42); return; } }
      if(f.state==='ready'){ turnTo(p.root,Math.atan2(-pos.x,28-pos.z),dt*4); poseFielder(f,dt,pitching); return; }
      if(f.state==='wait'){ const b=ballMesh.position; turnTo(p.root,Math.atan2(b.x-pos.x,b.z-pos.z),dt*6); resetPose(p); p.arms.L.rotation.set(-1.25,0,.1); p.hip.position.y=.92; p.legs.L.thigh.rotation.x=p.legs.R.thigh.rotation.x=-.15; p.legs.L.shin.rotation.x=p.legs.R.shin.rotation.x=.25; return; }
      if(f.state==='hold'){ f.throwT+=dt; const pit=CAST.pitcher.p.root.position; turnTo(p.root,Math.atan2(pit.x-pos.x,pit.z-pos.z),dt*8);
        if(f.throwT<0){ resetPose(p); p.arms.L.rotation.set(-1.0,0,-.2); p.arms.R.rotation.set(-1.0,0,.2); } else poseThrow(p,f.throwT/.42);
        if(f.throwT>.75) f.state='return'; } }
    await step("play logic");
    function updateCatcher(dt){ const c=CAST.catcher, p=c.p; resetPose(p); p.hip.position.y=.45;
      for(const [s,g] of [['L',1],['R',-1]]){ p.legs[s].thigh.rotation.set(-1.55,0,g*.32); p.legs[s].shin.rotation.x=2.15; } p.torso.rotation.x=.28;
      if(c.throwT>=0){ c.throwT+=dt; const k=c.throwT/.5, a=smooth(0,.5,k), b=smooth(.5,1,k); p.arms.R.rotation.set(lerp(lerp(-.6,2.6,a),5.3,b),0,-.2); p.arms.L.rotation.set(-1.0,0,.1); p.torso.rotation.y=lerp(-.4*a,.3,b); if(c.throwT>.8) c.throwT=-1; }
      else { p.arms.L.rotation.set(-1.45,0,-.15); p.arms.R.rotation.set(-.35,0,.1); } }
    await step("play logic");
    function updateWalker(w,dt){ const p=w.p, pos=p.root.position;
      if(w.pause>0){ w.pause-=dt; resetPose(p); if(w.rifle) poseRifle(p); else { p.arms.L.rotation.set(.1,0,.08); p.arms.R.rotation.set(-.2,0,-.1); } turnTo(p.root,w.dir>0?Math.atan2(w.b.x-pos.x,w.b.z-pos.z):Math.atan2(w.a.x-pos.x,w.a.z-pos.z),dt*2.5); return; }
      const tgt=w.dir>0?w.b:w.a, dx=tgt.x-pos.x, dz=tgt.z-pos.z, d=Math.hypot(dx,dz);
      if(d<.2){ w.dir*=-1; w.pause=rr(1.8,4.5); return; }
      const st=Math.min(d,w.speed*dt); pos.x+=dx/d*st; pos.z+=dz/d*st; turnTo(p.root,Math.atan2(dx,dz),dt*5); w.phase+=dt*5.4; poseRun(p,w.phase,.38); if(w.rifle) poseRifle(p); }
    await step("play logic");
    const _yA=V3(0,1,0), _qh=new THREE.Quaternion();
    await step("play logic");
    function trackHeads(dt){ const b=ballMesh.position;
      for(const e of trackers){ const p=e.p, rp=p.root.position; const rel=clamp(angDiff(p.root.rotation.y+(p.frozen?0:p.torso.rotation.y),Math.atan2(b.x-rp.x,b.z-rp.z)),-1.25,1.25);
        e.hy+=(rel-e.hy)*Math.min(1,dt*4); if(p.frozen) p.head.quaternion.copy(p.headQ).multiply(_qh.setFromAxisAngle(_yA,e.hy)); else p.head.rotation.y=e.hy; } }
    await step("sky, light, atmosphere");
    const skyU={top:{value:new THREE.Color()},hor:{value:new THREE.Color()},gnd:{value:new THREE.Color()},sunDir:{value:V3()},sunC:{value:new THREE.Color()},glow:{value:1}};
    await step("sky, light, atmosphere");
    const sky=new THREE.Mesh(new THREE.SphereGeometry(2400,32,16),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,
      vertexShader:`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader:`uniform vec3 top,hor,gnd,sunC,sunDir; uniform float glow; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); float h=d.y; vec3 c=mix(hor,top,pow(clamp(h,0.,1.),.55)); c=mix(c,gnd,smoothstep(0.,-.08,h));
        float s=max(dot(d,normalize(sunDir)),0.); c+=sunC*(pow(s,900.)*4.*glow+pow(s,10.)*.22*glow+pow(s,2.5)*.06); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
    await step("sky, light, atmosphere");
    sky.renderOrder=-10;
    await step("sky, light, atmosphere");
    sky.frustumCulled=false;
    await step("sky, light, atmosphere");
    root.add(sky);
    await step("sky, light, atmosphere");
    const stars=(()=>{ const sp=[]; for(let i=0;i<1400;i++){ const th=R()*Math.PI*2, y=rr(.06,1), r=Math.sqrt(1-y*y); sp.push(Math.cos(th)*r*2200,y*2200,Math.sin(th)*r*2200); }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
      const s=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:1.6,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false})); s.renderOrder=-9; s.frustumCulled=false; root.add(s); return s; })();
    await step("sky, light, atmosphere");
    const clouds=[];
    await step("sky, light, atmosphere");
    for(let i=0;i<13;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:texCloud,transparent:true,depthWrite:false,fog:false,opacity:.85})); const a=R()*Math.PI*2, r=rr(520,1000), sc=rr(160,300);
      s.position.set(Math.cos(a)*r,rr(170,330),Math.sin(a)*r); s.scale.set(sc,sc*.42,1); s.userData={a,r}; root.add(s); clouds.push(s); }
    await step("sky, light, atmosphere");
    const smoke=[];
    await step("sky, light, atmosphere");
    for(let i=0;i<28;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:texSoft,color:0x8e8a84,transparent:true,depthWrite:false,opacity:0})); s.userData={age:i/28*9,ox:rr(-.4,.4),oz:rr(-.4,.4)}; root.add(s); smoke.push(s); }
    await step("sky, light, atmosphere");
    const hemi=new THREE.HemisphereLight(0xd2e0ec,0x7f6b4f,1.1);
    await step("sky, light, atmosphere");
    root.add(hemi);
    await step("sky, light, atmosphere");
    const sun=new THREE.DirectionalLight(0xffe1b4,3.0);
    await step("sky, light, atmosphere");
    sun.position.set(-115,85,45);
    await step("sky, light, atmosphere");
    sun.target.position.set(0,0,-6);
    await step("sky, light, atmosphere");
    root.add(sun,sun.target);
    await step("sky, light, atmosphere");
    sun.castShadow=true;
    await step("sky, light, atmosphere");
    { const sm=2048; sun.shadow.mapSize.set(sm,sm); const c=sun.shadow.camera; c.left=-128; c.right=128; c.top=128; c.bottom=-128; c.near=20; c.far=430; sun.shadow.bias=-.0003; sun.shadow.normalBias=.035; }
    await step("sky, light, atmosphere");
    skyU.sunDir.value.copy(sun.position).normalize();
    await step("sky, light, atmosphere");
    // Cold, faded day (written for this site; the original was a warm, saturated afternoon)
    const DAY={top:new THREE.Color('#8aa2b8'),hor:new THREE.Color('#d6d8d6'),gnd:new THREE.Color('#a9a796'),sunC:new THREE.Color('#eef0f0'),hemiS:new THREE.Color('#d8e2ec'),hemiG:new THREE.Color('#74705f'),hemiI:1.3,sunL:new THREE.Color('#e8eef4'),sunI:2.3,fogN:120,fogF:640,exp:0.98,smoke:new THREE.Color('#7c7a76')};
    await step("sky, light, atmosphere");
    const NIGHT={top:new THREE.Color('#03060f'),hor:new THREE.Color('#141c2a'),gnd:new THREE.Color('#07090d'),sunC:new THREE.Color('#5a6a88'),hemiS:new THREE.Color('#33476e'),hemiG:new THREE.Color('#0c0d10'),hemiI:.3,sunL:new THREE.Color('#9db3db'),sunI:.4,fogN:100,fogF:540,exp:1.05,smoke:new THREE.Color('#2a2c30')};
    await step("sky, light, atmosphere");
    const FLOOD_I=950, _c=new THREE.Color();
    await step("sky, light, atmosphere");
    let nightK=0, appliedK=-1; // day only: the night blend is never used
    await step("sky, light, atmosphere");
    function applyNight(k){ const e=k*k*(3-2*k);
      skyU.top.value.lerpColors(DAY.top,NIGHT.top,e); skyU.hor.value.lerpColors(DAY.hor,NIGHT.hor,e); skyU.gnd.value.lerpColors(DAY.gnd,NIGHT.gnd,e); skyU.sunC.value.lerpColors(DAY.sunC,NIGHT.sunC,e); skyU.glow.value=lerp(1,.45,e);
      fog.color.copy(skyU.hor.value); fog.near=lerp(DAY.fogN,NIGHT.fogN,e); fog.far=lerp(DAY.fogF,NIGHT.fogF,e);
      hemi.color.lerpColors(DAY.hemiS,NIGHT.hemiS,e); hemi.groundColor.lerpColors(DAY.hemiG,NIGHT.hemiG,e); hemi.intensity=lerp(DAY.hemiI,NIGHT.hemiI,e);
      sun.color.lerpColors(DAY.sunL,NIGHT.sunL,e); sun.intensity=lerp(DAY.sunI,NIGHT.sunI,e); renderer.toneMappingExposure=lerp(DAY.exp,NIGHT.exp,e);
      stars.material.opacity=smooth(.4,1,e); for(const c of clouds){ c.material.opacity=lerp(.85,.16,e); c.material.color.setScalar(lerp(1,.32,e)); }
      for(const s of smoke) s.material.color.lerpColors(DAY.smoke,NIGHT.smoke,e);
      MAT.lamp.emissiveIntensity=e*4; MAT.glass.emissive.setRGB(1,.74,.38).multiplyScalar(e*.85);
      beamMat.uniforms.uOpacity.value=smooth(.3,1,e); poolMat.opacity=smooth(.3,1,e)*.55; for(const s of searchlights) s.pool.visible=e>.02;
      for(const s of floodSpots) s.intensity=e*FLOOD_I;
      for(let i=0;i<WIN.length;i++){ _c.copy(winDay[i]).lerp(winNight[i],e); winMesh.setColorAt(i,_c); } winMesh.instanceColor.needsUpdate=true; appliedK=k; }
    await step("sky, light, atmosphere");
    applyNight(nightK);
    await step("per-frame");
    let T=0;
    await step("per-frame");
    const _lp=V3(), _ld=V3();
    await step("per-frame");
    function tick(dt){
      T+=dt;
      const pitching=PLAY.state==='windup'||PLAY.state==='pitch';
      updatePlay(dt);
      for(const f of CAST.fielders) updateFielder(f,dt,pitching);
      updateCatcher(dt); poseBatter(CAST.batter.p,PLAY.swingT,T);
      { const od=CAST.ondeck, c=(T+od.off)%4.2; poseBatter(od.p,c>3.4?(c-3.4)*.75:-1,T*.8); }
      for(const w of walkers) updateWalker(w,dt);
      for(const l of loopers){ l.s+=l.spd*dt; const yaw=loopAt(l.s,l.off,l.p.root.position); turnTo(l.p.root,yaw,dt*3); l.phase+=dt*l.spd*4.6; poseRun(l.p,l.phase,.36); }
      { const k=(Math.sin(T*1.7)+1)/2, a=lerp(-1.75,-3.05,k); lifter.p.arms.L.rotation.set(a,0,0); lifter.p.arms.R.rotation.set(a,0,0); }
      for(const g of towerGuards) g.p.root.rotation.y=g.scan.base+Math.sin(T*.23+g.scan.ph)*.65;
      trackHeads(dt);
      for(const s of searchlights){ s.yawG.rotation.y=s.baseYaw+Math.sin(T*.21+s.ph)*.75; s.tilt.rotation.x=.27+Math.sin(T*.33+s.ph*1.7)*.06;
        if(s.pool.visible){ s.tilt.updateWorldMatrix(true,false); _lp.setFromMatrixPosition(s.tilt.matrixWorld); _ld.set(0,0,1).transformDirection(s.tilt.matrixWorld);
          if(_ld.y<-.05){ const t=-_lp.y/_ld.y, r=t*(6.5/70), se=Math.max(.25,-_ld.y); s.pool.position.set(_lp.x+_ld.x*t,.03,_lp.z+_ld.z*t); s.pool.rotation.y=Math.atan2(_ld.x,_ld.z); s.pool.scale.set(r*2.2,1,r*2.2/se); } } }
      { const pa=flag.geometry.attributes.position; for(let i=0;i<pa.count;i++){ const bx=flagBase[i*3], by=flagBase[i*3+1], u=bx/2.7; pa.setZ(i,(Math.sin(bx*2.3-T*6.5+by*.9)*.17+Math.sin(bx*4.3-T*9.1)*.05)*u); pa.setY(i,by-u*u*.08); } pa.needsUpdate=true; flag.geometry.computeVertexNormals(); }
      { const d=new Date(), m=d.getMinutes()+d.getSeconds()/60, h=(d.getHours()%12)+m/60; clockHands.mh.rotation.z=-m/60*Math.PI*2; clockHands.hh.rotation.z=-h/12*Math.PI*2; }
      for(const s of smoke){ const u=s.userData; u.age+=dt; if(u.age>9){ u.age=0; u.ox=rr(-.4,.4); u.oz=rr(-.4,.4); } const a=u.age, k=a/9;
        s.position.set(STACK.x+u.ox+a*1.7+Math.sin(a*.7)*.6,STACK.y+a*2.1,STACK.z+u.oz+a*.45); const sc=2.6+a*1.6; s.scale.set(sc,sc,1); s.material.opacity=(1-k)*.72*smooth(0,.08,k); }
      for(const c of clouds){ c.userData.a+=dt*.0016; c.position.x=Math.cos(c.userData.a)*c.userData.r; c.position.z=Math.sin(c.userData.a)*c.userData.r; }
    }
    await step("per-frame");
    B.build(root);

    tickFn = tick;
    skyMesh = sky;
    starsMesh = stars;
    applyDay = () => applyNight(0);
  }

  return {
    group: root,
    fog,
    build,
    // Re-apply the day light (exposure is shared with the other worlds)
    applyLook() { if (applyDay) applyDay(); },
    update(dt) { if (tickFn) tickFn(dt); },
    // The sky dome and stars travel with the camera
    followCamera(position) { if (skyMesh) { skyMesh.position.copy(position); starsMesh.position.copy(position); } }
  };
}
