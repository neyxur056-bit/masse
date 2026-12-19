/* Corps anatomique 3D : fibres, faisceaux en couleurs, vue rayon X avec squelette, caméra qui vient sur le muscle.
   Modèle : BodyParts3D © DBCLS (CC BY-SA 2.1 JP) et Z-Anatomy (CC BY-SA 4.0), via BodyExplorer. */
import * as THREE from './three.module.min.js';
import {GLTFLoader} from './GLTFLoader.js';
import {OrbitControls} from './OrbitControls.js';
import {MeshoptDecoder} from './meshopt_decoder.module.js';

/* familles de muscles divisés en plusieurs parties : chaque partie a son nom et sa couleur */
const FAM=[
 {f:'Grand pectoral',re:/pectoralis major/,parts:[[/clavicular part/,'Pecs haut','faisceau claviculaire','#b06cff'],[/sternocostal part/,'Pecs milieu','faisceau sterno-costal','#3aa0ff'],[/abdominal part/,'Pecs bas','faisceau abdominal','#2ee6a0']]},
 {f:'Deltoïde',re:/deltoid/,parts:[[/clavicular part/,'Épaule avant','deltoïde antérieur','#ff9f0a'],[/acromial part/,'Épaule côté','deltoïde moyen','#ff375f'],[/spinal part/,'Épaule arrière','deltoïde postérieur','#bf5af2']]},
 {f:'Triceps',re:/triceps brachii/,parts:[[/long head/,'Triceps long','longue portion','#ff453a'],[/lateral head/,'Triceps latéral','vaste latéral','#ff9f0a'],[/medial head/,'Triceps médial','vaste médial','#ffd60a']]},
 {f:'Biceps',re:/biceps brachii/,parts:[[/long head/,'Biceps long','longue portion (extérieur)','#ff453a'],[/short head/,'Biceps court','courte portion (intérieur)','#ff9f0a']]},
 {f:'Bras',re:/(left|right) brachialis$|brachioradialis/,parts:[[/brachioradialis/,'Brachio-radial','avant-bras côté pouce','#64d2ff'],[/brachialis/,'Brachial','sous le biceps','#30d158']]},
 {f:'Trapèze',re:/trapezius/,parts:[[/descending part/,'Trapèze haut','faisceau supérieur','#ff9f0a'],[/transverse part/,'Trapèze milieu','faisceau moyen','#ff375f'],[/ascending part/,'Trapèze bas','faisceau inférieur','#bf5af2']]},
 {f:'Dos',re:/latissimus dorsi|teres major|teres minor|infraspinatus|rhomboid/,parts:[[/latissimus dorsi/,'Grand dorsal','latissimus dorsi','#ff453a'],[/teres major/,'Grand rond','teres major','#ff9f0a'],[/rhomboid/,'Rhomboïdes','entre les omoplates','#5ac8fa'],[/infraspinatus/,'Sous-épineux','coiffe des rotateurs','#30d158'],[/teres minor/,'Petit rond','coiffe des rotateurs','#ffd60a']]},
 {f:'Lombaires',re:/iliocostalis|longissimus thoracis|spinalis thoracis/,parts:[[/./,'Lombaires','érecteurs du rachis','#ff9f0a']]},
 {f:'Abdos',re:/rectus abdominis|external oblique/,parts:[[/rectus abdominis/,'Abdos','grand droit','#ff453a'],[/external oblique/,'Obliques','oblique externe','#ff9f0a']]},
 {f:'Fessiers',re:/gluteus (maximus|medius)/,parts:[[/maximus/,'Grand fessier','gluteus maximus','#ff453a'],[/medius/,'Moyen fessier','gluteus medius','#ff9f0a']]},
 {f:'Quadriceps',re:/rectus femoris|vastus/,parts:[[/rectus femoris/,'Droit fémoral','milieu de la cuisse','#ff453a'],[/vastus lateralis/,'Vaste latéral','extérieur de la cuisse','#ff9f0a'],[/vastus medialis/,'Vaste médial','goutte au-dessus du genou','#ffd60a'],[/vastus intermedius/,'Vaste intermédiaire','sous le droit fémoral','#bf5af2']]},
 {f:'Ischios',re:/biceps femoris|semitendinosus|semimembranosus/,parts:[[/biceps femoris/,'Biceps fémoral','ischio extérieur','#ff453a'],[/semitendinosus/,'Semi-tendineux','ischio intérieur','#ff9f0a'],[/semimembranosus/,'Semi-membraneux','ischio profond','#ffd60a']]},
 {f:'Mollets',re:/gastrocnemius|soleus/,parts:[[/medial head of .* gastrocnemius/,'Jumeau interne','gastrocnémien médial','#ff453a'],[/lateral head of .* gastrocnemius/,'Jumeau externe','gastrocnémien latéral','#ff9f0a'],[/soleus/,'Soléaire','sous les jumeaux','#ffd60a']]},
 {f:'Adducteurs',re:/adductor (magnus|longus|brevis)|gracilis/,parts:[[/./,'Adducteurs','intérieur de la cuisse','#5ac8fa']]},
 {f:'Avant-bras',re:/flexor carpi|palmaris longus|extensor carpi/,parts:[[/flexor|palmaris/,'Fléchisseurs','avant-bras intérieur','#64d2ff'],[/extensor/,'Extenseurs','avant-bras extérieur','#5ac8fa']]}];
function partOf(n){for(const F of FAM){if(!F.re.test(n))continue;for(const[r,s,l,c]of F.parts)if(r.test(n))return{fam:F.f,name:s,lat:l,col:c};}return null}
const nm=o=>(o.name||'').toLowerCase().replace(/_/g,' ');

/* fibres : faisceaux + fibrilles en relief (bump), tendons nacrés aux extrémités, calculés pour chaque muscle */
function axisOf(g){const p=g.attributes.position,n=p.count,st=Math.max(1,Math.floor(n/600));let m=[0,0,0],k=0;for(let i=0;i<n;i+=st){m[0]+=p.getX(i);m[1]+=p.getY(i);m[2]+=p.getZ(i);k++}m=m.map(v=>v/k);
 const C=[[0,0,0],[0,0,0],[0,0,0]];for(let i=0;i<n;i+=st){const d=[p.getX(i)-m[0],p.getY(i)-m[1],p.getZ(i)-m[2]];for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=d[a]*d[b]/k}
 const pw=(M,v)=>{let l=0;for(let it=0;it<40;it++){const w=[0,1,2].map(a=>M[a][0]*v[0]+M[a][1]*v[1]+M[a][2]*v[2]);l=Math.hypot(...w)||1e-9;v=w.map(x=>x/l)}return[v,l]};
 const[v1,l1]=pw(C,[.3,.9,.2]);const D=C.map((r,a)=>r.map((x,b)=>x-l1*v1[a]*v1[b]));let[v2,l2]=pw(D,[.7,-.2,.6]);
 const A=new THREE.Vector3(...v1).normalize();const u=new THREE.Vector3(...v2);u.sub(A.clone().multiplyScalar(u.dot(A))).normalize();const nn=A.clone().cross(u).normalize();
 let l3=0;for(let i=0;i<n;i+=st){const d=(p.getX(i)-m[0])*nn.x+(p.getY(i)-m[1])*nn.y+(p.getZ(i)-m[2])*nn.z;l3+=d*d/k}
 let lo=1e9,hi=-1e9;for(let i=0;i<n;i+=st){const s=(p.getX(i)-m[0])*A.x+(p.getY(i)-m[1])*A.y+(p.getZ(i)-m[2])*A.z;lo=Math.min(lo,s);hi=Math.max(hi,s)}
 const c=(lo+hi)/2,cyl=l3/Math.max(l2,1e-9)>.38;
 return{A,u,n:nn,m:new THREE.Vector3(m[0]+A.x*c,m[1]+A.y*c,m[2]+A.z*c),L:Math.max((hi-lo)/2,1e-6),wd:Math.max(4*Math.sqrt(l2),1e-6),r:Math.sqrt(l2+l3),cyl}}
const GLSL_N='float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}';
function fiberMat(opts,ax,density,amp=1,tendon=1){const m=new THREE.MeshStandardMaterial(opts);const R=ax.r;const F=ax.cyl?2*Math.round(density*Math.PI*R/ax.wd*.5)/(R*6.2832)*6.2832:6.2832*density/ax.wd;
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uAx:{value:ax.A},uU:{value:ax.u},uN:{value:ax.n},uM:{value:ax.m},uL:{value:ax.L},uF:{value:F},uS:{value:ax.s||1},uAmp:{value:amp},uTd:{value:tendon},uCyl:{value:ax.cyl?1:0},uR:{value:R}});
 sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;');
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;uniform vec3 uAx;uniform vec3 uU;uniform vec3 uN;uniform vec3 uM;uniform float uL;uniform float uF;uniform float uS;uniform float uAmp;uniform float uTd;uniform float uCyl;uniform float uR;\n'+GLSL_N)
 .replace('#include <color_fragment>',`#include <color_fragment>
 vec3 q=vOP-uM;float sa=dot(q,uAx)/uL;float qu=dot(q,uU),qn=dot(q,uN);float tt=uCyl>.5?atan(qn,qu)*uR:qu;
 float qs=(qu+qn)*uF*.06;float ph=tt*uF+sin(sa*2.6+qs*.7)*1.2+vn(vec2(sa*3.,qs))*1.1;
 float fw=fwidth(ph);float o1=(1.-smoothstep(.45,1.5,fw))*uAmp;float o2=(1.-smoothstep(.45,1.5,fw*4.))*uAmp;
 float h1=1.-pow(1.-abs(sin(ph*.5)),3.);float nz=vn(vec2(sa*26.,qs*6.));float h2=abs(sin(ph*4.+nz*2.2));
 float hF=h1*o1*.7+h2*o2*.3;float td=smoothstep(.80,.985,abs(sa))*uTd;
 diffuseColor.rgb*=mix(1.,.6+.4*h1,o1)*mix(1.,.84+.16*h2,o2)*(.94+.12*vn(vec2(sa*6.,qs*.8)));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.89,.83),td*.85);`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.26,td)*(1.-.18*h2*o2);')
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {float hw=hF*(1.-td)*.9*uS/uF;vec2 dH=vec2(dFdx(hw),dFdy(hw));vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1)*faceDirection;normal=normalize(abs(det)*normal-sign(det)*(dH.x*R1+dH.y*R2));}`)
 .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=(.55+.45*h1)*(1.-td*.7);')};
 m.customProgramCacheKey=()=>'fib3';return m}
const boneSolid=new THREE.MeshStandardMaterial({color:0xe6dccb,roughness:.48,metalness:0});
/* yeux : sclère, iris, pupille, cornée brillante */
function eyeTex(){const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.fillStyle='#efe9e4';g.fillRect(0,0,512,256);
 g.strokeStyle='rgba(190,70,70,.25)';g.lineWidth=1;for(let i=0;i<26;i++){g.beginPath();let x=Math.random()*512,y=Math.random()*256;g.moveTo(x,y);for(let k=0;k<5;k++){x+=(Math.random()-.5)*40;y+=(Math.random()-.5)*20;g.lineTo(x,y)}g.stroke()}
 const cx=128,cy=128,r=44;const gr=g.createRadialGradient(cx,cy,6,cx,cy,r);gr.addColorStop(0,'#2b1608');gr.addColorStop(.35,'#5a3214');gr.addColorStop(.8,'#3a200c');gr.addColorStop(1,'#120804');g.fillStyle=gr;g.beginPath();g.arc(cx,cy,r,0,7);g.fill();
 g.strokeStyle='rgba(160,110,60,.35)';for(let a=0;a<6.28;a+=.09){g.beginPath();g.moveTo(cx+Math.cos(a)*16,cy+Math.sin(a)*16);g.lineTo(cx+Math.cos(a)*(r-4),cy+Math.sin(a)*(r-4));g.stroke()}
 g.fillStyle='#050505';g.beginPath();g.arc(cx,cy,15,0,7);g.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
/* matériau rayon X : verre bleu-vert, bords lumineux */
const xrayMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.FrontSide,uniforms:{c:{value:new THREE.Color(0x46ffd0)}},
 vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
 fragmentShader:'uniform vec3 c;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-abs(dot(vN,vV)),2.2);gl_FragColor=vec4(c*(.25+f*1.4),.035+f*.38);}'});
const boneMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new THREE.Color(0xdffcf0)}},
 vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
 fragmentShader:'uniform vec3 c;varying vec3 vN;varying vec3 vV;void main(){float d=abs(dot(vN,vV));float f=pow(1.-d,1.6);gl_FragColor=vec4(c*(.35+f*.9),.10+f*.42);}'});

let S=null;
export async function show(wrap,job,opts={}){
 if(S)S.dispose();
 const cv=document.createElement('canvas');cv.className='a3c';wrap.appendChild(cv);const lab=document.createElement('div');lab.className='a3lab';wrap.appendChild(lab);
 const W=()=>wrap.clientWidth,H=()=>wrap.clientHeight;
 const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'});r.setClearColor(0x000000,0);
 r.setPixelRatio(Math.min(2,window.devicePixelRatio||1));r.setSize(W(),H(),false);r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.08;
 const scene=new THREE.Scene();const cam=new THREE.PerspectiveCamera(28,W()/H(),10,50000);
 scene.add(new THREE.HemisphereLight(0xe8fff6,0x0b1a16,.6));
 const key=new THREE.DirectionalLight(0xffffff,3.0),rim=new THREE.DirectionalLight(0x5effc8,1.8),fill=new THREE.DirectionalLight(0xffe6d8,.55);cam.add(key,rim,fill);key.position.set(-1.2,1.4,1);rim.position.set(1.6,.7,-1.3);fill.position.set(1.4,0,.6);scene.add(cam);
 const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.dampingFactor=.08;ctl.enablePan=false;ctl.rotateSpeed=.7;ctl.zoomSpeed=.9;
 let raf=0,alive=true,anim=null;
 S={dispose(){alive=false;cancelAnimationFrame(raf);ctl.dispose();r.dispose();cv.remove();lab.remove();S=null}};
 const load=u=>new Promise((res,rej)=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);l.load(u,res,undefined,rej)});
 let gltf;try{gltf=await load(opts.src||'3d/anat.glb')}catch(e){S&&S.dispose();throw e}
 if(!alive)return;
 const root=gltf.scene;root.rotation.x=-Math.PI/2;scene.add(root);root.updateMatrixWorld(true);
 const rp=job.P.map(s=>new RegExp(s)),rs=job.S.map(s=>new RegExp(s));
 /* familles concernées : on colore toutes leurs parties, celles qui ne travaillent pas restent discrètes */
 const fams=new Set();root.traverse(o=>{if(!o.isMesh)return;const n=nm(o);if(rp.some(x=>x.test(n))||rs.some(x=>x.test(n))){const p=partOf(n);if(p)fams.add(p.fam)}});
 const parts={},hiMeshes=[],priMeshes=[],others=[];
 root.traverse(o=>{if(!o.isMesh)return;const n=nm(o);const ax=axisOf(o.geometry);ax.s=o.matrixWorld.getMaxScaleOnAxis();const p=partOf(n);const isP=rp.some(x=>x.test(n)),isS=!isP&&rs.some(x=>x.test(n));
  let st=isP?2:isS?1:(p&&fams.has(p.fam)?0:-1);
  if(st>=0&&p){const c=new THREE.Color(p.col);const em=c.clone().multiplyScalar(st===2?.35:st===1?.14:.04);
   o.material=fiberMat({color:st===0?c.clone().lerp(new THREE.Color(0x9a9aa0),.62):c,roughness:.42,emissive:em,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3},ax,20);
   o.userData.st=st;hiMeshes.push(o);if(st===2)priMeshes.push(o);const key=p.name;(parts[key]=parts[key]||{...p,st,meshes:[]}).meshes.push(o);parts[key].st=Math.max(parts[key].st,st)}
  else{o.userData.solid=fiberMat({color:0xc4bfb9,roughness:.58},ax,18,.8);o.material=o.userData.solid;others.push(o)}});
 /* squelette pour la vue rayon X */
 let xr=false,skel=null;load(opts.skel||'3d/skel.glb').then(g=>{if(!alive)return;skel=g.scene;skel.rotation.x=-Math.PI/2;skel.traverse(o=>{if(o.isMesh){o.material=xr?boneMat:boneSolid;o.renderOrder=xr?1:0}});scene.add(skel)}).catch(()=>{});
 const eyes=[];{const et=eyeTex();const em=new THREE.MeshPhysicalMaterial({map:et,roughness:.35,clearcoat:1,clearcoatRoughness:.05});
  root.traverse(o=>{if(!o.isMesh||!/orbital part of orbicularis oculi/.test(nm(o)))return;const bx=new THREE.Box3().setFromObject(o),c=bx.getCenter(new THREE.Vector3());
   const e=new THREE.Mesh(new THREE.SphereGeometry(11.5,40,24),em);e.position.set(c.x,c.y+1,bx.max.z-21);e.rotation.y=(c.x>0?.06:-.06);scene.add(e);eyes.push(e)})}
 function setX(on){xr=on;others.forEach(o=>{o.material=on?xrayMat:o.userData.solid;o.renderOrder=on?2:0});hiMeshes.forEach(o=>{if(o.userData.st===0)o.visible=!on});if(skel)skel.traverse(o=>{if(o.isMesh){o.material=on?boneMat:boneSolid;o.renderOrder=on?1:0}});eyes.forEach(e=>e.visible=!on);wrap.classList.toggle('xr',on)}
 const body=new THREE.Box3().setFromObject(root),bc=body.getCenter(new THREE.Vector3()),bs=body.getSize(new THREE.Vector3());
 const hb=new THREE.Box3();(priMeshes.length?priMeshes:hiMeshes).forEach(o=>hb.expandByObject(o));const hc=hb.getCenter(new THREE.Vector3()),hs=hb.getSize(new THREE.Vector3());
 const dirOf=v=>new THREE.Vector3(v==='back'?.4:-.4,.12,v==='back'?-1:1).normalize();
 const fitDist=(size,asp)=>{const s=Math.max(size.y*1.3,size.x*1.25/asp,size.z,230);return s/(2*Math.tan(THREE.MathUtils.degToRad(14)))};
 const wide={t:bc.clone(),p:bc.clone().add(new THREE.Vector3(0,0,job.v==='back'?-1:1).multiplyScalar(fitDist(bs,W()/H())*1.05))};
 const focus=v=>({t:hc.clone(),p:hc.clone().add(dirOf(v).multiplyScalar(fitDist(hs,W()/H())))});
 cam.position.copy(wide.p);ctl.target.copy(wide.t);ctl.update();
 const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;const fly=(to,ms=1700)=>{anim={from:{p:cam.position.clone(),t:ctl.target.clone()},to,t0:performance.now(),ms}};
 /* étiquettes */
 const tags=Object.values(parts).filter(p=>p.st>0).sort((a,b)=>b.st-a.st).slice(0,6).map(p=>{const pts=p.meshes.map(m=>new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));const el=document.createElement('div');el.className='a3t'+(p.st===2?' p':'');el.innerHTML=`<i style="background:${p.col}"></i><span>${p.name}</span>`;lab.appendChild(el);return{el,pts}});
 const v3=new THREE.Vector3();
 function place(){const w=W(),h=H();const used=[];const cdir=cam.position.clone().sub(bc).setY(0).normalize();
  tags.forEach(tg=>{let best=null,bd=1e9;tg.pts.forEach(p=>{const d=p.distanceTo(cam.position);if(d<bd){bd=d;best=p}});v3.copy(best).project(cam);const x=(v3.x*.5+.5)*w;let y=(-v3.y*.5+.5)*h;
   const lw=(tg.w=tg.w||tg.el.offsetWidth||110),lh=26;const dv=best.clone().sub(bc);dv.y=0;dv.x*=.45;const facing=xr||dv.normalize().dot(cdir)>-.02;
   const hit=(yy)=>used.some(u=>x-8<u[0]+u[2]&&u[0]-8<x+lw&&yy-lh/2<u[1]+lh/2&&u[1]-lh/2<yy+lh/2);let dy=0;for(let k=0;k<4&&hit(y+dy);k++)dy+=lh+2;
   const vis=v3.z<1&&x>8&&x<w-30&&y>8&&y<h-8&&facing&&!hit(y+dy);if(vis)used.push([x,y+dy,lw]);
   tg.el.style.opacity=vis?1:0;tg.el.style.setProperty('--dy',dy+'px');tg.el.classList.toggle('off',dy>0);tg.el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`})}
 const size=()=>{const w=W(),h=H(),pr=r.getPixelRatio();if(cv.width!==Math.floor(w*pr)||cv.height!==Math.floor(h*pr)){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}};
 let auto=false;ctl.addEventListener('start',()=>{anim=null;auto=false});
 function loop(now){if(!alive)return;size();if(anim){const k=Math.min(1,(now-anim.t0)/anim.ms),e=ease(k);cam.position.lerpVectors(anim.from.p,anim.to.p,e);ctl.target.lerpVectors(anim.from.t,anim.to.t,e);if(k>=1)anim=null}
  else if(auto){const off=cam.position.clone().sub(ctl.target);off.applyAxisAngle(new THREE.Vector3(0,1,0),.0035);cam.position.copy(ctl.target).add(off)}
  ctl.update();r.render(scene,cam);place();raf=requestAnimationFrame(loop)}
 raf=requestAnimationFrame(loop);setTimeout(()=>fly(focus(job.v)),450);
 S.focus=()=>fly(focus(job.v));S.view=v=>fly(v==='full'?wide:focus(v),1200);
 S.spin=()=>{auto=!auto;return auto};S.look=(t,p)=>{anim=null;ctl.target.set(...t);cam.position.set(...p)};window.__a3=S;S.xray=()=>{setX(!xr);return xr};S.setX=setX;
 S.parts=Object.values(parts).sort((a,b)=>b.st-a.st||a.fam.localeCompare(b.fam)).map(p=>({n:p.name,lat:p.lat,fam:p.fam,col:p.col,st:p.st}));
 return S}
