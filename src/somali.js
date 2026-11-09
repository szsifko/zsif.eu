import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TURN_SECONDS, HOP_HEIGHT, whiskerBurst, taperedHair } from './cats.js';

//"Somali Cat Animated" by DreamNoms (Sketchfab, CC BY 4.0): a rigged cat that sits in its SittingIdle animation.
//The model is loaded once and cloned per cat; the root is placed at once and the cat shows up when loaded
//outside public/, so the file only goes into the build together with this module
const loading = new GLTFLoader().loadAsync(new URL('../models/somali_cat.glb', import.meta.url).href);

//hand made changes to the shape, from the editor on the test page: per mesh, vertex index -> move in the mesh's own space
//the seat at the back, rounded onto the fence rail by hand (both sides)
const SHAPE = {
  Object_15: {
    187: [-0.00153, -0.00585, 0.00591],
    229: [-0.00928, 0.02175, -0.03183],
    232: [-0.01047, 0.01929, -0.02938],
    233: [-0.01403, 0.03221, -0.07105],
    234: [0.00555, 0.06743, -0.10284],
    235: [0.02259, 0.04995, -0.06241],
    236: [0.02259, 0.04995, -0.06241],
    237: [0.00555, 0.06743, -0.10284],
    240: [-0.01403, 0.03221, -0.07105],
    241: [-0.02308, 0.0953, -0.06454],
    242: [-0.01668, 0.27174, 0.00894],
    464: [0.05005, -0.0016, 0.00552],
    541: [0.02259, 0.04995, -0.06241],
    1068: [-0.04785, 0.04941, -0.04901],
    1073: [-0.04785, 0.04941, -0.04901],
    1480: [0.00153, -0.00585, 0.00591],
    1518: [0.00928, 0.02175, -0.03183],
    1520: [-0.02259, 0.04995, -0.06241],
    1521: [-0.04411, -0.00153, -0.07149],
    1522: [-0.01403, 0.03221, -0.07105],
    1523: [-0.01047, 0.01929, -0.02938],
    1525: [-0.02259, 0.04995, -0.06241],
    1528: [-0.04411, -0.00153, -0.07149],
    1531: [-0.01668, 0.27174, 0.00894],
    1532: [-0.02308, 0.0953, -0.06454],
    1533: [-0.01403, 0.03221, -0.07105],
    1740: [-0.05005, -0.0016, 0.00552],
    1818: [-0.02259, 0.04995, -0.06241],
    2342: [0.04785, 0.04941, -0.04901],
    2348: [0.04785, 0.04941, -0.04901],
    0: [0.00007, 0, 0.00002],
    1: [0.00011, 0.00003, -0.00011],
    3: [0.00011, 0.00007, -0.00013],
    8: [-0.01074, 0.01812, -0.00103],
    9: [-0.01074, 0.01812, -0.00103],
    31: [0.00007, 0, 0.00002],
    218: [0.00381, 0.0089, 0.01862],
    221: [-0.00004, 0.00003, -0.00001],
    312: [0.00005, -0.00004, -0.00006],
    378: [-0.00004, -0.00002, -0.00005],
    379: [0.00006, -0.00001, 0.00001],
    382: [0.00008, 0.00003, -0.00001],
    384: [0.00381, 0.0089, 0.01862],
    396: [-0.00003, 0.00006, -0.00004],
    413: [0.00005, -0.00004, -0.00006],
    442: [0.00381, 0.0089, 0.01862],
    443: [-0.00632, 0.01602, 0.00607],
    444: [-0.01074, 0.01812, -0.00103],
    469: [0.00014, -0.00008, 0],
    672: [0.00007, 0, 0.00002],
    1279: [-0.00004, -0.00002, -0.00005],
    1290: [0.00008, 0.00003, -0.00001],
    1291: [0.00006, -0.00001, 0.00001],
    1292: [-0.00004, -0.00002, -0.00005],
    1293: [-0.00007, 0, 0.00002],
    1294: [-0.00011, 0.00007, -0.00013],
    1296: [-0.00011, 0.00003, -0.00011],
    1297: [0.01074, 0.01812, -0.00103],
    1302: [0.01074, 0.01812, -0.00103],
    1322: [-0.00007, 0, 0.00002],
    1507: [-0.00381, 0.0089, 0.01862],
    1508: [0.00004, 0.00003, -0.00001],
    1601: [-0.00005, -0.00004, -0.00006],
    1659: [0.00004, -0.00002, -0.00005],
    1662: [-0.00006, -0.00001, 0.00001],
    1663: [-0.00381, 0.0089, 0.01862],
    1665: [0.00008, 0.00003, -0.00001],
    1674: [0.00003, 0.00006, -0.00004],
    1691: [-0.00005, -0.00004, -0.00006],
    1717: [0.01074, 0.01812, -0.00103],
    1718: [0.00632, 0.01602, 0.00607],
    1719: [-0.00381, 0.0089, 0.01862],
    1744: [-0.00014, -0.00008, 0],
    1947: [-0.00007, 0, 0.00002],
    2552: [0.00004, -0.00002, -0.00005],
    2557: [0.00008, 0.00003, -0.00001],
  },
  Object_12: {
    123: [0.00485, 0.00494, 0.00005],
    125: [0.00485, 0.00494, 0.00005],
    145: [0.00325, 0.00166, 0.00004],
    147: [0.00299, 0.02836, -0.00011],
    154: [0.00216, 0.00432, 0.00129],
    156: [0.00344, 0.00284, 0.00022],
    174: [0.00139, -0.00006, -0.00077],
    176: [0.0038, 0.0153, 0.00289],
    178: [0.00525, 0.01453, 0.00496],
    183: [0.00497, 0.01383, 0.00118],
    185: [0.00237, 0.00577, 0.00188],
    212: [-0.00843, 0.02765, 0.00318],
    242: [-0.01495, 0.02888, 0.00847],
    382: [-0.01594, 0.0399, 0.00003],
  },
};

export function applyShape(scene, shape) {
  scene.traverse((o) => {
    const moves = o.isMesh ? shape[o.name] : null;
    if (!moves) {
      return;
    }
    const pos = o.geometry.attributes.position;
    for (const [i, [x, y, z]] of Object.entries(moves)) {
      pos.setXYZ(Number(i), pos.getX(Number(i)) + x, pos.getY(Number(i)) + y, pos.getZ(Number(i)) + z);
    }
    pos.needsUpdate = true;
  });
}

//height of the sitting cat from paws to ear tips, in scene units
const HEIGHT = 0.82;
//the model sits on flat ground with a flat underside; on the narrow fence it sinks in a little so that edge is hidden
const SINK = 0.03;

export function createSomali() {
  const root = new THREE.Group();
  //facing, yaw and turn fields as the other cats have them, so toggleFacing() turns this one too
  const cat = { root, body: null, mixer: null, tail: [], time: Math.random() * 10, facing: false, yaw: 0, turnFrom: 0, turnTo: 0, turnProgress: 1, headYaw: 0, headPitch: 0,
    blinkAt: 1 + Math.random() * 3, twitchAt: 2 + Math.random() * 4, twitchSide: 0,
    whiskers: [-1, 1].map((s) => ({ side: s, twitch: { wait: Math.random() * 5, t: -1 }, flick: { wait: Math.random() * 4, t: -1 } })) };
  cat.ready = loading.then(async (gltf) => {
    const { clone } = await import('three/addons/utils/SkeletonUtils.js');
    const model = clone(gltf.scene);
    //the model brings a floor plate along
    model.getObjectByName('Object_54')?.removeFromParent();
    model.traverse((o) => {
      if (o.isMesh) {
        o.userData.cat = cat;
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    cat.mixer = new THREE.AnimationMixer(model);
    //the sitting pose only, held still: the idle animation would breathe and sway all the time
    const sitting = cat.mixer.clipAction(gltf.animations.find((a) => a.name === 'SittingIdle'));
    sitting.play();
    sitting.paused = true;
    cat.mixer.update(0);
    //scaled to height, paws on the fence, looking at the house like the other cats (the model looks along -z)
    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    model.traverse((o) => {
      if (o.isSkinnedMesh) {
        box.expandByObject(o, true);
      }
    });
    const scale = HEIGHT / box.getSize(new THREE.Vector3()).y;
    const center = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    holder.scale.setScalar(scale);
    model.position.set(-center.x, -box.min.y - SINK / scale, -center.z);
    holder.add(model);
    root.add(holder);
    cat.body = holder;
    const bone = (name) => {
      let found = null;
      model.traverse((o) => {
        if (o.isBone && o.name.startsWith(name + '_')) {
          found = o;
        }
      });
      return found;
    };
    cat.neck = bone('Neck');
    cat.head = bone('Head');
    cat.eyes = [bone('EyeL'), bone('EyeR')];
    cat.ears = [bone('EarL'), bone('EarR')];
    cat.whiskers[0].bone = bone('WhiskersL');
    cat.whiskers[1].bone = bone('WhiskersR');
    //bones the animation does not move keep the turns of the last frame, so all turned bones start each frame from here
    //the head keeps this direction relative to the cat, whatever breathing does to the chest and neck below it
    root.updateMatrixWorld(true);
    cat.headRest = root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(cat.head.getWorldQuaternion(new THREE.Quaternion()));
    cat.base = [cat.neck, cat.head, ...cat.eyes, ...cat.ears, ...cat.whiskers.map((w) => w.bone)].map((b) => [b, b.quaternion.clone(), b.scale.clone()]);
    cat.tail = ['TailBase', 'TailBaseMiddle', 'TailTipMiddle', 'TailTip'].map(bone);
    cat.model = model;
    addEarHair(model, bone, root);
    //the shared fur gets the Maine Coon face once, for the first cat
    if (!gltf.userData.face) {
      gltf.userData.face = true;
      maineCoonFace(model, bone, root);
      //the hand made changes last, they were made on the finished face
      applyShape(model, SHAPE);
    }
    return cat;
  });
  return cat;
}

//Maine Coon ears as on the photos: a short dense lynx tuft that carries the ear tip on upwards (a quarter of the ear high,
//coat coloured with darker tips), and many fine light hairs filling the hollow of the ear, standing forward and out
//over its edge and fading out towards their tips. The hairs hang on the ear bones and twitch with them
const TUFT_ROOT = '#c0703c';
const TUFT_TIP = '#2b1a12';
const FURNISHING = '#f6ead8';

//colours a hair from its root to its tip, alpha only used where the material is transparent
function shade(geo, start, dir, length, rootColor, tipColor, tipAlpha) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 4);
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(p.fromBufferAttribute(pos, i).sub(start).dot(dir) / length, 0, 1);
    c.copy(rootColor).lerp(tipColor, t);
    colors.set([c.r, c.g, c.b, 1 - t * (1 - tipAlpha)], i * 4);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  return geo;
}

function addEarHair(model, bone, root) {
  root.updateMatrixWorld(true);
  const mesh = model.getObjectByName('Object_15');
  const tuftMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const furnishingMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const skinIndex = mesh.geometry.attributes.skinIndex;
  const skinWeight = mesh.geometry.attributes.skinWeight;
  const index = mesh.geometry.index;
  //the cat looks along -z of its root, its right is +x
  const forward = new THREE.Vector3(0, 0, -1).transformDirection(root.matrixWorld);
  const right = new THREE.Vector3(1, 0, 0).transformDirection(root.matrixWorld);
  const centre = new THREE.Vector3().setFromMatrixPosition(bone('Head').matrixWorld);
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (const name of ['L', 'R']) {
    const ear = bone('Ear' + name);
    //the ear's skin hangs on the ear bone and, towards the tip, on the ear tip bone
    const earBones = [ear, bone('EarTip' + name)].map((b) => mesh.skeleton.bones.indexOf(b));
    const onEar = (i) => [0, 1, 2, 3].some((k) => earBones.includes(skinIndex.getComponent(i, k)) && skinWeight.getComponent(i, k) > 0.5);
    const at = (i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
    const base = new THREE.Vector3().setFromMatrixPosition(ear.matrixWorld);
    let tip = null;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      if (onEar(i) && (!tip || at(i).y > tip.y)) {
        tip = at(i);
      }
    }
    const height = tip.distanceTo(base);
    const up = tip.clone().sub(base).normalize();
    const out = base.clone().sub(centre).projectOnPlane(up).normalize();
    const hairs = [];
    //lynx tuft: a broad brush like a small flame on the ear tip, as wide at its root as the upper ear,
    //its hairs spread out a little and meet again in one point
    const across = out.clone().cross(up).normalize();
    //the roots sit on the skin of the upper fifth of the ear, a little into it
    const top = [];
    for (let t = 0; t < index.count; t += 3) {
      const corners = [0, 1, 2].map((k) => index.getX(t + k));
      if (corners.every(onEar)) {
        const [p, q, w] = corners.map(at);
        if (p.clone().add(q).add(w).divideScalar(3).sub(base).dot(up) / height > 0.8) {
          top.push([p, q, w, q.clone().sub(p).cross(w.clone().sub(p)).normalize()]);
        }
      }
    }
    for (let i = 0; i < 80 && top.length; i++) {
      const len = height * 0.3 * (0.7 + 0.4 * random());
      const [p, q, w, normal] = top[Math.floor(random() * top.length)];
      let u = random();
      let v = random();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const root0 = p.clone().addScaledVector(q.clone().sub(p), u).addScaledVector(w.clone().sub(p), v).addScaledVector(normal, -height * 0.01);
      //how far out to the side and to the front the root is, for the flame shape above it
      const wide = THREE.MathUtils.clamp(root0.clone().sub(tip).dot(out) / (height * 0.09), -1, 1);
      const deep = THREE.MathUtils.clamp(root0.clone().sub(tip).dot(across) / (height * 0.04), -1, 1);
      const point = tip.clone().addScaledVector(up, len * 0.95);
      const start = root0;
      const dir = point.clone().sub(start).normalize();
      //bulging out to the sides halfway, like a flame
      const mid = start.clone().lerp(point, 0.45).addScaledVector(out, wide * height * 0.06).addScaledVector(across, deep * height * 0.025);
      const end = point.clone().addScaledVector(out, wide * height * 0.015);
      const geo = taperedHair([start, mid, end], height * 0.006, 0.95);
      hairs.push(new THREE.Mesh(shade(geo, start, dir, len, new THREE.Color(TUFT_ROOT), new THREE.Color(TUFT_TIP), 1), tuftMaterial));
    }
    //the hollow of the ear: its triangles facing forward, in the lower two thirds
    const hollow = [];
    for (let t = 0; t < index.count; t += 3) {
      const corners = [0, 1, 2].map((k) => index.getX(t + k));
      if (!corners.every(onEar)) {
        continue;
      }
      const [p, q, w] = corners.map(at);
      const normal = q.clone().sub(p).cross(w.clone().sub(p)).normalize();
      const along = p.clone().add(q).add(w).divideScalar(3).sub(base).dot(up) / height;
      if (normal.dot(forward) > 0.3 && along > 0.05 && along < 0.67) {
        hollow.push([p, q, w, normal]);
      }
    }
    //a hundred fine light hairs from random spots of the hollow, forward and out over the edge of the ear
    for (let i = 0; i < 100 && hollow.length; i++) {
      const [p, q, w, normal] = hollow[Math.floor(random() * hollow.length)];
      let u = random();
      let v = random();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const start = p.clone().addScaledVector(q.clone().sub(p), u).addScaledVector(w.clone().sub(p), v).addScaledVector(normal, -height * 0.01);
      const dir = normal.clone().multiplyScalar(0.55).addScaledVector(up, 0.7).addScaledVector(out, 0.35 * random()).normalize();
      const len = height * 0.38 * (0.6 + 0.6 * random());
      const end = start.clone().addScaledVector(dir, len).addScaledVector(up, len * 0.15);
      const mid = start.clone().addScaledVector(dir, len * 0.5);
      const geo = taperedHair([start, mid, end], height * 0.006, 0.9);
      hairs.push(new THREE.Mesh(shade(geo, start, dir, len, new THREE.Color(FURNISHING), new THREE.Color(FURNISHING), 0.15), furnishingMaterial));
    }
    for (const hair of hairs) {
      hair.castShadow = false;
      hair.raycast = () => {};
      //built in the world, then hung on the ear bone keeping its place
      ear.attach(hair);
    }
  }
}

//Maine Coon face: bigger, almond shaped eyes slanting up at their outer corners, and a broad, square muzzle with a strong chin.
//Points are moved where they show on the sitting cat (x right, y up, the cat looks along -z), then put into the mesh
//the eyes keep their own shape
const EYES = { wider: 0, higher: 0, slant: 0 };
const MUZZLE = { wider: 0.15, square: 0.18, chin: 0.005 };

function maineCoonFace(model, bone, root) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const mesh = model.getObjectByName('Object_15');
  const pos = mesh.geometry.attributes.position;
  const seated = (i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(toRoot);
  const inRoot = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(toRoot);
  const head = inRoot(bone('Head'));
  const eyes = ['EyeL', 'EyeR'].map((n) => inRoot(bone(n)));
  //the eyeballs are spheres this big around the eye bones; the eye shows where the head's skin opens over them
  const ball = 0.0375 / (root.getWorldScale(new THREE.Vector3()).x || 1);
  //the front of the muzzle: the point of the head reaching furthest forward below the eyes
  let nose = null;
  for (let i = 0; i < pos.count; i++) {
    const p = seated(i);
    if (p.y > head.y - 0.06 && p.y < eyes[0].y && (!nose || p.z < nose.z)) {
      nose = p;
    }
  }
  const muzzle = new THREE.Vector3(head.x, nose.y - 0.025, nose.z + 0.025);
  const welded = new Map();
  for (let i = 0; i < pos.count; i++) {
    const p = seated(i);
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 1e4)).join(',');
    let target = welded.get(key);
    if (!target) {
      target = p.clone();
      //eyes: the skin around the opening is spread in the plane facing forward, more to the side, then turned so the outer corner rises
      for (const eye of eyes) {
        const side = Math.sign(eye.x - head.x);
        const centre = eye.clone().setZ(eye.z - ball);
        const h = (p.x - centre.x) * side;
        const v = p.y - centre.y;
        const d = Math.hypot(h, v);
        if (p.z < eye.z && d < ball * 2.2) {
          const fade = 1 - THREE.MathUtils.smoothstep(d, ball * 0.9, ball * 2.2);
          let nh = h * (1 + EYES.wider * fade);
          let nv = v * (1 + EYES.higher * fade);
          const turn = EYES.slant * fade;
          [nh, nv] = [nh * Math.cos(turn) - nv * Math.sin(turn), nh * Math.sin(turn) + nv * Math.cos(turn)];
          target.x += (nh - h) * side;
          target.y += nv - v;
        }
      }
      //muzzle: wider, its sides brought forward so the front gets square, the chin lower and further forward
      const d = p.distanceTo(muzzle);
      if (p.z < head.z - 0.08 && d < 0.075) {
        const fade = 1 - THREE.MathUtils.smoothstep(d, 0.03, 0.075);
        const across = p.x - head.x;
        target.x += across * MUZZLE.wider * fade;
        target.z -= Math.abs(across) * MUZZLE.square * fade;
        if (p.y < muzzle.y) {
          target.y -= MUZZLE.chin * fade;
          target.z -= MUZZLE.chin * 0.7 * fade;
        }
      }
      welded.set(key, target);
    }
    if (target.distanceToSquared(p) < 1e-12) {
      continue;
    }
    //how the shown point follows a small step of the stored point, to move it to its target
    const columns = [0, 1, 2].map((a) => {
      pos.setComponent(i, a, pos.getComponent(i, a) + 0.001);
      const moved = seated(i).sub(p).divideScalar(0.001);
      pos.setComponent(i, a, pos.getComponent(i, a) - 0.001);
      return moved;
    });
    const follow = new THREE.Matrix3().set(
      columns[0].x, columns[1].x, columns[2].x,
      columns[0].y, columns[1].y, columns[2].y,
      columns[0].z, columns[1].z, columns[2].z,
    );
    const step = target.clone().sub(p).applyMatrix3(follow.invert());
    pos.setXYZ(i, pos.getX(i) + step.x, pos.getY(i) + step.y, pos.getZ(i) + step.z);
  }
  pos.needsUpdate = true;
}

//the tail hangs over the edge of the fence behind the cat and swings a little (directions seen from the cat, it looks along -z);
//each bone is turned so the way to the next one points along its direction
const TAIL_HANG = [[0, -0.75, 0.65], [0, -0.92, 0.38], [0, -1, 0.12]];
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const turn = new THREE.Quaternion();
const parentTurn = new THREE.Quaternion();
const boneTurn = new THREE.Quaternion();

const headWorld = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const side = new THREE.Vector3();
const forward = new THREE.Vector3();
const look = new THREE.Quaternion();

//turns a bone in the world on top of what the animation gives it
function turnInWorld(bone, q) {
  bone.getWorldQuaternion(boneTurn);
  bone.parent.getWorldQuaternion(parentTurn);
  bone.quaternion.copy(parentTurn.invert().multiply(boneTurn.premultiply(q)));
  bone.updateMatrixWorld(true);
}

export function updateSomali(cat, dt, pointer, lookPoint) {
  if (!cat.mixer) {
    return;
  }
  cat.time += dt;
  //turn around with ease-in-out and a small hop, like the other cats
  if (cat.turnProgress < 1) {
    cat.turnProgress = Math.min(1, cat.turnProgress + dt / TURN_SECONDS);
    const p = cat.turnProgress;
    const eased = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
    cat.yaw = cat.turnFrom + (cat.turnTo - cat.turnFrom) * eased;
    const hop = Math.sin(p * Math.PI) * HOP_HEIGHT;
    cat.body.position.y = p === 1 ? 0 : cat.body.position.y + (hop - cat.body.position.y) * Math.min(1, dt * 15);
  }
  cat.root.rotation.y = cat.yaw;
  for (const [b, quaternion, scale] of cat.base) {
    b.quaternion.copy(quaternion);
    b.scale.copy(scale);
  }
  cat.mixer.update(dt);
  //the idle animation swings the head to and fro all the time; head and neck keep still and only follow the pointer
  for (const [b, quaternion] of cat.base.slice(0, 2)) {
    b.quaternion.copy(quaternion);
  }
  cat.root.updateMatrixWorld(true);
  const swing = Math.sin(cat.time * 1.3) * 0.25;
  TAIL_HANG.forEach(([x, y, z], i) => {
    const bone = cat.tail[i];
    const next = cat.tail[i + 1];
    from.setFromMatrixPosition(next.matrixWorld).sub(to.setFromMatrixPosition(bone.matrixWorld)).normalize();
    to.set(x + swing * i * 0.5, y, z).normalize().applyQuaternion(cat.root.quaternion);
    turnInWorld(bone, turn.setFromUnitVectors(from, to));
  });
  //head follows the pointer, calmer than the other cats: half as far and half as quick; facing the viewer it looks
  //towards the point under the pointer, from behind it only turns a little the same way; the neck takes part of the turn
  let targetYaw = -pointer.x * 0.28;
  let targetPitch = pointer.y * 0.12;
  if (cat.facing && lookPoint) {
    headWorld.setFromMatrixPosition(cat.head.matrixWorld);
    const dx = lookPoint.x - headWorld.x;
    const dz = lookPoint.z - headWorld.z;
    targetYaw = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.1, dz)) * 0.5, -0.45, 0.45);
    targetPitch = THREE.MathUtils.clamp(Math.atan2(lookPoint.y - headWorld.y, Math.hypot(dx, dz)) * 0.5, -0.22, 0.22);
  }
  cat.headYaw += (targetYaw - cat.headYaw) * Math.min(1, dt * 1.5);
  cat.headPitch += (targetPitch - cat.headPitch) * Math.min(1, dt * 1.5);
  //pitch about the cat's own side axis, the cat looks along its -z
  side.set(1, 0, 0).applyQuaternion(cat.root.quaternion);
  forward.set(0, 0, -1).applyQuaternion(cat.root.quaternion);
  //the head is set straight in the world: its rest direction on the cat, turned towards the pointer
  look.setFromAxisAngle(up, cat.headYaw).multiply(turn.setFromAxisAngle(side, cat.headPitch));
  look.multiply(cat.root.getWorldQuaternion(boneTurn)).multiply(cat.headRest);
  cat.head.parent.getWorldQuaternion(parentTurn);
  cat.head.quaternion.copy(parentTurn.invert().multiply(look));
  cat.head.updateMatrixWorld(true);

  //blinking: the eyes squash shut for a moment every few seconds
  cat.blinkAt -= dt;
  let eyeOpen = 1;
  if (cat.blinkAt < 0) {
    eyeOpen = Math.min(1, Math.abs(cat.blinkAt + 0.08) / 0.08);
    if (cat.blinkAt < -0.16) {
      cat.blinkAt = 2 + Math.random() * 4;
    }
  }
  for (const eye of cat.eyes) {
    //the eye bones of this model point their z axis upwards
    eye.scale.z = Math.max(0.08, eyeOpen);
  }

  //an ear twitches outwards now and then
  cat.twitchAt -= dt;
  const twitch = cat.twitchAt < 0 ? Math.sin(Math.min(1, -cat.twitchAt / 0.25) * Math.PI) : 0;
  if (cat.twitchAt < -0.25) {
    cat.twitchAt = 3 + Math.random() * 6;
    cat.twitchSide = Math.random() < 0.5 ? 0 : 1;
  }
  if (twitch > 0) {
    //left ear (index 0) tips to the cat's left, the right one to its right
    const ear = cat.ears[cat.twitchSide];
    turnInWorld(ear, turn.setFromAxisAngle(forward, twitch * (cat.twitchSide === 0 ? -0.35 : 0.35)));
  }

  //whiskers twitch forward and flick up at random moments, each side on its own, with a slow sway
  for (const w of cat.whiskers) {
    const pulse = whiskerBurst(w.twitch, dt, 0.4, 2, 8);
    const flick = whiskerBurst(w.flick, dt, 0.22, 1.5, 6);
    const jitter = 0.6 + 0.4 * Math.sin(cat.time * 22);
    const swing = w.side * (0.3 * pulse * jitter + 0.04 * Math.sin(cat.time * 1.1 + w.side));
    const lift = 0.16 * flick * jitter;
    turnInWorld(w.bone, look.setFromAxisAngle(up, swing).multiply(turn.setFromAxisAngle(forward, w.side * lift)));
  }
}
