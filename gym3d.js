// Trackr 3D exercise demo: a rigged muscle figure (built here from code, no downloaded model) that shows how each
// exercise moves and lights up the muscles it trains. three.js is loaded only when a demo is opened.
//
// The figure is a jointed rig (pelvis, spine, chest, neck, head, shoulder + upper-arm twist, elbow, wrist, hip, knee, ankle)
// with ~90 named muscle bellies parented to the bones, so any pose is a set of joint angles. Each muscle belongs to a
// region (chest, front delts, quads, ...), and a demo colours its target regions and makes them glow on the hard part of the rep.
//
// Angle conventions (degrees, left side; the right side is mirrored automatically, figure faces +Z, Y is up):
//   spine/chest/root x+ = bend forward          shoulder x- = raise arm forward, z+ = raise arm out to the side, y- = swing a raised arm forward
//   tw (upper-arm twist) + = external rotation   elbow x- = bend                hip x- = lift thigh forward (flexion), z+ = out to the side
//   knee x+ = bend                               ankle x+ = point toes (calf raise), x- = toes up

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
let T = null;

export const REGIONS = {
  chest: 'Chest (pecs)', frontDelt: 'Front delts', sideDelt: 'Side delts', rearDelt: 'Rear delts', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', traps: 'Traps', midBack: 'Middle back (rhomboids)', lats: 'Lats', lowerBack: 'Lower back (erectors)',
  abs: 'Abs', obliques: 'Obliques', glutes: 'Glutes', quads: 'Quads', hamstrings: 'Hamstrings', adductors: 'Inner thigh', calves: 'Calves', shins: 'Shins',
};

/* ---------- exercises ---------- */
// A = start of the rep, B = the hard end of the rep. tempo = [A->B, hold at B, B->A, pause at A] in seconds (from:'B' starts at B).
// anchor keeps a body point planted (feet, knees, toes) while the joints move, so the figure squats instead of floating.
const FEET = { j: ['anL', 'anR'], to: [0, 0.085, 0] };
export const EXERCISES = {
  bench: {
    title: 'Barbell bench press', primary: ['chest'], secondary: ['frontDelt', 'triceps'],
    cues: ['Lie with eyes under the bar, feet flat, shoulder blades pinched back.', 'Lower the bar to mid chest with elbows about 45 to 70 degrees from your body.', 'Press up and slightly back over the shoulders, without bouncing.'],
    props: ['bench', 'barbell'], cam: [1.9, 1.95, 1.2], target: [0, 0.65, -0.35],
    root: { p: [0, 0.6, 0.05], r: [-90, 0, 0] },
    A: { hip: [12, 0, 14], kn: [80, 0, 0], an: [-2, 0, 0], neck: [-8, 0, 0], sh: [0, 35, 70], tw: [-14, 0, 0], el: [-123, 0, 0] },
    B: { hip: [12, 0, 14], kn: [80, 0, 0], an: [-2, 0, 0], neck: [-8, 0, 0], sh: [-86, 0, 13], tw: [0, 0, 0], el: [-4, 0, 0] },
    tempo: [1.6, 0.3, 1.1, 0.5], from: 'B',
  },
  yraise: {
    title: 'Y cross cable lateral raise', primary: ['sideDelt'], secondary: ['frontDelt', 'traps'],
    cues: ['Stand between two low pulleys and take the opposite handle in each hand, crossed in front of your hips.', 'Sweep the arms up and out into a Y, thumbs up, elbows soft.', 'Stop around head height, then lower slowly back to the cross.'],
    props: ['cablesLow'], cam: [1.2, 1.5, 2.6], target: [0, 1.15, 0],
    anchor: FEET,
    A: { sh: [-18, 0, -22], el: [-12, 0, 0], tw: [10, 0, 0], hip: [0, 0, 4] },
    B: { sh: [0, -28, 138], el: [-12, 0, 0], tw: [30, 0, 0], hip: [0, 0, 4] },
    tempo: [1.2, 0.3, 1.8, 0.4],
  },
  pushdown: {
    title: 'Cable tricep pushdown', primary: ['triceps'], secondary: ['forearms'],
    cues: ['Face a high pulley, elbows tucked against your sides, slight forward lean.', 'Push the handle down until the arms are straight, squeezing the back of the arm.', 'Let it rise to about chest height without the elbows drifting forward.'],
    props: ['cableHigh'], cam: [2.2, 1.45, 1.4], target: [0, 1.15, 0.1],
    anchor: FEET,
    A: { root: [6, 0, 0], spine: [6, 0, 0], neck: [-8, 0, 0], sh: [-14, 0, 9], tw: [-38, 0, 0], el: [-112, 0, 0], hip: [-6, 0, 3], kn: [6, 0, 0] },
    B: { root: [6, 0, 0], spine: [6, 0, 0], neck: [-8, 0, 0], sh: [-6, 0, 9], tw: [-38, 0, 0], el: [-4, 0, 0], hip: [-6, 0, 3], kn: [6, 0, 0] },
    tempo: [0.9, 0.4, 1.6, 0.3],
  },
  rdl: {
    title: 'Romanian deadlift', primary: ['hamstrings', 'glutes'], secondary: ['lowerBack', 'forearms', 'traps'],
    cues: ['Stand tall with the bar at your thighs, knees soft.', 'Push the hips straight back and let the bar slide down the legs, back flat.', 'Stop when the hamstrings are stretched (around mid shin), then drive the hips forward to stand.'],
    props: ['barbell'], cam: [2.6, 1.3, 1.3], target: [0, 0.75, 0],
    anchor: FEET,
    A: { root: [0, 0, 0], hip: [-4, 0, 3], kn: [10, 0, 0], an: [-6, 0, 0], sh: [-6, 0, 10], tw: [-20, 0, 0], el: [-3, 0, 0] },
    B: { root: [66, 0, 0], spine: [4, 0, 0], neck: [-34, 0, 0], hip: [-80, 0, 3], kn: [22, 0, 0], an: [-8, 0, 0], sh: [-70, 0, 10], tw: [-20, 0, 0], el: [-3, 0, 0] },
    tempo: [2.0, 0.3, 1.4, 0.3],
  },
  squat: {
    title: 'Barbell back squat', primary: ['quads', 'glutes'], secondary: ['adductors', 'hamstrings', 'lowerBack'],
    cues: ['Bar on your upper back, feet about shoulder width, toes slightly out.', 'Sit down and back, knees tracking over the toes, chest up.', 'Go to at least thighs parallel, then drive up through the whole foot.'],
    props: ['barbellBack', 'rack'], cam: [2.6, 1.45, 1.9], target: [0, 0.9, 0],
    anchor: FEET,
    A: { hip: [-2, 0, 10], kn: [4, 0, 0], an: [-2, 0, -4], sh: [-49, 60, 54], tw: [45, 0, 0], el: [-139, 0, 0], neck: [0, 0, 0] },
    B: { root: [38, 0, 0], spine: [4, 0, 0], neck: [-30, 0, 0], hip: [-128, 0, 16], kn: [122, 0, 0], an: [-32, 0, -4], sh: [-49, 60, 54], tw: [45, 0, 0], el: [-139, 0, 0] },
    tempo: [1.9, 0.3, 1.3, 0.4],
  },
  calf: {
    title: 'Standing calf raise', primary: ['calves'], secondary: ['shins'],
    cues: ['Stand tall with the weight, balls of the feet planted.', 'Rise as high as you can onto the toes and pause at the top.', 'Lower all the way down under control for a full stretch.'],
    props: ['dumbbells'], cam: [2.2, 0.9, 1.3], target: [0, 0.55, 0],
    anchor: { j: ['toeL', 'toeR'], to: [0, 0.012, 0.17] },
    A: { sh: [0, 0, 7], tw: [-10, 0, 0], el: [-6, 0, 0], an: [-4, 0, 0] },
    B: { sh: [0, 0, 7], tw: [-10, 0, 0], el: [-6, 0, 0], an: [36, 0, 0] },
    tempo: [0.8, 0.8, 1.4, 0.4],
  },
  pallof: {
    title: 'Half-kneeling Pallof press', primary: ['abs', 'obliques'], secondary: ['glutes', 'frontDelt'],
    cues: ['Kneel side-on to the cable, the knee nearest the machine down, hips square.', 'Hold the handle at your sternum and press it straight out.', 'Resist the pull toward the machine, hold, then bring it back to the chest.'],
    props: ['cableSide', 'mat'], cam: [1.0, 1.35, 2.7], target: [0, 0.7, 0.2],
    anchor: { j: ['knL'], to: [null, 0.06, null] },
    A: { hipL: [8, 0, 4], knL: [92, 0, 0], anL: [62, 0, 0], hipR: [-88, 0, 4], knR: [90, 0, 0], anR: [-2, 0, 0], sh: [-12, 0, 8], tw: [-62, 0, 0], el: [-88, 0, 0] },
    B: { hipL: [8, 0, 4], knL: [92, 0, 0], anL: [62, 0, 0], hipR: [-88, 0, 4], knR: [90, 0, 0], anR: [-2, 0, 0], sh: [-86, 0, -7], tw: [-30, 0, 0], el: [-5, 0, 0] },
    tempo: [1.0, 1.5, 1.0, 0.5],
  },
  crunch: {
    title: 'Kneeling cable crunch', primary: ['abs'], secondary: ['obliques'],
    cues: ['Kneel facing a high pulley, rope held beside your head.', 'Curl the ribs down toward the hips, rounding the spine. The hips stay still.', 'Squeeze the abs at the bottom, then uncurl slowly.'],
    note: 'Shown as a kneeling cable crunch, the closest match for "Kneeling exercise".',
    props: ['cableHighFront', 'mat'], cam: [2.6, 1.3, 1.5], target: [0, 0.7, 0.1],
    anchor: { j: ['knL', 'knR'], to: [null, 0.06, null] },
    A: { root: [14, 0, 0], hip: [-14, 0, 5], kn: [90, 0, 0], an: [70, 0, 0], spine: [6, 0, 0], chest: [0, 0, 0], neck: [-6, 0, 0], sh: [-150, 0, 18], tw: [-20, 0, 0], el: [-128, 0, 0] },
    B: { root: [24, 0, 0], hip: [-24, 0, 5], kn: [90, 0, 0], an: [70, 0, 0], spine: [32, 0, 0], chest: [26, 0, 0], neck: [12, 0, 0], sh: [-150, 0, 18], tw: [-20, 0, 0], el: [-128, 0, 0] },
    tempo: [1.0, 0.6, 1.5, 0.3],
  },
  lateral: {
    title: 'Side delt (lateral raise)', primary: ['sideDelt'], secondary: ['traps', 'frontDelt'],
    cues: ['Stand tall, weights at your sides, slight bend in the elbows.', 'Raise the arms out to the side, leading with the elbows, to shoulder height.', 'Keep the shoulders down (no shrug) and lower slowly.'],
    props: ['dumbbells'], cam: [0.9, 1.5, 2.7], target: [0, 1.15, 0],
    anchor: FEET,
    A: { sh: [-8, 0, 10], tw: [-6, 0, 0], el: [-16, 0, 0], hip: [0, 0, 4] },
    B: { sh: [-8, -12, 86], tw: [-6, 0, 0], el: [-16, 0, 0], hip: [0, 0, 4] },
    tempo: [1.0, 0.4, 1.6, 0.4],
  },
  row: {
    title: 'Middle back (seated cable row)', primary: ['midBack'], secondary: ['lats', 'rearDelt', 'biceps'],
    cues: ['Sit tall, feet on the platform, knees soft, arms reaching forward.', 'Pull the handle to your lower ribs, squeezing the shoulder blades together.', 'Keep the chest up; let the arms stretch forward again without slumping.'],
    props: ['seat', 'cableLowFront'], cam: [2.3, 1.3, 1.4], target: [0, 0.8, 0.35],
    root: { p: [0, 0.6, 0] },
    A: { root: [16, 0, 0], hip: [-104, 0, 6], kn: [62, 0, 0], an: [-30, 0, 0], neck: [-10, 0, 0], sh: [-84, 0, -6], tw: [-30, 0, 0], el: [-6, 0, 0] },
    B: { root: [-4, 0, 0], hip: [-84, 0, 6], kn: [62, 0, 0], an: [-30, 0, 0], neck: [0, 0, 0], sh: [38, 0, 10], tw: [-30, 0, 0], el: [-128, 0, 0] },
    tempo: [1.0, 0.6, 1.6, 0.3],
  },
  crossSingle: {
    title: 'Single-arm cross cable (rear delt)', primary: ['rearDelt'], secondary: ['midBack', 'traps'],
    cues: ['Stand side-on, take the cable from the opposite side at shoulder height, arm across your chest.', 'Pull the arm out and back in a wide arc, elbow soft, until it is in line with your shoulders.', 'Squeeze the back of the shoulder, then return across the body slowly.'],
    note: 'Shown as a single-arm cross-body cable pull for the rear delt, the closest match for "Cross cable single".',
    props: ['cableCross'], cam: [0.6, 1.7, -2.6], target: [0, 1.2, 0],
    anchor: FEET,
    A: { shL: [0, -148, 86], twL: [0, 0, 0], elL: [-12, 0, 0], shR: [-4, 0, 8], elR: [-20, 0, 0], hip: [0, 0, 4] },
    B: { shL: [0, 14, 86], twL: [0, 0, 0], elL: [-12, 0, 0], shR: [-4, 0, 8], elR: [-20, 0, 0], hip: [0, 0, 4] },
    tempo: [1.0, 0.5, 1.5, 0.4],
  },
};

/* ---------- the figure ---------- */
const BASE = 0xcdbfb6, BONE = 0xb5aba5, HI1 = 0xe0243f, HI2 = 0xf59e0b;

function fibreTexture(){
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 64);
  for(let x = 0; x < 256; x += 2){ const v = 110 + Math.random()*60 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1 + (Math.random()*2 | 0), 64); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1); return t;
}

function buildFigure(){
  const fig = new T.Group(), J = {}, mats = {};
  const fibre = fibreTexture();
  const mat = region => {
    if(mats[region]) return mats[region];
    const m = region === 'bone'
      ? new T.MeshStandardMaterial({ color: BONE, roughness: 0.75, metalness: 0 })
      : new T.MeshStandardMaterial({ color: BASE, roughness: 0.58, metalness: 0, bumpMap: fibre, bumpScale: 0.6 });
    return (mats[region] = m);
  };
  const SPH = new T.SphereGeometry(1, 32, 22), limbs = {};
  const mk = (name, parent, x, y, z) => { const o = new T.Object3D(); o.name = name; o.position.set(x, y, z); o.rotation.order = 'XYZ'; parent.add(o); J[name] = o; return o; };
  const put = (m, bone, p, s, r) => { m.position.set(p[0], p[1], p[2]); m.scale.set(s[0], s[1], s[2]); m.rotation.set(r[0]*Math.PI/180, r[1]*Math.PI/180, r[2]*Math.PI/180); m.castShadow = true; m.receiveShadow = true; bone.add(m); return m; };
  // ellipsoid with its fibres (texture stripes) along the local Y axis
  const add = (bone, region, p, s, r = [0, 0, 0]) => put(new T.Mesh(SPH, mat(region)), bone, p, s, r);
  // a smooth tapered limb (rounded at both ends) hanging down -Y from the joint: the continuous body under the muscles
  const limbGeo = (len, r0, r1, bulge) => {
    const key = [len, r0, r1, bulge].join(); if(limbs[key]) return limbs[key];
    const pts = [];
    for(let i = 0; i <= 8; i++){ const a = i/8*Math.PI/2; pts.push(new T.Vector2(r0*Math.sin(a), r0*Math.cos(a))); }
    for(let i = 1; i < 14; i++){ const t = i/14; pts.push(new T.Vector2(r0 + (r1 - r0)*t + bulge*Math.sin(Math.PI*Math.pow(t, 0.8)), -len*t)); }
    for(let i = 0; i <= 8; i++){ const a = i/8*Math.PI/2; pts.push(new T.Vector2(r1*Math.cos(a), -len - r1*Math.sin(a))); }
    return (limbs[key] = new T.LatheGeometry(pts.reverse(), 28));
  };
  const limb = (bone, len, r0, r1, bulge = 0, sx = 1, sz = 1, p = [0, 0, 0]) => put(new T.Mesh(limbGeo(len, r0, r1, bulge), mat('bone')), bone, p, [sx, 1, sz], [0, 0, 0]);

  const root = mk('root', fig, 0, 1.0, 0);
  const spine = mk('spine', root, 0, 0.06, 0);
  const chest = mk('chest', spine, 0, 0.22, 0);
  const neck = mk('neck', chest, 0, 0.27, -0.015);
  const head = mk('head', neck, 0, 0.1, 0.01);

  // core volumes: pelvis, waist, ribcage, shoulder girdle, neck, head
  add(root, 'bone', [0, -0.035, -0.005], [0.158, 0.105, 0.112]);
  add(spine, 'bone', [0, 0.085, -0.008], [0.133, 0.15, 0.098]);
  add(chest, 'bone', [0, 0.1, -0.012], [0.155, 0.185, 0.118]);
  add(chest, 'bone', [0, 0.205, -0.02], [0.175, 0.065, 0.092]);
  limb(neck, 0.13, 0.05, 0.047, 0, 1, 1, [0, 0.11, 0]);
  add(head, 'bone', [0, 0.125, -0.008], [0.084, 0.1, 0.098]);
  add(head, 'bone', [0, 0.065, 0.028], [0.064, 0.072, 0.074]);
  add(head, 'bone', [0, 0.022, 0.05], [0.032, 0.026, 0.03]);
  add(head, 'bone', [0, 0.088, 0.088], [0.012, 0.022, 0.016], [-18, 0, 0]);   // nose, so you can tell which way he faces
  [-1, 1].forEach(s => add(head, 'bone', [0.083*s, 0.095, -0.005], [0.011, 0.024, 0.016]));   // ears

  // abs: three pairs of blocks over the stomach and a lower belly
  for(let i = 0; i < 3; i++) [-1, 1].forEach(s => add(spine, 'abs', [0.03*s, 0.035 + i*0.056, 0.083 - i*0.004], [0.028, 0.026, 0.02]));
  add(spine, 'abs', [0, -0.03, 0.078], [0.05, 0.045, 0.02]);

  const side = (s, S) => {
    const M = (bone, region, p, sc, r = [0, 0, 0]) => add(bone, region, [p[0]*s, p[1], p[2]], sc, [r[0], r[1]*s, r[2]*s]);
    // chest and back
    M(chest, 'chest', [0.068, 0.15, 0.083], [0.072, 0.086, 0.034], [0, 0, 80]);
    M(chest, 'chest', [0.058, 0.2, 0.072], [0.05, 0.06, 0.028], [0, 0, 64]);
    M(chest, 'bone', [0.105, 0.045, 0.06], [0.04, 0.06, 0.035], [0, 0, -10]);           // serratus / ribs
    M(chest, 'lats', [0.11, 0.06, -0.05], [0.042, 0.155, 0.075], [8, 16, -14]);
    M(spine, 'lats', [0.08, 0.17, -0.06], [0.045, 0.09, 0.04], [0, 0, -18]);
    M(chest, 'traps', [0.07, 0.24, -0.035], [0.03, 0.09, 0.04], [0, 0, 66]);
    M(chest, 'traps', [0.03, 0.055, -0.1], [0.03, 0.09, 0.022], [0, 0, 22]);          // lower traps
    M(chest, 'midBack', [0.05, 0.155, -0.106], [0.045, 0.07, 0.026], [0, 0, -30]);    // rhomboids + middle traps
    M(chest, 'rearDelt', [0.11, 0.15, -0.095], [0.045, 0.05, 0.024], [0, 0, 30]);     // infraspinatus/teres sit with the rear delts
    M(spine, 'lowerBack', [0.033, 0.075, -0.08], [0.03, 0.13, 0.03]);
    M(spine, 'obliques', [0.102, 0.08, 0.02], [0.036, 0.095, 0.068], [0, 0, 8]);
    M(chest, 'bone', [0.035, 0.285, 0.015], [0.016, 0.06, 0.018], [-22, 0, -22]);      // neck muscle
    M(root, 'glutes', [0.068, -0.085, -0.068], [0.078, 0.09, 0.066]);
    M(root, 'glutes', [0.115, -0.025, -0.032], [0.05, 0.055, 0.05]);

    // arm
    const sh = mk('sh' + S, chest, 0.178*s, 0.19, -0.015), tw = mk('tw' + S, sh, 0, 0, 0);
    limb(tw, 0.29, 0.046, 0.034, 0.002);
    M(tw, 'frontDelt', [0.008, -0.05, 0.03], [0.04, 0.085, 0.034], [-12, 0, 6]);
    M(tw, 'sideDelt', [0.033, -0.055, 0.0], [0.032, 0.085, 0.042], [0, 0, 8]);
    M(tw, 'rearDelt', [0.008, -0.05, -0.031], [0.04, 0.085, 0.033], [12, 0, 6]);
    M(tw, 'biceps', [0, -0.165, 0.022], [0.032, 0.09, 0.034]);
    M(tw, 'triceps', [-0.006, -0.14, -0.026], [0.034, 0.105, 0.034]);
    M(tw, 'triceps', [0.022, -0.115, -0.012], [0.024, 0.08, 0.028]);
    const el = mk('el' + S, tw, 0, -0.29, 0);
    limb(el, 0.25, 0.038, 0.024, 0.006, 0.9, 1);
    M(el, 'forearms', [0.012, -0.075, 0.008], [0.03, 0.1, 0.03]);
    M(el, 'forearms', [-0.013, -0.085, 0.012], [0.028, 0.095, 0.028]);
    const wr = mk('wr' + S, el, 0, -0.255, 0);
    M(wr, 'bone', [0, -0.045, 0.004], [0.016, 0.05, 0.042]);
    M(wr, 'bone', [0, -0.098, 0.008], [0.013, 0.035, 0.036]);
    M(wr, 'bone', [-0.012, -0.03, 0.04], [0.012, 0.03, 0.012], [20, 0, 0]);
    mk('grip' + S, wr, 0, -0.075, 0.012);

    // leg
    const hip = mk('hip' + S, root, 0.095*s, -0.07, 0);
    limb(hip, 0.43, 0.074, 0.046, 0.004);
    M(hip, 'quads', [0.0, -0.2, 0.042], [0.046, 0.17, 0.04], [-4, 0, 0]);
    M(hip, 'quads', [0.038, -0.22, 0.01], [0.04, 0.17, 0.046], [0, 0, 4]);
    M(hip, 'quads', [-0.028, -0.33, 0.03], [0.036, 0.08, 0.036]);
    M(hip, 'hamstrings', [0.016, -0.23, -0.04], [0.04, 0.16, 0.04]);
    M(hip, 'hamstrings', [-0.02, -0.235, -0.036], [0.036, 0.15, 0.036]);
    M(hip, 'adductors', [-0.04, -0.13, 0.0], [0.038, 0.12, 0.048], [0, 0, -10]);
    const kn = mk('kn' + S, hip, 0, -0.43, 0);
    add(kn, 'bone', [0, 0.005, 0.038], [0.026, 0.03, 0.016]);
    limb(kn, 0.42, 0.047, 0.03, 0.004);
    M(kn, 'calves', [0.02, -0.12, -0.03], [0.028, 0.095, 0.034]);
    M(kn, 'calves', [-0.018, -0.115, -0.033], [0.03, 0.1, 0.036]);
    M(kn, 'calves', [0, -0.22, -0.02], [0.034, 0.1, 0.028]);
    M(kn, 'shins', [0.016, -0.16, 0.024], [0.02, 0.13, 0.022]);
    const an = mk('an' + S, kn, 0, -0.42, 0);
    add(an, 'bone', [0, -0.04, 0.055], [0.044, 0.034, 0.115]);
    add(an, 'bone', [0, -0.04, -0.03], [0.036, 0.04, 0.04]);
    mk('toe' + S, an, 0, -0.075, 0.17);
  };
  side(1, 'L'); side(-1, 'R');
  return { fig, J, mats };
}

/* ---------- props ---------- */
function buildProps(list, scene){
  const P = { list, cables: [] };
  const metal = new T.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.35, metalness: 0.7 });
  const dark = new T.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6 });
  const pad = new T.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.8 });
  const box = (w, h, d, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; scene.add(b); return b; };
  const bar = (len, plates) => {
    const g = new T.Group();
    const rod = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, len, 12), metal); rod.rotation.z = Math.PI/2; g.add(rod);
    if(plates) [-1, 1].forEach(s => { const p = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.04, 28), dark); p.rotation.z = Math.PI/2; p.position.x = s*(len/2 - 0.2); p.castShadow = true; g.add(p); });
    scene.add(g); return g;
  };
  const dumbbell = () => {
    const g = new T.Group();
    const h = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.16, 10), metal); g.add(h);
    [-1, 1].forEach(s => { const b = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.05, 16), dark); b.position.y = s*0.1; b.castShadow = true; g.add(b); });
    return g;
  };
  const column = (x, z, h) => box(0.12, h, 0.12, dark, x, h/2, z);
  const cable = (from, n = 1) => { for(let i = 0; i < n; i++){ const g = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]); const l = new T.Line(g, new T.LineBasicMaterial({ color: 0x111111 })); scene.add(l); P.cables.push({ line: l, from: new T.Vector3(...from) }); } };
  for(const k of list){
    if(k === 'bench'){ box(0.3, 0.06, 1.25, pad, 0, 0.45, -0.38); box(0.08, 0.42, 0.08, metal, 0, 0.21, -0.85); box(0.08, 0.42, 0.08, metal, 0, 0.21, 0.1); box(0.06, 1.15, 0.06, metal, 0.55, 0.575, -0.62); box(0.06, 1.15, 0.06, metal, -0.55, 0.575, -0.62); }
    if(k === 'barbell') P.barbell = bar(1.8, true);
    if(k === 'barbellBack') P.barbellBack = bar(1.8, true);
    if(k === 'rack'){ [-1, 1].forEach(s => box(0.07, 1.7, 0.07, metal, s*0.75, 0.85, -0.25)); }
    if(k === 'dumbbells'){ P.dbs = ['L', 'R'].map(() => { const d = dumbbell(); scene.add(d); return d; }); }
    if(k === 'seat'){ box(0.34, 0.08, 0.5, pad, 0, 0.42, -0.05); box(0.1, 0.38, 0.1, metal, 0, 0.19, -0.05); box(0.4, 0.3, 0.06, dark, 0, 0.2, 0.86); box(0.14, 0.05, 1.3, metal, 0, 0.025, 0.4); }
    if(k === 'mat') box(0.7, 0.02, 1.0, pad, 0, 0.01, 0);
    if(k === 'cablesLow'){ column(-0.85, 0.2, 2.1); column(0.85, 0.2, 2.1); cable([-0.8, 0.12, 0.2]); cable([0.8, 0.12, 0.2]); P.crossed = true; }
    if(k === 'cableHigh'){ column(0, 0.62, 2.2); cable([0, 2.05, 0.55]); P.handle = bar(0.32, false); }
    if(k === 'cableHighFront'){ column(0, 0.8, 2.2); cable([0, 2.0, 0.72], 2); }
    if(k === 'cableSide'){ column(1.0, 0.25, 2.1); cable([0.93, 0.95, 0.25]); }
    if(k === 'cableLowFront'){ cable([0, 0.42, 0.88]); P.handle = bar(0.24, false); }
    if(k === 'cableCross'){ column(-0.95, 0.15, 2.1); cable([-0.88, 1.4, 0.15]); }
  }
  return P;
}

/* ---------- posing ---------- */
const D = Math.PI/180;
const KEYS = ['root', 'spine', 'chest', 'neck', 'head', 'sh', 'tw', 'el', 'wr', 'hip', 'kn', 'an'];
const SIDED = { sh: 1, tw: 1, el: 1, wr: 1, hip: 1, kn: 1, an: 1 };
function resolve(pose){   // -> { jointName: [x,y,z] } with the right side mirrored
  const out = {};
  for(const k of KEYS){
    if(SIDED[k]){
      for(const S of ['L', 'R']){
        let v = pose[k + S] || pose[k]; if(!v) continue;
        if(k === 'tw') v = [0, v[0], 0];   // the twist is one angle about the upper arm's own axis
        out[k + S] = S === 'R' ? [v[0], -v[1], -v[2]] : v;   // give R-only values as the mirrored (left-side) angles too
      }
    } else if(pose[k]) out[k] = pose[k];
  }
  return out;
}
const ease = t => t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;

export async function show(host, id, opts = {}){
  if(!T) T = await import(THREE_URL);
  const ex = EXERCISES[id]; if(!ex) throw new Error('no demo for ' + id);
  const W = () => host.clientWidth || 360, H = () => host.clientHeight || 420;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.capture });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W(), H());
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement); renderer.domElement.style.touchAction = 'none'; renderer.domElement.style.display = 'block';

  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xf2f0ff, 0x4a4038, 1.1));
  const key = new T.DirectionalLight(0xffffff, 2.2); key.position.set(2.2, 4, 3); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.2, bottom: -0.6, near: 0.5, far: 10 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new T.DirectionalLight(0x9ec5ff, 1.1); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const floor = new T.Mesh(new T.CircleGeometry(2.2, 48), new T.ShadowMaterial({ opacity: 0.28 })); floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; scene.add(floor);
  const ring = new T.Mesh(new T.RingGeometry(1.9, 1.93, 64), new T.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.35 })); ring.rotation.x = -Math.PI/2; ring.position.y = 0.001; scene.add(ring);

  const { fig, J, mats } = buildFigure(); scene.add(fig);
  const props = buildProps(ex.props || [], scene);
  if(props.dbs){ props.dbs.forEach((d, i) => { scene.remove(d); J['grip' + (i ? 'R' : 'L')].add(d); d.position.set(0, 0, 0); d.rotation.set(0, 0, Math.PI/2); }); }

  // colour the targets
  ex.primary.forEach(r => mats[r] && (mats[r].color.setHex(HI1), mats[r].emissive.setHex(HI1)));
  ex.secondary.forEach(r => mats[r] && (mats[r].color.setHex(HI2), mats[r].emissive.setHex(HI2)));

  const A = resolve(ex.A), B = resolve(ex.B), base = ex.root || {};
  const tmp = new T.Vector3(), tmp2 = new T.Vector3();
  const gp = n => J[n].getWorldPosition(new T.Vector3());
  function pose(k){   // k: 0 = A, 1 = B
    for(const n in J){ if(n === 'root') continue; J[n].rotation.set(0, 0, 0); }
    const br = base.r || [0, 0, 0];
    for(const n of new Set([...Object.keys(A), ...Object.keys(B)])){
      const a = A[n] || [0, 0, 0], b = B[n] || [0, 0, 0], v = [0, 1, 2].map(i => (a[i] + (b[i] - a[i])*k)*D);
      if(n === 'root') continue;
      J[n].rotation.set(v[0], v[1], v[2]);
    }
    const ra = A.root || [0, 0, 0], rb = B.root || [0, 0, 0];
    J.root.rotation.set((br[0] + ra[0] + (rb[0] - ra[0])*k)*D, (br[1] + ra[1] + (rb[1] - ra[1])*k)*D, (br[2] + ra[2] + (rb[2] - ra[2])*k)*D);
    J.root.position.set(...(base.p || [0, 1.0, 0]));
    fig.updateMatrixWorld(true);
    if(ex.anchor){
      tmp.set(0, 0, 0); ex.anchor.j.forEach(n => tmp.add(gp(n))); tmp.divideScalar(ex.anchor.j.length);
      const to = ex.anchor.to;
      J.root.position.x += to[0] == null ? 0 : to[0] - tmp.x;
      J.root.position.y += to[1] == null ? 0 : to[1] - tmp.y;
      J.root.position.z += to[2] == null ? 0 : to[2] - tmp.z;
      fig.updateMatrixWorld(true);
    }
    // props follow the hands
    const gl = gp('gripL'), gr = gp('gripR'), mid = tmp2.copy(gl).add(gr).multiplyScalar(0.5);
    if(props.barbell){ props.barbell.position.copy(mid); props.barbell.lookAt(mid.clone().add(new T.Vector3(0, 0, 1))); props.barbell.rotation.set(0, Math.atan2(-(gl.z - gr.z), gl.x - gr.x), 0); }
    if(props.barbellBack){ const c = J.chest.localToWorld(new T.Vector3(0, 0.235, -0.105)); props.barbellBack.position.copy(c); props.barbellBack.rotation.set(0, 0, 0); }
    if(props.handle){ props.handle.position.copy(mid); props.handle.rotation.set(0, Math.atan2(-(gl.z - gr.z), gl.x - gr.x), 0); }
    props.cables.forEach((c, i) => {
      let to = mid;
      if(props.crossed) to = c.from.x < 0 ? gl : gr;         // each hand holds the cable from the other side
      else if(props.cables.length === 2) to = i ? gr : gl;    // rope: one end per hand
      else if(ex.props.includes('cableCross')) to = gl;
      const p = c.line.geometry.attributes.position; p.setXYZ(0, c.from.x, c.from.y, c.from.z); p.setXYZ(1, to.x, to.y, to.z); p.needsUpdate = true;
    });
  }

  // camera + drag to orbit, wheel / pinch to zoom
  const cam = new T.PerspectiveCamera(36, W()/H(), 0.05, 50);
  const tgt = new T.Vector3(...ex.target), off = new T.Vector3(...ex.cam).sub(tgt);
  const orb = { r: off.length(), az: Math.atan2(off.x, off.z), el: Math.asin(off.y/off.length()) };
  const place = () => { cam.position.set(tgt.x + orb.r*Math.cos(orb.el)*Math.sin(orb.az), tgt.y + orb.r*Math.sin(orb.el), tgt.z + orb.r*Math.cos(orb.el)*Math.cos(orb.az)); cam.lookAt(tgt); };
  place();
  const el = renderer.domElement, pts = new Map(); let pinch = 0, spin = !opts.capture;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); spin = false; });
  el.addEventListener('pointermove', e => {
    if(!pts.has(e.pointerId)) return;
    const [x0, y0] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if(pts.size === 1){ orb.az -= (e.clientX - x0)*0.01; orb.el = Math.max(-0.15, Math.min(1.35, orb.el + (e.clientY - y0)*0.008)); }
    else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if(pinch) orb.r = Math.max(1, Math.min(6, orb.r*pinch/d)); pinch = d; }
    place();
  });
  const up = e => { pts.delete(e.pointerId); pinch = 0; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); orb.r = Math.max(1, Math.min(6, orb.r*(1 + Math.sign(e.deltaY)*0.08))); place(); }, { passive: false });

  // the rep loop
  const [t1, t2, t3, t4] = ex.tempo, cyc = t1 + t2 + t3 + t4, fromB = ex.from === 'B';
  let t = 0, last = performance.now(), raf = 0, speed = 1, paused = false, alive = true;
  const phase = t => { t %= cyc; return t < t1 ? ease(t/t1) : t < t1 + t2 ? 1 : t < t1 + t2 + t3 ? 1 - ease((t - t1 - t2)/t3) : 0; };
  const frame = now => {
    if(!alive) return;
    const dt = Math.min(0.1, (now - last)/1000); last = now;
    if(!paused) t += dt*speed;
    if(spin) orb.az += dt*0.12, place();
    let k = phase(t); if(fromB) k = 1 - k;          // the bench starts at lockout (B), lowers to A and presses back
    const effort = k;                               // B is the loaded end of every rep
    pose(k);
    const glow = 0.12 + 0.4*effort;
    ex.primary.forEach(r => mats[r] && (mats[r].emissiveIntensity = glow));
    ex.secondary.forEach(r => mats[r] && (mats[r].emissiveIntensity = glow*0.5));
    renderer.render(scene, cam);
    raf = requestAnimationFrame(frame);
  };
  const resize = () => { renderer.setSize(W(), H()); cam.aspect = W()/H(); cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host);
  pose(fromB ? 1 : 0);
  raf = requestAnimationFrame(frame);
  return {
    ex,
    setPaused(p){ paused = p; }, setSpeed(s){ speed = s; },
    seek(k){ paused = true; t = k*cyc; },          // for tests / screenshots: 0..1 through the rep
    joint(n){ return J[n].getWorldPosition(new T.Vector3()).toArray().map(v => +v.toFixed(3)); },
    view(az, elv){ orb.az = az; if(elv != null) orb.el = elv; spin = false; place(); },
    stop(){ alive = false; cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.forceContextLoss(); el.remove();
      scene.traverse(o => { if(o.geometry) o.geometry.dispose(); }); Object.values(mats).forEach(m => m.dispose()); },
  };
}
