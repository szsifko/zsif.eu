import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

//illustration look: flat toon bands plus a dark ink outline, like a drawing
//soft shading ramp: still flat and illustrated, but without hard light bands across the body
const toonSteps = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 195, 195, 195, 255, 235, 235, 235, 255, 255, 255, 255, 255]), 4, 1);
toonSteps.minFilter = THREE.LinearFilter;
toonSteps.magFilter = THREE.LinearFilter;
toonSteps.needsUpdate = true;
//shared with the scenery so house and fence get the same illustrated shading
export const toonGradient = toonSteps;

const toonMaterial = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap: toonSteps,
});

//shiny like a wet nose, the highlight keeps a black nose readable on black fur
const noseMaterial = new THREE.MeshPhongMaterial({
  vertexColors: true,
  shininess: 90,
  specular: 0x8a8a8a,
});

//almond shaped cat eye: inner corner at the left, slightly lower than the outer one
export function createEyeTexture(eyeColor) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const almond = new Path2D();
  almond.moveTo(18, 146);
  almond.bezierCurveTo(70, 30, 190, 22, 238, 104);
  almond.bezierCurveTo(212, 214, 84, 236, 18, 146);
  const base = new THREE.Color(eyeColor);
  const light = base.clone().offsetHSL(0, 0.05, 0.18);
  const dark = base.clone().offsetHSL(0, 0, -0.22);
  const iris = ctx.createRadialGradient(128, 128, 0, 128, 128, 120);
  iris.addColorStop(0, `#${light.getHexString()}`);
  iris.addColorStop(0.45, `#${base.getHexString()}`);
  iris.addColorStop(1, `#${dark.getHexString()}`);
  ctx.fillStyle = iris;
  ctx.fill(almond);
  ctx.save();
  ctx.clip(almond);
  //thin rays in the iris
  ctx.strokeStyle = `#${dark.getHexString()}55`;
  ctx.lineWidth = 3;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 30);
    ctx.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
    ctx.stroke();
  }
  //vertical slit pupil
  ctx.fillStyle = '#0b0b0d';
  ctx.beginPath();
  ctx.ellipse(128, 128, 15, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  //shadow of the upper lid gives depth
  const lid = ctx.createLinearGradient(0, 30, 0, 110);
  lid.addColorStop(0, 'rgba(10, 10, 20, 0.55)');
  lid.addColorStop(1, 'rgba(10, 10, 20, 0)');
  ctx.fillStyle = lid;
  ctx.fillRect(0, 0, size, size);
  //catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(160, 86, 17, 14, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(100, 172, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  //dark rim like eyeliner
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.stroke(almond);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//flat dome with uvs projected from the front, inner corner towards the nose
export function createEyeGeometry(side) {
  const geo = new THREE.SphereGeometry(1, 24, 16);
  geo.scale(0.034, 0.029, 0.007);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + (side * pos.getX(i) / 0.034) * 0.5, 0.5 + (pos.getY(i) / 0.029) * 0.5);
  }
  return geo;
}

const INK = '#1b1a20';
const INK_WIDTH = 0.0045;

//thinner line for fine details like the ear tufts
const INK_WIDTH_THIN = 0.002;
//hairline for soft fur edges like the mane
const INK_WIDTH_HAIR = 0.001;
//barely-there line for the lynx tip hairs
const INK_WIDTH_FINE = 0.0006;
//head and ears are small, the full body line looks too heavy there
const INK_WIDTH_HEAD = 0.0045;

//inverted hull: back faces pushed out along the normal draw the contour line
function createOutlineMaterial(width) {
  const mat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed += normalize(normal) * ${width.toFixed(4)};`,
    );
  };
  //without an own cache key three.js reuses the first compiled outline shader for every width
  mat.customProgramCacheKey = () => `outline-${width}`;
  return mat;
}

const outlineMaterial = createOutlineMaterial(INK_WIDTH);
const thinOutlineMaterial = createOutlineMaterial(INK_WIDTH_THIN);
const hairOutlineMaterial = createOutlineMaterial(INK_WIDTH_HAIR);
const fineOutlineMaterial = createOutlineMaterial(INK_WIDTH_FINE);
const headOutlineMaterial = createOutlineMaterial(INK_WIDTH_HEAD);

const INK_DAY = new THREE.Color(INK);
const INK_NIGHT = new THREE.Color('#5b6684');

//a muted grey blue contour at night, just enough to keep the cats apart from the dark sky
export function setInkNight(k) {
  outlineMaterial.color.lerpColors(INK_DAY, INK_NIGHT, k);
  thinOutlineMaterial.color.copy(outlineMaterial.color);
  hairOutlineMaterial.color.copy(outlineMaterial.color);
  fineOutlineMaterial.color.copy(outlineMaterial.color);
  headOutlineMaterial.color.copy(outlineMaterial.color);
}

const v = new THREE.Vector3();
const c = new THREE.Color();

function transformMatrix(offset = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...offset),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale),
  );
}

const BLUR_RADIUS = 0.02;
const BLUR_OFFSETS = [
  [0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  [0.7, 0.7, 0], [-0.7, -0.7, 0], [0.7, 0, 0.7], [-0.7, 0, -0.7], [0, 0.7, -0.7], [0, -0.7, 0.7],
].map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(BLUR_RADIUS));
const sample = new THREE.Vector3();
const sum = new THREE.Color();

//welded, smooth shaded surface; colors per vertex blend softly across each triangle,
//so pattern edges follow smooth lines instead of stepping along the triangle edges
function surface(source, matrix, paint) {
  source.deleteAttribute('normal');
  source.deleteAttribute('uv');
  const geo = mergeVertices(source);
  geo.applyMatrix4(matrix);
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const paintFn = typeof paint === 'function' ? paint : () => paint;
  const blur = typeof paint === 'function';
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (blur) {
      //average the pattern over a small neighbourhood, softens every edge evenly
      sum.setRGB(0, 0, 0);
      for (const o of BLUR_OFFSETS) {
        c.set(paintFn(sample.copy(v).add(o)));
        sum.r += c.r;
        sum.g += c.g;
        sum.b += c.b;
      }
      c.setRGB(sum.r / BLUR_OFFSETS.length, sum.g / BLUR_OFFSETS.length, sum.b / BLUR_OFFSETS.length);
    } else {
      c.set(paint);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

const TUFTS = 16;

//maine coon mane: ellipsoid whose lower half is pulled down into pointed fur tufts,
//longest at the chest so it forms a shaggy bib
function ruff({ radii, offset, rotation }, paint) {
  const source = new THREE.IcosahedronGeometry(1, 5);
  source.deleteAttribute('normal');
  source.deleteAttribute('uv');
  const geo = mergeVertices(source);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const turns = ((Math.atan2(v.x, v.z) / (Math.PI * 2)) * TUFTS + TUFTS) % 1;
    const tuft = (1 - Math.abs(2 * turns - 1)) * (0.75 + 0.25 * Math.sin(Math.atan2(v.x, v.z) * 5));
    const lower = THREE.MathUtils.smoothstep(-v.y, -0.2, 0.9);
    const chest = 1 + 0.4 * Math.max(0, -v.z);
    v.y -= tuft * lower * 2.5 * chest;
    //lower half hangs like a skirt instead of curving inwards, so it covers the top of the front legs
    const skirt = 1 + 0.3 * lower;
    v.x *= skirt + 0.18 * lower * tuft;
    v.z *= skirt + 0.06 * lower * tuft;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  return surface(geo, transformMatrix(offset, rotation, radii), paint);
}

const RUMP_RINGS = 64;
const RUMP_SIDES = 72;

//haunches built ring by ring from a side profile, so the back line can be straight
//instead of the bulge an ellipsoid always has; all profile values are unscaled cat units
function rump({ height, width, back, front, centerZ, roundness = 0 }, paint) {
  const positions = [];
  const index = [];
  for (let r = 0; r < RUMP_RINGS; r++) {
    const t = r / (RUMP_RINGS - 1);
    //quick rounding at the bottom so it sits flat; the upper part eases in gradually
    //so the back line flows into the torso without a kink
    const bottomCap = Math.sqrt(Math.min(1, t / 0.06));
    const topCap = Math.cos(THREE.MathUtils.smoothstep(t, 0.55, 1) * Math.PI / 2);
    const cap = bottomCap * topCap;
    const ease = THREE.MathUtils.smoothstep(t, 0.2, 1);
    const w = THREE.MathUtils.lerp(width[0], width[1], ease) * cap;
    //rounded bulge in the middle of the back line, like the curve of the thighs
    const zb = (THREE.MathUtils.lerp(back[0], back[1], ease) + roundness * Math.sin(Math.PI * t)) * cap;
    const zf = THREE.MathUtils.lerp(front[0], front[1], ease) * cap;
    for (let s = 0; s < RUMP_SIDES; s++) {
      const a = (s / RUMP_SIDES) * Math.PI * 2;
      const sin = Math.sin(a);
      positions.push(Math.cos(a) * w, t * height, centerZ + sin * (sin > 0 ? zb : zf));
      if (r < RUMP_RINGS - 1) {
        const next = (s + 1) % RUMP_SIDES;
        const i0 = r * RUMP_SIDES + s;
        const i1 = r * RUMP_SIDES + next;
        const i2 = (r + 1) * RUMP_SIDES + s;
        const i3 = (r + 1) * RUMP_SIDES + next;
        index.push(i0, i2, i1, i1, i2, i3);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(index);
  return surface(geo, new THREE.Matrix4(), paint);
}

function blob({ radii, offset, rotation, detail = 5 }, paint) {
  return surface(new THREE.IcosahedronGeometry(1, detail), transformMatrix(offset, rotation, radii), paint);
}

function shape(geo, { offset, rotation } = {}, paint) {
  return surface(geo, transformMatrix(offset, rotation), paint);
}

//outlined: true for the normal contour, 'head' / 'thin' / 'hair' / 'fine' for finer lines, false for none
function addPart(parent, geo, cat, outlined) {
  const mesh = new THREE.Mesh(geo, toonMaterial);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.cat = cat;
  parent.add(mesh);
  if (outlined) {
    const outlineMat = { thin: thinOutlineMaterial, hair: hairOutlineMaterial, fine: fineOutlineMaterial, head: headOutlineMaterial }[outlined] ?? outlineMaterial;
    const outline = new THREE.Mesh(geo, outlineMat);
    outline.raycast = () => {};
    parent.add(outline);
  }
  return mesh;
}

export function createCat(cfg) {
  const { paint, scale, longhair } = cfg;
  const b = cfg.bulk;

  const cat = {
    name: cfg.name,
    root: new THREE.Group(),
    body: new THREE.Group(),
    head: new THREE.Group(),
    eyes: [],
    ears: [],
    tail: [],
    //runtime state
    facing: false,
    yaw: 0,
    turnFrom: 0,
    turnTo: 0,
    turnProgress: 1,
    headYaw: 0,
    headPitch: 0,
    blinkAt: 1 + Math.random() * 3,
    twitchAt: 2 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
  };
  cat.root.add(cat.body);
  cat.body.scale.setScalar(scale);


  //sitting body: haunches (straight back line from the torso down to the tail), torso, chest ruff
  addPart(cat.body, rump({
    height: 0.53,
    //narrow at the bottom: like on a real cat the thighs form the outer haunches
    width: [0.13 * b, 0.11 * b],
    back: [0.17 * b, 0.08 * b],
    front: [0.12 * b, 0.07 * b],
    centerZ: 0.0,
    roundness: 0.045 * b,
  }, paint.body), cat, true);
  //maine coons get a slimmer shoulder core; the mane provides their volume
  const shoulder = longhair ? 0.87 : 1;
  addPart(cat.body, blob({ radii: [0.16 * b * shoulder * (cfg.torsoWidth ?? 1), 0.25, 0.15 * b * shoulder], offset: [0, 0.39, -0.05], rotation: [-0.12, 0, 0], detail: 5 }, paint.body), cat, true);
  if (longhair) {
    //thin contour: the full body line made the tufts look like scribbles across the shoulders
    addPart(cat.body, ruff({ radii: [0.155 * b, 0.11, 0.13 * b], offset: [0, 0.52, -0.06] }, paint.body), cat, 'thin');
  }

  //front legs stand in front of the haunches, slightly angled forward
  //maine coon legs sit a bit further back so they disappear under the mane
  const legZ = (longhair ? -0.155 : -0.17) * b;
  //legs reach up into the chest; maine coons a bit further, under the mane
  const legLength = longhair ? 0.37 : 0.35;
  for (const s of [-1, 1]) {
    //enough rings along the leg, otherwise the white sock color smears up the whole leg
    addPart(cat.body, shape(new THREE.CapsuleGeometry(0.038, legLength, 12, 24, 24), { offset: [s * 0.06 * b, legLength / 2 + 0.04, legZ], rotation: [0.12, 0, 0] }, paint.leg), cat, true);
    addPart(cat.body, blob({ radii: [0.044, 0.03, 0.06], offset: [s * 0.06 * b, 0.03, legZ - 0.035], detail: 3 }, paint.paw), cat, true);
  }

  //hind legs like a real sitting cat: tall upright thigh oval resting on the fence,
  //the long hind foot lies flat beneath it and reaches forward next to the front paws
  for (const s of [-1, 1]) {
    addPart(cat.body, blob({
      radii: [0.05 * b, 0.14, 0.075],
      offset: [s * 0.15 * b, 0.14, -0.04],
      rotation: [0.1, 0, s * 0.04],
    }, paint.thigh ?? paint.body), cat, true);
    addPart(cat.body, blob({ radii: [0.032, 0.022, 0.11], offset: [s * 0.13 * b, 0.022, -0.15], detail: 4 }, paint.hindFoot ?? paint.leg), cat, true);
  }

  //head
  cat.head.position.set(0, longhair ? 0.69 : 0.66, longhair ? -0.12 : -0.1);
  cat.body.add(cat.head);
  const cheeks = longhair ? 0.14 : 0.13;
  addPart(cat.head, blob({ radii: [cheeks, 0.112, 0.118], detail: 5 }, paint.head), cat, 'head');
  //blaze lines between the eyes: own thin meshes lying on the forehead,
  //painting them into the head mesh gets jagged; x moves a line off the centre
  for (const { color, width, length, x = 0, y = 0.03, from, to } of [].concat(cfg.blaze ?? [])) {
    if (from !== undefined) {
      //stripe running over the skull: follows the head surface from the forehead (angle from)
      //over the crown to the back of the head (angle to), slightly fanning out
      const points = [];
      for (let i = 0; i <= 10; i++) {
        const a = from + (to - from) * (i / 10);
        const px = x * (1 + (i / 10) * 0.6);
        const k = Math.sqrt(Math.max(0, 1 - (px / cheeks) ** 2)) * 1.012;
        points.push(new THREE.Vector3(px, 0.112 * k * Math.sin(a), -0.118 * k * Math.cos(a)));
      }
      addPart(cat.head, surface(taperedHair(points, width, 0.7), new THREE.Matrix4(), color), cat, false);
      continue;
    }
    //short line on the forehead: lines further out sit a bit further back and fan out slightly
    const z = -0.112 + Math.abs(x) * 0.25;
    addPart(cat.head, blob({ radii: [width, length, 0.004], offset: [x, y, z], rotation: [0.3, -x * 4, -x * 6], detail: 3 }, color), cat, false);
  }
  addPart(cat.head, blob({ radii: [0.064, 0.044, 0.046], offset: [0, -0.04, -0.098], detail: 3 }, paint.head), cat, 'head');
  addPart(cat.head, blob({ radii: [0.019, 0.012, 0.012], offset: [0, -0.016, -0.143], detail: 3 }, cfg.noseColor), cat, false).material = noseMaterial;
  addMouth(cat.head, cfg.mouthColor, 2);

  //tongue hidden in the mouth, comes out now and then to lick over the lips
  const tongue = createTongue();
  tongue.root.position.copy(onMuzzle(0, -0.046));
  tongue.root.position.z -= 0.004;
  tongue.root.visible = false;
  //maine coons have the bigger mouths
  tongue.root.scale.setScalar(longhair ? 1.8 : 1.4);
  cat.head.add(tongue.root);
  cat.tongue = { ...tongue, lickAt: 3 + Math.random() * 6, time: -1, side: 1, amount: 0 };

  //eyes: flat painted almonds that sit in the head instead of bulging out of it
  const eyeMaterial = new THREE.MeshBasicMaterial({ map: createEyeTexture(cfg.eyeColor), alphaTest: 0.5 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.052, 0.018, -0.1035);
    eye.rotation.y = s * -0.35;
    const mesh = new THREE.Mesh(createEyeGeometry(s), eyeMaterial);
    mesh.userData.cat = cat;
    eye.add(mesh);
    cat.head.add(eye);
    cat.eyes.push(eye);
  }

  //ears with maine coon lynx tips
  const earScale = longhair ? 1.2 : 1;
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.072, 0.075, 0.005);
    ear.rotation.set(-0.08, 0, s * -0.32);
    ear.scale.setScalar(earScale);
    addPart(ear, shape(new THREE.ConeGeometry(0.05, 0.115, 12, 3), { offset: [0, 0.055, 0.004], rotation: [0, 0, 0] }, paint.ear), cat, 'head');
    addPart(ear, shape(new THREE.ConeGeometry(0.03, 0.085, 10, 2), { offset: [0, 0.045, -0.022], rotation: [-0.12, 0, 0] }, paint.innerEar), cat, false);
    if (longhair) {
      //lynx tips: a slim, pointed tuft of fine tapering hairs growing out of the ear tip;
      //the hairs spread a little at the base and converge again towards one long tip
      const strands = [[-0.22, 0.05], [-0.1, 0.066], [0.02, 0.082], [0.12, 0.064], [0.24, 0.048]];
      strands.forEach(([angle, length], i) => {
        const a = angle * s;
        const root = new THREE.Vector3(-Math.sin(a) * 0.01, 0.096, 0.004 + (i % 2) * 0.002);
        const dir = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
        const mid = root.clone().addScaledVector(dir, length * 0.55);
        //tips lean back towards the centre, so the tuft ends in a point
        const tip = root.clone().addScaledVector(dir, length).add(new THREE.Vector3(Math.sin(a) * length * 0.45, 0, 0));
        addPart(ear, surface(taperedHair([root, mid, tip], 0.0022, 0.92), new THREE.Matrix4(), paint.tuft), cat, false).castShadow = false;
      });
    }
    //ear furnishings: fine light hairs growing out of the inner ear, curving up and outwards
    if (cfg.earHair) {
      const { count, length, color } = cfg.earHair;
      for (let i = 0; i < count; i++) {
        const k = count === 1 ? 0.5 : i / (count - 1);
        const len = length * (0.75 + 0.25 * Math.sin(k * Math.PI));
        //fan from the inner side of the ear towards the outer side
        const a = s * (-0.35 + k * 0.7);
        const baseY = 0.018 + k * 0.035;
        const strand = shape(new THREE.ConeGeometry(0.003, len, 4, 1, true), {
          offset: [-Math.sin(a) * len / 2 + s * (k - 0.5) * 0.02, baseY + Math.cos(a) * len / 2, -0.03 - len * 0.25],
          rotation: [-0.5, 0, a],
        }, color);
        addPart(ear, strand, cat, false).castShadow = false;
      }
    }
    cat.head.add(ear);
    cat.ears.push({ group: ear, side: s, baseZ: ear.rotation.z });
  }

  //whiskers: tapered, gently curved hairs rooted in rows on the whisker pads,
  //plus a few long eyebrow whiskers above the eyes
  const { count: whiskerCount, reach } = cfg.whiskers;
  const whiskerGroup = new THREE.Group();
  cat.whiskerSides = [];
  for (const s of [-1, 1]) {
    //each side in its own group so it can twitch on its own
    const side = new THREE.Group();
    side.position.set(s * 0.03, -0.04, -0.13);
    whiskerGroup.add(side);
    cat.whiskerSides.push({
      group: side,
      side: s,
      twitch: { wait: Math.random() * 5, t: -1 },
      flick: { wait: Math.random() * 4, t: -1 },
    });
    for (let i = 0; i < whiskerCount; i++) {
      //wide fan from slightly up to clearly down, roots staggered in rows on the pad
      const k = i / (whiskerCount - 1);
      const root = new THREE.Vector3(s * (i % 3) * 0.006, 0.008 - k * 0.022, (i % 3) * 0.004);
      const angle = 0.3 - k * 0.8;
      const len = reach * (0.82 + 0.3 * hash(i * 7 + s));
      const dir = new THREE.Vector3(s * Math.cos(angle), Math.sin(angle), -0.3);
      //arcs up and forward first, then the tip droops and sweeps back a little
      const p1 = root.clone().addScaledVector(dir, len * 0.3).add(new THREE.Vector3(0, 0.012, -0.012));
      const p2 = root.clone().addScaledVector(dir, len * 0.65).add(new THREE.Vector3(0, 0.008, 0));
      const tip = root.clone().addScaledVector(dir, len).add(new THREE.Vector3(0, -0.02 - k * 0.02, 0.03));
      side.add(createWhisker([root, p1, p2, tip], 0.0022));
    }
    for (let i = 0; i < 2; i++) {
      const root = new THREE.Vector3(s * (0.04 + i * 0.016), 0.05, -0.105);
      const tip = new THREE.Vector3(s * (0.085 + i * 0.03), 0.15 + i * 0.01, -0.09);
      const mid = root.clone().lerp(tip, 0.5).add(new THREE.Vector3(s * 0.006, 0.006, -0.02));
      whiskerGroup.add(createWhisker([root, mid, tip], 0.0016));
    }
  }
  cat.head.add(whiskerGroup);

  //tail as joint chain hanging down behind the fence
  const segments = 10;
  const segLength = longhair ? 0.075 : 0.068;
  const baseRadius = longhair ? 0.062 : 0.032;
  let parent = cat.body;
  for (let i = 0; i < segments; i++) {
    const joint = new THREE.Group();
    if (i === 0) {
      //rooted well inside the haunches so it stays attached from every angle
      joint.position.set(0, 0.11, 0.08 * b);
      //leaves the rump low and diagonally down towards the back of the fence
      joint.rotation.x = -0.9;
    } else {
      joint.position.set(0, -segLength, 0);
      //curls down evenly so the tip hangs straight
      joint.rotation.x = 0.1;
    }
    parent.add(joint);
    cat.tail.push({ joint, baseX: joint.rotation.x });
    parent = joint;
  }
  const tip = new THREE.Group();
  tip.position.set(0, -segLength, 0);
  parent.add(tip);

  //one continuous tube follows the joints, so the tail has no bead-like seams
  const radius = (t) => {
    //maine coon tails: thin at the root, full and bushy in the middle, soft rounded end
    const taper = longhair ? 0.6 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.6 : 1 - t * 0.45;
    //thick root that blends into the rump, gives volume at the tail base
    const root = 1 + 0.6 * Math.max(0, 1 - t / 0.15) ** 2;
    //round off the tip
    const cap = t > 0.94 ? Math.sqrt(Math.max(0, 1 - ((t - 0.94) / 0.06) ** 2)) : 1;
    return baseRadius * taper * root * cap;
  };
  cat.tailTube = createTailTube(
    [...cat.tail.map((s) => s.joint), tip],
    radius,
    (t) => paint.tail(Math.min(segments - 1, Math.floor(t * segments)), segments),
  );
  addPart(cat.body, cat.tailTube.geometry, cat, true);

  return cat;
}

const whiskerMaterial = new THREE.MeshBasicMaterial({ color: 0xf8f4ee });

//curved hair that tapers from root to a fine tip
export function taperedHair(points, rootRadius, taper = 0.85) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 16, rootRadius, 4, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const segments = 16;
  const ring = 5;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / ring) / segments;
    curve.getPoint(t, center);
    v.fromBufferAttribute(pos, i).sub(center).multiplyScalar(1 - t * taper).add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}

//stable pseudo random 0..1 so every whisker gets its own length
function hash(n) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function createWhisker(points, rootRadius) {
  const mesh = new THREE.Mesh(taperedHair(points, rootRadius, 0.95), whiskerMaterial);
  //thin hairs must not catch clicks meant for a neighbouring cat
  mesh.raycast = () => {};
  return mesh;
}

//point on the muzzle surface, nudged out so the line is not hidden inside it
//short movement that starts after a random pause: returns 0..1..0 while running, 0 in between
export function whiskerBurst(state, dt, seconds, minPause, maxPause) {
  if (state.t < 0) {
    state.wait -= dt;
    if (state.wait > 0) {
      return 0;
    }
    state.t = 0;
  }
  state.t += dt / seconds;
  if (state.t >= 1) {
    state.t = -1;
    state.wait = minPause + Math.random() * (maxPause - minPause);
    return 0;
  }
  return Math.sin(state.t * Math.PI) ** 2;
}

const TONGUE_WIDTH = 0.015;
const TONGUE_LENGTH = 0.022;

//flat cartoon tongue hanging down from its root: rounded tip, dark outline and a groove down the middle;
//its geometry bends along the length so the tip can curl up while licking
function createTongue() {
  const half = TONGUE_WIDTH / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half * 0.8, 0);
  //sides in many small steps, so they can bend smoothly
  for (let i = 1; i <= 10; i++) {
    shape.lineTo(-half * (0.8 + 0.02 * i), (-TONGUE_LENGTH + half) * (i / 10));
  }
  shape.absarc(0, -TONGUE_LENGTH + half, half, Math.PI, 0, false);
  for (let i = 9; i >= 0; i--) {
    shape.lineTo(half * (0.8 + 0.02 * i), (-TONGUE_LENGTH + half) * (i / 10));
  }
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 16);
  const grooveShape = new THREE.Shape();
  grooveShape.moveTo(-0.0006, -TONGUE_LENGTH * 0.12);
  for (let i = 1; i <= 8; i++) {
    grooveShape.lineTo(-0.0006 + 0.0001 * (i / 8), -TONGUE_LENGTH * (0.12 + 0.58 * (i / 8)));
  }
  for (let i = 7; i >= 0; i--) {
    grooveShape.lineTo(0.0006 - 0.0001 * (i / 8), -TONGUE_LENGTH * (0.12 + 0.58 * (i / 8)));
  }
  grooveShape.closePath();
  const grooveGeo = new THREE.ShapeGeometry(grooveShape);
  const root = new THREE.Group();
  const flap = new THREE.Group();
  root.add(flap);
  //dark opening of the mouth the tongue comes out of
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: '#3a1018', side: THREE.DoubleSide }));
  mouth.position.set(0, -0.001, 0.0012);
  root.add(mouth);
  const tongue = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#f2899a', side: THREE.DoubleSide }));
  const outline = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide }));
  outline.scale.set(1.25, 1.12, 1);
  outline.position.set(0, 0.0012, 0.0006);
  const groove = new THREE.Mesh(grooveGeo, new THREE.MeshBasicMaterial({ color: '#c9566b', side: THREE.DoubleSide }));
  groove.position.z = -0.0004;
  flap.add(outline, tongue, groove);
  root.traverse((o) => {
    o.raycast = () => {};
  });
  const bendable = [geo, grooveGeo].map((g) => ({ geo: g, rest: g.attributes.position.array.slice() }));
  return { root, flap, mouth, bendable };
}

//bends the tongue along its length into an arc: curl is the total angle at the tip,
//positive curls towards +x; the tip also comes forward a little like it wraps over the lip
function bendTongue(bendable, curl) {
  for (const { geo, rest } of bendable) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const s = THREE.MathUtils.clamp(-y / TONGUE_LENGTH, 0, 1);
      if (Math.abs(curl) < 0.001) {
        pos.setXYZ(i, x, y, 0);
        continue;
      }
      const phi = curl * s;
      const r = TONGUE_LENGTH / curl;
      const cx = r * (1 - Math.cos(phi));
      const cy = -r * Math.sin(phi);
      pos.setXYZ(i, cx + x * Math.cos(phi), cy + x * Math.sin(phi), -0.003 * s * s * Math.abs(curl));
    }
    pos.needsUpdate = true;
  }
}

//a lick: the tongue comes out of the opening mouth, swings to one side with the tip curling
//up over the lip, sometimes a second stroke to the other side, then goes back in;
//only while the cat looks at the viewer, otherwise nobody would see it
function updateLick(cat, dt) {
  const lick = cat.tongue;
  lick.amount = 0;
  if (lick.time < 0) {
    lick.lickAt -= dt;
    if (lick.lickAt > 0 || !cat.facing) {
      return;
    }
    lick.time = 0;
    lick.side = Math.random() < 0.5 ? -1 : 1;
    lick.strokes = Math.random() < 0.45 ? 2 : 1;
    lick.total = 0.45 + lick.strokes * 0.75;
  }
  lick.time += dt;
  const { time, total, strokes } = lick;
  if (time >= total) {
    lick.time = -1;
    lick.lickAt = 5 + Math.random() * 7;
    lick.root.visible = false;
    return;
  }
  const out = THREE.MathUtils.smoothstep(time, 0, 0.18) * (1 - THREE.MathUtils.smoothstep(time, total - 0.25, total));
  const strokeLength = (total - 0.4) / strokes;
  const stroke = Math.min(strokes - 1, Math.floor(Math.max(0, time - 0.18) / strokeLength));
  const p = THREE.MathUtils.clamp((time - 0.18 - stroke * strokeLength) / strokeLength, 0, 1);
  const swing = Math.sin(Math.PI * THREE.MathUtils.smoothstep(p, 0, 1));
  const side = lick.side * (stroke % 2 ? -1 : 1);
  lick.amount = out;
  lick.root.visible = true;
  lick.flap.rotation.z = side * 0.75 * swing;
  lick.flap.scale.set(0.8 + 0.2 * out, out, 1);
  bendTongue(lick.bendable, side * 2.4 * swing);
  lick.mouth.scale.set(0.0062 * out, 0.0032 * out, 1);
}

function onMuzzle(x, y) {
  const inside = 1 - (x / 0.064) ** 2 - ((y + 0.04) / 0.044) ** 2;
  return new THREE.Vector3(x, y, -0.098 - 0.046 * Math.sqrt(Math.max(0, inside)) - 0.0015);
}

//classic small cat mouth (ω): a short line down from the nose, then two little round arcs
//size > 1 gives a longer philtrum and a wider ω, so the mouth sits lower
function addMouth(head, color, size = 1) {
  const material = new THREE.MeshBasicMaterial({ color });
  const corner = -0.027 - 0.009 * size;
  const strokes = [[onMuzzle(0, -0.027), onMuzzle(0, corner)]];
  for (const s of [-1, 1]) {
    const points = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      points.push(onMuzzle(s * t * 0.015 * size, corner - Math.sin(t * Math.PI) * 0.0055 * size + t * 0.0015 * size));
    }
    strokes.push(points);
  }
  for (const points of strokes) {
    const stroke = new THREE.Mesh(taperedHair(points, 0.0012, 0.35), material);
    stroke.raycast = () => {};
    head.add(stroke);
  }
}

const TUBE_RINGS = 40;
const TUBE_SIDES = 12;

function createTailTube(points, radius, paint) {
  const vertexCount = TUBE_RINGS * TUBE_SIDES;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));
  const colors = new Float32Array(vertexCount * 3);
  const index = [];
  for (let r = 0; r < TUBE_RINGS; r++) {
    c.set(paint(r / (TUBE_RINGS - 1)));
    for (let s = 0; s < TUBE_SIDES; s++) {
      const i = r * TUBE_SIDES + s;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      if (r < TUBE_RINGS - 1) {
        const next = (s + 1) % TUBE_SIDES;
        const a = r * TUBE_SIDES + s;
        const b = r * TUBE_SIDES + next;
        const d = (r + 1) * TUBE_SIDES + s;
        const e = (r + 1) * TUBE_SIDES + next;
        index.push(a, b, d, b, e, d);
      }
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return {
    geometry,
    points,
    radius,
    curve: new THREE.CatmullRomCurve3(points.map(() => new THREE.Vector3())),
  };
}

const tubePoint = new THREE.Vector3();
const tubeTangent = new THREE.Vector3();
const tubeSide = new THREE.Vector3();
const tubeUp = new THREE.Vector3();
const tubeDir = new THREE.Vector3();
const tubeNormal = new THREE.Vector3();
const X_AXIS = new THREE.Vector3(1, 0, 0);

function updateTailTube(tube, body) {
  tube.points.forEach((joint, i) => {
    joint.getWorldPosition(tube.curve.points[i]);
    body.worldToLocal(tube.curve.points[i]);
  });
  const pos = tube.geometry.attributes.position;
  const nor = tube.geometry.attributes.normal;
  for (let r = 0; r < TUBE_RINGS; r++) {
    const t = r / (TUBE_RINGS - 1);
    tube.curve.getPoint(t, tubePoint);
    tube.curve.getTangent(t, tubeTangent);
    //the tail hangs roughly in the y/z plane, so x is a stable side reference
    tubeUp.crossVectors(tubeTangent, X_AXIS).normalize();
    tubeSide.crossVectors(tubeUp, tubeTangent).normalize();
    const rad = tube.radius(t);
    //on the rounded tip the normals turn towards the tail direction, so the outline
    //shell closes over the tip instead of leaving a gap at the open end
    const tipBend = t > 0.94 ? Math.min(1, (t - 0.94) / 0.06) * Math.PI / 2 : 0;
    for (let s = 0; s < TUBE_SIDES; s++) {
      const angle = (s / TUBE_SIDES) * Math.PI * 2;
      tubeDir.copy(tubeSide).multiplyScalar(Math.cos(angle)).addScaledVector(tubeUp, Math.sin(angle));
      const i = r * TUBE_SIDES + s;
      pos.setXYZ(i, tubePoint.x + tubeDir.x * rad, tubePoint.y + tubeDir.y * rad, tubePoint.z + tubeDir.z * rad);
      tubeNormal.copy(tubeDir).multiplyScalar(Math.cos(tipBend)).addScaledVector(tubeTangent, Math.sin(tipBend)).normalize();
      nor.setXYZ(i, tubeNormal.x, tubeNormal.y, tubeNormal.z);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  tube.geometry.computeBoundingSphere();
}

export const TURN_SECONDS = 1.3;
export const HOP_HEIGHT = 0.07;

const headWorld = new THREE.Vector3();

export function updateCat(cat, time, dt, look, lookPoint) {
  //turn around with ease-in-out: gentle start, gentle stop
  if (cat.turnProgress < 1) {
    cat.turnProgress = Math.min(1, cat.turnProgress + dt / TURN_SECONDS);
    const p = cat.turnProgress;
    const eased = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
    cat.yaw = cat.turnFrom + (cat.turnTo - cat.turnFrom) * eased;
    //small hop while turning, highest halfway through; eased so a reversed turn mid-air doesn't snap down
    const hop = Math.sin(p * Math.PI) * HOP_HEIGHT;
    cat.body.position.y = p === 1 ? 0 : cat.body.position.y + (hop - cat.body.position.y) * Math.min(1, dt * 15);
  }
  cat.root.rotation.y = cat.yaw;

  //head follows the pointer: facing the viewer, each cat looks straight at the point under the pointer;
  //from behind it only turns a little the same way
  let targetHeadYaw = -look.x * 0.55;
  let targetHeadPitch = look.y * 0.25;
  if (cat.facing && lookPoint) {
    cat.head.getWorldPosition(headWorld);
    const dx = lookPoint.x - headWorld.x;
    const dz = lookPoint.z - headWorld.z;
    targetHeadYaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.1, dz)), -0.9, 0.9);
    targetHeadPitch = THREE.MathUtils.clamp(Math.atan2(lookPoint.y - headWorld.y, Math.hypot(dx, dz)), -0.45, 0.45);
  }
  cat.headYaw += (targetHeadYaw - cat.headYaw) * Math.min(1, dt * 3);
  cat.headPitch += (targetHeadPitch - cat.headPitch) * Math.min(1, dt * 3);
  cat.head.rotation.set(cat.headPitch, cat.headYaw, Math.sin(time * 0.6 + cat.phase) * 0.04);

  //lazy tail sway, stronger towards the tip
  const n = cat.tail.length;
  cat.tail.forEach((seg, i) => {
    const k = (i + 1) / n;
    seg.joint.rotation.z = Math.sin(time * 1.4 + cat.phase - i * 0.45) * 0.16 * k;
    seg.joint.rotation.x = seg.baseX + Math.sin(time * 0.9 + cat.phase - i * 0.3) * 0.04 * k;
  });
  cat.root.updateMatrixWorld(true);
  updateTailTube(cat.tailTube, cat.body);

  //blinking
  cat.blinkAt -= dt;
  let eyeOpen = 1;
  if (cat.blinkAt < 0) {
    eyeOpen = Math.min(1, Math.abs(cat.blinkAt + 0.08) / 0.08);
    if (cat.blinkAt < -0.16) {
      cat.blinkAt = 2 + Math.random() * 4;
    }
  }
  updateLick(cat, dt);
  //cats squint while they lick
  cat.eyes.forEach((e) => {
    e.scale.y = Math.max(0.08, eyeOpen * (1 - 0.5 * cat.tongue.amount));
  });

  //occasional ear twitch
  cat.twitchAt -= dt;
  const twitch = cat.twitchAt < 0 ? Math.sin(Math.min(1, -cat.twitchAt / 0.25) * Math.PI) : 0;
  if (cat.twitchAt < -0.25) {
    cat.twitchAt = 3 + Math.random() * 6;
    cat.twitchSide = Math.random() < 0.5 ? 0 : 1;
  }
  cat.ears.forEach((ear, i) => {
    ear.group.rotation.z = ear.baseZ + (i === (cat.twitchSide ?? 0) ? twitch * ear.side * -0.35 : 0);
  });
  //whiskers twitch forward and flick up at random moments, each side on its own
  for (const whiskers of cat.whiskerSides) {
    const { group, side } = whiskers;
    const pulse = whiskerBurst(whiskers.twitch, dt, 0.4, 2, 8);
    const flick = whiskerBurst(whiskers.flick, dt, 0.22, 1.5, 6);
    const jitter = 0.6 + 0.4 * Math.sin(time * 22);
    //plus a slow constant sway so they are never completely still
    group.rotation.y = side * (0.3 * pulse * jitter + 0.04 * Math.sin(time * 1.1 + side));
    group.rotation.z = side * (0.05 * Math.sin(time * 0.9 + cat.root.position.x) + 0.16 * flick * jitter);
  }
}

export function toggleFacing(cat) {
  cat.facing = !cat.facing;
  //start from the current angle, so a click mid-turn reverses without a jump
  cat.turnFrom = cat.yaw;
  cat.turnTo = cat.facing ? Math.PI : 0;
  cat.turnProgress = 0;
}
