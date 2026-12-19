/* Poses d'exercice. Repère du corps : x = gauche, y = haut, z = devant. Valeurs pour le côté gauche, miroir auto à droite.
   arm / thigh : direction du segment. fore : flexion du coude (°). shin : flexion du genou (°). foot : + pointe vers le bas.
   spine / chest / neck / head : [flexion avant +, rotation, inclinaison] en degrés. clav : [élévation, protraction].
   body : orientation du corps entier [x, y, z] ; pos : position (m). view : direction de la caméra (monde). */
const STAND = {arm: [.13, -1, .02], fore: 10, thigh: [.03, -1, 0], shin: 0, foot: 0};
const S = (o) => Object.assign({}, STAND, o);
const SIT = {thigh: [.1, -.05, 1], shin: 90, foot: 0};
const SUP = {thigh: [.22, -.8, -.5], shin: 95, foot: 10}; // couché sur banc, pieds au sol

export const POSES = {
  bench: {body: [-90, 0, 0], pos: [0, .57, .95], bench: {}, bar: 1, view: [1.1, .9, .55],
    A: {...SUP, arm: [.95, -.05, -.32], fore: 88, clav: [0, -8]}, B: {...SUP, arm: [.42, 0, 1], fore: 4, clav: [0, 4]}},
  benchDb: {body: [-90, 0, 0], pos: [0, .57, .95], bench: {}, db: 'h', view: [1.1, .9, .55],
    A: {...SUP, arm: [.92, -.05, -.38], fore: 85, clav: [0, -8]}, B: {...SUP, arm: [.18, 0, 1], fore: 8, clav: [0, 4]}},
  incline: {body: [-58, 0, 0], pos: [0, .5, .55], anchor: null, bench: {}, bar: 1, view: [1.2, .55, .9],
    A: {thighW: [.25, -.25, 1], shin: 80, arm: [.95, -.12, -.25], fore: 90, clav: [0, -8]}, B: {thighW: [.25, -.25, 1], shin: 80, arm: [.42, .3, .95], fore: 4, clav: [0, 4]}},
  inclineDb: {body: [-58, 0, 0], pos: [0, .5, .55], anchor: null, bench: {}, db: 'h', view: [1.2, .55, .9],
    A: {thighW: [.25, -.25, 1], shin: 80, arm: [.92, -.12, -.32], fore: 88, clav: [0, -8]}, B: {thighW: [.25, -.25, 1], shin: 80, arm: [.15, .35, .95], fore: 8, clav: [0, 4]}},
  seatPress: {seat: 1, anchor: null, view: [1.3, .35, 1], A: {...SIT, arm: [.9, -.1, -.35], fore: 90}, B: {...SIT, arm: [.25, 0, 1], fore: 6}},
  fly: {body: [-90, 0, 0], pos: [0, .57, .95], bench: {}, db: 'v', view: [.6, 1.1, .7],
    A: {...SUP, arm: [1, -.1, -.15], fore: 25, clav: [0, -8]}, B: {...SUP, arm: [.12, 0, 1], fore: 18, clav: [0, 5]}},
  cableFly: {cable: [0, 2.0, -.2], cable2: 1, view: [.9, .35, 1.1], A: S({arm: [1, .45, -.15], fore: 20, spine: [8, 0, 0]}), B: S({arm: [.15, -.15, 1], fore: 15, spine: [8, 0, 0]})},
  pecdeck: {seat: 1, anchor: null, view: [.4, .8, 1.2], A: {...SIT, arm: [1, .02, -.2], fore: 80}, B: {...SIT, arm: [.15, .02, 1], fore: 75}},
  dips: {view: [1.3, .3, .9], pos: [0, .35, 0], A: S({spine: [12, 0, 0], arm: [.25, -.2, -.95], fore: 95, thigh: [.03, -.85, -.2], shin: 70}), B: S({spine: [12, 0, 0], arm: [.15, -1, -.12], fore: 8, thigh: [.03, -.85, -.2], shin: 70})},
  pushup: {body: [90, 0, 0], pos: [0, .32, -.9], view: [1.3, .55, .2],
    A: {arm: [.8, -.1, -.45], fore: 100, thigh: [0, -1, 0], shin: 0, foot: 30}, B: {arm: [.25, 0, 1], fore: 4, thigh: [0, -1, 0], shin: 0, foot: 30}},
  ohp: {bar: 1, view: [1.2, .35, 1.1], A: S({arm: [.95, .25, .35], fore: 115, clav: [0, 0]}), B: S({arm: [.2, 1, .08], fore: 4, clav: [12, 0]})},
  ohpDb: {db: 'h', view: [1.2, .35, 1.1], A: S({arm: [1, .1, .1], fore: 100}), B: S({arm: [.22, 1, .05], fore: 4, clav: [12, 0]})},
  lateral: {db: 'v', view: [.35, .25, 1.4], tempo: [1, .3, 1.5, .3], A: S({arm: [.22, -1, .08], fore: 12}), B: S({arm: [1, -.02, .12], fore: 12, clav: [4, 0]})},
  rearFly: {db: 'v', view: [1.3, .6, .9], A: S({hinge: 50, spine: [8, 0, 0], thigh: [.05, -1, .15], shin: 18, arm: [.15, -1, .1], fore: 15}), B: S({hinge: 50, spine: [8, 0, 0], thigh: [.05, -1, .15], shin: 18, arm: [1, -.05, -.35], fore: 15, clav: [0, -12]})},
  facePull: {cable: [0, 1.65, 1.2], view: [1.1, .45, 1], A: S({arm: [.3, .1, 1], fore: 10}), B: S({arm: [.95, .25, -.1], fore: 110, armTw: 0, clav: [0, -12]})},
  shrug: {db: 'v', zoom: 2.6, view: [1, .3, 1.2], tempo: [.8, .6, 1.2, .2], A: S({arm: [.16, -1, .02], fore: 5}), B: S({arm: [.16, -1, .02], fore: 5, clav: [14, 0]})},
  curl: {db: 'h', view: [1.25, .3, 1], tempo: [1, .3, 1.6, .2], A: S({arm: [.12, -1, 0], fore: 8}), B: S({arm: [.12, -1, .12], fore: 138})},
  curlBar: {bar: 'ez', view: [1.25, .3, 1], tempo: [1, .3, 1.6, .2], A: S({arm: [.1, -1, 0], fore: 8}), B: S({arm: [.1, -1, .12], fore: 138})},
  pushdown: {cable: [0, 2.1, .35], view: [1.3, .3, .9], A: S({arm: [.08, -1, .08], fore: 100}), B: S({arm: [.08, -1, .02], fore: 4})},
  overheadExt: {cable: [0, .6, -.6], view: [1.3, .3, .8], A: S({arm: [.12, 1, .1], fore: 140}), B: S({arm: [.12, 1, .12], fore: 6})},
  skull: {body: [-90, 0, 0], pos: [0, .57, .95], bench: {}, bar: 1, view: [1.2, .7, .4],
    A: {...SUP, arm: [.12, .4, 1], fore: 125}, B: {...SUP, arm: [.12, .12, 1], fore: 4}},
  kickback: {db: 'h', view: [1.3, .4, .5], A: S({hinge: 55, spine: [8, 0, 0], thigh: [.05, -1, .2], shin: 25, arm: [.12, .1, -1], fore: 95}), B: S({hinge: 55, spine: [8, 0, 0], thigh: [.05, -1, .2], shin: 25, arm: [.12, .1, -1], fore: 4})},
  row: {bar: 1, view: [1.4, .4, .5], A: S({hinge: 50, spine: [8, 0, 0], thigh: [.06, -1, .3], shin: 30, foot: -8, arm: [.12, -1, .05], fore: 8, clav: [0, 10]}), B: S({hinge: 50, spine: [8, 0, 0], thigh: [.06, -1, .3], shin: 30, foot: -8, arm: [.25, -.25, -1], fore: 100, clav: [0, -14]})},
  rowDb: {db: 'h', view: [1.4, .4, .5], A: S({hinge: 50, spine: [8, 0, 0], thigh: [.06, -1, .3], shin: 30, foot: -8, arm: [.12, -1, .05], fore: 8, clav: [0, 10]}), B: S({hinge: 50, spine: [8, 0, 0], thigh: [.06, -1, .3], shin: 30, foot: -8, arm: [.2, -.25, -1], fore: 100, clav: [0, -14]})},
  rowSeated: {seat: 1, anchor: null, cable: [0, .95, 1.1], view: [1.4, .4, .6], A: {...SIT, thigh: [.12, -.05, 1], shin: 25, arm: [.12, -.05, 1], fore: 6, clav: [0, 10]}, B: {...SIT, thigh: [.12, -.05, 1], shin: 25, arm: [.2, -.35, -1], fore: 105, clav: [0, -14]}},
  pulldown: {pull: 1, seat: 1, anchor: null, cable: [0, 2.3, .1], view: [.9, .1, 1.3], A: {...SIT, arm: [.6, 1, .1], fore: 8, clav: [12, 4]}, B: {...SIT, arm: [.95, -.35, -.2], fore: 115, clav: [-4, -10], chest: [-8, 0, 0]}},
  pullup: {pull: 1, pos: [0, .25, 0], view: [.9, .1, -1.3], tempo: [1.2, .3, 1.6, .2], A: S({arm: [.6, 1, .1], fore: 8, clav: [12, 4], thigh: [.03, -1, -.15], shin: 60}), B: S({arm: [.95, -.35, -.2], fore: 115, clav: [-4, -10], chest: [-8, 0, 0], thigh: [.03, -1, -.15], shin: 60})},
  pullover: {view: [1.3, .35, 1], A: S({spine: [25, 0, 0], arm: [.12, .9, .5], fore: 12}), B: S({spine: [25, 0, 0], arm: [.12, -1, .1], fore: 12})},
  squat: {bar: 1, view: [1.4, .3, .9], tempo: [1.3, .3, 1.8, .2], A: S({arm: [.95, .25, -.25], fore: 130, thigh: [.12, -1, 0], shin: 0}), B: S({arm: [.95, .25, -.25], fore: 130, hinge: 38, spine: [4, 0, 0], thigh: [.25, -.1, 1], shin: 118, foot: -32})},
  legPress: {body: [-55, 0, 0], pos: [0, .55, .2], view: [1.4, .45, .6], A: {thigh: [.18, .3, 1], shin: 120, foot: -25, arm: [.3, -1, 0], fore: 20}, B: {thigh: [.15, -.3, 1], shin: 15, foot: 5, arm: [.3, -1, 0], fore: 20}},
  rdl: {bar: 1, view: [1.5, .35, .7], tempo: [1.2, .3, 1.8, .2], A: S({arm: [.1, -1, .02], fore: 4, thigh: [.05, -1, .04], shin: 8}), B: S({arm: [.1, -1, .05], fore: 4, hinge: 62, spine: [6, 0, 0], thigh: [.05, -1, .05], shin: 16})},
  deadlift: {bar: 1, view: [1.4, .25, .4], A: S({arm: [.12, -1, .1], fore: 4, hinge: 48, spine: [8, 0, 0], thigh: [.12, -.6, 1], shin: 85, foot: -22}), B: S({arm: [.1, -1, .02], fore: 4, thigh: [.05, -1, .02], shin: 4})},
  hyper: {body: [70, 0, 0], pos: [0, .55, -.2], view: [1.4, .3, .2], A: {spine: [45, 0, 0], chest: [30, 0, 0], arm: [.3, -1, .4], fore: 90}, B: {spine: [0, 0, 0], arm: [.3, -1, .4], fore: 90}},
  lunge: {db: 'v', view: [1.5, .3, .5], side: true, A: S({}), B: S({side: {L: {thigh: [.08, -.15, 1], shin: 95, foot: -15, arm: [.13, -1, .02], fore: 8}, R: {thigh: [.08, -1, -.5], shin: 95, foot: 40, arm: [.13, -1, .02], fore: 8}}})},
  legExt: {seat: 1, anchor: null, zoom: 1.15, view: [1.4, .35, .7], A: {...SIT, shin: 92}, B: {...SIT, shin: 6}},
  legCurl: {seat: 1, anchor: null, zoom: 1.15, view: [1.4, .35, .5], A: {...SIT, shin: 10}, B: {...SIT, shin: 115}},
  legCurlProne: {body: [90, 0, 0], pos: [0, .7, -.85], bench: {ext: .9, shift: .2}, view: [1.4, .5, .3], A: {arm: [.4, .3, 1], fore: 60, thigh: [0, -1, 0], shin: 5}, B: {arm: [.4, .3, 1], fore: 60, thigh: [0, -1, 0], shin: 110}},
  hipThrust: {anchor: 'feet', bar: 1, bench: {ext: .1, shift: .35, off: .14}, view: [1.6, .5, .5], tempo: [1, .5, 1.4, .2], A: {body: [-52, 0, 0], thighW: [.15, .25, 1], shin: 95, foot: -5, arm: [.38, -.9, .45], fore: 25}, B: {body: [-88, 0, 0], thighW: [.15, 0, 1], shin: 90, foot: 0, arm: [.38, -.9, .45], fore: 25}},
  glutekick: {view: [1.5, .35, .4], A: S({spine: [12, 0, 0], side: null}), B: S({spine: [12, 0, 0]})},
  calf: {db: 'v', zoom: 3.2, view: [1.3, .35, .9], tempo: [.8, .6, 1.4, .4], A: S({foot: -12}), B: S({foot: 30})},
  calfSeated: {seat: 1, anchor: null, zoom: 2.4, view: [1.3, .35, .9], A: {...SIT, foot: -12}, B: {...SIT, foot: 30}},
  crunch: {cable: [0, 2.0, .2], view: [1.4, .3, .8], A: S({spine: [5, 0, 0], thigh: [.1, -.1, 1], shin: 90, arm: [.5, 1, .3], fore: 140}), B: S({spine: [40, 0, 0], chest: [35, 0, 0], thigh: [.1, -.1, 1], shin: 90, arm: [.5, 1, .3], fore: 140})},
  legRaise: {pull: 1, pos: [0, .25, 0], view: [1.4, .2, .6], A: S({arm: [.4, 1, .05], fore: 5, thigh: [.04, -1, 0], shin: 5}), B: S({arm: [.4, 1, .05], fore: 5, spine: [15, 0, 0], thigh: [.06, .1, 1], shin: 10})},
  abwheel: {body: [75, 0, 0], pos: [0, .35, -.6], view: [1.4, .5, .3], A: {spine: [35, 0, 0], thigh: [.05, -.2, .9], shin: 95, arm: [.2, -.35, 1], fore: 4}, B: {spine: [5, 0, 0], thigh: [.05, -.7, .4], shin: 50, arm: [.15, .7, 1], fore: 4}}
};
POSES.lunge.A = S({side: {L: {thigh: [.08, -1, .1], shin: 8, arm: [.13, -1, .02], fore: 8}, R: {thigh: [.08, -1, -.1], shin: 8, arm: [.13, -1, .02], fore: 8}}});
POSES.lunge.B = POSES.lunge.B; POSES.glutekick.A = S({spine: [12, 0, 0], side: {L: {...STAND}, R: {...STAND, thigh: [.04, -1, .12]}}}); POSES.glutekick.B = S({spine: [12, 0, 0], side: {L: {...STAND}, R: {...STAND, thigh: [.04, -.7, -.7], shin: 10}}});

const MAP = {bench: 'dc smc csg cpm ddh dcm', benchDb: 'dch', incline: 'dib smi cpi', inclineDb: 'dih', seatPress: 'ccp', fly: 'ehp ehi icf', cableFly: 'ec cco', pecdeck: 'pdk', dips: 'dip dipm dip2 bd', pushup: 'pmp pms',
  ohp: 'dmb smm', ohpDb: 'dmh spm arn', lateral: 'el elp eli els', rearFly: 'oh opd ohb oip', facePull: 'fp rcd', shrug: 'sh shb shs shl shc',
  curl: 'ch ci ccn cm cmc cmx cmp cpo mbc', curlBar: 'cez cbd cpb', pushdown: 'tp tpv tpr mte', overheadExt: 'et eth eez eou', skull: 'bfz bfh clt', kickback: 'kb',
  row: 'rb rtb rsm', rowDb: 'rdd rh rhi rlm', rowSeated: 'thp rup', pulldown: 'tv tvn tvu', pullup: 'tr tlp chu tva', pullover: 'pb pbr pul',
  squat: 'sq hs smq fsq gsq ssq', legPress: 'pc mpr', rdl: 'sdt rdlh smr gm', deadlift: 'sdc hex lvd', hyper: 'hpe', lunge: 'fb fm fmb fss stp',
  legExt: 'le les', legCurl: 'lc lca lcs blc ghr', legCurlProne: 'lcl', hipThrust: 'ht gb sgb', glutekick: 'gk', calf: 'md mu msm mdk', calfSeated: 'ma',
  crunch: 'cp crm dcr rcr', legRaise: 'rj', abwheel: 'ab'};
const BY = {}; for (const [k, v] of Object.entries(MAP)) for (const id of v.split(' ')) BY[id] = k;
const OVR = {bfh: {bar: 0, db: 'h'}, ddh: {bar: 0, db: 'h'}};
export function poseOf(id) { const k = BY[id] || 'curl'; const p = POSES[k]; return Object.assign({key: k}, p, OVR[id] || {}, {A: p.A, B: p.B}); }
