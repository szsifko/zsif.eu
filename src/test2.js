//TEMP test page for the fence cat from somali.js with a shape editor, not part of the site
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSomali, updateSomali, applyShape } from './somali.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9eef3');
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.01, 100);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight('#ffffff', '#888888', 2));
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.position.set(3, 5, 4);
scene.add(sun);
//a fence top rail to sit on, the garden is towards +z
const rail = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.14), new THREE.MeshStandardMaterial({ color: '#dddddd' }));
rail.position.y = -0.025;
scene.add(rail);
document.getElementById('info').style.display = 'none';

const cat = createSomali();
scene.add(cat.root);
const pointer = new THREE.Vector2();
let paused = false;
window.__test2 = { THREE, cat, camera, controls };

//the view survives a reload
controls.target.set(0, 0.35, 0);
camera.position.set(0.9, 0.6, 1.6);
try {
  const kept = JSON.parse(sessionStorage.getItem('somaliView'));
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
    sessionStorage.setItem('somaliView', JSON.stringify([camera.position.toArray(), controls.target.toArray()]));
  } catch {
    //storage blocked
  }
});

//shape editor: shift + drag moves a point of the fur (mirrored to the other side), ctrl + z takes the last drag back,
//P pauses the breathing so the cat holds still; moves are kept in the browser until they are copied into SHAPE
//light grey with black edges, to see the shape and its triangles while editing
cat.ready.then(() => {
  const grey = new THREE.MeshStandardMaterial({ color: '#d4d4d4', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const wire = new THREE.MeshBasicMaterial({ color: '#000000', wireframe: true });
  const solids = [];
  cat.model.traverse((o) => {
    if (o.isSkinnedMesh) {
      solids.push(o);
    }
  });
  const wires = [];
  for (const mesh of solids) {
    //the painted fur meshes are the ones the editor works on
    mesh.userData.fur = !!mesh.material.map;
    mesh.userData.painted = mesh.material;
    mesh.material = grey;
    const edges = new THREE.SkinnedMesh(mesh.geometry, wire);
    edges.bind(mesh.skeleton, mesh.bindMatrix);
    edges.frustumCulled = false;
    edges.raycast = () => {};
    mesh.parent.add(edges);
    wires.push(edges);
  }
  //key T switches between the grey mesh and the painted fur
  window.addEventListener('keydown', (e) => {
    if (e.key === 't' || e.key === 'T') {
      const toFur = solids[0].material === grey;
      for (const mesh of solids) {
        mesh.material = toFur ? mesh.userData.painted : grey;
      }
      for (const edges of wires) {
        edges.visible = !toFur;
      }
    }
  });
});

cat.ready.then(() => {
  const meshes = [];
  cat.model.traverse((o) => {
    if (o.isSkinnedMesh && o.userData.fur) {
      meshes.push(o);
    }
  });
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem('somaliEdits')) || {};
    } catch {
      return {};
    }
  };
  const edits = load();
  applyShape(cat.model, edits);
  window.__edits = edits;
  const save = () => {
    try {
      localStorage.setItem('somaliEdits', JSON.stringify(edits));
    } catch {
      //storage blocked, the moves only last until reload
    }
  };
  //per mesh: copies of each point (seams of the painted fur) and the mirror axis of the mesh's own space
  const info = new Map(meshes.map((mesh) => {
    const pos = mesh.geometry.attributes.position;
    const points = Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
    const size = new THREE.Box3().setFromPoints(points).getSize(new THREE.Vector3());
    const nearest = (p) => {
      let best = 0;
      let near = Infinity;
      points.forEach((q, i) => {
        const d = q.distanceToSquared(p);
        if (d < near) {
          near = d;
          best = i;
        }
      });
      return [best, Math.sqrt(near)];
    };
    //the axis that maps the cat onto itself when flipped
    let axis = 0;
    let fit = Infinity;
    for (const a of [0, 1, 2]) {
      let sum = 0;
      for (let i = 0; i < points.length; i += 7) {
        const flipped = points[i].clone().setComponent(a, -points[i].getComponent(a));
        sum += nearest(flipped)[1];
      }
      if (sum < fit) {
        fit = sum;
        axis = a;
      }
    }
    const tolerance = size.length() * 0.001;
    const copies = (i) => points.map((q, j) => j).filter((j) => points[j].distanceTo(points[i]) < tolerance);
    return [mesh, { pos, points, axis, nearest, copies, tolerance }];
  }));
  const world = (mesh, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
  //how the shown point follows a small step of the stored point along each axis
  const follow = (mesh, i) => {
    const pos = mesh.geometry.attributes.position;
    const base = world(mesh, i);
    const columns = [0, 1, 2].map((a) => {
      pos.setComponent(i, a, pos.getComponent(i, a) + 0.001);
      const moved = world(mesh, i).sub(base).divideScalar(0.001);
      pos.setComponent(i, a, pos.getComponent(i, a) - 0.001);
      return moved;
    });
    return new THREE.Matrix3().set(
      columns[0].x, columns[1].x, columns[2].x,
      columns[0].y, columns[1].y, columns[2].y,
      columns[0].z, columns[1].z, columns[2].z,
    );
  };
  const shift = (mesh, i, step) => {
    const { pos } = info.get(mesh);
    pos.setXYZ(i, pos.getX(i) + step.x, pos.getY(i) + step.y, pos.getZ(i) + step.z);
    pos.needsUpdate = true;
    edits[mesh.name] ||= {};
    const sum = edits[mesh.name][i] || [0, 0, 0];
    edits[mesh.name][i] = sum.map((v, k) => Math.round((v + step.getComponent(k)) * 1e5) / 1e5);
  };
  //moves a point and its copies by a step in the mesh's own space, the mirrored point by the flipped step
  const move = (mesh, vertex, step) => {
    const { points, axis, nearest, copies, tolerance } = info.get(mesh);
    const here = copies(vertex);
    for (const i of here) {
      shift(mesh, i, step);
    }
    if (Math.abs(points[vertex].getComponent(axis)) > tolerance * 3) {
      const [partner] = nearest(points[vertex].clone().setComponent(axis, -points[vertex].getComponent(axis)));
      const flipped = step.clone().setComponent(axis, -step.getComponent(axis));
      for (const i of copies(partner)) {
        if (!here.includes(i)) {
          shift(mesh, i, flipped);
        }
      }
    }
    //the stored points move along, so later mirrors still find their partner
    for (const [m, data] of info) {
      if (m === mesh) {
        for (let i = 0; i < data.pos.count; i++) {
          data.points[i].fromBufferAttribute(data.pos, i);
        }
      }
    }
  };

  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.008), new THREE.MeshBasicMaterial({ color: '#e00000', depthTest: false }));
  marker.renderOrder = 9;
  marker.visible = false;
  scene.add(marker);
  const hint = document.createElement('div');
  hint.textContent = 'Shift + ziehen: Punkt verschieben (gespiegelt) · Strg + Z: zurück · T: Fell / Netz';
  hint.style.cssText = 'position:fixed;left:8px;bottom:8px;font:13px sans-serif;background:#fffd;padding:4px 8px;border-radius:4px';
  document.body.appendChild(hint);

  const history = [];
  let drag = null;
  const ray = new THREE.Raycaster();
  const aimAt = (e) => {
    ray.setFromCamera(new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1), camera);
  };
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (!e.shiftKey) {
      return;
    }
    aimAt(e);
    const hit = ray.intersectObjects(meshes)[0];
    if (!hit) {
      return;
    }
    const mesh = hit.object;
    const corners = [hit.face.a, hit.face.b, hit.face.c].map((i) => [i, world(mesh, i)]);
    corners.sort((a, b) => a[1].distanceTo(hit.point) - b[1].distanceTo(hit.point));
    const [vertex, at] = corners[0];
    drag = { mesh, vertex, last: at.clone(), moved: [], plane: new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), at) };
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
    aimAt(e);
    const to = ray.ray.intersectPlane(drag.plane, new THREE.Vector3());
    if (!to) {
      return;
    }
    const step = to.clone().sub(drag.last).applyMatrix3(follow(drag.mesh, drag.vertex).invert());
    move(drag.mesh, drag.vertex, step);
    drag.moved.push(step);
    drag.last.copy(to);
    marker.position.copy(world(drag.mesh, drag.vertex));
  });
  renderer.domElement.addEventListener('pointerup', () => {
    if (!drag) {
      return;
    }
    const total = drag.moved.reduce((t, s) => t.add(s), new THREE.Vector3());
    history.push([drag.mesh, drag.vertex, total]);
    save();
    drag = null;
    controls.enabled = true;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'p' || e.key === 'P') {
      paused = !paused;
    }
    if (e.key === 'z' && (e.ctrlKey || e.metaKey) && history.length) {
      const [mesh, vertex, total] = history.pop();
      move(mesh, vertex, total.clone().negate());
      save();
      marker.position.copy(world(mesh, vertex));
    }
  });
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!paused) {
    updateSomali(cat, dt, pointer, null);
  }
  controls.update();
  renderer.render(scene, camera);
});
