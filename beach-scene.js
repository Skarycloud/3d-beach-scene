/*! 3d-beach-scene: an animated 3D beach for websites. Needs three@0.160.0 */
import * as THREE from 'three';

/**
 * @param {HTMLElement} box  element to fill; give it a width and height
 * @param {{mood?:'evening'|'day'|'night',controls?:boolean,interactive?:boolean,quality?:'auto'|'low'|'high',depthOfField?:boolean}} [options]
 */
export function createBeachScene(box,{mood='evening',controls=true,interactive=true,quality='auto',depthOfField=true}={}){
if(getComputedStyle(box).position==='static')box.style.position='relative';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), C=h=>new THREE.Color(h);
let seed=7; const rand=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+(b-a)*(seed/2147483647)};
const small=quality==='low'||(quality==='auto'&&Math.min(screen.width,screen.height)<600);

const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,small?1.4:1.6));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
const cv=renderer.domElement;
cv.style.cssText='display:block;width:100%;height:100%;touch-action:'+(interactive?'pan-y':'auto');
cv.setAttribute('role','img');cv.setAttribute('aria-label','Animated beach with palm trees and waves');
box.appendChild(cv);
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(48,1,.5,600);

const U={time:{value:0},grow:{value:0},broke:{value:[-1,-1,-1,-1,-1,-1,-1,-1]},
  top:{value:C()},hor:{value:C()},sunCol:{value:C()},sunDir:{value:V()},night:{value:0},mist:{value:.02}};

const NOISE=`
float h21(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.62,1.19,-1.19,1.62)*p+7.1;a*=.5;}return s;}
`;

/* ---------- procedural PBR textures: colour, normal and roughness maps ---------- */
function pbr(freq,stretch=1,bump=2.2){const N=256,h=new Float32Array(N*N);
 const hsh=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5453;return v-Math.floor(v)};
 const tile=(x,y,px,py)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
  const a=(m,n)=>hsh(((m%px)+px)%px,((n%py)+py)%py);
  return (a(i,j)*(1-u)+a(i+1,j)*u)*(1-v)+(a(i,j+1)*(1-u)+a(i+1,j+1)*u)*v};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0,amp=.53,f=freq;
  for(let o=0;o<4;o++){const fy=Math.max(1,Math.round(f*stretch));v+=amp*tile(x/N*f,y/N*fy,f,fy);amp*=.5;f*=2}h[y*N+x]=v}
 const col=new Uint8Array(N*N*4),nor=new Uint8Array(N*N*4),rou=new Uint8Array(N*N*4),H=(x,y)=>h[((y+N)%N)*N+(x+N)%N];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4,v=H(x,y);
  const n=new THREE.Vector3((H(x-1,y)-H(x+1,y))*bump*4,(H(x,y-1)-H(x,y+1))*bump*4,1).normalize();
  const c=Math.min(255,150+v*120+(hsh(x,y)-.5)*30);col.set([c,c,c,255],i);
  nor.set([n.x*127+128,n.y*127+128,n.z*127+128,255],i);const r=255*(1.05-v*.35);rou.set([r,r,r,255],i)}
 const tex=(d,srgb)=>{const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
 return{map:tex(col,true),normalMap:tex(nor),roughnessMap:tex(rou)}}
const stoneTex=pbr(6,1,3.2),barkTex=pbr(12,.25,2.6),sandTex=pbr(20,1,1.6);

/* ---------- sky: gradient, sun or moon, ray-marched clouds, stars ---------- */
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,
 vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 top,hor,sunCol,sunDir;uniform float time,night;varying vec3 d;${NOISE}
 vec3 stars(vec3 r,float sc,float thr,float size){vec3 p=r*sc,i=floor(p),f=fract(p)-.5;
  vec3 q=fract(i*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);vec3 h=fract((q.xxy+q.yxx)*q.zyx);
  if(h.x<thr)return vec3(0.);
  float l=smoothstep(size,0.,length(f-(h-.5)*.45));
  float tw=.75+.25*sin(time*(1.+h.y*3.)+h.z*30.);
  return mix(vec3(.65,.78,1.),vec3(1.,.82,.62),h.z)*l*tw*(.35+h.y*h.y*1.3);}
 void main(){vec3 r=normalize(d);float up=max(r.y,0.);
  vec3 c=mix(hor,top,pow(up,.5));float s=max(dot(r,sunDir),0.);
  c+=sunCol*(pow(s,8.)*.25*(1.-night)+pow(s,120.)*.6*(1.-night)+smoothstep(.9993,.9996,s)*6.*(1.-night));
  float cover=0.;vec2 p=r.xz/(r.y+.18)*vec2(1.6,2.6)+vec2(time*.012,0.);
  #define CL(q) (fbm(q)*.75+fbm((q)*3.7)*.25)
  float d=CL(p);
  if(r.y>.02)cover=smoothstep(mix(.46,.52,night),.8,d)*smoothstep(.02,.2,r.y);
  cover*=1.-night;                                          // clear, quiet night
  if(night>.5){
   float y=max(r.y,0.);
   c=mix(hor,vec3(.014,.036,.105),smoothstep(0.,.17,y));      // layered deep-blue gradient
   c=mix(c,top,smoothstep(.12,.55,y));
   // soft rounded night clouds, drifting very slowly
   vec2 q=r.xz/(y+.32)*2.3+vec2(time*.006,time*.0015);
   float dn=CL(q+fbm(q*1.9)*.55);
   float cl=smoothstep(.47,.74,dn)*smoothstep(.02,.14,y);
   float rim=clamp((dn-CL(q+fbm(q*1.9)*.55+vec2(0.,.16)))*4.+.35,0.,1.);
   float clear=smoothstep(.015,.14,y);
   c+=(stars(r,230.,.9,.2)*.22+stars(r,130.,.94,.18)*.55+stars(r,62.,.968,.14)*1.2+stars(r,30.,.98,.09)*2.3)*clear*(1.-cl);
   vec3 body=mix(vec3(.022,.034,.075),vec3(.12,.17,.29),rim*smoothstep(.5,.8,dn));
   c=mix(c,body,cl*.85);}
  float lt=clamp((d-CL(p+sunDir.xz*.18))*3.+.45,0.,1.);
  vec3 cc=hor*.7+sunCol*lt*.4+vec3(0.);
  c=mix(c,cc,cover*.8);
  gl_FragColor=vec4(c,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(400,32,16),skyMat); scene.add(sky);
const skyScene=new THREE.Scene(); skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),skyMat));
const pmrem=new THREE.PMREMGenerator(renderer);

/* ---------- lights ---------- */
const sun=new THREE.DirectionalLight(); sun.castShadow=true;
sun.shadow.mapSize.setScalar(small?1024:2048);
Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:10,far:180});
sun.shadow.radius=4.5; sun.shadow.bias=-.0004; sun.shadow.normalBias=.05; scene.add(sun);
const hemi=new THREE.HemisphereLight(); scene.add(hemi);

/* ---------- terrain: displacement plus slope masking ---------- */
const nz=(x,z)=>{const s=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5453;return v-Math.floor(v)};
 const i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
 return THREE.MathUtils.lerp(THREE.MathUtils.lerp(s(i,j),s(i+1,j),u),THREE.MathUtils.lerp(s(i,j+1),s(i+1,j+1),u),v)};
const fbm=(x,z)=>nz(x,z)*.55+nz(x*2.1,z*2.1)*.28+nz(x*4.3,z*4.3)*.17;
const height=(x,z)=>{                              // +x is land, -x is sea
 const shore=x+10+Math.sin(z*.08)*6-Math.max(0,-z-25)*.5;
 const base=THREE.MathUtils.clamp(shore*.16,-4,3);
 const hill=THREE.MathUtils.smoothstep(x,12,45)*fbm(x*.06,z*.06)*16;
 return base+hill+(fbm(x*.18,z*.18)-.5)*1.6*THREE.MathUtils.smoothstep(shore,2,12)};
const tg=new THREE.PlaneGeometry(160,160,small?180:260,small?180:260); tg.rotateX(-Math.PI/2);
for(let i=0,p=tg.attributes.position;i<p.count;i++) p.setY(i,height(p.getX(i),p.getZ(i)));
tg.computeVertexNormals();
function worldMat(opts,colorCode,roughCode){
 const m=new THREE.MeshStandardMaterial(opts);
 m.onBeforeCompile=s=>{s.uniforms.time=U.time;
  s.vertexShader='varying vec3 wP;varying vec3 wN;\n'+s.vertexShader.replace('#include <fog_vertex>',
   '#include <fog_vertex>\n wP=(modelMatrix*vec4(transformed,1.)).xyz;wN=normalize(mat3(modelMatrix)*objectNormal);');
  s.uniforms.sN={value:sandTex.normalMap};s.uniforms.rN={value:stoneTex.normalMap};s.uniforms.sC={value:sandTex.map};
  s.fragmentShader='uniform sampler2D sN,rN,sC;uniform float time;varying vec3 wP;varying vec3 wN;\n'+NOISE+s.fragmentShader
   .replace('#include <color_fragment>',colorCode)
   .replace('#include <normal_fragment_maps>',`{
     float steep=smoothstep(.1,.3,1.-wN.y);
     vec3 ts=texture2D(sN,wP.xz*.45).xyz*2.-1.,tr=texture2D(rN,(wP.xy+wP.zz)*.16).xyz*2.-1.;
     vec2 g=mix(ts.xy*.55,tr.xy*1.1,steep);
     float rip=cos((wP.x+sin(wP.z*.7)*.7)*9.)*.16*smoothstep(1.,.1,wP.y)*smoothstep(-2.,0.,wP.y); // tide ripples
     normal=normalize(normal+(viewMatrix*vec4(g.x-rip,0.,g.y,0.)).xyz);}`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+roughCode);
 };return m}
const ground=new THREE.Mesh(tg,worldMat({roughness:1},`
 float n=fbm(wP.xz*1.4),slope=1.-wN.y;
 vec3 sand=mix(vec3(.42,.28,.15),vec3(.62,.46,.26),n);
 vec3 grass=mix(vec3(.02,.06,.008),vec3(.09,.16,.022),fbm(wP.xz*.35));
 vec3 rock=mix(vec3(.07,.06,.055),vec3(.24,.2,.17),fbm(wP.xy*.9+wP.z));
 vec3 c=mix(sand,grass,smoothstep(.6,1.6,wP.y+n));
 c=mix(c,rock,smoothstep(.12,.3,slope+n*.08));
 diffuseColor.rgb=c*(.8+.4*vn(wP.xz*9.))*(.55+texture2D(sC,wP.xz*.45).r*.9);
 float ca=1.-abs(vn(wP.xz*2.2+time*.5)-vn(wP.xz*2.7-time*.42));
 diffuseColor.rgb*=1.+pow(ca,9.)*1.3*smoothstep(0.,-.25,wP.y)*smoothstep(-2.6,-.6,wP.y);`,
 `roughnessFactor=mix(.3,.95,smoothstep(-.1,.5,wP.y));`));
ground.receiveShadow=ground.castShadow=true; scene.add(ground);

/* ---------- water: Gerstner waves that shoal and calm toward the beach ---------- */
const wg=new THREE.PlaneGeometry(2,2,small?170:260,small?170:260); wg.rotateX(-Math.PI/2);
for(let i=0,p=wg.attributes.position;i<p.count;i++){const f=u=>Math.sign(u)*Math.pow(Math.abs(u),2.2)*450;
 p.setX(i,f(p.getX(i))-20);p.setZ(i,f(p.getZ(i))-5)}       // fine near the beach, coarse far away
const mirrorRT=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
const mirrorCam=new THREE.PerspectiveCamera(),mirrorMat=new THREE.Matrix4();
const water=new THREE.Mesh(wg,new THREE.MeshStandardMaterial({color:'#fff',roughness:.12,metalness:.25,transparent:true}));
water.frustumCulled=false;
water.material.onBeforeCompile=s=>{Object.assign(s.uniforms,{time:U.time,hor:U.hor,night:U.night,tM:{value:mirrorRT.texture},mM:{value:mirrorMat}});
 const DEPTH=`float depthAt(vec2 p){float sh=p.x+10.+sin(p.y*.08)*6.-max(0.,-p.y-25.)*.5;return -clamp(sh*.16,-4.,3.);}`;
 s.vertexShader=`uniform float time;varying vec3 wP;varying float crest;${DEPTH}
 vec3 off,nrm;
 void wave(vec2 p,vec2 d,float len,float amp){d=normalize(d);float k=6.2832/len,f=k*dot(d,p)-sqrt(9.8*k)*time*.8;
  off+=vec3(d.x*cos(f)*amp*.8,sin(f)*amp,d.y*cos(f)*amp*.8);
  nrm+=vec3(-d.x*k*amp*cos(f),-.8*k*amp*sin(f),-d.y*k*amp*cos(f));}
`+s.vertexShader.replace('#include <beginnormal_vertex>',`
  off=vec3(0.);nrm=vec3(0.,1.,0.);
  vec2 q=position.xz;float damp=smoothstep(.35,2.4,depthAt(q));
  float fade=1.-smoothstep(60.,220.,length(q-vec2(-13.,31.)));
  wave(q,vec2(1.,.15),17.,.17);wave(q,vec2(.8,.6),9.5,.085);wave(q,vec2(.95,-.4),5.6,.05);wave(q,vec2(.5,-.85),3.4,.026);
  off*=damp*fade;crest=off.y/.3;
  vec3 objectNormal=normalize(mix(vec3(0.,1.,0.),nrm,damp*fade));`)
 .replace('#include <begin_vertex>','vec3 transformed=position+off;')
 .replace('#include <fog_vertex>','#include <fog_vertex>\n wP=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=`uniform sampler2D tM;uniform mat4 mM;uniform float time,night;uniform vec3 hor;varying vec3 wP;varying float crest;${DEPTH}\n`+NOISE+s.fragmentShader
 .replace('#include <color_fragment>',`float dp=depthAt(wP.xz);
  vec3 shallow=vec3(.03,.33,.3),mid=vec3(.004,.13,.19),deep=vec3(.002,.035,.09);
  diffuseColor.rgb=mix(mix(shallow,mid,smoothstep(.3,2.,dp)),deep,smoothstep(1.8,4.,dp))*mix(1.,.3,night);
  float cap=smoothstep(.62,.95,crest)*smoothstep(.55,.8,fbm(wP.xz*2.6+time*.4));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7)*mix(1.,.3,night),cap);
  diffuseColor.a=max(mix(.28,.94,smoothstep(0.,2.8,dp)),cap);`)
 .replace('#include <normal_fragment_maps>',`
  vec2 p=wP.xz*.8;float e=.08;
  #define WV(q) (fbm((q)+vec2(time*.3,time*.14))+fbm((q)*2.3-vec2(time*.38,0.))*.45)
  float a=WV(p);vec2 g=vec2(WV(p+vec2(e,0.))-a,WV(p+vec2(0.,e))-a)/e;
  g/=1.+length(wP-cameraPosition)*.04;
  normal=normalize(normal+(viewMatrix*vec4(-g.x*.22,0.,-g.y*.22,0.)).xyz);`)
 .replace('#include <opaque_fragment>',`
  float fres=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
  outgoingLight+=vec3(.0,.1,.085)*max(crest,0.)*(1.-night);     // light passing through crests
  diffuseColor.a=mix(diffuseColor.a,1.,fres);
  vec4 rc=mM*vec4(wP,1.);vec3 wn=inverseTransformDirection(normal,viewMatrix);
  vec3 refl=texture2D(tM,clamp(rc.xy/rc.w+wn.xz*.06,.001,.999)).rgb;
  float amt=clamp(.03+fres*.5,0.,.55);
  outgoingLight=mix(outgoingLight,refl,amt);diffuseColor.a=max(diffuseColor.a,amt);
  #include <opaque_fragment>
  float haze=smoothstep(35.,300.,length(wP-cameraPosition));
  gl_FragColor=vec4(mix(gl_FragColor.rgb,hor,haze),mix(gl_FragColor.a,1.,haze));`)};
water.receiveShadow=true; scene.add(water);

/* ---------- procedural trees: every branch is one GPU instance ---------- */
const seg=[],leaf=[],frond=[],trees=[];
function branch(t,from,dir,len,rad,depth,birth){
 const to=from.clone().addScaledVector(dir,len),dur=len*.35;
 seg.push({p:from,d:dir,len,rad,taper:.68,birth,dur,t});
 const end=birth+dur;
 if(depth===0){for(let i=0;i<(small?22:36);i++)leaf.push({p:to.clone().add(V(rand(-1,1),rand(-.7,.8),rand(-1,1))),
   d:V(rand(-1,1),rand(-1,1),rand(-1,1)).normalize(),s:rand(.3,.55),birth:end+rand(0,.8),dur:.9,t});return}
 const kids=depth>3?2:3, spin=rand(0,6.28);
 const side=V(1,0,0).cross(dir).lengthSq()<.01?V(0,0,1).cross(dir).normalize():V(1,0,0).cross(dir).normalize();
 for(let i=0;i<kids;i++){
  const ax=side.clone().applyAxisAngle(dir,spin+i*6.28/kids+rand(-.3,.3));
  const nd=dir.clone().applyAxisAngle(ax,rand(.4,.85)).add(V(0,.18,0)).normalize();
  branch(t,to,nd,len*rand(.68,.84),rad*.64,depth-1,end+rand(0,.2))}
}
function broad(x,z,s){const t=trees.length,p=V(x,height(x,z)-.2,z);trees.push({p,h:s*3.2});
 branch(t,p,V(rand(-.08,.08),1,rand(-.08,.08)).normalize(),s*2.6,s*.34,4,rand(0,.8))}
const trunkSeg=[],nuts=[],husk=[];
function palm(x,z,h,lx){const t=trees.length,o=V(x,height(x,z)-.3,z);trees.push({p:o,h:h*.75});
 const n=46,at=u=>o.clone().add(V(lx*h*.75*u*(1.7-.7*u)*u**.1,h*u,Math.sin(u*2.6)*h*.025));
 const R=u=>.2+.28*Math.exp(-u*11)-.04*u;           // swollen bole, slim stem
 let b=rand(0,.6);
 for(let i=0;i<n;i++){const a=at(i/n),c=at((i+1)/n),d=c.clone().sub(a),len=d.length();
  trunkSeg.push({p:a,d:d.normalize(),len:len*1.03,rad:R(i/n),taper:R((i+1)/n)/R(i/n),birth:b,dur:.14,t});b+=.085}
 const top=at(1);
 for(let i=0;i<30;i++){                             // young fronds stand up, old ones hang
  const age=i/29,az=i*2.39996+rand(-.2,.2),el=1.35-age*1.6+rand(-.12,.12);
  const d=V(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el));
  frond.push({p:top.clone().add(V(0,.55-age*.6,0)),d,s:(age<.12?3.2:rand(4.4,5.4))*Math.min(1,h/9+.15),
   kind:age<.3?0:age<.9?1:2,birth:b+i*.05,dur:1.6,t})}
 for(let i=0;i<11;i++){const az=i*2.39996,r=.38+rand(0,.22);
  nuts.push({p:top.clone().add(V(Math.cos(az)*r,-.35-rand(0,.6),Math.sin(az)*r)),d:V(Math.cos(az)*.35,1,Math.sin(az)*.35).normalize(),
   s:rand(.25,.33),birth:b+1.2,dur:1,t,ripe:rand(0,1)})}
 for(let i=0;i<14;i++){const az=i*2.39996;
  husk.push({p:top.clone().add(V(0,rand(-.5,.1),0)),d:V(Math.cos(az),rand(.5,1.6),Math.sin(az)).normalize(),s:rand(.7,1.2),birth:b,dur:.8,t})}
}
broad(2,-8,1.25); broad(13,-20,1.4); broad(17,2,1.05);
palm(-3,4,11,-.55); palm(.5,8,9,-.3); palm(-2,-24,10,-.5); palm(8,-36,12,-.4); palm(6,13,6.5,-.15);

const Y=V(0,1,0);
function instanced(geo,mat,items,scaleOf){
 const m=new THREE.InstancedMesh(geo,mat,items.length),o=new THREE.Object3D(),
  a=new Float32Array(items.length*4),b=new Float32Array(items.length*4);
 items.forEach((it,i)=>{o.position.copy(it.p);o.quaternion.setFromUnitVectors(Y,it.d);o.scale.copy(scaleOf(it));o.updateMatrix();
  m.setMatrixAt(i,o.matrix);
  a.set([it.birth,it.dur,it.t,it.taper??1],i*4);
  b.set([it.p.x,it.p.y,it.p.z,trees[it.t].p.y],i*4)});
 geo.setAttribute('aG',new THREE.InstancedBufferAttribute(a,4));
 geo.setAttribute('aO',new THREE.InstancedBufferAttribute(b,4));
 m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m}
// growth, wind and destruction all run on the GPU
function animate(mesh,kind){
 const patch=s=>{Object.assign(s.uniforms,{time:U.time,grow:U.grow,broke:U.broke});
  s.vertexShader=`attribute vec4 aG,aO;uniform float time,grow,broke[8];vec4 wp;\n`+s.vertexShader
  .replace('#include <begin_vertex>',`#include <begin_vertex>
   float g=clamp((grow-aG.x)/aG.y,0.,1.);
   ${kind==='wood'?`float k=sin(position.y*23.+atan(position.z,position.x)*7.)*.07;
     transformed.xz*=mix(1.,aG.w,position.y)*(.25+.75*g)*(1.+k)*step(.001,g);transformed.y*=g;`
    :`transformed*=g*g*(3.-2.*g);`}`)
  .replace('#include <project_vertex>',`
   wp=modelMatrix*instanceMatrix*vec4(transformed,1.);
   float w=sin(time*1.6+aO.x*.7+aO.z*.5)+.5*sin(time*3.1+wp.x+wp.y);
   float hgt=max(wp.y-aO.w,0.);
   wp.x+=w*.006*hgt${kind!=='leaf'?'':'+sin(time*4.+wp.x*3.+wp.z*2.)*.04*length(position)'};
   float bt=broke[int(aG.z+.5)];
   if(bt>=0.){
    float e=max(time-bt,0.);
    float r=fract(sin(dot(aO.xyz,vec3(12.9,78.2,37.7)))*43758.5),r2=fract(r*91.7);
    float H=max(aO.y-aO.w,0.);
    float delay=r*.25;e=max(e-delay,0.);
    float fall=sqrt(2.*H/9.8);float te=min(e,fall);
    vec3 rel=wp.xyz-aO.xyz;float an=te*(2.+r*5.);
    rel.xy=mat2(cos(an),-sin(an),sin(an),cos(an))*rel.xy;
    wp.xyz=aO.xyz+rel+vec3((r-.5)*5.,0.,(r2-.5)*5.)*te;
    wp.y=max(wp.y-4.9*te*te,aO.w+.15+r2*.3);
   }
   vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`)
  .replace('#include <worldpos_vertex>','vec4 worldPosition=wp;')};
 mesh.material.onBeforeCompile=patch;
 const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
 d.onBeforeCompile=patch;mesh.customDepthMaterial=d}

const cyl=new THREE.CylinderGeometry(1,1,1,8,4,true); cyl.translate(0,.5,0);
animate(instanced(cyl,new THREE.MeshStandardMaterial({color:'#5a4030',roughness:1,...barkTex}),seg,i=>V(i.rad,i.len,i.rad)),'wood');
const lg=new THREE.PlaneGeometry(.62,1,2,2); lg.translate(0,.5,0);
for(let i=0,p=lg.attributes.position;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setX(i,x*Math.sin(Math.PI*(y*.85+.1)));p.setZ(i,Math.abs(x)*.5)}
lg.computeVertexNormals();
const leaves=instanced(lg,new THREE.MeshStandardMaterial({roughness:.55,side:THREE.DoubleSide}),leaf,i=>V(i.s,i.s,i.s));
leaf.forEach((_,i)=>leaves.setColorAt(i,C().setHSL(rand(.22,.3),rand(.5,.7),rand(.13,.27))));
animate(leaves,'leaf');
function frondGeo(bend,brown){const v=[],c=[];
 const spine=u=>V(0,u*(1-.18*bend*u*u),bend*u*u*.62);
 const tri=(a,b,d,ca,cb,cd)=>{v.push(...a.toArray(),...b.toArray(),...d.toArray());c.push(...ca.toArray(),...cb.toArray(),...cd.toArray())};
 const quad=(a,b,d,e,c1,c2)=>{tri(a,b,d,c1,c1,c2);tri(b,e,d,c1,c2,c2)};
 const stem=C(brown?'#7a5a24':'#8a8f2c');
 for(let i=0;i<14;i++){const u=i/14,w=(i+1)/14,a=spine(u),b=spine(w),r=.012*(1-u)+.0018,q=.012*(1-w)+.0018;
  for(let k=0;k<3;k++){const o=m=>V(Math.cos(m*2.094),0,Math.sin(m*2.094));
   quad(a.clone().addScaledVector(o(k),r),a.clone().addScaledVector(o(k+1),r),b.clone().addScaledVector(o(k),q),b.clone().addScaledVector(o(k+1),q),stem,stem)}}
 const N=small?44:62;
 for(let i=0;i<N;i++){const u=.1+.89*i/N,a=spine(u),tan=spine(u+.01).sub(a).normalize();
  for(const side of[-1,1]){
   const len=.29*Math.sin(Math.PI*(u*.82+.12))*rand(.82,1.08),w=.0125*rand(.8,1.2);
   const dir=V(side*.82,0,0).addScaledVector(tan,.55+u*.5).add(V(0,0,-.12+rand(-.08,.08))).normalize();
   const mid=a.clone().addScaledVector(dir,len*.55);
   const tip=a.clone().addScaledVector(dir,len*.92).add(V(0,0,len*(.28+bend*.22)+rand(0,.02)));
   const wid=tan.clone().multiplyScalar(w);
   const g1=brown?C().setHSL(.085,.6,rand(.1,.16)):C().setHSL(rand(.23,.27),rand(.55,.72),rand(.085,.14));
   const g2=brown?C().setHSL(.095,.65,.19):g1.clone().offsetHSL(-.035,0,.08);
   quad(a.clone().sub(wid.clone().multiplyScalar(.4)),a.clone().add(wid.clone().multiplyScalar(.4)),mid.clone().sub(wid),mid.clone().add(wid),g1,g1);
   tri(mid.clone().sub(wid),mid.clone().add(wid),tip,g1,g1,g2)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();return g}
[[.45,false],[1,false],[1.25,true]].forEach(([bend,brown],k)=>{
 const items=frond.filter((f,i)=>f.kind===k&&!(k===2&&i%2===0&&false));if(!items.length)return;
 const mesh=instanced(frondGeo(bend,brown),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,side:THREE.DoubleSide,
   emissive:'#050b01'}),items,i=>V(1,1,1));
 const m=new THREE.Matrix4();items.forEach((f,i)=>{const y=f.d.clone(),z=V(0,-1,0).addScaledVector(y,y.y).normalize(),x=y.clone().cross(z);
  m.makeBasis(x,y,z).scale(V(f.s,f.s,f.s)).setPosition(f.p);mesh.setMatrixAt(i,m)});
 animate(mesh,'leaf')});

// ringed trunk: each slice flares slightly at the top, leaving a leaf scar
const tk=new THREE.CylinderGeometry(1,1,1,16,5,true);tk.translate(0,.5,0);
{const p=tk.attributes.position,col=[];for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i));
 const k=(y>.7&&y<.9?1.055:y>.95?.93:1)+Math.sin(a*23)*.018;p.setXYZ(i,p.getX(i)*k,y,p.getZ(i)*k);
 const c=C(y>.95?'#5c4a37':y>.7?'#8a7359':'#7d6850');col.push(c.r,c.g,c.b)}
 tk.setAttribute('color',new THREE.Float32BufferAttribute(col,3));tk.computeVertexNormals()}
animate(instanced(tk,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,...barkTex}),trunkSeg,i=>V(i.rad,i.len,i.rad)),'wood');

const ng=new THREE.SphereGeometry(1,14,12);ng.scale(1,1.28,1);
const nm=instanced(ng,new THREE.MeshStandardMaterial({roughness:.42}),nuts,i=>V(i.s,i.s,i.s));
nuts.forEach((n,i)=>nm.setColorAt(i,C(n.ripe<.6?'#5d7a1c':n.ripe<.85?'#a08a22':'#6e4a22')));
animate(nm,'nut');
const hk=new THREE.ConeGeometry(.16,1,5,1,true);hk.translate(0,.5,0);hk.scale(1,1,.35);
animate(instanced(hk,new THREE.MeshStandardMaterial({color:'#6b4a26',roughness:1,side:THREE.DoubleSide}),husk,i=>V(i.s,i.s,i.s)),'leaf');

/* ---------- instanced grass and displaced rocks ---------- */
function scatter(n,geo,mat,ok,place){const m=new THREE.InstancedMesh(geo,mat,n),o=new THREE.Object3D();let i=0;
 for(let k=0;k<n*6&&i<n;k++){const x=rand(-18,40),z=rand(-60,26),y=height(x,z);if(!ok(x,y,z))continue;
  o.position.set(x,y,z);place(o);o.updateMatrix();m.setMatrixAt(i++,o.matrix)}
 m.count=i;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m}
// a tuft: many short curved blades, dark at the root and light at the tip
function tuftGeo(blades){const v=[],n=[],c=[],root=C('#1d3a0a');
 for(let i=0;i<blades;i++){const a=rand(0,6.28),r=Math.sqrt(rand())*.28,h=rand(.16,.42),lean=rand(.05,.26),w=rand(.014,.024),f=rand(0,6.28);
  const tip=C().setHSL(rand(.2,.27),rand(.55,.72),rand(.15,.27));
  const P=(u,s)=>[Math.cos(a)*r+Math.cos(f)*lean*u*u-Math.sin(f)*w*(1-u)*s, h*(u-.22*u*u*u), Math.sin(a)*r+Math.sin(f)*lean*u*u+Math.cos(f)*w*(1-u)*s];
  const put=(u,s)=>{v.push(...P(u,s));n.push(Math.cos(f)*.3,1,Math.sin(f)*.3);const k=root.clone().lerp(tip,Math.min(1,u*1.3));c.push(k.r,k.g,k.b)};
  for(const[u,q]of[[0,.55],[.55,1]]){put(u,-1);put(u,1);put(q,-1);if(q<1){put(u,1);put(q,1);put(q,-1)}}}
 const g=new THREE.BufferGeometry();
 [['position',v],['normal',n],['color',c]].forEach(([k,d])=>g.setAttribute(k,new THREE.Float32BufferAttribute(d,3)));return g}
const gm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide});
gm.onBeforeCompile=s=>{s.uniforms.time=U.time;
 s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n transformed.x+=sin(time*2.+instanceMatrix[3].x*.6+instanceMatrix[3].z*.4)*.22*position.y*position.y;');
 // keep both faces lit from above so the turf reads as a soft mass
 s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')};
{const N=small?9000:20000,m=new THREE.InstancedMesh(tuftGeo(small?10:14),gm,N),o=new THREE.Object3D();let i=0;
 for(let k=0;k<N*14&&i<N;k++){const x=rand(-14,38),z=rand(-52,30),y=height(x,z);
  const d=Math.hypot(x+11,z-27);
  if(y<.9+rand(0,.7)||height(x+1,z)-y>.55||rand()>Math.min(1,(20/(d+1))**1.7))continue;
  o.position.set(x,y-.03,z);o.rotation.set(0,rand(0,6.28),0);
  const sc=rand(.75,1.3)*(1+Math.max(0,d-20)*.028);o.scale.set(sc,sc*(.7+.6*nz(x*.35,z*.35)),sc);o.updateMatrix();m.setMatrixAt(i++,o.matrix)}
 m.count=i;m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}
const rg=new THREE.IcosahedronGeometry(1,4);
for(let i=0,p=rg.attributes.position,v=V();i<p.count;i++){v.fromBufferAttribute(p,i);
 v.multiplyScalar(.65+fbm(v.x*2+v.y,v.z*2-v.y)*.75+(fbm(v.x*7+v.y*3,v.z*7)-.5)*.16);p.setXYZ(i,v.x,v.y*.7,v.z)}
rg.computeVertexNormals();
{const p=rg.attributes.position,n=rg.attributes.normal,sum=new Map(),key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(a=>a.toFixed(3)).join();
 for(let i=0;i<p.count;i++){const k=key(i);if(!sum.has(k))sum.set(k,V());sum.get(k).add(V().fromBufferAttribute(n,i))}
 for(let i=0;i<p.count;i++){const a=sum.get(key(i)).clone().normalize().lerp(V().fromBufferAttribute(n,i),.35).normalize();n.setXYZ(i,a.x,a.y,a.z)}}
// random clusters: an occasional boulder with smaller stones and pebbles spilled around it
const stones=[];
const waterline=(z,h)=>{let x=-24;while(x<10&&height(x,z)<h)x+=.15;return x};
const drop=(x,z,size)=>stones.push({x,z,size});
for(const[z,big,n]of[[17,0,9],[12,1.15,16],[-1,0,5],[-13,.85,11],[-17,0,4],[-36,1,9]]){
 const x=waterline(z,rand(-.1,.55));
 if(big)drop(x,z,big);
 for(let i=0;i<n;i++){const r=rand()**1.5*4.5,a=rand(0,6.28);
  drop(x+Math.cos(a)*r*.6,z+Math.sin(a)*r,i<2&&big?rand(.3,.55):.06+rand()**2.5*.3)}}
for(let i=0;i<110;i++){const z=rand(-45,24);drop(waterline(z,rand(-.05,1)),z,.03+rand()**3*.14)}
const rocks=new THREE.InstancedMesh(rg,new THREE.MeshStandardMaterial({color:'#fff',roughness:1,...stoneTex}),stones.length),ro=new THREE.Object3D();
stones.forEach((r,i)=>{ro.position.set(r.x,height(r.x,r.z)+r.size*.12,r.z);ro.rotation.set(rand(-.6,.6),rand(0,6.28),rand(-.6,.6));
 ro.scale.set(r.size*rand(.7,1.4),r.size*rand(.6,1.1),r.size*rand(.7,1.3));ro.updateMatrix();rocks.setMatrixAt(i,ro.matrix);
 rocks.setColorAt(i,C().setHSL(rand(.05,.1),rand(.08,.22),rand(.04,.13)))});
rocks.castShadow=rocks.receiveShadow=true;rocks.frustumCulled=false;scene.add(rocks);

/* ---------- surf: waves roll in, run up the sand, then drain back ---------- */
const surf=new THREE.Mesh(tg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`varying vec3 wP;varying float h;void main(){h=position.y;vec3 p=position;p.y=max(p.y,0.)+.04;wP=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform float time;uniform vec3 hor,sunCol;uniform float night;varying vec3 wP;varying float h;${NOISE}
 void main(){
  if(h<-1.3||h>.95)discard;
  float a=0.;vec3 col=vec3(0.);
  float ph=time*.13+fbm(vec2(wP.z*.045,3.))*.9;             // sets arrive unevenly along the beach
  float k=fract(ph),amp=.4+.35*h21(vec2(floor(ph),2.));
  float up=k<.38?sin(k/.38*1.5708):pow(1.-(k-.38)/.62,1.4); // quick run-up, slow backwash
  float front=-.12+amp*up+(fbm(wP.xz*1.3+time*.2)-.5)*.14;
  float lace=fbm(wP.xz*3.2+vec2(time*.35,-time*.2));
  float wet=step(h,-.12+amp*(k<.38?up:1.))*step(front,h)*(1.-smoothstep(.38,1.,k));
  if(h<front){
   float edge=smoothstep(front-.14,front-.01,h);
   float froth=smoothstep(.42,.7,lace)*smoothstep(front-.55,front,h);
   float f=clamp(edge*(.8+lace)+froth*1.15,0.,1.);
   col=mix(hor*.55+vec3(.02,.09,.09),vec3(.92),f);a=max(.34*smoothstep(-1.,-.2,h),f);}
  else{col=vec3(.09,.06,.035);a=wet*.42;}
  float q=fract(ph+.55);                                    // the next breaker building offshore
  float crest=-1.15+q*1.05+(fbm(wP.xz*.8)-.5)*.3;
  float b=smoothstep(.13,0.,abs(h-crest))*smoothstep(.0,.3,q)*(1.-smoothstep(.75,1.,q))*smoothstep(.3,.65,lace);
  col=mix(col,vec3(.9),b);a=max(a,b*.85);
  col*=mix(vec3(1.),sunCol*.45+hor*.3,night);
  gl_FragColor=vec4(col,a);}`}));
surf.frustumCulled=false;scene.add(surf);

/* ---------- land details ---------- */
const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...o});
function add(geo,mat,x,y,z,parent=scene){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
function pole(a,b,r0,r1,mat,parent=scene){const d=b.clone().sub(a),m=add(new THREE.CylinderGeometry(r1,r0,d.length(),8),mat,0,0,0,parent);
 m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m}
function many(geo,mat,list){const m=new THREE.InstancedMesh(geo,mat,list.length),o=new THREE.Object3D();
 list.forEach((it,i)=>{o.position.copy(it.p);o.rotation.set(...it.r);o.scale.setScalar(it.s);o.updateMatrix();m.setMatrixAt(i,o.matrix);if(it.c)m.setColorAt(i,it.c)});
 m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m}

// leafy shrubs in loose groups
const bush=[];
for(const[bx,bz,br]of[[1,-2,1.1],[2.3,-3,.7],[9,8,1],[14,-9,1.3],[5,-19,1.2],[18,-4,1.5],[0,-30,1.1],[-1.5,15,.6],[11,15,.9],[22,-24,1.6],[6,1,.55]])
 for(let i=0;i<(small?90:170);i++){const a=rand(0,6.28),e=rand(0,1.5),q=br*rand(.6,1);
  const x=bx+Math.cos(a)*Math.cos(e)*q,z=bz+Math.sin(a)*Math.cos(e)*q;
  bush.push({p:V(x,height(x,z)+Math.sin(e)*q*.8,z),r:[rand(-1,1),rand(0,6.28),rand(-1,1)],s:rand(.25,.45),c:C().setHSL(rand(.24,.32),rand(.5,.7),rand(.08,.18))})}
many(lg,std('#fff',{side:THREE.DoubleSide,roughness:.6}),bush);

// wildflowers in patches
const petals=new THREE.CircleGeometry(1,5);petals.rotateX(-Math.PI/2);
const blooms=[];
for(const[fx,fz,hex]of[[-4,17,'#f4f0e6'],[0,20,'#ffcc33'],[-2,9,'#e8607a'],[3,13,'#f4f0e6'],[4,-7,'#ffcc33']])
 for(let i=0;i<60;i++){const a=rand(0,6.28),r=rand()**.8*2.2,x=fx+Math.cos(a)*r,z=fz+Math.sin(a)*r;
  if(height(x,z)>1)blooms.push({p:V(x,height(x,z)+rand(.22,.42),z),r:[rand(-.3,.3),rand(0,6),rand(-.3,.3)],s:rand(.05,.085),c:C(hex)})}
many(petals,std('#fff',{side:THREE.DoubleSide,roughness:.6}),blooms);

// fallen coconuts under the palms
const fallen=[];
for(const[px,pz]of[[-3,4],[.5,8],[6,13],[-2,-24]])for(let i=0;i<4;i++){const x=px+rand(-1.8,1.8),z=pz+rand(-1.8,1.8);
 fallen.push({p:V(x,height(x,z)+.18,z),r:[rand(0,3),rand(0,6),rand(0,3)],s:rand(.18,.25),c:C(rand()<.5?'#6e4a22':'#7d7422')})}
many(ng,std('#fff',{roughness:.6}),fallen);

// sun-bleached driftwood on the sand
const drift=std('#a8957e',{roughness:1,...barkTex});
for(const[z,len,turn]of[[13,2.6,.5],[-6,1.8,-.8]]){const x=waterline(z,.55),dir=V(Math.sin(turn),0,Math.cos(turn));
 const a=V(x,0,z).addScaledVector(dir,-len/2),b=V(x,0,z).addScaledVector(dir,len/2);
 a.y=height(a.x,a.z)+.16;b.y=height(b.x,b.z)+.12;pole(a,b,.19,.11,drift);
 const mid=a.clone().lerp(b,.6);pole(mid,mid.clone().add(V(.5,.55,.1)),.08,.02,drift)}

// shells, starfish and twigs scattered along the tide line
const shellG=new THREE.SphereGeometry(1,14,6,0,Math.PI*2,0,Math.PI/2);
{const q=shellG.attributes.position;for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),k=1+Math.abs(Math.sin(a*7))*.16;q.setXYZ(i,q.getX(i)*k,q.getY(i)*.38,q.getZ(i)*k*.8)}shellG.computeVertexNormals()}
const star=new THREE.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5,r=i%2?.38:1;star[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}
const starG=new THREE.ExtrudeGeometry(star,{depth:.12,bevelThickness:.12,bevelSize:.1,bevelSegments:2});starG.rotateX(-Math.PI/2);
const twigG=new THREE.CylinderGeometry(.04,.07,1,5);twigG.rotateZ(Math.PI/2);
function strew(geo,mat,n,lo,hi,size,cols,lift){const list=[];
 for(let i=0;i<n;i++){const z=i%3?rand(-4,24):rand(-30,24),x=waterline(z,rand(lo,hi));
  list.push({p:V(x,height(x,z)+lift,z),r:[rand(-.15,.15),rand(0,6.28),rand(-.15,.15)],s:rand(...size),c:C(cols[i%cols.length])})}
 many(geo,mat,list)}
strew(shellG,std('#fff',{roughness:.45}),130,.1,.9,[.05,.12],['#f3e3cf','#e8b9a0','#fff6ea','#c9a585'],.02);
strew(starG,std('#fff',{roughness:.8}),5,.2,.7,[.16,.26],['#d8602a','#c23b22','#e58a35'],.02);
strew(twigG,std("#fff",{...barkTex}),24,.3,1,[.3,.9],['#8a745c','#6b5642','#a18c70'],.05);

/* ---------- GPU particles: drifting pollen by day, fireflies by night ---------- */
const pg=new THREE.BufferGeometry(),pa=[];for(let i=0;i<260;i++)pa.push(rand(-14,24),rand(.5,11),rand(-40,18));
pg.setAttribute('position',new THREE.Float32BufferAttribute(pa,3));
scene.add(new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`uniform float time,night;varying float a;void main(){vec3 p=position;float k=p.x*13.+p.z*7.;
  p+=vec3(sin(time*.4+k),sin(time*.7+k*1.3)*.6,cos(time*.3+k));vec4 mv=modelViewMatrix*vec4(p,1.);
  a=mix(.25,pow(.5+.5*sin(time*2.+k),4.)*3.,night);gl_PointSize=mix(1.5,3.5,night)*40./-mv.z;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform float night;uniform vec3 sunCol;varying float a;void main(){
  float d=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(mix(sunCol*.4,vec3(.8,1.,.25),night)*d*a,d);}`})));

// fine spray thrown up where waves break
const sg=new THREE.BufferGeometry(),sa=[];for(let i=0;i<900;i++){const z=rand(-35,24);sa.push(waterline(z,rand(-.25,.05)),rand(),z)}
sg.setAttribute('position',new THREE.Float32BufferAttribute(sa,3));
const spray=new THREE.Points(sg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`uniform float time;varying float a;void main(){float k=fract(position.y*7.+time*.45);
  float burst=pow(max(0.,sin(time*.8+position.z*.35)),3.);
  vec3 p=vec3(position.x+(k-.5)*.8,.05+sin(k*3.14159)*(.15+position.y*.55)*burst,position.z+sin(position.y*40.)*.3);
  a=burst*(1.-k)*.55;vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=60./-mv.z;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform float night;varying float a;void main(){
  gl_FragColor=vec4(mix(vec3(.9),vec3(.2,.26,.4),night),a*smoothstep(.5,.1,length(gl_PointCoord-.5)));}`}));
spray.frustumCulled=false;scene.add(spray);

/* ---------- post: ray-marched mist with volumetric light ---------- */
const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4,depthTexture:new THREE.DepthTexture()});
const post=new THREE.ShaderMaterial({uniforms:{...U,tC:{value:rt.texture},tD:{value:rt.depthTexture},tS:{value:null},
  sm:{value:sun.shadow.matrix},iP:{value:new THREE.Matrix4()},cam:{value:V()}},depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`#include <packing>
 uniform sampler2D tC,tD,tS;uniform mat4 sm,iP;uniform vec3 cam,sunDir,sunCol,hor;uniform float time,mist,night;varying vec2 v;${NOISE}
 void main(){
  vec3 col=texture2D(tC,v).rgb;float z=texture2D(tD,v).r;
  vec4 w=iP*vec4(vec3(v,z)*2.-1.,1.);vec3 rd=w.xyz/w.w-cam;float dist=length(rd);rd/=dist;
  float far=min(dist,110.),dt=far/32.,t=dt*h21(gl_FragCoord.xy),T=1.;vec3 acc=vec3(0.);
  float c=max(dot(rd,sunDir),0.),phase=.25+pow(c,6.)*1.6*(1.-night);
  for(int i=0;i<32;i++){vec3 p=cam+rd*t;
   float den=mist*exp(-max(p.y,0.)*.28)*(.4+1.2*vn(p.xz*.09+vec2(time*.12,p.y*.2)));
   vec4 s=sm*vec4(p,1.);vec3 q=s.xyz/s.w;float lit=1.;
   if(all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.))))lit=step(q.z-.002,unpackRGBAToDepth(texture2D(tS,q.xy)));
   float a=1.-exp(-den*dt);acc+=T*a*(hor*.55+sunCol*phase*lit*.9);T*=1.-a;t+=dt;}
  col=col*T+acc;
  gl_FragColor=vec4(col,min(dist,500.));return;
  col*=1.-.35*pow(length(v-.5)*1.25,2.5);
  col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
  gl_FragColor=vec4(pow(col,vec3(1./2.2))+(h21(v*999.)-.5)/255.,1.);}`});
const quad=new THREE.Scene();quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),post));
const ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);

const mistRT=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
const grade=new THREE.ShaderMaterial({uniforms:{...U,tC:{value:mistRT.texture},px:{value:new THREE.Vector2()},dof:{value:1}},depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D tC;uniform vec2 px;uniform float time,night,dof;varying vec2 v;${NOISE}
 float coc(float d){return clamp(abs(1./30.-1./max(d,1.))*13.-.18,0.,1.)*dof*(d>90.?0.:1.);}   // focus on the palms
 void main(){
  vec4 base=texture2D(tC,v);float R=coc(base.a)*px.y*.004;
  vec3 col=base.rgb,glow=vec3(0.);float w=1.;
  for(int i=1;i<=28;i++){float a=float(i)*2.39996,r=sqrt(float(i)/28.);vec2 o=vec2(cos(a),sin(a))*r;
   vec4 s=texture2D(tC,v+o*R/px);
   float k=s.a<base.a-2.?coc(s.a):1.;                        // near objects don't bleed wrongly
   col+=s.rgb*k;w+=k;
   glow+=max(texture2D(tC,v+o*px.y*.03/px).rgb-1.1,0.);}     // soft highlight bloom
  col=col/w+glow/28.*.35;
  col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
  col=pow(col,vec3(1./2.2));
  float l=dot(col,vec3(.2126,.7152,.0722));
  col=mix(vec3(l),col,1.1);                                   // saturation
  col+=mix(vec3(-.018,.008,.035),vec3(.035,.012,-.03),smoothstep(.15,.85,l))*(1.-night*.6);  // teal shadows, warm light
  col=mix(col,col*col*(3.-2.*col),.22);                       // film contrast
  vec2 q=(v-.5)*vec2(1.,.9);col*=1.-smoothstep(.3,.8,length(q))*.32;
  col+=(h21(v*px+fract(time)*91.)-.5)*.022;                   // grain
  gl_FragColor=vec4(col,1.);}`});
const gradeScene=new THREE.Scene();gradeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),grade));

function resizeTargets(w,h){rt.setSize(w,h);mistRT.setSize(w,h);mirrorRT.setSize(w>>1,h>>1);grade.uniforms.px.value.set(w,h)}
const skyClip=[new THREE.Plane(V(0,1,0),.02)];
function drawFrame(){
 // 1. mirrored view for the reflections
 camera.getWorldDirection(mirrorCam.userData.d||=V());const d=mirrorCam.userData.d;
 mirrorCam.position.set(camera.position.x,-camera.position.y,camera.position.z);
 mirrorCam.lookAt(mirrorCam.position.x+d.x,mirrorCam.position.y-d.y,mirrorCam.position.z+d.z);
 mirrorCam.projectionMatrix.copy(camera.projectionMatrix);mirrorCam.updateMatrixWorld();
 mirrorMat.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
 const hidden=[water,surf,spray];hidden.forEach(o=>o.visible=false);
 renderer.clippingPlanes=skyClip;renderer.setRenderTarget(mirrorRT);renderer.render(scene,mirrorCam);
 renderer.clippingPlanes=[];hidden.forEach(o=>o.visible=true);
 // 2. main view, 3. ray-marched mist, 4. lens and colour
 renderer.setRenderTarget(rt);renderer.render(scene,camera);
 post.uniforms.tS.value=sun.shadow.map.texture;post.uniforms.cam.value.copy(camera.position);
 post.uniforms.iP.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
 renderer.setRenderTarget(mistRT);renderer.render(quad,ortho);
 renderer.setRenderTarget(null);renderer.render(gradeScene,ortho)}

/* ---------- moods ---------- */
const MOODS=[
 {top:'#24356b',hor:'#e08a5a',sun:'#ffb066',dir:[-.35,.2,-.92],int:2.7,amb:.7,mist:.01,night:0},
 {top:'#2d6fc4',hor:'#a9cbe0',sun:'#fff0d4',dir:[-.4,.7,-.35],int:3.2,amb:.9,mist:.006,night:0},
 {top:'#040818',hor:'#36527a',sun:'#9db9ff',dir:[-.2,.32,-.93],int:.14,amb:1.35,mist:.0018,night:1}];
function setMood(i){const m=MOODS[i];U.top.value.set(m.top);U.hor.value.set(m.hor);U.sunCol.value.set(m.sun);
 U.sunDir.value.set(...(m.night&&innerWidth<innerHeight?m.dir:m.dir)).normalize();U.night.value=m.night;U.mist.value=m.mist;
 sun.color.set(m.sun);sun.intensity=m.int;water.material.roughness=m.night?.4:.1;sun.position.copy(U.sunDir.value).multiplyScalar(90);
 hemi.color.set(m.hor);hemi.groundColor.set('#2a2015');hemi.intensity=m.amb;
 scene.environment?.dispose();scene.environment=pmrem.fromScene(skyScene).texture;   // image-based lighting
 mark(i)}

/* ---------- camera, input, loop ---------- */
let aim=0,look=0;
function resize(){const w=box.clientWidth||1,h=box.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;
 camera.fov=w<h?62:46;camera.updateProjectionMatrix();
 const s=renderer.getDrawingBufferSize(new THREE.Vector2());resizeTargets(s.x,s.y)}
const sizer=new ResizeObserver(resize);sizer.observe(box);resize();

const stop=new AbortController(),on=(el,type,fn)=>el.addEventListener(type,fn,{signal:stop.signal});
if(interactive){let down=null;
 on(cv,'pointerdown',e=>down=[e.clientX,aim]);
 on(window,'pointermove',e=>{if(down)aim=THREE.MathUtils.clamp(down[1]+(e.clientX-down[0])*.003,-.5,.5)});
 on(window,'pointercancel',()=>down=null);
 on(window,'pointerup',e=>{
  if(down&&Math.abs(e.clientX-down[0])<6&&e.target===cv){
   const r=cv.getBoundingClientRect();let best=-1,bd=90;
   trees.forEach((t,i)=>{const p=t.p.clone().add(V(0,t.h,0)).project(camera);
    const d=Math.hypot((p.x+1)/2*r.width-(e.clientX-r.left),(1-p.y)/2*r.height-(e.clientY-r.top));if(p.z<1&&d<bd){bd=d;best=i}});
   if(best>=0&&U.broke.value[best]<0)U.broke.value[best]=U.time.value}
  down=null})}

const names=['evening','day','night'];
let buttons=[],bar=null;
function mark(i){buttons.forEach((b,k)=>{const sel=k===i;b.setAttribute('aria-pressed',sel);
 b.style.background=sel?'#fff':'#0b0f1799';b.style.color=sel?'#111':'#fff'})}
if(controls){bar=document.createElement('div');
 bar.style.cssText='position:absolute;left:0;right:0;bottom:14px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap';
 const make=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;
  b.style.cssText='border:1px solid #ffffff30;background:#0b0f1799;color:#fff;border-radius:99px;padding:8px 14px;font:13px system-ui;cursor:pointer';
  b.onclick=fn;bar.appendChild(b);return b};
 buttons=['Evening','Day','Night'].map((l,i)=>make(l,()=>setMood(i)));box.appendChild(bar)}

const set=name=>setMood(Math.max(0,names.indexOf(name)));
set(mood);
grade.uniforms.dof.value=depthOfField?1:0;
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;if(still)U.grow.value=30;
let last=0;
function render(ms){const dt=Math.max(0,Math.min((ms-last)/1000,.05));last=ms;
 U.time.value+=still?0:dt;U.grow.value+=dt*1.25;look+=(aim-look)*.08;
 camera.position.set(-13+look*10,6.2,31);camera.lookAt(-1+look*30,6,-12);camera.updateMatrixWorld();
 drawFrame()}
// only draw while the scene is on screen
const seen=new IntersectionObserver(([e])=>renderer.setAnimationLoop(e.isIntersecting?render:null));seen.observe(box);

return{
 setMood:set,
 destroy(){renderer.setAnimationLoop(null);stop.abort();sizer.disconnect();seen.disconnect();
  [scene,quad,gradeScene].forEach(root=>root.traverse(o=>{o.geometry?.dispose();
   [].concat(o.material||[]).forEach(m=>{m.map?.dispose();m.dispose()});o.customDepthMaterial?.dispose()}));
  scene.environment?.dispose();skyScene.children[0].geometry.dispose();
  mirrorRT.dispose();mistRT.dispose();[stoneTex,barkTex,sandTex].forEach(t=>Object.values(t).forEach(x=>x.dispose()));rt.depthTexture.dispose();rt.dispose();pmrem.dispose();sun.shadow.map?.dispose();
  renderer.dispose();renderer.forceContextLoss();cv.remove();bar?.remove()}
};
}
