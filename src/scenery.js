import * as THREE from 'three';
import { toonGradient } from './cats.js';
import { FENCE_TOP, PLAIN_DEPTH } from './constants.js';
import { createNature } from './nature.js';
import { SEASON, WEATHER, isAutumn, isBirthday, isChristmas, isHeatingSeason } from './season.js';
import { createColorfulBulbs } from './festive.js';
import { seasonGreen, seasonGreenRgba } from './palette.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

//illustrated scenery from the photos: stone wall with white railing in front,
//the house with porch, solar panels and skylights behind

const INK_DAY = new THREE.Color('#1b1a20');
//at night the ink turns a dark grey blue: still there, but no longer bright lines in the dark
const INK_NIGHT = new THREE.Color('#3e465e');
export const inkLine = new THREE.LineBasicMaterial({ color: INK_DAY });

const materials = new Map();

function toon(color) {
  if (!materials.has(color)) {
    materials.set(color, new THREE.MeshToonMaterial({ color, gradientMap: toonGradient }));
  }
  return materials.get(color);
}

//in winter a snow cover lies on everything
const snowy = () => SEASON === 'winter';
const SNOW_WHITE = '#eef2f6';

//layer of snow lying on a flat top, following its shape with soft rounded edges; the lower half is hidden
//inside the thing it lies on
function snowPillow(width, depth, height, pos) {
  const radius = Math.min(height * 0.95, width / 2, depth / 2);
  return part(new RoundedBoxGeometry(width, height * 2, depth, 3, radius), SNOW_WHITE, { pos, edges: false });
}

//long rounded bead of snow along x, lying on a ledge
function snowRoll(length, height, depth, pos) {
  const roll = part(new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), SNOW_WHITE, { pos, edges: false });
  roll.scale.set(length, height, depth / 2);
  return roll;
}

//mesh with thin ink lines on its hard edges, like a drawing
function part(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], edges = true, shadow = true, material } = {}) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, material ?? toon(color));
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  if (edges) {
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), inkLine));
  }
  group.position.set(...pos);
  group.rotation.set(...rot);
  return group;
}

function box(w, h, d, color, pos, options = {}) {
  return part(new THREE.BoxGeometry(w, h, d), color, { pos, ...options });
}

//---------- fence ----------

const STONE = ['#d8c9a3', '#cfbf97', '#dccfab', '#c9b88f'];
const STONE_CAP = '#bfb08b';
const RAIL_WHITE = '#f3f2ec';
const WALL_HEIGHT = 0.5;
const WALL_DEPTH = 0.3;

//one straight run of stone wall with railing along local x; pillars stand at the given positions
function createFenceRun(from, to, pillars) {
  const group = new THREE.Group();

  //stone blocks in running bond
  const rows = 3;
  const rowHeight = WALL_HEIGHT / rows;
  const blockLength = 0.5;
  for (let r = 0; r < rows; r++) {
    for (let x = from - (r % 2) * blockLength / 2; x < to; x += blockLength) {
      const start = Math.max(x, from);
      const end = Math.min(x + blockLength, to);
      const color = STONE[Math.abs(Math.floor(x * 7 + r * 3)) % STONE.length];
      group.add(box(end - start - 0.01, rowHeight - 0.01, WALL_DEPTH, color, [(start + end) / 2, rowHeight * (r + 0.5), 0], { shadow: false }));
    }
  }
  group.add(box(to - from, 0.04, WALL_DEPTH + 0.04, STONE_CAP, [(from + to) / 2, WALL_HEIGHT + 0.02, 0]));

  //stone pillars with cover slab
  for (const x of pillars) {
    for (let r = 0; r < 6; r++) {
      group.add(box(0.36, 0.2, 0.36, STONE[(r + Math.round(x)) & 3], [x, 0.1 + r * 0.205, 0]));
    }
    group.add(box(0.44, 0.06, 0.44, STONE_CAP, [x, 1.26, 0]));
    if (snowy()) {
      group.add(snowPillow(0.42, 0.42, 0.07, [x, 1.29, 0]));
    }
  }
  if (snowy()) {
    group.add(snowPillow(to - from, WALL_DEPTH + 0.02, 0.035, [(from + to) / 2, WALL_HEIGHT + 0.04, 0]));
  }

  //white railing between the pillars; the cats sit on the top rail
  const stops = [from, ...pillars, to];
  for (let i = 0; i < stops.length - 1; i++) {
    const start = stops[i] + (pillars.includes(stops[i]) ? 0.2 : 0);
    const end = stops[i + 1] - (pillars.includes(stops[i + 1]) ? 0.2 : 0);
    const length = end - start;
    if (length <= 0) {
      continue;
    }
    const mid = (start + end) / 2;
    group.add(box(length, 0.05, 0.14, RAIL_WHITE, [mid, FENCE_TOP - 0.025, 0]));
    group.add(box(length, 0.035, 0.05, RAIL_WHITE, [mid, FENCE_TOP - 0.16, 0]));
    group.add(box(length, 0.035, 0.05, RAIL_WHITE, [mid, WALL_HEIGHT + 0.08, 0]));
    for (let x = start + 0.06; x < end; x += 0.15) {
      group.add(box(0.03, FENCE_TOP - WALL_HEIGHT - 0.1, 0.03, RAIL_WHITE, [x, (FENCE_TOP + WALL_HEIGHT) / 2 - 0.02, 0], { edges: false }));
    }
  }
  return group;
}

//front fence along the street, plus the side fence on the right running back to the house corner
//right house corner: house x 1.2 + scale 0.5 * local 5.8
//the fence ends short on the left, so the willow and the bench stay visible; on the right it meets the house corner
const CORNER_X = 4.1;
const LAMP_PILLAR_X = -1.75;
const HOUSE_FRONT_Z = -6.5;

//---------- pot plant on the pillar ----------

//terracotta pot with a thick rim and soil, a bushy red geranium in it: round wavy leaves that spill
//a little over the rim and clusters of red flowers on short stalks
function createPotPlant() {
  const group = new THREE.Group();
  const random = seeded(6262);
  //pot: tapered body, a rolled rim on top
  const profile = [
    [0.001, 0], [0.105, 0], [0.11, 0.01], [0.14, 0.15], [0.15, 0.15], [0.158, 0.165],
    [0.158, 0.2], [0.15, 0.21], [0.142, 0.205], [0.142, 0.17], [0.001, 0.17],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  group.add(part(new THREE.LatheGeometry(profile, 24), '#b9603e', { edges: false }));
  //ink outline of the pot as a slightly bigger dark back side copy
  const potInk = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), new THREE.MeshBasicMaterial({ color: '#1b1a20', side: THREE.BackSide }));
  potInk.scale.set(1.04, 1.01, 1.04);
  group.add(potInk);
  group.add(part(new THREE.CircleGeometry(0.142, 20), '#4a3427', { pos: [0, 0.18, 0], rot: [-Math.PI / 2, 0, 0], edges: false }));

  const plant = new THREE.Group();
  plant.position.y = 0.18;
  group.add(plant);
  const leafGreens = ['#3f6f2e', '#4a7d35', '#558a3c'].map((color) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient, side: THREE.DoubleSide }));
  const ink = new THREE.MeshBasicMaterial({ color: '#1b1a20', side: THREE.BackSide });
  //round wavy geranium leaf: a slightly cupped disc with a scalloped edge
  const leafShape = new THREE.Shape();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 1 + 0.12 * Math.sin(a * 7);
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    if (i === 0) {
      leafShape.moveTo(...p);
    } else {
      leafShape.lineTo(...p);
    }
  }
  const leafGeometry = new THREE.ShapeGeometry(leafShape, 8);
  const lp = leafGeometry.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    lp.setZ(i, 0.25 * (lp.getX(i) ** 2 + lp.getY(i) ** 2));
  }
  leafGeometry.computeVertexNormals();
  for (let i = 0; i < 44; i++) {
    const angle = random() * Math.PI * 2;
    const reach = 0.04 + random() * 0.13;
    const leaf = new THREE.Group();
    const size = 0.045 + random() * 0.025;
    leaf.position.set(Math.cos(angle) * reach, 0.02 + random() * 0.1 - reach * 0.25, Math.sin(angle) * reach);
    //faces up and outwards, the outer ones droop over the rim
    leaf.rotation.set(-Math.PI / 2 + reach * 3 * Math.sin(angle) * 0.9, 0, reach * 3 * -Math.cos(angle) * 0.9);
    leaf.rotateZ(random() * Math.PI);
    const mesh = new THREE.Mesh(leafGeometry, leafGreens[Math.floor(random() * leafGreens.length)]);
    mesh.scale.setScalar(size);
    const outline = new THREE.Mesh(leafGeometry, ink);
    outline.scale.setScalar(size * 1.12);
    outline.position.z = -0.002;
    leaf.add(outline, mesh);
    plant.add(leaf);
  }
  //flower umbels: little balls of red florets on short stalks above the leaves
  const reds = ['#d8323a', '#e5464a', '#c42a33'].map((color) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient }));
  const stalk = new THREE.MeshToonMaterial({ color: '#4f7a36', gradientMap: toonGradient });
  const floret = new THREE.SphereGeometry(0.014, 8, 6);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + random() * 0.6;
    const reach = 0.03 + random() * 0.08;
    const top = new THREE.Vector3(Math.cos(angle) * reach, 0.17 + random() * 0.06, Math.sin(angle) * reach);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(top.x * 0.3, 0.04, top.z * 0.3), new THREE.Vector3(top.x * 0.8, top.y * 0.7, top.z * 0.8), top);
    plant.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.004, 4, false), stalk));
    const umbel = new THREE.Group();
    umbel.position.copy(top);
    for (let f = 0; f < 11; f++) {
      const phi = Math.acos(1 - random() * 1.3);
      const theta = random() * Math.PI * 2;
      const flower = new THREE.Group();
      const petalBall = new THREE.Mesh(floret, reds[Math.floor(random() * reds.length)]);
      const petalInk = new THREE.Mesh(floret, ink);
      petalInk.scale.setScalar(1.15);
      flower.add(petalInk, petalBall);
      flower.position.set(Math.sin(phi) * Math.cos(theta) * 0.03, Math.cos(phi) * 0.025, Math.sin(phi) * Math.sin(theta) * 0.03);
      umbel.add(flower);
    }
    plant.add(umbel);
  }
  group.traverse((o) => {
    o.raycast = () => {};
  });
  return group;
}

function createFence() {
  const group = new THREE.Group();
  //the street fence runs from the lamp pillar (the path leaves through the gap left of it) to the corner pillar
  group.add(createFenceRun(LAMP_PILLAR_X - 0.18, CORNER_X + 0.18, [LAMP_PILLAR_X, CORNER_X]));
  //ends with a full height pillar right at the house wall, a flower pot on top like on the photo
  const lastPillar = -HOUSE_FRONT_Z - 0.2;
  const side = createFenceRun(0.2, -HOUSE_FRONT_Z, [3.2, lastPillar]);
  //the geranium is taken indoors over winter
  if (SEASON !== 'winter') {
    const pot = createPotPlant();
    pot.position.set(lastPillar, 1.29, 0);
    side.add(pot);
  }
  //local +x of the run points away from the street towards the house
  side.rotation.y = Math.PI / 2;
  side.position.x = CORNER_X;
  group.add(side);
  return group;
}

//---------- house ----------

//colours a touch darker than on the photos, the bright toon lighting lifts them
const WALL = '#8d96ad';
//the projecting middle part is rendered almost white like on the photos
const WALL_LIGHT = '#e4e6eb';
const PLINTH = '#6c7078';
const ROOF = '#7a3324';
const TRIM = '#f4f4f1';
const GLASS = '#7f93ad';
const PANEL = '#1e2a47';
const FLASHING = '#5a5d63';

//fine plaster: tiny light and dark grains, multiplied over the wall colour
function createPlasterTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgb(238, 238, 238)';
  ctx.fillRect(0, 0, size, size);
  const random = seeded(4545);
  for (let i = 0; i < 1600; i++) {
    const shade = Math.floor(205 + random() * 50);
    ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    ctx.fillRect(random() * size, random() * size, 1, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

//solar panel: dark blue cells in a 6 x 10 grid with light gaps, inside a silver aluminium frame
function createPanelTexture() {
  const w = 60;
  const h = 100;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b9bdc4';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#5c6a86';
  ctx.fillRect(3, 3, w - 6, h - 6);
  const cw = (w - 6) / 6;
  const ch = (h - 6) / 10;
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#1c2846' : '#202d4e';
      ctx.fillRect(3 + col * cw + 0.6, 3 + row * ch + 0.6, cw - 1.2, ch - 1.2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//concrete roof tiles like the classic Bramac pan: across the slope each tile has one big round roll and a
//flat, slightly hollow pan; down the slope the courses overlap, so every lower edge stands out with a
//little step. Every tile a slightly different red. Lies on the slab top (y 0.16), +z downhill times dir
const TILE_WIDTH = 0.45;
const TILE_COURSE = 0.45;
function createRoofTiles(width, length, dir, phase) {
  //red concrete, or white under the winter snow
  const tileColor = new THREE.Color(snowy() ? '#f0f4f7' : '#7a3324');
  const xs = [];
  for (let x = -width / 2; x < width / 2 - 1e-6; x += TILE_WIDTH / 12) {
    xs.push(x);
  }
  xs.push(width / 2);
  //each course: a few rows down its length, then a very short one so the lower edge becomes a step
  const ss = [];
  for (let c = 0; c * TILE_COURSE < length; c++) {
    for (const f of [0, 0.3, 0.6, 0.9, 0.97]) {
      const s = (c + f) * TILE_COURSE;
      if (s < length) {
        ss.push(s);
      }
    }
  }
  ss.push(length);
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  for (const s of ss) {
    const v = (s / TILE_COURSE) % 1;
    const course = Math.floor(s / TILE_COURSE);
    for (const x of xs) {
      const u = (((x + phase) / TILE_WIDTH) % 1 + 1) % 1;
      const rollUp = u < 0.4 ? Math.sin((Math.PI * u) / 0.4) : 0;
      const pan = u < 0.4 ? 0 : Math.sin((Math.PI * (u - 0.4)) / 0.6);
      //thicker towards the lower edge of the tile, where it lies on the course below
      positions.push(x, 0.165 + rollUp * 0.07 + v * 0.045, dir * s);
      //normals only follow the wave across the slope, so the toon light does not cut crescents into
      //the pans and steps; the rows and their edges come from the painted shading below
      const slopeX = u < 0.4
        ? (0.07 * Math.PI / 0.4) * Math.cos((Math.PI * u) / 0.4) / TILE_WIDTH
        : 0;
      const nx = -slopeX;
      const nLength = Math.hypot(nx, 1);
      normals.push(nx / nLength, 1 / nLength, 0);
      const tile = Math.floor((x + phase) / TILE_WIDTH);
      //light on the top of the roll, a darker front edge at the foot of each tile and its shadow on the tile below
      const edge = v >= 0.96 ? 0.8 : v < 0.1 ? 0.72 + (v / 0.1) * 0.28 : 1;
      const shade = (0.95 + (Math.abs(Math.sin(tile * 127.1 + course * 311.7) * 43758.5) % 1) * 0.08)
        * (0.9 + rollUp * 0.1 - pan * 0.03) * (1 - 0.15 * slopeX)
        * edge;
      colors.push(tileColor.r * shade, tileColor.g * shade, tileColor.b * shade);
    }
  }
  const row = xs.length;
  for (let j = 0; j < ss.length - 1; j++) {
    for (let i = 0; i < row - 1; i++) {
      const a = j * row + i;
      const b = a + row;
      if (dir > 0) {
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      } else {
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient });
  if (snowy()) {
    trackSnow(material);
  }
  const mesh = new THREE.Mesh(geo, material);
  //no self-shadowing: the shadows of the tile edges are painted in, map shadows made crescents in the pans
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

//sloped roof slab: a group placed at the ridge whose local +z runs downhill and +y points out
//phase: distance from the slope centre to where the tile pattern starts, so a slope lying on another one
//continues its tiles; vergeFrom: the side flashing only starts there, below the part lying on another roof
function roofSlope(width, length, angle, back = false, { phase = width / 2, vergeFrom = 0 } = {}) {
  const slope = new THREE.Group();
  slope.rotation.x = back ? -angle : angle;
  const dir = back ? -1 : 1;
  slope.add(box(width, 0.16, length, snowy() ? SNOW_WHITE : ROOF, [0, 0.08, dir * length / 2]));
  slope.add(createRoofTiles(width, length, dir, phase));
  //grey sheet metal along both sides (verge) and along the lower edge (eaves)
  for (const side of [-1, 1]) {
    slope.add(box(0.06, 0.36, length - vergeFrom + 0.02, FLASHING, [side * (width / 2 + 0.02), 0.13, dir * (length + vergeFrom) / 2]));
  }
  slope.add(box(width + 0.1, 0.05, 0.08, FLASHING, [0, 0.03, dir * (length + 0.02)]));
  return slope;
}

//front facade from left to right, like on the photos:
//christmas tree standing on the kitchen floor, seen through the window: tiers of drooping fir branches with
//scalloped edges, a little golden star and colourful bulbs; flattened, since it is only ever seen from
//the front through the glass. Built in house units with its foot at y 0
function createChristmasTree() {
  const tree = new THREE.Group();
  const materials = [];
  const greens = ['#163a22', '#1b4428', '#204d2e'];
  const tiers = 7;
  const height = 2.6;
  for (let i = 0; i < tiers; i++) {
    //tiers overlap: each starts inside the one above and flares out wider than it
    const t = i / (tiers - 1);
    const top = height - 0.05 - i * 0.33;
    const radius = 0.22 + t * 0.78;
    const drop = 0.48 + t * 0.12;
    const profile = [];
    for (let j = 0; j <= 8; j++) {
      const u = j / 8;
      profile.push(new THREE.Vector2(Math.max(0.001, radius * u), top - drop * u ** 0.8 - 0.06 * Math.sin(u * Math.PI)));
    }
    const geo = new THREE.LatheGeometry(profile.reverse(), 40);
    //branch tips along the rim: the outer ring dips and pokes out in little scallops
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k);
      const z = pos.getZ(k);
      const r = Math.hypot(x, z);
      const edge = (r / radius) ** 3;
      const angle = Math.atan2(z, x);
      const tips = 1 + 0.1 * edge * Math.sin(angle * 14 + i);
      pos.setXYZ(k, x * tips, pos.getY(k) - edge * 0.05 * (0.5 + 0.5 * Math.cos(angle * 14 + i)), z * tips);
    }
    geo.computeVertexNormals();
    const material = new THREE.MeshToonMaterial({ color: greens[i % greens.length], gradientMap: toonGradient, side: THREE.DoubleSide });
    materials.push(material);
    tree.add(new THREE.Mesh(geo, material));
  }
  //trunk
  const trunkMaterial = new THREE.MeshToonMaterial({ color: '#4a3020', gradientMap: toonGradient });
  materials.push(trunkMaterial);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 10), trunkMaterial);
  trunk.position.y = 0.25;
  tree.add(trunk);
  //golden star
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.1 : 0.045;
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    starShape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  const starMaterial = new THREE.MeshBasicMaterial({ color: '#ffd45a' });
  materials.push(starMaterial);
  const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape), starMaterial);
  star.position.set(0, height + 0.04, 0.2);
  tree.add(star);
  //bulbs on the front of the branches, in loose rows
  const points = [];
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = height - 0.05 - i * 0.33 - 0.3;
    const radius = (0.22 + t * 0.78) * 0.85;
    const count = 5 + 2 * i;
    for (let k = 0; k < count; k++) {
      const angle = Math.PI * (0.15 + 0.7 * ((k + 0.5) / count));
      points.push(new THREE.Vector3(Math.cos(angle) * radius, y + Math.sin(k * 2.3) * 0.04, Math.sin(angle) * radius + 0.02));
    }
  }
  const bulbs = createColorfulBulbs(points, 0.022, 0.2, { wire: false });
  bulbs.group.traverse((o) => {
    if (o.material) {
      materials.push(o.material);
    }
  });
  tree.add(bulbs.group);
  tree.traverse((o) => {
    o.raycast = () => {};
  });
  return { tree, materials, bulbs };
}

//---------- entrance ----------

//dark tapered planter with a rolled rim and a foot ring, soil showing at the top, and a clipped box ball
//made of hundreds of small overlapping leaves around a dark core
function createBoxPot() {
  const pot = new THREE.Group();
  const POT = '#3a3c41';
  const profile = [[0.001, 0], [0.15, 0], [0.155, 0.03], [0.145, 0.04], [0.2, 0.4], [0.225, 0.41], [0.23, 0.44], [0.205, 0.45], [0.195, 0.43], [0.001, 0.43]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  pot.add(part(new THREE.LatheGeometry(profile, 32), POT, { edges: false }));
  //outline of the rim and foot
  for (const [y, r] of [[0.445, 0.23], [0.015, 0.155]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.004, 4, 40), new THREE.MeshBasicMaterial({ color: '#1b1a20' }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    pot.add(ring);
  }
  //a soft lighter band where the light catches the side
  pot.add(part(new THREE.CylinderGeometry(0.188, 0.172, 0.012, 32, 1, true), '#55585e', { pos: [0, 0.3, 0], edges: false }));
  pot.add(part(new THREE.CircleGeometry(0.195, 24), '#3b2a1e', { pos: [0, 0.432, 0], rot: [-Math.PI / 2, 0, 0], edges: false }));
  //box ball: dark core with leaves pointing outwards, a few lighter fresh tips
  const ball = new THREE.Group();
  ball.position.y = 0.44 + 0.22;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 16), toon(SEASON === 'winter' ? '#24402a' : '#2c4f27'));
  ball.add(core);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.012, 0.012, 0, 0.032);
  leafShape.quadraticCurveTo(-0.012, 0.012, 0, 0);
  const count = 520;
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(leafShape), new THREE.MeshToonMaterial({ gradientMap: toonGradient, side: THREE.DoubleSide }), count);
  const greens = SEASON === 'winter' ? ['#2f5532', '#36603a', '#284a2c'] : ['#3f6d35', '#4b7c3c', '#355f2e', '#5a8a45', '#6f9a4f'];
  const random = seeded(6262);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const normal = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const tilt = new THREE.Quaternion();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    //evenly over the sphere
    const y = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * 2.39996;
    normal.set(Math.cos(angle) * ring, y, Math.sin(angle) * ring);
    //leaves lie flat on the ball like scales, each turned a different way and lifted a little
    tangent.set(random() - 0.5, random() - 0.5, random() - 0.5).cross(normal).normalize();
    side.crossVectors(tangent, normal);
    basis.makeBasis(side, tangent, normal);
    quaternion.setFromRotationMatrix(basis);
    tilt.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.35 - random() * 0.3);
    quaternion.multiply(tilt);
    matrix.compose(normal.clone().multiplyScalar(0.212), quaternion, new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + random() * 0.5));
    leaves.setMatrixAt(i, matrix);
    leaves.setColorAt(i, color.set(greens[i % 7 === 0 ? greens.length - 1 : Math.floor(random() * (greens.length - 1))]));
  }
  leaves.castShadow = true;
  ball.add(leaves);
  pot.add(ball);
  return pot;
}

//door wreath that changes with the time of year, bound from many small leaves on a ring of twigs:
//fresh leaves with little flowers in spring, sage leaves with lavender sprigs in summer, coloured
//leaves with berries and a jute bow in autumn, fir sprigs with red berries and cones in winter, and
//at christmas fir with red and golden baubles and a red bow
function createWreath() {
  const wreath = new THREE.Group();
  const random = seeded(5151);
  const christmas = isChristmas();
  const firry = christmas || SEASON === 'winter';
  const looks = {
    fruehling: { leaves: ['#5f8a3c', '#6f9a48', '#4f7a32', '#86ad55'], bow: null },
    sommer: { leaves: ['#7a9a6a', '#6a8a5a', '#8aa878', '#5d7a4e'], bow: null },
    herbst: { leaves: ['#d9622b', '#e0a12e', '#b8402a', '#c9822f', '#8f5a2a'], bow: '#b89a6a' },
    winter: { leaves: ['#2d5a32', '#24502c', '#3a6a3c', '#1f4628'], bow: null },
  };
  const look = christmas ? { leaves: looks.winter.leaves, bow: '#c9262c' } : looks[SEASON];
  //ring of twigs underneath, so no gaps show between the leaves
  wreath.add(part(new THREE.TorusGeometry(0.2, 0.05, 10, 40), firry ? '#1d3a22' : '#5a3d22', { edges: false }));
  //leaves (or fir sprigs) laid along the ring, overlapping and slightly tilted
  const shape = new THREE.Shape();
  const [length, width] = firry ? [0.11, 0.018] : [0.075, 0.026];
  shape.moveTo(0, -length / 2);
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    shape.lineTo(width * Math.sin(Math.PI * t) ** 0.8, -length / 2 + t * length);
  }
  for (let i = 15; i >= 0; i--) {
    const t = i / 16;
    shape.lineTo(-width * Math.sin(Math.PI * t) ** 0.8, -length / 2 + t * length);
  }
  const count = firry ? 110 : 80;
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape), new THREE.MeshToonMaterial({ gradientMap: toonGradient, side: THREE.DoubleSide }), count);
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + random() * 0.15;
    const r = 0.2 + (random() - 0.5) * 0.09;
    euler.set((random() - 0.5) * 0.8, (random() - 0.5) * 0.8, a + Math.PI / 2 + (random() - 0.5) * 0.9);
    quaternion.setFromEuler(euler);
    matrix.compose(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.03 + random() * 0.04), quaternion, new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + random() * 0.4));
    leaves.setMatrixAt(i, matrix);
    leaves.setColorAt(i, color.set(look.leaves[Math.floor(random() * look.leaves.length)]));
  }
  wreath.add(leaves);
  //decoration on top of the leaves
  const dot = (radius, colorValue, a, r, z = 0.08) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), toon(colorValue));
    mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, z);
    wreath.add(mesh);
    return mesh;
  };
  if (christmas) {
    for (let i = 0; i < 9; i++) {
      dot(0.03, i % 2 ? '#e8b83a' : '#d8262c', (i / 9) * Math.PI * 2 + 0.3, 0.2 + (random() - 0.5) * 0.06);
    }
  } else if (SEASON === 'winter') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      //clusters of red berries and a brown cone
      for (let b = 0; b < 3; b++) {
        dot(0.014, '#c9262c', a + (b - 1) * 0.08, 0.2 + (random() - 0.5) * 0.03);
      }
      const cone = dot(0.024, '#6e4a2a', a + 0.45, 0.2);
      cone.scale.set(0.8, 1.3, 0.8);
      cone.rotation.z = a;
    }
  } else if (SEASON === 'fruehling') {
    //little five petalled flowers
    const petals = ['#f4f1ea', '#f2a7c3', '#f3d34a'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + random() * 0.3;
      const r = 0.2 + (random() - 0.5) * 0.06;
      const petal = petals[i % petals.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const leaf = dot(0.012, petal, a, r, 0.085);
        leaf.position.x += Math.cos(pa) * 0.014;
        leaf.position.y += Math.sin(pa) * 0.014;
        leaf.scale.z = 0.4;
      }
      dot(0.008, '#e8a21a', a, r, 0.09);
    }
  } else if (SEASON === 'sommer') {
    //lavender sprigs: rows of small purple buds along short stems
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + random() * 0.3;
      const r = 0.2 + (random() - 0.5) * 0.05;
      const tangent = a + Math.PI / 2 + (random() - 0.5) * 0.5;
      for (let b = 0; b < 6; b++) {
        const bud = dot(0.009, b % 2 ? '#9a7fd1' : '#8064c2', a, r, 0.08);
        bud.position.x += Math.cos(tangent) * (b - 2.5) * 0.012;
        bud.position.y += Math.sin(tangent) * (b - 2.5) * 0.012;
        bud.scale.set(1, 1.4, 0.8);
      }
    }
  } else {
    //autumn: clusters of dark red berries and a few acorns
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + random() * 0.3;
      for (let b = 0; b < 3; b++) {
        dot(0.012, '#7a1f1a', a + (b - 1) * 0.07, 0.2 + (random() - 0.5) * 0.04);
      }
    }
    for (const a of [0.9, 2.6, 4.4]) {
      const acorn = dot(0.016, '#9a6a32', a, 0.2);
      acorn.scale.set(0.9, 1.25, 0.9);
      dot(0.016, '#5b3d22', a, 0.212, 0.085).scale.set(1, 0.6, 0.9);
    }
  }
  if (look.bow) {
    //bow at the bottom with two hanging ends
    for (const s of [-1, 1]) {
      const loop = part(new THREE.TorusGeometry(0.06, 0.02, 8, 16), look.bow, { pos: [s * 0.065, -0.2, 0.09], edges: false });
      loop.scale.set(1, 0.6, 1);
      wreath.add(loop);
      wreath.add(part(new THREE.BoxGeometry(0.035, 0.12, 0.01), look.bow, { pos: [s * 0.03, -0.27, 0.085], rot: [0, 0, s * 0.3], edges: false }));
    }
    wreath.add(part(new THREE.SphereGeometry(0.03, 10, 8), look.bow, { pos: [0, -0.2, 0.1], edges: false }));
  }
  wreath.traverse((o) => {
    o.raycast = () => {};
  });
  return wreath;
}

//wrapping paper: red with white dots and little golden stars
function createWrappingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c8323a';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const px = x * 32 + (y % 2) * 16 + 8;
      const py = y * 32 + 8;
      ctx.fillStyle = '#f6efe6';
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      //a small golden star between the dots
      ctx.fillStyle = '#e8b83a';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 5 : 2;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        ctx.lineTo(px + 16 + Math.cos(a) * r, py + 16 + Math.sin(a) * r);
      }
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.5, 1.5);
  return texture;
}

//a satin ribbon as a band along a curve: the band's width runs along widthDir, turned round the curve by
//twist(t) radians, so it catches the light like real ribbon
function ribbonBand(points, width, widthDir, twist = () => 0, taper = () => 1) {
  const curve = new THREE.CatmullRomCurve3(points);
  const steps = 48;
  const positions = [];
  const index = [];
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const across = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    curve.getPointAt(t, point);
    curve.getTangentAt(t, tangent);
    //width direction kept square to the curve, then twisted round it
    across.copy(widthDir).addScaledVector(tangent, -widthDir.dot(tangent)).normalize().applyAxisAngle(tangent, twist(t));
    const half = (width / 2) * taper(t);
    positions.push(point.x - across.x * half, point.y - across.y * half, point.z - across.z * half);
    positions.push(point.x + across.x * half, point.y + across.y * half, point.z + across.z * half);
    if (i < steps) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

//mistletoe hanging from the porch roof in winter: a few forked sprigs hanging down from a flat red ribbon
//bow, each with a pair of narrow leaves at every fork and a few white berries, hung on a thin cord
function createMistletoe(drop) {
  const mistletoe = new THREE.Group();
  const random = seeded(7171);
  //a deep wine red, not too loud
  const RIBBON = '#8a1c24';
  const satin = new THREE.MeshToonMaterial({ color: RIBBON, gradientMap: toonGradient, side: THREE.DoubleSide });
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0025, 6, 16), new THREE.MeshToonMaterial({ color: '#c9a24a', gradientMap: toonGradient }));
  hook.position.y = -0.01;
  mistletoe.add(hook);
  //the ribbon hangs in a soft s-curve, its face kept towards the viewer
  const hanging = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    hanging.push(new THREE.Vector3(Math.sin(t * Math.PI * 1.5) * 0.012, -0.02 - t * drop, Math.sin(t * Math.PI) * 0.01));
  }
  mistletoe.add(new THREE.Mesh(ribbonBand(hanging, 0.022, new THREE.Vector3(1, 0, 0), (t) => Math.sin(t * Math.PI * 1.3) * 0.2), satin));
  const bunch = new THREE.Group();
  bunch.position.y = -drop - 0.03;
  mistletoe.add(bunch);
  //narrow leaf, widest above the middle with a blunt tip, bowed a little and lighter towards the tip
  const leafShape = new THREE.Shape();
  leafShape.moveTo(-0.003, 0);
  leafShape.bezierCurveTo(-0.011, 0.03, -0.01, 0.062, -0.004, 0.072);
  leafShape.quadraticCurveTo(0, 0.077, 0.004, 0.072);
  leafShape.bezierCurveTo(0.01, 0.062, 0.011, 0.03, 0.003, 0);
  leafShape.lineTo(-0.003, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 8);
  const lp = leafGeo.attributes.position;
  const leafColors = [];
  const base = new THREE.Color('#5f7d2a');
  const tip = new THREE.Color('#9fb04a');
  for (let i = 0; i < lp.count; i++) {
    const y = lp.getY(i);
    lp.setZ(i, 2.2 * y * y);
    const c = base.clone().lerp(tip, y / 0.077);
    leafColors.push(c.r, c.g, c.b);
  }
  leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(leafColors, 3));
  leafGeo.computeVertexNormals();
  const leafMaterial = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient, side: THREE.DoubleSide });
  const stem = new THREE.MeshToonMaterial({ color: '#8f9a45', gradientMap: toonGradient });
  const berryMaterial = new THREE.MeshToonMaterial({ color: '#f3f1e4', gradientMap: toonGradient });
  const berryGeo = new THREE.SphereGeometry(0.0075, 10, 8);
  const up = new THREE.Vector3(0, 1, 0);
  //each sprig forks once or twice; a pair of leaves opens at every fork and at the ends
  const grow = (from, dir, length, level) => {
    const to = from.clone().addScaledVector(dir, length);
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0028, length, 5), stem);
    twig.position.copy(from).add(to).multiplyScalar(0.5);
    twig.quaternion.setFromUnitVectors(up, dir);
    bunch.add(twig);
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0.3, 0, 1)).normalize();
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(leafGeo, leafMaterial);
      leaf.position.copy(to);
      const leafDir = dir.clone().multiplyScalar(0.8).addScaledVector(side, s * (0.55 + random() * 0.3));
      leafDir.y -= 0.35;
      leaf.quaternion.setFromUnitVectors(up, leafDir.normalize());
      leaf.rotateY(random() * Math.PI);
      leaf.scale.setScalar(0.9 + random() * 0.3);
      bunch.add(leaf);
    }
    if (level === 0 || random() < 0.4) {
      for (let b = 0; b < 2 + Math.floor(random() * 2); b++) {
        const berry = new THREE.Mesh(berryGeo, berryMaterial);
        berry.position.copy(to).add(new THREE.Vector3((random() - 0.5) * 0.014, -0.004 - random() * 0.008, (random() - 0.5) * 0.014));
        bunch.add(berry);
      }
    }
    if (level === 0) {
      return;
    }
    const axis = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(random() - 0.5, 0, random() - 0.5)).normalize();
    for (const s of [-1, 1]) {
      const next = dir.clone().applyAxisAngle(axis, s * (0.4 + random() * 0.2));
      next.y -= 0.2;
      grow(to, next.normalize(), length * 0.85, level - 1);
    }
  };
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + random() * 0.5;
    const spread = 0.35 + random() * 0.35;
    grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(angle) * spread, -1, Math.sin(angle) * spread).normalize(), 0.075, 1);
  }
  //bow from the same satin ribbon: two full loops standing out to the sides, a wrapped knot in the middle
  //and two tails falling down over the sprigs
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.012, 0.012);
  bowGroup.scale.setScalar(1.35);
  const depth = new THREE.Vector3(0, 0, 1);
  for (const side of [-1, 1]) {
    const loop = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      //teardrop loop: pinched at the knot, round at the far end
      const r = 0.045 * Math.sin(a / 2) ** 0.7;
      loop.push(new THREE.Vector3(side * (r * (1 - Math.cos(a)) * 0.95), r * Math.sin(a) * 0.75 + 0.004, 0));
    }
    bowGroup.add(new THREE.Mesh(ribbonBand(loop, 0.024, depth, (t) => side * Math.sin(t * Math.PI) * 0.5), satin));
    const tail = [
      new THREE.Vector3(0, -0.004, 0.004),
      new THREE.Vector3(side * 0.018, -0.03, 0.01),
      new THREE.Vector3(side * 0.03, -0.065, 0.006),
      new THREE.Vector3(side * 0.04, -0.1, 0.012),
    ];
    bowGroup.add(new THREE.Mesh(ribbonBand(tail, 0.022, depth, (t) => side * t * 0.8, (t) => 1 - t * 0.15), satin));
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), satin);
  knot.scale.set(1, 1.15, 0.9);
  bowGroup.add(knot);
  bunch.add(bowGroup);
  mistletoe.traverse((o) => {
    o.raycast = () => {};
  });
  return mistletoe;
}

//birthday present: a box in dotted wrapping paper with a slightly raised lid, a golden satin ribbon
//crossed over it, a full bow of four loops with two hanging tails, and a little gift tag
function createPresent() {
  const present = new THREE.Group();
  const size = 0.42;
  const RIBBON = '#e8b83a';
  const paper = new THREE.MeshToonMaterial({ map: createWrappingTexture(), gradientMap: toonGradient });
  present.add(box(size, size - 0.06, size, '#c8323a', [0, (size - 0.06) / 2, 0], { material: paper }));
  //lid overlapping the box a little
  present.add(box(size + 0.03, 0.08, size + 0.03, '#c8323a', [0, size - 0.04, 0], { material: paper }));
  for (const [w, d] of [[size + 0.04, 0.07], [0.07, size + 0.04]]) {
    present.add(box(w, size + 0.012, d, RIBBON, [0, size / 2, 0], { edges: false }));
  }
  //bow: four loops fanning out, a knot and two tails lying on the lid
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const loop = part(new THREE.TorusGeometry(0.06, 0.018, 8, 20), RIBBON, { pos: [Math.cos(a) * 0.06, size + 0.04, Math.sin(a) * 0.06], rot: [Math.PI / 2 - 0.5, 0, 0] });
    loop.rotation.set(0.9, -a + Math.PI / 2, 0, 'YXZ');
    loop.scale.set(1, 0.65, 1);
    present.add(loop);
  }
  present.add(part(new THREE.SphereGeometry(0.03, 12, 10), RIBBON, { pos: [0, size + 0.03, 0], edges: false }));
  for (const s of [-1, 1]) {
    present.add(part(new THREE.BoxGeometry(0.05, 0.008, 0.16), RIBBON, { pos: [s * 0.05, size + 0.004, 0.09], rot: [0, s * 0.5, 0], edges: false }));
  }
  //gift tag on a thin string
  present.add(box(0.09, 0.06, 0.006, '#f6efe6', [0.15, size - 0.1, size / 2 + 0.03], { material: undefined }));
  present.add(box(0.004, 0.08, 0.004, '#8a6a3a', [0.12, size - 0.04, size / 2 + 0.03], { edges: false }));
  return present;
}

//window glass: the sky reflected, light at the top and darker below, with a soft sheen
function createGlassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#bfd2e4');
  g.addColorStop(0.55, '#8ea6c0');
  g.addColorStop(1, '#6e86a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  //a soft diagonal sheen, fading out at its edges
  const sheen = ctx.createLinearGradient(0, 30, 64, 0);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 64, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//brown beige granite: a warm base with dark and light speckles
function createGraniteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c4ab8b';
  ctx.fillRect(0, 0, 128, 32);
  const random = seeded(9090);
  const specks = ['#7a5f48', '#5e4636', '#d8c6aa', '#c9a882', '#8e7458', '#efe3cf'];
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = specks[Math.floor(random() * specks.length)];
    ctx.fillRect(random() * 128, random() * 32, 1 + random() * 2, 1 + random() * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

//porch part (x -5..-0.6), white projecting part (-0.6..2.1), grey right part (2.1..5.8)
function createHouse(lights) {
  const house = new THREE.Group();
  //the grey right part is wider than the rest, so the body is shifted right of the house origin
  const width = 10.8;
  const bodyX = 0.4;
  const depth = 7;
  const eave = 5.8;
  const rise = 2.8;
  const angle = Math.atan2(rise, depth / 2);
  const roofLength = Math.hypot(depth / 2, rise) + 0.6;
  //the white projecting part with the staircase sticks out about a metre
  const bayFront = 1.5;
  //reaches up to the underside of the roof at its front
  const bayHeight = eave + rise - (depth / 2 + bayFront) * Math.tan(angle);

  //main body, the white projecting part and the dark plinth
  //plastered walls: the same fine grain on all of them, repeated at about the same scale
  const plaster = createPlasterTexture();
  const plastered = (color, repeatX, repeatY) => {
    const map = plaster.clone();
    map.repeat.set(repeatX, repeatY);
    map.needsUpdate = true;
    return new THREE.MeshToonMaterial({ color, map, gradientMap: toonGradient });
  };
  const wallMaterial = plastered(WALL, 6, 3.5);
  house.add(box(width, eave, depth, WALL, [bodyX, eave / 2, -depth / 2], { material: wallMaterial }));
  house.add(box(width + 0.02, 0.35, depth + 0.02, PLINTH, [bodyX, 0.175, -depth / 2], { edges: false }));
  house.add(box(2.7, bayHeight, bayFront, WALL_LIGHT, [0.75, bayHeight / 2, bayFront / 2], { material: plastered(WALL_LIGHT, 1.6, 3) }));
  house.add(box(2.72, 0.35, bayFront + 0.02, PLINTH, [0.75, 0.175, bayFront / 2], { edges: false }));
  //drip edge: a narrow metal strip where the plaster meets the plinth
  house.add(box(width + 0.06, 0.025, depth + 0.06, '#a9adb4', [bodyX, 0.36, -depth / 2], { edges: false }));
  house.add(box(2.76, 0.025, bayFront + 0.06, '#a9adb4', [0.75, 0.36, bayFront / 2], { edges: false }));

  //gable triangles at both ends
  const gable = new THREE.Shape([new THREE.Vector2(-depth / 2, 0), new THREE.Vector2(depth / 2, 0), new THREE.Vector2(0, rise)]);
  for (const s of [-1, 1]) {
    const geo = new THREE.ExtrudeGeometry(gable, { depth: 0.05, bevelEnabled: false });
    geo.rotateY(Math.PI / 2);
    house.add(part(geo, WALL, { pos: [bodyX + s * width / 2 - (s > 0 ? 0.05 : 0), eave, -depth / 2], material: wallMaterial }));
  }

  //main roof
  const ridge = new THREE.Group();
  ridge.position.set(bodyX, eave + rise, -depth / 2);
  const front = roofSlope(width + 0.8, roofLength, angle);
  ridge.add(front, roofSlope(width + 0.8, roofLength, angle, true));
  //rounded ridge tiles along the top, each one slightly overlapping the next
  for (let x = -(width + 0.8) / 2; x < (width + 0.8) / 2; x += 0.4) {
    const tile = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.185, 0.42, 14, 1, false, 0, Math.PI), toon(snowy() ? '#e6ebf0' : '#6a2a1d'));
    tile.rotation.set(0, 0, Math.PI / 2);
    tile.position.set(x + 0.2, 0.2, 0);
    ridge.add(tile);
  }
  //solid core under the ridge tiles, so the gap between them and the slopes is closed
  ridge.add(box(width + 0.8, 0.36, 0.3, snowy() ? '#e6ebf0' : '#6a2a1d', [0, 0.02, 0], { edges: false }));
  house.add(ridge);

  //solar panels in portrait format (local +z = downhill from the ridge):
  //all panels end on one common lower edge: 2 x 2 on the left of the chimney,
  //a block of 6 x 2 to the right of it
  //panels and skylights keep house coordinates, the roof itself is centred on the body
  const onRoof = new THREE.Group();
  onRoof.position.x = -bodyX;
  front.add(onRoof);
  const panelMaterial = new THREE.MeshToonMaterial({ map: createPanelTexture(), gradientMap: toonGradient });
  const panel = (x, s) => onRoof.add(box(0.7, 0.06, 1.15, PANEL, [x, 0.33, s], { material: panelMaterial }));
  //each group is centred on its part of the roof: left edge to the chimney, chimney to right edge
  const roofLeft = bodyX - (width + 0.8) / 2;
  const roofRight = bodyX + (width + 0.8) / 2;
  const groups = [
    { count: 2, centre: (roofLeft + -2.4) / 2 },
    { count: 6, centre: (-1.7 + roofRight) / 2 },
  ];
  for (const s of [0.75, 1.95]) {
    for (const { count, centre } of groups) {
      for (let i = 0; i < count; i++) {
        panel(centre + (i - (count - 1) / 2) * 0.75, s);
      }
    }
  }
  //skylights in one row just below the panels, each centred above the door, the white part and the big window
  //at night a faint light shows through the middle one
  lights.skylight = new THREE.MeshToonMaterial({ color: '#9db8d6', gradientMap: toonGradient, emissive: '#ffc773', emissiveIntensity: 0 });
  for (const x of [-2.6, 0.75, 3.95]) {
    //sheet metal flashing lying on the tiles around the frame, with a wider apron below it
    onRoof.add(box(0.96, 0.03, 1.11, FLASHING, [x, 0.29, 3.25]));
    onRoof.add(box(1.04, 0.03, 0.14, FLASHING, [x, 0.29, 3.86]));
    onRoof.add(box(0.8, 0.14, 0.95, '#6f7378', [x, 0.25, 3.25]));
    onRoof.add(box(0.66, 0.06, 0.8, '#9db8d6', [x, 0.3, 3.25], { edges: false, material: x === 0.75 ? lights.skylight : undefined }));
  }

  //the main roof runs on over the white projecting part in the same slope;
  //starts on a groove of the main roof so the tile rows line up, lifted a bit to cover the main roof's front edge
  const bayRoofStart = 11 * 0.45;
  const bayOverhang = 1.1;
  const bayRoofEnd = (depth / 2 + bayFront + bayOverhang) / Math.cos(angle);
  //the tiles carry on the pattern of the main roof, the side flashing only starts past its eaves
  const bayRoof = roofSlope(3.1, bayRoofEnd - bayRoofStart, angle, false, { phase: 0.75 - (bodyX - (width + 0.8) / 2), vergeFrom: roofLength - bayRoofStart });
  bayRoof.position.set(0.75, eave + rise - bayRoofStart * Math.sin(angle) + 0.015, -depth / 2 + bayRoofStart * Math.cos(angle));
  house.add(bayRoof);

  //rafter ends showing under the roof overhang, painted white like on the photo; on the main roof
  //only where it is not covered by the roof over the white part
  const rafters = (slope, x0, x1, from, to, skip = () => false) => {
    for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.75) {
      if (skip(x)) {
        continue;
      }
      slope.add(box(0.11, 0.26, to - from, '#ebe8e1', [x, -0.13, (from + to) / 2]));
    }
  };
  const wallAlongSlope = depth / 2 / Math.cos(angle);
  rafters(front, -(width + 0.8) / 2, (width + 0.8) / 2, wallAlongSlope, roofLength - 0.08, (x) => x + bodyX > -1.0 && x + bodyX < 2.5);
  const bayLength = bayRoofEnd - bayRoofStart;
  rafters(bayRoof, -1.55, 1.55, bayLength - bayOverhang / Math.cos(angle), bayLength - 0.08);

  //chimney
  house.add(box(0.6, 1.8, 0.6, '#9c4430', [-2.0, eave + rise - 0.1, -3.0]));
  //sheet metal flashing: a band around the foot of the chimney running parallel to the roof,
  //on a plate lying over the tiles
  const band = new THREE.BoxGeometry(0.64, 0.2, 0.64);
  const bp = band.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    bp.setY(i, bp.getY(i) - bp.getZ(i) * Math.tan(angle));
  }
  band.computeVertexNormals();
  const roofAt = (z, lift) => eave + rise - (z + depth / 2) * Math.tan(angle) + lift / Math.cos(angle);
  house.add(part(band, FLASHING, { pos: [-2.0, roofAt(-3.0, 0.3) + 0.1, -3.0] }));
  onRoof.add(box(0.86, 0.03, 0.6 / Math.cos(angle) + 0.24, FLASHING, [-2.0, 0.29, 0.5 / Math.cos(angle) + 0.02]));
  house.add(box(0.72, 0.1, 0.72, '#7c7f86', [-2.0, eave + rise + 0.85, -3.0]));
  if (snowy()) {
    house.add(snowPillow(0.7, 0.7, 0.06, [-2.0, eave + rise + 0.9, -3.0]));
  }

  //gutters and downpipes: both sides of the white part and the far right
  //main gutter is interrupted where the roof runs on over the white part
  const gutterLeft = bodyX - (width + 0.8) / 2;
  const gutterRight = bodyX + (width + 0.8) / 2;
  house.add(box(-0.8 - gutterLeft, 0.12, 0.14, TRIM, [(gutterLeft - 0.8) / 2, eave - 0.45, 0.47]));
  house.add(box(gutterRight - 2.3, 0.12, 0.14, TRIM, [(gutterRight + 2.3) / 2, eave - 0.45, 0.47]));
  const bayGutterY = eave + rise - (depth / 2 + bayFront + bayOverhang) * Math.tan(angle) - 0.08;
  house.add(box(3.3, 0.12, 0.14, TRIM, [0.75, bayGutterY, bayFront + bayOverhang + 0.05]));
  //each pipe runs up to its gutter and bends forward into it
  const bayGutter = { y: bayGutterY, z: bayFront + bayOverhang + 0.05 };
  const mainGutter = { y: eave - 0.45, z: 0.47 };
  for (const [x, z, gutter] of [[-0.6, bayFront + 0.06, bayGutter], [2.1, bayFront + 0.06, bayGutter], [bodyX + width / 2 - 0.1, 0.08, mainGutter]]) {
    const top = gutter.y - 0.05;
    house.add(box(0.1, top, 0.1, TRIM, [x, top / 2, z]));
    house.add(box(0.1, 0.1, gutter.z - z + 0.05, TRIM, [x, top, (z + gutter.z) / 2]));
    //clips holding the downpipe to the wall
    for (let y = 0.8; y < top - 0.3; y += 1.1) {
      house.add(box(0.14, 0.04, 0.14, '#a9adb4', [x, y, z], { edges: false }));
    }
  }
  //gutter brackets every metre or so and end caps on every gutter
  const gutterRuns = [
    [gutterLeft, -0.8, mainGutter],
    [2.3, gutterRight, mainGutter],
    [0.75 - 1.65, 0.75 + 1.65, bayGutter],
  ];
  for (const [x0, x1, gutter] of gutterRuns) {
    for (let x = x0 + 0.3; x < x1; x += 0.9) {
      house.add(box(0.03, 0.16, 0.04, '#9a9da3', [x, gutter.y + 0.01, gutter.z + 0.08], { edges: false }));
    }
    for (const x of [x0, x1]) {
      house.add(box(0.02, 0.15, 0.17, '#d6d6d2', [x, gutter.y, gutter.z], { edges: false }));
    }
  }
  //winter: a few icicles hanging from the gutters and the edge of the porch roof
  if (snowy()) {
    const random = seeded(7878);
    const icicles = [];
    const row = (x0, x1, y, z) => {
      for (let x = x0 + 0.2 + random() * 0.6; x < x1 - 0.1; x += 0.5 + random() * 1.4) {
        icicles.push([x, y, z, 0.06 + random() ** 2 * 0.35]);
      }
    };
    for (const [x0, x1, gutter] of gutterRuns) {
      row(x0, x1, gutter.y - 0.06, gutter.z);
    }
    row(-5.15, -0.45, 2.6, 2.52);
    const geo = new THREE.ConeGeometry(1, 1, 6).rotateX(Math.PI).translate(0, -0.5, 0);
    const material = trackSnow(new THREE.MeshToonMaterial({ color: '#d6eaf8', gradientMap: toonGradient, transparent: true, opacity: 0.85 }), '#d6eaf8');
    const mesh = new THREE.InstancedMesh(geo, material, icicles.length);
    const matrix = new THREE.Matrix4();
    icicles.forEach(([x, y, z, length], i) => {
      const thickness = 0.018 + length * 0.05;
      matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(thickness, length, thickness));
      mesh.setMatrixAt(i, matrix);
    });
    mesh.raycast = () => {};
    house.add(mesh);
  }

  //porch on the left: lean-to roof on white posts
  const porchRoof = roofSlope(4.8, 2.6, 0.24);
  porchRoof.position.set(-2.8, 3.25, 0);
  house.add(porchRoof);
  for (const x of [-4.85, -0.75]) {
    house.add(box(0.2, 2.65, 0.2, TRIM, [x, 1.33, 2.35]));
  }
  house.add(box(4.4, 0.18, 0.2, TRIM, [-2.8, 2.7, 2.35]));
  house.add(box(4.6, 0.35, 2.4, '#9a9ca0', [-2.8, 0.17, 1.2]));

  //front door with a plain side panel on its right, no glass: a white frame around both,
  //thin grooves across the door leaf, a long steel bar handle, a bell on the side panel
  //and a steel threshold
  const FRAME = TRIM;
  const STEEL = '#c9ccd0';
  house.add(box(1.0, 2.1, 0.08, TRIM, [-2.6, 1.4, 0.04]));
  house.add(box(0.36, 2.1, 0.08, TRIM, [-1.92, 1.4, 0.04]));
  house.add(box(0.08, 2.18, 0.12, FRAME, [-3.14, 1.44, 0.04]));
  house.add(box(0.08, 2.18, 0.12, FRAME, [-1.7, 1.44, 0.04]));
  house.add(box(1.52, 0.08, 0.12, FRAME, [-2.42, 2.49, 0.04]));
  for (const y of [0.8, 1.2, 1.6, 2.0]) {
    house.add(box(0.86, 0.014, 0.01, '#a7aab0', [-2.62, y, 0.082], { edges: false }));
  }
  for (const x of [-2.0, -1.84]) {
    house.add(box(0.012, 1.9, 0.01, '#a7aab0', [x, 1.4, 0.082], { edges: false }));
  }
  //bar handle on two standoffs
  house.add(box(0.035, 0.9, 0.035, STEEL, [-2.24, 1.4, 0.16]));
  for (const y of [1.05, 1.75]) {
    house.add(box(0.025, 0.025, 0.08, STEEL, [-2.24, y, 0.12], { edges: false }));
  }
  //door bell plate with its round button
  house.add(box(0.08, 0.14, 0.02, STEEL, [-1.92, 1.45, 0.09]));
  house.add(part(new THREE.CylinderGeometry(0.018, 0.018, 0.015, 12), '#e9ecef', { pos: [-1.92, 1.43, 0.1], rot: [Math.PI / 2, 0, 0], edges: false }));
  //threshold
  house.add(box(1.5, 0.03, 0.16, '#b9bcc0', [-2.42, 0.36, 0.08], { edges: false }));
  //warm light strip at the door that glows at night
  const ledMaterial = new THREE.MeshBasicMaterial({ color: '#000000' });
  house.add(box(0.05, 2.0, 0.04, '#000000', [-2.13, 1.4, 0.1], { edges: false, material: ledMaterial }));
  lights.led = ledMaterial;

  //short white entrance railing right of the door
  for (let i = 0; i < 6; i++) {
    house.add(box(0.05, 0.7, 0.05, TRIM, [-1.5, 0.7, 0.3 + i * 0.2], { edges: false }));
  }
  house.add(box(0.06, 0.06, 1.15, TRIM, [-1.5, 1.05, 0.8]));

  //a lived-in entrance: coir doormat, a box ball in a pot left of the door and a wreath on the door
  //the mat spans door and side panel
  house.add(box(1.36, 0.025, 0.55, '#8c6236', [-2.42, 0.36, 0.42], { edges: false }));
  house.add(box(1.2, 0.03, 0.4, '#b5854c', [-2.42, 0.362, 0.42], { edges: false }));
  for (const x of [-3.75]) {
    const pot = createBoxPot();
    pot.position.set(x, 0.345, 0.35);
    house.add(pot);
  }
  const wreath = createWreath();
  wreath.position.set(-2.6, 1.78, 0.09);
  house.add(wreath);
  if (SEASON === 'winter') {
    //mistletoe hanging from under the porch roof above the box ball
    //hangs low, well below the christmas lights along the porch roof
    const mistletoe = createMistletoe(0.75);
    mistletoe.position.set(-3.75, 2.95, 0.5);
    mistletoe.scale.setScalar(1.4);
    house.add(mistletoe);
    lights.mistletoe = mistletoe;
  }
  if (isBirthday()) {
    const present = createPresent();
    present.position.set(-4.3, 0.345, 0.45);
    present.rotation.y = 0.35;
    house.add(present);
  }

  if (isChristmas()) {
    //colourful lights hanging in little swags under the gutters and along the porch roof
    const points = [];
    //each run along one gutter is its own string with its own wire
    const strands = [];
    const swags = (x0, x1, y, z) => {
      const strand = [];
      for (let x = x0; x <= x1; x += 0.22) {
        const swag = (x - x0) / 0.88;
        strand.push(new THREE.Vector3(x, y - Math.sin((swag - Math.floor(swag)) * Math.PI) * 0.14, z));
      }
      strands.push(strand);
      points.push(...strand);
    };
    swags(gutterLeft + 0.1, -0.9, mainGutter.y - 0.12, mainGutter.z + 0.02);
    swags(2.4, gutterRight - 0.1, mainGutter.y - 0.12, mainGutter.z + 0.02);
    swags(-0.8, 2.3, bayGutter.y - 0.12, bayGutter.z + 0.02);
    swags(-5.1, -0.5, 2.5, 2.58);
    lights.christmas = createColorfulBulbs(points, 0.04, 0.24, { strands });
    house.add(lights.christmas.group);
  }

  //windows: glass that lights up at night, white frames, granite sills, optional roller shutter
  lights.windows = [];
  const glassTexture = createGlassTexture();
  const graniteMaterial = new THREE.MeshToonMaterial({ map: createGraniteTexture(), gradientMap: toonGradient });
  const windowAt = (w, h, pos, lit, shutter = 0, cross = false) => {
    //one fixed pane in a white frame that stands out of the wall, so the glass sits a little deeper
    const [x, y, z] = pos;
    const f = 0.09;
    house.add(box(w + 2 * f, f, 0.11, TRIM, [x, y + h / 2 + f / 2, z + 0.035]));
    house.add(box(w + 2 * f, f, 0.11, TRIM, [x, y - h / 2 - f / 2, z + 0.035]));
    house.add(box(f, h, 0.11, TRIM, [x - w / 2 - f / 2, y, z + 0.035]));
    house.add(box(f, h, 0.11, TRIM, [x + w / 2 + f / 2, y, z + 0.035]));
    const glass = new THREE.MeshToonMaterial({ map: glassTexture, gradientMap: toonGradient, emissive: '#ffc773', emissiveIntensity: 0 });
    const pane = box(w, h, 0.06, GLASS, [x, y, z + 0.03], { edges: false, material: glass });
    house.add(pane);
    if (cross) {
      //glazing bars across the middle of the glass, like a cross
      house.add(box(0.045, h, 0.03, TRIM, [x, y, z + 0.075], { edges: false }));
      house.add(box(w, 0.045, 0.03, TRIM, [x, y, z + 0.075], { edges: false }));
    }
    //granite sill below, a little wider than the frame and standing out over the wall
    house.add(box(w + 2 * f + 0.16, 0.075, 0.26, '#b49a7c', [x, y - h / 2 - f - 0.0375, z + 0.12], { material: graniteMaterial }));
    if (snowy()) {
      house.add(snowPillow(w + 2 * f + 0.12, 0.22, 0.045, [x, y - h / 2 - f, z + 0.13]));
    }
    if (shutter > 0) {
      //box flush with the window frame, sticking out from the wall
      house.add(box(w + 0.2, 0.28, 0.24, TRIM, [pos[0], pos[1] + h / 2 + 0.24, pos[2] + 0.12]));
      //shutter made of single slats with small light gaps between them; they roll out of the box
      const blind = new THREE.Group();
      const slats = [];
      for (let y = 0; y < h; y += SLAT_PITCH) {
        const slat = box(w, SLAT_PITCH - SLAT_GAP, 0.04, '#e9e9e6', [pos[0], 0, pos[2] + 0.1], { edges: false, shadow: false });
        blind.add(slat);
        slats.push(slat);
      }
      house.add(blind);
      lights.shutter = { slats, h, top: pos[1] + h / 2, open: shutter, current: shutter, target: shutter };
      //clicking the window or the shutter moves it
      lights.shutterTargets = [blind, pane];
    }
    if (lit) {
      lights.windows.push(glass);
    }
    return glass;
  };
  //under the porch: small window right of the door
  windowAt(0.5, 0.5, [-1.15, 2.2, 0.02], true);
  //white part: only a small basement window, bottom right
  windowAt(0.7, 0.5, [1.4, 0.75, bayFront + 0.02], false);
  //grey right part: window with a half closed roller shutter, centred between the white part and the corner
  const kitchen = windowAt(1.2, 1.25, [3.95, 2.45, 0.02], true, 0.25, true);
  if (isChristmas()) {
    //a tall christmas tree standing on the kitchen floor behind the window: the glass turns see-through,
    //the dim room shows behind it and the tree is squeezed flat between frame and glass, cut to the window
    //by clipping planes once the house has its place; by day the shutter stays fully up
    lights.windows.splice(lights.windows.indexOf(kitchen), 1);
    Object.assign(kitchen, { transparent: true, opacity: 0.25, depthWrite: false, needsUpdate: true });
    lights.kitchenGlass = kitchen;
    Object.assign(lights.shutter, { open: 0, current: 0, target: 0 });
    const room = box(1.2, 1.25, 0.002, '#000000', [3.95, 2.45, 0.062], { edges: false, material: new THREE.MeshBasicMaterial({ color: '#2b2219' }) });
    house.add(room);
    const christmasTree = createChristmasTree();
    christmasTree.tree.position.set(4.0, 0.35, 0.07);
    christmasTree.tree.scale.set(1, 1, 0.008);
    house.add(christmasTree.tree);
    lights.tree = { ...christmasTree, window: { x: 3.95, y: 2.45, w: 1.2, h: 1.25 } };
  }

  //warm porch lamp
  const lamp = new THREE.PointLight('#ffc773', 0, 9, 1.6);
  lamp.position.set(-2.4, 2.9, 1.2);
  house.add(lamp);
  lights.lamp = lamp;

  return house;
}

//---------- garden ----------

//narrower than the porch, so lawn shows on both sides
const PATH_WIDTH = 1.3;
const PATH_STEPS = 80;
//from the porch through the garden, out through the gap left of the lamp pillar and on through the meadow
const PATH_POINTS = [
  new THREE.Vector3(-0.25, 0, -5.3),
  new THREE.Vector3(-0.6, 0, -3.8),
  new THREE.Vector3(-1.5, 0, -2.3),
  //right past the lamp pillar (x -1.75): pillar half width plus half the path width
  new THREE.Vector3(-2.5, 0, -0.7),
  new THREE.Vector3(-2.68, 0, 0.4),
  new THREE.Vector3(-2.7, 0, 4),
  new THREE.Vector3(-3.1, 0, 16),
];


//paved path from the porch, curving left through the lawn and out through the gap next to the lamp pillar
//---------- meadow ----------

const MEADOW_GREEN = '#7d9a4f';
const MEADOW_TILE = 1024;
//world size of one meadow tile
const MEADOW_TILE_WORLD = 3.6;
const MEADOW_NIGHT_TINT = new THREE.Color('#57618f');
const meadowMaterial = new THREE.MeshToonMaterial({ gradientMap: toonGradient });

//draws something at (x, y) and again across the tile edges, so the texture repeats seamlessly
function drawWrapped(x, y, reach, draw) {
  for (const dx of [-MEADOW_TILE, 0, MEADOW_TILE]) {
    for (const dy of [-MEADOW_TILE, 0, MEADOW_TILE]) {
      const px = x + dx;
      const py = y + dy;
      if (px > -reach && px < MEADOW_TILE + reach && py > -reach && py < MEADOW_TILE + reach) {
        draw(px, py);
      }
    }
  }
}

function petal(ctx, x, y, angle, length, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(length / 2, 0, length / 2, width / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

//soft dark spot under a flower so it sits in the grass
function flowerShadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(40, 60, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.15, y + r * 0.25, r * 1.1, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
}

const FLOWERS = {
  daisy(ctx, x, y, s, random) {
    flowerShadow(ctx, x, y, s * 9);
    ctx.fillStyle = '#ffffff';
    const turn = random() * Math.PI;
    for (let k = 0; k < 13; k++) {
      petal(ctx, x, y, turn + (k / 13) * Math.PI * 2, s * 9, s * 3);
    }
    ctx.fillStyle = 'rgba(230, 150, 190, 0.35)';
    for (let k = 0; k < 13; k += 2) {
      petal(ctx, x, y, turn + (k / 13) * Math.PI * 2 + 0.1, s * 3, s * 2.4);
    }
    ctx.fillStyle = '#f2c12e';
    ctx.beginPath();
    ctx.arc(x, y, s * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d99a1a';
    ctx.beginPath();
    ctx.arc(x + s * 0.6, y + s * 0.6, s * 1.3, 0, Math.PI * 2);
    ctx.fill();
  },
  buttercup(ctx, x, y, s, random) {
    flowerShadow(ctx, x, y, s * 7);
    const turn = random() * Math.PI;
    for (let k = 0; k < 5; k++) {
      const a = turn + (k / 5) * Math.PI * 2;
      ctx.fillStyle = '#f7cf1f';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 3.4, y + Math.sin(a) * s * 3.4, s * 3.4, 0, Math.PI * 2);
      ctx.fill();
      //glossy highlight on each petal
      ctx.fillStyle = 'rgba(255, 255, 220, 0.75)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 3.8 - s, y + Math.sin(a) * s * 3.8 - s, s * 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c98a12';
    ctx.beginPath();
    ctx.arc(x, y, s * 1.6, 0, Math.PI * 2);
    ctx.fill();
  },
  dandelion(ctx, x, y, s, random) {
    flowerShadow(ctx, x, y, s * 8);
    //many thin rays from the outside in, getting brighter towards the middle
    for (const [radius, color] of [[8, '#f0b51b'], [6, '#f7c92a'], [4, '#fbdc4a']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = s * 1.1;
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2 + random() * 0.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * s * radius, y + Math.sin(a) * s * radius);
        ctx.stroke();
      }
    }
  },
  clover(ctx, x, y, s, random) {
    //three heart shaped leaves with a pale mark, then the round flower head
    ctx.fillStyle = '#4f7a34';
    const turn = random() * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const a = turn + (k / 3) * Math.PI * 2;
      const lx = x + Math.cos(a) * s * 9;
      const ly = y + Math.sin(a) * s * 9;
      for (const side of [-0.5, 0.5]) {
        ctx.beginPath();
        ctx.arc(lx + Math.cos(a + side * 2) * s * 1.8, ly + Math.sin(a + side * 2) * s * 1.8, s * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    flowerShadow(ctx, x, y, s * 5);
    const pink = random() < 0.5;
    for (let k = 0; k < 16; k++) {
      const a = random() * Math.PI * 2;
      const d = random() * s * 3.5;
      ctx.fillStyle = pink ? (k % 2 ? '#e7a0c2' : '#f4c6da') : (k % 2 ? '#f4f2ea' : '#e2e8d2');
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  forgetMeNot(ctx, x, y, s, random) {
    //little cluster of tiny blue five-petal flowers
    for (let n = 0; n < 6; n++) {
      const fx = x + (random() - 0.5) * s * 16;
      const fy = y + (random() - 0.5) * s * 16;
      ctx.fillStyle = n % 3 === 0 ? '#8fb3f0' : '#6f97e6';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * s * 1.6, fy + Math.sin(a) * s * 1.6, s * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f6e27a';
      ctx.beginPath();
      ctx.arc(fx, fy, s * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  poppy(ctx, x, y, s, random) {
    flowerShadow(ctx, x, y, s * 9);
    const turn = random() * Math.PI;
    for (let k = 0; k < 4; k++) {
      const a = turn + (k / 4) * Math.PI * 2;
      ctx.fillStyle = k % 2 ? '#d8332a' : '#e8453a';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 3.6, y + Math.sin(a) * s * 3.6, s * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2b1d22';
    ctx.beginPath();
    ctx.arc(x, y, s * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b8a3a';
    ctx.beginPath();
    ctx.arc(x, y, s * 1, 0, Math.PI * 2);
    ctx.fill();
  },
};

//how often each flower appears, and how big it is drawn
const FLOWER_MIX = [
  ['daisy', 10, 2.5], ['buttercup', 7, 2.3], ['dandelion', 4, 2.5],
  ['clover', 5, 2.3], ['forgetMeNot', 4, 2.3], ['poppy', 2, 2.6],
];

//painted summer meadow: mottled lawn, layered grass blades and patches of different flowers
function createMeadowTexture() {
  const random = seeded(777);
  const size = MEADOW_TILE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = seasonGreen(MEADOW_GREEN);
  ctx.fillRect(0, 0, size, size);

  //soft lighter and darker patches so the lawn is not one flat colour
  for (let i = 0; i < 26; i++) {
    const x = random() * size;
    const y = random() * size;
    const r = 60 + random() * 120;
    const light = random() < 0.5;
    drawWrapped(x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, light ? seasonGreenRgba(170, 200, 110, 0.35) : seasonGreenRgba(70, 100, 40, 0.3));
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }

  //grass blades in layers: dark ones first, light tips on top
  ctx.lineCap = 'round';
  const blades = [[2600, ['#5d7c37', '#668840'], 2.4], [2600, ['#7e9e4c', '#86a653'], 2], [1400, ['#a3c26a', '#b2cf78'], 1.4]]
    .map(([count, colors, width]) => [count, colors.map(seasonGreen), width]);
  for (const [count, colors, width] of blades) {
    ctx.lineWidth = width;
    for (let i = 0; i < count; i++) {
      const x = random() * size;
      const y = random() * size;
      const len = 8 + random() * 14;
      const lean = (random() - 0.5) * 10;
      ctx.strokeStyle = colors[i % colors.length];
      drawWrapped(x, y, 30, (px, py) => {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + lean * 0.3, py - len * 0.6, px + lean, py - len);
        ctx.stroke();
      });
    }
  }

  //flowers grow in patches: pick a kind per patch and scatter a few around its centre
  const total = FLOWER_MIX.reduce((sum, [, weight]) => sum + weight, 0);
  //no flowers in winter
  for (let p = 0; p < (SEASON === 'winter' ? 0 : 34); p++) {
    let pick = random() * total;
    const [kind, , scale] = FLOWER_MIX.find(([, weight]) => (pick -= weight) < 0);
    const cx = random() * size;
    const cy = random() * size;
    const count = 2 + Math.floor(random() * 5);
    for (let i = 0; i < count; i++) {
      const x = cx + (random() - 0.5) * 170;
      const y = cy + (random() - 0.5) * 170;
      const s = scale * (0.8 + random() * 0.45);
      //every wrapped copy gets the same random values, so flowers continue seamlessly over the tile edge
      const seed = Math.floor(random() * 100000);
      drawWrapped(x, y, 80, (px, py) => FLOWERS[kind](ctx, px, py, s, seeded(seed)));
    }
  }
  //single flowers in between
  for (let i = 0; i < (SEASON === 'winter' ? 0 : 24); i++) {
    let pick = random() * total;
    const [kind, , scale] = FLOWER_MIX.find(([, weight]) => (pick -= weight) < 0);
    const x = random() * size;
    const y = random() * size;
    const seed = Math.floor(random() * 100000);
    drawWrapped(x, y, 80, (px, py) => FLOWERS[kind](ctx, px, py, scale * 0.85, seeded(seed)));
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

//winter: the meadow under a soft snow cover with faint blue hollows, wind ripples and a few dry stalks
function createSnowTexture() {
  const random = seeded(919);
  const size = MEADOW_TILE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = SNOW_WHITE;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 30; i++) {
    const x = random() * size;
    const y = random() * size;
    const r = 50 + random() * 130;
    const shadow = random() < 0.6;
    drawWrapped(x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, shadow ? 'rgba(160, 178, 202, 0.22)' : 'rgba(255, 255, 255, 0.5)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  //ripples blown into the surface
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const x = random() * size;
    const y = random() * size;
    const len = 30 + random() * 60;
    const lift = 4 + random() * 4;
    ctx.strokeStyle = random() < 0.5 ? 'rgba(170, 186, 208, 0.35)' : 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5 + random() * 1.5;
    drawWrapped(x, y, len, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + len / 2, py - lift, px + len, py);
      ctx.stroke();
    });
  }
  //dry grass stalks poking out here and there
  for (let i = 0; i < 260; i++) {
    const x = random() * size;
    const y = random() * size;
    const len = 5 + random() * 9;
    const lean = (random() - 0.5) * 8;
    ctx.strokeStyle = ['#8a8458', '#9d9566', '#76734c'][i % 3];
    ctx.lineWidth = 1.3;
    drawWrapped(x, y, 20, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + lean * 0.3, py - len * 0.6, px + lean, py - len);
      ctx.stroke();
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

//meadow in front of the fence, reaching to the bottom of the view even on phones
function createMeadow() {
  const width = 80;
  const depth = 40;
  const texture = snowy() ? createSnowTexture() : createMeadowTexture();
  texture.repeat.set(width / MEADOW_TILE_WORLD, depth / MEADOW_TILE_WORLD);
  meadowMaterial.map = texture;
  const meadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), meadowMaterial);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(0, 0.004, WALL_DEPTH / 2 + depth / 2);
  meadow.receiveShadow = true;
  return meadow;
}

//the garden behind the fence gets the same meadow, uvs scaled to match the front one
function createGardenMeadow() {
  //wide enough to reach past the thujas on both sides
  const width = 70;
  //ends where the ground starts to fall away behind the house
  const depth = 9.8;
  const geo = new THREE.PlaneGeometry(width, depth);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * width / 80, uv.getY(i) * depth / 40);
  }
  const garden = new THREE.Mesh(geo, meadowMaterial);
  garden.rotation.x = -Math.PI / 2;
  garden.position.set(1, 0.004, -WALL_DEPTH / 2 - depth / 2);
  garden.receiveShadow = true;
  return garden;
}

//strip of pavers about half a metre wide around the house front: along the main wall,
//stepping forward in front of the white projecting part, around the porch corner
//and along the porch front until it meets the path
function createHouseStrip() {
  const { texture } = createPaverTexture();
  const material = new THREE.MeshToonMaterial({ map: texture, gradientMap: toonGradient });
  const group = new THREE.Group();
  const width = 0.26;
  const porchRight = 0.95;
  const porchFront = -5.3;
  const houseLeft = -1.35;
  //front of the white projecting part in world space (house at z -6.5, scale 0.5)
  const bayWall = -5.75;
  //[x from, x to, z from, z to]
  const pieces = [
    [2.25, CORNER_X, -6.5, -6.5 + width],
    [2.25, 2.25 + width, -6.5 + width, bayWall],
    [porchRight, 2.25 + width, bayWall, bayWall + width],
    [porchRight, porchRight + width, bayWall + width, porchFront + width],
    //runs on under the path, so no lawn shows between path and strip
    [-0.3, porchRight, porchFront, porchFront + width],
    //left of the path along the porch front, and back along the left side wall of the house
    [houseLeft - width, -0.3, porchFront, porchFront + width],
    [houseLeft - width, houseLeft, -10, porchFront],
  ];
  for (const [x0, x1, z0, z1] of pieces) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    geo.rotateX(-Math.PI / 2);
    geo.translate((x0 + x1) / 2, 0.01, (z0 + z1) / 2);
    //world based uvs, so all pieces share one stone pattern
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / TILE_WORLD_WIDTH, pos.getZ(i) / TILE_WORLD_WIDTH);
    }
    const strip = new THREE.Mesh(geo, material);
    strip.receiveShadow = true;
    group.add(strip);
  }
  //ink line along the lawn side, following every corner
  const y = 0.015;
  const border = [
    [CORNER_X, -6.5 + width],
    [2.25 + width, -6.5 + width],
    [2.25 + width, bayWall + width],
    [porchRight + width, bayWall + width],
    [porchRight + width, porchFront + width],
    [0.33, porchFront + width],
  ].map(([x, z]) => new THREE.Vector3(x, y, z));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(border), inkLine));
  //on the left: along the porch front to the house corner, then back along the side wall
  const leftBorder = [[-0.95, porchFront + width], [houseLeft - width, porchFront + width], [houseLeft - width, -10]]
    .map(([x, z]) => new THREE.Vector3(x, y, z));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftBorder), inkLine));
  //the same flush concrete edging as along the path, on the lawn side of the strip
  const w = 0.08;
  const z1 = -6.5 + width;
  const x2 = 2.25 + width;
  const z2 = bayWall + width;
  const x3 = porchRight + width;
  const z3 = porchFront + width;
  const edgingMaterial = new THREE.MeshToonMaterial({ map: createEdgingTexture(), gradientMap: toonGradient });
  //[x from, x to, z from, z to]; corners where the lawn wraps round are filled by the longer band
  const bands = [
    [x2, CORNER_X, z1, z1 + w],
    [x2, x2 + w, z1, z2 + w],
    [x3, x2 + w, z2, z2 + w],
    [x3, x3 + w, z2, z3 + w],
    [0.33, x3 + w, z3, z3 + w],
    [houseLeft - width - w, -0.95, z3, z3 + w],
    [houseLeft - width - w, houseLeft - width, -10, z3 + w],
  ];
  for (const [x0, x1, b0, b1] of bands) {
    const geo = new THREE.PlaneGeometry(x1 - x0, b1 - b0);
    geo.rotateX(-Math.PI / 2);
    geo.translate((x0 + x1) / 2, 0.014, (b0 + b1) / 2);
    //joints run across the band, every half metre along its length
    const alongX = x1 - x0 > b1 - b0;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const along = alongX ? pos.getX(i) : pos.getZ(i);
      const across = alongX ? (pos.getZ(i) - b0) / w : (pos.getX(i) - x0) / w;
      uv.setXY(i, across, along / 0.5);
    }
    const band = new THREE.Mesh(geo, edgingMaterial);
    band.receiveShadow = true;
    group.add(band);
  }
  return group;
}

//hexagonal pavers in mixed light, medium and dark grey with light joints, drawn once into a tiling texture
const PAVER_COLORS = ['#cfcecb', '#bdbcb8', '#9a9996', '#83827f', '#adaca8', '#6f6e6c'];
const HEX_RADIUS = 64;
//one texture tile holds 4 columns and 2 rows of flat-topped hexagons, so it repeats seamlessly
const TILE_COLUMNS = 4;
const TILE_ROWS = 2;
//size of one texture tile on the ground, in world units
const TILE_WORLD_WIDTH = 0.9;

function createPaverTexture() {
  const r = HEX_RADIUS;
  const rowHeight = Math.sqrt(3) * r;
  const canvas = document.createElement('canvas');
  canvas.width = TILE_COLUMNS * 1.5 * r;
  canvas.height = Math.round(TILE_ROWS * rowHeight);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d9d6d0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  //draw one extra ring around the tile, colours picked by the wrapped index so the edges match
  for (let c = -1; c <= TILE_COLUMNS; c++) {
    for (let row = -1; row <= TILE_ROWS; row++) {
      const cx = c * 1.5 * r;
      const cy = row * rowHeight + (((c % 2) + 2) % 2) * rowHeight / 2;
      const wc = ((c % TILE_COLUMNS) + TILE_COLUMNS) % TILE_COLUMNS;
      const wr = ((row % TILE_ROWS) + TILE_ROWS) % TILE_ROWS;
      const color = PAVER_COLORS[(wc * 7 + wr * 3 + wc * wr) % PAVER_COLORS.length];
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        //a little smaller than the cell, the gap is the joint
        const px = cx + Math.cos(a) * (r - 4);
        const py = cy + Math.sin(a) * (r - 4);
        if (k === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      //faint brushed texture inside each stone
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.08;
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = s % 2 ? '#ffffff' : '#000000';
        ctx.fillRect(cx - r, cy - r + s * (2 * r / 14) + ((s * 37) % 5), 2 * r, 2);
      }
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, aspect: canvas.height / canvas.width };
}

//paved path from the porch, curving left through the lawn and out through the gap next to the lamp pillar
//concrete of the lawn edging: speckled grey with a thin joint line at the start of each block
function createEdgingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b3b1aa';
  ctx.fillRect(0, 0, 32, 64);
  const random = seeded(808);
  for (let i = 0; i < 90; i++) {
    const shade = Math.floor(150 + random() * 60);
    ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 8})`;
    ctx.fillRect(random() * 32, random() * 64, 1.5, 1.5);
  }
  ctx.fillStyle = '#6e6c66';
  ctx.fillRect(0, 0, 32, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function createPath() {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(PATH_POINTS);
  const { texture, aspect } = createPaverTexture();
  const tileHeight = TILE_WORLD_WIDTH * aspect;
  const positions = [];
  const uvs = [];
  const index = [];
  const edges = [[], []];
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const previous = new THREE.Vector3();
  let along = 0;
  for (let i = 0; i <= PATH_STEPS; i++) {
    const t = i / PATH_STEPS;
    curve.getPoint(t, point);
    curve.getTangent(t, tangent);
    if (i > 0) {
      along += point.distanceTo(previous);
    }
    previous.copy(point);
    //sideways in the ground plane
    const sx = -tangent.z;
    const sz = tangent.x;
    for (const [k, side] of [[0, -1], [1, 1]]) {
      const x = point.x + sx * side * PATH_WIDTH / 2;
      const z = point.z + sz * side * PATH_WIDTH / 2;
      positions.push(x, 0.012, z);
      //texture runs across the width and along the length, so the stones follow the curve
      uvs.push((side + 1) / 2 * PATH_WIDTH / TILE_WORLD_WIDTH, along / tileHeight);
      edges[k].push(new THREE.Vector3(x, 0.02, z));
    }
    if (i < PATH_STEPS) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const paving = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: texture, gradientMap: toonGradient }));
  paving.receiveShadow = true;
  group.add(paving);

  //concrete lawn edging sunk flush into the lawn along both borders: a narrow grey band following the
  //curve, with fine joints every half metre
  const edgingWidth = 0.08;
  const edgingPositions = [];
  const edgingUvs = [];
  const edgingIndex = [];
  const outerEdges = [[], []];
  along = 0;
  for (let i = 0; i <= PATH_STEPS; i++) {
    const t = i / PATH_STEPS;
    curve.getPoint(t, point);
    curve.getTangent(t, tangent);
    if (i > 0) {
      along += point.distanceTo(previous);
    }
    previous.copy(point);
    const sx = -tangent.z;
    const sz = tangent.x;
    for (const [k, side] of [[0, -1], [1, 1]]) {
      for (const [j, offset] of [[0, PATH_WIDTH / 2], [1, PATH_WIDTH / 2 + edgingWidth]]) {
        edgingPositions.push(point.x + sx * side * offset, 0.014, point.z + sz * side * offset);
        edgingUvs.push(j, along / 0.5);
      }
      outerEdges[k].push(new THREE.Vector3(point.x + sx * side * (PATH_WIDTH / 2 + edgingWidth), 0.016, point.z + sz * side * (PATH_WIDTH / 2 + edgingWidth)));
    }
    if (i < PATH_STEPS) {
      for (let k = 0; k < 2; k++) {
        const a0 = i * 4 + k * 2;
        const a1 = a0 + 4;
        edgingIndex.push(a0, a0 + 1, a1, a0 + 1, a1 + 1, a1);
      }
    }
  }
  const edgingGeo = new THREE.BufferGeometry();
  edgingGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgingPositions, 3));
  edgingGeo.setAttribute('uv', new THREE.Float32BufferAttribute(edgingUvs, 2));
  edgingGeo.setIndex(edgingIndex);
  edgingGeo.computeVertexNormals();
  const edging = new THREE.Mesh(edgingGeo, new THREE.MeshToonMaterial({ map: createEdgingTexture(), gradientMap: toonGradient, side: THREE.DoubleSide }));
  edging.receiveShadow = true;
  edging.raycast = () => {};
  group.add(edging);
  //fine ink lines where paving meets edging and edging meets lawn
  for (const edge of [...edges, ...outerEdges]) {
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(edge), inkLine));
  }
  return group;
}

//share of the window height per second
const SHUTTER_SPEED = 0.45;

const SLAT_PITCH = 0.1;
const SLAT_GAP = 0.018;
//how far the shutter box reaches below the top of the window
const BOX_OVERLAP = 0.09;

//the lowest slat follows the shutter's bottom edge, the others stack on it up to the box;
//a slat disappears only once it is completely rolled up inside the box, which hides its upper part
function placeShutter({ slats, h, top, current }) {
  const bottom = top - h * current;
  slats.forEach((slat, i) => {
    const y = bottom + i * SLAT_PITCH + (SLAT_PITCH - SLAT_GAP) / 2;
    slat.position.y = y;
    slat.visible = y - (SLAT_PITCH - SLAT_GAP) / 2 < top + BOX_OVERLAP;
  });
}

//---------- sky ----------

//clouds are painted, not modelled: soft overlapping puffs drawn into a texture on a flat card,
//white with a bluish underside by day, pale and see-through by night
const CLOUD_DAY = new THREE.Color('#ffffff');
const CLOUD_NIGHT = new THREE.Color('#7d8cb8');
const CLOUD_OPACITY_DAY = 0.95;
const CLOUD_OPACITY_NIGHT = 0.32;
const CLOUD_SPAN = 44;
const CLOUD_SPEED = 0.18;
const cloudMaterials = [];
//snow on the roof, the caps and the thujas turns blue grey at night like the snowy ground
const snowMaterials = [];
const SNOW_NIGHT = new THREE.Color('#5868a0');
const trackSnow = (material, day = material.color) => {
  material.userData.day = new THREE.Color(day);
  snowMaterials.push(material);
  return material;
};

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function createCloudTexture(seed) {
  const random = seeded(seed);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  //puffs along a gentle arc, biggest in the middle; each puff is a soft radial gradient
  const count = 9;
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1) - 0.5;
    const r = 70 + (1 - Math.abs(u) * 1.6) * 45 + random() * 18;
    const x = 256 + u * 340 + (random() - 0.5) * 20;
    const y = 160 - (1 - Math.abs(u) * 1.8) * 40 + (random() - 0.5) * 16;
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  //soft bluish shade on the underside, only where there already is cloud
  ctx.globalCompositeOperation = 'source-atop';
  const shade = ctx.createLinearGradient(0, 110, 0, 230);
  shade.addColorStop(0, 'rgba(190,205,225,0)');
  shade.addColorStop(1, 'rgba(170,188,215,0.7)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createClouds() {
  const group = new THREE.Group();
  const clouds = [];
  const layout = [
    [-14, 9.5, -22, 1.2], [-5, 11.5, -26, 1.5], [3, 8.5, -20, 0.9],
    [11, 10.5, -24, 1.3], [18, 12.5, -28, 1.1], [-21, 12, -27, 1.0],
  ];
  //overcast days: many more and bigger clouds, filling the sky
  if (WEATHER.overcast) {
    layout.push(
      [-9, 13, -30, 1.8], [7, 13.5, -31, 1.9], [-17, 9, -21, 1.4], [15, 9, -21, 1.4],
      [0, 10.5, -24, 1.7], [24, 10, -25, 1.5], [-27, 10, -26, 1.5], [-2, 14.5, -33, 2.1],
    );
  }
  layout.forEach(([x, y, z, size], n) => {
    const material = new THREE.MeshBasicMaterial({ map: createCloudTexture(n * 97 + 13), transparent: true, depthWrite: false, opacity: CLOUD_OPACITY_DAY });
    cloudMaterials.push(material);
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(size * 5, size * 2.5), material);
    cloud.position.set(x, y, z);
    group.add(cloud);
    clouds.push(cloud);
  });
  return { group, clouds };
}

//---------- autumn leaves on the path ----------

const PATH_LEAF_COLORS = ['#d9622b', '#e0a12e', '#b8402a', '#c9822f', '#8f5a2a'];

//flat leaf outline lying on the ground: a plain oval tree leaf with a pointed tip, or a maple leaf
function leafGeometry(lobed) {
  const shape = new THREE.Shape();
  if (lobed) {
    //maple leaf: five pointed lobes with notches between them and a short stalk at the base
    const outline = [
      [0, -0.5], [0.06, -0.3], [0.3, -0.36], [0.25, -0.2], [0.48, -0.06], [0.34, 0], [0.46, 0.2], [0.25, 0.15],
      [0.22, 0.36], [0.1, 0.25], [0, 0.5], [-0.1, 0.25], [-0.22, 0.36], [-0.25, 0.15], [-0.46, 0.2], [-0.34, 0],
      [-0.48, -0.06], [-0.25, -0.2], [-0.3, -0.36], [-0.06, -0.3],
    ];
    outline.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x * 0.1, y * 0.1) : shape.lineTo(x * 0.1, y * 0.1)));
    shape.lineTo(0.004, -0.06);
    shape.lineTo(-0.004, -0.06);
  } else {
    const length = 0.08;
    shape.moveTo(0, -length / 2);
    for (let i = 1; i <= 20; i++) {
      const t = i / 20;
      shape.lineTo(0.022 * Math.sin(Math.PI * t) ** 0.8 * (1 - 0.25 * t), -length / 2 + t * length);
    }
    for (let i = 19; i >= 0; i--) {
      const t = i / 20;
      shape.lineTo(-0.022 * Math.sin(Math.PI * t) ** 0.8 * (1 - 0.25 * t), -length / 2 + t * length);
    }
  }
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

//in winter the path is cleared: the shovelled snow lies in one lumpy ridge along each edge,
//open only at the gate next to the lamp pillar
function createPathSnowHeaps() {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(PATH_POINTS);
  const steps = 160;
  const around = 10;
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  for (const side of [-1, 1]) {
    //sample the edge, leaving out the gate
    const samples = [];
    for (let i = 0; i <= steps; i++) {
      const t = 0.02 + (i / steps) * 0.6;
      curve.getPointAt(t, point);
      curve.getTangentAt(t, tangent);
      const out = new THREE.Vector3(-tangent.z * side, 0, tangent.x * side);
      const base = point.clone().addScaledVector(out, PATH_WIDTH / 2 + 0.12);
      const open = Math.hypot(base.x - LAMP_PILLAR_X, base.z) < 0.45 || (Math.abs(base.z) < 0.35 && side < 0);
      samples.push({ base, out, open, t });
    }
    const positions = [];
    const index = [];
    let previous = -1;
    samples.forEach(({ base, out, open, t }, i) => {
      if (open) {
        previous = -1;
        return;
      }
      //distance to the next gap, so the ridge tapers off at its ends
      let gap = 0;
      while (gap < 4 && samples[i - gap - 1] && !samples[i - gap - 1].open && samples[i + gap + 1] && !samples[i + gap + 1].open) {
        gap++;
      }
      const taper = Math.sin((Math.PI / 2) * Math.min(1, (gap + 0.5) / 4));
      //lumpy: thicker and thinner stretches, like snow thrown off a shovel
      const lump = 1 + 0.25 * Math.sin(t * 90 + side) + 0.15 * Math.sin(t * 230 + side * 2);
      const width = 0.17 * lump * taper;
      const height = 0.15 * lump * taper * (0.8 + 0.2 * Math.sin(t * 160));
      const start = positions.length / 3;
      for (let k = 0; k <= around; k++) {
        const a = (k / around) * Math.PI;
        positions.push(base.x + out.x * Math.cos(a) * width, Math.sin(a) * height, base.z + out.z * Math.cos(a) * width);
      }
      if (previous >= 0) {
        for (let k = 0; k < around; k++) {
          index.push(previous + k, start + k, previous + k + 1, previous + k + 1, start + k, start + k + 1);
        }
      }
      previous = start;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const ridge = new THREE.Mesh(geo, trackSnow(new THREE.MeshToonMaterial({ color: SNOW_WHITE, gradientMap: toonGradient, side: THREE.DoubleSide })));
    ridge.receiveShadow = true;
    ridge.castShadow = true;
    ridge.raycast = () => {};
    group.add(ridge);
  }
  return group;
}

//in autumn fallen leaves lie scattered over the paved path
function createPathLeaves() {
  const group = new THREE.Group();
  const random = seeded(4242);
  const curve = new THREE.CatmullRomCurve3(PATH_POINTS);
  const material = new THREE.MeshToonMaterial({ gradientMap: toonGradient, side: THREE.DoubleSide });
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const color = new THREE.Color();
  for (const lobed of [false, true]) {
    const count = 200;
    const leaves = new THREE.InstancedMesh(leafGeometry(lobed), material, count);
    for (let i = 0; i < count; i++) {
      //more leaves on the part near the garden than out towards the street
      const t = random() ** 1.3 * 0.9;
      curve.getPointAt(t, point);
      curve.getTangentAt(t, tangent);
      const side = (random() - 0.5) * PATH_WIDTH * 0.9;
      point.x += -tangent.z * side;
      point.z += tangent.x * side;
      point.y = 0.026 + random() * 0.004;
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI * 2);
      matrix.compose(point, quaternion, new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + random() * 0.5));
      leaves.setMatrixAt(i, matrix);
      leaves.setColorAt(i, color.set(PATH_LEAF_COLORS[Math.floor(random() * PATH_LEAF_COLORS.length)]));
    }
    leaves.receiveShadow = true;
    leaves.raycast = () => {};
    group.add(leaves);
  }
  return group;
}

//---------- landscape behind the house ----------

//the plain below the slope: a patchwork of plain fields and tree lines, painted once
const FIELD_COLORS = ['#8fae5c', '#a3bb63', '#c9c070', '#b7a25a', '#7f9f4d', '#9db86b', '#c2ae6b', '#86a65a'];

function createFieldTexture() {
  const random = seeded(2602);
  const w = 2048;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  //snowed-in fields in winter, only the hedges and trees stay dark
  const snowFields = ['#e9eef3', '#f2f5f8', '#e1e8ee', '#edf1f5'];
  ctx.fillStyle = snowy() ? snowFields[0] : seasonGreen('#8fae5c');
  ctx.fillRect(0, 0, w, h);
  //rows of fields, narrower towards the far edge (top of the texture) for depth
  let y = 0;
  while (y < h) {
    const rowHeight = 30 + (y / h) * 70 + random() * 20;
    let x = -random() * 100;
    while (x < w) {
      const fieldWidth = 90 + random() * 220;
      const pick = random();
      const color = snowy() ? snowFields[Math.floor(pick * snowFields.length)] : seasonGreen(FIELD_COLORS[Math.floor(pick * FIELD_COLORS.length)]);
      const skew = (random() - 0.5) * 30;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x + skew, y);
      ctx.lineTo(x + fieldWidth + skew, y);
      ctx.lineTo(x + fieldWidth, y + rowHeight);
      ctx.lineTo(x, y + rowHeight);
      ctx.fill();
      x += fieldWidth;
    }
    //hedge or tree line along the field border
    if (random() < 0.6) {
      ctx.fillStyle = 'rgba(55, 85, 40, 0.85)';
      for (let tx = random() * 200; tx < w; tx += 8 + random() * 10) {
        if (random() < 0.15) {
          tx += 120;
        }
        ctx.beginPath();
        ctx.arc(tx, y + rowHeight, 4 + random() * 4 * (1 - y / h), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    y += rowHeight;
  }
  //a few single trees and small villages of light roofs
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = 'rgba(50, 80, 38, 0.9)';
    ctx.beginPath();
    ctx.arc(random() * w, random() * h, 3 + random() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let v = 0; v < 6; v++) {
    const vx = random() * w;
    const vy = random() * h * 0.6;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = random() < 0.6 ? '#b4584a' : '#e4ded2';
      ctx.fillRect(vx + (random() - 0.5) * 70, vy + (random() - 0.5) * 24, 5, 4);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

//three flat ranges of hills on the horizon, each a painted silhouette that gets bluer with distance
const RIDGES = [
  //[z, base height, amplitude, colour at the foot, colour at the top, seed]
  [-95, 0.5, 6, '#a7bccb', '#bccbd6', 3],
  [-75, -1.2, 3.6, '#93ab9f', '#a9bfb4', 7],
  [-58, -2.4, 1.8, '#7f9c6c', '#93ad7c', 11],
];

function createRidge([z, base, amplitude, foot, top, seed]) {
  const random = seeded(seed);
  const phases = [random() * 6, random() * 6, random() * 6];
  const height = (x) => base + amplitude * (0.55 + 0.25 * Math.sin(x * 0.045 + phases[0])
    + 0.15 * Math.sin(x * 0.11 + phases[1]) + 0.07 * Math.sin(x * 0.31 + phases[2]));
  const positions = [];
  const colors = [];
  const index = [];
  const footColor = new THREE.Color(foot);
  const topColor = new THREE.Color(top);
  const steps = 240;
  const bottom = -PLAIN_DEPTH - 1;
  //curved around the scene, so the hills also fill the horizon on very wide screens
  const radius = 8 - z;
  for (let i = 0; i <= steps; i++) {
    const angle = THREE.MathUtils.degToRad(-100 + (i / steps) * 200);
    const along = radius * angle;
    const x = radius * Math.sin(angle);
    const pz = 8 - radius * Math.cos(angle);
    positions.push(x, bottom, pz, x, height(along), pz);
    colors.push(footColor.r, footColor.g, footColor.b, topColor.r, topColor.g, topColor.b);
    if (i < steps) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  //own haze colours instead of the scene fog, which would wash them out completely
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const ridge = new THREE.Mesh(geo, material);
  ridge.raycast = () => {};
  return { ridge, material };
}

function createLandscape() {
  const group = new THREE.Group();
  //a light haze tint instead of the scene fog, which would bleach the fields
  const fieldMaterial = new THREE.MeshToonMaterial({ map: createFieldTexture(), gradientMap: toonGradient, fog: false, color: '#dfe7e4' });
  const fields = new THREE.Mesh(new THREE.PlaneGeometry(220, 70), fieldMaterial);
  fields.rotation.x = -Math.PI / 2;
  fields.position.set(0, -PLAIN_DEPTH + 0.01, -26 - 35);
  fields.receiveShadow = true;
  fields.raycast = () => {};
  group.add(fields);
  const materials = [];
  for (const spec of RIDGES) {
    const { ridge, material } = createRidge(spec);
    group.add(ridge);
    materials.push(material);
  }
  materials.push(fieldMaterial);
  return { group, materials };
}
const RIDGE_NIGHT = new THREE.Color('#3a4670');

//---------- left boundary: metal fence with a row of thujas behind it ----------

const BOUNDARY_X = -6.4;
//runs from out by the street back to where the land falls away
const BOUNDARY_FROM = 3.2;
const BOUNDARY_TO = -10;
const METAL = '#3b3f45';

//dark grey metal fence: posts with horizontal bars, running back from the street along the left side
function createMetalFence() {
  const group = new THREE.Group();
  const length = BOUNDARY_FROM - BOUNDARY_TO;
  const midZ = (BOUNDARY_FROM + BOUNDARY_TO) / 2;
  const height = 0.62;
  for (let z = BOUNDARY_FROM; z >= BOUNDARY_TO; z -= 1.25) {
    group.add(box(0.04, height + 0.04, 0.04, METAL, [BOUNDARY_X, (height + 0.04) / 2, z], { edges: false }));
  }
  for (let i = 0; i < 5; i++) {
    group.add(box(0.012, 0.012, length, METAL, [BOUNDARY_X, 0.08 + i * 0.13, midZ], { edges: false, shadow: false }));
  }
  //fine vertical wires between the bars
  const wire = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.54, 0.006), toon(METAL), Math.ceil(length / 0.1));
  const matrix = new THREE.Matrix4();
  let n = 0;
  for (let z = BOUNDARY_FROM; z > BOUNDARY_TO; z -= 0.1) {
    wire.setMatrixAt(n++, matrix.makeTranslation(BOUNDARY_X, 0.34, z));
  }
  wire.count = n;
  group.add(wire);
  group.traverse((o) => {
    o.raycast = () => {};
  });
  return group;
}
//wind for the thujas: each column leans a tiny bit back and forth, the top more than the foot,
//every thuja a little out of step with its neighbours
const thujaWind = { value: 0 };
function swayInWind(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = thujaWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windTime;')
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          vec2 root = instanceMatrix[3].xz;
        #else
          vec2 root = vec2(0.0);
        #endif
        float lean = sin(windTime * 0.7 + root.x * 1.9 + root.y * 1.3) * 0.6 + sin(windTime * 1.6 + root.x * 3.1) * 0.4;
        mvPosition.x += lean * 0.012 * mvPosition.y;
        mvPosition.z += lean * 0.006 * mvPosition.y;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  return material;
}

//bright emerald thuja greens, dark to light
const THUJA_GREENS = ['#1f3a1c', '#264420', '#2e4f26', '#365b2c', '#3f6632', '#497139', '#557d42'];

//one flat fan of thuja foliage pointing up: a stem with side twigs angled upwards, each twig made of
//small overlapping scales; darker at the foot, bright at the tips; transparent around it;
//with snow only a few lumps of snow lying on the fan are drawn, to lay over it
function createThujaSprayTexture(snow = false) {
  const random = seeded(4040);
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const scales = (x0, y0, angle, length, width, t) => {
    const steps = Math.max(2, Math.round(length / 4));
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const x = x0 + Math.sin(angle) * length * f;
      const y = y0 - Math.cos(angle) * length * f;
      const shade = Math.min(THUJA_GREENS.length - 1, Math.floor((t * 0.6 + f * 0.4) * THUJA_GREENS.length + random() * 1.5));
      if (!snow) {
        ctx.fillStyle = THUJA_GREENS[shade];
        ctx.beginPath();
        ctx.ellipse(x, y, width * (1 - f * 0.5), 3.2, angle, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  if (snow) {
    //lumps of snow caught on the fan: flat ragged heaps, blue grey underneath, one big and a few small ones
    for (const [cx, cy, size] of [[w * 0.42, h * 0.3, 1], [w * 0.66, h * 0.58, 0.6], [w * 0.3, h * 0.7, 0.45]]) {
      for (const [color, lift] of [['#bccadb', 0], ['#ffffff', -3.5]]) {
        const lumpRandom = seeded(Math.round(cx * 7 + cy));
        ctx.fillStyle = color;
        for (let i = 0; i < 12; i++) {
          const x = cx + (lumpRandom() - 0.5) * 34 * size;
          const y = cy + lift + (lumpRandom() - 0.5) * 12 * size;
          ctx.beginPath();
          ctx.ellipse(x, y, (6 + lumpRandom() * 7) * size, (3.5 + lumpRandom() * 3) * size, (lumpRandom() - 0.5) * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  //side twigs from the foot up to the tip, both sides, getting shorter
  for (let y = h - 8; y > 14; y -= 7) {
    const t = 1 - y / h;
    const stemX = w / 2 + Math.sin(t * 3) * 3;
    const reach = (1 - t * 0.75) * 46 + random() * 8;
    for (const side of [-1, 1]) {
      scales(stemX, y, side * (0.55 + random() * 0.25), reach, 4.2, t);
    }
  }
  //the stem itself and the very tip
  scales(w / 2, h - 4, 0, h - 14, 4.5, 0.5);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//a row of narrow pointed thujas from one point [x, z] to another, like 'Smaragd': a cone covered with
//flat fans of foliage that point upwards and overlap like feathers, so the thuja gets its vertical
//texture and a slightly feathery outline with tips sticking up; bright emerald green
function createThujas(from, to, seed) {
  const group = new THREE.Group();
  const random = seeded(seed);
  //more colour play: most fans plain green, some lighter, some darker, a few turning brown
  const sprayTint = (base) => {
    const r = random();
    const [tr, tg, tb] = r < 0.1 ? [1.18, 1.2, 0.95] : r < 0.22 ? [0.8, 0.84, 0.8] : r < 0.3 ? [1.3, 1.0, 0.62] : [1, 1, 1];
    return new THREE.Color(base.r * tr, base.g * tg, base.b * tb);
  };
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const sprays = [];
  const cores = [];
  const up = new THREE.Vector3();
  const out = new THREE.Vector3();
  const side = new THREE.Vector3();
  for (let d = 0; d < length; d += 0.28 + random() * 0.06) {
    const t = d / length;
    const x = from[0] + (to[0] - from[0]) * t + (random() - 0.5) * 0.08;
    const z = from[1] + (to[1] - from[1]) * t + (random() - 0.5) * 0.08;
    const height = 2.1 + random() * 0.7;
    //every thuja a slightly different green
    const thujaTint = new THREE.Color(0.92 + random() * 0.16, 0.95 + random() * 0.1, 0.9 + random() * 0.15);
    const base = 0.27 + random() * 0.05;
    //slim column, a little fuller low down, with a blunt rounded point
    const radiusAt = (h) => base * (0.92 + 0.08 * Math.min(1, h * 5)) * (1 - h) ** 0.55;
    cores.push({ x, z, height, base });
    for (let y = 0; y < height * 0.97; y += 0.085) {
      const h = y / height;
      const r = radiusAt(h);
      const sprayHeight = 0.36 * (1 - h * 0.6);
      const sprayWidth = 0.22 * (1 - h * 0.55);
      const count = Math.max(3, Math.round((2 * Math.PI * r) / (sprayWidth * 0.55)));
      for (let n = 0; n < count; n++) {
        const angle = (n / count) * Math.PI * 2 + random() * 0.8;
        //up along the slope of the cone, out from it
        const slope = (radiusAt(h) - radiusAt(Math.min(1, h + 0.05))) / (0.05 * height);
        out.set(Math.cos(angle), 0, Math.sin(angle));
        up.set(-out.x * slope, 1, -out.z * slope).normalize();
        sprays.push({
          position: new THREE.Vector3(x + out.x * r * 0.88, y, z + out.z * r * 0.88),
          up: up.clone(),
          out: out.clone(),
          twist: (random() - 0.5) * 0.5,
          width: sprayWidth * (0.85 + random() * 0.3),
          height: sprayHeight * (0.85 + random() * 0.3),
          //lighter towards the top and on the sunny side
          shade: THREE.MathUtils.clamp(0.74 + h * 0.14 + Math.cos(angle) * 0.06 + (random() - 0.5) * 0.06, 0.66, 0.98),
          tint: sprayTint(thujaTint),
        });
      }
    }
  }

  //fans bend outwards a little towards their tip
  const sprayGeometry = new THREE.PlaneGeometry(1, 1, 1, 4);
  sprayGeometry.translate(0, 0.5, 0);
  const sp = sprayGeometry.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    sp.setZ(i, 0.22 * sp.getY(i) ** 2);
  }
  sprayGeometry.computeVertexNormals();
  const sprayMesh = new THREE.InstancedMesh(
    sprayGeometry,
    swayInWind(new THREE.MeshToonMaterial({ map: createThujaSprayTexture(), gradientMap: toonGradient, alphaTest: 0.5, side: THREE.DoubleSide })),
    sprays.length,
  );
  const matrix = new THREE.Matrix4();
  const twist = new THREE.Matrix4();
  const scale = new THREE.Matrix4();
  const color = new THREE.Color();
  sprays.forEach((spray, i) => {
    side.crossVectors(spray.up, spray.out).normalize();
    const normal = new THREE.Vector3().crossVectors(side, spray.up);
    matrix.makeBasis(side, spray.up, normal);
    matrix.multiply(twist.makeRotationY(spray.twist));
    matrix.multiply(scale.makeScale(spray.width, spray.height, spray.height));
    matrix.setPosition(spray.position);
    sprayMesh.setMatrixAt(i, matrix);
    sprayMesh.setColorAt(i, color.copy(spray.tint).multiplyScalar(spray.shade));
  });
  sprayMesh.castShadow = true;
  sprayMesh.receiveShadow = true;
  sprayMesh.raycast = () => {};
  group.add(sprayMesh);
  //in winter snow lies on the twigs of the fans, on more of them higher up; drawn on a copy of the fan just in front of it
  if (snowy()) {
    const snowMaterial = trackSnow(swayInWind(new THREE.MeshToonMaterial({
      map: createThujaSprayTexture(true),
      color: SNOW_WHITE,
      gradientMap: toonGradient,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })));
    const covered = sprays.map((spray, i) => i).filter((i) => random() < 0.05 + sprays[i].position.y * 0.1);
    const snowMesh = new THREE.InstancedMesh(sprayGeometry, snowMaterial, covered.length);
    covered.forEach((spray, i) => {
      sprayMesh.getMatrixAt(spray, matrix);
      snowMesh.setMatrixAt(i, matrix);
    });
    snowMesh.raycast = () => {};
    group.add(snowMesh);
  }

  //dark green cone inside, so no gaps show between the fans
  const coreGeometry = new THREE.ConeGeometry(1, 1, 12, 1, true);
  coreGeometry.translate(0, 0.5, 0);
  const coreMesh = new THREE.InstancedMesh(coreGeometry, swayInWind(new THREE.MeshToonMaterial({ color: '#1c3418', gradientMap: toonGradient })), cores.length);
  cores.forEach((core, i) => {
    matrix.compose(new THREE.Vector3(core.x, 0, core.z), new THREE.Quaternion(), new THREE.Vector3(core.base * 0.85, core.height * 0.95, core.base * 0.85));
    coreMesh.setMatrixAt(i, matrix);
  });
  coreMesh.raycast = () => {};
  group.add(coreMesh);
  return group;
}

//---------- garden bench ----------

const BENCH_WOOD = '#a0703f';
const BENCH_FRAME = '#7a522e';
const BENCH_INK = new THREE.LineBasicMaterial({ color: '#2b1c10' });

//wooden garden bench with backrest and armrests, facing +z
function createBench() {
  const bench = new THREE.Group();
  for (const s of [-1, 1]) {
    const x = s * 0.34;
    bench.add(box(0.04, 0.23, 0.04, BENCH_FRAME, [x, 0.115, 0.1]));
    bench.add(box(0.04, 0.44, 0.04, BENCH_FRAME, [x, 0.22, -0.1]));
    bench.add(box(0.035, 0.035, 0.2, BENCH_FRAME, [x, 0.17, 0]));
    bench.add(box(0.05, 0.025, 0.26, BENCH_WOOD, [x, 0.33, 0.01]));
    bench.add(box(0.03, 0.1, 0.03, BENCH_FRAME, [x, 0.28, 0.1]));
  }
  //seat slats with small gaps
  for (const z of [-0.075, 0, 0.075]) {
    bench.add(box(0.74, 0.02, 0.065, BENCH_WOOD, [0, 0.24, z]));
  }
  //backrest slats, leaning back a little
  for (const y of [0.31, 0.39]) {
    bench.add(box(0.7, 0.055, 0.02, BENCH_WOOD, [0, y, -0.11 - (y - 0.31) * 0.15], { rot: [-0.15, 0, 0] }));
  }
  if (snowy()) {
    bench.add(snowPillow(0.74, 0.22, 0.03, [0, 0.25, 0]));
    bench.add(snowRoll(0.7, 0.02, 0.03, [0, 0.415, -0.125]));
  }
  bench.traverse((o) => {
    o.raycast = () => {};
    //its own dark brown ink: the shared ink line turns light at night, which glares on the wood
    if (o.isLineSegments) {
      o.material = BENCH_INK;
    }
  });
  return bench;
}

//---------- rain and snow ----------

const PRECIPITATION_BOX = { x: [-14, 16], y: [-0.5, 12], z: [-14, 9] };

//fine slanted drizzle as short streaks, or slow drifting snowflakes; both fall through a box around the scene
function createPrecipitation(kind, april = false) {
  const snow = kind === 'snow';
  const count = snow ? 900 : 2200;
  const { x, y, z } = PRECIPITATION_BOX;
  const drops = [];
  for (let i = 0; i < count; i++) {
    drops.push(new THREE.Vector3(
      x[0] + Math.random() * (x[1] - x[0]),
      y[0] + Math.random() * (y[1] - y[0]),
      z[0] + Math.random() * (z[1] - z[0]),
    ));
  }
  let object;
  let positions;
  if (snow) {
    positions = new Float32Array(count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    object = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.07, transparent: true, opacity: 0.9, depthWrite: false }));
  } else {
    positions = new Float32Array(count * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    object = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#a7b4c2', transparent: true, opacity: 0.6, depthWrite: false }));
  }
  object.frustumCulled = false;
  object.raycast = () => {};
  const fall = snow ? 0.7 : 9;
  const wind = snow ? 0.25 : 1.6;
  //showers come and go: random dry spells and wet spells, the density follows smoothly,
  //so a shower thickens and thins out instead of switching on and off
  //april showers are short and far apart
  const spell = snow ? { wet: [40, 120], dry: [30, 90] } : april ? { wet: [8, 16], dry: [50, 110] } : { wet: [20, 60], dry: [40, 120] };
  const between = ([a, b]) => a + Math.random() * (b - a);
  let wet = april ? false : Math.random() < 0.5;
  let spellLeft = between(wet ? spell.wet : spell.dry);
  let density = wet ? 1 : 0;
  const parked = -50;
  for (const p of drops) {
    if (Math.random() >= density) {
      p.y = parked;
    }
  }
  return {
    object,
    get density() {
      return density;
    },
    get wet() {
      return wet;
    },
    update(dt, time) {
      spellLeft -= dt;
      if (spellLeft <= 0) {
        wet = !wet;
        spellLeft = between(wet ? spell.wet : spell.dry);
      }
      density = THREE.MathUtils.clamp(density + (wet ? dt : -dt) / 8, 0, 1);
      drops.forEach((p, i) => {
        if (p.y === parked) {
          //waiting drops join in at the top as the shower gets heavier
          if (Math.random() < density * dt * 0.6) {
            p.y = y[1];
            p.x = x[0] + Math.random() * (x[1] - x[0]);
          } else {
            //parked far below the ground, out of sight
            positions.fill(parked, i * (snow ? 3 : 6), (i + 1) * (snow ? 3 : 6));
            return;
          }
        }
        p.y -= fall * dt;
        p.x += (wind + (snow ? Math.sin(time * 0.8 + i) * 0.3 : 0)) * dt;
        if (p.y < y[0] || p.x > x[1]) {
          if (Math.random() < density) {
            p.y = y[1];
            p.x = x[0] + Math.random() * (x[1] - x[0]);
          } else {
            p.y = parked;
          }
        }
        if (snow) {
          positions.set([p.x, p.y, p.z], i * 3);
        } else {
          //a streak along the fall direction
          positions.set([p.x, p.y, p.z, p.x - 0.07, p.y + 0.45, p.z], i * 6);
        }
      });
      object.geometry.attributes.position.needsUpdate = true;
    },
    apply(k) {
      object.material.opacity = snow ? 0.9 - k * 0.3 : 0.6 - k * 0.25;
    },
  };
}

//---------- puddles ----------

//flat puddles mirroring sky, clouds and house; all of them in one reflector so the scene is drawn only once more.
//Each puddle is a fan from its middle (edge 0) to its ragged rim (edge 1): as it dries the water draws back
//to the middle and leaves a dark wet ring for a while. Rain drops ring the surface while a shower lasts.
const PuddleShader = {
  name: 'PuddleShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    wetness: { value: 1 },
    rain: { value: 0 },
    time: { value: 0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    attribute float edge;
    varying vec4 vUv;
    varying float vEdge;
    varying vec2 vPos;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vEdge = edge;
      vPos = (modelMatrix * vec4(position, 1.0)).xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float wetness;
    uniform float rain;
    uniform float time;
    varying vec4 vUv;
    varying float vEdge;
    varying vec2 vPos;
    #include <logdepthbuf_pars_fragment>
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      #include <logdepthbuf_fragment>
      float rim = vEdge + 0.06 * sin(vPos.x * 31.0) * sin(vPos.y * 27.0);
      if (rim > wetness + 0.25) {
        discard;
      }
      //the dark wet ground the water has drawn back from
      if (rim > wetness) {
        gl_FragColor = vec4(0.05, 0.05, 0.06, 0.32);
        return;
      }
      //rings from drops falling at random spots, each drop on its own beat
      vec2 cell = floor(vPos * 7.0);
      vec2 local = fract(vPos * 7.0) - 0.5;
      float beat = time * 0.9 + hash(cell) * 10.0;
      vec2 drop = vec2(hash(cell + floor(beat)), hash(cell + floor(beat) + 7.3)) - 0.5;
      float age = fract(beat);
      float d = length(local - drop * 0.6);
      float ring = sin((d - age * 0.45) * 70.0) * smoothstep(0.08, 0.0, abs(d - age * 0.45)) * (1.0 - age) * rain;
      vec4 uv = vUv;
      uv.xy += ring * 0.012 * uv.w;
      vec3 sky = texture2DProj(tDiffuse, uv).rgb;
      //water darkens what it mirrors a little, a light rim on each ring
      vec3 water = sky * color + vec3(0.18) * max(ring, 0.0);
      gl_FragColor = vec4(water, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

//spots: [x, z, radius x, radius z]
function createPuddles(spots, precipitation) {
  const positions = [];
  const edges = [];
  const index = [];
  const random = seeded(5757);
  for (const [x, z, rx, rz] of spots) {
    const centre = positions.length / 3;
    //local y is minus world z, the reflector lies on its back
    positions.push(x, -z, 0);
    edges.push(0);
    const sides = 32;
    const a = random() * 6;
    const b = random() * 6;
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * Math.PI * 2;
      const k = 1 + 0.22 * Math.sin(2 * t + a) + 0.12 * Math.sin(3 * t + b) + 0.06 * Math.sin(7 * t + a);
      positions.push(x + Math.cos(t) * rx * k, -z + Math.sin(t) * rz * k, 0);
      edges.push(1);
      index.push(centre, centre + 1 + i, centre + 1 + ((i + 1) % sides));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edges, 1));
  geometry.setIndex(index);
  const puddles = new Reflector(geometry, {
    shader: PuddleShader,
    color: new THREE.Color(0.72, 0.75, 0.8),
    textureWidth: Math.round(window.innerWidth * 0.5),
    textureHeight: Math.round(window.innerHeight * 0.5),
    clipBias: 0.003,
  });
  puddles.material.transparent = true;
  puddles.rotation.x = -Math.PI / 2;
  puddles.position.y = 0.02;
  puddles.raycast = () => {};
  const uniforms = puddles.material.uniforms;
  //full after a shower, otherwise it rained not long ago
  let wetness = precipitation.wet ? 1 : 0.6;
  return {
    object: puddles,
    update(dt, time) {
      //they fill within half a minute of rain and dry up over a few minutes
      const raining = precipitation.density > 0.3;
      wetness = THREE.MathUtils.clamp(wetness + dt * (raining ? 1 / 30 : -1 / 240), -0.3, 1);
      uniforms.wetness.value = wetness;
      uniforms.rain.value = precipitation.density;
      uniforms.time.value = time;
      puddles.visible = wetness > -0.25;
    },
  };
}

//---------- tracks in the snow ----------

//one footprint, white on transparent, toes pointing up (-y of the canvas = forward)
function createPrintTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  const dot = (x, y, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  if (kind === 'bird') {
    //three toes forward, one back
    ctx.lineWidth = 7;
    for (const [x, y] of [[14, 10], [32, 4], [50, 10], [32, 60]]) {
      ctx.beginPath();
      ctx.moveTo(32, 40);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  } else if (kind === 'cat') {
    //three-lobed pad and four oval toes
    dot(32, 44, 14, 11);
    dot(20, 50, 7, 7);
    dot(44, 50, 7, 7);
    for (const [x, y] of [[13, 24], [25, 14], [39, 14], [51, 24]]) {
      dot(x, y, 6, 8);
    }
  } else {
    //hedgehog: a little hand with five thin toes
    dot(32, 42, 11, 12);
    for (const [x, y] of [[12, 30], [20, 18], [32, 14], [44, 18], [52, 30]]) {
      dot(x, y, 3.5, 5);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//prints pressed into the snow, blue grey in their hollow, fading into the snow at the end of a trail;
//prints: [x, z, heading, size, fade 0..1]
function createPrints(kind, prints) {
  const material = new THREE.MeshToonMaterial({
    map: createPrintTexture(kind),
    gradientMap: toonGradient,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geometry, material, prints.length);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const hollow = new THREE.Color('#8494ae');
  const snow = new THREE.Color(SNOW_WHITE);
  const color = new THREE.Color();
  prints.forEach(([x, z, heading, size, fade], i) => {
    turn.setFromAxisAngle(up, heading);
    matrix.compose(new THREE.Vector3(x, 0.022, z), turn, new THREE.Vector3(size, 1, size));
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color.lerpColors(hollow, snow, fade));
  });
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return mesh;
}

//walks a trail through the given points, putting down left and right prints in turn
function trail(points, stride, gauge, size, random) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const length = curve.getLength();
  const count = Math.floor(length / stride);
  const prints = [];
  const at = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    curve.getPointAt(t, at);
    curve.getTangentAt(t, tangent);
    const side = i % 2 ? 1 : -1;
    //tangent points along the walk; the print's toes (-z of the plane) point that way
    const heading = Math.atan2(-tangent.x, -tangent.z) + (random() - 0.5) * 0.25;
    //older at the start of the trail: blurred by wind and fresh snow
    const fade = Math.max(0, 0.75 - t * 1.5) + random() * 0.1;
    prints.push([at.x - tangent.z * side * gauge, at.z + tangent.x * side * gauge, heading, size, fade]);
  }
  return prints;
}

//bird hops all around the feeder, a hedgehog's trail along the metal fence into its leaf heap,
//and a cat that came in through the gate and crossed the lawn (its prints start past the cleared path)
function createSnowTracks(feederAt, heapAt) {
  const group = new THREE.Group();
  const random = seeded(6363);
  const birdPrints = [];
  for (let i = 0; i < 70; i++) {
    const r = 0.15 + random() ** 0.7 * 0.9;
    const a = random() * Math.PI * 2;
    const x = feederAt.x + Math.cos(a) * r;
    const z = feederAt.z + Math.sin(a) * r;
    const heading = random() * Math.PI * 2;
    //small birds hop: both feet side by side
    for (const side of [-1, 1]) {
      birdPrints.push([x + Math.cos(heading) * side * 0.018, z - Math.sin(heading) * side * 0.018, heading, 0.045, random() * 0.4]);
    }
  }
  group.add(createPrints('bird', birdPrints));
  //the hedgehog went back and forth along the fence several times before it settled in
  //the opening of the heap faces the lawn; every trail leads into it or comes out of it
  const hole = [heapAt.x + 0.17, heapAt.z + 0.33];
  const hedgehogPrints = [
    [[BOUNDARY_X + 0.3, 1.0], [BOUNDARY_X + 0.22, -0.2], [BOUNDARY_X + 0.3, -1.2], [BOUNDARY_X + 0.25, -2.6], [BOUNDARY_X + 0.35, -3.9], [hole[0] - 0.05, hole[1] + 0.3], hole],
    [[BOUNDARY_X + 0.45, -0.6], [BOUNDARY_X + 0.4, -1.9], [BOUNDARY_X + 0.5, -3.2], [hole[0] + 0.12, hole[1] + 0.35], hole],
    [[BOUNDARY_X + 0.25, -7.5], [BOUNDARY_X + 0.3, -6.4], [heapAt.x + 0.45, heapAt.z - 0.2], [hole[0] + 0.25, hole[1] + 0.1], hole],
    [hole, [hole[0] + 0.3, hole[1] + 0.05], [heapAt.x + 0.5, heapAt.z - 0.35], [BOUNDARY_X + 0.42, -6.0], [BOUNDARY_X + 0.35, -7.2]],
  ].flatMap((points) => trail(points, 0.07, 0.035, 0.035, random));
  group.add(createPrints('hedgehog', hedgehogPrints));
  group.add(createPrints('cat', trail([[-3.5, -0.4], [-3.8, -1.2], [-4.6, -1.7], [-5.5, -2.5]], 0.15, 0.03, 0.055, random)));
  return group;
}

//---------- rainbow ----------

//a soft rainbow arc far behind the house: bands from red outside to violet inside, fading at its ends.
//It appears when an april shower is passing off and fades again after a while; never at night
function createRainbow() {
  const inner = 20;
  const outer = 22.5;
  const geo = new THREE.RingGeometry(inner, outer, 96, 7, 0, Math.PI);
  const pos = geo.attributes.position;
  const bands = ['#7a5cc8', '#4d6fe0', '#3fb0d8', '#5cc85c', '#f2e04a', '#f29a3a', '#e5483a'].map((c) => new THREE.Color(c));
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((Math.hypot(x, y) - inner) / (outer - inner), 0, 0.999) * (bands.length - 1);
    const k = Math.floor(t);
    color.lerpColors(bands[k], bands[k + 1], t - k);
    //fades out towards both feet of the arc
    const fade = Math.min(1, y / 6);
    colors.push(color.r * fade, color.g * fade, color.b * fade);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const arc = new THREE.Mesh(geo, material);
  //off to the right over the fields, so only its left foot comes down in view, well clear of the house
  arc.position.set(40, -3, -58);
  arc.visible = false;
  arc.raycast = () => {};
  let wasWet = false;
  let showFor = 0;
  let level = 0;
  return {
    object: arc,
    update(dt, precipitation, night) {
      //the shower has just passed: show it for half a minute
      if (wasWet && !precipitation.wet) {
        showFor = 35;
      }
      wasWet = precipitation.wet;
      showFor = Math.max(0, showFor - dt);
      const target = showFor > 0 && night < 0.3 && precipitation.density < 0.5 ? 0.55 : 0;
      level += THREE.MathUtils.clamp(target - level, -dt * 0.15, dt * 0.15);
      material.opacity = level;
      arc.visible = level > 0.01;
    },
  };
}

//---------- chimney smoke ----------

const SMOKE_PUFFS = 16;
const SMOKE_LIFE = 7;
//soft lumpy puff, painted like the clouds
function createSmokeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (const [x, y, r] of [[64, 70, 40], [44, 60, 26], [84, 58, 28], [62, 46, 26]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//puffs rise from the chimney, grow, drift with the wind like the clouds and fade out
function createSmoke(origin) {
  const group = new THREE.Group();
  const texture = createSmokeTexture();
  const puffs = [];
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: '#e2e7f0', transparent: true, depthWrite: false, opacity: 0 }));
    sprite.raycast = () => {};
    group.add(sprite);
    puffs.push({ sprite, age: (i / SMOKE_PUFFS) * SMOKE_LIFE, spin: (Math.random() - 0.5) * 0.4, drift: 0.8 + Math.random() * 0.4 });
  }
  return {
    group,
    update(dt, strength) {
      group.visible = strength > 0.01;
      for (const puff of puffs) {
        puff.age += dt;
        if (puff.age > SMOKE_LIFE) {
          puff.age -= SMOKE_LIFE;
          puff.spin = (Math.random() - 0.5) * 0.4;
          puff.drift = 0.8 + Math.random() * 0.4;
        }
        if (!group.visible) {
          continue;
        }
        const t = puff.age / SMOKE_LIFE;
        const { sprite } = puff;
        //rises fast at first, then the wind bends the plume over to the right
        sprite.position.set(
          origin.x + t * t * 1.6 * puff.drift + Math.sin(puff.age * 1.3 + puff.drift * 5) * 0.04,
          origin.y + Math.sqrt(t) * 1.4,
          origin.z,
        );
        sprite.scale.setScalar(0.22 + t * 0.95);
        sprite.material.rotation += puff.spin * dt;
        sprite.material.opacity = strength * 0.55 * Math.min(1, t * 5) * (1 - t) ** 1.8;
      }
    },
  };
}

//---------- blackbird ----------

const BIRD_BLACK = '#1e1c1f';
const BIRD_BEAK = '#f0a020';
//world position of the chimney top (house at x 1.2, z -6.5, scale 0.5)
const PERCH = new THREE.Vector3(0.2, 4.88, -8.0);
const FLIGHT_SECONDS = 3.2;
//how long the blackbird stays away after being scared off
const BIRD_RETURN_SECONDS = 5;

//plumage: rows of small rounded feathers with slightly lighter tips, so the bird is not one flat colour;
//a pale throat with dark streaks where the female has one. (tx, ty) is where the throat lies in the texture
const plumageTextures = new Map();
function createPlumageTexture(base, edge, throat, tx, ty) {
  const key = [base, edge, throat, tx, ty].join();
  if (plumageTextures.has(key)) {
    return plumageTextures.get(key);
  }
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const random = seeded(7171);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  if (throat) {
    const g = ctx.createRadialGradient(tx * w, ty * h, 0, tx * w, ty * h, 28);
    g.addColorStop(0, throat);
    g.addColorStop(1, base);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  //feather scallops, row by row
  ctx.lineWidth = 1;
  ctx.strokeStyle = edge;
  for (let row = 0, y = 3; y < h + 4; row++, y += 4.5) {
    for (let x = (row % 2) * 4; x < w + 8; x += 8) {
      ctx.globalAlpha = 0.18 + random() * 0.22;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  //dark streaks down the pale throat
  if (throat) {
    ctx.fillStyle = base;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 60; i++) {
      const x = tx * w + (random() - 0.5) * 34;
      const y = ty * h - 6 + random() * 28;
      ctx.beginPath();
      ctx.ellipse(x, y, 0.9, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  plumageTextures.set(key, texture);
  return texture;
}

//folded wing feathers: rows of coverts near the front, then long flight feathers with pale edges
function createWingTexture(base, edge) {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  //u runs out along the span, v back along the chord (canvas bottom is the leading edge)
  for (let row = 0; row < 3; row++) {
    const y = h - 14 - row * 14;
    for (let x = (row % 2) * 7; x < w * 0.7; x += 14) {
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }
  }
  //secondaries along the trailing edge, primaries fanning out to the tip
  ctx.globalAlpha = 0.8;
  for (let i = 0; i < 9; i++) {
    const x = 12 + i * 15;
    ctx.beginPath();
    ctx.moveTo(x, h - 52);
    ctx.lineTo(x + 4, 0);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const y = h - 50 + i * 8;
    ctx.beginPath();
    ctx.moveTo(w * 0.55, y);
    ctx.lineTo(w, y - 30 + i * 6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//one narrow tail feather with a rounded tip, running along +z from its root
function createTailFeatherGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.07, 0);
  shape.lineTo(-0.085, 0.86);
  shape.quadraticCurveTo(0, 1.02, 0.085, 0.86);
  shape.lineTo(0.07, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
  geo.rotateX(Math.PI / 2);
  return geo;
}

//flat wing with a pointed tip and separate flight feathers along the trailing edge;
//span runs along x (mirrored per side), chord along +z towards the tail
function createWingGeometry(side) {
  const outline = [
    [0, 0], [0.45, -0.06], [0.85, 0.02], [1.15, 0.22], [1.3, 0.38],
    [1.05, 0.4], [1.0, 0.33], [0.88, 0.47], [0.8, 0.38], [0.66, 0.53],
    [0.58, 0.43], [0.42, 0.57], [0.34, 0.47], [0.16, 0.55], [0, 0.45],
  ];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * side, y)));
  //thick enough to read as a wing from the side, with rounded edges
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 });
  //feather texture laid out along span and chord on both faces
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, Math.abs(pos.getX(i)) / 1.3, 1 - (pos.getY(i) + 0.06) / 0.63);
  }
  geo.translate(0, 0, -0.05);
  //shape y becomes +z, so the feathers point back towards the tail
  geo.rotateX(Math.PI / 2);
  return geo;
}

//head, neck and body in one smooth piece: a sphere pushed out along each direction to the surface of
//soft-blended ellipsoids (round breast, body tapering to the tail, round head), so there is no seam
//where the head sits on the body. The head part is a true sphere around HEAD_CENTER, so the eyes and
//beak stay on it while the head turns
const HEAD_CENTER = new THREE.Vector3(0, 0.5, -0.62);
const HEAD_RADIUS = 0.3;
const BLACKBIRD_SHAPE = {
  rear: [[0, -0.02, 0.15], [0.4, 0.39, 0.8]],
  breast: [[0, -0.04, -0.25], [0.45, 0.49, 0.56]],
  head: HEAD_CENTER,
  headRadius: HEAD_RADIUS,
  blend: 0.14,
  center: [0, 0.1, -0.3],
};
//signed distance to the surface of a bird body shape: negative inside
function birdDistance(shape) {
  const ellipsoid = (p, c, r) => {
    const x = (p.x - c[0]) / r[0];
    const y = (p.y - c[1]) / r[1];
    const z = (p.z - c[2]) / r[2];
    const k0 = Math.hypot(x, y, z);
    const k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
    return (k0 * (k0 - 1)) / Math.max(k1, 1e-6);
  };
  const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };
  const distance = (p) => {
    const rear = ellipsoid(p, ...shape.rear);
    const breast = ellipsoid(p, ...shape.breast);
    const head = p.distanceTo(shape.head) - shape.headRadius;
    return smin(smin(rear, breast, 0.3), head, shape.blend);
  };
  return distance;
}

function createBirdBodyGeometry(shape = BLACKBIRD_SHAPE) {
  const distance = birdDistance(shape);
  const center = new THREE.Vector3(...shape.center);
  const geo = new THREE.SphereGeometry(1, shape.segments?.[0] ?? 48, shape.segments?.[1] ?? 32);
  const pos = geo.attributes.position;
  const normal = geo.attributes.normal;
  const dir = new THREE.Vector3();
  const p = new THREE.Vector3();
  const e = 0.002;
  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    //bisection along the ray from inside to outside
    let lo = 0;
    let hi = 2;
    for (let n = 0; n < 30; n++) {
      const mid = (lo + hi) / 2;
      if (distance(p.copy(dir).multiplyScalar(mid).add(center)) < 0) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    p.copy(dir).multiplyScalar(lo).add(center);
    pos.setXYZ(i, p.x, p.y, p.z);
    //normal from the gradient, so the uv seam does not show in the shading
    const nx = distance(new THREE.Vector3(p.x + e, p.y, p.z)) - distance(new THREE.Vector3(p.x - e, p.y, p.z));
    const ny = distance(new THREE.Vector3(p.x, p.y + e, p.z)) - distance(new THREE.Vector3(p.x, p.y - e, p.z));
    const nz = distance(new THREE.Vector3(p.x, p.y, p.z + e)) - distance(new THREE.Vector3(p.x, p.y, p.z - e));
    const length = Math.hypot(nx, ny, nz) || 1;
    normal.setXYZ(i, nx / length, ny / length, nz / length);
    //fluffed-up plumage: little tufts break the smooth outline, mostly on breast and belly
    if (shape.fluff) {
      const tuft = Math.max(0, Math.sin(p.x * 47 + p.y * 19) * Math.sin(p.z * 43 - p.y * 31)) ** 2;
      const below = THREE.MathUtils.clamp(0.4 - p.y, 0.3, 1);
      const push = shape.fluff * tuft * below;
      pos.setXYZ(i, p.x + (nx / length) * push, p.y + (ny / length) * push, p.z + (nz / length) * push);
    }
  }
  return geo;
}

//male by default: black, golden beak and eye ring; the female is dark brown with a paler, streaked throat,
//a dull beak and only a faint eye ring
function createBlackbird({ plumage = BIRD_BLACK, edge = '#4c4a55', wingColor = '#151316', wingEdge = '#34313a', beak = BIRD_BEAK, eyeRing = BIRD_BEAK, throat = null, legs = true } = {}) {
  const bird = new THREE.Group();
  const body = new THREE.Group();
  bird.add(body);
  const toonMap = (map) => new THREE.MeshToonMaterial({ map, gradientMap: toonGradient });
  //the throat lies at the front (u = 0.75), a little below the middle of the texture
  body.add(part(createBirdBodyGeometry(), null, { edges: false, material: toonMap(createPlumageTexture(plumage, edge, throat, 0.75, 0.47)) }));
  const head = new THREE.Group();
  head.position.copy(HEAD_CENTER);
  //beak: one straight, pointed bill whose tip curves down a little
  const bill = new THREE.ConeGeometry(0.095, 0.4, 14);
  bill.rotateX(-Math.PI / 2);
  bill.scale(1, 0.72, 1);
  const billPos = bill.attributes.position;
  for (let i = 0; i < billPos.count; i++) {
    const t = (0.2 - billPos.getZ(i)) / 0.4;
    billPos.setY(i, billPos.getY(i) - 0.05 * t * t);
  }
  bill.computeVertexNormals();
  head.add(part(bill, beak, { pos: [0, -0.03, -0.46], edges: false }));
  for (const s of [-1, 1]) {
    //eye with its ring and a little highlight
    const eye = new THREE.Group();
    //sunk into the head so only a flat dome shows, like a real eye
    eye.position.set(s * 0.235, 0.075, -0.142);
    eye.rotation.y = s * 2.0;
    if (eyeRing) {
      eye.add(part(new THREE.TorusGeometry(0.062, 0.016, 8, 18).scale(1, 1, 0.6), eyeRing, { pos: [0, 0, 0.012], edges: false }));
    }
    eye.add(part(new THREE.SphereGeometry(0.058, 12, 10).scale(1, 1, 0.4), '#070607', { edges: false }));
    eye.add(part(new THREE.SphereGeometry(0.014, 6, 5).scale(1, 1, 0.5), '#ffffff', { pos: [0.018, 0.022, 0.02], edges: false, shadow: false }));
    head.add(eye);
  }
  body.add(head);
  //tail of single feathers, fanned a little, the middle ones on top
  const tail = new THREE.Group();
  tail.position.set(0, 0.08, 0.72);
  const featherGeo = createTailFeatherGeometry();
  const tailMaterials = [plumage, wingColor].map((color) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient }));
  for (let i = 0; i < 8; i++) {
    const k = i / 7 - 0.5;
    const feather = new THREE.Mesh(featherGeo, tailMaterials[i % 2]);
    feather.position.set(k * 0.16, 0.02 - Math.abs(k) * 0.06, 0);
    feather.rotation.y = k * 0.35;
    feather.castShadow = true;
    tail.add(feather);
  }
  tail.rotation.x = 0.35;
  body.add(tail);
  const wings = [];
  const wingMaterial = toonMap(createWingTexture(wingColor, wingEdge));
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(s * 0.4, 0.25, -0.15);
    wing.add(part(createWingGeometry(s), null, { edges: false, shadow: false, material: wingMaterial }));
    body.add(wing);
    wings.push({ wing, side: s });
  }
  //dark brown legs with three toes forwards and one back, tucked in while flying
  const legGroup = new THREE.Group();
  legGroup.position.set(0, -0.42, -0.05);
  for (const s of [-1, 1]) {
    if (legs) {
      legGroup.add(part(new THREE.CylinderGeometry(0.032, 0.026, 0.4, 6), '#3b2b21', { pos: [s * 0.15, -0.2, 0], edges: false }));
      for (const [yaw, length] of [[-0.35, 0.2], [0, 0.24], [0.35, 0.2], [Math.PI, 0.16]]) {
        const toe = new THREE.CylinderGeometry(0.018, 0.012, length, 5);
        toe.rotateX(-Math.PI / 2);
        toe.translate(0, 0, -length / 2);
        legGroup.add(part(toe, '#3b2b21', { pos: [s * 0.15, -0.39, 0], rot: [0, yaw, 0], edges: false }));
      }
    }
  }
  bird.add(legGroup);
  //a stalk of nesting material it carries in its beak in spring
  const stalk = part(new THREE.CylinderGeometry(0.025, 0.02, 1.5, 5), '#b49a62', { pos: [0.1, -0.06, -0.58], rot: [0.2, 0, Math.PI / 2 - 0.15], edges: false });
  stalk.visible = false;
  head.add(stalk);
  //a bit larger than life so it reads at this distance
  bird.scale.setScalar(0.2);
  //invisible, larger ball around the bird so it is easy to click
  const hitArea = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  bird.add(hitArea);

  //flight path from the chimney up and away to the back left, out of view
  const path = new THREE.CatmullRomCurve3([
    PERCH.clone(),
    PERCH.clone().add(new THREE.Vector3(-0.6, 1.2, -0.5)),
    PERCH.clone().add(new THREE.Vector3(-4, 4, -5)),
    PERCH.clone().add(new THREE.Vector3(-14, 9, -18)),
  ]);
  return {
    bird, body, head, tail, wings, legs: legGroup, stalk, path, progress: 0, target: 0, errand: null, nextErrand: 6,
    //idle behaviour while perched
    yaw: 0.6, yawTarget: 0.6, headYaw: 0, headTilt: 0, nextLook: 1, nextHop: 5, hop: 0, nextFlick: 2, flick: 0, nextRuffle: 8, ruffle: 0,
  };
}

const birdTangent = new THREE.Vector3();

function randomBetween(a, b) {
  return a + Math.random() * (b - a);
}

//perched blackbird: jerky head turns, little hops with a turn, tail flicks, wing ruffles, breathing
function updatePerched(b, dt, time) {
  b.legs.rotation.x = 0;
  //head snaps to a new direction now and then, sometimes cocked to one side
  b.nextLook -= dt;
  if (b.nextLook < 0) {
    b.nextLook = randomBetween(0.6, 2.2);
    b.headYaw = [-0.9, -0.4, 0, 0.5, 0.9][Math.floor(Math.random() * 5)];
    b.headTilt = Math.random() < 0.3 ? randomBetween(-0.4, 0.4) : 0;
  }
  b.head.rotation.y += (b.headYaw - b.head.rotation.y) * Math.min(1, dt * 18);
  b.head.rotation.z += (b.headTilt - b.head.rotation.z) * Math.min(1, dt * 12);

  //small hop that also turns the bird
  b.nextHop -= dt;
  if (b.nextHop < 0) {
    b.nextHop = randomBetween(4, 9);
    b.hop = 1;
    b.yawTarget = randomBetween(-0.3, 1.5);
  }
  let lift = 0;
  if (b.hop > 0) {
    b.hop = Math.max(0, b.hop - dt / 0.35);
    lift = Math.sin((1 - b.hop) * Math.PI) * 0.06;
    b.yaw += (b.yawTarget - b.yaw) * Math.min(1, dt * 10);
  }
  b.bird.position.y += lift;
  b.bird.rotation.set(0, b.yaw, 0);

  //tail flick like a real blackbird: snaps up quickly, then sinks back slowly, sometimes twice
  b.nextFlick -= dt;
  if (b.nextFlick < 0) {
    b.flick = 1;
    //after a single flick a second one follows right away in some cases
    b.secondFlick = !b.secondFlick && Math.random() < 0.4;
    b.nextFlick = b.secondFlick ? 0.75 : randomBetween(1.8, 4);
  }
  b.flick = Math.max(0, b.flick - dt / 0.75);
  //first 20 percent: fast raise, rest: slow lowering
  const age = 1 - b.flick;
  const raise = b.flick > 0 ? (age < 0.2 ? age / 0.2 : 1 - (age - 0.2) / 0.8) : 0;
  b.tail.rotation.x = 0.35 - raise * 1.15;

  //wings folded along the body, now and then shaken out for a moment
  b.nextRuffle -= dt;
  if (b.nextRuffle < 0) {
    b.nextRuffle = randomBetween(7, 14);
    b.ruffle = 1;
  }
  b.ruffle = Math.max(0, b.ruffle - dt / 0.5);
  const shake = Math.sin(b.ruffle * Math.PI * 4) * b.ruffle * 0.35;
  for (const { wing, side } of b.wings) {
    wing.rotation.set(0, -side * 1.35, -side * (0.35 - shake));
  }

  //sits upright like a thrush, head held level
  b.body.rotation.x = 0.3;
  b.head.rotation.x = -0.3;
  b.body.scale.set(1, 1 + Math.sin(time * 3.2) * 0.03, 1);
}

//wings spread out and beating, body along the flight direction
function poseFlying(b, tangent, time) {
  b.bird.rotation.set(0, Math.atan2(-tangent.x, -tangent.z), 0);
  b.legs.rotation.x = 1.2;
  b.body.rotation.x = THREE.MathUtils.clamp(-tangent.y, -0.6, 0.6) - 0.15;
  for (const { wing, side } of b.wings) {
    wing.rotation.set(0, -side * 0.25, side * Math.sin(time * 22) * 0.9);
  }
  b.head.rotation.set(0, 0, 0);
  b.body.scale.set(1, 1, 1);
  b.tail.rotation.x = 0.35;
}

//in spring the blackbird on the chimney is nesting: now and then it flies down to the lawn, pecks up a stalk,
//carries it to the nest in the thujas, stays a moment with the female and returns to the chimney
function startErrand(b) {
  const { ground, rim, center } = b.nest;
  const curve = (...points) => new THREE.CatmullRomCurve3(points);
  b.errand = {
    leg: 0,
    along: 0,
    rest: 0,
    legs: [
      { curve: curve(PERCH.clone(), PERCH.clone().add(new THREE.Vector3(-0.5, 0.5, 0.6)), new THREE.Vector3(-2.2, 2.4, -3.6), ground.clone().add(new THREE.Vector3(0.5, 0.45, -0.4)), ground), rest: 3.5, face: 0.8, peck: true },
      { curve: curve(ground, ground.clone().add(new THREE.Vector3(-0.4, 0.6, -0.1)), new THREE.Vector3(-5.4, 1.75, -2.7), rim.clone().add(new THREE.Vector3(0.35, 0.2, 0.15)), rim), rest: 4, face: Math.atan2(-(center.x - rim.x), -(center.z - rim.z)), peck: false },
      { curve: curve(rim, rim.clone().add(new THREE.Vector3(0.5, 0.6, 0.2)), new THREE.Vector3(-3.2, 4.3, -5.6), PERCH.clone().add(new THREE.Vector3(-0.6, 0.6, 0.4)), PERCH.clone()), rest: 0, face: b.yaw, peck: false },
    ],
  };
}

function updateErrand(b, dt, time) {
  const errand = b.errand;
  const leg = errand.legs[errand.leg];
  if (errand.rest > 0) {
    errand.rest -= dt;
    //on the lawn it hops a little and pecks at the grass, at the nest it looks at the female
    const peck = leg.peck ? Math.max(0, Math.sin(time * 5)) ** 4 : 0;
    b.bird.rotation.set(0, leg.face, 0);
    b.legs.rotation.x = 0;
    b.body.rotation.x = 0.3 - peck * 1.0;
    b.head.rotation.set(-0.3, leg.peck ? 0 : Math.sin(time * 1.7) * 0.4, 0);
    b.body.scale.set(1, 1 + Math.sin(time * 3.2) * 0.03, 1);
    b.tail.rotation.x = 0.35 - peck * 0.4;
    for (const { wing, side } of b.wings) {
      wing.rotation.set(0, -side * 1.35, -side * 0.35);
    }
    //picks the stalk up halfway through pecking, leaves it in the nest halfway through the visit
    if (errand.rest < leg.rest / 2) {
      b.stalk.visible = leg.peck;
    }
    if (errand.rest <= 0) {
      errand.leg++;
      errand.along = 0;
    }
    return;
  }
  const length = leg.curve.getLength();
  errand.along = Math.min(1, errand.along + dt * 2.4 / length);
  const eased = THREE.MathUtils.smootherstep(errand.along, 0, 1);
  leg.curve.getPointAt(eased, b.bird.position);
  leg.curve.getTangentAt(Math.min(eased, 0.995), birdTangent);
  poseFlying(b, birdTangent, time);
  const small = b.nest.birdScale;
  const [from, to] = [[0.2, small], [small, small], [small, 0.2]][errand.leg];
  b.bird.scale.setScalar(THREE.MathUtils.lerp(from, to, eased));
  if (errand.along >= 1) {
    errand.rest = leg.rest;
    if (errand.leg === errand.legs.length - 1) {
      b.errand = null;
      b.nextErrand = randomBetween(20, 45);
    }
  }
}

function updateBlackbird(b, dt, time) {
  if (b.errand) {
    updateErrand(b, dt, time);
    return;
  }
  if (b.nest && b.progress === 0 && b.target === 0 && !b.night) {
    b.nextErrand -= dt;
    if (b.nextErrand <= 0) {
      startErrand(b);
      return;
    }
  }
  //scared off by a click: once it is gone, come back after a while, but only during the day
  if (b.returnIn > 0 && b.progress === 1) {
    b.returnIn -= dt;
    if (b.returnIn <= 0 && !b.night) {
      b.target = 0;
    }
  }
  if (b.progress !== b.target) {
    const step = dt / FLIGHT_SECONDS;
    const diff = b.target - b.progress;
    b.progress = Math.abs(diff) < step ? b.target : b.progress + Math.sign(diff) * step;
  }
  //ease so take-off and landing are gentle
  const p = b.progress;
  const eased = p * p * (3 - 2 * p);
  b.bird.visible = p < 0.999;
  b.path.getPoint(eased, b.bird.position);
  const flying = p > 0.001 && p < 0.999;
  if (flying) {
    b.path.getTangent(eased, birdTangent);
    //face along the flight direction; landing flies the path backwards
    const dir = b.target < b.progress ? -1 : 1;
    poseFlying(b, birdTangent.multiplyScalar(dir), time);
    b.body.rotation.x = -0.3 * dir;
  } else {
    updatePerched(b, dt, time);
  }
}

//woven dry grass and thin twigs wound round the cup, a little moss low on the outside, mud lining inside
function createNestTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const random = seeded(5151);
  ctx.fillStyle = '#5e4830';
  ctx.fillRect(0, 0, 512, 128);
  //the inside (top third of the profile) is lined with dark mud and fine grass
  ctx.fillStyle = '#3a2a1b';
  ctx.fillRect(0, 0, 512, 44);
  //moss tufts low on the outside
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = ['#5d6b33', '#6f7d3c', '#4e5b2c'][i % 3];
    ctx.beginPath();
    ctx.ellipse(random() * 512, 100 + random() * 28, 6 + random() * 10, 3 + random() * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const inside = i < 250;
    const x = random() * 512;
    const y = inside ? random() * 44 : 40 + random() * 88;
    const length = 15 + random() * 45;
    const angle = (random() - 0.5) * 0.7;
    ctx.strokeStyle = inside
      ? ['#6b5434', '#7d6440'][i % 2]
      : ['#8a6d44', '#a3875a', '#5a452c', '#bfa46e', '#7a6038', '#4a3824', '#c8b07a'][Math.floor(random() * 7)];
    ctx.lineWidth = inside ? 0.8 : 1 + random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(angle) * length / 2, y + Math.sin(angle) * length / 2 + (random() - 0.5) * 8, x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

//a blackbird's nest: a deep, shaggy cup of grass and twigs wedged into the thuja on a fork of branches,
//with the brown female sitting deep in it and only her head and tail showing over the rim
function createBlackbirdNest(at) {
  const group = new THREE.Group();
  group.position.copy(at);
  //a real nest is about the size of the bird; the chimney blackbird is drawn larger so it reads from afar
  group.scale.setScalar(0.75);
  const random = seeded(6262);
  const profile = [
    [0.03, 0], [0.11, 0.01], [0.17, 0.035], [0.205, 0.08], [0.21, 0.125], [0.19, 0.16],
    [0.155, 0.168], [0.135, 0.14], [0.115, 0.1], [0.07, 0.075], [0.01, 0.07],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(profile, 40);
  //uneven, shaggy outside so it does not look turned on a lathe
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.06 * Math.sin(a * 7 + y * 30) + 0.04 * Math.sin(a * 17 + 2 + y * 70) + 0.03 * Math.sin(a * 3 + 1);
    pos.setXYZ(i, x * k, y * 1.3 * (1 + 0.08 * Math.sin(a * 5 + 0.7)), z * k);
  }
  geo.computeVertexNormals();
  const cup = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: createNestTexture(), gradientMap: toonGradient, side: THREE.DoubleSide }));
  cup.castShadow = true;
  group.add(cup);
  //loose stalks wound round the outside, a few sticking out or hanging down
  const straw = ['#a3875a', '#bfa46e', '#8a6d44', '#c8b07a', '#6b5434', '#7a6038'];
  for (let i = 0; i < 150; i++) {
    const a = random() * Math.PI * 2;
    const y = 0.01 + random() * 0.2;
    const r = 0.18 + random() * 0.04 - Math.max(0, 0.06 - y) * 0.8;
    const length = 0.07 + random() * 0.13;
    const wild = i % 6 === 0;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, length, 4), toon(straw[i % straw.length]));
    stalk.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    //along the cup (tangential), tilted a little; the wild ones point outwards or droop
    stalk.rotation.set(0, -a + (wild ? 0.3 : Math.PI / 2), Math.PI / 2 + (random() - 0.5) * (wild ? 1.6 : 0.5));
    group.add(stalk);
  }
  const female = createBlackbird({ plumage: '#2f241b', edge: '#4a3a2c', wingColor: '#271d16', wingEdge: '#46362a', beak: '#7d6530', eyeRing: null, throat: '#5c4836', legs: false });
  female.bird.scale.setScalar(0.17);
  female.bird.position.set(0.01, 0.19, 0);
  //facing out of the hedge towards the garden
  female.bird.rotation.y = -Math.PI / 2;
  female.tail.rotation.x = -0.25;
  for (const { wing, side } of female.wings) {
    wing.rotation.set(0, -side * 1.35, -side * 0.35);
  }
  group.add(female.bird);
  //thuja fans around and above it: the nest sits hidden in the hedge, seen only through a gap at the front
  const sprayMaterial = new THREE.MeshToonMaterial({ map: createThujaSprayTexture(), gradientMap: toonGradient, alphaTest: 0.5, side: THREE.DoubleSide, color: '#d4dccb' });
  const sprayGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  for (const [x, y, z, tilt, size] of [
    [0.06, 0.26, -0.27, -0.3, 0.42], [0.08, 0.24, 0.28, 0.35, 0.42], [-0.04, 0.36, -0.12, -0.15, 0.5], [-0.02, 0.38, 0.13, 0.2, 0.5],
    [0.15, -0.14, -0.17, -0.2, 0.38], [0.17, -0.16, 0.16, 0.25, 0.38], [0.2, -0.22, 0, 0.05, 0.36],
    [0.03, -0.02, -0.31, -0.5, 0.4], [0.05, 0.0, 0.32, 0.5, 0.4],
  ]) {
    const spray = new THREE.Mesh(sprayGeo, sprayMaterial);
    spray.position.set(x, y, z);
    spray.rotation.set(0, Math.PI / 2, tilt);
    spray.scale.set(size * 0.6, size, 1);
    group.add(spray);
  }
  group.traverse((o) => {
    o.raycast = () => {};
  });
  return {
    group,
    //where the male lands on the rim, beside her
    rim: at.clone().add(new THREE.Vector3(0.05, 0.235, 0.15)),
    //the blackbird shrinks to this size down in the garden, so it matches the female
    birdScale: 0.13,
    center: at.clone(),
    update(time) {
      //she sits still, turning her head now and then
      female.head.rotation.y = Math.sin(time * 0.6) * 0.5 * Math.max(0, Math.sin(time * 0.23));
      female.body.scale.set(1, 1 + Math.sin(time * 2.6) * 0.025, 1);
    },
  };
}

//---------- winter bird feeder ----------

//small garden birds: rounder than the blackbird, with a big head, a short tail and a short beak
const SMALL_BIRD_HEAD = new THREE.Vector3(0, 0.47, -0.52);
const SMALL_BIRD_SHAPE = {
  rear: [[0, -0.02, 0.1], [0.4, 0.39, 0.62]],
  breast: [[0, -0.05, -0.18], [0.46, 0.48, 0.48]],
  head: SMALL_BIRD_HEAD,
  headRadius: 0.32,
  blend: 0.15,
  center: [0, 0.08, -0.22],
  //fine enough for the painted markings to have smooth edges
  segments: [112, 80],
  fluff: 0.035,
};
const SMALL_BIRD_SCALE = 0.09;
//from the feet up to the middle of the body, in world units
const SMALL_BIRD_STAND = 0.66 * SMALL_BIRD_SCALE;

//plumage of each bird as a colour per point of the body (p in body units, d = distance to the head centre)
const onHead = (p, d) => d < 0.35 && p.y > SMALL_BIRD_HEAD.y - 0.2;
const GARDEN_BIRDS = {
  //great tit: black head with big white cheeks, black stripe down the yellow breast, olive back
  greatTit: {
    markings(p, d) {
      const h = SMALL_BIRD_HEAD;
      if (onHead(p, d)) {
        const cheek = Math.abs(p.x) > 0.17 && p.y < h.y + 0.04 && p.z > h.z - 0.24;
        return cheek ? '#f4f2ea' : '#1c1c1e';
      }
      if (p.z < -0.05 && p.y > -0.4 && Math.abs(p.x) < 0.09 + Math.max(0, p.y) * 0.2) {
        return '#1c1c1e';
      }
      if (p.y > 0.06 + (p.z < -0.25 ? 0.25 : 0)) {
        return p.z > 0.3 ? '#6f8299' : '#7f9a4a';
      }
      return p.z > 0.35 ? '#e8e6da' : '#efcf3a';
    },
    wing: ['#6c84a0', '#eef2f5'],
    tail: '#596c84',
    beak: '#1c1c1e',
    beakWidth: 0.055,
    legs: '#6f7c8c',
  },
  //robin: orange face and breast edged with grey, olive brown above, white belly
  robin: {
    markings(p, d) {
      const h = SMALL_BIRD_HEAD;
      if (onHead(p, d)) {
        return p.y < h.y + 0.08 && p.z < h.z - 0.06 ? '#e4702a' : '#7a684a';
      }
      const front = -p.z - 0.08 - Math.abs(p.x) * 0.55;
      if (p.y > -0.3 && front > 0) {
        return front < 0.07 ? '#a3a8ad' : '#e4702a';
      }
      if (p.y < -0.22 && p.z < 0.35) {
        return '#efebe2';
      }
      return '#7a684a';
    },
    wing: ['#6e5c40', '#7f6b4c'],
    tail: '#655438',
    beak: '#2a2420',
    beakWidth: 0.05,
    legs: '#6a4f3a',
  },
  //house sparrow, male: grey crown, chestnut from the eye to the nape, black bib, streaked brown back
  sparrow: {
    markings(p, d) {
      const h = SMALL_BIRD_HEAD;
      if (onHead(p, d)) {
        if (p.y > h.y + 0.13 && Math.abs(p.x) < 0.2) {
          return '#868a8c';
        }
        if (p.y > h.y - 0.04 && p.z > h.z - 0.08) {
          return '#8e4c26';
        }
        if (p.z < h.z - 0.12 && Math.abs(p.x) < 0.14 && p.y < h.y - 0.03) {
          return '#1d1b1b';
        }
        return '#d9d8d0';
      }
      if (p.z < -0.25 && Math.abs(p.x) < 0.17 && p.y > -0.08) {
        return '#1d1b1b';
      }
      if (p.y > 0.08) {
        return Math.sin(p.x * 38 + p.z * 6) > 0.75 ? '#5a4128' : '#8a6a46';
      }
      return '#c8c4ba';
    },
    wing: ['#7a5636', '#ece4d0'],
    tail: '#5e4630',
    beak: '#2a2626',
    beakWidth: 0.08,
    legs: '#a08060',
  },
  //house sparrow, female: plain grey brown with a pale stripe behind the eye
  sparrowFemale: {
    markings(p, d) {
      const h = SMALL_BIRD_HEAD;
      if (onHead(p, d)) {
        const stripe = Math.abs(p.x) > 0.2 && p.y > h.y + 0.02 && p.y < h.y + 0.1 && p.z > h.z - 0.05;
        return stripe ? '#d8c9a4' : p.y > h.y - 0.05 ? '#8a7558' : '#cfc6b4';
      }
      if (p.y > 0.08) {
        return Math.sin(p.x * 38 + p.z * 6) > 0.75 ? '#5e4630' : '#93765a';
      }
      return '#cfc6b4';
    },
    wing: ['#7c5e40', '#dccfb2'],
    tail: '#63503a',
    beak: '#b09a70',
    beakWidth: 0.075,
    legs: '#a08060',
  },
};

//where the folded wing lies on the side of a small bird's body: the same outline as the raised wing patch,
//a little smaller, so the colour painted under it never peeks out
const wingOutline = (v) => {
  const across = Math.abs(v - 0.5) * 2;
  return [-0.12 + across ** 2 * 0.12, 0.6 - across ** 1.5 * 0.3];
};
const inWingArea = (p) => {
  const v = (p.y + 0.07) / 0.42;
  if (Math.abs(p.x) < 0.2 || v < 0.04 || v > 0.96) {
    return false;
  }
  const [front, back] = wingOutline(v);
  return p.z > front + 0.02 && p.z < back - 0.02;
};

//feathers of the folded wing, front (u 0) to back (u 1): rows of small coverts, a pale bar, the greater
//coverts and then the long flight feathers with pale edges, their tips staggered
function createFoldedWingTexture(base, bar) {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const dark = `#${new THREE.Color(base).multiplyScalar(0.6).getHexString()}`;
  const light = `#${new THREE.Color(base).lerp(new THREE.Color('#ffffff'), 0.35).getHexString()}`;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  //small coverts in the upper front
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 4; row++) {
    for (let y = 6 + (row % 2) * 6; y < h * 0.6; y += 12) {
      const x = 14 + row * 15;
      ctx.strokeStyle = light;
      ctx.beginPath();
      ctx.arc(x, y, 7, -0.5 * Math.PI, 0.5 * Math.PI);
      ctx.stroke();
    }
  }
  //the pale wing bar
  ctx.fillStyle = bar;
  ctx.fillRect(w * 0.31, 0, w * 0.07, h);
  //greater coverts behind it, ending in rounded tips
  for (let y = 4; y < h; y += 13) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(w * 0.48, y + 6, 22, 6, 0, -0.5 * Math.PI, 0.5 * Math.PI);
    ctx.fill();
  }
  //long flight feathers, each with a pale edge and a darker shaft
  for (let i = 0; i < 9; i++) {
    const y = 4 + i * 14;
    const end = w * (0.88 + (i % 3) * 0.04);
    ctx.fillStyle = i % 2 ? base : `#${new THREE.Color(base).multiplyScalar(0.85).getHexString()}`;
    ctx.beginPath();
    ctx.moveTo(w * 0.55, y);
    ctx.lineTo(end - 8, y);
    ctx.quadraticCurveTo(end, y + 6, end - 8, y + 12);
    ctx.lineTo(w * 0.55, y + 12);
    ctx.fill();
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.56, y + 6);
    ctx.lineTo(end - 10, y + 6);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//the folded wings as a layer of their own on the body: a patch with a rounded shoulder and a pointed back end,
//laid onto the body surface on each side and raised a little so it stands out with an edge, plus the long
//primaries reaching back over the rump
function createFoldedWings(shape, [base, bar]) {
  const wings = new THREE.Group();
  const distance = birdDistance(shape);
  const p = new THREE.Vector3();
  //how far out the body surface is at height y and depth z
  const surfaceX = (y, z) => {
    let lo = 0;
    let hi = 1;
    for (let n = 0; n < 24; n++) {
      const mid = (lo + hi) / 2;
      if (distance(p.set(mid, y, z)) < 0) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return lo;
  };
  const columns = 28;
  const rows = 14;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (const side of [-1, 1]) {
    const first = positions.length / 3;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const y = -0.07 + v * 0.42;
      //rounded at the shoulder in front, drawn out to a point at the back
      const [front, back] = wingOutline(v);
      for (let i = 0; i <= columns; i++) {
        const u = i / columns;
        const z = front + (back - front) * u;
        positions.push(side * (surfaceX(y, z) + 0.03), y, z);
        uvs.push(u, v);
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const a = first + j * (columns + 1) + i;
        const b = a + columns + 1;
        indices.push(...(side > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material = new THREE.MeshToonMaterial({ map: createFoldedWingTexture(base, bar), gradientMap: toonGradient });
  wings.add(new THREE.Mesh(geo, material));
  //primaries: long narrow feathers lying along the side, their tips crossing over the rump
  const feather = new THREE.Shape();
  feather.moveTo(0, -0.03);
  feather.quadraticCurveTo(0.2, -0.035, 0.34, 0);
  feather.quadraticCurveTo(0.2, 0.035, 0, 0.03);
  feather.closePath();
  const featherGeo = new THREE.ShapeGeometry(feather, 6);
  const featherMaterial = new THREE.MeshToonMaterial({ color: new THREE.Color(base).multiplyScalar(0.8), gradientMap: toonGradient, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const primary = new THREE.Mesh(featherGeo, featherMaterial);
      primary.position.set(side * (0.29 - i * 0.015), 0.2 - i * 0.03, 0.42 + i * 0.02);
      //lying in the side plane, pointing back and a little down and in towards the tail
      primary.rotation.set(0, -Math.PI / 2, -0.25 - i * 0.05);
      primary.rotateY(side * 0.12);
      wings.add(primary);
    }
  }
  return wings;
}

//painted under the raised folded wing as well, so no body colour shows along its edge
function foldedWing(p, [base, bar]) {
  if (!inWingArea(p)) {
    return null;
  }
  if (Math.abs(p.z - 0.04) < 0.035) {
    return bar;
  }
  return Math.sin(p.z * 40) > 0.8 ? new THREE.Color(base).multiplyScalar(0.75) : base;
}

function createGardenBird(kind) {
  const look = GARDEN_BIRDS[kind];
  const bird = new THREE.Group();
  const body = new THREE.Group();
  bird.add(body);
  const geo = createBirdBodyGeometry(SMALL_BIRD_SHAPE);
  const pos = geo.attributes.position;
  const colors = [];
  const p = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    color.set(foldedWing(p, look.wing) ?? look.markings(p, p.distanceTo(SMALL_BIRD_HEAD)));
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  //the feather scallops only darken the painted colours a little
  const plumage = new THREE.MeshToonMaterial({ vertexColors: true, map: createPlumageTexture('#ffffff', '#a9a9a9', null, 0, 0), gradientMap: toonGradient });
  body.add(part(geo, null, { edges: false, material: plumage }));
  const folded = createFoldedWings(SMALL_BIRD_SHAPE, look.wing);
  body.add(folded);
  const head = new THREE.Group();
  head.position.copy(SMALL_BIRD_HEAD);
  const bill = new THREE.ConeGeometry(look.beakWidth, 0.2, 10);
  bill.rotateX(-Math.PI / 2);
  bill.scale(1, 0.8, 1);
  head.add(part(bill, look.beak, { pos: [0, -0.04, -0.4], edges: false }));
  for (const s of [-1, 1]) {
    //sunk into the head so only a flat dome shows
    const eye = new THREE.Group();
    eye.position.set(s * 0.254, 0.066, -0.15);
    eye.rotation.y = s * 2.0;
    eye.add(part(new THREE.SphereGeometry(0.06, 12, 10).scale(1, 1, 0.45), '#070607', { edges: false }));
    eye.add(part(new THREE.SphereGeometry(0.016, 6, 5).scale(1, 1, 0.5), '#ffffff', { pos: [0.018, 0.022, 0.025], edges: false, shadow: false }));
    head.add(eye);
  }
  body.add(head);
  const tail = new THREE.Group();
  tail.position.set(0, 0.1, 0.52);
  const featherGeo = createTailFeatherGeometry().scale(0.85, 0.6, 0.75);
  const tailMaterial = new THREE.MeshToonMaterial({ color: look.tail, gradientMap: toonGradient });
  for (let i = 0; i < 6; i++) {
    const k = i / 5 - 0.5;
    const feather = new THREE.Mesh(featherGeo, tailMaterial);
    feather.position.set(k * 0.14, 0.02 - Math.abs(k) * 0.05, 0);
    feather.rotation.y = k * 0.3;
    tail.add(feather);
  }
  tail.rotation.x = 0.25;
  body.add(tail);
  const wings = [];
  const wingMaterial = new THREE.MeshToonMaterial({ map: createWingTexture(...look.wing), gradientMap: toonGradient });
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(s * 0.36, 0.2, -0.12);
    //longer and much thinner than the blackbird's wing
    wing.scale.set(0.95, 0.4, 0.85);
    wing.add(part(createWingGeometry(s), null, { edges: false, shadow: false, material: wingMaterial }));
    body.add(wing);
    wings.push({ wing, side: s });
  }
  const legs = new THREE.Group();
  legs.position.set(0, -0.4, -0.05);
  for (const s of [-1, 1]) {
    legs.add(part(new THREE.CylinderGeometry(0.022, 0.018, 0.26, 6), look.legs, { pos: [s * 0.12, -0.13, 0], edges: false }));
    for (const [yaw, length] of [[-0.35, 0.14], [0, 0.17], [0.35, 0.14], [Math.PI, 0.11]]) {
      const toe = new THREE.CylinderGeometry(0.013, 0.009, length, 5);
      toe.rotateX(-Math.PI / 2);
      toe.translate(0, 0, -length / 2);
      legs.add(part(toe, look.legs, { pos: [s * 0.12, -0.26, 0], rot: [0, yaw, 0], edges: false }));
    }
  }
  bird.add(legs);
  bird.scale.setScalar(SMALL_BIRD_SCALE);
  bird.traverse((o) => {
    o.raycast = () => {};
  });
  return { bird, body, head, tail, wings, folded, legs };
}

//wooden feeder on a post: a tray with a rim, full of seeds, and a gabled roof on four corner posts,
//snow lying on the roof
function createFeederHouse() {
  const feeder = new THREE.Group();
  const wood = '#8a5a34';
  const dark = '#5e3c22';
  feeder.add(box(0.06, 1.1, 0.06, dark, [0, 0.55, 0]));
  feeder.add(box(0.38, 0.03, 0.3, wood, [0, 1.115, 0]));
  for (const s of [-1, 1]) {
    feeder.add(box(0.38, 0.035, 0.02, wood, [0, 1.145, s * 0.14]));
    feeder.add(box(0.02, 0.035, 0.26, wood, [s * 0.18, 1.145, 0]));
    for (const t of [-1, 1]) {
      feeder.add(box(0.022, 0.2, 0.022, dark, [s * 0.165, 1.23, t * 0.125]));
    }
  }
  //sunflower seeds on the tray
  const random = seeded(3131);
  const seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), toon('#2e2924'), 60);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  for (let i = 0; i < 60; i++) {
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI);
    matrix.compose(new THREE.Vector3((random() - 0.5) * 0.3, 1.135, (random() - 0.5) * 0.22), quaternion, new THREE.Vector3(0.012, 0.005, 0.006));
    seeds.setMatrixAt(i, matrix);
  }
  feeder.add(seeds);
  //gabled roof running along x, with its snow
  for (const s of [-1, 1]) {
    const slope = new THREE.Group();
    slope.position.set(0, 1.39, 0);
    slope.rotation.x = s * 0.55;
    slope.add(box(0.48, 0.02, 0.26, dark, [0, 0, s * 0.11]));
    slope.add(snowPillow(0.46, 0.24, 0.025, [0, 0.01, s * 0.11]));
    feeder.add(slope);
  }
  //two small icicles at the eaves
  const icicle = trackSnow(new THREE.MeshToonMaterial({ color: '#d6eaf8', gradientMap: toonGradient, transparent: true, opacity: 0.85 }), '#d6eaf8');
  for (const [x, z, length] of [[-0.12, 0.2, 0.09], [0.15, -0.2, 0.055]]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.008, length, 6).rotateX(Math.PI), icicle);
    cone.position.set(x, 1.27 - length / 2, z);
    feeder.add(cone);
  }
  feeder.traverse((o) => {
    o.raycast = () => {};
  });
  return feeder;
}

//winter: a feeder on a post in front of the willow, with a great tit, two house sparrows and a robin
//coming and going between the tray, the bench and the seeds spilled on the snow. They sleep at night
function createWinterFeeder(willow, bench) {
  const group = new THREE.Group();
  const random = seeded(4242);
  const feederAt = new THREE.Vector3(willow.x + 0.35, 0, willow.z + 2.1);
  const feeder = createFeederHouse();
  feeder.position.copy(feederAt);
  feeder.rotation.y = 0.3;
  group.add(feeder);
  //seeds spilled on the snow under the feeder
  const spilled = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), toon('#2e2924'), 90);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  for (let i = 0; i < 90; i++) {
    const r = random() ** 0.7 * 0.5;
    const a = random() * Math.PI * 2;
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI);
    matrix.compose(new THREE.Vector3(feederAt.x + Math.cos(a) * r, 0.012, feederAt.z + Math.sin(a) * r), quaternion, new THREE.Vector3(0.012, 0.004, 0.006));
    spilled.setMatrixAt(i, matrix);
  }
  group.add(spilled);

  //where the birds can sit: on the tray rim, on the bench backrest and on the snow
  const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), feeder.rotation.y).add(feederAt);
  const tray = [[-0.13, 0.08], [0.12, 0.09], [0.0, -0.1], [0.14, -0.08]].map(([x, z]) => ({ at: toWorld(x, 1.13, z), where: 'tray' }));
  const benchTop = [-0.22, 0.18].map((x) => ({
    at: new THREE.Vector3(x, 0.445, -0.125).applyAxisAngle(new THREE.Vector3(0, 1, 0), bench.rotation.y).add(bench.position),
    where: 'bench',
  }));
  const ground = Array.from({ length: 9 }, () => {
    const r = 0.15 + random() * 0.55;
    const a = random() * Math.PI * 2;
    return { at: new THREE.Vector3(feederAt.x + Math.cos(a) * r, 0, feederAt.z + Math.sin(a) * r), where: 'ground' };
  });
  const birds = [
    { kind: 'greatTit', spots: [...tray, ...ground] },
    { kind: 'sparrow', spots: [...tray, ...ground, ...benchTop] },
    { kind: 'sparrowFemale', spots: [...tray, ...ground] },
    { kind: 'robin', spots: ground },
  ].map(({ kind, spots }, n) => {
    const model = createGardenBird(kind);
    group.add(model.bird);
    return { ...model, kind, spots, spot: null, move: null, rest: 1 + n * 0.7, yaw: random() * 6, nextPeck: 1, peck: 0, nextLook: 1, headYaw: 0, flick: 0 };
  });
  const taken = new Set();
  const place = (b, spot) => {
    b.bird.position.copy(spot.at).add(new THREE.Vector3(0, SMALL_BIRD_STAND, 0));
  };
  for (const b of birds) {
    const spot = b.spots.find((s) => !taken.has(s));
    taken.add(spot);
    b.spot = spot;
    place(b, spot);
  }
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  group.traverse((o) => {
    o.raycast = () => {};
  });
  return {
    group,
    update(dt, time, night) {
      for (const b of birds) {
        b.bird.visible = night < 0.5;
        if (b.move) {
          //flying or hopping along an arc to the next spot
          const m = b.move;
          m.t = Math.min(1, m.t + dt / m.duration);
          const e = m.hop ? m.t : THREE.MathUtils.smoothstep(m.t, 0, 1);
          from.copy(m.from.at);
          to.copy(m.to.at);
          b.bird.position.lerpVectors(from, to, e);
          b.bird.position.y += SMALL_BIRD_STAND + Math.sin(Math.PI * m.t) * m.height;
          b.bird.rotation.set(0, b.yaw, 0);
          b.body.rotation.x = m.hop ? 0.25 : -0.1;
          b.legs.rotation.x = m.hop ? 0 : 1.2;
          b.folded.visible = m.hop;
          for (const { wing, side } of b.wings) {
            wing.visible = !m.hop;
            wing.rotation.set(0, -side * 0.25, side * Math.sin(time * 40) * 0.9);
          }
          if (m.t >= 1) {
            b.move = null;
            b.rest = b.spot.where === 'ground' ? 1 + random() * 3 : 2 + random() * 5;
          }
          continue;
        }
        //sitting: pecks at the seeds, looks around, the robin bobs and flicks its wings
        b.rest -= dt;
        b.nextPeck -= dt;
        if (b.nextPeck < 0) {
          b.nextPeck = 0.4 + random() * 1.4;
          b.peck = 1;
        }
        b.peck = Math.max(0, b.peck - dt / 0.25);
        b.nextLook -= dt;
        if (b.nextLook < 0) {
          b.nextLook = 0.5 + random() * 1.5;
          b.headYaw = (random() - 0.5) * 1.6;
        }
        const peck = Math.sin(b.peck * Math.PI);
        b.bird.rotation.set(0, b.yaw, 0);
        b.body.rotation.x = 0.25 - peck * 0.9;
        b.head.rotation.set(-0.2, b.headYaw * (1 - peck), 0);
        b.legs.rotation.x = 0;
        b.tail.rotation.x = 0.25 - (b.kind === 'robin' ? Math.max(0, Math.sin(time * 2.2)) ** 8 * 0.5 : 0);
        b.folded.visible = true;
        for (const { wing } of b.wings) {
          wing.visible = false;
        }
        b.body.scale.set(1, 1 + Math.sin(time * 6 + b.yaw) * 0.03, 1);
        if (b.rest > 0) {
          continue;
        }
        //off to a free spot; on the ground mostly a short hop to a spot close by
        const free = b.spots.filter((s) => !taken.has(s));
        if (!free.length) {
          b.rest = 1;
          continue;
        }
        const near = b.spot.where === 'ground' ? free.filter((s) => s.where === 'ground' && s.at.distanceTo(b.spot.at) < 0.5) : [];
        const next = near.length && random() < 0.7 ? near[Math.floor(random() * near.length)] : free[Math.floor(random() * free.length)];
        const distance = next.at.distanceTo(b.spot.at);
        const hop = next.where === 'ground' && b.spot.where === 'ground' && distance < 0.5;
        taken.delete(b.spot);
        taken.add(next);
        b.move = { from: b.spot, to: next, t: 0, hop, height: hop ? 0.05 : 0.15 + distance * 0.25, duration: hop ? 0.22 + distance * 0.4 : 0.4 + distance * 0.35 };
        b.yaw = Math.atan2(-(next.at.x - b.spot.at.x), -(next.at.z - b.spot.at.z));
        b.spot = next;
      }
    },
  };
}

export function createScenery(scene) {
  //clouds of an overcast day are grey, not white
  const cloudDay = WEATHER.overcast ? new THREE.Color('#c9cfd6') : CLOUD_DAY;
  //a rebuilt scene starts with its own clouds
  cloudMaterials.length = 0;
  snowMaterials.length = 0;
  if (snowy()) {
    trackSnow(toon(SNOW_WHITE), SNOW_WHITE);
    trackSnow(toon('#e6ebf0'), '#e6ebf0');
  }
  const lights = {};
  scene.add(createFence());

  //sidewalk in front of the wall
  scene.add(createPath());
  if (snowy()) {
    scene.add(createPathSnowHeaps());
  }
  if (isAutumn()) {
    scene.add(createPathLeaves());
  }
  scene.add(createMeadow());
  scene.add(createGardenMeadow());
  const landscape = createLandscape();
  scene.add(landscape.group);
  scene.add(createMetalFence());
  scene.add(createThujas([BOUNDARY_X - 0.42, BOUNDARY_FROM], [BOUNDARY_X - 0.42, BOUNDARY_TO], 1717));
  //and a second row running off to the right from behind the side fence
  scene.add(createThujas([CORNER_X + 0.5, HOUSE_FRONT_Z - 0.6], [32, HOUSE_FRONT_Z - 0.6], 1818));
  scene.add(createHouseStrip());

  //standing plants keep clear of the paved path
  const pathSamples = new THREE.CatmullRomCurve3(PATH_POINTS).getSpacedPoints(120);
  const isFree = (x, z) => pathSamples.every((p) => Math.hypot(p.x - x, p.z - z) > PATH_WIDTH / 2 + 0.12);
  //weeping japanese maple in the lawn, in front of the kitchen window
  const maple = new THREE.Vector3(2.65, 0, -3.4);
  //weeping willow left of the house, with the bench in front of its trunk
  const willow = new THREE.Vector3(-4.1, 0, -5.4);
  const benchSpot = new THREE.Vector3(willow.x + 0.05, 0, willow.z + 0.42);
  const bench = createBench();
  bench.position.copy(benchSpot);
  bench.rotation.y = 0.12;
  scene.add(bench);
  //garden lawn grass stays off the path, the pavers around the house, the porch and the gravel under the maple
  const inBox = (x, z, x0, x1, zMax) => x > x0 && x < x1 && z < zMax;
  const gardenFree = (x, z) => isFree(x, z)
    && !inBox(x, z, -1.4, 1.25, -5.0)
    && !inBox(x, z, 0.9, 2.55, -5.45)
    && !inBox(x, z, 2.2, CORNER_X, -6.2)
    && Math.hypot(x - maple.x, z - maple.z) > 0.66
    && Math.hypot(x - willow.x, z - willow.z) > 0.22
    //under the willow the lawn is thin and worn, only every few spots get a tuft
    && (Math.hypot(x - willow.x, z - willow.z) > 1.3 || Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5) % 1 < 0.25)
    && !(Math.abs(x - benchSpot.x) < 0.42 && Math.abs(z - benchSpot.z) < 0.18)
    //not inside the summer paddling pool
    && !(SEASON === 'sommer' && Math.hypot(x + 3.9, z + 2.3) < 0.62)
    //not inside the house, and not on the wall under the fence
    && !(x > -1.4 && z < HOUSE_FRONT_Z + 0.05)
    && !inBox(x, z, -1.65, -1.3, -5.0)
    && !(x > LAMP_PILLAR_X - 0.3 && x < CORNER_X + 0.3 && Math.abs(z) < WALL_DEPTH / 2 + 0.12)
    //not on the side fence
    && !(Math.abs(x - CORNER_X) < 0.15 && z < 0.3);
  const nature = createNature({
    isFree,
    fence: { from: LAMP_PILLAR_X - 0.1, to: CORNER_X + 0.1, front: WALL_DEPTH / 2 + 0.04 },
    //also left of the house, around the willow and out past the end of the fence
    //sparser lawn further out on both sides, so it never ends in view on wide screens
    garden: {
      isFree: gardenFree, x: [BOUNDARY_X + 0.08, 9], outer: [-22, 32], z: [-9.5, 3.2],
      fence: { x: BOUNDARY_X, from: BOUNDARY_FROM, to: BOUNDARY_TO },
      hedge: { z: HOUSE_FRONT_Z - 0.6, from: CORNER_X + 0.5 },
    },
    nightTint: MEADOW_NIGHT_TINT,
    maple: { position: maple },
    willow: { position: willow },
  });
  scene.add(nature.group);
  //in winter a bird feeder stands in front of the willow
  const feeder = snowy() ? createWinterFeeder(willow, bench) : null;
  if (snowy()) {
    scene.add(createSnowTracks(new THREE.Vector3(willow.x + 0.35, 0, willow.z + 2.1), new THREE.Vector3(BOUNDARY_X + 0.55, 0, willow.z + 0.42)));
  }
  if (feeder) {
    scene.add(feeder.group);
  }

  //round globe light on the left pillar, frosted by day and glowing at night
  const globe = new THREE.MeshToonMaterial({ color: '#f4f1e8', gradientMap: toonGradient, emissive: '#ffcf86', emissiveIntensity: 0 });
  const pillarLamp = new THREE.Group();
  pillarLamp.position.set(LAMP_PILLAR_X, 1.29, 0);
  pillarLamp.add(part(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 16), '#3a3d44', { pos: [0, 0.04, 0] }));
  const globeBall = part(new THREE.SphereGeometry(0.17, 24, 16), '#f4f1e8', { pos: [0, 0.24, 0], material: globe, edges: false });
  pillarLamp.add(globeBall);
  const pillarLight = new THREE.PointLight('#ffc773', 0, 4.5, 1.6);
  pillarLight.position.set(0, 0.24, 0);
  pillarLamp.add(pillarLight);
  scene.add(pillarLamp);
  lights.globe = globe;
  lights.pillarLight = pillarLight;
  //a click on the glass ball switches the lamp off and on again
  lights.globeLamp = globeBall.children[0];
  lights.globeOn = true;

  //house set back and scaled down a little, so cats and house both fit into the view
  const house = createHouse(lights);
  house.scale.setScalar(0.5);
  house.position.set(1.2, 0, -6.5);
  scene.add(house);
  if (lights.tree) {
    //the tree only shows inside the window frame
    house.updateMatrixWorld(true);
    const { x, y, w, h } = lights.tree.window;
    const planes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), -(x - w / 2)),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), x + w / 2),
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -(y - h / 2)),
      new THREE.Plane(new THREE.Vector3(0, -1, 0), y + h / 2),
    ].map((plane) => plane.applyMatrix4(house.matrixWorld));
    for (const material of lights.tree.materials) {
      material.clippingPlanes = planes;
    }
  }

  const sky = createClouds();
  scene.add(sky.group);
  const blackbird = createBlackbird();
  scene.add(blackbird.bird);
  //in spring the blackbird has a nest low in the thujas on the left and carries nesting material to it
  const nest = SEASON === 'fruehling' ? createBlackbirdNest(new THREE.Vector3(BOUNDARY_X - 0.22, 1.6, -3.0)) : null;
  if (nest) {
    scene.add(nest.group);
    blackbird.nest = { ...nest, ground: new THREE.Vector3(-3.5, 0.075, -2.2) };
  }
  //in autumn and winter the heating smokes at night
  const smoke = createSmoke(new THREE.Vector3(PERCH.x, PERCH.y - 0.06, PERCH.z));
  scene.add(smoke.group);
  const precipitation = WEATHER.rain ? createPrecipitation(WEATHER.snow ? 'snow' : 'rain', WEATHER.april) : null;
  //after an april shower a rainbow stands over the fields for a while
  const rainbow = WEATHER.april ? createRainbow() : null;
  if (rainbow) {
    scene.add(rainbow.object);
  }
  if (precipitation) {
    scene.add(precipitation.object);
  }
  //after rain puddles stand on the path and in hollows of the lawn
  const pathCurve = new THREE.CatmullRomCurve3(PATH_POINTS);
  const puddles = precipitation && !snowy()
    ? createPuddles([
      [...pathCurve.getPoint(0.2).toArray().filter((_, i) => i !== 1), 0.32, 0.2],
      [...pathCurve.getPoint(0.33).toArray().filter((_, i) => i !== 1), 0.22, 0.15],
      [0.9, -2.2, 0.4, 0.22],
      [-3.0, -3.9, 0.3, 0.18],
    ], precipitation)
    : null;
  if (puddles) {
    scene.add(puddles.object);
  }
  const heating = isHeatingSeason();
  let nightAmount = 0;
  let smokeLevel = 0;
  let elapsed = 0;

  return {
    //k: 0 = day, 1 = night
    apply(k) {
      inkLine.color.lerpColors(INK_DAY, INK_NIGHT, k);
      //darkens the painted meadow at night like the lawn behind the fence
      meadowMaterial.color.lerpColors(CLOUD_DAY, MEADOW_NIGHT_TINT, k);
      nature.apply(k);
      for (const material of landscape.materials) {
        material.color.lerpColors(CLOUD_DAY, RIDGE_NIGHT, k);
      }
      nightAmount = k;
      precipitation?.apply(k);
      for (const material of cloudMaterials) {
        material.color.lerpColors(cloudDay, CLOUD_NIGHT, k);
        material.opacity = THREE.MathUtils.lerp(CLOUD_OPACITY_DAY, CLOUD_OPACITY_NIGHT, k);
      }
      //over christmas all the ordinary lights are turned down, so the colourful decoration stands out
      const houseLight = lights.christmas ? 0.3 : 1;
      for (const glass of lights.windows) {
        glass.emissiveIntensity = k * 1.4 * houseLight;
      }
      lights.skylight.emissiveIntensity = k * 0.3 * houseLight;
      lights.led.color.setRGB(k * 1.0 * houseLight, k * 0.78 * houseLight, k * 0.45 * houseLight);
      lights.lamp.intensity = k * 1.6 * houseLight;
      const globeLight = lights.globeOn ? houseLight : 0;
      lights.globe.emissiveIntensity = k * 1.0 * globeLight;
      lights.pillarLight.intensity = k * 1.3 * globeLight;
      lights.christmas?.apply(k);
      for (const material of snowMaterials) {
        material.color.lerpColors(material.userData.day, SNOW_NIGHT, k * 0.75);
      }
      if (lights.tree) {
        lights.tree.bulbs.apply(k);
        lights.kitchenGlass.emissiveIntensity = k * 0.1;
      }
    },
    //kitchen shutter goes down for the night and up for the day
    setNight(night, instant = false) {
      const shutter = lights.shutter;
      shutter.target = night ? 1 : shutter.open;
      //the blackbird flies off when it gets dark and comes back in the morning
      blackbird.night = night;
      blackbird.target = night ? 1 : 0;
      if (instant) {
        blackbird.progress = blackbird.target;
        blackbird.errand = null;
        blackbird.stalk.visible = false;
        blackbird.bird.scale.setScalar(0.2);
      }
      if (instant) {
        shutter.current = shutter.target;
      }
      placeShutter(shutter);
    },
    hitsGlobe(raycaster) {
      return raycaster.intersectObject(lights.globeLamp, false).length > 0;
    },
    toggleGlobe() {
      lights.globeOn = !lights.globeOn;
      this.apply(nightAmount);
    },
    toggleShutter() {
      const shutter = lights.shutter;
      shutter.target = shutter.target > 0.6 ? shutter.open : 1;
    },
    hitsGnome: (raycaster) => nature.hitsGnome(raycaster),
    hitsEgg: (raycaster) => nature.hitsEgg(raycaster),
    scareGnome: () => nature.scareGnome(),
    hitsBird(raycaster) {
      return blackbird.bird.visible && raycaster.intersectObject(blackbird.bird, true).length > 0;
    },
    scareBird() {
      if (!blackbird.night && blackbird.target === 0 && !blackbird.errand) {
        blackbird.target = 1;
        blackbird.returnIn = BIRD_RETURN_SECONDS;
      }
    },
    hitsShutter(raycaster) {
      return raycaster.intersectObjects(lights.shutterTargets, true).length > 0;
    },
    update(dt) {
      elapsed += dt;
      for (const cloud of sky.clouds) {
        cloud.position.x += dt * CLOUD_SPEED;
        if (cloud.position.x > CLOUD_SPAN / 2) {
          cloud.position.x -= CLOUD_SPAN;
        }
      }
      updateBlackbird(blackbird, dt, elapsed);
      nest?.update(elapsed);
      feeder?.update(dt, elapsed, nightAmount);
      //the mistletoe swings gently on its ribbon
      if (lights.mistletoe) {
        lights.mistletoe.rotation.z = Math.sin(elapsed * 0.7) * 0.03;
        lights.mistletoe.rotation.x = Math.sin(elapsed * 0.5 + 1) * 0.02;
      }
      thujaWind.value = elapsed;
      //the smoke only starts once the blackbird has left the chimney, and fades in slowly
      const smokeTarget = heating && blackbird.progress >= 1 ? nightAmount : 0;
      smokeLevel += THREE.MathUtils.clamp(smokeTarget - smokeLevel, -dt * 0.5, dt * 0.25);
      smoke.update(dt, smokeLevel);
      precipitation?.update(dt, elapsed);
      puddles?.update(dt, elapsed);
      rainbow?.update(dt, precipitation, nightAmount);
      nature.update(dt, elapsed);
      const shutter = lights.shutter;
      if (shutter.current !== shutter.target) {
        const step = dt * SHUTTER_SPEED;
        const diff = shutter.target - shutter.current;
        shutter.current = Math.abs(diff) < step ? shutter.target : shutter.current + Math.sign(diff) * step;
        placeShutter(shutter);
      }
    },
  };
}
