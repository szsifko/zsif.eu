//TEMP test page for the cat model, not part of the site
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

//?zufrieden shows the state the user was happy with: no subdivision, no knee, own point edits, earlier pose
const SAVED = location.search.includes('zufrieden');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9eef3');
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.5, 2000);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight('#ffffff', '#888888', 2));
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.position.set(3, 5, 4);
scene.add(sun);

const info = document.getElementById('info');
const mixerHolder = { mixer: null };
new GLTFLoader().load(new URL('../models/cat_rigged.glb', import.meta.url).href, (gltf) => {
  const model = gltf.scene;
  scene.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const lines = [`size ${size.toArray().map((v) => v.toFixed(3))}`, `center ${center.toArray().map((v) => v.toFixed(3))}`];
  model.traverse((o) => {
    if (o.isBone) {
      lines.push(`bone ${'  '.repeat(depth(o))}${o.name}`);
    } else if (o.isMesh) {
      lines.push(`mesh ${o.name} tris ${o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3} skinned ${o.isSkinnedMesh}`);
    }
  });
  lines.push(...gltf.animations.map((a) => `anim ${a.name} ${a.duration.toFixed(2)}s`));
  info.textContent = lines.join('\n');
  window.__test = { THREE, model, gltf, camera, controls, scene, mixerHolder, sit, rebind, haunches };
  if (!location.search.includes('raw')) {
    if (!SAVED) {
      subdivide(model.getObjectByProperty('isSkinnedMesh', true), !location.search.includes('flat'));
    }
    rebind(model, !SAVED);
    widen(model, WIDTH);
    haunches(model, HAUNCH);
    if (!SAVED) {
      inflate(model, BLOBS);
    }
    nudge(model, NUDGE);
    sit(model);
  }
  editor(model);
  //key S shows the skeleton through the cat, the cat turns see-through with it
  const skeleton = new THREE.SkeletonHelper(model);
  skeleton.visible = false;
  scene.add(skeleton);
  const outline = photoOutline();
  outline.visible = false;
  scene.add(outline);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      outline.visible = !outline.visible;
    }
    if (e.key === 's' || e.key === 'S') {
      skeleton.visible = !skeleton.visible;
      model.traverse((o) => {
        if (o.isMesh) {
          o.material.transparent = skeleton.visible;
          o.material.opacity = skeleton.visible ? 0.35 : 1;
        }
      });
    }
  });
  info.style.display = 'none';
  const sitBox = new THREE.Box3().setFromObject(model, true);
  const sitCenter = sitBox.getCenter(new THREE.Vector3());
  const reach = sitBox.getSize(new THREE.Vector3()).length();
  controls.target.copy(sitCenter);
  camera.position.copy(sitCenter).add(new THREE.Vector3(reach * 1.3, reach * 0.35, reach * 2.7));
  //the view survives a reload
  try {
    const kept = JSON.parse(sessionStorage.getItem('catView'));
    if (kept) {
      camera.position.fromArray(kept[0]);
      controls.target.fromArray(kept[1]);
    }
  } catch {
    //no stored view
  }
  controls.update();
  controls.addEventListener('change', () => {
    try {
      sessionStorage.setItem('catView', JSON.stringify([camera.position.toArray(), controls.target.toArray()]));
    } catch {
      //storage blocked
    }
  });
});

//the model is too coarse to bend at the joints: every triangle is split into four, the new points take the mean
//skin of their edge. 'smooth' also rounds the shape (Loop subdivision), otherwise the shape stays as it is.
//Copies of a point that only differ in their normal are welded first so the split surface stays closed
function subdivide(skinned, smooth) {
  const old = skinned.geometry;
  const position = old.attributes.position;
  const skinIndex = old.attributes.skinIndex;
  const skinWeight = old.attributes.skinWeight;
  const points = [];
  const skins = [];
  const welded = new Map();
  const remap = [];
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e5)).join(',');
    if (!welded.has(key)) {
      welded.set(key, points.length);
      points.push(new THREE.Vector3().fromBufferAttribute(position, i));
      const skin = new Map();
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k);
        if (w > 0) {
          skin.set(skinIndex.getComponent(i, k), (skin.get(skinIndex.getComponent(i, k)) || 0) + w);
        }
      }
      skins.push(skin);
    }
    remap.push(welded.get(key));
  }
  const triangles = [];
  for (let t = 0; t < old.index.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => remap[old.index.getX(t + k)]);
    if (a !== b && b !== c && c !== a) {
      triangles.push([a, b, c]);
    }
  }
  //every edge with the corners facing it, and every point with its neighbours
  const edges = new Map();
  const neighbours = points.map(() => new Set());
  const edge = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  for (const [a, b, c] of triangles) {
    for (const [u, v, w] of [[a, b, c], [b, c, a], [c, a, b]]) {
      if (!edges.has(edge(u, v))) {
        edges.set(edge(u, v), { u, v, facing: [] });
      }
      edges.get(edge(u, v)).facing.push(w);
      neighbours[u].add(v);
      neighbours[v].add(u);
    }
  }
  const open = new Set();
  for (const { u, v, facing } of edges.values()) {
    if (facing.length !== 2) {
      open.add(u);
      open.add(v);
    }
  }
  const mix = (...parts) => {
    const sum = new Map();
    for (const skin of parts) {
      for (const [bone, w] of skin) {
        sum.set(bone, (sum.get(bone) || 0) + w / parts.length);
      }
    }
    return sum;
  };
  const moved = points.map((p, i) => {
    if (!smooth || open.has(i)) {
      return p.clone();
    }
    const n = neighbours[i].size;
    const beta = n === 3 ? 3 / 16 : 3 / (8 * n);
    const out = p.clone().multiplyScalar(1 - n * beta);
    for (const j of neighbours[i]) {
      out.addScaledVector(points[j], beta);
    }
    return out;
  });
  const newSkins = skins.slice();
  for (const e of edges.values()) {
    const { u, v, facing } = e;
    const middle = points[u].clone().add(points[v]).multiplyScalar(0.5);
    if (smooth && facing.length === 2) {
      middle.multiplyScalar(0.75).addScaledVector(points[facing[0]], 0.125).addScaledVector(points[facing[1]], 0.125);
    }
    e.middle = moved.length;
    moved.push(middle);
    newSkins.push(mix(skins[u], skins[v]));
  }
  const index = [];
  for (const [a, b, c] of triangles) {
    const ab = edges.get(edge(a, b)).middle;
    const bc = edges.get(edge(b, c)).middle;
    const ca = edges.get(edge(c, a)).middle;
    index.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  //the four strongest bones of each point, summing to one
  const indices = new Uint16Array(moved.length * 4);
  const weights = new Float32Array(moved.length * 4);
  newSkins.forEach((skin, i) => {
    const strongest = [...skin].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const total = strongest.reduce((t, [, w]) => t + w, 0);
    strongest.forEach(([bone, w], k) => {
      indices[i * 4 + k] = bone;
      weights[i * 4 + k] = w / total;
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(moved.flatMap((p) => p.toArray()), 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  skinned.geometry = geometry;
  old.dispose();
  //keep the faceted low poly look
  skinned.material.flatShading = true;
  skinned.material.needsUpdate = true;
}

//the bones of this model sit off the joints and every end bone lies at the origin:
//move each joint into the middle of the zone where two neighbouring bones share the skin,
//each end to the far tip of its piece, then bind the mesh anew so the cat looks the same at rest
function rebind(model, withKnees) {
  const skinned = model.getObjectByProperty('isSkinnedMesh', true);
  const skeleton = skinned.skeleton;
  skeleton.pose();
  model.updateMatrixWorld(true);
  const bones = skeleton.bones;
  const index = (name) => bones.findIndex((b) => b.name.startsWith(name));
  const pos = skinned.geometry.attributes.position;
  const skinIndex = skinned.geometry.attributes.skinIndex;
  const skinWeight = skinned.geometry.attributes.skinWeight;
  const points = [];
  const weights = [];
  for (let i = 0; i < pos.count; i++) {
    points.push(skinned.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(skinned.matrixWorld));
    const w = {};
    for (let k = 0; k < 4; k++) {
      const j = skinIndex.getComponent(i, k);
      w[j] = (w[j] || 0) + skinWeight.getComponent(i, k);
    }
    weights.push(w);
  }
  const shared = (a, b) => {
    const sum = new THREE.Vector3();
    let total = 0;
    weights.forEach((w, i) => {
      const both = Math.min(w[a] || 0, w[b] || 0);
      sum.addScaledVector(points[i], both);
      total += both;
    });
    return sum.divideScalar(total);
  };
  const tip = (j, from) => {
    let best = null;
    let far = 0;
    weights.forEach((w, i) => {
      if ((w[j] || 0) > 0.5 && points[i].distanceTo(from) > far) {
        far = points[i].distanceTo(from);
        best = points[i];
      }
    });
    return best.clone();
  };
  const at = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
  //shoulders and hips keep their place, the skin seam to the body is on the flank, not at the pivot
  //neck and head keep their pivots too: the shared skin there is on the nape, a pivot on the surface kinks the neck
  const chains = [['pelvis', 'body_1'], ['body_1', 'body_2'], ['pelvis', 'tail_1'], ['tail_1', 'tail_2'], ['tail_2', 'tail_3'], ['tail_3', 'tail_4']];
  for (const side of ['right', 'left']) {
    chains.push([`leg_front_${side}_1`, `leg_front_${side}_2`], [`leg_front_${side}_2`, `leg_front_${side}_3`], [`leg_front_${side}_3`, `leg_front_${side}_4`]);
    chains.push([`leg_back_${side}_1`, `leg_back_${side}_2`], [`leg_back_${side}_2`, `leg_back_${side}_3`], [`leg_back_${side}_3`, `leg_back_${side}_4`]);
  }
  const target = new Map(bones.map((b) => [b, at(b)]));
  for (const [a, b] of chains) {
    target.set(bones[index(b)], shared(index(a), index(b)));
  }
  //the hind legs have no knee: the thigh bone carries the skin down to the hock and bone 2 sits at the hock
  //without skin. Bone 2 becomes the knee, halfway down from hip to hock, and takes the skin below it
  const knees = [];
  for (const side of withKnees ? ['right', 'left'] : []) {
    const thigh = index(`leg_back_${side}_1`);
    const knee = index(`leg_back_${side}_2`);
    const hip = target.get(bones[thigh]);
    const hock = target.get(bones[index(`leg_back_${side}_3`)]);
    //at rest the cat stands, z points down to the ground (it is negative up the body)
    const height = (hip.z + hock.z) / 2;
    const middle = new THREE.Vector3();
    let count = 0;
    weights.forEach((w, i) => {
      if ((w[thigh] || 0) > 0.5 && Math.abs(points[i].z - height) < 1.5) {
        middle.add(points[i]);
        count++;
      }
    });
    target.set(bones[knee], middle.divideScalar(count).setZ(height));
    knees.push([thigh, knee, height]);
  }
  for (const b of bones) {
    if (b.name.includes('_end')) {
      target.set(b, tip(bones.indexOf(b.parent), target.get(b.parent)));
    }
  }
  //parents first, so every child is placed in its parent's final frame
  model.traverse((b) => {
    if (b.isBone && b.parent) {
      model.updateMatrixWorld(true);
      b.position.copy(b.parent.worldToLocal(target.get(b).clone()));
    }
  });
  model.updateMatrixWorld(true);
  //at rest every bone times its inverse gives the mesh's own matrix; keep it that way so pose() still works
  bones.forEach((b, j) => {
    skeleton.boneInverses[j].copy(b.matrixWorld).invert().multiply(skinned.matrixWorld);
  });
  //skin below the knee moves from the thigh bone to the knee bone, blended over a short band around the knee
  for (const [thigh, knee, height] of withKnees ? knees : []) {
    for (let i = 0; i < pos.count; i++) {
      const slots = [0, 1, 2, 3];
      const from = slots.find((k) => skinIndex.getComponent(i, k) === thigh && skinWeight.getComponent(i, k) > 0);
      if (from === undefined) {
        continue;
      }
      const share = THREE.MathUtils.smoothstep(points[i].z, height - 1.5, height + 1.5);
      if (share === 0) {
        continue;
      }
      const moved = skinWeight.getComponent(i, from) * share;
      skinWeight.setComponent(i, from, skinWeight.getComponent(i, from) - moved);
      //into the knee's slot, or the weakest other slot if the knee has none
      let to = slots.find((k) => skinIndex.getComponent(i, k) === knee && k !== from);
      if (to === undefined) {
        to = slots.filter((k) => k !== from).sort((a, b) => skinWeight.getComponent(i, a) - skinWeight.getComponent(i, b))[0];
        const lost = skinWeight.getComponent(i, to);
        skinIndex.setComponent(i, to, knee);
        skinWeight.setComponent(i, to, 0);
        skinWeight.setComponent(i, from, skinWeight.getComponent(i, from) + lost);
      }
      skinWeight.setComponent(i, to, skinWeight.getComponent(i, to) + moved);
    }
  }
  skinIndex.needsUpdate = true;
  skinWeight.needsUpdate = true;
}

//how much wider the trunk gets at the rump and at the chest, blended in between
const WIDTH = { rump: 1.3, chest: 0.85 };
//thighs seen from behind: tall rounded arcs with nearly upright sides, widest ('width', half across) around 'middle'
//above the ground, reaching 'reach' up and down, blended back into the trunk between 'fade' heights
const HAUNCH = SAVED ? { width: 8.7, middle: 6, reach: 7.5, fade: [11, 14] } : { width: 8.7, middle: 8, reach: 9, fade: [15, 19] };

//from behind a sitting cat is pear shaped: widen the whole trunk across the body at rest,
//most at the rump, less towards the chest, each vertex by how much it hangs on the trunk bones
function widen(model, { rump, chest }) {
  const skinned = model.getObjectByProperty('isSkinnedMesh', true);
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  const geometry = skinned.geometry;
  const pos = geometry.attributes.position;
  const skinIndex = geometry.attributes.skinIndex;
  const skinWeight = geometry.attributes.skinWeight;
  const share = skinned.skeleton.bones.map((b) => {
    const name = b.name.replace(/_\d+$/, '');
    if (['pelvis', 'body_1', 'body_2'].includes(name) || /^leg_back_(left|right)_1$/.test(name)) {
      return 1;
    }
    if (name === 'neck' || /^leg_front_(left|right)_1$/.test(name)) {
      return 0.5;
    }
    return 0;
  });
  const toWorld = skinned.matrixWorld;
  const toLocal = toWorld.clone().invert();
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) {
      w += share[skinIndex.getComponent(i, k)] * skinWeight.getComponent(i, k);
    }
    if (w === 0) {
      continue;
    }
    skinned.getVertexPosition(i, p).applyMatrix4(toWorld);
    //at rest the cat stands with x along the body (rump about -12, chest about 12) and y across it
    const along = THREE.MathUtils.smoothstep(p.x, -12, 12);
    const factor = 1 + w * (THREE.MathUtils.lerp(rump, chest, along) - 1);
    const rest = p.clone().applyMatrix4(toLocal);
    const moved = p.setY(p.y * factor).applyMatrix4(toLocal);
    pos.setXYZ(i, pos.getX(i) + moved.x - rest.x, pos.getY(i) + moved.y - rest.y, pos.getZ(i) + moved.z - rest.z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

//from behind a sitting cat's rear is round: every cross section of the seated rear is scaled to a round outline,
//then put into the mesh at rest
function haunches(model, { width, middle, reach, fade }) {
  const skinned = model.getObjectByProperty('isSkinnedMesh', true);
  const geometry = skinned.geometry;
  const pos = geometry.attributes.position;
  const skinIndex = geometry.attributes.skinIndex;
  const toWorld = skinned.matrixWorld;
  const toLocal = toWorld.clone().invert();
  const vertices = (i) => skinned.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(toWorld);
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  const rest = Array.from({ length: pos.count }, (_, i) => vertices(i));
  sit(model);
  const seated = Array.from({ length: pos.count }, (_, i) => vertices(i));
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  //the tail hangs below the ground, the paws stand on it
  const tail = skinned.skeleton.bones.map((b) => b.name.startsWith('tail'));
  const body = seated.map((v, i) => !tail[skinIndex.getComponent(i, 0)]);
  const ground = Math.min(...seated.filter((v, i) => body[i]).map((v) => v.y));
  //only the rear behind the front legs
  const rear = seated.map((v, i) => body[i] && v.x < 3);
  for (let i = 0; i < pos.count; i++) {
    if (!rear[i]) {
      continue;
    }
    const h = seated[i].y - ground;
    //flat sided below the middle, a softer curve up into the back above it
    const power = h < middle ? 3 : 2;
    const round = width * Math.max(0.05, 1 - Math.abs((h - middle) / reach) ** power) ** (1 / power);
    const blend = (1 - THREE.MathUtils.smoothstep(h, fade[0], fade[1])) * (1 - THREE.MathUtils.smoothstep(seated[i].x, -1, 3));
    //the model has only a few rings here: outer points go onto the round outline, inner points stay
    const t = Math.abs(seated[i].z) / round;
    const onto = t < 0.4 ? t : THREE.MathUtils.lerp(t, 1, THREE.MathUtils.smoothstep(t, 0.4, 0.7));
    //above the middle the trunk is never pulled in, so the arc runs smoothly into the back
    const stretch = h > middle ? Math.max(1, onto / Math.max(t, 0.001)) : onto / Math.max(t, 0.001);
    const factor = 1 + blend * (stretch - 1);
    //sideways in the sitting pose is still sideways at rest, the legs only fold in the side view
    const from = rest[i].clone().applyMatrix4(toLocal);
    const to = rest[i].clone().setY(rest[i].y * factor).applyMatrix4(toLocal);
    pos.setXYZ(i, pos.getX(i) + to.x - from.x, pos.getY(i) + to.y - from.y, pos.getZ(i) + to.z - from.z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

//shape editor on the test page: shift + drag moves a point of the seated cat (mirrored to the other side),
//ctrl + z takes the last drag back; moves are kept in the browser until they are copied into NUDGE
function editor(model) {
  const skinned = model.getObjectByProperty('isSkinnedMesh', true);
  const pos = skinned.geometry.attributes.position;
  const toWorld = skinned.matrixWorld;
  const world = (i) => skinned.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(toWorld);
  //copies of each point (other normals) and its mirror, found once at rest
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  const rest = Array.from({ length: pos.count }, (_, i) => world(i));
  sit(model);
  //the skeleton is not quite symmetric, so the partner on the other side is the nearest mirrored point
  const partner = rest.map((p) => {
    let best = 0;
    let near = Infinity;
    rest.forEach((q, i) => {
      const d = (q.x - p.x) ** 2 + (q.y + p.y) ** 2 + (q.z - p.z) ** 2;
      if (d < near) {
        near = d;
        best = i;
      }
    });
    return best;
  });
  const copies = (vertex) => rest.map((v, i) => i).filter((i) => rest[i].distanceTo(rest[vertex]) < 0.01);
  const groups = (vertex) => [[1, copies(vertex)], [-1, Math.abs(rest[vertex].y) < 0.05 ? [] : copies(partner[vertex])]];
  //key M: the cat's right side (right when seen from behind) is copied mirrored onto its left side
  const mirror = () => {
    sit(model);
    for (let i = 0; i < pos.count; i++) {
      if (rest[i].y > 0.05) {
        continue;
      }
      //points on the middle line are set onto the middle, the left side onto the mirrored right side
      const target = rest[i].y > -0.05 ? world(i).setZ(0) : world(partner[i]).multiply(new THREE.Vector3(1, 1, -1));
      const step = target.sub(world(i)).applyMatrix3(follow(skinned, i).invert());
      pos.setXYZ(i, pos.getX(i) + step.x, pos.getY(i) + step.y, pos.getZ(i) + step.z);
    }
    pos.needsUpdate = true;
    skinned.geometry.computeVertexNormals();
  };
  const move = (vertex, [x, y, z]) => {
    for (const [side, group] of groups(vertex)) {
      if (!group.length) {
        continue;
      }
      const step = new THREE.Vector3(x, y, z * side).applyMatrix3(follow(skinned, group[0]).invert());
      for (const j of group) {
        pos.setXYZ(j, pos.getX(j) + step.x, pos.getY(j) + step.y, pos.getZ(j) + step.z);
      }
    }
    pos.needsUpdate = true;
  };
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(SAVED ? 'catEditsBackup' : 'catEdits')) || {};
    } catch {
      return {};
    }
  };
  const edits = load();
  const save = () => {
    try {
      localStorage.setItem(SAVED ? 'catEditsBackup' : 'catEdits', JSON.stringify(edits));
    } catch {
      //storage blocked, the moves only last until reload
    }
  };
  for (const [vertex, delta] of Object.entries(edits)) {
    move(Number(vertex), delta);
  }
  let mirrored = false;
  try {
    mirrored = SAVED || localStorage.getItem('catMirror') === '1';
  } catch {
    //storage blocked
  }
  if (mirrored) {
    mirror();
  }
  skinned.geometry.computeVertexNormals();
  window.__edits = edits;
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.4), new THREE.MeshBasicMaterial({ color: '#e00000', depthTest: false }));
  marker.renderOrder = 9;
  marker.visible = false;
  model.parent.add(marker);
  const hint = document.createElement('div');
  hint.textContent = 'Shift + ziehen: Punkt verschieben (gespiegelt) · Strg + Z: zurück · M: rechte Seite nach links spiegeln · S: Skelett';
  hint.style.cssText = 'position:fixed;left:8px;bottom:8px;font:13px sans-serif;background:#fffd;padding:4px 8px;border-radius:4px';
  document.body.appendChild(hint);
  const history = [];
  let drag = null;
  const ray = new THREE.Raycaster();
  const pointerAt = (e) => {
    ray.setFromCamera(new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1), camera);
  };
  const add = (vertex, delta) => {
    move(vertex, delta);
    const sum = edits[vertex] || [0, 0, 0];
    edits[vertex] = sum.map((v, k) => Math.round((v + delta[k]) * 1000) / 1000);
  };
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (!e.shiftKey) {
      return;
    }
    pointerAt(e);
    const hit = ray.intersectObject(skinned)[0];
    if (!hit) {
      return;
    }
    const corners = [hit.face.a, hit.face.b, hit.face.c].map((i) => [i, world(i)]);
    corners.sort((a, b) => a[1].distanceTo(hit.point) - b[1].distanceTo(hit.point));
    const [vertex, at] = corners[0];
    const normal = camera.getWorldDirection(new THREE.Vector3());
    drag = { vertex, last: at.clone(), start: at.clone(), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, at) };
    marker.position.copy(at);
    marker.visible = true;
    controls.enabled = false;
    try {
      renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      //synthetic pointer without capture
    }
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!drag) {
      return;
    }
    pointerAt(e);
    const to = ray.ray.intersectPlane(drag.plane, new THREE.Vector3());
    if (!to) {
      return;
    }
    add(drag.vertex, to.clone().sub(drag.last).toArray());
    drag.last.copy(to);
    marker.position.copy(world(drag.vertex));
  });
  renderer.domElement.addEventListener('pointerup', () => {
    if (!drag) {
      return;
    }
    history.push([drag.vertex, drag.last.clone().sub(drag.start).toArray()]);
    skinned.geometry.computeVertexNormals();
    save();
    drag = null;
    controls.enabled = true;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') {
      mirror();
      try {
        localStorage.setItem('catMirror', '1');
      } catch {
        //storage blocked
      }
    }
    if (e.key === 'z' && (e.ctrlKey || e.metaKey) && history.length) {
      const [vertex, delta] = history.pop();
      add(vertex, delta.map((v) => -v));
      skinned.geometry.computeVertexNormals();
      save();
      marker.position.copy(world(vertex));
    }
  });
}

//how the seated point follows a small step of the stored point along each axis
function follow(skinned, i) {
  const pos = skinned.geometry.attributes.position;
  const world = () => skinned.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(skinned.matrixWorld);
  const base = world();
  const columns = [0, 1, 2].map((axis) => {
    pos.setComponent(i, axis, pos.getComponent(i, axis) + 0.001);
    const moved = world().sub(base).divideScalar(0.001);
    pos.setComponent(i, axis, pos.getComponent(i, axis) - 0.001);
    return moved;
  });
  return new THREE.Matrix3().set(
    columns[0].x, columns[1].x, columns[2].x,
    columns[0].y, columns[1].y, columns[2].y,
    columns[0].z, columns[1].z, columns[2].z,
  );
}

//a sitting cat is a round, full egg: the trunk is blown up from a few balloons inside the seated body (side view x forward,
//y up, ground about 12.5): each pushes the skin around it outwards by 'push', fading out at 'reach'
const BLOBS = [
  { at: [-6, 20], reach: 10, push: 3.5 },
  { at: [-3, 27], reach: 7, push: 1 },
  { at: [3, 33], reach: 8, push: 2.5 },
  { at: [-6, 33], reach: 9, push: 2 },
];
//how much each bone's skin takes part, the legs below the shoulder, the head and most of the tail stay as they are
const TRUNK = { pelvis: 1, body_1: 1, body_2: 1, leg_back_1: 1, leg_back_2: 0.6, neck: 0.5, leg_front_1: 0.6, tail_1: 0.3 };

function inflate(model, blobs) {
  const skinned = model.getObjectByProperty('isSkinnedMesh', true);
  const pos = skinned.geometry.attributes.position;
  const skinIndex = skinned.geometry.attributes.skinIndex;
  const skinWeight = skinned.geometry.attributes.skinWeight;
  const share = skinned.skeleton.bones.map((b) => TRUNK[b.name.replace(/_\d+$/, '').replace(/_(left|right)/, '')] || 0);
  sit(model);
  const seated = Array.from({ length: pos.count }, (_, i) => skinned.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(skinned.matrixWorld));
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) {
      w += share[skinIndex.getComponent(i, k)] * skinWeight.getComponent(i, k);
    }
    if (w === 0) {
      continue;
    }
    const step = new THREE.Vector3();
    for (const { at, reach, push } of blobs) {
      const away = seated[i].clone().sub(new THREE.Vector3(at[0], at[1], 0));
      const d = away.length();
      step.addScaledVector(away.normalize(), push * (1 - THREE.MathUtils.smoothstep(d, reach * 0.4, reach * 1.3)));
    }
    step.multiplyScalar(w).applyMatrix3(follow(skinned, i).invert());
    pos.setXYZ(i, pos.getX(i) + step.x, pos.getY(i) + step.y, pos.getZ(i) + step.z);
  }
  pos.needsUpdate = true;
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  skinned.geometry.computeVertexNormals();
}

//outline of the side photo of a sitting cat, scaled onto our cat (ground and front paw lined up), key R shows it
const PHOTO = [[392, 385], [392, 365], [378, 335], [372, 300], [385, 275], [395, 250], [392, 225], [385, 205], [395, 160], [395, 145], [385, 130], [365, 115], [345, 112], [338, 108], [328, 118], [318, 130], [305, 170], [300, 200], [275, 215], [250, 235], [232, 265], [218, 300], [205, 330], [203, 355], [212, 375], [225, 385], [392, 385]];

function photoOutline() {
  const scale = 41.3 / 273;
  const points = PHOTO.map(([x, y]) => new THREE.Vector3(10.6 + (x - 390) * scale, 12.5 + (385 - y) * scale, 9));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#d02020', depthTest: false }));
  line.renderOrder = 9;
  return line;
}

//single points moved by hand in the sitting pose, by vertex index of the model, mirrored to the other side:
//[vertex, [forward, up, sideways]]
const NUDGE = SAVED ? [[711, [2, 2.2, 0.2]], [585, [0, 2.2, 0]]] : [];

function nudge(model, moves) {
  const skinned = model.getObjectByProperty('isSkinnedMesh', true);
  const pos = skinned.geometry.attributes.position;
  const toWorld = skinned.matrixWorld;
  const world = (i) => skinned.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(toWorld);
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  const rest = Array.from({ length: pos.count }, (_, i) => world(i));
  sit(model);
  for (const [vertex, [forward, up, sideways]] of moves) {
    const at = rest[vertex];
    //the point itself, its copies with other normals, and the same point on the other side
    for (const side of [1, -1]) {
      const group = rest.map((v, i) => i).filter((i) => rest[i].distanceTo(new THREE.Vector3(at.x, at.y * side, at.z)) < 0.01);
      if (!group.length) {
        continue;
      }
      //the sitting cat looks along x, so sideways flips with the side
      const step = new THREE.Vector3(forward, up, sideways * side).applyMatrix3(follow(skinned, group[0]).invert());
      for (const j of group) {
        pos.setXYZ(j, pos.getX(j) + step.x, pos.getY(j) + step.y, pos.getZ(j) + step.z);
      }
    }
  }
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  pos.needsUpdate = true;
  skinned.geometry.computeVertexNormals();
}

//sitting pose found on the test page: the skeleton lies sideways at rest, so it is turned upright first,
//then every bone is aimed along a direction in the side view (x forward, y up)
const SIT = SAVED
  ? { spine: 50, chest: 0, neck: [0.55, 0.84], pelvis: 50, thigh: [1, 0], shin: [-1, -0.1], hock: [1, -0.35], toe: [1, -0.35], front: 1.35, frontAim: [0.06, -1], foot: 1.3, shinLength: 1 }
  : { spine: 50, chest: 0.35, neck: [0.2, 0.98], pelvis: 50, thigh: [1, 0.5], shin: [-0.2, -1], hock: [1, -0.02], toe: [1, -0.1], front: 1.55, frontAim: [0.2, -1], foot: 1.0, shinLength: 1 };

function sit(model, p = SIT) {
  const skinned = model.getObjectByProperty('isSkinnedMesh', true);
  const bone = (name) => {
    let found = null;
    model.traverse((o) => {
      if (o.isBone && o.name.replace(/_\d+$/, '') === name) {
        found = o;
      }
    });
    return found;
  };
  const at = (name) => new THREE.Vector3().setFromMatrixPosition(bone(name).matrixWorld);
  const setWorldQuaternion = (b, q) => {
    const parent = new THREE.Quaternion();
    b.parent.getWorldQuaternion(parent);
    b.quaternion.copy(parent.invert().multiply(q));
    model.updateMatrixWorld(true);
  };
  const turn = (b, q) => {
    const current = new THREE.Quaternion();
    b.getWorldQuaternion(current);
    setWorldQuaternion(b, q.multiply(current));
  };
  const aim = (name, child, [x, y]) => {
    model.updateMatrixWorld(true);
    const now = at(child).sub(at(name)).normalize();
    turn(bone(name), new THREE.Quaternion().setFromUnitVectors(now, new THREE.Vector3(x, y, 0).normalize()));
  };
  //the middle of the piece hanging on a bone, some bones point away from their piece
  const pos = skinned.geometry.attributes.position;
  const skinIndex = skinned.geometry.attributes.skinIndex;
  const skinWeight = skinned.geometry.attributes.skinWeight;
  const bones = skinned.skeleton.bones;
  const middleOf = (name) => {
    model.updateMatrixWorld(true);
    const sum = new THREE.Vector3();
    const v = new THREE.Vector3();
    let count = 0;
    for (let i = 0; i < pos.count; i++) {
      let strongest = 0;
      let owner = 0;
      for (let k = 0; k < 4; k++) {
        if (skinWeight.getComponent(i, k) > strongest) {
          strongest = skinWeight.getComponent(i, k);
          owner = skinIndex.getComponent(i, k);
        }
      }
      if (bones[owner].name.startsWith(name)) {
        skinned.getVertexPosition(i, v);
        sum.add(v.applyMatrix4(skinned.matrixWorld));
        count++;
      }
    }
    return sum.divideScalar(count);
  };
  skinned.skeleton.pose();
  model.updateMatrixWorld(true);
  const sideways = at('leg_back_right_1').sub(at('leg_back_left_1')).normalize();
  turn(bone('_rootJoint'), new THREE.Quaternion().setFromUnitVectors(sideways, new THREE.Vector3(0, 0, 1)));
  //one straight back from the rump up to the head
  const spine = THREE.MathUtils.degToRad(p.spine);
  //the pelvis tips further so the rump sits on the ground
  const pelvis = THREE.MathUtils.degToRad(p.pelvis);
  aim('pelvis', 'body_1', [Math.cos(pelvis), Math.sin(pelvis)]);
  aim('body_1', 'body_2', [Math.cos(spine), Math.sin(spine)]);
  aim('body_2', 'neck', [Math.cos(spine + p.chest), Math.sin(spine + p.chest)]);
  aim('neck', 'head', p.neck);
  //the face is levelled by the head itself, so the neck can stand up
  const face = middleOf('head').sub(at('head')).normalize();
  turn(bone('head'), new THREE.Quaternion().setFromUnitVectors(face, new THREE.Vector3(0.98, 0.15, 0).normalize()));
  for (const side of ['right', 'left']) {
    const front = (i) => `leg_front_${side}_${i}`;
    //the front legs of this model are short for a sitting cat
    bone(front(1)).scale.set(1, p.front, 1);
    bone(front(2)).scale.set(1, p.front, 1);
    model.updateMatrixWorld(true);
    aim(front(1), front(2), p.frontAim);
    aim(front(2), front(3), [0, -1]);
    //hind legs folded like a sitting cat's skeleton: thigh forward and a little up, shin steep back down to the hock,
    //the long foot flat on the ground forward
    const back = (i) => `leg_back_${side}_${i}`;
    //bone 2 carries no skin, it is the shin; scaling it scales the foot too, so the foot takes that back
    bone(back(2)).scale.setScalar(p.shinLength);
    bone(back(3)).scale.set(1 / p.shinLength, p.foot / p.shinLength, 1 / p.shinLength);
    aim(back(1), back(2), p.thigh);
    aim(back(2), back(3), p.shin);
    aim(back(3), back(4), p.hock);
    aim(back(4), `leg_back_${side}_4_end`, p.toe);
  }
  //the tail goes out behind the rump, then curves down into a hanging tail
  for (const [name, [x, y]] of [['tail_1', [-1, -0.2]], ['tail_2', [-0.75, -0.65]], ['tail_3', [-0.25, -1]], ['tail_4', [-0.05, -1]]]) {
    const now = middleOf(name).sub(at(name)).normalize();
    turn(bone(name), new THREE.Quaternion().setFromUnitVectors(now, new THREE.Vector3(x, y, 0).normalize()));
  }
}

function depth(o) {
  let d = 0;
  while (o.parent && o.parent.isBone) {
    d++;
    o = o.parent;
  }
  return d;
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  mixerHolder.mixer?.update(clock.getDelta());
  controls.update();
  renderer.render(scene, camera);
});
