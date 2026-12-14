// Fences · js/worlds/two-yards.js
// The Alabama farm (1918) and the Maxson house + yard (Pittsburgh, 1957-1965).
//
// PORTED from reference/fences-two-yards.html. The modelling code below is the original,
// kept as written (dense, but known-good) so the look stays identical. What changed in the port:
//   - one shared renderer/scene from scene.js instead of its own
//   - farm and house build separately and lazily (buildFarm / buildHouse), in small slices
//     (await step()) so the page never freezes while a world builds
//   - sky, sun and hemisphere light live in `env` so other worlds can hide them
//   - house materials are created up front because the farm uses some of them
// The readable part, written for this site, is at the bottom: lighting presets (LOOKS),
// per-stop house state (fence fraction, gate, Cory's bag, weathering) and the per-frame update.

import * as THREE from 'three';

export function createTwoYards(renderer, scene) {
  const fog = new THREE.FogExp2(0x000000, 0.01);
  scene.fog = fog;

  // ===================== shared helpers, textures, materials, sky + lights (ported) =====================
let sd=1957;
const rnd=()=>(sd=sd*16807%2147483647)/2147483647,rr=(a,b)=>a+rnd()*(b-a),pick=a=>a[(rnd()*a.length)|0],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hexA=(h,a)=>{const n=parseInt(h.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${a})`};
const ANISO=Math.min(8,renderer.capabilities.getMaxAnisotropy());
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function tex(w,h,draw,tile=[1,1]){const c=canvas(w,h),g=c.getContext('2d');draw(g,w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1/tile[0],1/tile[1]);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;return t}
function speck(g,w,h,cols,n,a,b,al){for(let i=0;i<n;i++){g.globalAlpha=al*rr(.3,1);g.fillStyle=pick(cols);const s=rr(a,b);g.fillRect(rnd()*w,rnd()*h,s,s)}g.globalAlpha=1}
function blot(g,w,h,cols,n,a,b,al){for(let i=0;i<n;i++){const x=rnd()*w,y=rnd()*h,r=rr(a,b),c=pick(cols),A=al*rr(.4,1);for(const dx of[-w,0,w])for(const dy of[-h,0,h]){const X=x+dx,Y=y+dy;if(X+r<0||X-r>w||Y+r<0||Y-r>h)continue;const gr=g.createRadialGradient(X,Y,0,X,Y,r);gr.addColorStop(0,hexA(c,A));gr.addColorStop(1,hexA(c,0));g.fillStyle=gr;g.fillRect(X-r,Y-r,2*r,2*r)}}}
function woodDraw(g,W,H,base,grain,boards){g.fillStyle=base;g.fillRect(0,0,W,H);const bw=W/boards;for(let b=0;b<boards;b++){const x=b*bw;g.fillStyle=rnd()<.5?`rgba(0,0,0,${rr(0,.14)})`:`rgba(255,240,220,${rr(0,.08)})`;g.fillRect(x,0,bw,H);g.strokeStyle=grain;for(let k=0;k<26;k++){g.globalAlpha=rr(.08,.28);g.lineWidth=rr(.6,1.8);const gx=x+rnd()*bw;g.beginPath();g.moveTo(gx,0);g.bezierCurveTo(gx+rr(-5,5),H*.33,gx+rr(-5,5),H*.66,gx,H);g.stroke()}g.globalAlpha=1;if(rnd()<.7){g.fillStyle=grain;g.globalAlpha=.35;g.beginPath();g.ellipse(x+rr(.3,.7)*bw,rnd()*H,rr(2,4),rr(5,9),0,0,7);g.fill();g.globalAlpha=1}}seams(g,H,bw,boards)}
function seams(g,H,bw,n){for(let b=0;b<n;b++){g.fillStyle='rgba(0,0,0,.5)';g.fillRect(b*bw,0,2.5,H);g.fillStyle='rgba(255,255,255,.07)';g.fillRect(b*bw+2.5,0,1.5,H)}}
function peel(g,W,H,paint,n){const c=canvas(W,H),p=c.getContext('2d');p.fillStyle=paint;p.fillRect(0,0,W,H);speck(p,W,H,['#000000','#ffffff'],1800,1,3,.1);p.globalCompositeOperation='destination-out';for(let i=0;i<n;i++){p.beginPath();p.ellipse(rnd()*W,rnd()*H,rr(2,8),rr(8,40),rr(-.1,.1),0,7);p.fill()}g.drawImage(c,0,0)}
const dirtT=(base,cols,tile=[4,4])=>tex(512,512,(g,W,H)=>{g.fillStyle=base;g.fillRect(0,0,W,H);blot(g,W,H,cols,70,20,110,.5);speck(g,W,H,cols,9000,1,3,.7);speck(g,W,H,['#000000'],700,1,2,.25)},tile);
const M=o=>new THREE.MeshStandardMaterial(Object.assign({roughness:.9,metalness:0},o));
function BW(w,h,d,sx=1,sy=1,sz=1){const g=new THREE.BoxGeometry(w,h,d,sx,sy,sz),uv=g.attributes.uv,F=[[d,h,(sz+1)*(sy+1)],[d,h,(sz+1)*(sy+1)],[w,d,(sx+1)*(sz+1)],[w,d,(sx+1)*(sz+1)],[w,h,(sx+1)*(sy+1)],[w,h,(sx+1)*(sy+1)]];let k=0;for(const[a,b,n]of F)for(let i=0;i<n;i++,k++)uv.setXY(k,uv.getX(k)*a,uv.getY(k)*b);return g}
function normalOf(src,str=2){const w=src.width,h=src.height,s=src.getContext('2d').getImageData(0,0,w,h).data,c=canvas(w,h),g=c.getContext('2d'),out=g.createImageData(w,h),o=out.data,Lm=new Float32Array(w*h);for(let i=0;i<w*h;i++)Lm[i]=(s[i*4]*.3+s[i*4+1]*.59+s[i*4+2]*.11)/255;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const xl=(x+w-1)%w,xr=(x+1)%w,yu=(y+h-1)%h,yd=(y+1)%h,dx=(Lm[y*w+xr]-Lm[y*w+xl])*str,dy=(Lm[yd*w+x]-Lm[yu*w+x])*str,l=Math.hypot(dx,dy,1),i=(y*w+x)*4;o[i]=(-dx/l*.5+.5)*255;o[i+1]=(dy/l*.5+.5)*255;o[i+2]=(1/l*.5+.5)*255;o[i+3]=255}g.putImageData(out,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;return t}
function nmap(t,str){const n=normalOf(t.image,str);n.repeat.copy(t.repeat);return n}
const NS=v=>new THREE.Vector2(v,v);
function noise3(x,y,z){return Math.sin(x*1.7+y*3.1+z*2.3)*.5+Math.sin(x*4.3-y*2.7+z*5.1)*.3+Math.sin(-x*7.9+y*6.1+z*8.7)*.2}
function rough(geo,amp,f=3){const p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x+noise3(x*f,y*f,z*f)*amp,y+noise3(y*f+5,z*f,x*f)*amp,z+noise3(z*f+9,x*f,y*f)*amp)}geo.computeVertexNormals();return geo}
function PW(w,h,sx=1,sy=1){const g=new THREE.PlaneGeometry(w,h,sx,sy),uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*w,uv.getY(k)*h);return g}
function add(p,geo,mat,x=0,y=0,z=0,o={}){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(o.rx)m.rotation.x=o.rx;if(o.ry)m.rotation.y=o.ry;if(o.rz)m.rotation.z=o.rz;m.castShadow=o.cast!==false;m.receiveShadow=o.recv!==false;p.add(m);return m}
function group(p,x=0,y=0,z=0,ry=0){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);return g}
const C=h=>new THREE.Color(h),V3=(x,y,z)=>new THREE.Vector3(x,y,z),UPV=V3(0,1,0);
const mtx=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),pos=new THREE.Vector3(),eul=new THREE.Euler(),dum=new THREE.Object3D();
const timeU={value:0};
function sway(mat,amp,cloth){mat.onBeforeCompile=sh=>{sh.uniforms.uT=timeU;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 wq=modelMatrix*vec4(0.,0.,0.,1.);
 #ifdef USE_INSTANCING
 wq=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 #endif
 float ph=wq.x*.8+wq.z*.6;
 ${cloth?`float k=1.-uv.y;transformed.z+=(sin(uT*2.1+ph+position.x*2.6)*${amp.toFixed(3)}+sin(uT*3.7+ph*1.3)*${(amp*.4).toFixed(3)})*k;`:`float k=position.y*position.y;transformed.x+=sin(uT*1.7+ph)*${amp.toFixed(3)}*k;transformed.z+=cos(uT*1.3+ph*1.2)*${(amp*.6).toFixed(3)}*k;`}`)};mat.customProgramCacheKey=()=>'sw'+amp+cloth}
function tubeTaper(curve,n,r0,r1,rs,amp=0,sd0=0){const fr=curve.computeFrenetFrames(n,false),L=curve.getLength(),P=[],N=[],U=[],I=[];for(let i=0;i<=n;i++){const t=i/n,pt=curve.getPointAt(t),rb=r0+(r1-r0)*t,No=fr.normals[i],Bo=fr.binormals[i];for(let j=0;j<=rs;j++){const a=j/rs*Math.PI*2,c=Math.cos(a),s=Math.sin(a),r=rb*(1+amp*(Math.sin(a*3+t*9+sd0)*.6+Math.sin(a*7-t*17+sd0*2.3)*.4)),nx=No.x*c+Bo.x*s,ny=No.y*c+Bo.y*s,nz=No.z*c+Bo.z*s;P.push(pt.x+nx*r,pt.y+ny*r,pt.z+nz*r);N.push(nx,ny,nz);U.push(j/rs*Math.PI*2*r0,t*L)}}
 for(let i=0;i<n;i++)for(let j=0;j<rs;j++){const a=i*(rs+1)+j,b=a+rs+1;I.push(a,a+1,b,b,a+1,b+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g}
function limb(p,a,b,r0,r1,mat,seg=12){const A=V3(...a),d=V3(...b).sub(A),L=d.length();const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,L,seg),mat);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UPV,d.normalize());m.castShadow=m.receiveShadow=true;p.add(m);return m}
const PERM=new Uint8Array(512);
{const pp=[...Array(256).keys()];for(let i=255;i>0;i--){const j=(rnd()*(i+1))|0;[pp[i],pp[j]]=[pp[j],pp[i]]}for(let i=0;i<512;i++)PERM[i]=pp[i&255]}
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,X=xi&255,Y=yi&255,h=(a,b)=>PERM[PERM[a&255]+(b&255)]/255,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),a=h(X,Y),b=h(X+1,Y),c=h(X,Y+1),d=h(X+1,Y+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function fbm(x,y,o=4){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vnoise(x*f,y*f);f*=2.03;a*=.5}return s/(1-Math.pow(.5,o))}
function loft(st,sub=4,rs=20,side){const cC=new THREE.CatmullRomCurve3(st.map(q=>V3(q[0],q[1],q[2])),false,'centripetal'),cR=new THREE.CatmullRomCurve3(st.map(q=>V3(q[3],q[4],q[5]??1))),n=(st.length-1)*sub,P=[],U=[],Cc=[],I=[],ctr=[],nrm=[],rad=[],Z=side||V3(0,0,1);let len=0,prev=null;
 for(let i=0;i<=n;i++){const t=i/n,c=cC.getPoint(t),r=cR.getPoint(t),T=cC.getTangent(t);if(prev)len+=c.distanceTo(prev);prev=c;const Nn=V3(0,0,0).crossVectors(Z,T).normalize();ctr.push(c);nrm.push(Nn);rad.push(r);
  for(let j=0;j<rs;j++){const a=j/rs*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a),ry=Math.max(.001,r.x)*(sa>0?.96:1),rz=Math.max(.001,r.y);P.push(c.x+Nn.x*ry*sa+Z.x*rz*ca,c.y+Nn.y*ry*sa+Z.y*rz*ca,c.z+Nn.z*ry*sa+Z.z*rz*ca);U.push(j/rs,len*2.5);Cc.push(r.z,r.z,r.z)}}
 for(let i=0;i<n;i++)for(let j=0;j<rs;j++){const a=i*rs+j,b=i*rs+(j+1)%rs;I.push(a,a+rs,b,b,a+rs,b+rs)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.setIndex(I);g.computeVertexNormals();return{geo:g,ctr,nrm,rad}}
const pebbleG=rough(new THREE.SphereGeometry(1,9,7),.22,2.2);
function pebbles(p,n,where,cols){const im=new THREE.InstancedMesh(pebbleG,M({roughness:.95}),n);im.receiveShadow=true;for(let i=0;i<n;i++){const[x,z]=where(),s=rr(.008,.035);dum.position.set(x,s*.25,z);dum.rotation.set(rr(0,6),rr(0,6),rr(0,6));dum.scale.set(s*rr(1,1.5),s*rr(.5,.8),s*rr(1,1.4));dum.updateMatrix();im.setMatrixAt(i,dum.matrix);im.setColorAt(i,C(pick(cols)).multiplyScalar(rr(.8,1.15)))}p.add(im);return im}
const brickHC=canvas(512,512),bhg=brickHC.getContext('2d');
bhg.fillStyle='#262626';
bhg.fillRect(0,0,512,512);
const brickT=tex(512,512,(g,w,h)=>{g.fillStyle='#a49686';g.fillRect(0,0,w,h);speck(g,w,h,['#8a7e72','#bfb3a2'],4000,1,2,.7);const R=16,Cn=4,bh=h/R,bw=w/Cn;
 for(let r=0;r<R;r++){const o=(r%2)*bw/2;for(let i=0;i<Cn;i++){const x=i*bw+o,y=r*bh,col=`hsl(${rr(5,19)},${rr(45,62)}%,${rr(31,44)}%)`,soot=rnd()<.1,spots=[];for(let k=0;k<16;k++)spots.push([rnd()*(bw-12),rnd()*(bh-9),rr(2,9),rr(1,3),rnd()<.5,rr(.05,.2)]);
  const hv=rr(175,215)|0;for(const X of(x+bw>w?[x,x-w]:[x])){bhg.fillStyle=`rgb(${hv-25},${hv-25},${hv-25})`;bhg.fillRect(X+2,y+2,bw-4,bh-4);bhg.fillStyle=`rgb(${hv},${hv},${hv})`;bhg.fillRect(X+4,y+4,bw-8,bh-8);g.fillStyle=col;g.fillRect(X+2.5,y+2.5,bw-5,bh-5);g.fillStyle='rgba(255,220,190,.1)';g.fillRect(X+2.5,y+2.5,bw-5,3);for(const s of spots){g.fillStyle=s[4]?`rgba(0,0,0,${s[5]})`:`rgba(150,95,70,${s[5]})`;g.fillRect(X+4+s[0],y+4+s[1],s[2],s[3])}if(soot){g.fillStyle='rgba(30,18,12,.3)';g.fillRect(X+2.5,y+2.5,bw-5,bh-5)}}}}speck(bhg,512,512,['#000000','#ffffff'],5000,1,3,.18)},[.84,1.2]);
const brickN=normalOf(brickHC,3);
brickN.repeat.copy(brickT.repeat);
const stoneT=tex(256,256,(g,W,H)=>{g.fillStyle='#3a332d';g.fillRect(0,0,W,H);let y=0;while(y<H){const rh=rr(22,40);let x=-rr(0,30);while(x<W){const sw=rr(28,62);g.fillStyle=`hsl(${rr(18,40)},${rr(8,22)}%,${rr(38,58)}%)`;g.beginPath();g.roundRect(x+3,y+3,sw-6,Math.max(4,Math.min(rh,H-y)-6),7);g.fill();x+=sw}y+=rh}speck(g,W,H,['#000000','#8a8070'],2500,1,2,.35)},[1.1,1.1]);
const stoneN=nmap(stoneT,3);
const gritT=tex(256,256,(g,W,H)=>{g.fillStyle='#d6d6d6';g.fillRect(0,0,W,H);speck(g,W,H,['#9a9a9a','#f4f4f4','#b4b4b4','#c8c8c8'],12000,1,3,.8);for(let i=0;i<170;i++){const x=rnd()*W,y=rnd()*H,r=rr(1.5,4.5);g.fillStyle=pick(['#8a8a8a','#ffffff','#bcbcbc','#a0a0a0']);g.beginPath();g.ellipse(x,y,r,r*rr(.6,1),rr(0,3),0,7);g.fill()}for(let i=0;i<45;i++){g.strokeStyle='rgba(120,120,120,.5)';g.lineWidth=rr(.5,1.2);let x=rnd()*W,y=rnd()*H;g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++){x+=rr(-8,8);y+=rr(-8,8);g.lineTo(x,y)}g.stroke()}});
gritT.colorSpace=THREE.NoColorSpace;
const gritN=nmap(gritT,3.5);
function groundPatch(p,x0,z0,W,D,res,paint,amp,fade){const c=canvas(res,res),g=c.getContext('2d'),hc=canvas(res,res),hg=hc.getContext('2d');hg.fillStyle='rgb(128,255,0)';hg.fillRect(0,0,res,res);const kx=res/W,kz=res/D;
 for(const ctx of[g,hg])ctx.setTransform(kx,0,0,kz,-x0*kx,-z0*kz);paint(g,hg);for(const ctx of[g,hg]){ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1}
 const id=g.getImageData(0,0,res,res),d=id.data;for(let y=0;y<res;y++){const wz=z0+(y+.5)/kz;for(let x=0;x<res;x++){const wx=x0+(x+.5)/kx,f=1+.5*(fbm(wx*.3,wz*.3,3)-.5)+.26*(vnoise(wx*3.1,wz*3.1)-.5),i=(y*res+x)*4;d[i]*=f;d[i+1]*=f;d[i+2]*=f;if(fade){const ex=Math.min(wx-x0,x0+W-wx,wz-z0,z0+D-wz);if(ex<fade)d[i+3]=255*Math.max(0,ex/fade)}}}g.putImageData(id,0,0);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;
 const hd=hg.getImageData(0,0,res,res).data,geo=new THREE.PlaneGeometry(W,D,Math.round(W*4),Math.round(D*4));geo.rotateX(-Math.PI/2);const pa=geo.attributes.position;
 for(let i=0;i<pa.count;i++){const wx=x0+W/2+pa.getX(i),wz=z0+D/2+pa.getZ(i),px=clamp(((wx-x0)*kx)|0,0,res-1),pz=clamp(((wz-z0)*kz)|0,0,res-1),j=(pz*res+px)*4,b=hd[j+1]/255;pa.setY(i,(hd[j]-128)/128*amp+(fbm(wx*1.3,wz*1.3,3)-.5)*amp*1.3*b+(vnoise(wx*6,wz*6)-.5)*amp*.4*b)}
 geo.computeVertexNormals();const n=gritN.clone();n.repeat.set(W/.7,D/.7);n.needsUpdate=true;
 const m=new THREE.MeshStandardMaterial({map:t,normalMap:n,normalScale:NS(1.1),roughness:1,transparent:!!fade});const rep=new THREE.Vector2(W/.7,D/.7);
 m.onBeforeCompile=sh=>{sh.uniforms.gritMap={value:gritT};sh.uniforms.gritRep={value:rep};sh.fragmentShader='uniform sampler2D gritMap;uniform vec2 gritRep;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=texture2D(gritMap,vMapUv*gritRep).rgb*1.2;')};m.customProgramCacheKey=()=>'grit';
 return add(p,geo,m,x0+W/2,.006,z0+D/2,{cast:false})}
function softPath(ctx,pts,w,col,a){ctx.lineCap='round';ctx.lineJoin='round';for(let k=5;k>=0;k--){ctx.globalAlpha=a*(k?.16:1);ctx.strokeStyle=col;ctx.lineWidth=w+k*.18;ctx.beginPath();ctx.moveTo(...pts[0]);for(const q of pts.slice(1))ctx.lineTo(...q);ctx.stroke()}ctx.globalAlpha=1}
function blotches(ctx,n,area,cols,r0,r1,al){for(let i=0;i<n;i++){const[x,z]=area(),r=rr(r0,r1),gr=ctx.createRadialGradient(x,z,0,x,z,r),c=pick(cols);gr.addColorStop(0,hexA(c,al));gr.addColorStop(1,hexA(c,0));ctx.fillStyle=gr;ctx.fillRect(x-r,z-r,2*r,2*r)}}
const leaf1T=(()=>{const c=canvas(32,32),g=c.getContext('2d');g.fillStyle='#fff';g.beginPath();g.moveTo(3,16);g.quadraticCurveTo(16,2,29,16);g.quadraticCurveTo(16,30,3,16);g.fill();g.strokeStyle='rgba(0,0,0,.3)';g.beginPath();g.moveTo(3,16);g.lineTo(29,16);g.stroke();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
function fallenLeaves(p,n,where,cols){const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),M({map:leaf1T,alphaTest:.5,side:THREE.DoubleSide,roughness:.9}),n);im.receiveShadow=true;for(let i=0;i<n;i++){const[x,z,y=0]=where(),s=rr(.05,.09);dum.position.set(x,y+rr(.008,.02),z);dum.rotation.set(-Math.PI/2+rr(-.35,.35),0,rr(0,6.28),'XYZ');dum.scale.set(s,s,s);dum.updateMatrix();im.setMatrixAt(i,dum.matrix);im.setColorAt(i,C(pick(cols)).multiplyScalar(rr(.75,1.1)))}p.add(im);return im}
const hairT=tex(256,256,(g,W,H)=>{g.fillStyle='#d4d4d4';g.fillRect(0,0,W,H);for(let i=0;i<9000;i++){const x=rnd()*W,y=rnd()*H,l=rr(3,9),v=rr(170,245)|0;g.strokeStyle=`rgba(${v},${v},${v},.6)`;g.lineWidth=rr(.6,1.2);g.beginPath();g.moveTo(x,y);g.lineTo(x+rr(-.8,.8),y+l);g.stroke()}});
hairT.colorSpace=THREE.NoColorSpace;
const hairN=nmap(hairT,1.4);
const tailT=(()=>{const c=canvas(64,256),g=c.getContext('2d');for(let i=0;i<80;i++){const x0=32+rr(-6,6),x1=32+rr(-26,26),l=rr(150,250);g.strokeStyle=`rgba(${rr(30,70)|0},${rr(22,50)|0},${rr(14,34)|0},.9)`;g.lineWidth=rr(1,2.2);g.beginPath();g.moveTo(x0,0);g.quadraticCurveTo(x0,l*.5,x1,l);g.stroke()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
function fur(col,o={}){const c=C(col);return new THREE.MeshPhysicalMaterial(Object.assign({map:hairT,normalMap:hairN,normalScale:NS(.6),color:c,roughness:.85,sheen:1,sheenRoughness:.45,sheenColor:c.clone().lerp(C('#ffffff'),.4)},o))}
const pxU={value:600},pghSmoke=[],alaSmoke=[],pghGlow=[];
let cat=null,dog=null,lanternL=null,lanternH=null;
const puffT=(()=>{const c=canvas(128,128),g=c.getContext('2d');for(let i=0;i<16;i++){const x=64+rr(-24,24),y=64+rr(-24,24),r=rr(16,40),gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)}const id=g.getImageData(0,0,128,128),d=id.data;for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,n=fbm(x/20+3,y/20+7,4),r=Math.hypot(x-64,y-64)/64;d[i+3]=Math.min(255,d[i+3]*(.4+n*1.1))*Math.max(0,1-r*r);const v=185+n*70;d[i]=d[i+1]=d[i+2]=v}g.putImageData(id,0,0);return new THREE.CanvasTexture(c)})();
function smokeSystem(parent,em,wind){const P=[],ph=[],sz=[],ri=[],sp=[],op=[],nf=[],wd=[];for(const e of em)for(let k=0;k<e[3];k++){P.push(e[0],e[1],e[2]);ph.push(k/e[3]+rr(-.02,.02));sz.push(e[4]*rr(.85,1.15));ri.push(e[5]);sp.push(e[6]*rr(.9,1.1));op.push(e[7]);nf.push(e[8]?1:0);wd.push(e[9]??e[5]*.6)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));for(const[k,v]of[['ph',ph],['sz',sz],['ri',ri],['sp',sp],['op',op],['nf',nf],['wd',wd]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,1));
 const u={uT:timeU,uS:pxU,uCol:{value:new THREE.Color(.6,.6,.62)},uWind:{value:wind.clone().normalize()},uFogC:{value:fog.color},uFogD:{value:.008},map:{value:puffT}};
 const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
  vertexShader:`uniform float uT,uS,uFogD;uniform vec3 uWind;attribute float ph,sz,ri,sp,op,nf,wd;varying float vA,vR,vF;void main(){float l=fract(uT*sp+ph);vec3 p=position;p.y+=pow(l,.8)*ri;p+=uWind*l*l*wd;p.x+=sin(uT*.7+ph*21.)*.05*l*ri;p.z+=cos(uT*.6+ph*13.)*.05*l*ri;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uS*sz*(.35+l*1.9)/-mv.z;vA=op*smoothstep(0.,.12,l)*(1.-smoothstep(.4,1.,l));vR=ph*6.28+l*1.6;float d=-mv.z;vF=nf>.5?0.:1.-exp(-uFogD*uFogD*d*d);}`,
  fragmentShader:`uniform sampler2D map;uniform vec3 uCol,uFogC;varying float vA,vR,vF;void main(){vec2 c=gl_PointCoord-.5;float cs=cos(vR),sn=sin(vR);c=mat2(cs,-sn,sn,cs)*c;vec4 t=texture2D(map,c+.5);float a=t.a*vA*(1.-vF*.7);if(a<.003)discard;gl_FragColor=vec4(mix(uCol*(.7+.3*t.r),uFogC,vF),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
 const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.renderOrder=2;parent.add(pts);return u}
function glowSystem(parent,list,col){const P=[],Sz=[];for(const[x,y,z,sz]of list){P.push(x,y,z);Sz.push(sz)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('sz',new THREE.Float32BufferAttribute(Sz,1));
 const u={uS:pxU,uI:{value:1},uCol:{value:C(col)},uFogD:{value:.008}};const pts=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`uniform float uS,uFogD;attribute float sz;varying float vF;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=max(2.5,uS*sz/-mv.z);float d=-mv.z;vF=exp(-uFogD*uFogD*d*d);}`,
  fragmentShader:`uniform vec3 uCol;uniform float uI;varying float vF;void main(){float d=length(gl_PointCoord-.5)*2.;float a=(smoothstep(.22,0.,d)*1.3+pow(max(0.,1.-d),2.5)*.45)*uI*(.4+.6*vF);gl_FragColor=vec4(uCol*a,1.);
#include <colorspace_fragment>
}`}));pts.frustumCulled=false;parent.add(pts);return u}
const glowT=(()=>{const c=canvas(128,128),g=c.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
const aoT=(()=>{const c=canvas(128,128),g=c.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.85)');gr.addColorStop(.5,'rgba(0,0,0,.4)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const leafT=(()=>{const c=canvas(128,128),g=c.getContext('2d');for(let i=0;i<28;i++){const x=rr(18,110),y=rr(18,110),a=rr(0,6.28),l=rr(18,32),w=l*rr(.38,.52),v=rr(150,255)|0;g.save();g.translate(x,y);g.rotate(a);g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.moveTo(-l/2,0);g.quadraticCurveTo(0,-w,l/2,0);g.quadraticCurveTo(0,w,-l/2,0);g.fill();g.strokeStyle='rgba(0,0,0,.22)';g.lineWidth=1;g.beginPath();g.moveTo(-l/2,0);g.lineTo(l/2,0);g.stroke();g.restore()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;return t})();
const barkT=tex(256,512,(g,W,H)=>{g.fillStyle='#2e2620';g.fillRect(0,0,W,H);
 for(let i=0;i<110;i++){const x=rnd()*W,y=rnd()*H,w=rr(10,26),h=rr(50,150),c=`hsl(${rr(20,34)},${rr(7,15)}%,${rr(26,44)}%)`;for(const dx of[-W,0,W])for(const dy of[-H,0,H]){const X=x+dx,Y=y+dy;if(X+w<0||X-w>W||Y+h<0||Y-h>H)continue;g.fillStyle=c;g.beginPath();for(let k=0;k<=10;k++){const a=k/10*Math.PI*2;g.lineTo(X+Math.sin(a)*w/2*rr(.75,1.1),Y-Math.cos(a)*h/2*rr(.85,1))}g.closePath();g.fill()}}
 g.strokeStyle='#120d0a';for(let k=0;k<24;k++){let x=rnd()*W;g.lineWidth=rr(1.5,4.5);g.beginPath();g.moveTo(x,0);for(let y=0;y<=H;y+=10){x+=rr(-3,3);g.lineTo(x,y)}g.stroke()}
 for(let k=0;k<60;k++){const x=rnd()*W,y=rnd()*H;g.strokeStyle='rgba(12,8,6,.7)';g.lineWidth=rr(1,2.2);g.beginPath();g.moveTo(x,y);g.lineTo(x+rr(6,18),y+rr(-2,2));g.stroke()}
 speck(g,W,H,['#6a6a52','#7d7c62','#14100c'],2200,1,3,.35)},[.7,1.4]);
const barkN=nmap(barkT,4.5);
const roomT=tex(128,128,(g,W,H)=>{const gr=g.createRadialGradient(W*.5,H*.3,4,W*.5,H*.45,W*.85);gr.addColorStop(0,'#fff0c8');gr.addColorStop(.4,'#f6b56a');gr.addColorStop(1,'#7a3a18');g.fillStyle=gr;g.fillRect(0,0,W,H);g.fillStyle='rgba(150,80,40,.14)';for(let x=0;x<W;x+=10)g.fillRect(x,0,3,H*.8);g.fillStyle='rgba(70,35,15,.55)';g.fillRect(0,H*.8,W,H*.2);g.fillStyle='rgba(80,40,20,.45)';g.fillRect(W*.62,H*.28,W*.2,H*.16)});
const doorT=tex(64,128,(g,W,H)=>{const gr=g.createRadialGradient(W*.55,H*.25,2,W*.55,H*.4,H*.7);gr.addColorStop(0,'#fff0c8');gr.addColorStop(.45,'#f0a860');gr.addColorStop(1,'#6a3418');g.fillStyle=gr;g.fillRect(0,0,W,H);g.fillStyle='rgba(60,25,12,.85)';g.fillRect(0,0,W*.2,H);g.fillStyle='rgba(120,40,30,.55)';g.fillRect(W*.35,H*.72,W*.4,H*.28);g.fillStyle='rgba(60,30,15,.4)';for(let i=0;i<6;i++)g.fillRect(W*.7,H*(.3+i*.07),W*.3,3)});
const lampT=tex(128,128,(g,W,H)=>{const gr=g.createRadialGradient(W*.5,H*.45,3,W*.5,H*.5,W*.75);gr.addColorStop(0,'#ffe7a0');gr.addColorStop(.35,'#f39a3e');gr.addColorStop(1,'#4a1e0a');g.fillStyle=gr;g.fillRect(0,0,W,H);g.fillStyle='rgba(50,22,8,.6)';g.fillRect(0,H*.78,W,H*.22);g.fillStyle='rgba(40,18,6,.55)';g.fillRect(W*.15,H*.55,W*.45,H*.08)});
const fabCache={};
function fabric(kind,a,b){const key=kind+a+b;if(fabCache[key])return fabCache[key];return fabCache[key]=tex(64,128,(g,W,H)=>{g.fillStyle=a;g.fillRect(0,0,W,H);
 if(kind==='gingham'){g.fillStyle=hexA(b,.5);for(let x=0;x<W;x+=16)g.fillRect(x,0,8,H);for(let y=0;y<H;y+=16)g.fillRect(0,y,W,8)}
 if(kind==='stripe'){g.fillStyle=b;for(let x=0;x<W;x+=12)g.fillRect(x,0,5,H)}
 if(kind==='dots'){g.fillStyle=b;for(let y=6;y<H;y+=12)for(let x=(y%24?6:0);x<W;x+=12){g.beginPath();g.arc(x,y,2.4,0,7);g.fill()}}
 if(kind==='lace'){g.strokeStyle=b;g.lineWidth=1.2;for(let y=8;y<H;y+=14)for(let x=8;x<W;x+=14){g.beginPath();g.arc(x,y,4,0,7);g.stroke()}}
 speck(g,W,H,['#000000','#ffffff'],200,1,2,.06)})}
function garment(kind,col,acc){const c=canvas(128,128),g=c.getContext('2d');g.fillStyle=col;const path=pts=>{g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.closePath()};
 if(kind==='shirt'){path([[34,10],[54,4],[64,14],[74,4],[94,10],[124,44],[108,58],[94,44],[94,124],[34,124],[34,44],[20,58],[4,44]]);g.fill();g.fillStyle=acc;for(let y=22;y<120;y+=16){g.beginPath();g.arc(64,y,2.4,0,7);g.fill()}g.fillStyle='rgba(0,0,0,.15)';g.fillRect(63,14,2,110);g.fillRect(40,30,16,3)}
 if(kind==='dress'){const P=[[46,4],[82,4],[86,46],[114,124],[14,124],[42,46]];path(P);g.fill();g.save();path(P);g.clip();g.fillStyle=acc;for(let y=10;y<124;y+=12)for(let x=(y%24?8:14);x<124;x+=12){g.beginPath();g.arc(x,y,2.6,0,7);g.fill()}g.fillStyle='rgba(0,0,0,.2)';g.fillRect(38,44,52,5);g.restore()}
 if(kind==='overalls'){g.fillRect(44,6,40,42);g.fillRect(30,44,68,22);g.fillRect(30,60,30,66);g.fillRect(68,60,30,66);g.fillStyle=acc;g.fillRect(48,6,5,5);g.fillRect(75,6,5,5);g.strokeStyle='rgba(255,220,150,.55)';g.lineWidth=1.5;g.strokeRect(52,20,24,14)}
 if(kind==='towel'){g.fillRect(8,4,112,120);g.fillStyle=acc;g.fillRect(8,96,112,8);g.fillRect(8,108,112,4)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function quilt(style){return tex(128,128,(g,W,H)=>{const pal=['#c23b2a','#e2a33a','#2f4f8a','#f1e6cc','#3d7a4a','#d86a8a','#6a3f86','#e86a2a','#8fb0d8'];
 if(style===0){let s=0;while(s<62){g.fillStyle=pick(pal);g.fillRect(s,s,W-2*s,H-2*s);s+=rr(6,11)}}
 else{let x=0;while(x<W){const w=rr(9,22);g.fillStyle=pick(pal);g.fillRect(x,0,w,H);if(rnd()<.55){let y=rr(0,20);while(y<H){g.fillStyle=pick(pal);g.fillRect(x,y,w,rr(5,12));y+=rr(18,36)}}x+=w}}
 g.strokeStyle='rgba(0,0,0,.08)';for(let i=4;i<W;i+=8){g.beginPath();g.moveTo(i,0);g.lineTo(i,H);g.stroke()}speck(g,W,H,['#000000','#ffffff'],500,1,2,.08)})}
const barkM=M({map:barkT,normalMap:barkN,normalScale:NS(1.6),roughness:.95});
const leafM=new THREE.MeshStandardMaterial({map:leafT,alphaTest:.5,side:THREE.DoubleSide,roughness:.85});
const leafBallM=new THREE.MeshStandardMaterial({map:leafT,alphaTest:.5,side:THREE.DoubleSide,roughness:.85,vertexColors:true});
function coreOf(p,im,n,cols){const c=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,9),M({roughness:1}),n);for(let i=0;i<n;i++){im.getMatrixAt(i,mtx);mtx.decompose(pos,q,sc);sc.multiplyScalar(.68);mtx.compose(pos,q,sc);c.setMatrixAt(i,mtx);c.setColorAt(i,C(pick(cols)).multiplyScalar(.55))}c.castShadow=im.castShadow;c.receiveShadow=true;p.add(c);return c}
function leafBallGeo(n){const P=[],N=[],U=[],Cc=[],I=[];for(let i=0;i<n;i++){const u=V3(rr(-1,1),rr(-1,1),rr(-1,1));if(u.lengthSq()<1e-4)u.set(0,1,0);u.normalize();const d=Math.cbrt(rnd()),c=u.clone().multiplyScalar(d*.85);dum.position.copy(c);dum.rotation.set(0,0,0);dum.lookAt(c.x+u.x,c.y+u.y,c.z+u.z);dum.rotateZ(rr(0,6.28));const sz=rr(.38,.6);dum.scale.set(sz,sz,sz);dum.updateMatrix();const b=P.length/3,k=.5+.5*d;for(const[a,e]of[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){const v=V3(a,e,0).applyMatrix4(dum.matrix);P.push(v.x,v.y,v.z);N.push(u.x,u.y,u.z);U.push(a+.5,e+.5);Cc.push(k,k,k)}I.push(b,b+1,b+2,b,b+2,b+3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.setIndex(I);return g}
const glassM=new THREE.MeshStandardMaterial({color:0xdfe9f5,transparent:true,opacity:.14,roughness:.06,metalness:.2,depthWrite:false});
const litRoomM=new THREE.MeshStandardMaterial({color:0x221810,emissive:0xffffff,emissiveMap:roomT,emissiveIntensity:1.1,roughness:1});
const darkRoomM=M({color:0x6a5648,map:roomT});
const doorM=new THREE.MeshStandardMaterial({color:0x221810,emissive:0xffffff,emissiveMap:doorT,emissiveIntensity:1.1,roughness:1});
const lampM=new THREE.MeshStandardMaterial({color:0x1a1008,emissive:0xffffff,emissiveMap:lampT,emissiveIntensity:1.25,roughness:1});
const aoMs={};
function ao(p,x,z,sx,sz,op=.55,y=.022){const m=aoMs[op]||(aoMs[op]=new THREE.MeshBasicMaterial({map:aoT,color:0x000000,transparent:true,depthWrite:false,opacity:op}));const e=new THREE.Mesh(new THREE.PlaneGeometry(sx,sz).rotateX(-Math.PI/2),m);e.position.set(x,y,z);e.renderOrder=1;p.add(e);return e}
function halo(p,x,y,z,s,col,op=.35){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,color:col,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:op}));sp.position.set(x,y,z);sp.scale.set(s,s,1);p.add(sp);return sp}
const smokes=[];
function smoke(p,x,y,z,n,o){for(let k=0;k<n;k++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,color:o.col||0x9a9aa4,depthWrite:false,transparent:true,opacity:0,fog:o.fog!==false}));s.userData=Object.assign({x,y,z,ph:k/n,sp:.05,size:1,rise:3,drift:1,op:.25},o);p.add(s);smokes.push(s)}}
const tuftG=(()=>{const P=[],Cc=[],N=[],I=[];for(let i=0;i<12;i++){const a=rr(0,6.28),lean=rr(.05,.3),h=rr(.18,.5),w=rr(.01,.02),bx=Math.cos(a)*rr(0,.05),bz=Math.sin(a)*rr(0,.05),dx=Math.cos(a),dz=Math.sin(a),b=P.length/3,dry=rnd()<.15;for(let j=0;j<=3;j++){const t=j/3,off=lean*t*t,y=h*t*(1-.15*t),ww=w*(1-t*.92);for(const sg of[-1,1]){P.push(bx+dx*off-dz*ww*sg,y,bz+dz*off+dx*ww*sg);Cc.push(...(dry?[.8,.7,.42]:[.42+.6*t,.48+.55*t,.36+.3*t]));N.push(0,1,0)}}for(let j=0;j<3;j++){const r0=b+j*2;I.push(r0,r0+1,r0+2,r0+1,r0+3,r0+2)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);return g})();
const grassCardT=(()=>{const c=canvas(256,256),g=c.getContext('2d');for(let i=0;i<170;i++){const x0=rr(8,248),h=rr(80,250),lean=rr(-55,55),w=rr(2.5,6),dry=rnd()<.13,c0=dry?'#8a7440':pick(['#2e4a1a','#3a5a20','#33501c','#44602a']),c1=dry?'#c8b070':pick(['#9ab84a','#b4c860','#88a840','#a8b450','#c0c870']),gr=g.createLinearGradient(0,256,0,256-h);gr.addColorStop(0,c0);gr.addColorStop(1,c1);g.fillStyle=gr;g.beginPath();g.moveTo(x0-w/2,256);g.quadraticCurveTo(x0+lean*.3,256-h*.55,x0+lean,256-h);g.quadraticCurveTo(x0+lean*.3+w*.25,256-h*.55,x0+w/2,256);g.closePath();g.fill()}
 for(let i=0;i<14;i++){const x0=rr(20,236),h=rr(170,250),lean=rr(-30,30);g.strokeStyle='#8a8a4a';g.lineWidth=1.4;g.beginPath();g.moveTo(x0,256);g.quadraticCurveTo(x0+lean*.3,256-h*.5,x0+lean,256-h);g.stroke();for(let k=0;k<7;k++){g.fillStyle=pick(['#c8b878','#b0a060','#d8c890']);g.beginPath();g.ellipse(x0+lean+rr(-4,4),256-h+k*5,2,4,rr(-.6,.6),0,7);g.fill()}}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;return t})();
const gCardG=(()=>{const P=[],N=[],U=[],I=[];for(let k=0;k<3;k++){const a=k*Math.PI/3,ca=Math.cos(a),sa=Math.sin(a),b=P.length/3;for(let j=0;j<=3;j++)for(let i=0;i<=1;i++){const x=i-.5,y=j/3;P.push(x*ca,y,x*sa);N.push(0,1,0);U.push(i,y)}for(let j=0;j<3;j++){const r0=b+j*2,r1=r0+2;I.push(r0,r0+1,r1,r0+1,r1+1,r1)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g})();
function grassCards(p,pts,cols,amp=.22){const mat=new THREE.MeshStandardMaterial({map:grassCardT,alphaTest:.42,side:THREE.DoubleSide,roughness:.9});sway(mat,amp,false);const im=new THREE.InstancedMesh(gCardG,mat,pts.length);im.receiveShadow=true;pts.forEach(([x,z,w,h],i)=>{dum.position.set(x,0,z);dum.rotation.set(0,rr(0,6.28),0);dum.scale.set(w,h,w);dum.updateMatrix();im.setMatrixAt(i,dum.matrix);im.setColorAt(i,C(pick(cols)).multiplyScalar(rr(.85,1.12)))});p.add(im);return im}
function tufts(p,pts,cols,amp=.3){const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1});sway(mat,amp,false);const im=new THREE.InstancedMesh(tuftG,mat,pts.length);im.receiveShadow=true;pts.forEach(([x,z,s,y=0],i)=>{dum.position.set(x,y,z);dum.rotation.set(0,rr(0,6.28),0);dum.scale.set(s,s*rr(.8,1.3),s);dum.updateMatrix();im.setMatrixAt(i,dum.matrix);im.setColorAt(i,C(pick(cols)))});p.add(im);return im}
function blooms(p,pts,cols,r=.035){const im=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r,1),M({roughness:.7}),pts.length);pts.forEach(([x,y,z],i)=>{dum.position.set(x,y,z);dum.rotation.set(0,0,0);dum.scale.set(1,.7,1);dum.updateMatrix();im.setMatrixAt(i,dum.matrix);im.setColorAt(i,C(pick(cols)))});p.add(im);return im}
function leafBall(p,cx,cy,cz,r,n,cols,card,droop=0){const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),leafM,n);im.castShadow=im.receiveShadow=true;for(let i=0;i<n;i++){const u=V3(rr(-1,1),rr(-1,1)-droop,rr(-1,1)).normalize(),d=r*Math.cbrt(rnd());dum.position.set(cx+u.x*d,cy+u.y*d,cz+u.z*d);dum.lookAt(dum.position.x+u.x,dum.position.y+u.y,dum.position.z+u.z);dum.rotateZ(rr(0,6.28));const s=card*rr(.75,1.25);dum.scale.set(s,s,s);dum.updateMatrix();im.setMatrixAt(i,dum.matrix);im.setColorAt(i,C(pick(cols)).multiplyScalar(.55+.45*d/r))}p.add(im);return im}
function makeTree(p,x,z,o){const g=group(p,x,0,z,o.ry||0),tips=[];
 function branch(s,dir,len,r,dep){const pts=[s.clone()];let d=dir.clone(),c=s.clone();for(let i=1;i<=4;i++){d.add(V3(rr(-.18,.18),rr(-.05,.1)+(dep>0?.05:0),rr(-.18,.18))).normalize();c=c.clone().addScaledVector(d,len/4);pts.push(c)}
  const cv=new THREE.CatmullRomCurve3(pts),r1=r*(dep>=o.depth?.3:.6);add(g,tubeTaper(cv,dep?6:14,r,r1,dep?8:16,dep<2?.09:.04,rnd()*9),barkM,0,0,0);if(dep>0)add(g,new THREE.SphereGeometry(r*1.06,10,8),barkM,s.x,s.y,s.z);
  if(dep>=o.depth){tips.push(c);return cv}
  const kids=dep===0?o.k0:o.k;for(let k=0;k<kids;k++){const t=dep===0?rr(.7,1):rr(.4,1),pt=cv.getPointAt(t),tg=cv.getTangentAt(t),az=(k/kids)*Math.PI*2+rr(-.5,.5);
   const perp=V3(Math.cos(az),0,Math.sin(az));perp.addScaledVector(tg,-perp.dot(tg)).normalize();const th=dep===0?rr(o.th0||.6,(o.th0||.6)+.4):rr(.45,.85);const nd=tg.clone().multiplyScalar(Math.cos(th)).addScaledVector(perp,Math.sin(th));nd.y+=o.up??.12;nd.normalize();
   branch(pt,nd,len*rr(.55,.72)*(dep===0?(o.l1||1.1):1),r*rr(.5,.62),dep+1)}
  return cv}
 const trunk=branch(V3(0,0,0),V3(o.lean||0,1,0).normalize(),o.trunk,o.r,0);
 for(let k=0;k<6;k++){const a=k/6*Math.PI*2+rr(-.3,.3),Lr=o.r*rr(3.2,4.6),d=V3(Math.cos(a),0,Math.sin(a));const cv=new THREE.CatmullRomCurve3([V3(d.x*o.r*.3,o.r*1.7,d.z*o.r*.3),V3(d.x*Lr*.35,o.r*.55,d.z*Lr*.35),V3(d.x*Lr,-.08,d.z*Lr)]);add(g,tubeTaper(cv,9,o.r*.6,o.r*.08,8,.06,k),barkM)}
 const ctr=tips.reduce((a,b)=>a.add(b),V3(0,0,0)).multiplyScalar(1/tips.length);let maxD=.01;tips.forEach(t=>maxD=Math.max(maxD,t.distanceTo(ctr)));maxD+=o.cl;
 const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),leafM,o.leaves);im.castShadow=im.receiveShadow=true;
 for(let i=0;i<o.leaves;i++){const tp=tips[i%tips.length],u=V3(rr(-1,1),rr(-.6,1),rr(-1,1)).normalize(),pp=tp.clone().addScaledVector(u,o.cl*Math.cbrt(rnd()));dum.position.copy(pp);const out=pp.clone().sub(ctr),dl=out.length();out.normalize().lerp(u,.4).normalize();dum.lookAt(pp.x+out.x,pp.y+out.y,pp.z+out.z);dum.rotateZ(rr(0,6.28));const s=o.card*rr(.75,1.25);dum.scale.set(s,s,s);dum.updateMatrix();im.setMatrixAt(i,dum.matrix);const col=C(pick(o.cols));col.offsetHSL(rr(-.012,.012),rr(-.05,.05),rr(-.04,.04)).multiplyScalar(.6+.45*clamp(dl/maxD,0,1));im.setColorAt(i,col)}
 g.add(im);return{g,trunk}}
function cloth(p,map,w,h,x,y,z,ry,alpha){const mat=M({map,side:THREE.DoubleSide,alphaTest:alpha?.5:0,roughness:.95});sway(mat,.07,true);const m=add(p,new THREE.PlaneGeometry(w,h,6,5),mat,x,y-h/2,z,{ry});for(const s of[-1,1])add(p,BW(.025,.08,.03),M({color:0xd9c9a0}),x+Math.cos(ry)*s*w*.38,y-.01,z-Math.sin(ry)*s*w*.38);return m}
function lineBetween(p,a,b,sag,r=.008,col=0xd8d0bc){const pts=[];for(let i=0;i<=12;i++){const t=i/12;pts.push(new THREE.Vector3().lerpVectors(a,b,t).add(V3(0,-sag*4*t*(1-t),0)))}return add(p,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,r,4),new THREE.MeshStandardMaterial({color:col,roughness:.9}),0,0,0,{recv:false})}
const skyU={top:{value:C('#000')},mid:{value:C('#000')},bot:{value:C('#000')},glow:{value:C('#000')},sdir:{value:V3(0,.2,1)}};
const env=new THREE.Group();scene.add(env);
const sky=new THREE.Mesh(new THREE.SphereGeometry(1200,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyU,
 vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 top,mid,bot,glow,sdir;varying vec3 vP;void main(){vec3 d=normalize(vP);float h=d.y;vec3 c=h>0.?mix(mid,top,pow(smoothstep(0.,.5,h),.55)):mix(mid,bot,smoothstep(0.,-.1,h));float s=max(dot(d,normalize(sdir)),0.);c+=glow*(pow(s,4.)*.55+pow(s,60.)*.7+pow(s,900.)*3.);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
sky.renderOrder=-1;
scene.add(sky);
const hemi=new THREE.HemisphereLight(0xffffff,0x444444,1);
scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,2);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:200});
sun.shadow.bias=-.0005;
sun.shadow.normalBias=.04;
env.add(sun,sun.target);
const PGH=new THREE.Group(),ALA=new THREE.Group();
scene.add(PGH,ALA);PGH.visible=ALA.visible=false;
const pghHalos=[],litCurts=[];
const brickFaceT=tex(64,32,(g,W,H)=>{g.fillStyle='#d8d0c8';g.fillRect(0,0,W,H);speck(g,W,H,['#b8aca0','#f0e8e0','#9a8e84','#6a5a50'],500,1,2,.6)}),brickFaceN=nmap(brickFaceT,2);
const brickInstM=M({map:brickFaceT,normalMap:brickFaceN,roughness:.92});
const mortarT=tex(128,128,(g,W,H)=>{g.fillStyle='#b4aa9c';g.fillRect(0,0,W,H);speck(g,W,H,['#9a9084','#cfc6b8','#8a8074'],3000,1,2,.6)},[.5,.5]),mortarM=M({map:mortarT,roughness:1});
const BCOL=['#9a3f2a','#a84a30','#8e3a28','#b0553a','#7e3424','#a24634','#94442e','#b25e40'];
function brickWall(p,ox,oz,ry,xa,xb,ya,yb,holes,tri,revealM){const g=group(p,ox,0,oz,ry),sh=new THREE.Shape();
 if(tri){sh.moveTo(xa,ya);sh.lineTo(xb,ya);sh.lineTo((xa+xb)/2,yb);sh.closePath()}else{sh.moveTo(xa,ya);sh.lineTo(xb,ya);sh.lineTo(xb,yb);sh.lineTo(xa,yb);sh.closePath()}
 for(const h of holes)if(!h[4]){const hp=new THREE.Path();hp.moveTo(h[0],h[2]);hp.lineTo(h[0],h[3]);hp.lineTo(h[1],h[3]);hp.lineTo(h[1],h[2]);hp.closePath();sh.holes.push(hp)}
 add(g,new THREE.ExtrudeGeometry(sh,{depth:.15,bevelEnabled:false}),[mortarM,revealM],0,0,0);
 const L=[],cxm=(xa+xb)/2,hw=(xb-xa)/2,inTri=(x,y)=>!tri||Math.abs(x-cxm)<=hw*(1-(y-ya)/(yb-ya))+.001;
 let row=0;for(let y=ya+.006;y+.064<=yb+.001;y+=.075,row++){for(let x=xa-(row%2)*.105;x<xb;x+=.21){let segs=[[Math.max(x,xa),Math.min(x+.2,xb)]];
  for(const h of holes)if(y+.064>h[2]-.004&&y<h[3]+.004)segs=segs.flatMap(([a,b])=>{const r=[];if(a<h[0]-.008)r.push([a,Math.min(b,h[0]-.008)]);if(b>h[1]+.008)r.push([Math.max(a,h[1]+.008),b]);return r});
  for(const[a,b]of segs){if(b-a<.045||!inTri(a,y+.064)||!inTri(b,y+.064))continue;L.push([(a+b)/2,y+.032,b-a])}}}
 const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),brickInstM,L.length);im.receiveShadow=true;
 L.forEach(([x,y,l],i)=>{eul.set(rr(-.012,.012),rr(-.012,.012),rr(-.008,.008));q.setFromEuler(eul);mtx.compose(pos.set(x,y+rr(-.002,.002),.17+rr(-.005,.005)),q,sc.set(l,.064,.04));im.setMatrixAt(i,mtx);im.setColorAt(i,C(pick(BCOL)).multiplyScalar(rnd()<.07?.6:rr(.85,1.12)))});g.add(im);return g}
const boardTex=(base,grain)=>tex(64,512,(g,W,H)=>{g.fillStyle=base;g.fillRect(0,0,W,H);g.strokeStyle=grain;for(let k=0;k<16;k++){g.globalAlpha=rr(.1,.35);g.lineWidth=rr(.6,1.6);const gx=rnd()*W;g.beginPath();g.moveTo(gx,0);g.bezierCurveTo(gx+rr(-6,6),H*.33,gx+rr(-6,6),H*.66,gx,H);g.stroke()}g.globalAlpha=1;for(let k=0;k<2;k++)if(rnd()<.7){g.fillStyle=grain;g.globalAlpha=.5;g.beginPath();g.ellipse(rr(15,49),rnd()*H,rr(3,5),rr(6,10),0,0,7);g.fill();g.globalAlpha=1}blot(g,W,H,['#3a3028','#5a4c40'],10,8,30,.3);speck(g,W,H,['#2a2018','#c8b8a0'],500,1,2,.3);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,0,2,H);g.fillRect(W-2,0,2,H)});
function planks(p,list,mat,cols){const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,list.length);im.castShadow=im.receiveShadow=true;list.forEach(([x,y,z,w,h,d,ry=0],i)=>{eul.set(rr(-.008,.008),ry+rr(-.006,.006),rr(-.008,.008));q.setFromEuler(eul);mtx.compose(pos.set(x,y+rr(-.003,.003),z),q,sc.set(w,h,d));im.setMatrixAt(i,mtx);im.setColorAt(i,C(pick(cols)).multiplyScalar(rr(.82,1.08)))});p.add(im);return im}
const porchT=tex(256,1024,(g,W,H)=>{woodDraw(g,W,H,'#a39d8c','#4a443a',4);peel(g,W,H,'#86b8a0',70);seams(g,H,W/4,4)},[.6,2.4]);
const floorT=tex(256,1024,(g,W,H)=>{woodDraw(g,W,H,'#9a958a','#4a463e',4);peel(g,W,H,'#7d8f96',55);seams(g,H,W/4,4)},[.6,2.4]);
const fenceT=tex(256,1024,(g,W,H)=>woodDraw(g,W,H,'#b48d60','#5b4329',4),[.6,2.4]);
const oakT=tex(256,512,(g,W,H)=>woodDraw(g,W,H,'#8a5a32','#3e2614',4),[.6,1.2]);
const shingleT=tex(256,256,(g,W,H)=>{g.fillStyle='#24302c';g.fillRect(0,0,W,H);g.setTransform(0,1,1,0,0,0);const rows=8,rh=H/rows;for(let r=0;r<rows;r++){const o=(r%2)*16;for(let x=-32+o;x<W;x+=32){g.fillStyle=`hsl(${rr(150,175)},${rr(10,20)}%,${rr(22,32)}%)`;g.fillRect(x+1,r*rh+1,30,rh-3);g.fillStyle='rgba(0,0,0,.5)';g.fillRect(x+1,r*rh+rh-4,30,3)}}g.setTransform(1,0,0,1,0,0);speck(g,W,H,['#6a7a72','#111111','#8a8a7a'],3000,1,2,.45)},[1.2,1.2]);
const clapT=tex(256,256,(g,W,H)=>{g.fillStyle='#e2c873';g.fillRect(0,0,W,H);const n=8,bh=H/n;for(let i=0;i<n;i++){g.fillStyle='rgba(255,255,255,.18)';g.fillRect(0,i*bh,W,3);g.fillStyle='rgba(90,60,10,.35)';g.fillRect(0,i*bh+bh-5,W,5)}blot(g,W,H,['#b89a50','#a08a50'],14,10,40,.3);speck(g,W,H,['#8d7a48','#fff2c0'],2500,1,2,.35)},[1.6,1.6]);
const drumT=tex(256,128,(g,W,H)=>{g.fillStyle='#2f4a3c';g.fillRect(0,0,W,H);blot(g,W,H,['#8a441e','#a95c2a','#5a2c14'],40,8,40,.85);speck(g,W,H,['#b87a42','#1d1a17','#5c2e15'],3000,1,3,.6)});
const ragT=tex(128,128,(g,W,H)=>{const cols=['#8b8f96','#7d4a3a','#b3a286','#41608a','#9a2e2a','#d9cfb8'];g.fillStyle='#9a9488';g.fillRect(0,0,W,H);for(let i=0;i<40;i++){g.fillStyle=pick(cols);g.save();g.translate(rnd()*W,rnd()*H);g.rotate(rnd()*3);g.fillRect(-rr(10,30),-rr(4,10),rr(20,60),rr(8,20));g.restore()}g.strokeStyle='#e9e0cb';g.lineWidth=1.5;for(let i=0;i<10;i++){g.beginPath();g.moveTo(0,rnd()*H);g.lineTo(W,rnd()*H);g.stroke()}});
const matT=tex(128,64,(g,W,H)=>{g.fillStyle='#7a4a2a';g.fillRect(0,0,W,H);for(let y=0;y<H;y+=4){g.fillStyle=y%8?'rgba(0,0,0,.18)':'rgba(255,220,170,.12)';g.fillRect(0,y,W,2)}g.fillStyle='#a8322a';g.fillRect(6,6,W-12,5);g.fillRect(6,H-11,W-12,5)});
const brick=M({map:brickT,normalMap:brickN,normalScale:NS(1.3)}),brickDark=M({map:brickT,normalMap:brickN,normalScale:NS(1.3),color:0xc8b8ae});
const porchN=nmap(porchT,1.6),floorN=nmap(floorT,1.6),fenceN=nmap(fenceT,1.8),oakN=nmap(oakT,1.6),shingleN=nmap(shingleT,3),clapN=nmap(clapT,2.5);
const trimM=M({color:0xf2ecdc,roughness:.7}),sillM=M({color:0xb7afa2}),porchM=M({map:porchT,normalMap:porchN}),floorM=M({map:floorT,normalMap:floorN});
const fenceM=M({map:fenceT,normalMap:fenceN}),rawM=M({map:fenceT,normalMap:fenceN,color:0xfff2e0}),postM=M({map:fenceT,normalMap:fenceN,color:0x9c8a76});
const roofM=M({map:shingleT,normalMap:shingleN,normalScale:NS(1.4)}),oakM=M({map:oakT,normalMap:oakN}),oakDk=M({map:oakT,normalMap:oakN,color:0xa08a78}),brassM=M({color:0xc0994a,roughness:.35,metalness:.8}),ironM=M({color:0x2a2a2c,roughness:.5,metalness:.6});
const dirtM=M({map:dirtT('#7a6248',['#6a553e','#8a7254','#5a4634','#958060'])});
const earthM=M({map:dirtT('#4f5236',['#5a5c3a','#44472e','#62643f','#3a4228'])});
const alleyM=M({map:brickT,normalMap:brickN,normalScale:NS(1.6),color:0x9a8e88}),drumM=M({map:drumT,roughness:.7,metalness:.3});
const GREENS=['#6f8f3a','#7f9c42','#8daa4a','#9aaa52','#66843a','#7a9a40'];
const FAB={gingham:['gingham','#f6f1e7','#c8322a'],lace:['lace','#f6f1e4','#cbbfa9'],dots:['dots','#f2cf5e','#fff8e6'],blue:['stripe','#eef2f7','#5d86ba'],green:['stripe','#f5ead6','#3f8a5a'],rose:['dots','#e9a0a0','#fff1ee']};
const curtCache={};
function curtM(k,lit){const key=k+lit;if(curtCache[key])return curtCache[key];const t=fabric(...FAB[k]);const m=M({map:t,roughness:.95,emissive:lit?0xffffff:0x000000,emissiveMap:lit?t:null,emissiveIntensity:lit?.45:0});if(lit)litCurts.push(m);return curtCache[key]=m}
const curtG=(()=>{const g=new THREE.PlaneGeometry(1,1,12,1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*Math.PI*5)*.012);g.computeVertexNormals();return g})();
function win(p,x,y,z,w,h,o={}){const g=group(p,x,y,z,o.ry||0);
 add(g,new THREE.PlaneGeometry(w,h),o.lit?litRoomM:darkRoomM,0,0,.004,{cast:false});
 if(o.cur){const cm=curtM(o.cur,!!o.lit),cw=w*.32;for(const s of[-1,1]){const c=add(g,curtG,cm,s*(w/2-cw/2),-.02,.02,{cast:false});c.scale.set(cw,h*.94,1)}const v=add(g,curtG,cm,0,h/2-.09,.024,{cast:false});v.scale.set(w,.18,1)}
 add(g,new THREE.PlaneGeometry(w,h),glassM,0,0,.045,{cast:false,recv:false});
 const f=.09,fm=o.frame||trimM;
 add(g,BW(w+2*f,f,.1),fm,0,h/2+f/2,.05);add(g,BW(w+2*f,f,.1),fm,0,-h/2-f/2,.05);add(g,BW(f,h,.1),fm,-w/2-f/2,0,.05);add(g,BW(f,h,.1),fm,w/2+f/2,0,.05);
 add(g,BW(w,.05,.07),fm,0,0,.06);add(g,BW(.04,h,.06),fm,0,0,.06);
 if(!o.plain){const dp=o.depth||0;add(g,BW(w+.4,.08,dp?dp+.18:.22),sillM,0,-h/2-f-.04,dp?(dp+.18)/2:.1);if(o.arch){const c=w/2+f+.08,sg=.2,Rr=(c*c+sg*sg)/(2*sg),yc=h/2+f+sg-Rr,t0=Math.atan2(h/2+f-yc,c),sh=new THREE.Shape();sh.absarc(0,yc,Rr+.17,t0,Math.PI-t0,false);sh.absarc(0,yc,Rr,Math.PI-t0,t0,true);sh.closePath();add(g,new THREE.ExtrudeGeometry(sh,{depth:.07,bevelEnabled:false,curveSegments:24}),o.arch,0,0,o.depth?o.depth-.01:0)}else add(g,BW(w+.3,.14,.06),sillM,0,h/2+f+.07,.03)}
 if(o.lit&&o.halo!==false)pghHalos.push([halo(g,0,0,.5,Math.max(w,h)*2,0xffb060,.22),.22]);
 return g}
function chair(p,x,z,ry,m,cush,y=.75,tilt=0){const g=group(p,x,y,z,ry);g.rotation.z=tilt;add(g,BW(.46,.05,.44),m,0,.45,0);for(const[a,b]of[[-.2,-.19],[.2,-.19],[-.2,.19],[.2,.19]])add(g,BW(.04,.45,.04),m,a,.225,b);add(g,BW(.04,.52,.04),m,-.2,.73,-.2);add(g,BW(.04,.52,.04),m,.2,.73,-.2);add(g,BW(.44,.08,.03),m,0,.94,-.2);add(g,BW(.44,.05,.03),m,0,.72,-.2);if(cush)add(g,BW(.42,.07,.4),cush,0,.51,.01);return g}

  // Things the house/farm builders create that the code at the bottom needs
  let bulbM, porchL, kitchen, boards, fence, gate, work, garden, pivot, ragW, batLean, batDown, coryStuff, lampBulbM, street, hillMats, stackM, glowM, millGlow, pghSmokeU, pghGlowU, curve, flames, fireL, mules, hens, ffU, alaSmokeU;

  // ===================== the Maxson house and yard, Pittsburgh (ported) =====================
  async function buildHouse(step) {
    await step("house");
    const H=group(PGH);
    await step("house");
    add(H,BW(8,6.4,7),brick,0,3.2,-3.5);
    await step("house");
    add(H,rough(BW(8.52,.56,7.5,48,4,42),.022,4),M({map:stoneT,normalMap:stoneN,color:0xa8a096}),0,.27,-3.38);
    await step("house");
    {const s=new THREE.Shape();s.moveTo(-4,0);s.lineTo(4,0);s.lineTo(0,2.5);s.closePath();add(H,new THREE.ExtrudeGeometry(s,{depth:7,bevelEnabled:false}),brick,0,6.4,-7)}
    await step("house");
    {const a=Math.atan2(2.5,4),L=4.4/Math.cos(a),yc=8.9-2.2*Math.tan(a);for(const s of[-1,1]){add(H,BW(L,.14,7.7),roofM,s*2.2,yc+.08,-3.35,{rz:-s*a});add(H,BW(L,.24,.06),trimM,s*2.2,yc-.02,.38,{rz:-s*a})}add(H,BW(.3,.16,7.8),roofM,0,8.98,-3.35)}
    await step("house");
    add(H,BW(.8,2.9,.8),brickDark,-2.3,8.6,-5.4);
    await step("house");
    add(H,BW(.95,.12,.95),sillM,-2.3,10.1,-5.4);
    await step("house");
    add(H,BW(8.5,.18,.3),sillM,0,6.46,.08);
    await step("house");
    const gutM=M({color:0xd8d2c4,roughness:.5,metalness:.3,side:THREE.DoubleSide});
    await step("house");
    for(const s of[-1,1]){add(H,new THREE.CylinderGeometry(.075,.075,7.9,12,1,true,Math.PI/2,Math.PI),gutM,s*4.47,6.1,-3.35,{rx:Math.PI/2,cast:false});add(H,new THREE.CylinderGeometry(.042,.042,5.7,8),gutM,s*4.44,3.25,-6.85);add(H,new THREE.CylinderGeometry(.042,.042,.35,8),gutM,s*4.44,.32,-6.7,{rx:.9})}
    await step("house");
    add(H,new THREE.CylinderGeometry(.06,.06,8.95,12,1,true,Math.PI/2,Math.PI),gutM,0,3.36,2.76,{rz:Math.PI/2,cast:false});
    await step("house");
    const revM=M({map:brickT,normalMap:brickN,color:0xd8c6b8});
    await step("house");
    brickWall(H,0,0,0,-4.17,4.17,.55,6.4,[[-3.19, -2.01, 1.345, 2.965], [-3.47, -1.73, 2.965, 3.385, 1], [1.96, 3.24, 1.345, 2.965], [1.68, 3.52, 2.965, 3.385, 1], [-2.59, -1.41, 3.82, 5.59], [-2.87, -1.13, 5.59, 6.01, 1], [1.41, 2.59, 3.82, 5.59], [1.13, 2.87, 5.59, 6.01, 1], [-0.64, 0.64, 0.55, 2.98]],false,revM);
    await step("house");
    brickWall(H,0,0,0,-4.17,4.17,6.4,8.9,[[-0.39, 0.39, 6.745, 7.8]],true,revM);
    await step("house");
    brickWall(H,4,0,Math.PI/2,0,7,.55,6.4,[[2.01, 3.19, 1.345, 2.965], [1.73, 3.47, 2.965, 3.385, 1], [2.01, 3.19, 3.82, 5.59], [1.73, 3.47, 5.59, 6.01, 1]],false,revM);
    await step("house");
    brickWall(H,-4,0,-Math.PI/2,-7,0,.55,6.4,[[-3.19, -2.01, 3.82, 5.59]],false,revM);
    await step("house");
    win(H,-2.6,2.2,0,1.0,1.35,{lit:1,cur:'lace',arch:brickDark,depth:.15});
    await step("house");
    win(H,2.6,2.2,0,1.1,1.35,{lit:1,cur:'gingham',arch:brickDark,depth:.15});
    await step("house");
    win(H,-2,4.75,0,1.0,1.5,{cur:'lace',arch:brickDark,depth:.15});
    await step("house");
    win(H,2,4.75,0,1.0,1.5,{lit:1,cur:'dots',arch:brickDark,depth:.15});
    await step("house");
    win(H,0,7.3,0,.6,.75,{cur:'rose',depth:.15});
    await step("house");
    win(H,4,2.2,-2.6,1,1.35,{ry:Math.PI/2,lit:1,cur:'blue',arch:brickDark,depth:.15});
    await step("house");
    win(H,4,4.75,-2.6,1,1.5,{ry:Math.PI/2,cur:'lace',arch:brickDark,depth:.15});
    await step("house");
    win(H,-4,4.75,-2.6,1,1.5,{ry:-Math.PI/2,cur:'green',depth:.15});
    await step("front door standing open behind a screen door, hall light on");
    {const d=group(H,0,1.8,0);add(d,new THREE.PlaneGeometry(1.0,2.1),doorM,0,0,.006,{cast:false});
 add(d,BW(1.3,.14,.24),trimM,0,1.12,.11);add(d,BW(.12,2.22,.24),trimM,-.58,0,.11);add(d,BW(.12,2.22,.24),trimM,.58,0,.11);
 const sdM=M({color:0x3f6e5a,roughness:.7});add(d,BW(.06,2.05,.05),sdM,-.47,0,.13);add(d,BW(.06,2.05,.05),sdM,.47,0,.13);for(const y of[1,0,-1])add(d,BW(.92,.07,.05),sdM,0,y*.99,.13);
 add(d,new THREE.PlaneGeometry(.9,1.98),new THREE.MeshStandardMaterial({color:0x202422,transparent:true,opacity:.32,depthWrite:false}),0,0,.135,{cast:false,recv:false});add(d,new THREE.SphereGeometry(.03,8,6),brassM,.4,0,.17)}
    await step("porch light");
    bulbM=new THREE.MeshBasicMaterial({color:0xffe2b0});
    await step("porch light");
    add(H,BW(.14,.22,.04),brassM,.92,2.68,.2);
    await step("porch light");
    add(H,new THREE.SphereGeometry(.085,14,10),bulbM,.92,2.55,.3,{cast:false});
    await step("porch light");
    pghHalos.push([halo(H,.92,2.55,.38,1.7,0xffc070,.55),.55]);
    await step("porch light");
    porchL=new THREE.PointLight(0xffc27a,0,8,2);
    await step("porch light");
    porchL.position.set(.88,2.4,.8);
    await step("porch light");
    PGH.add(porchL);
    await step("porch");
    const por=group(H);
    await step("porch");
    add(por,BW(8.6,.17,2.5),M({color:0x3a3632}),0,.635,1.25);
    await step("porch");
    {const fT=boardTex('#9aa4a8','#4a5052'),fM=M({map:fT,normalMap:nmap(fT,2)}),L=[];for(let x=-4.26;x<=4.27;x+=.1)L.push([x,.735,1.25+rr(-.01,.01),.09,.03,2.5+rr(-.02,.02)]);planks(por,L,fM,['#c8d2d4','#b8c4c8','#d4dad8','#aab4b8'])}
    await step("porch");
    add(por,BW(8.5,.55,2.4),M({color:0x1e1b18}),0,.27,1.2,{cast:false});
    await step("porch");
    for(let x=-4.2;x<=4.21;x+=.18)add(por,BW(.05,.5,.02),porchM,x,.28,2.47,{cast:false});
    await step("porch");
    {const pr=[[0,0],[.095,0],[.095,.22],[.07,.3],[.06,.55],[.078,.66],[.058,.78],[.05,1.85],[.068,1.95],[.055,2.06],[.06,2.42],[.09,2.48],[.09,2.62],[0,2.62]].map(p=>new THREE.Vector2(p[0],p[1]));const pg=new THREE.LatheGeometry(pr,16);for(const x of[-4.15,-1.4,1.4,4.15])add(por,pg,porchM,x,.75,2.38)}
    await step("porch");
    add(por,BW(8.95,.16,2.8),porchM,0,3.43,1.3);
    await step("porch");
    add(por,BW(8.95,.3,.06),porchM,0,3.36,2.7);
    await step("porch");
    add(por,BW(1.5,.5,.32),floorM,0,.25,2.66);
    await step("porch");
    add(por,BW(1.5,.25,.32),floorM,0,.125,2.98);
    await step("porch");
    {const bal=[];const railRun=(ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,Ln=Math.hypot(dx,dz),ry=Math.atan2(-dz,dx);add(por,BW(Ln,.07,.1),porchM,(ax+bx)/2,1.64,(az+bz)/2,{ry});add(por,BW(Ln,.05,.07),porchM,(ax+bx)/2,.86,(az+bz)/2,{ry});const n=Math.floor(Ln/.13);for(let i=1;i<n;i++)bal.push([ax+dx*i/n,az+dz*i/n])};
 railRun(-4.15,2.38,-1.4,2.38);railRun(1.4,2.38,4.15,2.38);railRun(-4.15,.12,-4.15,2.38);railRun(4.15,.12,4.15,2.38);
 const bpr=[[0,0],[.024,0],[.024,.05],[.016,.1],[.02,.3],[.014,.5],[.022,.62],[.022,.72],[0,.72]].map(p=>new THREE.Vector2(p[0],p[1]));const bm=new THREE.InstancedMesh(new THREE.LatheGeometry(bpr,8),porchM,bal.length);bm.castShadow=true;bal.forEach(([x,z],i)=>{mtx.compose(pos.set(x,.88,z),q.identity(),sc.set(1,1,1));bm.setMatrixAt(i,mtx)});por.add(bm)}
    await step("porch");
    add(por,BW(.9,.015,.5),M({map:matT}),0,.758,.45,{cast:false});
    await step("porch");
    chair(por,3.05,1.05,-.3,M({map:fenceT,color:0xa8d0b0}),M({map:fabric('gingham','#f6f1e7','#c8322a'),roughness:1}));
    await step("porch");
    chair(por,3.8,.8,.45,M({map:fenceT,color:0xe8c8a0}),M({map:fabric('stripe','#f2d06a','#c0702a'),roughness:1}),.75,.02);
    await step("porch");
    {const ice=group(por,-3.72,.75,.55);add(ice,BW(.8,1.4,.6),oakM,0,.75,0);add(ice,BW(.86,.06,.66),oakDk,0,1.48,0);add(ice,BW(.34,.5,.03),oakDk,-.19,1.08,.31);add(ice,BW(.34,.5,.03),oakDk,.19,1.08,.31);add(ice,BW(.72,.55,.03),oakDk,0,.42,.31);for(const[x,y]of[[-.05,1.08],[.33,1.08],[.3,.42]])add(ice,BW(.05,.12,.05),brassM,x,y,.34);for(const[x,z]of[[-.36,-.26],[.36,-.26],[-.36,.26],[.36,.26]])add(ice,BW(.06,.06,.06),oakDk,x,.03,z)}
    await step("porch");
    ao(por,-3.72,.55,1.2,1,.5,.77);
    await step("porch");
    ao(por,3.4,.9,1.6,1.1,.45,.77);
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    function pot(p,x,y,z,fc){add(p,new THREE.CylinderGeometry(.15,.11,.24,16),M({color:0xc0603a,roughness:.8}),x,y+.12,z);add(p,new THREE.CylinderGeometry(.165,.165,.045,16),M({color:0xb0552e}),x,y+.255,z);leafBall(p,x,y+.42,z,.2,40,['#3f7a32','#4f8a3a','#5a9440'],.17);const fp=[];for(let i=0;i<9;i++)fp.push([x+rr(-.17,.17),y+rr(.45,.62),z+rr(-.17,.17)]);blooms(p,fp,[fc,fc,'#ffffff'],.045)}
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    pot(por,-1.08,.75,2.25,'#e0302a');
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    pot(por,1.08,.75,2.25,'#e0302a');
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    pot(por,-3.0,.75,2.2,'#f07aa0');
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    pot(por,.62,.5,2.66,'#f29a2e');
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    {const f=group(por,-2.7,2.55,2.05);for(const a of[0,2.1,4.2])limb(f,[Math.cos(a)*.18,.1,Math.sin(a)*.18],[0,.8,0],.006,.006,M({color:0x5a4a3a}),4);add(f,new THREE.SphereGeometry(.2,14,8,0,6.29,1.6,1.54),M({color:0x6a4a2a,side:THREE.DoubleSide}),0,.12,0);leafBall(f,0,.05,0,.42,110,['#3d7a2e','#4a8a34','#5a9a3c'],.3,.6)}
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    for(const s of[-1,1]){const bx=s*2.6;add(PGH,BW(3.0,.07,.42),M({color:0x3a2a1e}),bx,.035,2.72,{cast:false});const tp=[],fp=[];for(let i=0;i<40;i++){const x=bx+rr(-1.45,1.45),z=2.72+rr(-.16,.16);tp.push([x,z,rr(.8,1.15)]);if(rnd()<.85)fp.push([x+rr(-.05,.05),rr(.3,.46),z+rr(-.05,.05)])}tufts(PGH,tp,GREENS,.25);blooms(PGH,fp,['#e8452e','#f29a2e','#f6d13a','#e65a8a','#ffffff','#c93a6a'],.055)}
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    kitchen=new THREE.PointLight(0xffb066,0,9,2);
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    kitchen.position.set(2.6,2.1,1.2);
    await step("pots of geraniums, a hanging fern, flower beds along the porch");
    PGH.add(kitchen);
    await step("ground, yard, alley");
    const hill=(x,z)=>{const t=-z-12;if(t<=0)return 0;const y=t<110?t*.17:18.7-(t-110)*.22;return Math.max(-8,y)+Math.sin(x*.045)*Math.min(1,t/25)*1.2};
    await step("ground, yard, alley");
    {const g=PW(520,520,104,104);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,hill(p.getX(i),p.getZ(i))-.06);g.computeVertexNormals();add(PGH,g,earthM,0,0,0,{cast:false})}
    await step("ground, yard, alley");
    groundPatch(PGH,-22,-12,44,34,1024,(g,hg)=>{
 g.fillStyle='#4d5133';g.fillRect(-22,-12,44,34);blotches(g,900,()=>[rr(-22,22),rr(-12,22)],['#5f6a36','#6a5a3e','#3f4a2a','#74704a','#584634'],.3,1.6,.55);
 for(let k=6;k>=0;k--){g.globalAlpha=k?.13:1;g.fillStyle=k?'#7a6448':'#8c7454';const e=k*.12;g.fillRect(-6.6-e,-e,13.2+2*e,7.6+2*e)}g.globalAlpha=1;
 blotches(g,520,()=>[rr(-6.5,6.5),rr(0,7.5)],['#9a8460','#74604a','#a48e6a','#6a5640','#8e7a5c'],.15,.7,.5);
 {const gr=g.createLinearGradient(0,0,0,3.2);gr.addColorStop(0,'rgba(40,30,22,.75)');gr.addColorStop(1,'rgba(40,30,22,0)');g.fillStyle=gr;g.fillRect(-5,0,10,3.2)}
 softPath(g,[[0,3.1],[.1,5],[-.1,7.8]],1.0,'#a08866',.9);softPath(g,[[1.2,3.2],[3.6,2.4],[5.2,1.4]],.6,'#957d5c',.6);softPath(g,[[-1,3.2],[-3.5,4],[-5.4,4.2]],.6,'#957d5c',.55);softPath(g,[[.6,4.2],[2.2,4.6],[3.8,5.6]],.7,'#998262',.6);
 for(let z=3.4;z<7.4;z+=.34){const sx=(Math.round(z/.34)%2)?.12:-.12;g.fillStyle='rgba(70,55,40,.35)';g.beginPath();g.ellipse(sx+rr(-.03,.03),z,.05,.12,rr(-.1,.1),0,7);g.fill()}
 for(let i=0;i<1100;i++){const a=rr(0,6.28),r=Math.pow(rnd(),1.6)*1.3;g.fillStyle=pick(['#e2c890','#d4b47a','#c8a468']);g.globalAlpha=rr(.4,.9);g.fillRect(2.3+Math.cos(a)*r,4.6+Math.sin(a)*r*.8,rr(.01,.035),rr(.01,.03))}g.globalAlpha=1;
 for(let i=0;i<420;i++){const a=rr(0,6.28),r=Math.pow(rnd(),.7)*3.4;g.fillStyle=pick(['#5a3a1e','#6e4a22','#3e2c1a','#7a5a2a']);g.globalAlpha=rr(.25,.6);g.beginPath();g.ellipse(-4.4+Math.cos(a)*r,5.6+Math.sin(a)*r,rr(.03,.08),rr(.02,.05),rr(0,3),0,7);g.fill()}g.globalAlpha=1;
 for(const[x,z,w,d]of[[-6.9,0,.7,7.9],[6.2,0,.7,7.9],[-6.9,7.3,13.8,.7]])blotches(g,140,()=>[x+rnd()*w,z+rnd()*d],['#5f6e34','#4a5a2a','#6e7a3a'],.1,.3,.5);
 for(let i=0;i<2200;i++){g.fillStyle=pick(['#a49a8a','#8a8070','#6a6258','#b8ae9c']);g.globalAlpha=rr(.4,.9);g.beginPath();g.ellipse(rr(-22,22),rr(-12,22),rr(.012,.035),rr(.01,.028),rr(0,3),0,7);g.fill()}g.globalAlpha=1;
 hg.lineCap='round';hg.strokeStyle='rgb(118,40,0)';hg.lineWidth=1.1;hg.beginPath();hg.moveTo(0,3.1);hg.lineTo(.1,5);hg.lineTo(-.1,7.8);hg.stroke();
 hg.fillStyle='rgb(150,255,0)';for(const[x,z,w,d]of[[-6.9,0,.6,7.9],[6.3,0,.6,7.9],[-6.9,7.35,13.8,.5]])hg.fillRect(x,z,w,d);
 hg.fillStyle='rgb(96,0,0)';hg.fillRect(-30,8.15,60,3.7);hg.fillStyle='rgb(128,80,0)';hg.fillRect(-4.4,-.2,8.8,3.2);
 {const gr=hg.createRadialGradient(-4.4,5.6,0,-4.4,5.6,1.6);gr.addColorStop(0,'rgb(178,255,0)');gr.addColorStop(1,'rgba(128,255,0,0)');hg.fillStyle=gr;hg.fillRect(-6,4,3.2,3.2)}
},.04,3);
    await step("ground, yard, alley");
    pebbles(PGH,420,()=>rnd()<.7?[rr(-6.4,6.4),rr(.2,7.4)]:[rr(-12,12),rr(7.7,8.3)],['#9a9282','#7a7266','#b4aa98','#6a625a']);
    await step("ground, yard, alley");
    fallenLeaves(PGH,750,()=>{if(rnd()<.75){const a=rr(0,6.28),r=Math.pow(rnd(),.6)*3.6;return[-4.4+Math.cos(a)*r,5.6+Math.sin(a)*r]}return rnd()<.5?[rr(-6.4,6.4),rr(.2,7.4)]:[rr(-6.5,6.5),7.45+rr(-.1,.3)]},['#b8862e','#9a5a24','#c8a040','#7a4a20','#a86a2a','#6a6a2e','#c07a30']);
    await step("ground, yard, alley");
    add(PGH,PW(200,3.2).rotateX(-Math.PI/2),alleyM,0,.016,10,{cast:false});
    await step("ground, yard, alley");
    add(PGH,PW(200,.25).rotateX(-Math.PI/2),M({color:0x6a665e}),0,.02,8.3,{cast:false});
    await step("fence: posts and rails all round; boards only partly up in 1957");
    boards=[];
    await step("fence: posts and rails all round; boards only partly up in 1957");
    function run(ax,az,bx,bz,ox,oz,gap){const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,ry=Math.atan2(-dz,dx),np=Math.max(1,Math.round(len/1.8));
 for(let i=0;i<=np;i++){const x=ax+dx*i/np,z=az+dz*i/np;if(gap!==undefined&&Math.abs(x-gap)<.72&&i>0&&i<np)continue;add(PGH,BW(.12,1.78,.12),postM,x,.89,z,{ry})}
 for(const y of[.38,1.3])add(PGH,BW(len,.08,.05),postM,(ax+bx)/2-ox*.08,y,(az+bz)/2-oz*.08,{ry});
 const nb=Math.floor(len/.156);for(let i=0;i<nb;i++){const d=(i+.5)*.156,x=ax+ux*d,z=az+uz*d;if(gap!==undefined&&Math.abs(x-gap)<.74)continue;boards.push({x:x+ox*.05,z:z+oz*.05,ry,j:rr(-.02,.02),h:rr(.97,1.03),s:0,t:0,d:0})}}
    await step("fence: posts and rails all round; boards only partly up in 1957");
    run(-6.6,.25,-6.6,7.6,-1,0);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    run(-6.6,7.6,6.6,7.6,0,1,0);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    run(6.6,7.6,6.6,.25,1,0);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    const pk=new THREE.Shape();
    await step("fence: posts and rails all round; boards only partly up in 1957");
    pk.moveTo(-.07,0);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    pk.lineTo(.07,0);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    pk.lineTo(.07,1.52);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    pk.lineTo(.035,1.6);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    pk.lineTo(-.035,1.6);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    pk.lineTo(-.07,1.52);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    pk.closePath();
    await step("fence: posts and rails all round; boards only partly up in 1957");
    const bGeo=new THREE.ExtrudeGeometry(pk,{depth:.022,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:1});
    await step("fence: posts and rails all round; boards only partly up in 1957");
    bGeo.translate(0,0,-.011);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    fence=new THREE.InstancedMesh(bGeo,fenceM,boards.length);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    fence.castShadow=fence.receiveShadow=true;
    await step("fence: posts and rails all round; boards only partly up in 1957");
    fence.frustumCulled=false;
    await step("fence: posts and rails all round; boards only partly up in 1957");
    PGH.add(fence);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    boards.forEach((b,i)=>fence.setColorAt(i,C('#ffffff').multiplyScalar(rr(.85,1.08))));
    await step("fence: posts and rails all round; boards only partly up in 1957");
    gate=group(PGH,-.72,0,7.65,.55);
    await step("fence: posts and rails all round; boards only partly up in 1957");
    {const gm=M({map:fenceT,normalMap:fenceN,color:0xfff0dc});for(let i=0;i<9;i++){const m=add(gate,bGeo,gm,.08+i*.156,.06,0);m.scale.y=.93}add(gate,BW(1.4,.1,.04),gm,.7,.4,-.03);add(gate,BW(1.4,.1,.04),gm,.7,1.3,-.03);add(gate,BW(1.55,.08,.04),gm,.7,.85,-.03,{rz:.62})}
    await step("fence-building gear (1957)");
    work=group(PGH);
    await step("fence-building gear (1957)");
    {const l=group(work,4.0,0,5.7,-.2);add(l,BW(.1,.1,.9),fenceM,-1,.05,0);add(l,BW(.1,.1,.9),fenceM,1,.05,0);for(let y=0;y<4;y++)for(let k=0;k<5-y%2;k++)add(l,BW(2.4,.03,.14),rawM,rr(-.06,.06),.12+y*.032,(k-2)*.16+(y%2)*.08,{ry:rr(-.03,.03)});ao(l,0,0,3,1.4,.5);
 const s=group(work,2.2,0,4.5,.45);add(s,BW(1.1,.09,.1),fenceM,0,.74,0);for(const[x,z]of[[-.45,-.15],[-.45,.15],[.45,-.15],[.45,.15]])add(s,BW(.06,.8,.07),fenceM,x,.37,z,{rx:z>0?-.22:.22});add(s,BW(1.9,.03,.14),rawM,.25,.8,0,{ry:.12});ao(s,0,0,1.6,.8,.45);
 add(s,BW(.55,.11,.004),M({color:0x9a9fa3,roughness:.35,metalness:.8}),.35,.86,.05,{ry:.12,rx:Math.PI/2});add(s,BW(.12,.1,.03),oakM,.68,.86,.08,{ry:.12,rx:Math.PI/2});
 add(work,new THREE.CylinderGeometry(.14,.12,.3,16),ironM,3.0,.15,6.3)}
    await step("fence-building gear (1957)");
    garden=group(PGH,2.9,0,3.8,-.1);
    await step("fence-building gear (1957)");
    {add(garden,BW(1.7,.08,1.0),M({color:0x3a2a1e}),0,.04,0,{cast:false});const sprM=M({color:0x7fa040});for(let i=0;i<16;i++)add(garden,new THREE.ConeGeometry(.04,rr(.12,.22),5),sprM,rr(-.7,.7),.15,rr(-.38,.38));for(let i=0;i<12;i++)add(garden,new THREE.DodecahedronGeometry(rr(.06,.1)),M({color:0x9a9488}),-.85+i*.155,.05,.52)}
    await step("the tree, its low limb with the rag ball, the bat");
    const yardTree=makeTree(PGH,-4.4,5.6,{trunk:3.1,r:.27,depth:3,k0:4,k:3,leaves:3200,cl:1.15,card:.82,th0:.55,cols:['#5f7a2e','#6e8a34','#7c8f3a','#55702a','#8a9a3e','#b0902e','#4d6a28','#c08a30']});
    await step("the tree, its low limb with the rag ball, the bat");
    let tb=0;
    await step("the tree, its low limb with the rag ball, the bat");
    for(let k=0;k<=80;k++){if(yardTree.trunk.getPointAt(k/80).y>2.75){tb=k/80;break}}
    await step("the tree, its low limb with the rag ball, the bat");
    const ls=yardTree.trunk.getPointAt(tb);
    await step("the tree, its low limb with the rag ball, the bat");
    add(yardTree.g,new THREE.SphereGeometry(.2,12,10),barkM,ls.x,ls.y,ls.z);
    await step("the tree, its low limb with the rag ball, the bat");
    const limbCv=new THREE.CatmullRomCurve3([ls.clone().add(V3(-.08,-.02,0)),ls.clone().add(V3(.8,.4,.05)),ls.clone().add(V3(1.6,.7,0)),ls.clone().add(V3(2.35,.8,-.05))]);
    await step("the tree, its low limb with the rag ball, the bat");
    add(yardTree.g,tubeTaper(limbCv,8,.13,.05,7),barkM);
    await step("the tree, its low limb with the rag ball, the bat");
    const pp=limbCv.getPointAt(.84);
    await step("the tree, its low limb with the rag ball, the bat");
    pivot=group(yardTree.g,pp.x,pp.y-.04,pp.z);
    await step("the tree, its low limb with the rag ball, the bat");
    ragW=V3(pp.x-4.4,pp.y-1.7,pp.z+5.6);
    await step("the tree, its low limb with the rag ball, the bat");
    add(pivot,new THREE.CylinderGeometry(.008,.008,1.58,5),M({color:0xc8b898}),0,-.79,0,{cast:false});
    await step("the tree, its low limb with the rag ball, the bat");
    add(pivot,rough(new THREE.SphereGeometry(.12,22,16),.016,24),M({map:ragT,roughness:1}),0,-1.66,0);
    await step("the tree, its low limb with the rag ball, the bat");
    const batG=new THREE.LatheGeometry([[0,0],[.025,.002],[.033,.03],[.034,.1],[.031,.24],[.022,.38],[.016,.52],[.015,.66],[.017,.83],[.026,.845],[.022,.86],[0,.862]].map(p=>new THREE.Vector2(p[0],p[1])),16),batM=M({color:0xc49a62,roughness:.55});
    await step("the tree, its low limb with the rag ball, the bat");
    batLean=add(yardTree.g,batG,batM,.66,.01,.22,{rz:.42});
    await step("the tree, its low limb with the rag ball, the bat");
    batDown=add(PGH,batG,batM,1.3,.034,3.32,{rz:-Math.PI/2+.02,ry:.22});
    await step("the tree, its low limb with the rag ball, the bat");
    batDown.visible=false;
    await step("Cory's things, set outside the shut gate (1958)");
    coryStuff=group(PGH,-1.8,0,8.5,.04);
    await step("Cory's things, set outside the shut gate (1958)");
    {
 const rs=new THREE.Shape(),w=.62,h=.42,r=.05;rs.moveTo(-w/2+r,0);rs.lineTo(w/2-r,0);rs.quadraticCurveTo(w/2,0,w/2,r);rs.lineTo(w/2,h-r);rs.quadraticCurveTo(w/2,h,w/2-r,h);rs.lineTo(-w/2+r,h);rs.quadraticCurveTo(-w/2,h,-w/2,h-r);rs.lineTo(-w/2,r);rs.quadraticCurveTo(-w/2,0,-w/2+r,0);
 const cg=new THREE.ExtrudeGeometry(rs,{depth:.15,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:6});cg.translate(0,.012,-.075);
    // Cory's duffel bag (replaces the original's suitcase): a canvas tube lying on its side,
    // two carry handles on top, a zip, two straps round it
    const strapM=M({color:0x4a3020,roughness:.6});
    const duffel=group(coryStuff,0,0,0,.08);
    const bag=add(duffel,new THREE.CapsuleGeometry(.2,.5,6,16),M({color:0x5a6240,roughness:.95,map:gritT}),0,.18,0,{rz:Math.PI/2});bag.scale.set(.88,1,.95);
    for(const x2 of[-.2,.2]){const strap=add(duffel,new THREE.TorusGeometry(.2,.012,6,24),strapM,x2,.18,0,{ry:Math.PI/2});strap.scale.set(.96,.9,1)}
    for(const x2 of[-.12,.12])add(duffel,new THREE.TorusGeometry(.08,.014,6,14,Math.PI),strapM,x2,.355,0);
    add(duffel,BW(.6,.012,.025),M({color:0x2a2724,roughness:.5,metalness:.4}),0,.355,0,{cast:false});
 const bd=add(coryStuff,rough(new THREE.SphereGeometry(.2,18,14),.03,6),M({map:fabric('gingham','#3f6aa0','#f0e8d8'),roughness:.95}),.76,.13,.02);bd.scale.set(1.25,.68,.95);
 add(coryStuff,new THREE.TorusGeometry(.17,.008,5,20),M({color:0xd8c8a0}),.76,.14,.02,{ry:Math.PI/2}).scale.set(1,.75,1);
 const fp=[];for(let i=0;i<=14;i++){const t=i/14;fp.push(new THREE.Vector2(Math.sin(Math.PI*t)*.088+.001,t*.29))}
 const fb=group(coryStuff,-.05,.45,.02,.25);add(fb,new THREE.LatheGeometry(fp,18),M({color:0x7a3a1c,roughness:.55}),0,0,0,{rz:Math.PI/2,ry:0}).position.set(.145,0,0);
 const lace=M({color:0xf2ece0});add(fb,BW(.09,.012,.012),lace,0,.088,0);for(let i=-3;i<=3;i++)add(fb,BW(.008,.01,.035),lace,i*.013,.089,0);
 ao(coryStuff,.2,0,1.8,.8,.45)}
    await step("Cory's things, set outside the shut gate (1958)");
    coryStuff.visible=false;
    await step("Cory's things, set outside the shut gate (1958)");
    ao(PGH,-4.4,5.6,2.6,2.6,.5);
    await step("clothesline along the left side");
    {const lx=-5.75,a=V3(lx,2.05,.9),b=V3(lx,2.05,6.7);for(const z of[.9,6.7]){add(PGH,new THREE.CylinderGeometry(.045,.05,2.2,8),M({color:0x7a6a5a}),lx,1.1,z);add(PGH,BW(.6,.05,.05),M({color:0x7a6a5a}),lx,2.1,z)}lineBetween(PGH,a,b,.08);
 const R=Math.PI/2;cloth(PGH,fabric('stripe','#f8f6f0','#c0d4ea'),1.35,1.1,lx,2.02,2.25,R,false);cloth(PGH,garment('shirt','#5a80b2','#f0f0f0'),.74,.8,lx,2.02,3.35,R,true);cloth(PGH,garment('dress','#cf3a30','#f8f0e6'),.72,1.0,lx,2.01,4.2,R,true);cloth(PGH,garment('overalls','#3d5a8a','#d0aa4a'),.66,.95,lx,2.0,5.05,R,true);cloth(PGH,garment('towel','#f2c94c','#e07a3a'),.5,.56,lx,1.99,5.8,R,true)}
    await step("oil drums");
    for(const[x,z,lid]of[[5.3,.85,1],[5.95,1.6,0]]){const g=group(PGH,x,0,z,rr(0,6));add(g,new THREE.CylinderGeometry(.29,.29,.88,24),drumM,0,.44,0);for(const y of[.29,.59])add(g,new THREE.TorusGeometry(.293,.014,6,32),drumM,0,y,0,{rx:Math.PI/2});if(lid)add(g,new THREE.CylinderGeometry(.3,.3,.03,24),drumM,.02,.9,0,{rz:.08});else add(g,new THREE.CircleGeometry(.27,20),M({color:0x14110e}),0,.85,0,{rx:-Math.PI/2});ao(PGH,x,z,1.1,1.1,.55)}
    await step("grass along fences, walls and the alley");
    {const tp=[],T=(x,z,s=rr(.7,1.2))=>tp.push([x,z,s]);
 for(let z=.4;z<7.5;z+=.2){T(-6.45+rr(-.08,.08),z);T(-6.8+rr(-.1,.1),z);T(6.45+rr(-.08,.08),z);T(6.8+rr(-.1,.1),z)}
 for(let x=-6.5;x<6.5;x+=.2){if(Math.abs(x)>.85)T(x,7.45+rr(-.06,.06));T(x+rr(-.1,.1),7.85+rr(-.1,.25))}
 for(let x=-30;x<30;x+=.28){if(rnd()<.7)T(x,8.4+rr(-.1,.15),rr(.6,1));if(rnd()<.75)T(x,11.65+rr(-.1,.35),rr(.6,1.1))}
 for(let i=0;i<50;i++){const a=rr(0,6.28),r=rr(.4,1.1);T(-4.4+Math.cos(a)*r,5.6+Math.sin(a)*r)}
 for(let i=0;i<60;i++)T(rr(-6.2,6.2),rr(3.3,7.3),rr(.5,.9));
 for(let z=-7;z<0;z+=.22){T(4.15+rr(0,.25),z);T(-4.15-rr(0,.25),z)}
 for(let i=0;i<900;i++)T(rr(-40,40),rr(12,32),rr(.7,1.4));
 for(let i=0;i<260;i++)T(rr(7,16)*(rnd()<.5?-1:1),rr(-1,8));
 tufts(PGH,tp,GREENS,.3);
 {const gp=[],G=(x,z,w=rr(.35,.6),h=rr(.18,.38))=>gp.push([x,z,w,h]);for(let z=.4;z<7.5;z+=.16){G(-6.5+rr(-.1,.1),z);G(-6.75+rr(-.1,.1),z);G(6.5+rr(-.1,.1),z);G(6.75+rr(-.1,.1),z)}for(let x=-6.5;x<6.5;x+=.16){if(Math.abs(x)>.9)G(x,7.48+rr(-.06,.06));G(x+rr(-.1,.1),7.9+rr(-.1,.25))}
  for(let x=-34;x<34;x+=.2){if(rnd()<.75)G(x,8.4+rr(-.12,.12),rr(.3,.5),rr(.14,.28));if(rnd()<.8)G(x,11.7+rr(-.1,.4))}for(let i=0;i<2600;i++)G(rr(-36,36),rr(12.2,32),rr(.4,.7),rr(.2,.42));for(let i=0;i<700;i++)G(rr(7,17)*(rnd()<.5?-1:1),rr(-1,8));
  for(let i=0;i<40;i++){const a=rr(0,6.28),r=rr(.45,1.1);G(-4.4+Math.cos(a)*r,5.6+Math.sin(a)*r)}for(let z=-7;z<0;z+=.18){G(4.25+rr(0,.25),z);G(-4.25-rr(0,.25),z)}
  grassCards(PGH,gp,['#6a8a34','#7a9a3e','#5a7a2e','#8aa048','#6e8e38','#9a9a48'],.22)}const dp=[];for(let i=0;i<80;i++){const t=tp[(rnd()*tp.length)|0];dp.push([t[0],.3*t[2],t[1]])}blooms(PGH,dp,['#f6d13a','#ffffff','#f6d13a'],.03)}
    await step("neighbors: brick with awnings on the left, yellow clapboard with window boxes on the right");
    function awning(p,x,y,z,w,fab){const m=M({map:fabric(...fab),side:THREE.DoubleSide,roughness:.9});add(p,new THREE.PlaneGeometry(w+.25,.75),m,x,y-.22,z+.3,{rx:-.927});add(p,BW(w+.25,.15,.01),m,x,y-.52,z+.6)}
    await step("neighbors: brick with awnings on the left, yellow clapboard with window boxes on the right");
    {const n=group(PGH,-11.6,0,-.7);add(n,BW(9,7.6,9),brickDark,0,3.8,-4.5);add(n,BW(9.3,.4,.3),sillM,0,7.7,.1);add(n,BW(9.1,.6,9.1),M({map:stoneT,color:0x9a9288}),0,.3,-4.5);
 win(n,-2.2,2.3,0,1,1.4,{cur:'lace'});win(n,2.2,2.3,0,1,1.4,{lit:1,cur:'green'});win(n,-2.2,5.2,0,1,1.4,{lit:1,cur:'rose',arch:brickDark});win(n,2.2,5.2,0,1,1.4,{cur:'blue',arch:brickDark});win(n,4.5,2.3,-3,1,1.4,{ry:Math.PI/2,lit:1,cur:'gingham'});win(n,4.5,5.2,-3,1,1.4,{ry:Math.PI/2,cur:'lace'});
 for(const x of[-2.2,2.2])awning(n,x,3.15,0,1.1,['stripe','#f4f0e6','#2f7a4a']);awning(group(n,4.5,0,-3,Math.PI/2),0,3.15,0,1.1,['stripe','#f4f0e6','#2f7a4a']);add(n,BW(.75,1.8,.75),brickDark,-2.2,8.5,-6.2);pghSmoke.push([-13.8,9.45,-6.9,32,1.4,2.4,.04,.46,0,8])}
    await step("neighbors: brick with awnings on the left, yellow clapboard with window boxes on the right");
    {const n=group(PGH,11.8,0,-1.4);const cm=M({map:clapT,normalMap:clapN});add(n,BW(7.6,5.8,8),cm,0,2.9,-4);const s=new THREE.Shape();s.moveTo(-3.8,0);s.lineTo(3.8,0);s.lineTo(0,2.3);s.closePath();add(n,new THREE.ExtrudeGeometry(s,{depth:8,bevelEnabled:false}),cm,0,5.8,-8);
 const a=Math.atan2(2.3,3.8),L=4.2/Math.cos(a);for(const k of[-1,1])add(n,BW(L,.12,8.6),roofM,k*2.1,8.1-2.1*Math.tan(a)+.07,-4,{rz:-k*a});
 win(n,-1.9,2.1,0,.9,1.3,{lit:1,cur:'dots'});win(n,1.9,2.1,0,.9,1.3,{cur:'gingham'});win(n,-1.9,4.4,0,.9,1.3,{lit:1,cur:'lace'});win(n,1.9,4.4,0,.9,1.3,{cur:'lace'});win(n,0,6.7,0,.5,.6,{});win(n,-3.8,2.1,-3,.9,1.3,{ry:-Math.PI/2,lit:1,cur:'blue'});
 for(const x of[-1.9,1.9]){add(n,BW(1.05,.2,.24),M({color:0xf0ebe0}),x,1.24,.16);const fp=[];for(let i=0;i<14;i++)fp.push([x+rr(-.45,.45),rr(1.38,1.5),.16+rr(-.08,.08)]);leafBall(n,x,1.38,.16,.3,30,['#3f7a32','#4f8a3a'],.16);blooms(n,fp,['#e0302a','#f07aa0','#ffffff'],.05)}add(n,BW(.6,2.4,.6),brickDark,1.7,8.6,-5.6);pghSmoke.push([13.5,9.85,-7.0,32,1.4,2.4,.04,.46,0,8])}
    await step("two more full houses along the alley, beyond the neighbors");
    const clapW=tex(256,256,(g,W,H)=>{g.fillStyle='#ebe6da';g.fillRect(0,0,W,H);const n=8,bh=H/n;for(let i=0;i<n;i++){g.fillStyle='rgba(255,255,255,.2)';g.fillRect(0,i*bh,W,3);g.fillStyle='rgba(60,50,40,.32)';g.fillRect(0,i*bh+bh-5,W,5)}blot(g,W,H,['#b8b0a0','#a8a090'],14,10,40,.3);speck(g,W,H,['#8a8478','#ffffff'],2500,1,2,.3)},[1.6,1.6]);
    await step("two more full houses along the alley, beyond the neighbors");
    const clapWN=nmap(clapW,2.5);
    await step("two more full houses along the alley, beyond the neighbors");
    function detailHouse(x,z,w,h,d,wallM,lit,arch,y0=0){const n=group(PGH,x,y0,z);add(n,BW(w,h,d),wallM,0,h/2,-d/2);add(n,rough(BW(w+.1,.5,d+.1,30,3,30),.02,4),M({map:stoneT,normalMap:stoneN,color:0x9a9288}),0,.25,-d/2);
 const rh=w*.32,sh=new THREE.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(0,rh);sh.closePath();add(n,new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false}),wallM,0,h,-d);
 const a=Math.atan2(rh,w/2),Lr=(w/2+.45)/Math.cos(a);for(const k of[-1,1]){add(n,BW(Lr,.13,d+.7),roofM,k*(w/4+.22),h+rh-(w/4+.22)*Math.tan(a)+.08,-d/2,{rz:-k*a});add(n,BW(Lr,.22,.06),trimM,k*(w/4+.22),h+rh-(w/4+.22)*Math.tan(a)-.02,.36,{rz:-k*a})}
 const cur=['lace','dots','gingham','blue','green','rose'];[-w/4,w/4].forEach((wx,i)=>{win(n,wx,h*.34,0,.9,1.3,{lit:lit[i],cur:pick(cur),arch});win(n,wx,h*.76,0,.9,1.3,{lit:lit[i+2],cur:pick(cur),arch})});win(n,0,h+rh*.38,0,.5,.6,{cur:'lace'});
 add(n,new THREE.PlaneGeometry(.92,2),lit[0]?doorM:M({color:0x3a2a22}),0,1.25,.01,{cast:false});add(n,BW(1.14,.12,.12),trimM,0,2.31,.05);for(const sx of[-1,1])add(n,BW(.1,2.1,.1),trimM,sx*.52,1.25,.05);add(n,rough(BW(1.3,.25,.6,6,2,3),.01,8),M({map:stoneT,normalMap:stoneN}),0,.125,.3);
 add(n,BW(.55,2.4,.55),brickDark,w*.28,h+rh*.5+.6,-d*.6);pghSmoke.push([x+w*.28,y0+h+rh*.5+1.85,z-d*.6,28,1.3,2.4,.04,.45,0,7]);return n}
    await step("two more full houses along the alley, beyond the neighbors");
    detailHouse(-21.5,0,7.2,5.8,8,M({map:clapW,normalMap:clapWN,color:0xf4ead8}),[1,0,1,0],null);
    await step("two more full houses along the alley, beyond the neighbors");
    detailHouse(20.6,0,7.2,6.2,8.5,brick,[0,1,1,1],brickDark);
    await step("pole, wires, streetlamp");
    const woodDk=M({color:0x4a382a});
    await step("pole, wires, streetlamp");
    const pole=group(PGH,-7.7,0,8.25);
    await step("pole, wires, streetlamp");
    add(pole,new THREE.CylinderGeometry(.11,.15,9.6,10),woodDk,0,4.8,0);
    await step("pole, wires, streetlamp");
    add(pole,BW(2.2,.12,.12),woodDk,0,8.6,0);
    await step("pole, wires, streetlamp");
    for(const x of[-.9,-.3,.3,.9])add(pole,new THREE.CylinderGeometry(.04,.05,.14,8),M({color:0x6b9a8a,roughness:.3}),x,8.73,0);
    await step("pole, wires, streetlamp");
    add(pole,BW(.06,.06,1.7),ironM,0,6.5,.85);
    await step("pole, wires, streetlamp");
    add(pole,new THREE.ConeGeometry(.3,.2,16,1,true),ironM,0,6.42,1.68,{cast:false});
    await step("pole, wires, streetlamp");
    lampBulbM=new THREE.MeshBasicMaterial({color:0xffe2b0});
    await step("pole, wires, streetlamp");
    add(pole,new THREE.SphereGeometry(.08,10,8),lampBulbM,0,6.32,1.68,{cast:false});
    await step("pole, wires, streetlamp");
    pghHalos.push([halo(pole,0,6.3,1.68,2.4,0xffc070,.5),.5]);
    await step("pole, wires, streetlamp");
    street=new THREE.PointLight(0xffc98a,0,26,2);
    await step("pole, wires, streetlamp");
    street.position.set(-7.7,6.2,9.9);
    await step("pole, wires, streetlamp");
    PGH.add(street);
    await step("pole, wires, streetlamp");
    const wireM=new THREE.MeshBasicMaterial({color:0x1a1716});
    await step("pole, wires, streetlamp");
    function wire(a,b,sag){const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(new THREE.Vector3().lerpVectors(a,b,t).add(V3(0,-sag*4*t*(1-t),0)))}add(PGH,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),32,.018,4),wireM,0,0,0,{cast:false,recv:false})}
    await step("pole, wires, streetlamp");
    for(const x of[-.9,.9]){wire(V3(-7.7+x,8.75,8.25),V3(-70,8.4,8.25),2.2);wire(V3(-7.7+x,8.75,8.25),V3(60,8.4,8.25),2.6)}
    await step("pole, wires, streetlamp");
    wire(V3(-7.4,8.5,8.25),V3(-4.02,6.0,-.3),.6);
    await step("pole, wires, streetlamp");
    pghSmoke.push([-2.3,10.2,-5.4,48,1.5,2.6,.04,.5,0,9]);
    await step("the Hill: streets of row houses climbing the slope, a church, trees and poles");
    let woodDk0;
    await step("the Hill: streets of row houses climbing the slope, a church, trees and poles");
    hillMats=[];
    await step("the Hill: streets of row houses climbing the slope, a church, trees and poles");
    {const V=[['#9a4a34','#e8dcc8',0],['#e6d8b0','#f6f2e8',1],['#7a9a84','#f2ecdc',1],['#6f86a8','#f2ecdc',1],['#b07a62','#f2e6d0',0],['#d8c69a','#5a4030',1],['#8a3e2e','#e6dccb',0],['#c8c2b4','#3e4a5a',1],['#a8b48a','#f4f0e4',1],['#7e5a48','#eadfca',0]];
 const WP=[[22,14],[74,14],[22,58],[74,58]];
 const mats=V.map(([base,trim,clap])=>{const lit=[];const ct=tex(128,128,(g,Wd,Hd)=>{g.fillStyle=base;g.fillRect(0,0,Wd,Hd);if(clap){for(let y=0;y<Hd;y+=7){g.fillStyle='rgba(0,0,0,.13)';g.fillRect(0,y+5,Wd,2)}}else{for(let y=0;y<Hd;y+=4){g.fillStyle='rgba(0,0,0,.12)';g.fillRect(0,y,Wd,1)}speck(g,Wd,Hd,['#000000','#ffffff'],900,1,2,.1)}
   for(const[x,y]of WP){g.fillStyle=trim;g.fillRect(x-3,y-3,34,36);g.fillStyle='#2a2f38';g.fillRect(x,y,28,30);lit.push(rnd()<.5)}g.fillStyle=trim;g.fillRect(50,96,28,32);g.fillStyle='#3a2a22';g.fillRect(54,100,20,28)});
  const et=tex(128,128,(g,Wd,Hd)=>{g.fillStyle='#000';g.fillRect(0,0,Wd,Hd);WP.forEach(([x,y],k)=>{if(lit[k]){g.fillStyle='#ffc47a';g.fillRect(x,y,28,30);g.fillStyle='rgba(255,240,210,.85)';g.fillRect(x+4,y+4,20,10)}})});
  const m=M({map:ct,emissive:0xffffff,emissiveMap:et,emissiveIntensity:1,roughness:1});hillMats.push(m);return m});
 const HS=[],rZ=[],rX=[],chim=[],slab=[],posts=[];
 const house=(cx,zf,w,d,h,vi)=>{const yb=hill(cx,zf)-.7,yt=yb+.7+h,cz=zf-d/2,rh=rr(1.6,2.9);HS.push([vi,cx,yb+(h+.7)/2,cz,w,h+.7,d]);(rnd()<.6?rZ:rX).push([cx,yt,cz,w,rh,d]);if(rnd()<.7)chim.push([cx+rr(-w/3,w/3),yt,cz+rr(-d/4,d/4),rh+.7]);if(rnd()<.45){slab.push([cx,yb+.7+2.75,zf+.8,w*.92,.12,1.7],[cx,yb+.62,zf+.8,w*.92,.2,1.6]);posts.push([cx-w*.42,yb+.7,zf+1.5,2.7],[cx+w*.42,yb+.7,zf+1.5,2.7])}};
 const street=(zf,x0,x1,skip)=>{let x=x0;while(x<x1){const w=rr(4.2,6.4),cx=x+w/2;x+=w+rr(0,1);if(skip&&skip(cx))continue;house(cx,zf,w,rr(6,9),rr(5,8),(rnd()*V.length)|0)}};
 const rows=[];for(let k=0;k<14;k++)rows.push(-23-k*7.4);
 rows.forEach((zf,k)=>street(zf,-105,105,cx=>(Math.abs(cx)<9&&k===0)||(k===0&&cx>8.5&&cx<31)||(k===3&&cx>-44&&cx<-28)));
 street(0,-82,-25.9);street(0,24.9,82);
 // keep the generated row clear of the hand-built houses: sink any that overlap (same random sequence, so nothing else moves)
 {const KO=[[-25.6,-17.4,-8.4,.8],[16.7,24.5,-8.9,.8]],D=[];HS.forEach(h=>{const[,x,,z,w,,d]=h;if(KO.some(([a,b,c,e])=>x+w/2>a&&x-w/2<b&&z+d/2>c&&z-d/2<e)){D.push([x-w/2-.01,x+w/2+.01,z-d/2-.01,z+d/2+2.2]);h[2]=-100}});
  const inD=(x,z)=>D.some(([a,b,c,e])=>x>=a&&x<=b&&z>=c&&z<=e);for(const arr of[rZ,rX,chim,slab,posts])for(const r of arr)if(inD(r[0],r[2]))r[1]=-100}
 V.forEach((v,vi)=>{const list=HS.filter(h=>h[0]===vi);const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mats[vi],list.length);list.forEach(([,x,y,z,w,h,d],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(w,h,d));im.setMatrixAt(i,mtx)});im.receiveShadow=true;PGH.add(im)});
 const prism=(()=>{const sh=new THREE.Shape();sh.moveTo(-.5,0);sh.lineTo(.5,0);sh.lineTo(0,1);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);return g})();
 const roofCols=['#3a3430','#4a2e2a','#2e3a36','#3e3a44','#5a3a2e','#34302c','#2e3a44'];
 const rzM=new THREE.InstancedMesh(prism,M({roughness:1}),rZ.length);rZ.forEach(([x,y,z,w,rh,d],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(w+.4,rh,d+.5));rzM.setMatrixAt(i,mtx);rzM.setColorAt(i,C(pick(roofCols)))});
 const rxM=new THREE.InstancedMesh(prism.clone().rotateY(Math.PI/2),M({roughness:1}),rX.length);rX.forEach(([x,y,z,w,rh,d],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(w+.5,rh,d+.4));rxM.setMatrixAt(i,mtx);rxM.setColorAt(i,C(pick(roofCols)))});
 const chM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M({color:0x7a4232,roughness:1}),chim.length);chim.forEach(([x,y,z,hh],i)=>{mtx.compose(pos.set(x,y+hh/2,z),q.identity(),sc.set(.55,hh,.55));chM.setMatrixAt(i,mtx)});
 const slM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M({color:0xd8d0c0,roughness:1}),slab.length);slab.forEach(([x,y,z,w,h,d],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(w,h,d));slM.setMatrixAt(i,mtx);slM.setColorAt(i,C(pick(['#d8d0c0','#7a9a84','#c8c0b0','#8a6a5a'])))});
 const poM=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.07,1,8).translate(0,.5,0),M({color:0xe8e2d4}),posts.length);posts.forEach(([x,y,z,h],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(1,h,1));poM.setMatrixAt(i,mtx)});
 PGH.add(rzM,rxM,chM,slM,poM);
 {const an=[...rZ,...rX].filter(()=>rnd()<.3),am=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M({color:0x2e2e32,metalness:.6,roughness:.5}),an.length*4);let ai=0;an.forEach(([x,yt,z,w,rh,d])=>{const ax=x+rr(-w/5,w/5),ay=yt+rh*.82,az=z+rr(-d/4,d/4),ry=rr(0,3);mtx.compose(pos.set(ax,ay+.8,az),q.identity(),sc.set(.04,1.6,.04));am.setMatrixAt(ai++,mtx);for(const hh of[1.15,1.35,1.55]){mtx.compose(pos.set(ax,ay+hh,az),q.setFromEuler(eul.set(0,ry,0)),sc.set(rr(.7,1.1),.025,.025));am.setMatrixAt(ai++,mtx)}});am.count=ai;PGH.add(am)}
 {const pk=[],hd=[];HS.forEach(([vi,x,y,z,w,h,d])=>{const zf=z+d/2,yg=hill(x,zf+.3),r=rnd();if(y<-50)return;if(r<.32){for(let px=x-w/2+.1;px<x+w/2-.1;px+=.16)if(Math.abs(px-x)>.45)pk.push([px,yg,zf+.25])}else if(r<.55){for(let px=x-w/2+.3;px<x+w/2-.2;px+=.5)if(Math.abs(px-x)>.6)hd.push([px,yg+.32,zf+.3])}});
  const pm=new THREE.InstancedMesh(bGeo,M({color:0xeeeae0,roughness:.8}),pk.length);pk.forEach(([x,y,z],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(.8,.55,1));pm.setMatrixAt(i,mtx)});
  const hb=new THREE.InstancedMesh(leafBallGeo(70),leafBallM,hd.length);hd.forEach(([x,y,z],i)=>{mtx.compose(pos.set(x,y,z),q.setFromEuler(eul.set(0,rr(0,6),0)),sc.set(.42,.4,.32));hb.setMatrixAt(i,mtx);hb.setColorAt(i,C(pick(['#3e5a26','#4a6a2c','#36522a'])))});PGH.add(pm,hb);coreOf(PGH,hb,hd.length,['#2e4a20'])}
 {const sh=new THREE.Shape();sh.moveTo(-2.4,.35);sh.lineTo(-2.42,.78);sh.quadraticCurveTo(-2.36,.97,-1.9,.99);sh.lineTo(-1.2,1.02);sh.lineTo(-.9,1.42);sh.lineTo(.55,1.45);sh.lineTo(1.0,1.03);sh.lineTo(2.05,.98);sh.quadraticCurveTo(2.45,.95,2.46,.68);sh.lineTo(2.45,.35);sh.lineTo(1.97,.35);sh.absarc(1.55,.35,.42,0,Math.PI,false);sh.lineTo(-1.13,.35);sh.absarc(-1.55,.35,.42,0,Math.PI,false);sh.lineTo(-2.4,.35);
  const bodyG=new THREE.ExtrudeGeometry(sh,{depth:1.7,bevelEnabled:true,bevelThickness:.09,bevelSize:.08,bevelSegments:3,curveSegments:12});bodyG.translate(0,0,-.85);const ws=new THREE.Shape();ws.moveTo(-1.13,1.03);ws.lineTo(-.87,1.39);ws.lineTo(.53,1.42);ws.lineTo(.97,1.05);ws.closePath();const glG=new THREE.ExtrudeGeometry(ws,{depth:1.9,bevelEnabled:false});glG.translate(0,0,-.95);
  const cars=[];rows.forEach((zf,k)=>{for(let x=-95;x<95;x+=rr(10,26)){if(k===0&&Math.abs(x)<12)continue;if(rnd()<.55)cars.push([x,hill(x,zf+2.1),zf+2.1,rnd()<.5?0:Math.PI])}});
  const bM=new THREE.InstancedMesh(bodyG,M({roughness:.35,metalness:.3}),cars.length),gM=new THREE.InstancedMesh(glG,M({color:0x1a2028,roughness:.1,metalness:.5}),cars.length),whM=new THREE.InstancedMesh(new THREE.CylinderGeometry(.36,.36,.24,16).rotateX(Math.PI/2),M({color:0x141414,roughness:.8}),cars.length*4),CC=['#5ab0a8','#e8dcc0','#b83a32','#2a2a2e','#7aa0c8','#d8b060','#3a5a48','#e4e0d6','#8a3a5a'];
  cars.forEach(([x,y,z,ry],i)=>{q.setFromEuler(eul.set(0,ry,0));mtx.compose(pos.set(x,y,z),q,sc.set(1,1,1));bM.setMatrixAt(i,mtx);gM.setMatrixAt(i,mtx);bM.setColorAt(i,C(pick(CC)));let k=0;for(const wx of[1.55,-1.55])for(const wz of[.82,-.82]){const wv=V3(wx,.36,wz).applyAxisAngle(UPV,ry).add(V3(x,y,z));mtx.compose(wv,q,sc.set(1,1,1));whM.setMatrixAt(i*4+k++,mtx)}});bM.castShadow=true;PGH.add(bM,gM,whM)}chim.forEach(([x,y,z,hh])=>{if(z>-100&&rnd()<.5&&y>-50)pghSmoke.push([x,y+hh+.05,z,14,1.5,2.6,.04,.4,0,6.5])});
 for(let i=0;i<slab.length;i+=2){const[x,y,z]=slab[i];if(rnd()<.8&&y>-50)pghGlow.push([x+rr(-.8,.8),y-.3,z-.6,.35])}
 {const lp=[];rows.forEach(zf=>{for(let x=-96;x<100;x+=rr(14,20)){const y=hill(x,zf+1.6);lp.push([x,y,zf+1.6]);pghGlow.push([x+.55,y+4.35,zf+1.6,.9])}});const lpM=new THREE.InstancedMesh(new THREE.CylinderGeometry(.05,.07,1,6).translate(0,.5,0),M({color:0x2a2a2c}),lp.length*2);lp.forEach(([x,y,z],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(1,4.5,1));lpM.setMatrixAt(i*2,mtx);mtx.compose(pos.set(x+.3,y+4.45,z),q.setFromEuler(eul.set(0,0,Math.PI/2)),sc.set(.6,.6,.6));lpM.setMatrixAt(i*2+1,mtx)});PGH.add(lpM)}
 const stM=M({color:0x45403c,roughness:.95}),swM=M({color:0x8e887e,roughness:1});
 for(const zf of rows)for(const[zo,wd,mat]of[[.6,1.1,swM],[2.75,3.2,stM]]){const g=new THREE.PlaneGeometry(212,wd,90,1);g.rotateX(-Math.PI/2);const pa=g.attributes.position;for(let i=0;i<pa.count;i++)pa.setY(i,hill(pa.getX(i),zf+zo+pa.getZ(i))+.07);g.computeVertexNormals();add(PGH,g,mat,0,0,zf+zo,{cast:false})}
 const crownG=leafBallGeo(120),trunkG=new THREE.CylinderGeometry(.1,.17,1,7).translate(0,.5,0),tl=[];
 for(let i=0;i<260;i++){const zf=pick(rows),z=rnd()<.5?zf+rr(1.15,1.45):zf-rr(9.5,12),x=rr(-100,100);if(Math.abs(x)<10&&z>-26)continue;tl.push([x,hill(x,z),z,rr(4.5,7.5)])}
 const trM=new THREE.InstancedMesh(trunkG,barkM,tl.length),crM=new THREE.InstancedMesh(crownG,leafBallM,tl.length*3);let ci=0;
 tl.forEach(([x,y,z,h],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(1,h*.72,1));trM.setMatrixAt(i,mtx);for(let k=0;k<3;k++){const sz=rr(1.4,2.3)*(h/6);mtx.compose(pos.set(x+rr(-1,1),y+h*rr(.62,.95),z+rr(-1,1)),q.identity(),sc.set(sz,sz*.85,sz));crM.setMatrixAt(ci,mtx);crM.setColorAt(ci++,C(pick(['#5a7a2e','#6a8a34','#8a8a36','#a8862e','#4e6a2a','#9a6a2a'])))}});crM.count=ci;crM.castShadow=true;PGH.add(trM,crM);coreOf(PGH,crM,ci,['#4e6a2a','#6a6a2e','#5a5a26']);
 const pl=[];for(const zf of rows)for(let x=-96;x<100;x+=22)pl.push([x,hill(x,zf+1.3),zf+1.3]);
 {const P=[],byRow={};for(const zf of rows){const L=[];for(let x=-96;x<100;x+=22)L.push(V3(x,hill(x,zf+1.3)+8.45,zf+1.3));for(let i=1;i<L.length;i++)for(const off of[-.7,.7]){const a=L[i-1].clone().add(V3(0,0,off)),b=L[i].clone().add(V3(0,0,off));let pv=a;for(let k=1;k<=8;k++){const t=k/8,c=new THREE.Vector3().lerpVectors(a,b,t);c.y-=.9*4*t*(1-t);P.push(pv.x,pv.y,pv.z,c.x,c.y,c.z);pv=c}}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));PGH.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x1a1818,transparent:true,opacity:.6})))}
 const plM=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.12,1,6).translate(0,.5,0),woodDk0=M({color:0x4a382a}),pl.length*2);pl.forEach(([x,y,z],i)=>{mtx.compose(pos.set(x,y,z),q.identity(),sc.set(1,9,1));plM.setMatrixAt(i*2,mtx);mtx.compose(pos.set(x,y+8.4,z),q.setFromEuler(eul.set(0,0,Math.PI/2)),sc.set(.8,2.2,.8));plM.setMatrixAt(i*2+1,mtx)});PGH.add(plM);
 {const zf=rows[3],x=-36,yb=hill(x,zf)-.7,c=group(PGH,x,yb,zf-8),bm=M({map:brickT,normalMap:brickN,color:0xc0a090});add(c,BW(9,8,15),bm,0,4,0);const sh=new THREE.Shape();sh.moveTo(-4.9,0);sh.lineTo(4.9,0);sh.lineTo(0,4.2);sh.closePath();add(c,new THREE.ExtrudeGeometry(sh,{depth:16,bevelEnabled:false}),M({color:0x3a3638}),0,8,-8);
  add(c,BW(3.8,16,3.8),bm,0,8,7.6);const sp=new THREE.ConeGeometry(2.8,9.5,4);sp.rotateY(Math.PI/4);add(c,sp,M({color:0x4a4a52}),0,20.7,7.6);add(c,BW(.14,1.5,.14),M({color:0xd8c890}),0,26.2,7.6);add(c,BW(.8,.14,.14),M({color:0xd8c890}),0,26.4,7.6);
  const rw=new THREE.MeshStandardMaterial({color:0x221810,emissive:0xffc070,emissiveIntensity:1});hillMats.push(rw);add(c,new THREE.CircleGeometry(1.1,28),rw,0,11,9.52,{cast:false});for(const z of[-4,0,4])for(const sx of[-1,1])add(c,new THREE.PlaneGeometry(1.1,2.8),rw,sx*4.52,4.4,z,{ry:sx*Math.PI/2,cast:false});
  add(c,new THREE.PlaneGeometry(1.4,2.6),M({color:0x3a2418}),0,1.3,9.52,{cast:false})}
}
    await step("keep the generated row clear of the hand-built houses: sink any that overlap (same random sequence, so nothing else moves)");
    for(const[x,z,h]of[[13.5,-16.5,2.1],[-12.5,-16,2.3]])makeTree(PGH,x,z,{trunk:h,r:.32,depth:3,k0:6,k:3,leaves:2600,cl:1.35,card:.95,th0:1.05,up:.02,l1:1.45,cols:['#5f7a2e','#6e8a34','#7c8f3a','#9a8a36','#b0902e','#55702a']});
    await step("keep the generated row clear of the hand-built houses: sink any that overlap (same random sequence, so nothing else moves)");
    {const zf=-23,x=13.6,y0=hill(x,zf)-.05,st=group(PGH,x,y0,zf),w=7.6,h=6.6,d=9,bm=M({map:brickT,normalMap:brickN,color:0xd8c0b0});add(st,BW(w,h,d),bm,0,h/2,-d/2);add(st,BW(w+.3,.35,.45),sillM,0,h+.1,.05);add(st,rough(BW(w+.1,.5,d+.1,30,3,30),.02,4),M({map:stoneT,normalMap:stoneN}),0,.25,-d/2);
 add(st,new THREE.PlaneGeometry(4.6,2),litRoomM,-.9,1.75,.01,{cast:false});add(st,new THREE.PlaneGeometry(4.6,2),glassM,-.9,1.75,.04,{cast:false,recv:false});for(const fx of[-3.2,-.9,1.4])add(st,BW(.1,2.1,.12),trimM,fx,1.75,.06);add(st,BW(4.8,.12,.14),trimM,-.9,2.8,.06);add(st,BW(4.8,.14,.16),trimM,-.9,.72,.06);pghHalos.push([halo(st,-.9,1.75,.7,4.5,0xffb060,.3),.3]);
 add(st,new THREE.PlaneGeometry(.95,2.2),doorM,2.5,1.1,.01,{cast:false});add(st,BW(1.15,.12,.12),trimM,2.5,2.26,.06);for(const sx of[-1,1])add(st,BW(.1,2.2,.12),trimM,2.5+sx*.53,1.1,.06);
 const aw=M({map:fabric('stripe','#f4f0e6','#b8322a'),side:THREE.DoubleSide,roughness:.9});add(st,new THREE.PlaneGeometry(6.4,1.4),aw,-.3,3.05,.6,{rx:-.95});add(st,BW(6.4,.2,.01),aw,-.3,2.55,1.14);
 const sg=(()=>{const c=canvas(512,96),g=c.getContext('2d');g.fillStyle='#2f4a3a';g.fillRect(0,0,512,96);g.strokeStyle='#e8d8a8';g.lineWidth=4;g.strokeRect(8,8,496,80);g.fillStyle='#f2e6c0';g.font='bold 46px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillText('GROCERY · MEATS',256,50);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();add(st,new THREE.PlaneGeometry(5.4,1),M({map:sg,emissive:0xffffff,emissiveMap:sg,emissiveIntensity:.25}),-.3,4.05,.06,{cast:false});
 win(st,-2.3,5.3,0,1,1.4,{lit:1,cur:'lace'});win(st,0,5.3,0,1,1.4,{cur:'dots'});win(st,2.3,5.3,0,1,1.4,{lit:1,cur:'green'});
 for(const[cx,cc]of[[-2.9,['#c8281e','#d83a28','#a82018']],[-1.7,['#f08a20','#e89a30','#f0a040']],[-.5,['#e8d040','#d8c030','#a8c040']]]){add(st,BW(1,.32,.5),M({map:fenceT,normalMap:fenceN}),cx,.36,.75);const fp=[];for(let k=0;k<26;k++)fp.push([cx+rr(-.42,.42),rr(.56,.62),.75+rr(-.2,.2)]);blooms(st,fp,cc,.06)}
 add(st,BW(.7,2.2,.7),brickDark,2.4,h+1,-d*.6);pghSmoke.push([x+2.4,y0+h+2.15,zf-d*.6,26,1.3,2.4,.04,.45,0,7])}
    await step("keep the generated row clear of the hand-built houses: sink any that overlap (same random sequence, so nothing else moves)");
    detailHouse(21.4,-23,6.6,6.2,8,M({map:clapW,normalMap:clapWN,color:0xd4e2ec}),[1,1,0,1],null,hill(21.4,-23)-.05);
    await step("keep the generated row clear of the hand-built houses: sink any that overlap (same random sequence, so nothing else moves)");
    detailHouse(28,-23,6.2,5.8,8,brick,[0,1,1,0],brickDark,hill(28,-23)-.05);
    await step("back yards behind the house: sheds, board fences");
    {const shM=M({map:fenceT,normalMap:fenceN,color:0x9a9088});for(const[x,z,ry]of[[-9.5,-12.5,.15],[9,-13.5,-.2],[15.5,-11.5,.3],[-15.5,-13,0],[3.5,-15,.1]]){const g=group(PGH,x,0,z,ry);add(g,BW(2.6,2.1,2.2),shM,0,1.05,0);const sh=new THREE.Shape();sh.moveTo(-1.5,0);sh.lineTo(1.5,0);sh.lineTo(0,.9);sh.closePath();add(g,new THREE.ExtrudeGeometry(sh,{depth:2.5,bevelEnabled:false}),roofM,0,2.1,-1.25);add(g,BW(.8,1.7,.04),M({color:0x4a3a2e}),.4,.85,1.11);ao(g,0,0,3.6,3.2,.4)}
 const bf=[];for(const[x0,x1,z]of[[-15,-5,-9.6],[5,15,-9.6],[-15,-5,-16.5],[5,15,-17]])for(let x=x0;x<x1;x+=.156)bf.push([x,z]);const bfm=new THREE.InstancedMesh(bGeo,fenceM,bf.length);bfm.castShadow=bfm.receiveShadow=true;bf.forEach(([x,z],i)=>{mtx.compose(pos.set(x,0,z),q.setFromEuler(eul.set(rr(-.02,.02),0,rr(-.02,.02))),sc.set(1,rr(.95,1.05),1));bfm.setMatrixAt(i,mtx);bfm.setColorAt(i,C('#ffffff').multiplyScalar(rr(.6,.85)))});PGH.add(bfm)}
    await step("back yards behind the house: sheds, board fences");
    stackM=new THREE.MeshBasicMaterial({color:0x2c2638,fog:false});
    await step("back yards behind the house: sheds, board fences");
    glowM=new THREE.SpriteMaterial({map:glowT,color:0xff8a3a,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,transparent:true});
    await step("back yards behind the house: sheds, board fences");
    for(const[x,h]of[[-150,74],[-132,64],[-116,80],[-98,70],[120,76],[138,66]]){add(PGH,new THREE.CylinderGeometry(1.6,2.4,h,12),stackM,x,-6+h/2,-260,{cast:false,recv:false});const gl=new THREE.Sprite(glowM);gl.position.set(x,-6+h+1,-260);gl.scale.set(16,16,1);PGH.add(gl);
 pghSmoke.push([x,-6+h,-260,22,12,30,.025,.3,1,26])}
    await step("back yards behind the house: sheds, board fences");
    millGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,color:0xff7a30,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,transparent:true,opacity:.5}));
    await step("back yards behind the house: sheds, board fences");
    millGlow.position.set(-125,10,-300);
    await step("back yards behind the house: sheds, board fences");
    millGlow.scale.set(220,60,1);
    await step("back yards behind the house: sheds, board fences");
    PGH.add(millGlow);
    await step("cozy touches: a cat on the porch, milk and the paper, pigeons on the wire, washing out back");
    {const tab=tex(128,256,(g,W,H)=>{g.fillStyle='#c08a4e';g.fillRect(0,0,W,H);for(let y=0;y<H;y+=rr(9,15)){g.strokeStyle='rgba(90,50,20,.75)';g.lineWidth=rr(2.5,5);g.beginPath();g.moveTo(0,y);for(let x=0;x<=W;x+=16)g.lineTo(x,y+Math.sin(x*.08+y)*4);g.stroke()}speck(g,W,H,['#e8c090','#6a3a18'],1500,1,2,.25)});
 const cf=fur('#ffffff',{map:tab,vertexColors:true}),cf2=fur('#ffffff',{map:tab}),wht=fur('#f2e8da');const k=group(por,-1.0,.75,.95,-Math.PI/2);
 add(k,loft([[-.13,.06,0,.03,.03],[-.1,.08,0,.09,.08],[-.04,.13,0,.085,.075],[.01,.19,0,.07,.062],[.035,.23,0,.055,.05],[.04,.25,0,.02,.02]],4,16).geo,cf);
 for(const sd2 of[-1,1]){const hm=add(k,new THREE.SphereGeometry(1,16,12),cf2,-.07,.07,sd2*.05);hm.scale.set(.085,.07,.045);add(k,loft([[.045,.17,sd2*.025,.022,.02],[.055,.08,sd2*.025,.016,.015],[.06,.025,sd2*.025,.015,.014],[.075,.014,sd2*.025,.016,.016],[.09,.013,sd2*.025,.008,.008]],3,10).geo,cf)}
 const hd=group(k,.06,.29,0);add(hd,new THREE.SphereGeometry(.055,20,16),cf2).scale.set(1,.9,1.08);add(hd,new THREE.SphereGeometry(.026,14,10),wht,.045,-.018,0).scale.set(1,.8,1.3);add(hd,new THREE.SphereGeometry(.007,8,6),M({color:0xd08a8a}),.068,-.006,0);
 for(const sd2 of[-1,1]){add(hd,new THREE.SphereGeometry(.012,12,8),M({color:0xc8a030,roughness:.1}),.04,.012,sd2*.026);add(hd,new THREE.SphereGeometry(1,8,6),M({color:0x050403}),.05,.012,sd2*.027).scale.set(.004,.009,.004);const e=add(hd,new THREE.ConeGeometry(.024,.055,4),cf2,-.005,.055,sd2*.032);e.rotation.set(sd2*.3,0,0)}
 add(k,loft([[-.13,.035,0,.018,.018],[-.1,.016,.07,.016,.016],[0,.014,.1,.014,.014],[.07,.014,.075,.012,.012],[.09,.014,.05,.005,.005]],4,8,V3(0,1,0)).geo,cf);ao(k,0,0,.4,.3,.45,.003);cat={k,hd}}
    await step("cozy touches: a cat on the porch, milk and the paper, pigeons on the wire, washing out back");
    {const cr=group(por,.88,.75,.5,.2);add(cr,BW(.36,.18,.26),M({map:fenceT,normalMap:fenceN,color:0xb8a080}),0,.09,0);const bp=[[0,0],[.034,0],[.036,.02],[.036,.13],[.028,.17],[.019,.2],[.019,.22],[0,.22]].map(q=>new THREE.Vector2(q[0],q[1])),bG=new THREE.LatheGeometry(bp,14),mk=M({color:0xf6f4ee,roughness:.2});for(const[x,z]of[[-.08,-.06],[.08,-.06],[-.08,.06],[.08,.06]]){add(cr,bG,mk,x,.06,z);add(cr,new THREE.CylinderGeometry(.021,.021,.012,10),M({color:0xc0c4c8,metalness:.8,roughness:.3}),x,.285,z)}
 add(por,BW(.34,.035,.14),M({color:0xdcd6c8}),.35,.52,2.68,{ry:.3});add(por,BW(.02,.04,.15),M({color:0xa8321e}),.35,.52,2.68,{ry:.3})}
    await step("cozy touches: a cat on the porch, milk and the paper, pigeons on the wire, washing out back");
    {const W1=V3(-6.8,8.75,8.25),W2=V3(60,8.4,8.25),cols=['#8a8c94','#6e7078','#a4a0a0','#5e5650','#8a8c94'];
 for(const t of[.028,.041,.054,.1,.114,.165]){const x=W1.x+(W2.x-W1.x)*t,y=W1.y+(W2.y-W1.y)*t-2.6*4*t*(1-t),b=group(PGH,x,y+.01,8.25,rr(-.4,.4)+(rnd()<.5?0:Math.PI)),c=pick(cols),bV=fur(c,{vertexColors:true}),bm=fur(c);
  add(b,loft([[.1,.06,0,.01,.01],[.08,.065,0,.04,.036],[.03,.06,0,.058,.05],[-.03,.055,0,.052,.046],[-.08,.05,0,.03,.034],[-.15,.045,0,.012,.032],[-.16,.045,0,.004,.02]],3,14).geo,bV);
  add(b,new THREE.SphereGeometry(.03,14,10),bm,.095,.1,0);add(b,new THREE.SphereGeometry(.033,12,8),fur('#5a7a74'),.075,.08,0).scale.set(1,1.1,.9);add(b,new THREE.ConeGeometry(.006,.022,6),M({color:0x3a3634}),.128,.095,0,{rz:-Math.PI/2});for(const sd2 of[-1,1]){add(b,new THREE.SphereGeometry(.006,8,6),M({color:0xd06a20}),.11,.108,sd2*.02);limb(b,[0,.03,sd2*.015],[.005,0,sd2*.015],.004,.004,M({color:0xc86a6a}),5)}}}
    await step("cozy touches: a cat on the porch, milk and the paper, pigeons on the wire, washing out back");
    {const a=V3(4.8,2.0,-11),b=V3(8.6,2.0,-13.4);for(const qq of[a,b])add(PGH,new THREE.CylinderGeometry(.04,.05,2.1,7),M({color:0x7a6a5a}),qq.x,1.05,qq.z);lineBetween(PGH,a,b,.08);const ry=Math.atan2(-(b.z-a.z),b.x-a.x),items=[[fabric('stripe','#f8f6f0','#e8b0b0'),1.0,.9,false],[garment('shirt','#e8d8a8','#ffffff'),.6,.66,true],[garment('dress','#5a8ac8','#ffffff'),.6,.85,true],[garment('towel','#d84a3a','#ffffff'),.45,.5,true]];
 items.forEach(([t,w,h,al],ii)=>{const f=(ii+.7)/(items.length+.6);cloth(PGH,t,w,h,a.x+(b.x-a.x)*f,1.95,a.z+(b.z-a.z)*f,ry,al)})}
    await step("cozy touches: a cat on the porch, milk and the paper, pigeons on the wire, washing out back");
    pghSmokeU=smokeSystem(PGH,pghSmoke,V3(1,.05,-.3)),pghGlowU=glowSystem(PGH,pghGlow,'#ffc27a');
  }

  // ===================== the Alabama farm, 1918 (ported) =====================
  async function buildFarm(step) {
    await step("farm");
    const weathT=tex(256,1024,(g,W,H)=>{woodDraw(g,W,H,'#a09078','#54483a',3);blot(g,W,H,['#5e5246','#6d6052','#3f362c'],26,10,60,.4);for(let i=0;i<22;i++){g.fillStyle='rgba(40,30,22,.16)';g.fillRect(rnd()*W,0,rr(2,6),H*rr(.3,1))}seams(g,H,W/3,3)},[.75,2.4]);
    await step("farm");
    const tinT=tex(512,512,(g,W,H)=>{for(let x=0;x<W;x+=16){const gr=g.createLinearGradient(x,0,x+16,0);gr.addColorStop(0,'#86827a');gr.addColorStop(.5,'#aaa69c');gr.addColorStop(1,'#7a766e');g.fillStyle=gr;g.fillRect(x,0,16,H)}blot(g,W,H,['#9a4a1e','#b8682f','#7e3c1a','#c87a3a','#8a5a3a'],110,20,110,.75);speck(g,W,H,['#6a3416','#c07a40','#4a3a30'],5000,1,3,.5);for(let y=0;y<H;y+=128){g.fillStyle='rgba(40,25,15,.35)';g.fillRect(0,y,W,3)}},[2.2,2.2]);
    await step("farm");
    const grassT=dirtT('#6d7a3c',['#7c8842','#5c6a30','#8e8c4a','#4f5e28','#96904e'],[5,5]);
    await step("farm");
    const rowT=tex(64,256,(g,W,H)=>{const gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,'#8a4e2c');gr.addColorStop(.3,'#9a5a30');gr.addColorStop(.52,'#6e4424');gr.addColorStop(.62,'#4f6a2c');gr.addColorStop(.86,'#456028');gr.addColorStop(1,'#8a4e2c');g.fillStyle=gr;g.fillRect(0,0,W,H);speck(g,W,H,['#f4f1e8','#f4f1e8','#e0d8c4'],320,1,3,.9);speck(g,W,H,['#2c3a1a','#7d5a34'],900,1,2,.6)},[1.1,2.2]);
    await step("farm");
    const yardT=(()=>{const c=canvas(512,512),g=c.getContext('2d');g.fillStyle='#b5623a';g.fillRect(0,0,512,512);blot(g,512,512,['#c4703e','#9a4e2a','#cc8450','#86442a'],80,20,90,.5);speck(g,512,512,['#8a4426','#d0905e','#6a3018'],9000,1,3,.55);
 for(let i=0;i<160;i++){g.strokeStyle=hexA(pick(['#d6945e','#94482a']),rr(.12,.3));g.lineWidth=rr(1,2);g.beginPath();g.arc(256+rr(-140,140),256+rr(-140,140),rr(20,90),rr(0,6),rr(0,6)+rr(.4,1.2));g.stroke()}
 g.globalCompositeOperation='destination-in';const gr=g.createRadialGradient(256,256,140,256,256,256);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,512,512);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ANISO;return t})();
    await step("farm");
    const roadT=tex(128,512,(g,W,H)=>{g.fillStyle='#bc7444';g.fillRect(0,0,W,H);speck(g,W,H,['#94502a','#d4966a','#74401f'],5000,1,3,.6);for(const u of[.3,.7]){const gr=g.createLinearGradient(W*u-12,0,W*u+12,0);gr.addColorStop(0,'rgba(100,48,22,0)');gr.addColorStop(.5,'rgba(100,48,22,.5)');gr.addColorStop(1,'rgba(100,48,22,0)');g.fillStyle=gr;g.fillRect(W*u-12,0,24,H)}g.fillStyle='rgba(110,120,60,.3)';g.fillRect(W*.47,0,W*.06,H);
 g.globalCompositeOperation='destination-in';const m=g.createLinearGradient(0,0,W,0);m.addColorStop(0,'rgba(0,0,0,0)');m.addColorStop(.18,'rgba(0,0,0,1)');m.addColorStop(.82,'rgba(0,0,0,1)');m.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=m;g.fillRect(0,0,W,H)});
    await step("farm");
    const weathN=nmap(weathT,2.2),tinN=nmap(tinT,1.2);
    await step("farm");
    const weathM=M({map:weathT,normalMap:weathN,normalScale:NS(1.3)}),tinM=M({map:tinT,normalMap:tinN,roughness:.92,metalness:.05,side:THREE.DoubleSide,color:0xd8ccc0}),stoneM=M({map:stoneT,normalMap:stoneN,normalScale:NS(1.4)}),grassM=M({map:grassT}),rowM=M({map:rowT});
    await step("farm");
    const hillA=(x,z)=>{const d=Math.hypot(x,z);return d>160?Math.sin(x*.02)*Math.cos(z*.025)*5*Math.min(1,(d-160)/60)+Math.min(14,(d-160)*.06):0};
    await step("farm");
    {const g=PW(700,700,70,70);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,hillA(p.getX(i),p.getZ(i))-.06);g.computeVertexNormals();add(ALA,g,grassM,0,0,0,{cast:false})}
    await step("farm");
    add(ALA,PW(98.5,123).rotateX(-Math.PI/2),rowM,6.5+49.25,.01,18-61.5,{cast:false});
    await step("farm");
    add(ALA,PW(111.5,96.5).rotateX(-Math.PI/2),rowM,-105+55.75,.01,-8.5-48.25,{cast:false});
    await step("farm");
    curve=new THREE.CatmullRomCurve3([[1,0,5.6],[6,0,8.6],[14,0,8.2],[24,0,3],[38,0,-8],[56,0,-20],[80,0,-34],[110,0,-50],[135,0,-64]].map(p=>V3(...p)));
    await step("farm");
    {const n=240,P=[],U=[],I=[];let dist=0,prev=null;for(let i=0;i<=n;i++){const t=.2+.8*i/n,p=curve.getPointAt(t),tg=curve.getTangentAt(t);if(prev)dist+=p.distanceTo(prev);prev=p;const l=Math.hypot(tg.x,tg.z),nx=-tg.z/l,nz=tg.x/l,w=3.4*(1-t*.4);for(const s of[-1,1]){P.push(p.x+nx*s*w/2,.03,p.z+nz*s*w/2);U.push(s<0?0:1,dist/6)}if(i){const a=(i-1)*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();add(ALA,g,new THREE.MeshStandardMaterial({map:roadT,transparent:true,depthWrite:false,roughness:1}),0,0,0,{cast:false})}
    await step("farm");
    const roadPts=curve.getSpacedPoints(300);
    await step("farm");
    const roadD=(x,z)=>{let m=1e9;for(const p of roadPts){const d=(p.x-x)**2+(p.z-z)**2;if(d<m)m=d}return Math.sqrt(m)};
    await step("farm");
    groundPatch(ALA,-32,-30,64,64,1024,(g,hg)=>{
 g.fillStyle='#6a743a';g.fillRect(-32,-30,64,64);blotches(g,1700,()=>[rr(-32,32),rr(-30,34)],['#7a8442','#5a6630','#8c8a4c','#4f5c28','#94904e','#6e6a3a'],.3,2,.5);blotches(g,140,()=>[rr(-32,32),rr(-30,34)],['#9a6a40','#8a6a44'],.2,.8,.4);
 g.save();g.translate(-.5,2.5);g.scale(1,8.4/9.4);for(let k=8;k>=0;k--){g.globalAlpha=k?.15:1;g.fillStyle=k?'#a65a34':'#b8663d';g.beginPath();g.arc(0,0,7.4+k*.28,0,7);g.fill()}g.restore();g.globalAlpha=1;
 const inYard=()=>{for(;;){const x=rr(-8,7),z=rr(-4.5,9.5);if(((x+.5)/7.6)**2+((z-2.5)/6.8)**2<1)return[x,z]}};
 blotches(g,600,inYard,['#c4743f','#9e5230','#cc8450','#8a4428','#b0603a'],.15,.9,.45);
 for(let i=0;i<900;i++){const[cx,cz]=inYard(),r=rr(.4,1.5),a0=rr(0,6.28);g.strokeStyle=hexA(pick(['#d6925e','#8a4626','#c47a48','#e0a070']),rr(.15,.35));g.lineWidth=rr(.008,.022);g.beginPath();g.arc(cx,cz,r,a0,a0+rr(.3,.9));g.stroke()}
 for(const[cx,cz]of[[1.7,6.1],[2.5,5.2],[-1.8,6.7],[.5,7.5],[-2.7,5.5],[-.4,6.3]])for(let i=0;i<40;i++){const x=cx+rr(-.7,.7),z=cz+rr(-.7,.7),a=rr(0,6.28);g.strokeStyle='rgba(90,40,20,.5)';g.lineWidth=.012;g.beginPath();g.moveTo(x,z);g.lineTo(x+Math.cos(a)*.09,z+Math.sin(a)*.09);g.stroke()}
 softPath(g,[[-.6,4.7],[.3,5.6],[1.6,6.3]],.7,'#cc7e4e',.8);softPath(g,[[-1.2,4.6],[-3,4.7],[-4,4.6]],.55,'#c8784a',.7);softPath(g,[[-3.1,2.4],[-4.5,1.3]],.5,'#c8784a',.6);softPath(g,[[0,4.8],[2,6.3],[2.9,6.9]],.55,'#c8784a',.6);
 g.fillStyle='rgba(60,30,16,.7)';g.fillRect(-3.1,-2.3,6.2,4.5);
 {const gr=g.createRadialGradient(-4.3,4.6,0,-4.3,4.6,1.15);gr.addColorStop(0,'rgba(30,26,24,.95)');gr.addColorStop(.5,'rgba(60,50,44,.6)');gr.addColorStop(1,'rgba(60,50,44,0)');g.fillStyle=gr;g.fillRect(-5.5,3.4,2.4,2.4);for(let i=0;i<160;i++){g.fillStyle=pick(['#1a1614','#3a3430','#6a5a50','#9a8a80']);g.fillRect(-4.3+rr(-.85,.85),4.6+rr(-.85,.85),rr(.01,.04),rr(.01,.03))}}
 const rp=roadPts.filter(q=>q.x<36),stroke=(ctx,off,w,col,a)=>{ctx.globalAlpha=a;ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();rp.forEach((q,i)=>{const j=Math.min(i+1,rp.length-1),k=Math.max(i-1,0),dx=rp[j].x-rp[k].x,dz=rp[j].z-rp[k].z,l=Math.hypot(dx,dz)||1,x=q.x-dz/l*off,z=q.z+dx/l*off;i?ctx.lineTo(x,z):ctx.moveTo(x,z)});ctx.stroke();ctx.globalAlpha=1};
 for(let k=5;k>=0;k--)stroke(g,0,3.2+k*.3,'#b46c40',k?.15:1);for(const o of[-.6,.6]){stroke(g,o,.44,'#8e4e2a',.75);stroke(g,o,.2,'#743c20',.6)}stroke(g,0,.35,'#8a8a4a',.5);
 for(let i=0;i<2600;i++){g.fillStyle=pick(['#d8a078','#8a5a3a','#c8b8a0','#a07a5a']);g.globalAlpha=rr(.4,.9);g.beginPath();g.ellipse(rr(-12,14),rr(-6,14),rr(.01,.03),rr(.008,.024),rr(0,3),0,7);g.fill()}g.globalAlpha=1;
 stroke(hg,0,3.2,'rgb(124,40,0)',1);for(const o of[-.6,.6])stroke(hg,o,.42,'rgb(70,10,0)',1);
 hg.save();hg.translate(-.5,2.5);hg.scale(1,8.4/9.4);hg.fillStyle='rgb(128,45,0)';hg.beginPath();hg.arc(0,0,7.8,0,7);hg.fill();hg.restore();
 hg.fillStyle='rgb(122,0,0)';hg.fillRect(6.4,-30,30,48);hg.fillRect(-32,-30,38.5,21.4);
},.05,4);
    await step("farm");
    pebbles(ALA,380,()=>{for(;;){const x=rr(-8,8),z=rr(-4,11);if(((x+.5)/8)**2+((z-2.5)/7.4)**2<1&&!(x>-3.1&&x<3.6&&z>-2.4&&z<4.3))return[x,z]}},['#a08a78','#8a6a52','#c4b4a0','#6a5a4a','#b89a80']);
    await step("cotton: leafy bushes with open bolls");
    {const plants=[];const block=(x0,x1,z0,z1,X0)=>{for(let k=Math.ceil((x0-X0)/1.1-.74);;k++){const x=X0+(k+.74)*1.1;if(x>x1)break;for(let z=z0;z<z1;z+=rr(.5,.72)){const px=x+rr(-.1,.1);if(roadD(px,z)>2.4)plants.push([px,z,rr(.75,1.15)])}}};
 block(7.2,48,-44,15,6.5);block(-36,5,-44,-10.5,-105);
 const cards=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),leafM,plants.length*4),bolls=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.06,1),M({color:0xfff8ee,roughness:1}),plants.length*3);cards.receiveShadow=true;
 const pc=['#4a6a2c','#557632','#5f7e38','#6a7a36','#4e6e2e','#6a6a34'];let ci=0,bi=0;
 for(const[x,z,s]of plants){for(let k=0;k<4;k++){dum.position.set(x+rr(-.18,.18)*s,rr(.3,.7)*s,z+rr(-.18,.18)*s);dum.rotation.set(-Math.PI/2+rr(-.8,.8),rr(0,6.28),rr(0,6.28),'YXZ');const cs=rr(.36,.5)*s;dum.scale.set(cs,cs,cs);dum.updateMatrix();cards.setMatrixAt(ci,dum.matrix);cards.setColorAt(ci++,C(pick(pc)).multiplyScalar(rr(.88,1.05)))}
  dum.rotation.set(0,0,0);for(let k=0;k<3;k++){dum.position.set(x+rr(-.2,.2)*s,rr(.45,.8)*s,z+rr(-.2,.2)*s);const bs=rr(.8,1.3);dum.scale.set(bs,bs*.85,bs);dum.updateMatrix();bolls.setMatrixAt(bi++,dum.matrix)}}
 ALA.add(cards,bolls)}
    await step("cotton: leafy bushes with open bolls");
    function tinSheet(w,l,sag){const g=new THREE.PlaneGeometry(w,l,Math.round(w/.03),6);g.rotateX(-Math.PI/2);const pa=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<pa.count;i++){const x=pa.getX(i);pa.setY(i,Math.sin(x/.15*Math.PI*2)*.022-sag*(1-Math.pow(2*x/w,2)));uv.setXY(i,uv.getX(i)*w,uv.getY(i)*l)}g.computeVertexNormals();return g}
    await step("cotton: leafy bushes with open bolls");
    const rockG=[0,1,2,3].map(k=>rough(new THREE.SphereGeometry(.2,14,10),.05,5+k));
    await step("the cabin on stone piers");
    const cab=group(ALA);
    await step("the cabin on stone piers");
    for(const[x,z]of[[-2.85,-2.05],[0,-2.05],[2.85,-2.05],[-2.85,2.05],[0,2.05],[2.85,2.05],[-2.9,3.95],[2.9,3.95],[0,3.95]])for(let k=0;k<3;k++){const m=add(cab,pick(rockG),stoneM,x+rr(-.03,.03),.1+k*.17,z+rr(-.03,.03));m.scale.set(rr(1,1.25),rr(.55,.72),rr(1,1.25));m.rotation.y=rr(0,6)}
    await step("the cabin on stone piers");
    ao(ALA,0,.9,8.5,7.5,.6);
    await step("the cabin on stone piers");
    add(cab,BW(6.1,.16,4.5),weathM,0,.64,0);
    await step("the cabin on stone piers");
    const gapM=M({color:0x1c140e,emissive:0xff8a30,emissiveIntensity:.22});
    await step("the cabin on stone piers");
    add(cab,BW(5.84,2.5,4.24),gapM,0,1.97,0);
    await step("the cabin on stone piers");
    const cabBT=boardTex('#c8bca6','#4a3e32'),cabBM=M({map:cabBT,normalMap:nmap(cabBT,2.4),roughness:.95});
    await step("the cabin on stone piers");
    const CBC=['#b4a690','#a89880','#9a8a74','#bcae96','#8e8070','#a69684','#b8a488'];
    await step("the cabin on stone piers");
    function boardWall(ox,oz,ry,x0,x1,y0,y1,holes,topFn){const g=group(cab,ox,0,oz,ry),B=[],Bt=[];
 const split=(cx,hw,a,b)=>{let sg=[[a,b]];for(const h of holes)if(cx+hw>h[0]&&cx-hw<h[1])sg=sg.flatMap(([s0,e0])=>{const r=[];if(h[2]>s0)r.push([s0,Math.min(e0,h[2])]);if(h[3]<e0)r.push([Math.max(s0,h[3]),e0]);return r.filter(v=>v[1]-v[0]>.04)});return sg};
 let x=x0;while(x<x1-.03){const bw=Math.min(rr(.2,.3),x1-x),cx=x+bw/2,top=topFn?topFn(cx):y1;for(const[a,b]of split(cx,bw/2-.02,y0,top))B.push([cx,(a+b)/2,rr(-.004,.004),bw-.014,b-a,.026]);x+=bw;if(x<x1-.03){const tb=topFn?topFn(x):y1;for(const[a,b]of split(x,.035,y0,tb))Bt.push([x+rr(-.01,.01),(a+b)/2,.023,.06,b-a,.02])}}
 planks(g,B,cabBM,CBC);planks(g,Bt,cabBM,CBC.map(c=>'#'+C(c).multiplyScalar(.85).getHexString()))}
    await step("the cabin on stone piers");
    const gTop=x=>3.22+1.5*Math.max(0,1-(Math.abs(x)+.16)/2.2);
    await step("the cabin on stone piers");
    boardWall(0,2.135,0,-2.98,2.98,.7,3.22,[[-1.06,-.14,.7,2.58],[1.18,2.02,1.54,2.36]]);
    await step("the cabin on stone piers");
    boardWall(0,-2.135,Math.PI,-2.98,2.98,.7,3.22,[]);
    await step("the cabin on stone piers");
    boardWall(2.935,0,Math.PI/2,-2.13,2.13,.7,0,[],gTop);
    await step("the cabin on stone piers");
    boardWall(-2.935,0,-Math.PI/2,-2.13,2.13,.7,0,[],gTop);
    await step("the cabin on stone piers");
    for(const[x,y,w,h]of[[-1.1,1.645,.08,1.95],[-.1,1.645,.08,1.95],[-.6,2.62,1.08,.08],[1.14,1.95,.07,.9],[2.06,1.95,.07,.9],[1.6,2.4,.99,.07],[1.6,1.5,1.05,.07]])add(cab,BW(w,h,.035),cabBM,x,y,2.17);
    await step("the cabin on stone piers");
    {const s=new THREE.Shape();s.moveTo(-2.2,0);s.lineTo(2.2,0);s.lineTo(0,1.5);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:5.84,bevelEnabled:false});g.rotateY(Math.PI/2);add(cab,g,gapM,-2.92,3.22,0)}
    await step("the cabin on stone piers");
    {const a=Math.atan2(1.5,2.2),L=2.65/Math.cos(a);for(const s of[-1,1])add(cab,tinSheet(6.8,L,.06),tinM,0,4.72-1.325*Math.tan(a)+.045,s*1.325,{rx:s*a});const rc=add(cab,new THREE.CylinderGeometry(.1,.1,6.9,10,1,true,0,Math.PI),tinM,0,4.73,0,{rz:Math.PI/2});rc.rotation.x=0}
    await step("the cabin on stone piers");
    add(cab,BW(6.2,.08,1.85),M({color:0x2a2018}),0,.64,3.13);
    await step("the cabin on stone piers");
    {const pT=cabBT.clone();pT.center.set(.5,.5);pT.rotation=Math.PI/2;pT.needsUpdate=true;const pM=M({map:pT,roughness:.95}),L=[];for(let z=2.24;z<4.05;z+=.155)L.push([rr(-.03,.03),.705,z,6.2+rr(-.06,.06),.03,.14]);planks(cab,L,pM,CBC)}
    await step("the cabin on stone piers");
    for(const x of[-2.95,-1.3,.9,2.95])add(cab,rough(new THREE.CylinderGeometry(.065,.08,2.05,9,8),.01,9),weathM,x,1.72,3.95,{rz:rr(-.04,.04),rx:rr(-.03,.03)});
    await step("the cabin on stone piers");
    add(cab,tinSheet(6.6,2.15,.04),tinM,0,2.79,3.2,{rx:.17});
    await step("lamplight inside: doorway and window glow");
    add(cab,new THREE.PlaneGeometry(.9,1.85),lampM,-.6,1.645,2.124,{cast:false});
    await step("lamplight inside: doorway and window glow");
    {const d=group(cab,-1.05,1.645,2.24,-1.3);add(d,BW(.86,1.82,.05),weathM,.43,0,0)}
    await step("lamplight inside: doorway and window glow");
    add(cab,new THREE.PlaneGeometry(.8,.8),lampM,1.6,1.95,2.124,{cast:false});
    await step("lamplight inside: doorway and window glow");
    add(cab,new THREE.PlaneGeometry(.8,.4),M({map:fabric('lace','#f0e6d0','#d6c6a0'),emissive:0xffb060,emissiveIntensity:.35}),1.6,1.76,2.13,{cast:false});
    await step("lamplight inside: doorway and window glow");
    add(cab,BW(.42,.84,.04),weathM,2.25,1.95,2.25,{ry:.15});
    await step("lamplight inside: doorway and window glow");
    halo(cab,1.6,1.95,2.5,1.9,0xffa850,.35);
    await step("lamplight inside: doorway and window glow");
    halo(cab,-.6,1.7,2.5,2.6,0xffa850,.3);
    await step("lamplight inside: doorway and window glow");
    const cabinL=new THREE.PointLight(0xffa850,7,8,2);
    await step("lamplight inside: doorway and window glow");
    cabinL.position.set(.4,1.7,3.05);
    await step("lamplight inside: doorway and window glow");
    ALA.add(cabinL);
    await step("lamplight inside: doorway and window glow");
    add(cab,rough(BW(1.0,2.95,.85,8,22,7),.045,3.5),stoneM,3.45,1.47,-.3);
    await step("lamplight inside: doorway and window glow");
    add(cab,rough(BW(.7,2.3,.55,6,18,5),.035,4),stoneM,3.38,4.05,-.3);
    await step("lamplight inside: doorway and window glow");
    alaSmoke.push([3.38,5.25,-.3,46,1.4,4,.04,.5,0,6]);
    await step("lamplight inside: doorway and window glow");
    {const L=[];for(const[y,z]of[[.47,4.13],[.47,4.27],[.235,4.43],[.235,4.57]])L.push([-.6,y,z,1.12,.035,.135]);for(const[y,z]of[[.36,4.06],[.125,4.36]])L.push([-.6,y,z,1.1,.2,.025]);planks(cab,L,cabBM,CBC);for(const x of[-1.13,-.07])add(cab,BW(.05,.13,.92),cabBM,x,.33,4.36,{rx:.85})}
    await step("lamplight inside: doorway and window glow");
    {const b=group(cab,.9,.72,2.5);add(b,BW(1.2,.05,.3),weathM,0,.42,0);add(b,BW(.05,.42,.28),weathM,-.5,.21,0);add(b,BW(.05,.42,.28),weathM,.5,.21,0);add(b,new THREE.CylinderGeometry(.13,.11,.26,14),M({color:0x8a9094,roughness:.4,metalness:.7}),.3,.58,0)}
    await step("lamplight inside: doorway and window glow");
    {const r=chair(cab,2.3,3.15,-.55,weathM,M({map:quilt(1),roughness:1}),.72);for(const x of[-.2,.2])add(r,BW(.04,.05,.78),weathM,x,.0,0)}
    await step("lamplight inside: doorway and window glow");
    add(cab,new THREE.CylinderGeometry(.38,.32,.26,24),M({color:0x9aa0a4,roughness:.45,metalness:.7}),-3.13,2.0,.6,{rz:Math.PI/2});
    await step("lamplight inside: doorway and window glow");
    {const pr=[[0,0],[.27,0],[.31,.22],[.33,.45],[.31,.68],[.27,.9],[0,.9]].map(p=>new THREE.Vector2(p[0],p[1]));add(ALA,new THREE.LatheGeometry(pr,18),oakM,3.35,0,2.0);for(const y of[.2,.7])add(ALA,new THREE.TorusGeometry(.31,.015,6,24),ironM,3.35,y,2.0,{rx:Math.PI/2});ao(ALA,3.35,2.0,1.2,1.2,.5)}
    await step("lamplight inside: doorway and window glow");
    limb(cab,[-1.32,.74,2.36],[-1.18,1.95,2.3],.014,.012,M({color:0x8a6a44}),6);
    await step("lamplight inside: doorway and window glow");
    add(cab,new THREE.ConeGeometry(.11,.32,8),M({color:0xc9a45a,roughness:1}),-1.33,.88,2.37);
    await step("Blue, asleep on the porch");
    {const tick=tex(128,256,(g,W,H)=>{g.fillStyle='#8a929c';g.fillRect(0,0,W,H);for(let i=0;i<2600;i++){g.fillStyle=pick(['#2a2e34','#3a3f46','#c8ccd2']);g.globalAlpha=rr(.4,.9);g.beginPath();g.ellipse(rnd()*W,rnd()*H,rr(.6,1.6),rr(1,2.4),0,0,7);g.fill()}g.globalAlpha=1;for(let i=0;i<7;i++){g.fillStyle='rgba(20,22,26,.8)';g.beginPath();g.ellipse(rnd()*W,rnd()*H,rr(10,22),rr(14,30),rr(0,3),0,7);g.fill()}});
 const dfV=fur('#ffffff',{map:tick,vertexColors:true}),df=fur('#ffffff',{map:tick}),dk=fur('#2a2c30'),dkE=fur('#4a4644',{map:tick});const d=group(cab,1.15,.72,3.5,.25);
 const body=add(d,loft([[.31,.125,0,.03,.03],[.28,.13,0,.085,.08],[.18,.135,0,.115,.11],[.03,.13,0,.12,.12],[-.12,.125,0,.115,.115],[-.24,.115,0,.09,.09],[-.3,.105,0,.03,.03]],4,18).geo,dfV);
 for(const sd2 of[-1,1]){add(d,loft([[.2,.07,sd2*.06,.045,.04],[.3,.04,sd2*.065,.034,.031],[.4,.032,sd2*.065,.029,.028],[.45,.03,sd2*.065,.03,.032],[.475,.03,sd2*.065,.01,.01]],3,10).geo,dfV);add(d,new THREE.SphereGeometry(1,18,12),df,-.17,.11,sd2*.095).scale.set(.14,.1,.055);add(d,loft([[-.1,.04,sd2*.12,.03,.028],[0,.03,sd2*.125,.026,.024],[.05,.03,sd2*.125,.01,.01]],3,8).geo,dfV)}
 add(d,loft([[.12,.135,0,.112,.108],[.22,.135,0,.104,.098],[.3,.137,0,.088,.082],[.36,.14,0,.07,.064],[.41,.142,0,.06,.055],[.45,.142,0,.03,.03]],4,18).geo,dfV);
 const hd=group(d,.42,.11,0);hd.rotation.z=-.08;add(hd,loft([[-.09,.04,0,.03,.03],[-.07,.04,0,.066,.062],[-.02,.04,0,.082,.074],[.035,.03,0,.07,.062],[.06,.02,0,.058,.05],[.12,.005,0,.045,.04],[.17,0,0,.035,.033],[.19,0,0,.01,.01]],4,16).geo,dfV);add(hd,new THREE.SphereGeometry(.018,10,8),M({color:0x111111,roughness:.3}),.188,.005,0);
 for(const sd2 of[-1,1]){const ea=new THREE.Shape();ea.moveTo(-.042,0);ea.quadraticCurveTo(-.06,-.12,0,-.18);ea.quadraticCurveTo(.06,-.12,.042,0);ea.closePath();const eg=new THREE.ExtrudeGeometry(ea,{depth:.008,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:10});{const pa=eg.attributes.position;for(let i=0;i<pa.count;i++){const y=pa.getY(i);pa.setZ(i,pa.getZ(i)+sd2*2.4*y*y)}eg.computeVertexNormals()}const e=add(hd,eg,dkE,-.03,.075,sd2*.074);e.rotation.set(-sd2*.42,0,.22);add(hd,new THREE.SphereGeometry(1,8,6),dk,.07,.045,sd2*.035).scale.set(.012,.003,.01)}
 add(d,loft([[-.3,.1,0,.025,.025],[-.4,.045,.05,.022,.022],[-.48,.03,.12,.018,.018],[-.53,.03,.2,.008,.008]],3,8,V3(0,1,0)).geo,dfV);ao(d,0,0,1.1,.6,.45,.005);dog={body}}
    await step("wash pot over a small fire");
    flames=[];
    await step("wash pot over a small fire");
    {const pr=[[0,0],[.22,.02],[.34,.14],[.37,.3],[.32,.45],[.35,.48],[.33,.5],[0,.5]].map(p=>new THREE.Vector2(p[0],p[1]));add(ALA,new THREE.LatheGeometry(pr,22),M({color:0x1a1a1b,roughness:.6,metalness:.4}),-4.3,.2,4.6);for(let i=0;i<3;i++){const a=i*2.1;const m=add(ALA,pick(rockG),stoneM,-4.3+Math.cos(a)*.32,.1,4.6+Math.sin(a)*.32);m.scale.set(.9,.7,.9)}add(ALA,new THREE.CircleGeometry(.75,18).rotateX(-Math.PI/2),M({color:0x2a2421}),-4.3,.025,4.6,{cast:false});
 const fm=[0xffb347,0xff7a1a,0xffd060];for(let i=0;i<5;i++){const f=add(ALA,new THREE.ConeGeometry(rr(.06,.1),rr(.2,.34),7),new THREE.MeshBasicMaterial({color:fm[i%3],transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}),-4.3+rr(-.12,.12),.14,4.6+rr(-.12,.12),{cast:false,recv:false});f.userData.ph=rr(0,6);flames.push(f)}
 halo(ALA,-4.3,.3,4.6,1.8,0xff8a30,.6);alaSmoke.push([-4.3,.8,4.6,14,.5,2.4,.06,.17,0,1.4])}
    await step("wash pot over a small fire");
    fireL=new THREE.PointLight(0xff7a2a,5,7,2);
    await step("wash pot over a small fire");
    fireL.position.set(-4.3,.55,4.6);
    await step("wash pot over a small fire");
    ALA.add(fireL);
    await step("chinaberry by the yard");
    makeTree(ALA,-8.8,1.5,{trunk:2.3,r:.24,depth:3,k0:5,k:3,leaves:3200,cl:1.15,card:.82,th0:.75,up:.05,cols:['#4f7a2c','#5f8a34','#6a9438','#46702a','#7a9a3e','#3e6626']});
    await step("chinaberry by the yard");
    ao(ALA,-8.8,1.5,3,3,.45);
    await step("rail fences");
    const railM=M({map:weathT,normalMap:weathN,color:0xd8cfc0});
    await step("rail fences");
    function worm(ax,az,bx,bz){const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),n=Math.round(len/2.5),nx=-dz/len,nz=dx/len;let prev=[ax,az];for(let i=1;i<=n;i++){const t=i/n,o=(i%2?.38:-.38)*(i<n?1:0),p=[ax+dx*t+nx*o,az+dz*t+nz*o];const sx=p[0]-prev[0],sz=p[1]-prev[1],sl=Math.hypot(sx,sz),ry=Math.atan2(-sz,sx);for(let k=0;k<5;k++)add(ALA,BW(sl+.4,.1,.1),railM,(p[0]+prev[0])/2,.14+k*.24+(i%2)*.12,(p[1]+prev[1])/2,{ry:ry+rr(-.02,.02)});prev=p}}
    await step("rail fences");
    worm(6.2,10,6.2,-8.2);
    await step("rail fences");
    worm(6.2,-8.2,-16,-8.2);
    await step("mules");
    mules=[];
    await step("mules");
    function mule(x,z,ry,col,graze){const g=group(ALA,x,0,z,ry),coat=o=>fur(col,o),cmV=coat({vertexColors:true}),cm=coat({}),dk=coat({color:C(col).multiplyScalar(.42)}),mz=coat({color:0xc6ae96}),hf=M({color:0x24211d,roughness:.5}),eye=M({color:0x050403,roughness:.08,metalness:.3});
 const torso=add(g,loft([[.88,1.13,0,.02,.02],[.82,1.13,0,.15,.12],[.71,1.16,0,.27,.2],[.55,1.19,0,.33,.25],[.35,1.17,0,.35,.28],[.1,1.13,0,.37,.3,.94],[-.15,1.14,0,.36,.29],[-.38,1.19,0,.34,.27],[-.58,1.2,0,.31,.24],[-.72,1.15,0,.24,.19],[-.8,1.1,0,.12,.1],[-.84,1.08,0,.02,.02]],4,26).geo,cmV);
 for(const zs of[1,-1]){const a1=add(g,new THREE.SphereGeometry(1,22,16),cm,.5,1.2,zs*.17);a1.scale.set(.25,.34,.12);a1.rotation.z=.35;add(g,new THREE.SphereGeometry(1,22,16),cm,-.5,1.17,zs*.18).scale.set(.3,.33,.13);add(g,new THREE.SphereGeometry(1,16,12),cm,.51,.86,zs*.15).scale.set(.085,.19,.075);add(g,new THREE.SphereGeometry(1,16,12),cm,-.53,.84,zs*.15).scale.set(.1,.18,.08)}
 for(const zz of[.15,-.15]){add(g,loft([[.5,1.1,zz,.11,.1],[.52,.82,zz,.085,.075],[.53,.58,zz,.064,.057,.85],[.53,.52,zz,.05,.045,.65],[.52,.3,zz,.042,.037,.55],[.52,.16,zz,.052,.046,.5],[.54,.1,zz,.04,.036,.45],[.56,.07,zz,.042,.04,.42]],3,14).geo,cmV);
  const rest=!graze&&zz>0;add(g,loft(rest?[[-.44,1.12,zz,.16,.12],[-.48,.84,zz,.11,.085],[-.55,.64,zz,.074,.056,.85],[-.52,.55,zz,.05,.042,.65],[-.46,.34,zz,.042,.037,.55],[-.43,.2,zz,.05,.045,.5],[-.41,.14,zz,.04,.036,.45],[-.38,.11,zz,.042,.04,.42]]:[[-.44,1.12,zz,.16,.12],[-.5,.84,zz,.11,.085],[-.6,.62,zz,.074,.056,.85],[-.6,.53,zz,.05,.042,.65],[-.58,.3,zz,.042,.037,.55],[-.56,.16,zz,.052,.046,.5],[-.545,.1,zz,.04,.036,.45],[-.54,.07,zz,.042,.04,.42]],3,14).geo,cmV);
  add(g,new THREE.CylinderGeometry(.04,.054,.075,16),hf,.565,.037,zz);add(g,new THREE.CylinderGeometry(.04,.054,.075,16),hf,rest?-.365:-.535,rest?.075:.037,zz,{rz:rest?.6:0})}
 const hp=group(g,.6,1.32,0),NS_=graze?[[-.08,-.06,0,.27,.19],[.15,-.12,0,.22,.15],[.32,-.35,0,.17,.12],[.45,-.6,0,.14,.1],[.5,-.72,0,.12,.09]]:[[-.08,-.06,0,.27,.19],[.1,.18,0,.22,.15],[.25,.38,0,.17,.12],[.38,.55,0,.14,.1],[.44,.64,0,.12,.09]];
 const nk=loft(NS_,4,22);add(hp,nk.geo,cmV);
 {const st=[];for(let i=2;i<nk.ctr.length-1;i+=2){const c=nk.ctr[i],nn=nk.nrm[i],r=nk.rad[i].x*.94;st.push([c.x+nn.x*r,c.y+nn.y*r,0,.035,.02])}st[0][3]=st[0][4]=.008;st[st.length-1][3]=st[st.length-1][4]=.008;add(hp,loft(st,3,10).geo,dk)}
 const ne=NS_[NS_.length-1],head=group(hp,ne[0],ne[1],0);head.rotation.z=graze?-1.45:-1.0;
 add(head,loft([[-.11,.02,0,.02,.02],[-.07,.03,0,.12,.09],[.05,0,0,.16,.1],[.2,-.025,0,.11,.083],[.36,-.035,0,.085,.074],[.47,-.04,0,.075,.07],[.53,-.045,0,.055,.055],[.56,-.045,0,.01,.01]],4,22).geo,cmV);
 const muz=add(head,new THREE.SphereGeometry(1,20,14),mz,.48,-.045,0);muz.scale.set(.085,.075,.072);
 const ears=[];for(const sd2 of[-1,1]){add(head,new THREE.SphereGeometry(.022,12,8),eye,.02,.065,sd2*.093);const ns=add(head,new THREE.SphereGeometry(1,8,6),M({color:0x1a120e}),.548,-.02,sd2*.03);ns.scale.set(.008,.017,.011);
  const ep=[[0,0],[.03,.02],[.05,.1],[.045,.22],[.025,.33],[0,.38]].map(q=>new THREE.Vector2(q[0],q[1]));const e=add(head,new THREE.LatheGeometry(ep,12),cm,-.06,.09,sd2*.06);e.scale.z=.45;e.rotation.set(sd2*.3,0,.35);ears.push([e,sd2])}
 if(!graze){const hm=M({color:0x8a7050,roughness:1});add(head,new THREE.TorusGeometry(.1,.011,6,24),hm,.36,-.035,0,{ry:Math.PI/2});const hs=add(head,new THREE.TorusGeometry(.16,.011,6,24),hm,-.02,-.01,0,{ry:Math.PI/2});hs.rotation.x=.25}
 const tail=group(g,-.82,1.12,0);add(tail,loft([[.02,.03,0,.05,.05],[-.05,-.12,0,.045,.045],[-.08,-.3,0,.035,.035],[-.09,-.42,0,.015,.015]],3,10).geo,dk);
 const tm=M({map:tailT,alphaTest:.35,side:THREE.DoubleSide,roughness:.9});sway(tm,.25,false);for(let k=0;k<6;k++){const m=add(tail,new THREE.PlaneGeometry(.17,.62).translate(0,-.31,0),tm,-.085,-.28,0,{ry:k*Math.PI/6});m.rotation.z=rr(-.08,.08)}
 ao(g,0,0,2.4,1.1,.55,.02);mules.push({head,tail,graze,ph:rr(0,6),hp,ears,torso})}
    await step("mules");
    mule(4.3,6.4,2.7,'#5a4232',false);
    await step("mules");
    mule(-3.8,-5.8,.4,'#6b5a4a',true);
    await step("mules");
    add(ALA,new THREE.CylinderGeometry(.06,.07,1.3,7),weathM,2.9,.65,7.1);
    await step("mules");
    add(ALA,BW(1.4,.08,.08),weathM,3.5,1.2,7.1);
    await step("mules");
    lineBetween(ALA,V3(3.1,1.2,7.1),V3(3.2,1.45,5.95),.06,.01,0x8a7050);
    await step("the landowner's house across the field, lamps lit");
    {const b=group(ALA,86.6,0,-63.9,-.87),wM=M({color:0xe8e1d2}),dk=M({color:0x1a1c20}),lit=new THREE.MeshStandardMaterial({color:0x1a1008,emissive:0xffb060,emissiveIntensity:1.2});add(b,BW(14,7,9),wM,0,3.5,0);const r=new THREE.ConeGeometry(1,1,4,1);r.rotateY(Math.PI/4);r.scale(15.5/1.414,3.4,10.5/1.414);add(b,r,M({color:0x3a3a3e}),0,7+1.7,0);for(const cx of[-4.2,4.2])add(b,BW(.9,3.2,.9),M({map:brickT,normalMap:brickN}),cx,9.2,-.5);{const wp=V3(4.2,10.85,-.5).applyAxisAngle(UPV,-.87).add(V3(86.6,0,-63.9));alaSmoke.push([wp.x,wp.y,wp.z,20,2.4,5,.035,.3,0,8])}
 for(let i=0;i<6;i++)add(b,new THREE.CylinderGeometry(.26,.3,6.3,12),wM,-5+i*2,3.35,5.3);add(b,BW(12.6,.45,2.4),wM,0,6.7,5.1);add(b,BW(12.6,.3,2.6),wM,0,.15,5.1);
 for(let r2=0;r2<2;r2++)for(let c=0;c<5;c++)add(b,BW(.9,1.5,.05),rnd()<.5?lit:dk,-5+c*2.5,1.9+r2*3.1,4.52);
 for(const[x,z,s]of[[-12,2,1],[12,-1,1.1],[-9,-8,.9],[8,-9,1],[16,6,.9]])makeTree(b,x,z,{trunk:2.6*s,r:.42*s,depth:2,k0:5,k:3,leaves:380,cl:2.1*s,card:1.5,th0:.9,up:.02,l1:1.5,cols:['#2f4a22','#3a5a28','#34502a','#405e2c']})}
    await step("tree line on the horizon: a dark wall of hardwoods with pines rising out of it");
    {const N=560,tr=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.2,1,6).translate(0,.5,0),M({color:0x3a2e26,roughness:1}),N),cr=new THREE.InstancedMesh(leafBallGeo(110),leafBallM,N*4);let ci=0;
 for(let i=0;i<N;i++){const a=rr(0,Math.PI*2),d=rr(140,215),x=Math.cos(a)*d,z=Math.sin(a)*d,y=hillA(x,z)-.3,pine=rnd()<.28,h=pine?rr(13,20):rr(7,12);mtx.compose(pos.set(x,y,z),q.identity(),sc.set(1.3,h*(pine?.9:.5),1.3));tr.setMatrixAt(i,mtx);
  const nC=pine?3:4;for(let k=0;k<nC;k++){const s=pine?rr(1.6,2.6):rr(3.6,6.2);mtx.compose(pos.set(x+rr(-2.5,2.5),y+h*(pine?rr(.72,1):rr(.3,.85)),z+rr(-2.5,2.5)),q.identity(),sc.set(s,s*(pine?.5:.8),s));cr.setMatrixAt(ci,mtx);cr.setColorAt(ci++,C(pick(pine?['#2b4226','#30482a','#26391f']:['#33502a','#3e5a2c','#2e4826','#44602e'])))}}
 cr.count=ci;ALA.add(tr,cr);coreOf(ALA,cr,ci,['#2e4826','#33502a','#2b4226'])}
    await step("other sharecroppers' cabins across the land, lamps lit");
    for(const[x,z,ry]of[[-42,-54,.4],[30,-106,-.2],[-80,-24,1.1],[112,-16,-.9],[-22,-98,.2],[54,-120,.5]]){const c=group(ALA,x,0,z,ry);add(c,BW(5,2.2,4),weathM,0,1.55,0);for(const[px,pz]of[[-2.3,-1.8],[2.3,-1.8],[-2.3,1.8],[2.3,1.8]])add(c,pick(rockG),stoneM,px,.2,pz);
 const a=Math.atan2(1.2,2);for(const sg of[-1,1])add(c,tinSheet(5.6,2.5,.05),tinM,0,3.85-1.15*Math.tan(a)+.03,sg*1.15,{rx:sg*a});{const sh=new THREE.Shape();sh.moveTo(-2,0);sh.lineTo(2,0);sh.lineTo(0,1.2);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:5,bevelEnabled:false});g.rotateY(Math.PI/2);add(c,g,weathM,-2.5,2.65,0)}
 add(c,rough(BW(.7,4,.6,4,12,4),.03,4),stoneM,2.8,2,0);add(c,new THREE.PlaneGeometry(.6,.6),lampM,1,1.6,2.01,{cast:false});add(c,new THREE.PlaneGeometry(.7,1.5),lampM,-.8,1.4,2.01,{cast:false});halo(c,.1,1.6,2.6,4,0xffa850,.45);{const wp=V3(2.8,4.1,0).applyAxisAngle(UPV,ry).add(V3(x,0,z));alaSmoke.push([wp.x,wp.y,wp.z,20,1.7,4,.035,.36,0,6])}}
    await step("other sharecroppers' cabins across the land, lamps lit");
    {const b=group(ALA,64,0,-88,-.6),rm=M({map:weathT,normalMap:weathN,color:0xa04a3a});add(b,BW(8,5,11),rm,0,2.5,0);const sh=new THREE.Shape();sh.moveTo(-4.4,0);sh.lineTo(4.4,0);sh.lineTo(0,3.4);sh.closePath();add(b,new THREE.ExtrudeGeometry(sh,{depth:11.6,bevelEnabled:false}),M({color:0x4a4640}),0,5,-5.8);add(b,BW(3.2,3.6,.1),M({color:0x2a1c16}),0,1.8,5.52)}
    await step("other sharecroppers' cabins across the land, lamps lit");
    {const hl=[];for(let x=9;x<50;x+=rr(2.5,4.5))hl.push([x,-50+rr(-1.5,1.5)]);for(let z=-12;z>-60;z-=rr(2.5,4.5))hl.push([-40+rr(-1.5,1.5),z]);for(let x=-100;x<-40;x+=rr(3,5))hl.push([x,-62+rr(-2,2)]);
 const crownG=leafBallGeo(120),trM=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.2,1,7).translate(0,.5,0),barkM,hl.length),crM=new THREE.InstancedMesh(crownG,leafBallM,hl.length*3);let ci=0;
 hl.forEach(([x,z],i)=>{const h=rr(5,9);mtx.compose(pos.set(x,0,z),q.identity(),sc.set(1,h*.7,1));trM.setMatrixAt(i,mtx);for(let k=0;k<3;k++){const sz=rr(1.6,2.8)*(h/7);mtx.compose(pos.set(x+rr(-1.2,1.2),h*rr(.55,.95),z+rr(-1.2,1.2)),q.identity(),sc.set(sz,sz*.8,sz));crM.setMatrixAt(ci,mtx);crM.setColorAt(ci++,C(pick(['#3e5a2a','#4a662e','#55702e','#36502a'])))}});crM.count=ci;crM.castShadow=true;ALA.add(trM,crM);coreOf(ALA,crM,ci,['#3e5a2a','#36502a'])}
    await step("other sharecroppers' cabins across the land, lamps lit");
    for(const[x,z]of[[30,-30],[-18,-32],[44,-8]])makeTree(ALA,x,z,{trunk:2.6,r:.3,depth:2,k0:5,k:3,leaves:900,cl:1.5,card:1.0,th0:.85,up:.04,l1:1.3,cols:['#4a6a2c','#557632','#3f5f28','#5f7a34']});
    await step("quilts and washing on the line beside the cabin");
    {const lx=-5.0,a=V3(lx,2.1,-1.7),b=V3(lx,2.1,3.5);for(const z of[-1.7,3.5]){add(ALA,new THREE.CylinderGeometry(.045,.055,2.25,7),weathM,lx,1.12,z);add(ALA,BW(.55,.05,.05),weathM,lx,2.15,z)}lineBetween(ALA,a,b,.1);
 const R=-Math.PI/2;cloth(ALA,quilt(0),1.45,1.5,lx,2.06,-.85,R,false);cloth(ALA,quilt(1),1.35,1.6,lx,2.05,.75,R,false);cloth(ALA,garment('shirt','#efe7d6','#b8a888'),.7,.76,lx,2.03,2.0,R,true);cloth(ALA,garment('overalls','#4a6a96','#c9a44a'),.62,.92,lx,2.02,2.85,R,true)}
    await step("chickens");
    hens=[];
    await step("chickens");
    const featherT=(base,edge,bar)=>tex(128,128,(g,W,H)=>{g.fillStyle=base;g.fillRect(0,0,W,H);for(let y=-8,r=0;y<H+8;y+=8,r++)for(let x=(r%2)*8-8;x<W+8;x+=16){g.fillStyle=edge;g.beginPath();g.ellipse(x,y+6,8.5,6.5,0,0,Math.PI);g.fill();g.fillStyle=base;g.beginPath();g.ellipse(x,y+4.5,7.5,5.5,0,0,Math.PI);g.fill()}if(bar){g.fillStyle='rgba(25,25,25,.5)';for(let y=0;y<H;y+=9)g.fillRect(0,y,W,3.5)}speck(g,W,H,['#000000','#ffffff'],400,1,2,.08)});
    await step("chickens");
    const quillT=(()=>{const c=canvas(32,128),g=c.getContext('2d');g.fillStyle='#fff';g.beginPath();g.moveTo(16,0);g.quadraticCurveTo(30,30,26,90);g.quadraticCurveTo(16,128,6,90);g.quadraticCurveTo(2,30,16,0);g.fill();g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1.2;g.beginPath();g.moveTo(16,2);g.lineTo(16,120);g.stroke();for(let y=10;y<115;y+=5){g.strokeStyle='rgba(0,0,0,.12)';g.beginPath();g.moveTo(16,y);g.lineTo(4,y+8);g.moveTo(16,y);g.lineTo(28,y+8);g.stroke()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
    await step("chickens");
    const combS=(()=>{const sh=new THREE.Shape();sh.moveTo(-.026,0);for(const[x,y]of[[-.026,.012],[-.019,.025],[-.012,.014],[-.004,.029],[.004,.016],[.012,.027],[.019,.013],[.025,.019],[.027,0]])sh.lineTo(x,y);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:.006,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:2});g.translate(0,0,-.003);return g})();
    await step("chickens");
    function chicken(x,z,ry,o){const g=group(ALA,x,0,z,ry);if(o.roo)g.scale.setScalar(1.2);const ft=featherT(o.b,o.e,o.bar),fN=nmap(ft,2.2),fmV=M({map:ft,normalMap:fN,roughness:.85,vertexColors:true}),fm=M({map:ft,normalMap:fN,roughness:.85}),
 red=M({color:0xc8241c,roughness:.5}),yel=M({color:0xe0a830,roughness:.6}),tm=M({map:quillT,alphaTest:.5,side:THREE.DoubleSide,color:o.t,roughness:.45,metalness:.15});
 add(g,loft([[.17,.27,0,.01,.01],[.155,.27,0,.05,.045],[.12,.265,0,.095,.08],[.06,.255,0,.12,.1],[-.02,.26,0,.125,.105,.92],[-.09,.275,0,.11,.095],[-.14,.3,0,.08,.07],[-.17,.335,0,.04,.035],[-.185,.35,0,.008,.008]],4,20).geo,fmV);
 for(const sd2 of[-1,1]){const w=add(g,new THREE.SphereGeometry(1,20,12),fm,-.025,.275,sd2*.088);w.scale.set(.12,.068,.032);w.rotation.set(sd2*.12,0,-.12)}
 const n=o.roo?13:10;for(let k=0;k<n;k++){const f=k/(n-1)-.5,hh=(o.roo?.2:.15)*rr(.85,1.1),pg=new THREE.PlaneGeometry(.085,hh,2,5).translate(0,hh/2,0),pa=pg.attributes.position;for(let i=0;i<pa.count;i++){const yy=pa.getY(i)/hh;pa.setX(i,pa.getX(i)-yy*yy*.035);pa.setZ(i,Math.abs(pa.getX(i))*-.15)}pg.computeVertexNormals();const m=add(g,pg,tm,-.15,.32,f*.05);m.rotation.set(f*1.15,0,.3+Math.abs(f)*.35)}
 if(o.roo)for(let k=0;k<6;k++){const L=.36*rr(.85,1.05),pg=new THREE.PlaneGeometry(.07,L,2,8).translate(0,L/2,0),pa=pg.attributes.position;for(let i=0;i<pa.count;i++){const yy=pa.getY(i)/L;pa.setX(i,pa.getX(i)-yy*yy*.18)}pg.computeVertexNormals();const m=add(g,pg,tm,-.15,.34,(k-2.5)*.016);m.rotation.set((k-2.5)*.22,0,.45)}
 const hp=group(g,.1,.3,0);add(hp,loft([[-.03,-.03,0,.065,.058],[.01,.04,0,.055,.048],[.045,.1,0,.042,.037],[.065,.135,0,.035,.032],[.075,.15,0,.01,.01]],3,16).geo,o.roo?M({map:featherT(o.hk,'#a8641c'),vertexColors:true,roughness:.6}):fmV);
 const hd=group(hp,.07,.145,0);const sk=add(hd,new THREE.SphereGeometry(.036,16,12),fm,0,0,0);sk.scale.set(1.2,1,.9);
 add(hd,new THREE.ConeGeometry(.011,.034,10),yel,.05,-.006,0,{rz:-Math.PI/2-.3});const cb=add(hd,combS,red,-.004,.028,0);cb.scale.setScalar(o.roo?1.7:1);
 for(const sd2 of[-1,1]){const w=add(hd,new THREE.SphereGeometry(1,10,8),red,.03,-.035,sd2*.007);w.scale.set(.011,o.roo?.026:.016,.006);add(hd,new THREE.SphereGeometry(.0095,10,8),M({color:0xd08a20}),.016,.012,sd2*.029);add(hd,new THREE.SphereGeometry(.007,8,6),M({color:0x080606,roughness:.1}),.019,.012,sd2*.033);const el=add(hd,new THREE.SphereGeometry(1,8,6),M({color:o.b==='#f3efe6'?0xf4f0e8:0xd03a2a}),-.008,-.008,sd2*.031);el.scale.set(.008,.01,.004)}
 const legs=[];for(const sd2 of[-1,1]){const lg=group(g,0,.21,sd2*.035);limb(lg,[0,0,0],[.012,-.09,0],.026,.016,fm,10);limb(lg,[.012,-.085,0],[.016,-.19,0],.0075,.007,yel,6);for(const[dx,dz]of[[.05,0],[.042,.022],[.042,-.022],[-.03,0]])limb(lg,[.016,-.194,0],[.016+dx,-.205,dz],.0045,.003,yel,5);legs.push(lg)}
 ao(g,0,0,.5,.35,.45,.01);hens.push({g,h:hp,ph:rr(0,6),sp:rr(.7,1.3),legs,home:[x,z],tx:x,tz:z,mode:0,timer:rr(1,5),wp:0})}
    await step("chickens");
    chicken(1.7,6.1,.4,{b:'#8e3c1e',e:'#5e2612',t:'#1c1a18'});
    await step("chickens");
    chicken(2.5,5.2,2.2,{b:'#f3efe6',e:'#d2cbbd',t:'#f3efe6'});
    await step("chickens");
    chicken(-1.8,6.7,-1,{b:'#d4d0c8',e:'#a8a49c',t:'#cfcac2',bar:1});
    await step("chickens");
    chicken(.5,7.5,3.4,{b:'#1f1e1e',e:'#2c3a34',t:'#1a2420'});
    await step("chickens");
    chicken(-2.7,5.5,1.4,{b:'#d8a45c',e:'#b07c3c',t:'#c08c48'});
    await step("chickens");
    chicken(-.4,6.3,-2.4,{b:'#8a3418',e:'#5a2010',t:'#16221c',roo:1,hk:'#d4922e'});
    await step("grass and wildflowers");
    {const ap=[];for(let i=0;i<7000;i++){const x=rr(-45,45),z=rr(-34,42);if(((x+.5)/9.2)**2+((z-2.5)/8.2)**2<1)continue;if(x>6.3&&z<18)continue;if(x<6.5&&z<-8.6)continue;const dr=roadD(x,z);if(dr<1.55)continue;ap.push([x,z,rr(.8,1.4)*(dr<2.8?1.35:1)])}
 for(let z=-8;z<10;z+=.25)ap.push([6.2+rr(-.75,-.3),z,rr(1.1,1.7)]);for(let x=-16;x<6;x+=.25)ap.push([x,-8.2+rr(.3,.75),rr(1.1,1.7)]);
 tufts(ALA,ap,['#7a8c3c','#8a9a44','#9a9a4e','#6c7e36','#a4a056','#7e9040'],.35);
 {const cp=[];for(let i=0;i<16000;i++){const x=rr(-40,40),z=rr(-30,40);if(((x+.5)/9.6)**2+((z-2.5)/8.6)**2<1)continue;if(x>6.6&&z<18)continue;if(x<6.4&&z<-8.8)continue;if(x>-3.4&&x<3.6&&z>-2.5&&z<4.3)continue;const dr=roadD(x,z);if(dr<1.7)continue;cp.push([x,z,rr(.45,.85),rr(.3,.6)*(dr<2.7?1.25:1)])}
  for(let z=-8;z<10;z+=.22)cp.push([6.2+rr(-.7,-.2),z,rr(.5,.8),rr(.45,.7)]);for(let x=-16;x<6;x+=.22)cp.push([x,-8.2+rr(.2,.7),rr(.5,.8),rr(.45,.7)]);
  grassCards(ALA,cp,['#7a8c3c','#8a9a44','#9a9a4e','#6c7e36','#a4a056','#7e9040','#b0a058'],.25)}
 const fp=[];for(let i=0;i<1100;i++){const t=ap[(rnd()*ap.length)|0];fp.push([t[0]+rr(-.05,.05),.34*t[2],t[1]+rr(-.05,.05)])}blooms(ALA,fp,['#f2d23a','#ffffff','#b48ad8','#f08a3a','#e8506a','#f2d23a'],.035)}
    await step("fireflies");
    ffU={uT:timeU,uS:pxU};
    await step("fireflies");
    {const N=340,P=[],Ph=[];while(P.length<N*3){const x=rr(-16,18),z=rr(-9,15),y=rr(.25,2.8);if(x>-3.4&&x<3.9&&z>-2.5&&z<4.3)continue;P.push(x,y,z);Ph.push(rnd())}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('ph',new THREE.Float32BufferAttribute(Ph,1));
 const ff=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:ffU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`uniform float uT,uS;attribute float ph;varying float vA;void main(){vec3 p=position;float s=.6+fract(ph*13.7)*.8;p.x+=sin(uT*.31*s+ph*6.3)*.8+sin(uT*.73+ph*2.)*.2;p.y+=sin(uT*.47*s+ph*9.1)*.35;p.z+=cos(uT*.29*s+ph*4.7)*.8;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float b=pow(max(0.,sin(uT*(1.1+fract(ph*7.1))+ph*31.)),6.);vA=.1+b*.9;gl_PointSize=uS*(.13+b*.32)/-mv.z;}`,
  fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=(smoothstep(.3,0.,d)+pow(max(0.,1.-d),2.)*.45)*vA;gl_FragColor=vec4(vec3(.9,1.,.45)*a*2.,a);}`}));
 ff.frustumCulled=false;ALA.add(ff)}
    await step("cozy touches on the farm: woodpile and chopping block, a lantern on the porch post, a coop, a pie cooling on the sill");
    const endT=tex(64,64,(g,W,H)=>{g.fillStyle='#c8a070';g.fillRect(0,0,W,H);for(let r=4;r<32;r+=rr(2.5,4)){g.strokeStyle='rgba(110,70,30,.5)';g.lineWidth=1;g.beginPath();g.arc(32,32,r,0,7);g.stroke()}g.strokeStyle='rgba(60,30,10,.6)';g.beginPath();g.moveTo(32,32);g.lineTo(60,40);g.stroke()}),endM=M({map:endT});
    await step("cozy touches on the farm: woodpile and chopping block, a lantern on the porch post, a coop, a pie cooling on the sill");
    {const wp=group(ALA,4.5,0,2.4),L=[];for(let row=0;row<5;row++)for(let k=0;k<7-row%2;k++)L.push([(k-3+(row%2)*.5)*.17+rr(-.02,.02),.08+row*.145,rr(-.04,.04),rr(.065,.085)]);const im=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,9),[barkM,endM,endM],L.length);im.castShadow=im.receiveShadow=true;L.forEach(([x,y,z,r],ii)=>{q.setFromEuler(eul.set(Math.PI/2+rr(-.05,.05),rr(-.08,.08),rr(0,6)));mtx.compose(pos.set(x,y,z),q,sc.set(r,rr(.5,.62),r));im.setMatrixAt(ii,mtx)});wp.add(im);for(const x of[-.62,.62])add(wp,BW(.06,.85,.06),weathM,x,.42,0);ao(wp,0,0,1.6,.9,.5,.01)}
    await step("cozy touches on the farm: woodpile and chopping block, a lantern on the porch post, a coop, a pie cooling on the sill");
    {const cb=group(ALA,5.5,0,4.7);add(cb,new THREE.CylinderGeometry(.26,.3,.48,16),[barkM,endM,endM],0,.24,0);const ax=group(cb,.02,.5,0,.5);ax.rotation.z=-.35;limb(ax,[0,0,0],[0,.62,0],.018,.016,M({color:0xb08a5a,roughness:.6}),8);add(ax,BW(.16,.09,.025),M({color:0x5a5c60,metalness:.7,roughness:.4}),.05,0,0);
 const ch=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M({color:0xd8b888,roughness:1}),40);for(let ii=0;ii<40;ii++){dum.position.set(rr(-.9,.9),.005,rr(-.9,.9));dum.rotation.set(0,rr(0,6),0);dum.scale.set(rr(.03,.08),.008,rr(.02,.05));dum.updateMatrix();ch.setMatrixAt(ii,dum.matrix)}cb.add(ch);ao(cb,0,0,.9,.9,.5,.01)}
    await step("cozy touches on the farm: woodpile and chopping block, a lantern on the porch post, a coop, a pie cooling on the sill");
    {const ln=group(ALA,.95,2.02,4.06),mt=M({color:0x3a3632,metalness:.6,roughness:.5});add(ln,new THREE.CylinderGeometry(.07,.075,.04,14),mt,0,-.16,0);add(ln,new THREE.SphereGeometry(1,16,12),new THREE.MeshStandardMaterial({color:0xffe0a0,emissive:0xffb050,emissiveIntensity:2,transparent:true,opacity:.85}),0,-.06,0,{cast:false}).scale.set(.055,.09,.055);add(ln,new THREE.CylinderGeometry(.03,.06,.05,12),mt,0,.05,0);add(ln,new THREE.TorusGeometry(.06,.005,6,16,Math.PI),mt,0,.08,0);add(ln,BW(.02,.02,.06),mt,0,.13,-.03);
 lanternL=new THREE.PointLight(0xffa850,3,6,2);lanternL.position.set(.95,1.95,4.2);ALA.add(lanternL);lanternH=halo(ALA,.95,1.96,4.12,1.2,0xffb050,.6)}
    await step("cozy touches on the farm: woodpile and chopping block, a lantern on the porch post, a coop, a pie cooling on the sill");
    {const cp=group(ALA,-7.3,0,3.4,.6);for(const[x,z]of[[-.6,-.45],[.6,-.45],[-.6,.45],[.6,.45]])add(cp,BW(.07,.45,.07),weathM,x,.22,z);add(cp,BW(1.3,.75,1.0),cabBM,0,.8,0);add(cp,tinSheet(1.55,1.25,.01),tinM,0,1.27,.02,{rx:.22});add(cp,new THREE.PlaneGeometry(.3,.34),M({color:0x120c08}),.2,.7,.505,{cast:false});
 add(cp,BW(.26,.02,.9),cabBM,.2,.22,.85,{rx:-.5});for(let ii=0;ii<4;ii++)add(cp,BW(.24,.01,.02),cabBM,.2,.18+ii*.09,.62+ii*.15,{rx:-.5});ao(cp,0,0,1.8,1.4,.5,.01)}
    await step("cozy touches on the farm: woodpile and chopping block, a lantern on the porch post, a coop, a pie cooling on the sill");
    {add(cab,BW(.95,.04,.16),cabBM,1.6,1.53,2.2);add(cab,new THREE.CylinderGeometry(.13,.11,.035,20),M({color:0x8a8e92,metalness:.7,roughness:.35}),1.42,1.565,2.21);add(cab,new THREE.CylinderGeometry(.12,.12,.03,20),M({color:0xc8904a,roughness:.7}),1.42,1.59,2.21);alaSmoke.push([1.42,1.62,2.24,12,.13,.4,.1,.16,0,.15])}
    await step("more of the land: an outhouse, a cotton wagon and sacks, a scarecrow, the well, telegraph poles along the road, a lit country church");
    {const oh=group(ALA,-7.8,0,-2.4,.5);add(oh,BW(1.1,2.1,1.1),cabBM,0,1.05,0);add(oh,tinSheet(1.4,1.4,.01),tinM,0,2.2,0,{rx:.18});add(oh,BW(.75,1.8,.03),cabBM,0,.95,.57);const cs=new THREE.Shape();cs.absarc(0,0,.07,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(.03,.015,.06,0,Math.PI*2,true);cs.holes.push(hole);add(oh,new THREE.ShapeGeometry(cs,16),M({color:0x0a0806}),0,1.6,.59,{cast:false});ao(oh,0,0,1.6,1.6,.5,.01)}
    await step("more of the land: an outhouse, a cotton wagon and sacks, a scarecrow, the well, telegraph poles along the road, a lit country church");
    {const wg=group(ALA,11.4,0,6.3,.46),ir=M({color:0x2a2622,metalness:.5,roughness:.6}),wdM=M({color:0x6a5440,roughness:.9});add(wg,BW(3.2,.12,1.5),cabBM,0,.95,0);for(const z2 of[-.72,.72])add(wg,BW(3.2,.5,.05),cabBM,0,1.25,z2);for(const x2 of[-1.58,1.58])add(wg,BW(.05,.5,1.5),cabBM,x2,1.25,0);
 const wheel=(x2,z2,r)=>{const g2=group(wg,x2,r,z2);add(g2,new THREE.TorusGeometry(r,.035,8,28),wdM);add(g2,new THREE.TorusGeometry(r*1.03,.014,6,28),ir).scale.z=1.8;add(g2,new THREE.CylinderGeometry(.08,.08,.14,10).rotateX(Math.PI/2),wdM);for(let k=0;k<12;k++){const a=k/12*Math.PI*2;limb(g2,[0,0,0],[Math.cos(a)*r,Math.sin(a)*r,0],.016,.012,wdM,5)}};
 wheel(-1.1,.84,.55);wheel(-1.1,-.84,.55);wheel(1.1,.84,.42);wheel(1.1,-.84,.42);limb(wg,[1.6,.8,0],[3.6,.4,0],.04,.035,cabBM,6);
 add(wg,rough(new THREE.SphereGeometry(1,24,16),.08,2.5),M({color:0xf4f0e8,roughness:1,map:gritT}),0,1.45,0).scale.set(1.5,.5,.68);const skM=M({color:0xb8a27a,roughness:1,map:gritT});for(const[x2,z2,r2]of[[-.5,1.55,.2],[.8,1.8,-.3]])add(wg,new THREE.CapsuleGeometry(.17,1.2,6,12),skM,x2,.17,z2,{rz:Math.PI/2,ry:r2});ao(wg,0,0,4,2.4,.5,.01)}
    await step("more of the land: an outhouse, a cotton wagon and sacks, a scarecrow, the well, telegraph poles along the road, a lit country church");
    {const sw=group(ALA,19,0,-13,-.6);add(sw,new THREE.CylinderGeometry(.04,.05,2.3,7),weathM,0,1.15,0);add(sw,new THREE.CylinderGeometry(.03,.03,1.4,7),weathM,0,1.75,0,{rz:Math.PI/2});cloth(sw,garment('shirt','#5a6a8a','#c8b890'),1.3,.95,0,2.0,0,0,true);add(sw,new THREE.SphereGeometry(.17,14,10),M({color:0xc8b48a,roughness:1,map:gritT}),0,2.22,0);add(sw,new THREE.CylinderGeometry(.13,.15,.16,14),M({color:0x6a5a3a}),0,2.42,0);add(sw,new THREE.CylinderGeometry(.3,.3,.02,18),M({color:0x6a5a3a}),0,2.34,0);for(let k=0;k<10;k++)limb(sw,[rr(-.6,.6),1.72,0],[rr(-.75,.75),rr(1.5,1.62),rr(-.05,.05)],.006,.004,M({color:0xd8c070}),4)}
    await step("more of the land: an outhouse, a cotton wagon and sacks, a scarecrow, the well, telegraph poles along the road, a lit country church");
    {const wl=group(ALA,5.4,0,-.95);add(wl,rough(new THREE.CylinderGeometry(.55,.6,.75,18,4,true),.02,4),stoneM,0,.37,0);add(wl,new THREE.CircleGeometry(.5,18).rotateX(-Math.PI/2),M({color:0x050404}),0,.6,0);add(wl,new THREE.TorusGeometry(.56,.06,8,24).rotateX(Math.PI/2),stoneM,0,.76,0);for(const x2 of[-.55,.55])add(wl,BW(.08,1.3,.08),weathM,x2,1.05,0);add(wl,new THREE.CylinderGeometry(.06,.06,1.2,10),weathM,0,1.4,0,{rz:Math.PI/2});add(wl,tinSheet(1.4,.9,.01),tinM,0,1.95,.25,{rx:.5});add(wl,tinSheet(1.4,.9,.01),tinM,0,1.95,-.25,{rx:-.5});limb(wl,[.1,1.4,0],[.1,.95,0],.006,.006,M({color:0x8a7050}),4);add(wl,new THREE.CylinderGeometry(.11,.09,.18,12),M({color:0x7a6a5a,roughness:.7}),.1,.86,0);ao(wl,0,0,1.8,1.8,.5,.01)}
    await step("more of the land: an outhouse, a cotton wagon and sacks, a scarecrow, the well, telegraph poles along the road, a lit country church");
    {const tp=[];for(let t=.3;t<.98;t+=.04){const p2=curve.getPointAt(t),tg=curve.getTangentAt(t),n2=V3(-tg.z,0,tg.x).normalize();tp.push(p2.clone().addScaledVector(n2,3.6))}const pm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.08,.11,1,7).translate(0,.5,0),M({color:0x4a3a2c,roughness:1}),tp.length*2);tp.forEach((p2,i)=>{mtx.compose(pos.set(p2.x,0,p2.z),q.identity(),sc.set(1,7,1));pm.setMatrixAt(i*2,mtx);mtx.compose(pos.set(p2.x,6.6,p2.z),q.setFromEuler(eul.set(0,0,Math.PI/2)),sc.set(.7,1.6,.7));pm.setMatrixAt(i*2+1,mtx)});pm.castShadow=true;ALA.add(pm);
 const P=[];for(let i=1;i<tp.length;i++)for(const off of[-.6,.6]){const a=tp[i-1].clone().add(V3(off,6.65,0)),b=tp[i].clone().add(V3(off,6.65,0));let pv=a;for(let k=1;k<=8;k++){const t=k/8,c=new THREE.Vector3().lerpVectors(a,b,t);c.y-=.7*4*t*(1-t);P.push(pv.x,pv.y,pv.z,c.x,c.y,c.z);pv=c}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));ALA.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x2a2420,transparent:true,opacity:.75})))}
    await step("more of the land: an outhouse, a cotton wagon and sacks, a scarecrow, the well, telegraph poles along the road, a lit country church");
    {const ch=group(ALA,42,0,-118,.35),wM=M({color:0xece6da});add(ch,BW(6,4.5,10),wM,0,2.25,0);const sh=new THREE.Shape();sh.moveTo(-3.3,0);sh.lineTo(3.3,0);sh.lineTo(0,2.6);sh.closePath();add(ch,new THREE.ExtrudeGeometry(sh,{depth:10.6,bevelEnabled:false}),M({color:0x4a4644}),0,4.5,-5.3);add(ch,BW(2.2,3,2.2),wM,0,5.5,5.6);const sp=new THREE.ConeGeometry(1.7,4.5,4);sp.rotateY(Math.PI/4);add(ch,sp,M({color:0x4a4644}),0,9.25,5.6);for(const z2 of[-3,0,3])for(const sx of[-1,1])add(ch,new THREE.PlaneGeometry(.8,1.8),lampM,sx*3.01,2.4,z2,{ry:sx*Math.PI/2,cast:false});add(ch,new THREE.PlaneGeometry(1.2,2.2),lampM,0,1.1,6.71,{cast:false});halo(ch,0,2.5,7.5,7,0xffa850,.35)}
    await step("more of the land: an outhouse, a cotton wagon and sacks, a scarecrow, the well, telegraph poles along the road, a lit country church");
    alaSmokeU=smokeSystem(ALA,alaSmoke,V3(-.7,0,.35));
  }

  // =====================================================================================
  // Written for this site (readable part)
  // =====================================================================================
  const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Lighting presets ("looks") ----------
  // Colours: sky top / middle / bottom, glow around the sun, fog, hemisphere sky (hs) and ground (hg), sun colour (sc).
  // Numbers: fogD fog density, hi hemisphere strength, si sun strength, exp exposure,
  //          lamp 0..1 = house lights on, sd = direction the sunlight comes from.
  const LOOKS = {
    // Stop 1: the farm as a memory. Hazy and faded. scene.js adds a sepia filter on top.
    farmMemory:    { top: '#6a6f8c', mid: '#f0b27c', bot: '#8a5a40', glow: '#ffc488', fog: '#d6aa8a', fogD: 0.0092, hs: '#d4bcc0', hg: '#8a5a3a', hi: 1.2,  sc: '#ffb074', si: 2.3, sd: [0.83, 0.1, -0.55], exp: 1.1,  lamp: 0 },
    // Stop 3: 1957, Act I. Warm afternoon.
    act1Afternoon: { top: '#4f78b8', mid: '#f4d2a2', bot: '#8a6a50', glow: '#ffd8a0', fog: '#d8bfa0', fogD: 0.0072, hs: '#c8d4f0', hg: '#7a5a3a', hi: 1.15, sc: '#ffd49a', si: 3.4, sd: [-0.55, 0.45, 0.7], exp: 1.05, lamp: 0 },
    // Stop 4: Act II. Cooler, overcast.
    act2Overcast:  { top: '#7f8a98', mid: '#c2c6ca', bot: '#7e7c78', glow: '#d0d4d8', fog: '#aeb3b8', fogD: 0.0115, hs: '#c4ccd8', hg: '#5e5a54', hi: 1.55, sc: '#d8e0ea', si: 0.9, sd: [0.25, 0.85, 0.45], exp: 1.0,  lamp: 0 },
    // Card 4.2, Rose's view: the Act II preset, a little warmer
    act2Rose:      { top: '#8c929c', mid: '#d4c8ba', bot: '#807a72', glow: '#e4d4bd', fog: '#b9b0a6', fogD: 0.0108, hs: '#d0c9c6', hg: '#5e5850', hi: 1.55, sc: '#f2dcbc', si: 1.3, sd: [0.25, 0.85, 0.45], exp: 1.03, lamp: 0 },
    // Card 4.2, Troy's view: the Act II preset, a little colder
    act2Troy:      { top: '#74808e', mid: '#b4bcc6', bot: '#78797c', glow: '#c6d0dc', fog: '#a0a8b2', fogD: 0.0118, hs: '#b6c4d8', hg: '#585a5c', hi: 1.5,  sc: '#cddcf2', si: 0.75, sd: [0.25, 0.85, 0.45], exp: 0.98, lamp: 0 },
    // Stop 5: 1958, Cory leaves. Dusk, lights coming on (the original 1958 look).
    dusk1958:      { top: '#1e2b66', mid: '#ef9c86', bot: '#4a3a58', glow: '#ffa074', fog: '#9a7f96', fogD: 0.0082, hs: '#a4aee8', hg: '#6e4e3a', hi: 1.22, sc: '#ff9d6c', si: 2.2, sd: [-0.86, 0.1, 0.5], exp: 1.2,  lamp: 1 },
    // Stop 6: 1965, the morning of the funeral. Gray.
    grayMorning:   { top: '#8e98a4', mid: '#d4d2cc', bot: '#9e9a92', glow: '#e8e6e0', fog: '#c4c2bc', fogD: 0.0105, hs: '#d8dee8', hg: '#746c62', hi: 1.4,  sc: '#e8e8ea', si: 1.3, sd: [0.6, 0.5, 0.58], exp: 1.02, lamp: 0 }
  };
  const COLOR_KEYS = ['top', 'mid', 'bot', 'glow', 'fog', 'hs', 'hg', 'sc'];
  const NUMBER_KEYS = ['fogD', 'hi', 'si', 'exp', 'lamp'];

  function readLook(look) {
    const out = { sd: V3(...look.sd).normalize() };
    COLOR_KEYS.forEach(k => { out[k] = C(look[k]); });
    NUMBER_KEYS.forEach(k => { out[k] = look[k]; });
    return out;
  }

  // The look currently on screen, and an optional blend toward a new one
  const current = readLook(LOOKS.act1Afternoon);
  let lookBlend = null; // { from, to, start, duration } (wall-clock, so slow frames don't stretch it)

  function snapshot() {
    const out = { sd: current.sd.clone() };
    COLOR_KEYS.forEach(k => { out[k] = current[k].clone(); });
    NUMBER_KEYS.forEach(k => { out[k] = current[k]; });
    return out;
  }

  function blendLooks(a, b, t) {
    COLOR_KEYS.forEach(k => current[k].copy(a[k]).lerp(b[k], t));
    current.sd.copy(a.sd).lerp(b.sd, t).normalize();
    NUMBER_KEYS.forEach(k => { current[k] = a[k] + (b[k] - a[k]) * t; });
    applyLook();
  }

  // Push `current` into the sky shader, fog, lights and every lamp-lit material.
  // House-only objects may not exist yet (built later), so they are checked first.
  function applyLook() {
    const S = current;
    skyU.top.value.copy(S.top); skyU.mid.value.copy(S.mid); skyU.bot.value.copy(S.bot);
    skyU.glow.value.copy(S.glow); skyU.sdir.value.copy(S.sd);
    fog.color.copy(S.fog); fog.density = S.fogD;
    hemi.color.copy(S.hs); hemi.groundColor.copy(S.hg); hemi.intensity = S.hi;
    sun.color.copy(S.sc); sun.intensity = S.si;
    renderer.toneMappingExposure = S.exp;
    sun.position.copy(sun.target.position).addScaledVector(S.sd, 90);

    const lamp = S.lamp;
    litRoomM.emissiveIntensity = lamp * 1.1;
    doorM.emissiveIntensity = lamp * 1.1;
    litCurts.forEach(m => { m.emissiveIntensity = lamp * 0.45; });
    pghHalos.forEach(([sprite, opacity]) => { sprite.material.opacity = opacity * lamp; });
    if (kitchen) {
      kitchen.intensity = lamp * 8;
      street.intensity = lamp * 55;
      porchL.intensity = lamp * 6;
      hillMats.forEach(m => { m.emissiveIntensity = lamp * 1.1; });
      bulbM.color.setRGB(0.55 + 0.45 * lamp, 0.5 + 0.39 * lamp, 0.42 + 0.27 * lamp);
      lampBulbM.color.copy(bulbM.color);
      glowM.opacity = lamp;
      millGlow.material.opacity = 0.5 * lamp;
      stackM.color.copy(S.fog).multiplyScalar(0.55 + 0.25 * (1 - lamp));
      pghSmokeU.uCol.value.copy(C('#c4bcbc').lerp(S.fog, 0.22).multiplyScalar(0.9 + 0.15 * (1 - lamp)));
      pghSmokeU.uFogD.value = S.fogD;
      pghGlowU.uI.value = lamp;
      pghGlowU.uFogD.value = S.fogD;
    }
    if (alaSmokeU) {
      alaSmokeU.uCol.value.copy(C('#c8bcb4').lerp(S.fog, 0.2));
      alaSmokeU.uFogD.value = S.fogD;
    }
  }

  // Switch to a look, blending over `seconds` (0 = instant)
  function setLook(name, seconds) {
    const target = readLook(LOOKS[name]);
    if (!seconds || prefersReducedMotion) { lookBlend = null; blendLooks(target, target, 1); }
    else lookBlend = { from: snapshot(), to: target, start: performance.now(), duration: seconds * 1000 };
  }

  // The sun's shadow box follows the part of the world on screen
  function setSunFocus(x, y, z) {
    sun.target.position.set(x, y, z);
    applyLook();
  }

  // ---------- House state per stop ----------
  // The fence: posts and rails always stand. `fraction` of the boards are up (0..1).
  // Boards are in building order: left side from the house, then the front, then the right side.
  let fenceStart = 0;           // performance.now() when the fence last changed
  const BOARD_SECONDS = 0.3;    // how long one board takes to rise

  function writeBoard(i) {
    const b = boards[i];
    eul.set(b.j, b.ry, b.j * 0.6);
    q.setFromEuler(eul);
    pos.set(b.x, 0, b.z);
    sc.set(1, Math.max(b.s * b.h, 0.001), 1);
    mtx.compose(pos, q, sc);
    fence.setMatrixAt(i, mtx);
  }

  function setFenceFraction(fraction, instant) {
    const upCount = Math.round(boards.length * fraction);
    let rising = 0;
    boards.forEach((b, i) => {
      b.t = i < upCount ? 1 : 0;
      b.from = b.s;
      b.d = b.t > b.s ? (rising++) * 0.014 : 0; // new boards go up one after another (seconds of delay)
      if (instant || prefersReducedMotion) b.s = b.from = b.t;
      writeBoard(i);
    });
    fence.instanceMatrix.needsUpdate = true;
    fenceStart = performance.now();
  }

  // Grayed, sun-bleached wood for 1965
  const freshFenceColor = fenceM.color.clone();
  const freshPostColor = postM.color.clone();
  function setWeathered(on) {
    fenceM.color.copy(on ? C('#a8a49c') : freshFenceColor);
    postM.color.copy(on ? C('#7e776e') : freshPostColor);
    gate.children.forEach(m => { if (m.material) m.material.color.set(on ? '#b4aea4' : '#fff0dc'); });
  }

  // state: { fence: 0..1, gate: 'none' | 'shut' | 'ajar', lumber, coryBag, batDown, garden, weathered }
  function setHouseState(state, instant) {
    setFenceFraction(state.fence, instant);
    gate.visible = state.gate !== 'none';
    gate.rotation.y = state.gate === 'ajar' ? 0.55 : 0;
    work.visible = !!state.lumber;
    coryStuff.visible = !!state.coryBag;
    garden.visible = !!state.garden;
    batDown.visible = !!state.batDown;
    batLean.visible = !state.batDown;
    setWeathered(!!state.weathered);
  }

  // ---------- Fence signs (card 4.2) ----------
  // A hand-painted sign nailed to the fence, one per view. Built the first time one is needed.
  //   rose: inside the yard, on the left fence, low down, clear of the laundry and the tree, facing the yard ("keep people in")
  //   troy: on the street side of the front fence, facing the street ("nothing nobody want")
  const signs = {};

  function signTexture(text) {
    const c = canvas(1024, 323), g = c.getContext('2d');
    g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, 1024, 323);                     // whitewash
    for (let y = 18; y < 320; y += 34) {                                       // brush streaks
      g.strokeStyle = 'rgba(120,100,70,.10)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, y + rr(-4, 4)); g.lineTo(1024, y + rr(-4, 4)); g.stroke();
    }
    blot(g, 1024, 320, ['#b8a888', '#9a8a6e'], 18, 20, 70, 0.28);
    speck(g, 1024, 320, ['#6a5a44', '#fff8ea'], 1400, 1, 3, 0.3);
    g.strokeStyle = '#6b4f3a'; g.lineWidth = 9; g.strokeRect(14, 14, 996, 292);   // painted border
    let size = 150;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    do { g.font = '700 ' + size + 'px "Zilla Slab", Georgia, serif'; size -= 4; } while (g.measureText(text).width > 900 && size > 40);
    g.fillStyle = '#2b2520'; g.fillText(text, 512, 168);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
    return t;
  }

  function makeSign(text, x, y, z, ry) {
    const w = 2.2, h = 0.69;
    const sign = group(PGH, x, y, z, ry);
    add(sign, BW(w + 0.1, h + 0.1, 0.04), M({ map: fenceT, normalMap: fenceN, color: 0xb59e80 }), 0, 0, 0);
    add(sign, new THREE.PlaneGeometry(w, h), M({ map: signTexture(text), roughness: 0.85 }), 0, 0, 0.022, { cast: false });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {            // four nails
      add(sign, new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), ironM, sx * (w / 2 - 0.07), sy * (h / 2 - 0.06), 0.03, { rx: Math.PI / 2, cast: false });
    }
    sign.visible = false;
    return sign;
  }

  // view: 'rose' | 'troy' | null (hide both)
  function showFenceSign(view) {
    if (view && !signs.rose) {
      signs.rose = makeSign('keep people in', -6.47, 0.55, 2.6, Math.PI / 2);
      signs.troy = makeSign('nothing nobody want', -3.6, 1.0, 7.69, 0);
    }
    if (signs.rose) { signs.rose.visible = view === 'rose'; signs.troy.visible = view === 'troy'; }
  }

  // ---------- Per frame ----------
  function update(dt, t) {
    timeU.value = prefersReducedMotion ? 0 : t;

    if (lookBlend) {
      const k = Math.min(1, (performance.now() - lookBlend.start) / lookBlend.duration);
      const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      blendLooks(lookBlend.from, lookBlend.to, eased);
      if (k >= 1) lookBlend = null;
    }

    // Fence boards rising / dropping toward their target height (wall-clock timed)
    if (fence && PGH.visible) {
      const elapsed = (performance.now() - fenceStart) / 1000;
      let moved = false;
      boards.forEach((b, i) => {
        if (b.s === b.t) return;
        const k = Math.min(1, (elapsed - b.d) / BOARD_SECONDS);
        if (k <= 0) return;
        b.s = k >= 1 ? b.t : b.from + (b.t - b.from) * (1 - Math.pow(1 - k, 3));
        writeBoard(i);
        moved = true;
      });
      if (moved) fence.instanceMatrix.needsUpdate = true;
    }

    if (prefersReducedMotion) return;

    // Small life: cat, rag ball swinging, chimney smoke
    if (PGH.visible) {
      if (cat) { cat.hd.rotation.y = Math.sin(t * 0.3) * 0.25; cat.hd.rotation.z = Math.sin(t * 0.23) * 0.05; }
      if (pivot) { pivot.rotation.z = Math.sin(t * 1.25) * 0.07 + Math.sin(t * 0.53) * 0.03; pivot.rotation.x = Math.sin(t * 0.9) * 0.03; }
    }
    for (const s of smokes) {
      if (!s.parent.visible) continue;
      const u = s.userData, f = (t * u.sp + u.ph) % 1;
      s.position.set(u.x + f * u.drift, u.y + f * u.rise, u.z);
      const size = u.size + f * (u.grow || u.size * 2);
      s.scale.set(size, size, 1);
      s.material.opacity = u.op * Math.sin(f * Math.PI);
    }

    // Farm animals, lantern and fire (ported as-is)
    if (ALA.visible && mules) {
      for(const m of mules){m.tail.rotation.x=Math.sin(t*1.3+m.ph)*.35;m.tail.rotation.z=Math.sin(t*.7+m.ph)*.12;if(m.graze){m.hp.rotation.z=Math.sin(t*.6+m.ph)*.05;m.head.rotation.y=Math.sin(t*1.7+m.ph)*.12}else{m.hp.rotation.z=Math.sin(t*.4+m.ph)*.04-.02;m.head.rotation.x=Math.sin(t*.5+m.ph)*.08}for(const[e,sd2]of m.ears){const fl=Math.pow(Math.max(0,Math.sin(t*.9+m.ph+sd2)),24);e.rotation.x=sd2*(.3+fl*.5);e.rotation.z=.35+fl*.3}}
      for(const h of hens){h.timer-=dt;let wk=false;if(h.mode===1){const dx=h.tx-h.g.position.x,dz=h.tz-h.g.position.z,dd=Math.hypot(dx,dz);if(dd<.03||h.timer<0){h.mode=0;h.timer=rr(1.5,5)}else{const stp=.28*dt;h.g.position.x+=dx/dd*stp;h.g.position.z+=dz/dd*stp;let da=Math.atan2(-dz,dx)-h.g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));h.g.rotation.y+=da*Math.min(1,dt*6);wk=true;h.wp+=dt*11}}else if(h.timer<0){const a=rr(0,6.28),r=rr(.2,1.3);h.tx=h.home[0]+Math.cos(a)*r;h.tz=h.home[1]+Math.sin(a)*r;h.mode=1;h.timer=8}
        if(wk){h.legs[0].rotation.z=Math.sin(h.wp)*.45;h.legs[1].rotation.z=-Math.sin(h.wp)*.45;h.h.rotation.z=Math.sin(h.wp*2)*.08+.05;h.h.position.x=.1+Math.sin(h.wp*2)*.012}else{h.legs[0].rotation.z*=.8;h.legs[1].rotation.z*=.8;h.h.position.x=.1;const pk=Math.max(0,Math.sin(t*h.sp*2.2+h.ph));h.h.rotation.z=-Math.pow(pk,6)*1.0+Math.sin(t*.8+h.ph)*.06}}
      for(const m of mules)m.torso.scale.y=1+Math.sin(t*1.2+m.ph)*.012;if(dog)dog.body.scale.y=1+Math.sin(t*1.1)*.025;if(lanternL){const f=.85+.15*Math.sin(t*9)+.08*Math.sin(t*23);lanternL.intensity=3*f;lanternH.material.opacity=.55*f}
      for(const f of flames){const k=.75+.35*Math.sin(t*13+f.userData.ph)+.2*Math.sin(t*7.3+f.userData.ph*2);f.scale.set(1,k,1)}fireL.intensity=4.5+Math.sin(t*13)*.9+Math.sin(t*7.7)*.6;
    }
  }

  // Point sprites (smoke, fireflies, window glows) are sized in screen pixels
  function setViewport(heightPx, fovDegrees) {
    pxU.value = heightPx * renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(fovDegrees / 2)));
  }

  setLook('act1Afternoon', 0);

  return {
    farm: ALA,
    house: PGH,
    env,
    sky,
    fog,
    buildFarm,
    buildHouse,
    setLook,
    setSunFocus,
    setHouseState,
    setViewport,
    showFenceSign,
    update,
    // Where the rag ball hangs (world position), once the house is built
    get ragBall() { return ragW; }
  };
}
