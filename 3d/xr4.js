/* Corps radiographique animé : squelette + muscles skinnés, poses par exercice, contraction visible,
   tap sur un muscle = focus + fiche. Modèle : BodyParts3D (CC BY-SA 2.1 JP), riggé pour cette appli. */
import * as THREE from './three.module.min.js';
import {GLTFLoader} from './GLTFLoader.js';
import {MeshoptDecoder} from './meshopt_decoder.module.js';
import {OrbitControls} from './OrbitControls.js';
import {POSES, poseOf} from './poses.js';

const D2R = Math.PI / 180;
let ASSET = null;
async function loadAsset() {
  if (ASSET) return ASSET;
  const meta = await (await fetch('3d/body.json')).json();
  const gl = await new Promise((ok, ko) => { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); L.load('3d/body.glb', ok, undefined, ko); });
  ASSET = {meta, gl}; return ASSET;
}

/* ---------- shaders ---------- */
const NOISE = `float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}`;
const STATE = `uniform sampler2D uState;uniform float uT;uniform float uC;uniform vec3 uPal[8];
vec4 stOf(float id){return texelFetch(uState,ivec2(int(id+.5),0),0);}`;

function addVertexState(sh, bulge) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
attribute vec2 _mid;attribute vec2 _fib;${STATE}
varying vec2 vFib;varying vec4 vSt;varying float vCon;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vFib=_fib*vec2(1.,400.);vSt=stOf(_mid.x);
float rl=floor(vSt.r*255.+.5);float cw=vSt.b;
vCon=cw*uC;
${bulge ? 'float bel=1.-vFib.x*vFib.x;transformed+=objectNormal*(vCon*bel*bel*.0045);' : ''}`);
}
const FIBRE = `
float sa=vFib.x;float ph=vFib.y+vn(vec2(sa*3.1,vFib.y*.05))*1.3+sin(sa*2.4)*.9;
float fw=fwidth(ph);float o1=1.-smoothstep(.45,1.6,fw);float o2=1.-smoothstep(.45,1.6,fw*4.);
float h1=1.-pow(1.-abs(sin(ph*.5)),3.);float nz=vn(vec2(sa*24.,ph*.9));float h2=abs(sin(ph*4.+nz*2.2));
float td=smoothstep(.80,.985,abs(sa));`;

function targetMaterial(U) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .5, metalness: 0});
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    addVertexState(sh, true);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
${STATE}varying vec2 vFib;varying vec4 vSt;varying float vCon;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${FIBRE}
float rl=floor(vSt.r*255.+.5);int pi=int(floor(vSt.g*255.+.5));vec3 pc=uPal[pi];
vec3 base=mix(vec3(.55,.16,.08),pc,rl>2.5?.9:rl>1.5?.78:.55);if(rl<1.5)base*=.72;
base*=mix(1.,.55+.45*h1,o1)*mix(1.,.82+.18*h2,o2)*(.92+.16*vn(vec2(sa*5.,ph*.07)));
base=mix(base,vec3(.95,.90,.84),td*.8);
diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=mix(.55,.22,td)-.12*h2*o2;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float hF=(h1*o1*.7+h2*o2*.3)*(1.-td);float hw=hF*.0011;vec2 dH=vec2(dFdx(hw),dFdy(hw));vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1)*faceDirection;normal=normalize(abs(det)*normal-sign(det)*(dH.x*R1+dH.y*R2));}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{float bel=pow(max(0.,1.-sa*sa),1.4);float flow=.5+.5*sin(abs(sa)*16.-uT*7.);
float glow=vCon*bel*(.55+.45*flow)*(.6+.4*h1);float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);
totalEmissiveRadiance+=pc*((rl>1.5?glow*1.25:glow*.35)+(rl>2.5?.25:rl>1.5?.10:.03)+fr*(rl>1.5?.35:.12));}`);
  };
  m.customProgramCacheKey = () => 'xr4-target';
  return m;
}
function glassMaterial(U, opts) {
  const m = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide});
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, {uGc: {value: new THREE.Color(opts.color)}, uGa: {value: opts.alpha}, uGf: {value: opts.fibres ? 1 : 0}});
    if (opts.muscle) addVertexState(sh, false);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNn;varying vec3 vVv;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvNn=normalize(transformedNormal);vVv=-mvPosition.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uGc;uniform float uGa;uniform float uGf;varying vec3 vNn;varying vec3 vVv;
${opts.muscle ? 'varying vec2 vFib;varying vec4 vSt;varying float vCon;' : ''}${NOISE}`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
float d=abs(dot(normalize(vNn),normalize(vVv)));float f=pow(1.-d,2.2);
float a=uGa*(.18+f*1.1);
${opts.muscle ? `{${FIBRE} a*=mix(1.,.45+.55*h1,o1*uGf);a*=1.+td*.6;}` : ''}
vec4 diffuseColor=vec4(uGc*a,1.);`);
  };
  m.customProgramCacheKey = () => 'xr4-glass-' + (opts.muscle ? 'm' : 'b');
  return m;
}

/* ---------- matériau écorché : fibres sculptées, tendons, creux entre muscles ---------- */
const NOISE3 = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}`;
function ecorcheMaterial(U, QS) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .62, metalness: 0});
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, {uQS: {value: QS}});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 _mid;attribute vec2 _fib;attribute vec4 _fdir;uniform float uQS;${STATE}
varying vec3 vOP;varying vec3 vFd;varying float vS;varying float vCav;varying float vPh;varying vec4 vSt;varying float vCon;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vOP=position*uQS;vFd=_fdir.xyz;vS=_fib.x;vCav=_fdir.w;vPh=_fib.y*600.;vSt=stOf(_mid.x);vCon=vSt.b*uC;
{float bel=1.-vS*vS;transformed+=objectNormal*(vCon*bel*bel*.0035/uQS);}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
if(vSt.r>.001){mvPosition.z+=.0045;gl_Position=projectionMatrix*mvPosition;}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
${STATE}uniform float uQS;varying vec3 vOP;varying vec3 vFd;varying float vS;varying float vCav;varying float vPh;varying vec4 vSt;varying float vCon;${NOISE3}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wob=(vn3(vOP*45.)-.5)*1.3+sin(vS*3.)*.4;float ph=vPh+wob;
float pb=ph/3.,pf=ph*3.1;float wb=fwidth(pb),wl=fwidth(ph),wf=fwidth(pf);
float o0=1.-smoothstep(.5,1.4,wb);float o1=1.-smoothstep(.5,1.4,wl);float o2=1.-smoothstep(.5,1.4,wf);
float brk=vn3(vOP*vec3(220.));float l0=pow(abs(sin(pb*.5)),.35);l0=(1.-l0)*o0;
float l1=smoothstep(.72,1.,1.-abs(sin(ph*.5)))*o1*(.55+.45*brk);float l2=smoothstep(.6,1.,1.-abs(sin(pf*.5)))*o2*(.5+.5*vn3(vOP*700.));
float n0=vn3(vOP*90.);float hF=-(l0*.5+l1*.32+l2*.14);
float td=smoothstep(.83,.985,abs(vS));
float rl=floor(vSt.r*255.+.5);int pi=int(floor(vSt.g*255.+.5));vec3 pc=uPal[pi];
vec3 clay=vec3(.50,.49,.495);vec3 base=rl>.5?pc:clay;
float lk=rl>.5?1.:.6;base*=1.-(.16*l0+.13*l1+.08*l2)*lk;base*=.95+.1*n0;
base=mix(base,vec3(.90,.86,.78),td*.9);
base*=1.-clamp(vCav*1.6,0.,1.)*.6;
diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=mix(.58,.3,td)-.08*l1;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float hw=hF*(1.-td)*.0012;vec2 dH=vec2(dFdx(hw),dFdy(hw));vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1)*faceDirection;normal=normalize(abs(det)*normal-sign(det)*(dH.x*R1+dH.y*R2));}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{float bel=pow(max(0.,1.-vS*vS),1.5);float flow=.5+.5*sin(abs(vS)*14.-uT*6.);
totalEmissiveRadiance+=(rl>.5?pc:vec3(0.))*(vCon*bel*(.5+.5*flow)*.22+(rl>2.5?.18:0.));}`);
  };
  m.customProgramCacheKey = () => 'xr5-ecorche';
  return m;
}
function idMaterial() {
  const m = new THREE.MeshBasicMaterial();
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 _mid;flat varying float vId;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvId=_mid.x+1.;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vId;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'float idv=vId;vec4 diffuseColor=vec4(mod(idv,256.)/255.,floor(idv/256.)/255.,0.,1.);');
  };
  m.customProgramCacheKey = () => 'xr4-id';
  return m;
}

/* ---------- names & families ---------- */
const PAL = ['#e98c86', '#b39ce0', '#8fd18f', '#86aee6', '#f0b27e', '#d7c4ea', '#ffd27a', '#b8e3ff'].map(c => new THREE.Color(c));
export function frName(n) {
  const side = /\bleft\b/.test(n) ? ' gauche' : /\bright\b/.test(n) ? ' droit' : '';
  const k = n.replace(/\b(left|right)\b ?/g, '').replace(/ of (the )?/g, ' of ').trim();
  const T = [[/clavicular (head|part) of pectoralis major/, 'Pectoral, faisceau haut'], [/sternocostal (head|part) of pectoralis major/, 'Pectoral, faisceau milieu'], [/abdominal part of pectoralis major/, 'Pectoral, faisceau bas'], [/pectoralis minor/, 'Petit pectoral'],
    [/clavicular part of deltoid|anterior.*deltoid/, 'Deltoïde avant'], [/acromial part of deltoid|lateral.*deltoid/, 'Deltoïde latéral'], [/spinal part of deltoid|posterior.*deltoid/, 'Deltoïde arrière'],
    [/long head of triceps/, 'Triceps, chef long'], [/lateral head of triceps/, 'Triceps, chef latéral'], [/medial head of triceps/, 'Triceps, chef médial'],
    [/long head of biceps/, 'Biceps, chef long'], [/short head of biceps/, 'Biceps, chef court'], [/brachialis/, 'Brachial'], [/brachioradialis/, 'Brachio-radial'],
    [/descending part of trapezius/, 'Trapèze haut'], [/transverse part of trapezius/, 'Trapèze milieu'], [/ascending part of trapezius/, 'Trapèze bas'], [/latissimus dorsi/, 'Grand dorsal'],
    [/rhomboid major/, 'Grand rhomboïde'], [/rhomboid minor/, 'Petit rhomboïde'], [/teres major/, 'Grand rond'], [/teres minor/, 'Petit rond'], [/infraspinatus/, 'Infra-épineux'], [/supraspinatus/, 'Supra-épineux'], [/subscapularis/, 'Sous-scapulaire'],
    [/serratus anterior/, 'Dentelé antérieur'], [/rectus abdominis/, 'Grand droit de l\'abdomen'], [/external (abdominal )?oblique/, 'Oblique externe'], [/internal (abdominal )?oblique/, 'Oblique interne'], [/transversus abdominis/, 'Transverse'],
    [/iliocostalis/, 'Érecteur du rachis (ilio-costal)'], [/longissimus/, 'Érecteur du rachis (longissimus)'], [/spinalis/, 'Érecteur du rachis (épineux)'], [/multifid/, 'Multifides'], [/quadratus lumborum/, 'Carré des lombes'],
    [/gluteus maximus/, 'Grand fessier'], [/gluteus medius/, 'Moyen fessier'], [/gluteus minimus/, 'Petit fessier'], [/tensor fasciae latae/, 'Tenseur du fascia lata'], [/iliacus|psoas/, 'Ilio-psoas'],
    [/rectus femoris/, 'Droit fémoral (quadriceps)'], [/vastus lateralis/, 'Vaste latéral (quadriceps)'], [/vastus medialis/, 'Vaste médial (quadriceps)'], [/vastus intermedius/, 'Vaste intermédiaire (quadriceps)'],
    [/biceps femoris/, 'Biceps fémoral (ischio)'], [/semitendinosus/, 'Semi-tendineux (ischio)'], [/semimembranosus/, 'Semi-membraneux (ischio)'], [/adductor magnus/, 'Grand adducteur'], [/adductor longus/, 'Long adducteur'], [/adductor brevis/, 'Court adducteur'], [/gracilis/, 'Gracile'], [/pectineus/, 'Pectiné'], [/sartorius/, 'Sartorius'],
    [/gastrocnemius/, 'Gastrocnémien (mollet)'], [/soleus/, 'Soléaire (mollet)'], [/tibialis anterior/, 'Tibial antérieur'], [/fibularis|peroneus/, 'Long fibulaire'],
    [/sternocleidomastoid/, 'Sterno-cléido-mastoïdien'], [/splenius/, 'Splénius'], [/levator scapulae/, 'Élévateur de la scapula'], [/coracobrachialis/, 'Coraco-brachial'], [/anconeus/, 'Anconé'],
    [/flexor carpi|flexor digitorum|palmaris/, 'Fléchisseurs de l\'avant-bras'], [/extensor carpi|extensor digitorum/, 'Extenseurs de l\'avant-bras'], [/pronator/, 'Pronateur'], [/supinator/, 'Supinateur'],
    [/masseter/, 'Masséter'], [/temporalis/, 'Temporal'], [/orbicularis oculi/, 'Orbiculaire de l\'œil'], [/frontalis|occipitofrontalis/, 'Frontal'], [/platysma/, 'Platysma']];
  for (const [r, f] of T) if (r.test(k)) return f + side;
  return k.charAt(0).toUpperCase() + k.slice(1) + (side ? ' (' + side.trim() + ')' : '');
}

/* ---------- viewer ---------- */
function makeCore(meta, gl) {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .02, 30);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3a40, 1.15));
  const key = new THREE.DirectionalLight(0xfff4ea, 2.0); key.position.set(1.2, 2.6, 2.2); scene.add(key);
  const fill = new THREE.DirectionalLight(0xe8eeff, .7); fill.position.set(-2.2, .8, 1.4); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.0); rim.position.set(-1, 1.6, -2.5); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, .15));

  // state texture
  const NM = meta.mus.length; const sData = new Uint8Array(512 * 4); const sTex = new THREE.DataTexture(sData, 512, 1, THREE.RGBAFormat); sTex.needsUpdate = true;
  const U = {uState: {value: sTex}, uT: {value: 0}, uC: {value: 0}, uPal: {value: PAL}};

  const rig = new THREE.Group(); scene.add(rig);
  const g = gl.scene; rig.add(g);
  let muscles, bonesM; g.traverse(o => { if (o.isSkinnedMesh) { if (o.name === 'muscles') muscles = o; else if (o.name === 'bones') bonesM = o; } });
  const B = {}; muscles.skeleton.bones.forEach(b => B[b.name] = b);
  const bind = {}; for (const k in B) bind[k] = B[k].quaternion.clone();
  muscles.material = ecorcheMaterial(U, meta.q.s); muscles.frustumCulled = false; bonesM.frustumCulled = false;
  bonesM.material = new THREE.MeshStandardMaterial({color: 0xe7dfcd, roughness: .55});
  let envM = null; g.traverse(o => { if (o.isSkinnedMesh && o.name === 'envelope') envM = o; }); if (envM) { envM.material = new THREE.MeshStandardMaterial({color: 0xe6d9bf, roughness: .42}); envM.frustumCulled = false; }
  const geo = muscles.geometry;
  // id picking
  const pickScene = new THREE.Scene(); const pickMesh = new THREE.SkinnedMesh(geo, idMaterial()); pickMesh.frustumCulled = false; pickMesh.bind(muscles.skeleton, muscles.bindMatrix); pickMesh.matrixAutoUpdate = false;
  const pickRT = new THREE.WebGLRenderTarget(1, 1);

  // eyes
  const eyeM = new THREE.MeshPhysicalMaterial({color: 0xf2efe9, roughness: .15, clearcoat: 1});
  if (!B.head.userData.eyes) { B.head.userData.eyes = 1; for (const sd of ['left', 'right']) { const mm = meta.mus.find(m => m.n === 'orbital part of ' + sd + ' orbicularis oculi'); if (!mm) continue; const e = new THREE.Mesh(new THREE.SphereGeometry(.0115, 24, 16), eyeM); const hj = meta.joints.head; e.position.set(mm.c[0] - hj[0], mm.c[1] - hj[1], mm.c[2] - hj[2] - .004); B.head.add(e); } }

  // props
  const propMat = new THREE.MeshStandardMaterial({color: 0xbfd3e0, roughness: .3, metalness: .85, transparent: true, opacity: .9});
  const benchMat = new THREE.MeshStandardMaterial({color: 0x2a2f36, roughness: .8, transparent: true, opacity: .55});
  const props = new THREE.Group(); scene.add(props);
  const bar = new THREE.Group(); { const sh = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 2.0, 20), propMat); sh.rotation.z = Math.PI / 2; bar.add(sh); for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .05, 40), propMat); p.rotation.z = Math.PI / 2; p.position.x = s * .78; bar.add(p); const p2 = p.clone(); p2.scale.set(1, .8, .8); p2.position.x = s * .84; bar.add(p2); } }
  const dumb = () => { const d = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .16, 16), propMat); d.add(h); for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .05, 24), propMat); p.position.y = s * .1; d.add(p); } return d; };
  const dL = dumb(), dR = dumb();
  const bench = new THREE.Mesh(new THREE.BoxGeometry(.3, .07, 1.25), benchMat);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, 1, 6), new THREE.MeshBasicMaterial({color: 0x9fc3d8, transparent: true, opacity: .6}));
  const pullBar = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.4, 16), propMat); pullBar.rotation.z = Math.PI / 2;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.42, .08, .42), benchMat);
  const cabM = new THREE.LineBasicMaterial({color: 0xbcd6e6, transparent: true, opacity: .55}); const cabG = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); const cables = new THREE.LineSegments(cabG, cabM); cables.frustumCulled = false;
  const pulley = new THREE.Mesh(new THREE.TorusGeometry(.05, .012, 10, 28), propMat);
  props.add(bar, dL, dR, bench, pullBar, seat, cables, pulley);

  // controls: one smart camera, drag to look around, it comes back by itself
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.enablePan = false; ctl.rotateSpeed = .7; ctl.minDistance = .35; ctl.maxDistance = 6;
  const C = {lastUser: 0, userHold: false}; ctl.addEventListener('start', () => { C.lastUser = performance.now(); C.userHold = true; }); ctl.addEventListener('end', () => { C.lastUser = performance.now(); C.userHold = false; });
  renderer.domElement.addEventListener('pointerdown', e => C.cur && C.cur.down(e)); renderer.domElement.addEventListener('pointerup', e => C.cur && C.cur.up(e));
  const barBase = bar.children.map(c => ({s: c.scale.clone(), x: c.position.x}));
  return Object.assign(C, {renderer, scene, cam, NM, sData, sTex, U, rig, g, muscles, bonesM, B, bind, geo, pickScene, pickMesh, pickRT, props, bar, barBase, dL, dR, bench, pullBar, seat, cabG, cables, pulley, ctl});
}
let CORE = null;
export async function mount(host, job, opts = {}) {
  const {meta, gl} = await loadAsset();
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const C = CORE || (CORE = makeCore(meta, gl));
  if (C.cur) C.cur.stop();
  const {renderer, scene, cam, NM, sData, sTex, U, rig, g, muscles, bonesM, B, bind, geo, pickScene, pickMesh, pickRT, props, bar, dL, dR, bench, pullBar, seat, cabG, cables, pulley, ctl} = C;
  host.appendChild(renderer.domElement); if (W() && H()) { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); }
  bar.children.forEach((c, i) => { c.scale.copy(C.barBase[i].s); c.position.x = C.barBase[i].x; }); seat.userData.ok = 0; rig.position.set(0, 0, 0); rig.quaternion.identity(); for (const k in B) B[k].quaternion.copy(bind[k]);

  /* ---------- roles ---------- */
  const RX = job.reP || [], SX = job.reS || [];
  const role = new Uint8Array(NM); const pal = new Uint8Array(NM); const con = new Uint8Array(NM);
  const parts = {};
  const partIdx = {};
  meta.mus.forEach((m, i) => {
    const n = m.n; const p = RX.findIndex(r => r.test(n)); const s = SX.some(r => r.test(n));
    if (p >= 0) { const bn = frName(n).replace(/ (gauche|droit)$/, ''); if (partIdx[bn] == null) partIdx[bn] = Object.keys(partIdx).length; role[i] = 2; pal[i] = partIdx[bn] % 5; con[i] = 255; }
    else if (s) { role[i] = 1; pal[i] = 5; con[i] = 150; }
    if (role[i]) { const f = frName(n).replace(/ (gauche|droit)$/, ''); (parts[f] = parts[f] || {n: f, st: role[i], col: '#' + PAL[pal[i]].getHexString(), ids: []}).ids.push(i); }
  });
  let sel = -1;
  function pushState() {
    for (let i = 0; i < NM; i++) { const r = i === sel ? 3 : role[i]; sData[i*4] = r; sData[i*4+1] = i === sel && !role[i] ? 6 : pal[i]; sData[i*4+2] = i === sel && !role[i] ? 60 : con[i]; sData[i*4+3] = 0; }
    sTex.needsUpdate = true;
    geo.clearGroups();
  }
  pushState();

  /* ---------- pose engine ---------- */
  const P = opts.pose ? Object.assign({key: opts.pose}, POSES[opts.pose]) : poseOf(job.id, job.name || '');
  const tmpE = new THREE.Euler(), tmpQ = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), v1 = new THREE.Vector3();
  function qE(e, mirror) { tmpE.set(e[0] * D2R, (mirror ? -e[1] : e[1]) * D2R, (mirror ? -e[2] : e[2]) * D2R, 'YXZ'); return new THREE.Quaternion().setFromEuler(tmpE); }
  function qDir(d, tw, mirror) { v1.set(mirror ? -d[0] : d[0], d[1], d[2]).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(DOWN, v1); if (tw) q.multiply(new THREE.Quaternion().setFromAxisAngle(DOWN, (mirror ? -tw : tw) * D2R)); return q; }
  const bodyQ = k => qE(k.body || P.body || [0, 0, 0], false);
  function wdir(d, k) { if (!d) return d; const v = new THREE.Vector3(...d).applyQuaternion(bodyQ(k).invert()); return [v.x, v.y, v.z]; }
  function solve(k0) { // keyframe -> map of bone quaternions
    const k = Object.assign({}, k0); if (k.armW) k.arm = wdir(k.armW, k); if (k.thighW) k.thigh = wdir(k.thighW, k);
    if (k.side) { k.side = Object.assign({}, k.side); for (const s of ['L', 'R']) if (k.side[s]) { const z = k.side[s] = Object.assign({}, k.side[s]); if (z.armW) z.arm = wdir(z.armW, k); if (z.thighW) z.thigh = wdir(z.thighW, k); } }
    const o = {}; o.__body = bodyQ(k);
    for (const s of ['L', 'R']) { const m = s === 'R'; const kk = (k.side && k.side[s]) || k;
      if (kk.clav) o['clav_' + s] = qE([0, -(kk.clav[1] || 0), kk.clav[0] || 0], m);
      if (kk.arm) o['arm_' + s] = qDir(kk.arm, kk.armTw || 0, m);
      if (kk.fore != null) o['fore_' + s] = qE([-kk.fore, 0, 0], m);
      if (kk.hand) o['hand_' + s] = qE(kk.hand, m);
      if (kk.thigh) o['thigh_' + s] = qDir(kk.thigh, kk.thighTw || 0, m);
      if (kk.shin != null) o['shin_' + s] = qE([kk.shin, 0, 0], m);
      if (kk.foot != null) o['foot_' + s] = qE([kk.foot, 0, 0], m); }
    for (const b of ['root', 'spine', 'chest', 'neck', 'head']) if (k[b]) o[b] = qE(k[b], false);
    if (k.hinge) { const h = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), k.hinge * D2R); o.root = h.clone().multiply(o.root || new THREE.Quaternion()); const hi = h.clone().invert(); for (const s of ['L', 'R']) o['thigh_' + s] = hi.clone().multiply(o['thigh_' + s] || new THREE.Quaternion()); }
    return o;
  }
  const KA = solve(P.A), KB = solve(P.B);
  rig.quaternion.copy(KA.__body); rig.position.set(...(P.pos || [0, 0, 0]));
  const anchor = P.anchor || (P.body ? null : 'feet'); const basePos = new THREE.Vector3(...(P.pos || [0, 0, 0])); const fA = new THREE.Vector3(), fB = new THREE.Vector3(); let feet0 = null;
  const feetAt = out => { B.foot_L.getWorldPosition(fA); B.foot_R.getWorldPosition(fB); return out.copy(fA).add(fB).multiplyScalar(.5); };
  function applyPose(t) { for (const k in B) { const a = KA[k] || bind[k], b = KB[k] || bind[k]; B[k].quaternion.copy(a).slerp(b, t); } rig.quaternion.copy(KA.__body).slerp(KB.__body, t);
    if (anchor === 'feet') { rig.position.copy(basePos); rig.updateMatrixWorld(true); if (!feet0) { const q = []; for (const k in B) q.push(B[k].quaternion.clone()); for (const k in B) B[k].quaternion.copy(bind[k]); rig.updateMatrixWorld(true); feet0 = feetAt(new THREE.Vector3()); let i = 0; for (const k in B) B[k].quaternion.copy(q[i++]); rig.updateMatrixWorld(true); }
      const f = feetAt(new THREE.Vector3()); rig.position.add(feet0.clone().sub(f)); } }
  const tempo = P.tempo || [1.1, .25, 1.6, .35]; const cyc = tempo.reduce((a, b) => a + b, 0);
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  function phase(t) { let u = t % cyc; const [c1, h1, c2] = tempo;
    if (u < c1) { const x = ease(u / c1); return {p: x, c: .25 + .75 * Math.sin(Math.PI * Math.min(1, u / c1 * 1.1)) * .4 + .75 * x * .6}; }
    u -= c1; if (u < h1) return {p: 1, c: 1}; u -= h1;
    if (u < c2) { const x = ease(u / c2); return {p: 1 - x, c: .9 - .45 * x}; }
    return {p: 0, c: .3}; }

  // props placement
  bar.visible = !!P.bar; dL.visible = dR.visible = !!P.db; bench.visible = !!P.bench; pullBar.visible = !!P.pull; seat.visible = !!P.seat; cables.visible = pulley.visible = !!P.cable;
  if (P.bar === 'ez') bar.children.forEach((c, i) => { if (i) { c.scale.set(.55, 1, .55); c.position.x *= .42; } });
  if (P.bar === 'ez') bar.children[0].scale.y = .65;
  if (P.cable) pulley.position.set(...P.cable);
  function autoBench() { applyPose(0); rig.updateMatrixWorld(true); const a = new THREE.Vector3(), b = new THREE.Vector3(); B.root.getWorldPosition(a); B.neck.getWorldPosition(b);
    const n = new THREE.Vector3(0, 0, -1).applyQuaternion(B.chest.getWorldQuaternion(new THREE.Quaternion())); const ax = b.clone().sub(a); const L = ax.length() + (P.bench.ext || .35); ax.normalize();
    const c = a.clone().add(b).multiplyScalar(.5).add(n.clone().multiplyScalar(P.bench.off || .135)).add(ax.clone().multiplyScalar(P.bench.shift || -.05));
    bench.scale.set(1, 1, L / 1.25); bench.position.copy(c); const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(n, ax).normalize(), n, ax); bench.quaternion.setFromRotationMatrix(m); }
  if (P.bench) { if (P.bench.p) { bench.position.set(...P.bench.p); bench.rotation.set(...(P.bench.r || [0, 0, 0]).map(x => x * D2R)); if (P.bench.s) bench.scale.set(...P.bench.s); } else autoBench(); }
  const palmL = new THREE.Vector3(), palmR = new THREE.Vector3();
  const hj = meta.joints, he = meta.ends; const offL = new THREE.Vector3(...he.hand_L).sub(new THREE.Vector3(...hj.hand_L)).multiplyScalar(.42), offR = new THREE.Vector3(...he.hand_R).sub(new THREE.Vector3(...hj.hand_R)).multiplyScalar(.42);
  function placeProps() {
    palmL.copy(offL); B.hand_L.localToWorld(palmL); palmR.copy(offR); B.hand_R.localToWorld(palmR);
    if (bar.visible) { bar.position.copy(palmL).add(palmR).multiplyScalar(.5); v1.copy(palmL).sub(palmR).normalize(); bar.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), v1); }
    if (dL.visible) { dL.position.copy(palmL); dR.position.copy(palmR); const ax = P.db === 'h' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0); for (const [d, bn] of [[dL, B.hand_L], [dR, B.hand_R]]) { bn.getWorldQuaternion(tmpQ); d.quaternion.copy(tmpQ).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax)); } }
    if (pullBar.visible) { pullBar.position.copy(palmL).add(palmR).multiplyScalar(.5); v1.copy(palmL).sub(palmR).normalize(); pullBar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v1); }
    if (cables.visible) { const a = cabG.attributes.position; const c = pulley.position; const m = v1.copy(palmL).add(palmR).multiplyScalar(.5); if (P.cable2) { a.setXYZ(0, palmL.x, palmL.y, palmL.z); a.setXYZ(1, c.x + .35, c.y, c.z); a.setXYZ(2, palmR.x, palmR.y, palmR.z); a.setXYZ(3, c.x - .35, c.y, c.z); } else { a.setXYZ(0, m.x, m.y, m.z); a.setXYZ(1, c.x, c.y, c.z); a.setXYZ(2, m.x, m.y, m.z); a.setXYZ(3, c.x, c.y, c.z); } a.needsUpdate = true; }
    if (seat.visible && !seat.userData.ok) { rig.updateMatrixWorld(true); const h = new THREE.Vector3(); B.thigh_L.getWorldPosition(fA); B.thigh_R.getWorldPosition(fB); h.copy(fA).add(fB).multiplyScalar(.5); seat.position.set(h.x, h.y - .13, h.z + .06); seat.userData.ok = 1; }
  }

  /* ---------- camera framing ---------- */
  const skinPt = (i, out) => { const m = meta.mus[i]; const b = muscles.skeleton.bones[m.j]; out.set((m.c[0] - meta.q.lo[0]) / meta.q.s, (m.c[1] - meta.q.lo[1]) / meta.q.s, (m.c[2] - meta.q.lo[2]) / meta.q.s); out.applyMatrix4(muscles.bindMatrix); out.applyMatrix4(muscles.skeleton.boneInverses[m.j]); out.applyMatrix4(b.matrixWorld); return out; };
  function frameOf(ids) { const box = new THREE.Box3(); const p = new THREE.Vector3(); for (const t of [0, 1]) { applyPose(t); rig.updateMatrixWorld(true); for (const i of ids) { skinPt(i, p); const r = meta.mus[i].r * .8; box.expandByPoint(p.clone().addScalar(r)); box.expandByPoint(p.clone().addScalar(-r)); } } const s = box.getBoundingSphere(new THREE.Sphere()); return s; }
  const tIds = []; role.forEach((r, i) => { if (r === 2) tIds.push(i); });
  let goal = null;
  function goTo(sph, dir, k = 1) { const d = new THREE.Vector3(...dir).normalize(); const fov = cam.fov * D2R; const dist = Math.max(.45, sph.radius * k / Math.sin(Math.min(fov, fov * cam.aspect) / 2) * 1.08); goal = {t: sph.center.clone(), p: sph.center.clone().add(d.multiplyScalar(dist)), t0: performance.now(), from: {t: ctl.target.clone(), p: cam.position.clone()}}; }
  const wideIds = []; for (let i = 0; i < NM; i += 6) wideIds.push(i);
  const home = () => goTo(frameOf(opts.wide ? wideIds : (tIds.length ? tIds : [0])), opts.view || P.view || [.6, .35, 1], opts.wide ? 1 : (P.zoom || 1.6));
  { applyPose(0); rig.updateMatrixWorld(true); const s = frameOf(opts.wide ? wideIds : (tIds.length ? tIds : [0])); const d = new THREE.Vector3(...(P.view || [.6, .35, 1])).normalize(); ctl.target.copy(s.center); cam.position.copy(s.center).add(d.multiplyScalar(4)); }
  if (opts.cam) { goal = null; cam.position.set(...opts.cam[0]); ctl.target.set(...opts.cam[1]); } else if (opts.keep && C.camKeep) { goal = null; cam.position.copy(C.camKeep.p); ctl.target.copy(C.camKeep.t); } else home();

  /* ---------- tap: pick a muscle ---------- */
  const px = new Uint8Array(4); let down = null;
  const onDown = e => { down = {x: e.clientX, y: e.clientY, t: performance.now()}; };
  const onUp = e => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null; if (moved > 8 || dt > 400) return;
    const r = renderer.domElement.getBoundingClientRect(); const x = (e.clientX - r.left) * renderer.getPixelRatio(), y = (e.clientY - r.top) * renderer.getPixelRatio();
    const w = r.width * renderer.getPixelRatio(), h = r.height * renderer.getPixelRatio();
    cam.setViewOffset(w, h, x, y, 1, 1); pickScene.add(pickMesh); pickMesh.matrixWorld.copy(muscles.matrixWorld);
    renderer.setRenderTarget(pickRT); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(pickScene, cam); renderer.readRenderTargetPixels(pickRT, 0, 0, 1, 1, px); renderer.setRenderTarget(null); renderer.setClearColor(0, 0); cam.clearViewOffset();
    const id = px[0] + px[1] * 256 - 1; select(id >= 0 && id < NM ? id : -1); };
  function select(id) {
    sel = id; pushState();
    if (id < 0) { home(); opts.onSelect && opts.onSelect(null); return; }
    rig.updateMatrixWorld(true); const c = skinPt(id, new THREE.Vector3()); const r = Math.max(.06, meta.mus[id].r);
    const dir = cam.position.clone().sub(ctl.target).normalize(); goTo(new THREE.Sphere(c, r), dir.toArray(), 1.1);
    opts.onSelect && opts.onSelect({id, name: frName(meta.mus[id].n), raw: meta.mus[id].n, role: role[id]});
  }

  /* ---------- loop ---------- */
  let raf = 0, t0 = performance.now(), live = true, vis = true, still = !!opts.still;
  const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; }); io.observe(host);
  const size = () => { const w = W(), h = H(); if (!w || !h) return; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setSize(w, h); };
  const ro = new ResizeObserver(size); ro.observe(host);
  let sway = 0;
  let fpsT = 0, fpsN = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!vis || document.hidden) { fpsT = 0; return; }
    // résolution adaptative : vise 60 i/s, baisse la définition si le téléphone peine
    if (fpsT) { fpsN++; if (fpsN >= 45) { const ms = (now - fpsT) / fpsN; const pr = renderer.getPixelRatio(); if (ms > 19 && pr > 1.01) { renderer.setPixelRatio(Math.max(1, pr - .25)); size(); } else if (ms < 15 && pr < Math.min(2, devicePixelRatio) - .01 && C.prUp !== false) { renderer.setPixelRatio(Math.min(Math.min(2, devicePixelRatio), pr + .25)); size(); C.prUp = false; } fpsT = now; fpsN = 0; } } else { fpsT = now; fpsN = 0; }
    const t = (now - t0) / 1000; const ph = still ? {p: opts.still === 'B' ? 1 : 0, c: .6} : phase(t);
    applyPose(ph.p); U.uC.value = ph.c; U.uT.value = t;
    if (goal) { const k = Math.min(1, (now - goal.t0) / 1100); const e = 1 - Math.pow(1 - k, 3); ctl.target.lerpVectors(goal.from.t, goal.t, e); cam.position.lerpVectors(goal.from.p, goal.p, e); if (k >= 1) goal = null; }
    else if (!C.userHold && now - C.lastUser > 6000 && sel < 0 && C.lastUser) { C.lastUser = 0; home(); }
    ctl.update(); rig.updateMatrixWorld(true); placeProps();
    renderer.render(scene, cam);
  }
  if (opts.snap) { if (goal) { cam.position.copy(goal.p); ctl.target.copy(goal.t); goal = null; } const ph = {p: opts.still === 'A' ? 0 : 1, c: .7}; applyPose(ph.p); U.uC.value = ph.c; U.uT.value = 1; ctl.update(); rig.updateMatrixWorld(true); placeProps(); renderer.render(scene, cam); }
  else raf = requestAnimationFrame(frame);
  const api = {
    parts: Object.values(parts).sort((a, b) => b.st - a.st),
    select, home, info: () => ({draw: renderer.info.render.calls, tris: renderer.info.render.triangles, cam: cam.position.toArray().map(v => +v.toFixed(2)), tg: ctl.target.toArray().map(v => +v.toFixed(2)), cw: renderer.domElement.width, ch: renderer.domElement.height, rig: rig.position.toArray()}),
    setStill(v) { still = v; },
    focusPart(n) { const p = Object.values(parts).find(x => x.n === n); if (p) { const ids = p.ids; goTo(frameOf(ids), cam.position.clone().sub(ctl.target).toArray(), 1.15); } },
    dispose() { inst.stop(); if (renderer.domElement.parentNode === host) renderer.domElement.remove(); }
  };
  const inst = {down: onDown, up: onUp, stop() { C.camKeep = {p: cam.position.clone(), t: ctl.target.clone()}; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); if (C.cur === inst) C.cur = null; }}; C.cur = inst;
  return api;
}
