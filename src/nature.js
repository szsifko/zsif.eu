import * as THREE from 'three';
import { toonGradient } from './cats.js';
import { isAutumn, isChristmas, isLateAutumn, isSpring, SEASON, WEATHER } from './season.js';
import { FESTIVE_COLORS, createGlowTexture as createWhiteGlowTexture } from './festive.js';
import { seasonGreen } from './palette.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

//living meadow: painted plants standing upright and swaying in the wind,
//butterflies and bees by day, fireflies by night

const windTime = { value: 0 };

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

//---------- painted plants ----------

const CELL = 256;
const ATLAS_COLUMNS = 4;
const ATLAS_ROWS = 3;
const PLANTS = ['grass', 'tallGrass', 'daisy', 'poppy', 'dandelion', 'puffball', 'buttercup', 'cornflower', 'tulip', 'daffodil', 'crocus'];

function blade(ctx, x, bottom, height, lean, width, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, bottom);
  ctx.quadraticCurveTo(x + lean * 0.3 - width / 4, bottom - height * 0.6, x + lean, bottom - height);
  ctx.quadraticCurveTo(x + lean * 0.3 + width / 4, bottom - height * 0.6, x + width / 2, bottom);
  ctx.closePath();
  ctx.fill();
}

function grassClump(ctx, ox, oy, random, tall) {
  const greens = ['#4f7432', '#5e843a', '#6c9443', '#7ea34f', '#93b85e'].map(seasonGreen);
  const count = tall ? 16 : 12;
  for (let i = 0; i < count; i++) {
    const x = ox + CELL / 2 + (random() - 0.5) * CELL * 0.55;
    const h = CELL * (tall ? 0.6 + random() * 0.35 : 0.35 + random() * 0.3);
    blade(ctx, x, oy + CELL, h, (random() - 0.5) * CELL * 0.35, 7 + random() * 5, greens[Math.floor(random() * greens.length)]);
  }
}

//stem with a leaf or two, returns the top point for the flower head
function stem(ctx, ox, oy, random, height) {
  const x = ox + CELL / 2;
  const bottom = oy + CELL;
  const top = bottom - height;
  const lean = (random() - 0.5) * 30;
  ctx.strokeStyle = '#4f7a34';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.quadraticCurveTo(x + lean * 0.2, bottom - height * 0.5, x + lean, top);
  ctx.stroke();
  ctx.fillStyle = '#5b8a3c';
  for (const side of [-1, 1]) {
    const ly = bottom - height * (0.3 + random() * 0.2);
    ctx.beginPath();
    ctx.ellipse(x + side * 16, ly, 18, 6, side * -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  //some grass at the foot so the stem does not stand alone
  for (let i = 0; i < 5; i++) {
    blade(ctx, x + (random() - 0.5) * 60, bottom, 40 + random() * 40, (random() - 0.5) * 30, 7, i % 2 ? '#5e843a' : '#7ea34f');
  }
  return [x + lean, top];
}

//spring bulbs: long broad leaves from the ground instead of a leafy stem
function bulbLeaves(ctx, x, bottom, height, random) {
  ctx.fillStyle = '#4f8a3a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x, bottom);
    ctx.quadraticCurveTo(x + side * 34, bottom - height * 0.4, x + side * (14 + random() * 14), bottom - height);
    ctx.quadraticCurveTo(x + side * 10, bottom - height * 0.4, x + side * 2, bottom);
    ctx.fill();
  }
}

function drawSpringBulb(ctx, kind, ox, oy, random) {
  const x = ox + CELL / 2;
  const bottom = oy + CELL;
  if (kind === 'crocus') {
    //low goblet of violet or white petals right above the ground
    bulbLeaves(ctx, x, bottom, 70, random);
    const y = bottom - 70;
    ctx.fillStyle = '#d8d0b8';
    ctx.fillRect(x - 3, y, 6, 70);
    for (const [dx, color] of [[-14, '#8a5cc8'], [14, '#8a5cc8'], [0, '#a678e0']]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x + dx, y - 22, 13, 30, dx * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2b41c';
    ctx.fillRect(x - 3, y - 26, 6, 14);
    return;
  }
  const height = CELL * (0.6 + random() * 0.15);
  const top = bottom - height;
  bulbLeaves(ctx, x, bottom, height * 0.6, random);
  ctx.strokeStyle = '#4f7a34';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.lineTo(x, top + 10);
  ctx.stroke();
  if (kind === 'tulip') {
    //cup of three overlapping petals, red with a darker middle
    const colors = ['#d8263a', '#ec3c4a', '#b81c30'];
    for (const [dx, i] of [[-16, 0], [16, 0], [0, 1]]) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.moveTo(x + dx - 18, top - 4);
      ctx.quadraticCurveTo(x + dx - 20, top + 34, x + dx, top + 36);
      ctx.quadraticCurveTo(x + dx + 20, top + 34, x + dx + 18, top - 4);
      ctx.lineTo(x + dx + 8, top + 6);
      ctx.lineTo(x + dx, top - 12);
      ctx.lineTo(x + dx - 8, top + 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = colors[2];
    ctx.fillRect(x - 2, top + 8, 4, 24);
  } else {
    //daffodil: six pale yellow petals round an orange yellow trumpet
    ctx.fillStyle = '#f6e27a';
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 18, top + 10 + Math.sin(a) * 16, 16, 9, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2a51c';
    ctx.beginPath();
    ctx.ellipse(x, top + 10, 12, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9840f';
    ctx.beginPath();
    ctx.ellipse(x, top + 10, 6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlant(ctx, kind, ox, oy, random) {
  if (kind === 'grass' || kind === 'tallGrass') {
    grassClump(ctx, ox, oy, random, kind === 'tallGrass');
    return;
  }
  if (kind === 'tulip' || kind === 'daffodil' || kind === 'crocus') {
    drawSpringBulb(ctx, kind, ox, oy, random);
    return;
  }
  const [x, y] = stem(ctx, ox, oy, random, CELL * (0.55 + random() * 0.25));
  if (kind === 'daisy') {
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 18, y + Math.sin(a) * 18, 16, 6, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c12e';
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'poppy') {
    //cup shaped red flower seen from the side
    ctx.fillStyle = '#d8332a';
    ctx.beginPath();
    ctx.ellipse(x - 14, y - 6, 20, 26, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 14, y - 6, 20, 26, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ec4a3d';
    ctx.beginPath();
    ctx.ellipse(x, y - 12, 18, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1d22';
    ctx.beginPath();
    ctx.ellipse(x, y - 30, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'dandelion') {
    for (const [r, color] of [[26, '#f0b51b'], [19, '#f7c92a'], [11, '#fbdc4a']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8);
        ctx.stroke();
      }
    }
  } else if (kind === 'puffball') {
    //dandelion clock: white fluffy ball of seeds
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 30, y + Math.sin(a) * 30, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c9c2a8';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'buttercup') {
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
      ctx.fillStyle = '#f7cf1f';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 12, y + Math.sin(a) * 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 220, 0.8)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 14 - 4, y + Math.sin(a) * 14 - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c98a12';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cornflower') {
    //spiky blue ray florets
    ctx.fillStyle = '#4f7fe0';
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a - 0.18) * 26, y + Math.sin(a - 0.18) * 26);
      ctx.lineTo(x + Math.cos(a) * 32, y + Math.sin(a) * 32);
      ctx.lineTo(x + Math.cos(a + 0.18) * 26, y + Math.sin(a + 0.18) * 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#2f4fa8';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function createPlantAtlas() {
  const random = seeded(31);
  const canvas = document.createElement('canvas');
  canvas.width = CELL * ATLAS_COLUMNS;
  canvas.height = CELL * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  PLANTS.forEach((kind, i) => {
    drawPlant(ctx, kind, (i % ATLAS_COLUMNS) * CELL, Math.floor(i / ATLAS_COLUMNS) * CELL, random);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//card standing on its bottom edge, uv limited to one atlas cell
function plantCard(index) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const uv = geo.attributes.uv;
  const u0 = (index % ATLAS_COLUMNS) / ATLAS_COLUMNS;
  //canvas row 0 is at the top of the texture
  const v0 = 1 - (Math.floor(index / ATLAS_COLUMNS) + 1) / ATLAS_ROWS;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) / ATLAS_COLUMNS, v0 + uv.getY(i) / ATLAS_ROWS);
  }
  return geo;
}

function createPlantMaterial(atlas) {
  const material = new THREE.MeshToonMaterial({ map: atlas, gradientMap: toonGradient, alphaTest: 0.5, side: THREE.DoubleSide });
  //the top of each card sways in the wind, every plant a little out of step
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 plantRoot = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float gust = sin(windTime * 1.3 + plantRoot.x * 0.9 + plantRoot.z * 0.5) * 0.09
          + sin(windTime * 2.9 + plantRoot.x * 3.7) * 0.03;
        transformed.x += gust * position.y * position.y;`,
      );
  };
  return material;
}

function createPlants(isFree, fence, garden) {
  const group = new THREE.Group();
  const random = seeded(2024);
  const material = createPlantMaterial(createPlantAtlas());
  //placements per plant kind: [x, z, width, height, turn]
  const placements = PLANTS.map(() => []);
  const add = (kind, x, z, height) => {
    //under the winter snow the short lawn vanishes, only some of the longer stalks stick out
    if (SEASON === 'winter' && random() > (height < 0.2 ? 0.02 : 0.4)) {
      return;
    }
    const i = PLANTS.indexOf(kind);
    const width = kind.endsWith('rass') ? height * 1.3 : height * 0.75;
    placements[i].push([x, z, width, height, (random() - 0.5) * 0.7]);
  };
  //spring bulbs, daisies and dandelions in spring, poppies and cornflowers in summer
  const flowerKinds = SEASON === 'fruehling'
    ? ['tulip', 'daffodil', 'crocus', 'crocus', 'daisy', 'dandelion']
    : SEASON === 'sommer'
      ? ['poppy', 'poppy', 'cornflower', 'cornflower', 'daisy', 'buttercup']
      : ['daisy', 'daisy', 'poppy', 'dandelion', 'buttercup', 'buttercup', 'cornflower'];
  //no flowers in winter
  const winter = SEASON === 'winter';

  //dense hem of tall grass at the foot of the wall, a flower here and there
  for (let x = fence.from; x < fence.to; x += 0.09) {
    const px = x + (random() - 0.5) * 0.08;
    const pz = fence.front + 0.03 + random() * 0.25;
    if (!isFree(px, pz)) {
      continue;
    }
    add(random() < 0.6 ? 'tallGrass' : 'grass', px, pz, 0.32 + random() * 0.22);
    if (random() < 0.18 && !winter) {
      add(flowerKinds[Math.floor(random() * flowerKinds.length)], px + 0.04, pz + 0.05, 0.38 + random() * 0.2);
    }
  }

  //scattered over the meadow, denser close to the fence
  for (let i = 0; i < 700; i++) {
    const x = (random() - 0.5) * 26;
    const z = fence.front + 0.3 + random() ** 1.7 * 15;
    if (!isFree(x, z)) {
      continue;
    }
    if (random() < 0.62 || winter) {
      add(random() < 0.4 ? 'tallGrass' : 'grass', x, z, 0.22 + random() * 0.22);
    } else {
      add(flowerKinds[Math.floor(random() * flowerKinds.length)], x, z, 0.3 + random() * 0.22);
    }
  }

  //short lawn grass in the garden behind the fence, no flowers
  for (let i = 0; i < 34000; i++) {
    const x = garden.x[0] + random() * (garden.x[1] - garden.x[0]);
    const z = garden.z[0] + random() * (garden.z[1] - garden.z[0]);
    if (garden.isFree(x, z)) {
      add('grass', x, z, 0.1 + random() * 0.08);
    }
  }
  //and on to the front, right up to the viewer; a little sparser there since every tuft looks bigger
  for (let i = 0; i < 14000; i++) {
    const x = -8 + random() * 18;
    const z = garden.z[1] + random() * 6.5;
    if (garden.isFree(x, z)) {
      add('grass', x, z, 0.11 + random() * 0.1);
    }
  }
  if (SEASON === 'fruehling') {
    //a band of tulips, daffodils and crocuses along the pavers in front of the house
    for (let i = 0; i < 260; i++) {
      const x = -1.0 + random() * 5.2;
      const z = -4.9 + random() * 0.3;
      if (garden.isFree(x, z)) {
        const kind = ['tulip', 'daffodil', 'crocus', 'tulip'][Math.floor(random() * 4)];
        add(kind, x, z, kind === 'crocus' ? 0.12 + random() * 0.05 : 0.24 + random() * 0.1);
      }
    }
    //daisies and dandelions dotted over the lawn
    for (let i = 0; i < 1400; i++) {
      const x = garden.x[0] + random() * (garden.x[1] - garden.x[0]);
      const z = garden.z[0] + random() * (garden.z[1] - garden.z[0]);
      if (garden.isFree(x, z)) {
        add(random() < 0.6 ? 'daisy' : 'dandelion', x, z, 0.1 + random() * 0.06);
      }
    }
  }
  //taller grass growing under and along the metal fence on the left, lower towards the garden side
  for (let z = garden.fence.to; z < garden.fence.from; z += 0.035) {
    const x = garden.fence.x - 0.35 + random() * 0.47;
    if (isFree(x, z)) {
      add(random() < 0.6 ? 'tallGrass' : 'grass', x, z, (x < garden.fence.x ? 0.24 : 0.17) + random() * 0.16);
    }
  }
  //the same along the foot of the thuja row on the right
  for (let x = garden.hedge.from; x < 18; x += 0.035) {
    const z = garden.hedge.z + 0.07 + random() * 0.47;
    if (isFree(x, z)) {
      add(random() < 0.6 ? 'tallGrass' : 'grass', x, z, (z < garden.hedge.z + 0.42 ? 0.24 : 0.17) + random() * 0.16);
    }
  }
  //and a strip of long, unmown grass at the back of the garden behind the willow, where the land falls away
  for (let i = 0; i < 1800; i++) {
    const x = garden.fence.x + 0.1 + random() * 4.9;
    const z = -10 + random() ** 1.5 * 1.3;
    if (isFree(x, z)) {
      add(random() < 0.7 ? 'tallGrass' : 'grass', x, z, 0.24 + random() * 0.2);
    }
  }
  //further out to the sides sparser but a little taller tufts, fading out over a few metres
  for (let i = 0; i < 120000; i++) {
    const x = garden.outer[0] + random() * (garden.outer[1] - garden.outer[0]);
    const z = garden.z[0] + random() * (garden.z[1] - garden.z[0]);
    const away = Math.min(1, Math.max(garden.x[0] - x, x - garden.x[1]) / 5);
    if (away <= 0 || random() < away * 0.4 || !garden.isFree(x, z)) {
      continue;
    }
    add('grass', x, z, (0.1 + random() * 0.08) * (1 + away * 0.35));
  }

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  placements.forEach((list, i) => {
    if (!list.length) {
      return;
    }
    const mesh = new THREE.InstancedMesh(plantCard(i), material, list.length);
    list.forEach(([x, z, w, h, turn], n) => {
      quaternion.setFromAxisAngle(up, turn);
      matrix.compose(new THREE.Vector3(x, 0, z), quaternion, new THREE.Vector3(w, h, 1));
      mesh.setMatrixAt(n, matrix);
    });
    mesh.receiveShadow = true;
    //cards are tiny and many; picking them is never needed
    mesh.raycast = () => {};
    group.add(mesh);
  });
  return group;
}

//---------- butterflies and bees ----------

const BUTTERFLY_PATTERNS = [
  ['#f28a1e', '#1d1a1a', '#ffffff'],
  ['#5aa0f0', '#1f2a4a', '#e6f0ff'],
  ['#f6e05a', '#3a3320', '#ffffff'],
  ['#ffffff', '#3a3a3a', '#f2b234'],
  ['#e65c8a', '#3a1626', '#ffd9e6'],
];

function createWingTexture([base, edge, dot]) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  //upper wing (front) and lower wing (back), hinge on the left edge
  ctx.fillStyle = edge;
  ctx.beginPath();
  ctx.ellipse(56, 44, 54, 40, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(42, 94, 38, 30, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.ellipse(52, 46, 44, 31, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(40, 92, 29, 22, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = dot;
  for (const [x, y, r] of [[86, 30, 6], [74, 52, 5], [52, 100, 5], [96, 46, 4]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createButterfly(pattern, random) {
  const root = new THREE.Group();
  const wingMaterial = new THREE.MeshToonMaterial({ map: createWingTexture(pattern), gradientMap: toonGradient, alphaTest: 0.5, side: THREE.DoubleSide });
  const wings = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), wingMaterial);
    //lies flat, hinge along the body, front wing towards -z
    wing.geometry.rotateX(-Math.PI / 2);
    wing.geometry.translate(0.065, 0, 0);
    wing.scale.x = side;
    hinge.add(wing);
    root.add(hinge);
    wings.push({ hinge, side });
  }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.07, 4, 6), new THREE.MeshToonMaterial({ color: '#2a2422', gradientMap: toonGradient }));
  body.rotation.x = Math.PI / 2;
  root.add(body);
  root.raycast = () => {};
  return {
    root,
    wings,
    flap: random() * 10,
    target: new THREE.Vector3(),
    retarget: 0,
    speed: 0.45 + random() * 0.3,
  };
}

function createBee(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#2a2018' : '#f2c12e';
    ctx.fillRect(i * 8, 0, 8, 16);
  }
  const stripes = new THREE.CanvasTexture(canvas);
  stripes.colorSpace = THREE.SRGBColorSpace;
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshToonMaterial({ map: stripes, gradientMap: toonGradient }));
  body.scale.set(0.8, 0.8, 1.4);
  body.rotation.y = Math.PI / 2;
  root.add(body);
  const wingMaterial = new THREE.MeshBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const wings = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.y = 0.02;
    const wing = new THREE.Mesh(new THREE.CircleGeometry(0.03, 10), wingMaterial);
    wing.geometry.rotateX(-Math.PI / 2);
    wing.geometry.translate(0.03, 0, 0.01);
    wing.scale.x = side;
    hinge.add(wing);
    root.add(hinge);
    wings.push({ hinge, side });
  }
  root.raycast = () => {};
  return { root, wings, flap: random() * 10, target: new THREE.Vector3(), retarget: 0, speed: 0.7, bee: true };
}

const heading = new THREE.Vector3();

function flyTowards(flyer, dt, time, area, random) {
  flyer.retarget -= dt;
  if (flyer.retarget <= 0 || flyer.root.position.distanceTo(flyer.target) < 0.1) {
    flyer.retarget = 1.5 + random() * 3;
    flyer.target.set(
      area.x[0] + random() * (area.x[1] - area.x[0]),
      area.y[0] + random() * (area.y[1] - area.y[0]),
      area.z[0] + random() * (area.z[1] - area.z[0]),
    );
  }
  heading.subVectors(flyer.target, flyer.root.position);
  const distance = heading.length();
  if (distance > 0.001) {
    heading.multiplyScalar(Math.min(1, (flyer.speed * dt) / distance));
    flyer.root.position.add(heading);
    flyer.root.rotation.y = Math.atan2(-(flyer.target.x - flyer.root.position.x), -(flyer.target.z - flyer.root.position.z));
  }
  //fluttering up and down, bees buzz in little zigzags
  const wobble = flyer.bee ? Math.sin(time * 9 + flyer.flap) * 0.004 : Math.sin(time * 4 + flyer.flap) * 0.006;
  flyer.root.position.y += wobble;
  const beat = flyer.bee ? Math.sin(time * 60 + flyer.flap) * 0.7 : Math.sin(time * 14 + flyer.flap) * 1.1;
  for (const { hinge, side } of flyer.wings) {
    hinge.rotation.z = side * beat;
  }
}

//---------- fireflies ----------

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 255, 200, 1)');
  g.addColorStop(0.25, 'rgba(225, 255, 120, 0.8)');
  g.addColorStop(1, 'rgba(160, 255, 80, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function createFireflies(random, count) {
  const texture = createGlowTexture();
  const flies = [];
  for (let i = 0; i < count; i++) {
    const material = new THREE.SpriteMaterial({ map: texture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    const sprite = new THREE.Sprite(material);
    sprite.scale.setScalar(0.22);
    sprite.raycast = () => {};
    flies.push({
      sprite,
      home: new THREE.Vector3((random() - 0.5) * 12, 0.25 + random() * 1.1, 0.5 + random() * 5),
      phase: random() * 10,
      blink: 0.6 + random() * 0.8,
    });
  }
  return flies;
}

//---------- weeping japanese maple ----------

const MAPLE_INK = new THREE.MeshBasicMaterial({ color: '#1b1a20', side: THREE.BackSide });

//toon part with an inverted hull outline like the cats
function inked(geo, material, outline = 1.035) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const hull = new THREE.Mesh(geo, MAPLE_INK);
  hull.scale.setScalar(outline);
  group.add(mesh, hull);
  group.traverse((o) => {
    o.raycast = () => {};
  });
  return group;
}

//leaf colours of the japanese maple, dark to light: fresh green in spring, deeper green in summer,
//glowing red only in autumn, a few dry brown leaves left in winter
const MAPLE_COLORS = {
  fruehling: ['#3f5f24', '#4c6f2a', '#5b8231', '#6c9539', '#7fa843', '#93ba4f', '#a8c95e'],
  sommer: ['#2c4520', '#365327', '#41622d', '#4f7234', '#5e833c', '#6f9445', '#82a650'],
  herbst: ['#3d0f1b', '#4f1424', '#621a2d', '#792137', '#8f2a3f', '#a83447', '#c0434f'],
  winter: ['#3a2a1e', '#4a3524', '#5a402a', '#6b4b31', '#7a5638', '#8a6240', '#9a6e48'],
};
const mapleColors = () => MAPLE_COLORS[SEASON];

//one cut palmate leaf: pointed lobes fanning from the stalk, each with a dark rim,
//a darker base, a lighter tip and a midrib, so the leaf has some body
function lacyLeaf(ctx, x, y, size, turn, color) {
  const base = new THREE.Color(color);
  const dark = `#${base.clone().offsetHSL(0, 0, -0.04).getHexString()}`;
  const light = `#${base.clone().offsetHSL(0, 0.05, 0.16).getHexString()}`;
  for (let k = 0; k < 7; k++) {
    const len = size * (1 - Math.abs(k - 3) * 0.1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn + (k - 3) * 0.42);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.17, len * 0.45, 0, len);
    ctx.quadraticCurveTo(-size * 0.17, len * 0.45, 0, 0);
    ctx.strokeStyle = '#4a1121';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const shade = ctx.createLinearGradient(0, 0, 0, len);
    shade.addColorStop(0, dark);
    shade.addColorStop(1, light);
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len * 0.85);
    ctx.stroke();
    ctx.restore();
  }
}

const STRAND_VARIANTS = 4;

//hanging strands of lacy leaves on a thin stem, darker near the top and brighter at the tips
function createStrandTexture() {
  const random = seeded(77);
  const colors = mapleColors();
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w * STRAND_VARIANTS;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  for (let v = 0; v < STRAND_VARIANTS; v++) {
    const ox = v * w + w / 2;
    const lean = (random() - 0.5) * 50;
    const stemAt = (t) => [ox + lean * t * t, 6 + t * (h - 40)];
    ctx.strokeStyle = '#2e0b13';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(...stemAt(0));
    for (let i = 1; i <= 20; i++) {
      ctx.lineTo(...stemAt(i / 20));
    }
    ctx.stroke();
    for (let t = 0.02; t < 1; t += 0.045) {
      for (const side of [-1, 1, 0]) {
        const [sx, sy] = stemAt(t);
        const spread = (1 - t * 0.5) * (side === 0 ? 0 : 34 + random() * 40);
        const size = (42 + random() * 18) * (1 - t * 0.3);
        const shade = Math.min(colors.length - 1, Math.floor(t * 4 + random() * 3.5));
        lacyLeaf(ctx, sx + side * spread, sy + random() * 10, size, side * -0.45 + (random() - 0.5) * 0.5, colors[shade]);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//card for one strand: hangs from its top edge, flares out a little towards the bottom
function createStrandGeometry(variant) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 6);
  geo.translate(0, -0.5, 0);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setZ(i, y * y);
    uv.setX(i, (variant + uv.getX(i)) / STRAND_VARIANTS);
  }
  geo.computeVertexNormals();
  return geo;
}

//fine white gravel: small rounded pebbles in whites and light greys with tiny shadows
function createGravelTexture() {
  const random = seeded(808);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d6d3cc';
  ctx.fillRect(0, 0, size, size);
  const tones = ['#ffffff', '#f4f2ed', '#e9e6df', '#dcd8d0', '#cfcac1'];
  for (let i = 0; i < 2600; i++) {
    const x = random() * size;
    const y = random() * size;
    const r = 3 + random() * 4;
    const turn = random() * Math.PI;
    ctx.fillStyle = 'rgba(90, 85, 75, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 1.5, y + 1.5, r, r * 0.75, turn, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tones[Math.floor(random() * tones.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.75, turn, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//round, soft dark patch lying on the ground
function createSoftShadow(radius) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(20, 10, 15, 0.5)');
  g.addColorStop(0.6, 'rgba(20, 10, 15, 0.3)');
  g.addColorStop(1, 'rgba(20, 10, 15, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 32),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.raycast = () => {};
  return shadow;
}

function createLeafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  lacyLeaf(canvas.getContext('2d'), 32, 6, 30, 0, new Date().getMonth() === 10 ? '#c8502e' : '#a83447');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//leaves lying on the ground around a tree, painted on a round transparent decal; denser near the trunk
function createLeafCarpet(random, radius, count, drawLeaf) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < count; i++) {
    const r = random() ** 1.2 * size * 0.48;
    const angle = random() * Math.PI * 2;
    drawLeaf(ctx, size / 2 + Math.cos(angle) * r, size / 2 + Math.sin(angle) * r, random() * Math.PI * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshToonMaterial({ map: texture, gradientMap: toonGradient, alphaTest: 0.5 }),
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = 0.016;
  carpet.receiveShadow = true;
  carpet.raycast = () => {};
  return carpet;
}

//a few single leaves that come loose from the crown, flutter down and lie on the ground for a moment;
//crown: where they start, as radii and a height range around the tree
function createFallingLeaves(random, { texture, size, count, crown }) {
  const material = new THREE.MeshToonMaterial({ map: texture, gradientMap: toonGradient, alphaTest: 0.5, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(size, size);
  return Array.from({ length: count }, () => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.raycast = () => {};
    mesh.visible = false;
    return { mesh, crown, state: 'wait', timer: random() * 12, swing: 0, speed: 0, start: new THREE.Vector3() };
  });
}

function updateFallingLeaf(leaf, dt, random) {
  const { mesh } = leaf;
  leaf.timer -= dt;
  if (leaf.state === 'wait') {
    if (leaf.timer <= 0) {
      //comes loose somewhere on the outside of the crown
      const phi = random() * Math.PI * 2;
      const { rx, rz, y0, y1 } = leaf.crown;
      leaf.start.set(Math.cos(phi) * rx, y0 + random() * (y1 - y0), Math.sin(phi) * rz);
      mesh.position.copy(leaf.start);
      leaf.speed = 0.1 + random() * 0.06;
      leaf.swing = random() * 10;
      leaf.state = 'fall';
      mesh.visible = true;
      mesh.material.opacity = 1;
    }
    return;
  }
  if (leaf.state === 'fall') {
    leaf.swing += dt;
    mesh.position.y -= leaf.speed * dt;
    //drifts outwards a little and sways from side to side while falling
    mesh.position.x = leaf.start.x * (1 + (leaf.start.y - mesh.position.y) * 0.4) + Math.sin(leaf.swing * 2.2) * 0.06;
    mesh.position.z = leaf.start.z * (1 + (leaf.start.y - mesh.position.y) * 0.4) + Math.cos(leaf.swing * 1.7) * 0.04;
    mesh.rotation.set(Math.sin(leaf.swing * 2.2) * 0.9, leaf.swing * 1.5, Math.cos(leaf.swing * 1.8) * 0.6);
    if (mesh.position.y <= 0.015) {
      mesh.position.y = 0.015;
      mesh.rotation.set(-Math.PI / 2, 0, leaf.swing);
      leaf.state = 'rest';
      leaf.timer = 4 + random() * 4;
    }
    return;
  }
  //lying on the ground, then gone and a new one starts later
  if (leaf.timer <= 0) {
    mesh.visible = false;
    leaf.state = 'wait';
    leaf.timer = 3 + random() * 10;
  }
}

//weeping japanese maple: a dark mound inside, tiers of strands of lacy leaves
//hanging around it, and a short trunk below
//winter snow on the trees: white, turning blue grey at night like the snow on the ground
const SNOW_DAY = new THREE.Color('#eef2f6');
const SNOW_NIGHT = new THREE.Color('#5868a0');
const treeSnowMaterials = [];

//snow blanket on the maple, in the uv of a sphere cap: u around, v from the hem (0) up to the top (1);
//closed on top, a finely ragged hem, torn open in places
function createMapleSnowTexture() {
  const random = seeded(6161);
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  //blobs drawn twice across the seam, so the blanket closes all round
  const blob = (x, y, rx, ry, color) => {
    ctx.fillStyle = color;
    for (const dx of [-w, 0, w]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  //hem line in canvas y (top of the canvas is the top of the dome): periodic waves plus random tongues
  const hem = (x) => {
    const u = (x / w) * Math.PI * 2;
    return h * 0.5 + 9 * Math.sin(u * 3 + 1) + 6 * Math.sin(u * 7 + 2) + 4 * Math.sin(u * 13);
  };
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= w; x += 4) {
    ctx.lineTo(x, hem(x));
  }
  ctx.lineTo(w, 0);
  ctx.fill();
  //a fine fringe of small lumps along the hem, shaded blue grey at their lower edge
  for (let i = 0; i < 320; i++) {
    const x = random() * w;
    const y = hem(x) - 2 + random() ** 1.6 * 16;
    const rx = 1.5 + random() * 4;
    const ry = 1.2 + random() * 3;
    blob(x, y + 1.2, rx, ry, '#c3cfdd');
    blob(x, y, rx * 0.9, ry * 0.85, '#ffffff');
  }
  //gaps where the leaves poke through: ragged clusters of small bites
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    const cx = random() * w;
    const cy = h * 0.15 + random() * (hem(cx) - h * 0.15);
    for (let k = 0; k < 6; k++) {
      blob(cx + (random() - 0.5) * 12, cy + (random() - 0.5) * 5, 1 + random() * 3, 0.8 + random() * 1.8, '#000000');
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  //faint blue grey dents where the snow lies over the leaves
  ctx.strokeStyle = '#d3dce8';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 160; i++) {
    const x = random() * w;
    const y = random() * (hem(x) - 4);
    ctx.beginPath();
    ctx.arc(x, y, 2 + random() * 4, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

function createMaple(position) {
  const random = seeded(4242);
  const group = new THREE.Group();
  group.position.copy(position);

  //fine white gravel around the trunk, edged with grey rectangular pavers
  const gravelRadius = 0.56;
  const gravel = new THREE.Mesh(new THREE.CircleGeometry(gravelRadius, 40), new THREE.MeshToonMaterial({ map: createGravelTexture(), gradientMap: toonGradient }));
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.y = 0.006;
  gravel.receiveShadow = true;
  group.add(gravel);
  const edgeCount = 22;
  const edgeLength = (2 * Math.PI * (gravelRadius + 0.035)) / edgeCount - 0.008;
  const edgeColors = ['#7d7f84', '#8a8c90', '#6f7176', '#93959a'].map((color) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient }));
  for (let i = 0; i < edgeCount; i++) {
    const angle = (i / edgeCount) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(edgeLength, 0.035, 0.07), edgeColors[i % edgeColors.length]);
    //sunk into the ground, the top sits just above the lawn
    stone.position.set(Math.cos(angle) * (gravelRadius + 0.035), -0.009, Math.sin(angle) * (gravelRadius + 0.035));
    stone.rotation.y = -angle + Math.PI / 2;
    stone.receiveShadow = true;
    stone.raycast = () => {};
    group.add(stone);
  }

  const bark = new THREE.MeshToonMaterial({ color: '#7e675d', gradientMap: toonGradient });
  const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.03, 0.15, 0.01), new THREE.Vector3(0.04, 0.28, -0.01), new THREE.Vector3(0.02, 0.42, 0)]);
  group.add(inked(new THREE.TubeGeometry(trunk, 12, 0.05, 8, false), bark, 1.12));
  //a few branches arch out of the trunk, visible through the gap in the curtain
  for (const turn of [-0.55, 0, 0.6]) {
    const dir = new THREE.Vector3(Math.cos(1.7 + turn), 0, Math.sin(1.7 + turn));
    const top = new THREE.Vector3(0.02, 0.42, 0);
    const branch = new THREE.CatmullRomCurve3([
      top.clone().add(new THREE.Vector3(0, -0.08, 0)),
      top.clone().addScaledVector(dir, 0.15).add(new THREE.Vector3(0, 0.04, 0)),
      top.clone().addScaledVector(dir, 0.32).add(new THREE.Vector3(0, 0.02, 0)),
      top.clone().addScaledVector(dir, 0.45).add(new THREE.Vector3(0, -0.06, 0)),
    ]);
    group.add(inked(new THREE.TubeGeometry(branch, 10, 0.02, 6, false), bark, 1.2));
  }

  //bulges around the crown, so the outline is not a perfect dome
  const lump = (phi) => 1 + 0.12 * Math.sin(3 * phi + 1) + 0.07 * Math.sin(5 * phi + 2);

  //dark mound so no gaps show between the drapes, bulging like the strands on it
  const coreGeometry = new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const corePos = coreGeometry.attributes.position;
  for (let i = 0; i < corePos.count; i++) {
    const k = lump(Math.atan2(corePos.getZ(i), corePos.getX(i)));
    corePos.setX(i, corePos.getX(i) * k);
    corePos.setZ(i, corePos.getZ(i) * k);
  }
  coreGeometry.computeVertexNormals();
  const core = new THREE.Mesh(coreGeometry, new THREE.MeshToonMaterial({ color: mapleColors()[0], gradientMap: toonGradient, side: THREE.DoubleSide }));
  core.position.y = 0.36;
  core.scale.set(0.6, 0.42, 0.54);
  core.raycast = () => {};
  group.add(core);

  const [a, b, c] = [0.6, 0.42, 0.54];
  const centerY = 0.36;
  const strandTexture = createStrandTexture();
  const geometries = Array.from({ length: STRAND_VARIANTS }, (_, v) => createStrandGeometry(v));
  //[count, elevation, length, width, brightness, bend, scattered]; outer tiers first so the upper ones overlap them;
  //upper strands bend inwards to follow the dome, the lowest flare out a little;
  //the scattered ones are single long strands hanging further out
  const tiers = [
    [16, 0.12, 0.62, 0.3, 0.8, 0.45, true],
    [60, 0.05, 0.46, 0.3, 0.7, 0.25],
    [50, 0.45, 0.4, 0.3, 0.85, -0.45],
    [52, 0.85, 0.32, 0.3, 1, -0.6],
    [30, 1.2, 0.24, 0.3, 1, -0.7],
    [16, 1.42, 0.2, 0.3, 1, -0.8],
    [6, 1.55, 0.14, 0.3, 1, -0.8],
  ];
  const up = new THREE.Vector3(0, 1, 0);
  //lit side of the crown: the day sun comes from the front right above
  const sunDir = new THREE.Vector3(4, 7, 3).normalize();
  //the trunk shows through a gap in the curtain on the side facing the street
  const gapPhi = 1.7;
  //in november the leaves turn orange red
  const autumnTint = new Date().getMonth() === 10 ? new THREE.Color(1.3, 1.15, 0.6) : new THREE.Color(1, 1, 1);
  const materials = new Map();
  const strandMaterial = (brightness) => {
    const key = Math.round(brightness * 10);
    if (!materials.has(key)) {
      const b = key / 10;
      materials.set(key, new THREE.MeshToonMaterial({
        map: strandTexture,
        gradientMap: toonGradient,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        //sunny strands get a touch warmer
        color: new THREE.Color(b * 1.04, b * 0.97, b * 0.97).multiply(autumnTint),
      }));
    }
    return materials.get(key);
  };
  const drapes = [];
  tiers.forEach(([count, elevation, length, width, brightness, bend, scattered = false], tier) => {
    for (let i = 0; i < count; i++) {
      const phi = scattered ? random() * Math.PI * 2 : (i / count) * Math.PI * 2 + tier * 0.4 + (random() - 0.5) * 0.15;
      const gap = Math.abs(Math.atan2(Math.sin(phi - gapPhi), Math.cos(phi - gapPhi))) < 0.38;
      if (scattered && gap) {
        continue;
      }
      const out = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi));
      const lift = Math.min(1.56, elevation + (random() - 0.5) * 0.18);
      const k = lump(phi) * (scattered ? 1.06 : 1);
      const point = new THREE.Vector3(a * k * Math.cos(lift) * out.x, centerY + b * Math.sin(lift), c * k * Math.cos(lift) * out.z);
      //hang along the surface, outwards
      const normal = new THREE.Vector3(point.x / (a * a * k * k), (point.y - centerY) / (b * b), point.z / (c * c * k * k)).normalize();
      const down = up.clone().negate().addScaledVector(normal, normal.y).addScaledVector(out, 0.05).normalize();
      const yAxis = down.clone().negate();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, normal).normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
      //the front of the low strands stays shorter, in the gap only short tufts remain
      const front = tier < 3 ? Math.max(0, Math.sin(phi)) ** 4 : 0;
      const drapeLength = length * (0.9 + random() * 0.25) * (1 - front * 0.6) * (gap && tier < 3 ? 0.4 : 1);
      //sunny side and crown brighter, the shaded underside darker
      const light = brightness * (0.6 + 0.4 * Math.max(0, normal.dot(sunDir)));
      const drape = new THREE.Mesh(geometries[Math.floor(random() * STRAND_VARIANTS)], strandMaterial(Math.min(1.05, light)));
      drape.position.copy(point).addScaledVector(normal, 0.02);
      drape.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
      //twisted a little so the strands do not all lie flat against the crown;
      //the long loose ones stay flatter, edge on they would look like sticks
      drape.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up, (random() - 0.5) * (scattered ? 0.3 : 0.9)));
      drape.scale.set(width * (0.85 + random() * 0.3), drapeLength, drapeLength * bend);
      drape.castShadow = true;
      drape.receiveShadow = true;
      drape.raycast = () => {};
      group.add(drape);
      drapes.push({ drape, base: drape.quaternion.clone(), phase: random() * 10, x: point.x });
    }
  });

  //soft shade on the gravel right under the crown
  group.add(createSoftShadow(0.78));

  const leaves = isAutumn() ? createFallingLeaves(random, { texture: createLeafTexture(), size: 0.07, count: 5, crown: { rx: 0.62, rz: 0.56, y0: 0.35, y1: 0.65 } }) : [];
  //in winter the fallen leaves lie under the snow
  if (isAutumn()) {
    //fallen leaves on the gravel and far out into the lawn: red in autumn, withered brown in winter
    const winter = SEASON === 'winter';
    const palette = winter ? ['#7a4a2a', '#6b3f24', '#8a5a32', '#5a3a22'] : MAPLE_COLORS.herbst.slice(2);
    group.add(createLeafCarpet(random, 1.9, winter ? 420 : 700, (ctx, x, y, turn) => lacyLeaf(ctx, x, y, 16 + random() * 10, turn, palette[Math.floor(random() * palette.length)])));
    //single leaves resting on top of the grass, so the lawn does not hide them all
    const count = winter ? 110 : 180;
    const loose = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.075, 0.075),
      new THREE.MeshToonMaterial({ map: createLeafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: toonGradient }),
      count,
    );
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const tint = new THREE.Color(winter ? '#9a7a5a' : '#ffffff');
    for (let i = 0; i < count; i++) {
      const r = 0.55 + random() ** 0.8 * 1.35;
      const angle = random() * Math.PI * 2;
      euler.set(-Math.PI / 2 + (random() - 0.5) * 0.7, (random() - 0.5) * 0.5, random() * Math.PI * 2);
      quaternion.setFromEuler(euler);
      matrix.compose(new THREE.Vector3(Math.cos(angle) * r, 0.06 + random() * 0.07, Math.sin(angle) * r), quaternion, new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + random() * 0.5));
      loose.setMatrixAt(i, matrix);
      loose.setColorAt(i, tint.clone().multiplyScalar(0.85 + random() * 0.3));
    }
    loose.raycast = () => {};
    group.add(loose);
  }
  for (const leaf of leaves) {
    group.add(leaf.mesh);
  }

  //winter: a blanket of snow over the top of the dome, its hem ragged and torn open in places,
  //so the leaves show through
  if (SEASON === 'winter') {
    const material = new THREE.MeshToonMaterial({ map: createMapleSnowTexture(), alphaTest: 0.5, gradientMap: toonGradient, color: SNOW_DAY, side: THREE.DoubleSide });
    treeSnowMaterials.push(material);
    const capGeometry = new THREE.SphereGeometry(1, 72, 18, 0, Math.PI * 2, 0, 1.25);
    const cp = capGeometry.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const phi = Math.atan2(cp.getZ(i), cp.getX(i));
      //soft heaps in the snow
      const heap = 1 + 0.025 * Math.sin(phi * 7 + cp.getY(i) * 9) * Math.sin(phi * 4 - cp.getY(i) * 5) + 0.015 * Math.sin(phi * 19 + cp.getY(i) * 23);
      cp.setXYZ(i, cp.getX(i) * lump(phi) * heap, cp.getY(i) * heap, cp.getZ(i) * lump(phi) * heap);
    }
    capGeometry.computeVertexNormals();
    const cap = new THREE.Mesh(capGeometry, material);
    cap.position.y = centerY;
    cap.scale.set(a * 1.07, b * 1.12, c * 1.07);
    cap.receiveShadow = true;
    cap.raycast = () => {};
    group.add(cap);
  }

  const sway = new THREE.Quaternion();
  const axis = new THREE.Vector3(1, 0, 0);
  return {
    group,
    //drapes swing gently from their top edge; now and then a gust runs over the crown as a wave
    update(time, dt) {
      const gust = Math.max(0, Math.sin(time * 0.45)) ** 3;
      for (const { drape, base, phase, x } of drapes) {
        const wave = 0.5 + 0.5 * Math.sin(time * 2.4 - x * 5);
        sway.setFromAxisAngle(axis, Math.sin(time * 1.3 + phase) * 0.04 + gust * wave * 0.14);
        drape.quaternion.copy(base).multiply(sway);
      }
      for (const leaf of leaves) {
        updateFallingLeaf(leaf, dt, random);
      }
    },
  };
}

//---------- weeping willow ----------

const WILLOW_LEAVES = {
  //grey-green with a silvery shimmer, dark to light
  summer: { leaves: ['#4f6650', '#5d7560', '#6b846c', '#7a9479', '#8ba487', '#9db59a'], light: '#c4d2c0' },
  //autumn: still mostly grey-green, with some yellow and brown leaves in between
  autumn: { leaves: ['#4f6650', '#5d7560', '#8f8a4a', '#7a9479', '#b39a4a', '#9db59a'], light: '#d7cf9a' },
  //winter: bare golden yellow rods
  winter: { leaves: ['#8a7a3e', '#9c8a44', '#ad9a4c', '#bba957', '#c8b764', '#d4c473'], light: '#e2d58c' },
};

//leaf colours of the willow for the current season
const willowLeaves = () => (SEASON === 'winter' ? WILLOW_LEAVES.winter : isAutumn() ? WILLOW_LEAVES.autumn : WILLOW_LEAVES.summer);

const WILLOW_VARIANTS = 4;

//for the snow layer of a willow texture: a leaf drawn later hides the snow behind it, and on some
//leaves a thin coat of snow lies on their upper part, white with a blue grey shaded side
function willowLeafSnow(ctx, len, covered) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  if (!covered) {
    return;
  }
  const reach = len * 0.6;
  ctx.fillStyle = '#bccadb';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, reach * 0.5, 0, reach);
  ctx.quadraticCurveTo(-3, reach * 0.5, 0, 0);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(3, reach * 0.45, 0, reach * 0.9);
  ctx.quadraticCurveTo(-6, reach * 0.45, 0, 0);
  ctx.fill();
}

//long hanging rods with narrow leaves pointing down along them, a few silvery undersides;
//with snow only the snow caught on the upper leaves is drawn, to lay over the rods
function createWillowTexture({ leaves, light }, snow = false) {
  const random = seeded(919);
  const snowRandom = seeded(929);
  const w = 128;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w * WILLOW_VARIANTS;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  for (let v = 0; v < WILLOW_VARIANTS; v++) {
    const ox = v * w + w / 2;
    const lean = (random() - 0.5) * 30;
    const rodAt = (t) => [ox + lean * t * t + Math.sin(t * 6 + v) * 4, 4 + t * (h - 30)];
    if (!snow) {
      ctx.strokeStyle = '#6e6a3a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(...rodAt(0));
      for (let i = 1; i <= 30; i++) {
        ctx.lineTo(...rodAt(i / 30));
      }
      ctx.stroke();
    }
    for (let t = 0.01; t < 1; t += 0.012) {
      const [x, y] = rodAt(t);
      const side = random() < 0.5 ? -1 : 1;
      const len = 46 + random() * 24;
      const angle = side * (0.25 + random() * 0.35);
      const silver = random() < 0.12;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(5, len * 0.45, 0, len);
      ctx.quadraticCurveTo(-5, len * 0.45, 0, 0);
      ctx.fillStyle = silver ? light : leaves[Math.floor(random() * leaves.length)];
      if (snow) {
        willowLeafSnow(ctx, len, snowRandom() < 0.35 * Math.max(0, 1 - t * 2.5));
      } else {
        ctx.fill();
        ctx.strokeStyle = 'rgba(40, 60, 20, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//a cascade of willow foliage: a round mass of narrow leaves on top with strands of leaves
//hanging down out of it, transparent around it; lighter on top, darker further down;
//with snow only the snow lying on top of the mass is drawn, to lay over the clump
function createWillowClumpTexture({ leaves, light }, snow = false) {
  const random = seeded(1212);
  const snowRandom = seeded(1313);
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const leaf = (x, y, len, turn) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(5, len * 0.45, 0, len);
    ctx.quadraticCurveTo(-5, len * 0.45, 0, 0);
    const shade = Math.floor((1 - y / h) * leaves.length * 0.95 + random() * 1.5);
    ctx.fillStyle = random() < 0.1 ? light : leaves[THREE.MathUtils.clamp(shade, 0, leaves.length - 1)];
    if (snow) {
      //thick on top of the mass, thinning out down its sides and on the strands
      willowLeafSnow(ctx, len, snowRandom() < THREE.MathUtils.clamp((175 - y) / 90, 0.04, 0.8));
    } else {
      ctx.fill();
      ctx.strokeStyle = 'rgba(40, 55, 20, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  };
  //hanging strands first, so the mass on top covers where they start
  for (let s = 0; s < 18; s++) {
    let x = 40 + random() * 176;
    const top = 70 + random() * 90;
    const length = 180 + random() * 240;
    for (let t = 0; t < length && top + t < h - 30; t += 11) {
      x += (random() - 0.5) * 3;
      leaf(x, top + t, 26 + random() * 12, (t / 11) % 2 ? 0.4 : -0.4);
    }
  }
  for (let i = 0; i < 150; i++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 92;
    const x = w / 2 + Math.cos(angle) * r;
    const y = 120 + Math.sin(angle) * r * 0.7;
    leaf(x, y, 34 + random() * 30, (random() - 0.5) * 0.7 + (x - w / 2) * -0.004);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//a single narrow willow leaf, yellow with a darker midrib, for the leaves falling in autumn
function createWillowLeafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.translate(32, 32);
  ctx.rotate(0.4);
  ctx.fillStyle = '#c9a640';
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.quadraticCurveTo(7, 0, 0, 28);
  ctx.quadraticCurveTo(-7, 0, 0, -28);
  ctx.fill();
  ctx.strokeStyle = '#8f7a3a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(0, 24);
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createWillowRodGeometry(variant) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 8);
  geo.translate(0, -0.5, 0);
  //bend along the length, used by the rods lying over the crown through their z scale
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, pos.getY(i) ** 2);
  }
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, (variant + uv.getX(i)) / WILLOW_VARIANTS);
  }
  return geo;
}

//coarse willow bark: dark furrows along the trunk (along u of the tube), with lighter worn ridges
function createBarkTexture() {
  const random = seeded(8181);
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6a5a4b';
  ctx.fillRect(0, 0, w, h);
  //lighter ridges first, then the dark furrows over them, all wavy and broken up
  for (const [count, colors, width] of [[26, ['#857262', '#7a6857', '#8d7a68'], [5, 10]], [34, ['#3b2f27', '#463830', '#2f251f'], [2, 5]]]) {
    for (let i = 0; i < count; i++) {
      let y = random() * h;
      const lineWidth = width[0] + random() * (width[1] - width[0]);
      ctx.strokeStyle = colors[Math.floor(random() * colors.length)];
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      let x = -20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      while (x < w + 20) {
        x += 10 + random() * 30;
        y += (random() - 0.5) * 10;
        //furrows break off and start again a little further on
        if (random() < 0.12) {
          ctx.stroke();
          ctx.beginPath();
          x += 10 + random() * 20;
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//weeping willow: a thick leaning trunk splits into branches arching outwards, the crown is a
//curtain of long rods hanging straight down nearly to the ground; at the front the curtain
//is shorter so the trunk and the bench under it show
function createWillow(position) {
  const random = seeded(3131);
  const group = new THREE.Group();
  group.position.copy(position);
  //rough willow bark: deep furrows running up the trunk with lighter ridges between them
  const bark = new THREE.MeshToonMaterial({ map: createBarkTexture(), gradientMap: toonGradient });
  const trunkTop = new THREE.Vector3(0.12, 1.45, -0.05);
  const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.5, 0.02), new THREE.Vector3(0.08, 1.0, -0.02), trunkTop]);
  const trunkSegments = 24;
  const trunkSides = 24;
  const trunkGeo = new THREE.TubeGeometry(trunk, trunkSegments, 0.15, trunkSides, false);
  //thicker at the foot, with knobbly ridges and furrows along it and a few bulges
  const tp = trunkGeo.attributes.position;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < tp.count; i++) {
    const t = Math.floor(i / (trunkSides + 1)) / trunkSegments;
    const around = ((i % (trunkSides + 1)) / trunkSides) * Math.PI * 2;
    trunk.getPoint(t, centre);
    const ridges = 0.07 * Math.abs(Math.sin(around * 5 + t * 4)) + 0.04 * Math.sin(around * 11 - t * 9);
    const knobs = 0.06 * Math.max(0, Math.sin(t * 13 + around * 2)) ** 3;
    const flare = 1.35 - t * 0.55 + 0.25 * Math.max(0, 1 - t * 6) ** 2;
    v.fromBufferAttribute(tp, i).sub(centre).multiplyScalar(flare * (1 + ridges + knobs)).add(centre);
    tp.setXYZ(i, v.x, v.y, v.z);
  }
  trunkGeo.computeVertexNormals();
  group.add(inked(trunkGeo, bark, 1.05));

  //a tall bell: narrow and airy at the top, widest down at the hem
  const crown = { y: 2.6, radii: [1.5, 1.45, 1.4] };
  //bulges around and on top, so the crown has a lumpy outline instead of a smooth dome
  //leaning out to the right like the trunk, never quite symmetrical
  const crownLump = (phi) => 1 + 0.12 * Math.cos(phi) + 0.1 * Math.sin(3 * phi + 0.7) + 0.06 * Math.sin(5 * phi + 2);
  const crownRise = (phi, lift) => 1 + 0.08 * Math.sin(lift) * (0.5 + 0.5 * Math.sin(2 * phi + 1));
  //branches rise from the trunk and arch out inside the crown, without ink so they do not read as ribs
  const branches = [];
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * Math.PI * 2 + 0.5 + (random() - 0.5) * 0.4;
    const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const branch = new THREE.CatmullRomCurve3([
      trunkTop.clone().add(new THREE.Vector3(0, -0.15, 0)),
      trunkTop.clone().addScaledVector(dir, 0.35).add(new THREE.Vector3(0, 0.6, 0)),
      trunkTop.clone().addScaledVector(dir, 0.75).add(new THREE.Vector3(0, 1.05, 0)),
      trunkTop.clone().addScaledVector(dir, 1.05).add(new THREE.Vector3(0, 1.0, 0)),
    ]);
    const limb = new THREE.Mesh(new THREE.TubeGeometry(branch, 12, 0.05, 7, false), bark);
    limb.castShadow = true;
    limb.raycast = () => {};
    group.add(limb);
    branches.push({ branch, angle });
  }

  const texture = createWillowTexture(willowLeaves());
  //winter: snow layers lying over the upper rods and the clumps on top of the crown
  const snowLayer = (map, Material, extra = {}) => {
    const material = new Material({ map, alphaTest: 0.5, color: SNOW_DAY, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...extra });
    treeSnowMaterials.push(material);
    return material;
  };
  const rodSnow = SEASON === 'winter'
    ? snowLayer(createWillowTexture(willowLeaves(), true), THREE.MeshToonMaterial, { gradientMap: toonGradient, side: THREE.DoubleSide })
    : null;
  const geometries = Array.from({ length: WILLOW_VARIANTS }, (_, i) => createWillowRodGeometry(i));
  const materials = [0.78, 0.9, 1].map((b) => new THREE.MeshToonMaterial({
    map: texture,
    gradientMap: toonGradient,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    color: new THREE.Color(b, b, b),
  }));
  const [a, b, c] = crown.radii;
  const rods = [];
  //in autumn narrow yellow and brown willow leaves lie scattered in the grass under the tree,
  //in winter they lie under the snow
  if (isAutumn()) {
    const fallenRadius = 3.2;
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const colors = SEASON === 'winter'
      ? ['#8a6a3a', '#7a5a32', '#6b4f2e', '#9a7a48', '#5e4a2c']
      : ['#c9a640', '#b8902f', '#9a7330', '#d4b65a', '#8f7a3a', '#a89548'];
    for (let i = 0; i < 2300; i++) {
      //denser close to the trunk, fewer towards the edge
      const r = random() ** 1.1 * size * 0.48;
      const angle = random() * Math.PI * 2;
      ctx.save();
      ctx.translate(size / 2 + Math.cos(angle) * r, size / 2 + Math.sin(angle) * r);
      ctx.rotate(random() * Math.PI);
      const len = 14 + random() * 12;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -4, len, 0);
      ctx.quadraticCurveTo(0, 4, -len, 0);
      ctx.fillStyle = colors[Math.floor(random() * colors.length)];
      ctx.fill();
      ctx.restore();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const fallen = new THREE.Mesh(
      new THREE.PlaneGeometry(fallenRadius * 2, fallenRadius * 2),
      new THREE.MeshToonMaterial({ map: texture, gradientMap: toonGradient, alphaTest: 0.5 }),
    );
    fallen.rotation.x = -Math.PI / 2;
    fallen.position.y = 0.014;
    fallen.receiveShadow = true;
    fallen.raycast = () => {};
    group.add(fallen);
  }

  //darker rods hanging from along the branches fill the inside of the crown
  for (const { branch, angle } of branches) {
    const front = Math.max(0, Math.sin(angle)) ** 3;
    for (let t = 0.3; t <= 1; t += 0.05) {
      for (let n = 0; n < 2; n++) {
        const top = branch.getPoint(t).add(new THREE.Vector3((random() - 0.5) * 0.25, -0.05, (random() - 0.5) * 0.25));
        const length = top.y - (0.6 + random() * 0.6 + front * 0.8);
        if (length < 0.3) {
          continue;
        }
        const rod = new THREE.Mesh(geometries[Math.floor(random() * WILLOW_VARIANTS)], materials[0]);
        rod.position.copy(top);
        rod.rotation.y = random() * Math.PI;
        rod.scale.set(0.18 + random() * 0.08, length, 0.04);
        rod.castShadow = true;
        rod.receiveShadow = true;
        rod.raycast = () => {};
        group.add(rod);
        rods.push({ rod, phase: random() * 10, sway: 0.03 + random() * 0.03 });
      }
    }
  }
  //the top of the crown: dense clumps of drooping leaves that always face the viewer,
  //brighter on top where the sun hits, so the crown looks full and round
  const clumpTexture = createWillowClumpTexture(willowLeaves());
  const clumpSnow = SEASON === 'winter' ? snowLayer(createWillowClumpTexture(willowLeaves(), true), THREE.SpriteMaterial) : null;
  const clumpShades = [0.68, 0.8, 0.92, 1].map((shade) => ({
    shade,
    material: new THREE.SpriteMaterial({ map: clumpTexture, alphaTest: 0.5, color: new THREE.Color(shade, shade, shade) }),
  }));
  for (let i = 0; i < 230; i++) {
    const phi = random() * Math.PI * 2;
    const lift = Math.acos(1 - random() * 1.2);
    const k = crownLump(phi) * (0.72 + random() * 0.3);
    //narrower towards the top, only sideways
    const taper = 1 - 0.45 * Math.max(0, Math.cos(lift));
    //the very top is pulled down a little, so the crown ends in a round dome instead of a knob
    const height = Math.cos(lift) * (1 - 0.3 * Math.max(0, Math.cos(lift)) ** 4);
    const clump = new THREE.Sprite(clumpShades[THREE.MathUtils.clamp(Math.floor(height * 3.2 + random() * 0.8), 0, 3)].material);
    clump.position.set(
      a * k * taper * Math.sin(lift) * Math.cos(phi),
      crown.y - 0.15 + b * k * crownRise(phi, Math.PI / 2 - lift) * height,
      c * k * taper * Math.sin(lift) * Math.sin(phi),
    );
    const size = 0.65 + random() * 0.45;
    //tall sprites hanging below their point, like cascades of rods
    clump.center.set(0.5, 0.78);
    clump.scale.set(size, size * 1.9, 1);
    clump.raycast = () => {};
    group.add(clump);
    if (clumpSnow && height > 0.15) {
      const snow = new THREE.Sprite(clumpSnow);
      snow.position.copy(clump.position);
      snow.center.copy(clump.center);
      snow.scale.copy(clump.scale);
      snow.raycast = () => {};
      group.add(snow);
    }
  }
  //[count, elevation]: from the rim up to the top of the crown
  for (const [count, elevation] of [[90, 0.05], [76, 0.35], [58, 0.65], [40, 0.95], [18, 1.25]]) {
    for (let i = 0; i < count; i++) {
      const phi = (i / count) * Math.PI * 2 + elevation * 2 + (random() - 0.5) * 0.12;
      const lift = elevation + (random() - 0.5) * 0.2;
      const out = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi));
      const ring = Math.cos(lift) * (0.9 + random() * 0.15) * (1 - 0.55 * Math.max(0, Math.sin(lift)));
      const k = crownLump(phi);
      const top = new THREE.Vector3(a * k * ring * out.x, crown.y + b * k * crownRise(phi, lift) * Math.sin(lift) - 0.1, c * k * ring * out.z);
      //rods start inside the leafy dome, never above it
      top.y = Math.min(top.y, crown.y - 0.15 + b * 0.55);
      //rods hang straight down; the front of the curtain stays high above the bench
      const front = Math.max(0, Math.sin(phi)) ** 3;
      //very different lengths, so the hem of the curtain is ragged
      //clear of the ground all round, at very different heights so the hem is ragged
      const tipY = 0.45 + random() ** 2 * 0.9 + front * 0.9;
      const length = top.y - tipY;
      if (length < 0.25) {
        continue;
      }
      const rod = new THREE.Mesh(geometries[Math.floor(random() * WILLOW_VARIANTS)], materials[Math.min(2, Math.floor(elevation * 2 + random() * 1.2))]);
      rod.position.copy(top);
      //faces outwards, a little turned so the curtain has depth
      rod.rotation.y = -phi + Math.PI / 2 + (random() - 0.5) * 0.8;
      rod.scale.set(0.16 + random() * 0.08, length, 0.04);
      rod.castShadow = true;
      rod.receiveShadow = true;
      rod.raycast = () => {};
      group.add(rod);
      rods.push({ rod, base: rod.rotation.x, phase: random() * 10, sway: 0.03 + random() * 0.03 });
      if (rodSnow && elevation > 0.3) {
        const snow = new THREE.Mesh(rod.geometry, rodSnow);
        snow.raycast = () => {};
        rod.add(snow);
      }
    }
  }
  //in autumn single narrow leaves come loose and flutter down, like at the maple
  const fallingLeaves = isAutumn()
    ? createFallingLeaves(random, { texture: createWillowLeafTexture(), size: 0.1, count: 9, crown: { rx: a * 0.85, rz: c * 0.85, y0: 1.3, y1: 2.9 } })
    : [];
  for (const leaf of fallingLeaves) {
    group.add(leaf.mesh);
  }
  const fairyLights = createFairyLights(crown, random);
  group.add(fairyLights.group);
  return {
    //sprites are not lit by the scene, so they get darker at night by hand
    apply(k, nightTint) {
      for (const { shade, material } of clumpShades) {
        material.color.setScalar(shade).lerp(nightTint.clone().multiplyScalar(shade), k);
      }
      fairyLights.apply(k);
    },
    group,
    //long rods swing slowly in the wind, all a little out of step
    update(time, dt) {
      fairyLights.update(time);
      for (const leaf of fallingLeaves) {
        updateFallingLeaf(leaf, dt, random);
      }
      for (const { rod, phase, sway } of rods) {
        rod.rotation.x = Math.sin(time * 0.9 + phase) * sway;
        rod.rotation.z = Math.sin(time * 0.7 + phase * 1.3) * sway * 0.6;
      }
    },
  };
}

//---------- mouse ----------

//a small field mouse drawn like the cats: brown body, big round ears, button eyes, long thin tail
function createMouseModel() {
  const mouse = new THREE.Group();
  const fur = new THREE.MeshToonMaterial({ color: '#7a5636', gradientMap: toonGradient });
  const belly = new THREE.MeshToonMaterial({ color: '#c9a682', gradientMap: toonGradient });
  const pink = new THREE.MeshToonMaterial({ color: '#e9a3a6', gradientMap: toonGradient });
  const black = new THREE.MeshBasicMaterial({ color: '#141216' });
  const blob = (material, radius, scale, position, outline = 1.12) => {
    const part = inked(new THREE.SphereGeometry(radius, 16, 12), material, outline);
    part.scale.set(...scale);
    part.position.set(...position);
    return part;
  };
  //body and head look along +z
  const body = new THREE.Group();
  body.add(blob(fur, 0.045, [1, 0.8, 1.35], [0, 0.04, 0]));
  body.add(blob(belly, 0.035, [0.9, 0.6, 1.2], [0, 0.03, 0.01], 1.0));
  mouse.add(body);
  const head = new THREE.Group();
  head.position.set(0, 0.05, 0.055);
  head.add(blob(fur, 0.03, [1, 0.95, 1.35], [0, 0, 0.012]));
  head.add(blob(pink, 0.007, [1, 1, 1], [0, -0.002, 0.052], 1.0));
  for (const s of [-1, 1]) {
    head.add(blob(fur, 0.018, [1, 1, 0.35], [s * 0.022, 0.026, -0.004]));
    head.add(blob(pink, 0.012, [1, 1, 0.3], [s * 0.022, 0.026, 0.0], 1.0));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), black);
    eye.position.set(s * 0.016, 0.008, 0.032);
    head.add(eye);
  }
  mouse.add(head);
  //long thin tail curving out behind
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.035, -0.055),
    new THREE.Vector3(0.015, 0.02, -0.1),
    new THREE.Vector3(-0.01, 0.012, -0.15),
    new THREE.Vector3(0.02, 0.01, -0.2),
  ]);
  //the outline is a thicker dark tube along the same curve; a scaled copy would sit beside it
  const tail = new THREE.Group();
  tail.add(
    new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 20, 0.0075, 6, false), new THREE.MeshToonMaterial({ color: '#8a5a4c', gradientMap: toonGradient })),
    new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 20, 0.0105, 6, false), new THREE.MeshBasicMaterial({ color: '#1b1a20', side: THREE.BackSide })),
  );
  mouse.add(tail);
  mouse.traverse((o) => {
    o.raycast = () => {};
  });
  return { mouse, body, head, tail };
}

//scurries around under the willow: runs to a spot, stops to sniff and look around, then dashes on;
//now and then she runs off behind the willow and stays away for a while. Her paths always go
//around the trunk, never through it
function createMouse(center, area, blocked) {
  const random = seeded(5151);
  const model = createMouseModel();
  const { mouse } = model;
  //about life size
  mouse.scale.setScalar(0.5);
  const trunkClearance = 0.42;
  //where she disappears: behind the willow, seen from the fence
  const hideout = new THREE.Vector3(center.x - 0.35, 0, center.z - 1.9);
  const route = [];
  let pause = 1;
  let state = random() < 0.3 ? 'away' : 'roam';
  let stateLeft = state === 'away' ? 5 + random() * 10 : 45 + random() * 45;
  mouse.visible = state !== 'away';
  mouse.position.copy(state === 'away' ? hideout : new THREE.Vector3(center.x + 0.8, 0, center.z + 0.6));

  //plan a route to the goal; if the straight line would run through the trunk, go round its side
  const planRoute = (goal) => {
    route.length = 0;
    const from = mouse.position;
    const seg = new THREE.Vector3().subVectors(goal, from);
    const lengthSq = Math.max(1e-6, seg.lengthSq());
    const t = THREE.MathUtils.clamp(((center.x - from.x) * seg.x + (center.z - from.z) * seg.z) / lengthSq, 0, 1);
    const closest = new THREE.Vector3(from.x + seg.x * t, 0, from.z + seg.z * t);
    if (Math.hypot(closest.x - center.x, closest.z - center.z) < trunkClearance) {
      //sideways from the trunk, on the side the line passes
      const side = new THREE.Vector3(-seg.z, 0, seg.x).normalize();
      const cross = (closest.x - center.x) * side.x + (closest.z - center.z) * side.z;
      const sign = cross >= 0 ? 1 : -1;
      route.push(new THREE.Vector3(center.x + side.x * sign * (trunkClearance + 0.12), 0, center.z + side.z * sign * (trunkClearance + 0.12)));
    }
    route.push(goal.clone());
  };
  const pickSpot = () => {
    const spot = new THREE.Vector3();
    for (let tries = 0; tries < 20; tries++) {
      const angle = random() * Math.PI * 2;
      const r = trunkClearance + 0.1 + random() * area;
      spot.set(center.x + Math.cos(angle) * r, 0, center.z + Math.sin(angle) * r);
      if (!blocked(spot.x, spot.z)) {
        break;
      }
    }
    return spot;
  };

  return {
    group: mouse,
    update(dt, time) {
      const { body, head, tail } = model;
      stateLeft -= dt;
      if (state === 'away') {
        if (stateLeft <= 0) {
          //back out from behind the willow
          state = 'roam';
          stateLeft = 45 + random() * 45;
          mouse.position.copy(hideout);
          mouse.visible = true;
          planRoute(pickSpot());
        }
        return;
      }
      if (state === 'roam' && stateLeft <= 0 && route.length === 0) {
        state = 'leaving';
        planRoute(hideout);
      }
      if (route.length === 0) {
        pause -= dt;
        //sniffing: quick little head twitches, sometimes looking around
        head.rotation.x = Math.sin(time * 18) * 0.08;
        head.rotation.y = Math.sin(time * 1.7) * 0.5;
        body.position.y = 0;
        tail.rotation.y = Math.sin(time * 2) * 0.15;
        if (pause <= 0) {
          planRoute(pickSpot());
        }
        return;
      }
      const target = route[0];
      const dx = target.x - mouse.position.x;
      const dz = target.z - mouse.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.03) {
        route.shift();
        if (route.length === 0) {
          if (state === 'leaving') {
            state = 'away';
            stateLeft = 8 + random() * 14;
            mouse.visible = false;
          } else {
            pause = 0.8 + random() * 2.5;
          }
        }
        return;
      }
      //turn towards the target quickly, then run with a little hop
      const heading = Math.atan2(dx, dz);
      let turn = heading - mouse.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      mouse.rotation.y += turn * Math.min(1, dt * 10);
      const speed = 0.7;
      const step = Math.min(distance, speed * dt * Math.max(0.2, Math.cos(turn)));
      mouse.position.x += Math.sin(mouse.rotation.y) * step;
      mouse.position.z += Math.cos(mouse.rotation.y) * step;
      body.position.y = Math.abs(Math.sin(time * 22)) * 0.012;
      head.rotation.x = 0;
      head.rotation.y = 0;
      tail.rotation.y = Math.sin(time * 14) * 0.35;
    },
  };
}

//---------- little hidden things ----------

const toonColor = (color) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient });

//garden gnome: red pointed cap with a rolled brim and bent tip, bushy brows, big round nose, curled
//moustache and a long wavy beard, blue smock with a hem, belt and buckle, boots with upturned toes,
//a little lantern in his hand; a hit sphere around him for clicks
function createGnome() {
  const gnome = new THREE.Group();
  const figure = new THREE.Group();
  gnome.add(figure);
  const part = (geo, color, position, outline = 1.06) => {
    const mesh = inked(geo, typeof color === 'string' ? toonColor(color) : color, outline);
    mesh.position.set(...position);
    figure.add(mesh);
    return mesh;
  };
  const skin = '#f2c9a6';
  const white = '#f6f4ef';
  //boots, the toes turned up a little
  for (const s of [-1, 1]) {
    const boot = part(new THREE.SphereGeometry(0.032, 14, 10), '#5a3a22', [s * 0.032, 0.018, 0.014]);
    boot.scale.set(0.95, 0.62, 1.5);
    boot.rotation.x = -0.18;
  }
  //smock widening to the hem, a darker hem band, belt with a framed golden buckle
  const smock = [[0.001, 0.03], [0.08, 0.03], [0.072, 0.075], [0.062, 0.135], [0.05, 0.162], [0.001, 0.162]].map(([x, y]) => new THREE.Vector2(x, y));
  part(new THREE.LatheGeometry(smock, 24), '#3f6fb3', [0, 0, 0], 1.05);
  part(new THREE.TorusGeometry(0.078, 0.007, 8, 28), '#2d5390', [0, 0.034, 0], 1.04).rotation.x = Math.PI / 2;
  part(new THREE.CylinderGeometry(0.066, 0.068, 0.018, 24), '#4a3527', [0, 0.1, 0], 1.03);
  part(new THREE.BoxGeometry(0.026, 0.02, 0.006), '#e2b742', [0, 0.1, 0.066], 1.12);
  part(new THREE.BoxGeometry(0.012, 0.008, 0.004), '#4a3527', [0, 0.1, 0.069], 1.0);
  //left arm resting on the belly, right arm hanging down holding the lantern
  const leftArm = part(new THREE.CapsuleGeometry(0.015, 0.05, 4, 8), '#3f6fb3', [-0.058, 0.118, 0.014]);
  leftArm.rotation.set(-0.7, 0, -0.5);
  part(new THREE.SphereGeometry(0.015, 10, 8), skin, [-0.038, 0.088, 0.054]);
  const rightArm = part(new THREE.CapsuleGeometry(0.015, 0.05, 4, 8), '#3f6fb3', [0.066, 0.116, 0.03]);
  rightArm.rotation.set(-1.0, 0, 0.35);
  part(new THREE.SphereGeometry(0.015, 10, 8), skin, [0.078, 0.098, 0.068]);
  //lantern: dark frame, glowing glass, little roof and a ring to hold it by
  const lantern = new THREE.Group();
  lantern.position.set(0.082, 0.06, 0.074);
  figure.add(lantern);
  const metal = toonColor('#2c2a2e');
  const glass = new THREE.MeshBasicMaterial({ color: '#e9e2c4' });
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.026, 0.02), glass);
  lantern.add(pane);
  for (const y of [-0.015, 0.015]) {
    const plate = inked(new THREE.BoxGeometry(0.026, 0.004, 0.026), metal, 1.1);
    plate.position.y = y;
    lantern.add(plate);
  }
  const roof = inked(new THREE.ConeGeometry(0.02, 0.014, 4), metal, 1.1);
  roof.position.y = 0.024;
  roof.rotation.y = Math.PI / 4;
  lantern.add(roof);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.007, 0.0018, 6, 12), metal);
  ring.position.y = 0.034;
  lantern.add(ring);
  //head with ears, rosy cheeks, a big round nose and small dark eyes under bushy white brows
  part(new THREE.SphereGeometry(0.046, 18, 14), skin, [0, 0.2, 0.004]);
  for (const s of [-1, 1]) {
    part(new THREE.SphereGeometry(0.012, 10, 8), skin, [s * 0.046, 0.2, 0], 1.08).scale.set(0.5, 1, 0.8);
    part(new THREE.SphereGeometry(0.013, 10, 8), '#ef9c95', [s * 0.027, 0.192, 0.036], 1.0).scale.set(1, 0.7, 0.5);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), new THREE.MeshBasicMaterial({ color: '#141216' }));
    eye.position.set(s * 0.016, 0.204, 0.043);
    figure.add(eye);
    const brow = part(new THREE.CapsuleGeometry(0.005, 0.016, 3, 6), white, [s * 0.018, 0.215, 0.041], 1.15);
    brow.rotation.z = Math.PI / 2 - s * 0.3;
  }
  part(new THREE.SphereGeometry(0.017, 12, 10), '#ea9f88', [0, 0.193, 0.051], 1.1);
  //long beard with wavy edges, ending in a point on the belly
  const beardProfile = [[0.001, -0.085], [0.016, -0.07], [0.034, -0.04], [0.046, -0.01], [0.048, 0.012], [0.03, 0.026], [0.001, 0.028]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const beardGeo = new THREE.LatheGeometry(beardProfile, 28);
  const bp = beardGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const z = bp.getZ(i);
    const wave = 1 + 0.1 * Math.sin(Math.atan2(z, x) * 9);
    bp.setXYZ(i, x * wave, bp.getY(i), z * wave);
  }
  beardGeo.computeVertexNormals();
  const beard = part(beardGeo, white, [0, 0.158, 0.04]);
  beard.rotation.x = 0.35;
  beard.scale.set(1, 1, 0.7);
  //moustache curling out to both sides under the nose
  for (const s of [-1, 1]) {
    const tip = part(new THREE.CapsuleGeometry(0.008, 0.022, 4, 8), white, [s * 0.018, 0.179, 0.071], 1.1);
    tip.rotation.z = s * 1.15;
  }
  //pointed cap, the tip bent over to one side, with a rolled brim
  const capCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.234, 0), new THREE.Vector3(0, 0.308, -0.012), new THREE.Vector3(0.012, 0.368, -0.024), new THREE.Vector3(0.056, 0.39, -0.022),
  ]);
  const capGeo = new THREE.TubeGeometry(capCurve, 24, 1, 18, false);
  const cp = capGeo.attributes.position;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < cp.count; i++) {
    const t = Math.floor(i / 19) / 24;
    capCurve.getPoint(t, centre);
    v.fromBufferAttribute(cp, i).sub(centre).multiplyScalar(0.053 * (1 - t) ** 1.15 + 0.004).add(centre);
    cp.setXYZ(i, v.x, v.y, v.z);
  }
  capGeo.computeVertexNormals();
  //outline hull scaled around the cap itself, not around the gnome's feet, or it slides off to one side
  const capCentre = new THREE.Vector3(0.02, 0.31, -0.014);
  capGeo.translate(-capCentre.x, -capCentre.y, -capCentre.z);
  const cap = inked(capGeo, toonColor('#d23a33'), 1.05);
  cap.position.copy(capCentre);
  figure.add(cap);
  part(new THREE.TorusGeometry(0.047, 0.009, 8, 28), '#b52c27', [0, 0.237, 0.002], 1.06).rotation.x = Math.PI / 2;
  figure.traverse((o) => {
    o.raycast = () => {};
  });
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.18;
  gnome.add(hit);
  return { gnome, figure, hit, glass };
}

//red toadstool with white dots, stays put next to where the gnome stands
function createToadstool() {
  const toadstool = new THREE.Group();
  const stem = inked(new THREE.CylinderGeometry(0.012, 0.016, 0.05, 12), toonColor('#f1ece0'), 1.1);
  stem.position.y = 0.025;
  toadstool.add(stem);
  const cap = inked(new THREE.SphereGeometry(0.034, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), toonColor('#d8302b'), 1.07);
  cap.scale.y = 0.7;
  cap.position.y = 0.046;
  toadstool.add(cap);
  const dot = new THREE.MeshBasicMaterial({ color: '#fbf7ee' });
  const random = seeded(4711);
  for (let i = 0; i < 9; i++) {
    const phi = random() * Math.PI * 2;
    const lift = 0.25 + random() * 1.0;
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 4), dot);
    spot.position.set(Math.sin(lift) * Math.cos(phi) * 0.034, 0.046 + Math.cos(lift) * 0.034 * 0.7, Math.sin(lift) * Math.sin(phi) * 0.034);
    spot.scale.y = 0.5;
    toadstool.add(spot);
  }
  toadstool.traverse((o) => {
    o.raycast = () => {};
  });
  return toadstool;
}

//the gnome stands next to the maple; clicked, he toddles off behind it and stays away for a while
function createShyGnome(home, hideout) {
  const { gnome, figure, hit, glass } = createGnome();
  gnome.position.copy(home);
  const group = new THREE.Group();
  group.add(gnome);
  const toadstool = createToadstool();
  toadstool.position.set(home.x + 0.13, 0, home.z + 0.08);
  group.add(toadstool);
  const unlit = new THREE.Color('#e9e2c4');
  const lit = new THREE.Color('#ffc65a');
  let state = 'home';
  let wait = 0;
  const homeTurn = -0.25;
  gnome.rotation.y = homeTurn;
  const walkTo = (target, dt) => {
    const dx = target.x - gnome.position.x;
    const dz = target.z - gnome.position.z;
    const distance = Math.hypot(dx, dz);
    gnome.rotation.y = Math.atan2(dx, dz);
    const step = Math.min(distance, dt * 0.35);
    gnome.position.x += (dx / Math.max(distance, 1e-6)) * step;
    gnome.position.z += (dz / Math.max(distance, 1e-6)) * step;
    return distance - step < 0.01;
  };
  return {
    group,
    //the lantern glows at night
    light(k) {
      glass.color.lerpColors(unlit, lit, k);
    },
    hits: (raycaster) => gnome.visible && state === 'home' && raycaster.intersectObject(hit).length > 0,
    scare() {
      if (state === 'home') {
        state = 'leaving';
      }
    },
    update(dt, time) {
      //little waddle while walking
      const walking = state === 'leaving' || state === 'returning';
      figure.rotation.z = walking ? Math.sin(time * 14) * 0.12 : 0;
      figure.position.y = walking ? Math.abs(Math.sin(time * 14)) * 0.012 : 0;
      if (state === 'leaving' && walkTo(hideout, dt)) {
        state = 'away';
        gnome.visible = false;
        wait = 20 + Math.random() * 25;
      } else if (state === 'away') {
        wait -= dt;
        if (wait <= 0) {
          state = 'returning';
          gnome.visible = true;
        }
      } else if (state === 'returning' && walkTo(home, dt)) {
        state = 'home';
        gnome.rotation.y = homeTurn;
      }
    },
  };
}

//snail shell: a coiled tube growing from a fine raised tip to a wide opening, brown with dark bands
//running along the whorls; widen above 1 makes the outline hull
function createSnailShellGeometry(widen) {
  //logarithmic spiral whose whorls just touch: each turn 2.33 times wider, tube 0.4 of the radius
  const turns = 3;
  const growth = 0.4286;
  const rMax = 0.016;
  const radiusAt = (t) => rMax * growth ** (turns * (1 - t));
  const points = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const angle = -t * turns * Math.PI * 2;
    const r = radiusAt(t);
    points.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, 0.007 * (1 - t)));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const segments = 160;
  const sides = 12;
  const geo = new THREE.TubeGeometry(curve, segments, 1, sides, false);
  const pos = geo.attributes.position;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  const colors = [];
  const base = new THREE.Color('#b07a43');
  const band = new THREE.Color('#5a3518');
  const light = new THREE.Color('#d6aa70');
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (sides + 1)) / segments;
    const around = ((i % (sides + 1)) / sides) * Math.PI * 2;
    //tube rings sit at equal arc length steps, so take the centre the same way
    curve.getPointAt(t, centre);
    const spiral = Math.hypot(centre.x, centre.y);
    v.fromBufferAttribute(pos, i).sub(centre).multiplyScalar(0.4 * spiral * widen + (widen > 1 ? 0.0004 : 0)).add(centre);
    pos.setXYZ(i, v.x, v.y, v.z);
    //two dark bands along the whorl, faint growth lines across it, paler towards the tip
    const stripe = Math.cos(around - 0.6) > 0.82 || Math.cos(around + 1.4) > 0.9;
    const growth = 0.9 + 0.1 * Math.sin(t * 140);
    const c = (stripe ? band.clone() : base.clone().lerp(light, (1 - spiral / rMax) * 0.6)).multiplyScalar(growth);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

//thin stalk between two points with a ball on its end
function snailFeeler(from, to, radius, tipRadius, material, tipMaterial) {
  const feeler = new THREE.Group();
  feeler.position.copy(from);
  const dir = to.clone().sub(from);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, dir.length(), 6), material);
  stalk.position.copy(dir.clone().multiplyScalar(0.5));
  stalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  feeler.add(stalk);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(tipRadius, 8, 6), tipMaterial);
  tip.position.copy(dir);
  feeler.add(tip);
  return feeler;
}

//glossy slime trail fading out behind the snail
function createSlimeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0.3)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 3, 128, 10);
  return new THREE.CanvasTexture(canvas);
}

//a garden snail creeping very slowly along the front of the stone wall, back and forth: a soft
//tapering body hugging the wall, raised head with long eye stalks, a banded coiled shell on its back
function createSnail(from, to, wallFront) {
  const snail = new THREE.Group();
  //local +z points out of the wall, it creeps along +x
  const body = new THREE.Group();
  snail.add(body);
  const profile = [[0.001, -0.05], [0.004, -0.042], [0.009, -0.022], [0.012, 0], [0.012, 0.026], [0.009, 0.04], [0.001, 0.046]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const footGeo = new THREE.LatheGeometry(profile, 18);
  footGeo.rotateZ(-Math.PI / 2);
  //skin darker and greyer on top, paler where it lies on the wall
  const fp = footGeo.attributes.position;
  const skin = [];
  const top = new THREE.Color('#8f7f69');
  const sole = new THREE.Color('#cdbca1');
  for (let i = 0; i < fp.count; i++) {
    const c = sole.clone().lerp(top, THREE.MathUtils.clamp(fp.getZ(i) / 0.012 * 0.5 + 0.5, 0, 1));
    skin.push(c.r, c.g, c.b);
  }
  footGeo.setAttribute('color', new THREE.Float32BufferAttribute(skin, 3));
  const skinMaterial = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient });
  const foot = inked(footGeo, skinMaterial, 1.1);
  foot.scale.set(1, 1, 0.6);
  foot.position.z = 0.006;
  body.add(foot);
  //head raised a little off the wall
  const head = inked(new THREE.SphereGeometry(0.0095, 14, 10), toonColor('#a8977c'), 1.12);
  head.scale.set(1.25, 0.95, 0.9);
  head.position.set(0.04, 0, 0.012);
  body.add(head);
  const stalkMaterial = toonColor('#9c8a70');
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: '#2a221c' });
  const feelers = [];
  for (const s of [-1, 1]) {
    const eyeStalk = snailFeeler(new THREE.Vector3(0.045, s * 0.004, 0.017), new THREE.Vector3(0.064, s * 0.013, 0.04), 0.0022, 0.0034, stalkMaterial, eyeMaterial);
    body.add(eyeStalk);
    feelers.push(eyeStalk);
    body.add(snailFeeler(new THREE.Vector3(0.049, s * 0.004, 0.009), new THREE.Vector3(0.06, s * 0.008, 0.013), 0.0014, 0.0018, stalkMaterial, stalkMaterial));
  }
  //the shell on its back, spiral facing out from the wall
  const shell = new THREE.Group();
  shell.add(new THREE.Mesh(createSnailShellGeometry(1.2), new THREE.MeshBasicMaterial({ color: '#1b1a20', side: THREE.BackSide })));
  shell.add(new THREE.Mesh(createSnailShellGeometry(1), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient })));
  shell.position.set(-0.006, 0.013, 0.012);
  //the wide opening turned down onto the body
  shell.rotation.z = -1.3;
  shell.scale.setScalar(1.2);
  snail.add(shell);
  const trail = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.016),
    new THREE.MeshBasicMaterial({ map: createSlimeTexture(), transparent: true, depthWrite: false }),
  );
  trail.position.set(-0.19, 0, 0.0008);
  snail.add(trail);
  snail.traverse((o) => {
    o.raycast = () => {};
  });
  //high on the wall, above the tall grass at its foot
  snail.position.set(from + 0.6, 0.44, wallFront + 0.004);
  let direction = 1;
  return {
    group: snail,
    update(dt, time) {
      //about a centimetre a second, with a slow stretch while creeping and gently waving eye stalks
      snail.position.x += direction * dt * 0.01;
      body.scale.x = 1 + Math.sin(time * 1.3) * 0.06;
      feelers.forEach((feeler, i) => {
        feeler.rotation.y = Math.sin(time * 0.9 + i * 1.7) * 0.25;
      });
      if (snail.position.x > to - 0.3 || snail.position.x < from + 0.3) {
        direction *= -1;
        snail.rotation.z = direction > 0 ? 0 : Math.PI;
      }
    },
  };
}

//scratched easter egg from Stinatz: dyed a light sky blue, then fine white patterns scratched in with a
//blade: bands round the middle, eight petalled rosettes, tulips, leafy tendrils and dots
function createStinatzEggTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7fb8ea';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;
  const line = (x0, y0, x1, y1) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  //double band round the middle with a zigzag between, and thin bands towards the ends
  for (const y of [120, 136]) {
    line(0, y, 512, y);
  }
  for (let x = 0; x < 512; x += 16) {
    line(x, 121, x + 8, 135);
    line(x + 8, 135, x + 16, 121);
  }
  for (const y of [48, 208]) {
    line(0, y, 512, y);
    for (let x = 4; x < 512; x += 10) {
      ctx.beginPath();
      ctx.arc(x, y + (y < 128 ? -5 : 5), 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  //rosettes in the upper half, tulips in the lower half, tendrils between them
  const rosette = (cx, cy, r) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.45, r * 0.16, a, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  };
  const tulip = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 28);
    ctx.quadraticCurveTo(cx - 3, cy + 10, cx, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 16);
    ctx.quadraticCurveTo(cx - 14, cy + 4, cx, cy + 2);
    ctx.quadraticCurveTo(cx + 14, cy + 4, cx + 12, cy - 16);
    ctx.lineTo(cx + 5, cy - 8);
    ctx.lineTo(cx, cy - 20);
    ctx.lineTo(cx - 5, cy - 8);
    ctx.closePath();
    ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + s * 10, cy + 18, 9, 3, -s * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  for (let i = 0; i < 4; i++) {
    const x = 64 + i * 128;
    rosette(x, 84, 30);
    tulip(x + 64, 172);
    //tendril with small leaves
    ctx.beginPath();
    ctx.moveTo(x + 30, 100);
    ctx.bezierCurveTo(x + 50, 70, x + 80, 110, x + 98, 80);
    ctx.stroke();
    for (const t of [0.3, 0.6]) {
      const px = x + 30 + t * 68;
      ctx.beginPath();
      ctx.ellipse(px, 90 - t * 8, 6, 2.2, 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let d = 0; d < 5; d++) {
      ctx.beginPath();
      ctx.arc(x + (d - 2) * 10, 160 + (d % 2) * 8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  //star rays round both tips
  for (const [y, dir] of [[0, 1], [256, -1]]) {
    for (let x = 0; x < 512; x += 21) {
      line(x, y, x + 10, y + dir * 26);
      line(x + 21, y, x + 10, y + dir * 26);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

//the egg lying in the grass, a little bigger than a real one so it can be found; clicking it shows a photo
function createStinatzEgg() {
  const group = new THREE.Group();
  const profile = [];
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI;
    //blunter at the bottom, narrower at the top
    profile.push(new THREE.Vector2(Math.max(0.0005, Math.sin(t) * 0.03 * (1 + 0.12 * Math.cos(t))), -Math.cos(t) * 0.042));
  }
  const egg = inked(new THREE.LatheGeometry(profile, 32), new THREE.MeshToonMaterial({ map: createStinatzEggTexture(), gradientMap: toonGradient }), 1.04);
  //lying on its side, half in the grass
  egg.rotation.set(0.15, 0.6, Math.PI / 2 - 0.25);
  egg.position.y = 0.028;
  group.add(egg);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.03;
  group.add(hit);
  return { group, hit };
}

//a ladybird: red dome with black dots and a black head
function createLadybird() {
  const bug = new THREE.Group();
  const shell = inked(new THREE.SphereGeometry(0.012, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toonColor('#d8262c'), 1.12);
  bug.add(shell);
  const black = new THREE.MeshBasicMaterial({ color: '#141216' });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), black);
  head.position.set(0, 0.002, 0.011);
  bug.add(head);
  for (const [x, z] of [[0.005, 0.003], [-0.005, 0.003], [0.006, -0.005], [-0.006, -0.005], [0, -0.008]]) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 6, 4), black);
    dot.position.set(x, 0.0095, z);
    bug.add(dot);
  }
  bug.traverse((o) => {
    o.raycast = () => {};
  });
  return bug;
}

//shiny black eye with a little white highlight
function critterEye(radius) {
  const eye = new THREE.Group();
  eye.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), new THREE.MeshBasicMaterial({ color: '#141216' })));
  const glint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.35, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  glint.position.set(radius * 0.3, radius * 0.4, radius * 0.75);
  eye.add(glint);
  return eye;
}

//inked sphere scaled into an ellipsoid, placed in the critter
function blob(parent, radius, color, position, scale = [1, 1, 1], outline = 1.06) {
  const mesh = inked(new THREE.SphereGeometry(radius, 18, 14), typeof color === 'string' ? toonColor(color) : color, outline);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

//fine short hairs combed along the face towards the spines, painted light and dark over a mid tone
function createFaceFurTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, 256, 256);
  const random = seeded(3131);
  ctx.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const x = random() * 256;
    const y = random() * 256;
    const shade = Math.floor(170 + random() * 85);
    ctx.strokeStyle = `rgb(${shade}, ${shade}, ${shade})`;
    ctx.lineWidth = 1 + random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (random() - 0.5) * 4, y - 6, x + (random() - 0.5) * 6, y - 10 - random() * 8);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//a soft tuft of fine wavy hairs fanning out from the top, for fur hanging down
function createFurTuftTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const random = seeded(3232);
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x0 = 22 + random() * 20;
    const x1 = 4 + random() * 56;
    const y1 = 30 + random() * 32;
    const shade = Math.floor(190 + random() * 65);
    ctx.strokeStyle = `rgb(${shade}, ${shade}, ${shade})`;
    ctx.lineWidth = 1.2 + random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + (random() - 0.5) * 10, y1 * 0.4, x1 + (random() - 0.5) * 10, y1 * 0.7, x1, y1);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//hedgehog: light brown face and belly, a dark coat of spines lying back like roof tiles,
//each spine dark at the root and pale at the tip, pointed snout with a shiny black nose
function createHedgehogModel() {
  const hedgehog = new THREE.Group();
  const body = new THREE.Group();
  hedgehog.add(body);
  const face = '#e6b882';
  //belly mostly hidden under the coat
  blob(body, 0.06, face, [0, 0.036, -0.02], [0.95, 0.62, 1.2]);
  //head: one long tapering cone of a face coming out from under the spines, nose tipped down a little
  const head = new THREE.Group();
  head.position.set(0, 0.04, 0.035);
  head.rotation.x = 0.28;
  body.add(head);
  const faceProfile = [[0.001, -0.03], [0.036, -0.024], [0.044, 0], [0.04, 0.026], [0.028, 0.052], [0.017, 0.076], [0.012, 0.091], [0.009, 0.099], [0.001, 0.103]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const faceGeo = new THREE.LatheGeometry(faceProfile, 22);
  faceGeo.rotateX(Math.PI / 2);
  //like a real one: light grey brown cheeks and forehead, darkening to an almost black snout
  const cheek = new THREE.Color('#b9a084');
  const muzzle = new THREE.Color('#8a6e55');
  const snoutTip = new THREE.Color('#3a2b23');
  const fp = faceGeo.attributes.position;
  const faceColors = [];
  for (let i = 0; i < fp.count; i++) {
    const t = THREE.MathUtils.clamp((fp.getZ(i) + 0.01) / 0.1, 0, 1);
    const c = t < 0.5 ? cheek.clone().lerp(muzzle, t * 2) : muzzle.clone().lerp(snoutTip, (t - 0.5) * 2);
    faceColors.push(c.r, c.g, c.b);
  }
  faceGeo.setAttribute('color', new THREE.Float32BufferAttribute(faceColors, 3));
  const faceMesh = inked(faceGeo, new THREE.MeshToonMaterial({ vertexColors: true, map: createFaceFurTexture(), gradientMap: toonGradient }), 1.03);
  faceMesh.scale.set(1, 0.85, 1);
  head.add(faceMesh);
  const nose = critterEye(0.0105);
  nose.position.set(0, 0.002, 0.101);
  nose.scale.set(1.15, 0.9, 1);
  head.add(nose);
  for (const s of [-1, 1]) {
    //big shiny eye in a dark mask running down towards the snout
    blob(head, 0.012, '#4a382d', [s * 0.024, 0.013, 0.04], [0.3, 0.8, 1.25], 1.0).rotation.y = s * 0.6;
    const eye = critterEye(0.0085);
    eye.position.set(s * 0.028, 0.014, 0.04);
    eye.rotation.y = s * 0.7;
    head.add(eye);
    //small round ears at the edge of the spines
    blob(head, 0.011, '#a88d72', [s * 0.034, 0.03, 0.004], [1, 1, 0.5], 1.06);
    //little dark feet peeking out underneath
    blob(body, 0.011, '#4a3a30', [s * 0.03, 0.008, 0.045], [1, 0.6, 1.3], 1.0);
    blob(body, 0.011, '#4a3a30', [s * 0.032, 0.008, -0.06], [1, 0.6, 1.3], 1.0);
  }
  //the coat: a dark dome over the back, covered with banded spines
  const coat = blob(body, 0.07, '#4a3224', [0, 0.045, -0.035], [1, 0.9, 1.35], 1.04);
  const spineGeo = new THREE.ConeGeometry(0.0055, 0.046, 4);
  spineGeo.translate(0, 0.023, 0);
  const colors = [];
  const root = new THREE.Color('#2e1d14');
  const tip = new THREE.Color('#9c7a52');
  const sp = spineGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const c = root.clone().lerp(tip, Math.max(0, (sp.getY(i) - 0.028) / 0.022));
    colors.push(c.r, c.g, c.b);
  }
  spineGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const count = 720;
  const spines = new THREE.InstancedMesh(spineGeo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient }), count);
  const random = seeded(7272);
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  let n = 0;
  while (n < count) {
    //a point on the upper part of the coat ellipsoid, also over the forehead but not over the face
    normal.set(random() * 2 - 1, random() * 1.3 - 0.35, random() * 2 - 1);
    if (normal.lengthSq() > 1 || normal.lengthSq() < 0.05) {
      continue;
    }
    normal.normalize();
    if (normal.y < -0.3 || (normal.z > 0.45 && normal.y < 0.4 && Math.abs(normal.x) < 0.5)) {
      continue;
    }
    position.set(normal.x * 0.066, 0.045 + normal.y * 0.06, -0.035 + normal.z * 0.09);
    //lying back along the body, a little spread out
    dir.copy(normal).multiplyScalar(0.55).add(new THREE.Vector3(0, 0.12, -1)).normalize();
    dir.x += (random() - 0.5) * 0.3;
    dir.y += (random() - 0.5) * 0.3;
    dir.normalize();
    quaternion.setFromUnitVectors(up, dir);
    matrix.compose(position, quaternion, new THREE.Vector3(1, 0.8 + random() * 0.45, 1));
    spines.setMatrixAt(n++, matrix);
  }
  //and a skirt of soft fur hanging out under the rim of the spines: cards with fine painted hairs
  const tuftGeo = new THREE.PlaneGeometry(0.034, 0.03);
  tuftGeo.translate(0, -0.012, 0);
  const tuftMaterial = new THREE.MeshToonMaterial({ map: createFurTuftTexture(), alphaTest: 0.35, side: THREE.DoubleSide, gradientMap: toonGradient });
  const skirt = new THREE.InstancedMesh(tuftGeo, tuftMaterial, 70);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  for (let i = 0; i < 70; i++) {
    const around = (i / 70) * Math.PI * 2 + random() * 0.08;
    position.set(Math.cos(around) * 0.064, 0.03, -0.035 + Math.sin(around) * 0.088);
    euler.set(-0.35, Math.atan2(position.x, position.z + 0.035), (random() - 0.5) * 0.3);
    quaternion.setFromEuler(euler);
    matrix.compose(position, quaternion, new THREE.Vector3(1, 0.8 + random() * 0.5, 1));
    skirt.setMatrixAt(i, matrix);
    skirt.setColorAt(i, new THREE.Color('#9c8268').multiplyScalar(0.8 + random() * 0.3));
  }
  body.add(skirt);
  spines.castShadow = true;
  body.add(spines);
  coat.raycast = () => {};
  if (isAutumn()) {
    //in autumn a few fallen leaves got caught on its spines: plain oval leaves with a pointed tip,
    //a midrib and a short stalk
    const shape = new THREE.Shape();
    const length = 0.05;
    const half = 0.014;
    shape.moveTo(0, -length / 2);
    for (let i = 1; i <= 20; i++) {
      const t = i / 20;
      shape.lineTo(half * Math.sin(Math.PI * t) ** 0.8 * (1 - 0.25 * t), -length / 2 + t * length);
    }
    for (let i = 19; i >= 0; i--) {
      const t = i / 20;
      shape.lineTo(-half * Math.sin(Math.PI * t) ** 0.8 * (1 - 0.25 * t), -length / 2 + t * length);
    }
    const leafGeo = new THREE.ShapeGeometry(shape);
    const veinGeo = new THREE.PlaneGeometry(0.0018, length * 1.25);
    veinGeo.translate(0, -length * 0.12, 0);
    //[colour, vein colour, position, rotation, size]
    const leaves = [
      ['#d9622b', '#8a3414', [0.012, 0.13, -0.03], [-Math.PI / 2 + 0.2, 0.25, 0.6], 1],
      ['#e0a12e', '#93621a', [-0.03, 0.124, -0.07], [-Math.PI / 2 + 0.25, -0.35, 2.2], 0.85],
      ['#b8402a', '#6e2116', [0.036, 0.122, 0.005], [-Math.PI / 2 - 0.15, 0.45, -1.2], 0.75],
      //one stuck on its bottom
      ['#c9822f', '#7a4a18', [0.008, 0.065, -0.165], [0.5, Math.PI + 0.2, 0.5], 0.9],
    ];
    for (const [color, veinColor, position, rotation, size] of leaves) {
      const leaf = new THREE.Group();
      leaf.add(new THREE.Mesh(leafGeo, new THREE.MeshToonMaterial({ color, side: THREE.DoubleSide, gradientMap: toonGradient })));
      const vein = new THREE.Mesh(veinGeo, new THREE.MeshBasicMaterial({ color: veinColor, side: THREE.DoubleSide }));
      vein.position.z = 0.0004;
      leaf.add(vein);
      leaf.position.set(...position);
      leaf.rotation.set(...rotation);
      leaf.scale.setScalar(size);
      body.add(leaf);
    }
  }
  hedgehog.traverse((o) => {
    o.raycast = () => {};
  });
  return { hedgehog, body };
}

//red squirrel: slim chest and strong haunches, white chest and cheeks, tufted ears, big eyes and a
//huge bushy tail curling up over the back like a question mark, ragged at the edges
function createSquirrelModel() {
  const squirrel = new THREE.Group();
  const fur = toonColor('#b8602e');
  const cream = '#f1e3c8';
  blob(squirrel, 0.034, fur, [0, 0.055, 0.025], [0.85, 1, 1.25]);
  blob(squirrel, 0.042, fur, [0, 0.05, -0.03], [0.95, 0.95, 1.1]);
  blob(squirrel, 0.026, cream, [0, 0.05, 0.048], [0.8, 1, 0.6], 1.0);
  const legs = [];
  for (const s of [-1, 1]) {
    //strong hind leg, long foot and a slim front leg
    legs.push(blob(squirrel, 0.028, fur, [s * 0.03, 0.04, -0.03], [0.55, 1, 1.2], 1.05));
    legs.push(blob(squirrel, 0.012, fur, [s * 0.03, 0.008, -0.008], [0.8, 0.5, 2.2], 1.05));
    const leg = inked(new THREE.CapsuleGeometry(0.007, 0.035, 4, 8), fur, 1.1);
    leg.position.set(s * 0.018, 0.025, 0.052);
    leg.rotation.x = 0.25;
    squirrel.add(leg);
    legs.push(leg);
  }
  //head with a short muzzle, white cheeks, dark nose
  const head = new THREE.Group();
  head.position.set(0, 0.098, 0.068);
  squirrel.add(head);
  blob(head, 0.03, fur, [0, 0, 0], [0.95, 0.95, 1.05]);
  blob(head, 0.017, fur, [0, -0.008, 0.026], [1, 0.9, 1.1]);
  blob(head, 0.02, cream, [0, -0.02, 0.004], [1.1, 0.6, 0.9], 1.0);
  blob(head, 0.006, '#2a1c18', [0, -0.004, 0.044], [1.2, 1, 1], 1.0);
  for (const s of [-1, 1]) {
    const eye = critterEye(0.0085);
    eye.position.set(s * 0.019, 0.007, 0.021);
    eye.rotation.y = s * 0.45;
    head.add(eye);
    const ear = inked(new THREE.ConeGeometry(0.009, 0.028, 8), fur, 1.1);
    ear.position.set(s * 0.016, 0.032, -0.006);
    ear.rotation.z = -s * 0.2;
    head.add(ear);
    //dark tuft on the ear tip
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.016, 5), toonColor('#5a2a14'));
    tuft.position.set(s * 0.019, 0.05, -0.006);
    tuft.rotation.z = -s * 0.2;
    head.add(tuft);
  }
  //bushy tail: thick ragged tube from the rump up behind and curling over the back
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, -0.065), new THREE.Vector3(0, 0.07, -0.12), new THREE.Vector3(0, 0.15, -0.15),
    new THREE.Vector3(0, 0.23, -0.12), new THREE.Vector3(0, 0.26, -0.06), new THREE.Vector3(0, 0.235, -0.02),
  ]);
  const segments = 40;
  const sides = 16;
  const tailGeo = new THREE.TubeGeometry(tailCurve, segments, 1, sides, false);
  const tp = tailGeo.attributes.position;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < tp.count; i++) {
    const ring = Math.floor(i / (sides + 1));
    const t = ring / segments;
    const around = i % (sides + 1);
    tailCurve.getPoint(t, centre);
    //full in the middle, closing to a soft point at the end
    const thick = (0.012 + 0.036 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.85)) * Math.sqrt(Math.min(1, (1 - t) * 5));
    //fluffy locks twisting along the tail
    const tuft = 1 + 0.28 * Math.abs(Math.sin((around / sides) * Math.PI * 4 + t * 16)) * Math.min(1, t * 4);
    v.fromBufferAttribute(tp, i).sub(centre).multiplyScalar(thick * tuft).add(centre);
    tp.setXYZ(i, v.x, v.y, v.z);
  }
  tailGeo.computeVertexNormals();
  const tail = new THREE.Group();
  //wags around its root; the outline hull is scaled around the middle of the tail
  tail.position.set(0, 0.05, -0.065);
  tailGeo.translate(0, -0.16, 0.09);
  const tailMesh = inked(tailGeo, toonColor('#c46a33'), 1.04);
  tailMesh.position.set(0, 0.11, -0.025);
  tail.add(tailMesh);
  squirrel.add(tail);
  squirrel.traverse((o) => {
    o.raycast = () => {};
  });
  return { squirrel, tail, legs };
}

//winter: a loose heap of fallen leaves by the fence where the hedgehog sleeps. The heap is lumpy and full,
//leaves lie on it in layers and some stick up; it rises and falls a little while the hedgehog breathes.
//Now and then the leaves at a little opening at the front lift, and only its snout and face come out,
//sniff and look around, with a leaf still stuck on its head, then it slowly pulls back in
function createHedgehogInLeaves(at, facing) {
  const group = new THREE.Group();
  group.position.copy(at);
  group.rotation.y = facing;
  const random = seeded(8383);
  const heap = new THREE.Group();
  group.add(heap);
  //lumpy mound: a squashed ball with soft bumps, flat underneath
  const sx = 0.38;
  const sy = 0.24;
  const sz = 0.32;
  const bump = (x, y, z) => 1 + 0.1 * Math.sin(x * 17 + z * 5) * Math.sin(z * 13 + 1) + 0.06 * Math.sin(y * 21 + x * 9);
  const moundGeo = new THREE.IcosahedronGeometry(1, 4);
  const mp = moundGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i);
    const y = mp.getY(i);
    const z = mp.getZ(i);
    const k = bump(x, y, z);
    mp.setXYZ(i, x * sx * k, Math.max(y, -0.05) * sy * k, z * sz * k);
  }
  moundGeo.computeVertexNormals();
  heap.add(new THREE.Mesh(moundGeo, toonColor('#4e3420')));
  //the opening at the front, low down: a dark hollow between the leaves
  //only opens up while the hedgehog comes out; closed it is just a small dark gap
  const opening = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), new THREE.MeshBasicMaterial({ color: '#1e140c' }));
  opening.scale.set(0.3, 0.2, 1);
  opening.position.set(0, 0.06, sz * 0.97);
  opening.rotation.x = -0.25;
  heap.add(opening);
  //cupped oval leaves
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.04);
  leafShape.bezierCurveTo(0.026, -0.025, 0.024, 0.02, 0, 0.042);
  leafShape.bezierCurveTo(-0.024, 0.02, -0.026, -0.025, 0, -0.04);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    lp.setZ(i, 6 * lp.getX(i) * lp.getX(i) - 1.5 * lp.getY(i) * lp.getY(i));
  }
  leafGeo.computeVertexNormals();
  const leafMaterial = new THREE.MeshToonMaterial({ gradientMap: toonGradient, side: THREE.DoubleSide });
  const browns = ['#7a4a2a', '#8a5a32', '#6b3f24', '#9a6a3a', '#5e3a22', '#a8743c', '#b08048', '#704a2c'];
  const count = 1100;
  const leaves = new THREE.InstancedMesh(leafGeo, leafMaterial, count);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const twist = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  let n = 0;
  while (n < count) {
    //a point on the upper part of the mound, or loose on the grass around it
    dir.set(random() * 2 - 1, random(), random() * 2 - 1);
    if (dir.lengthSq() > 1 || dir.lengthSq() < 0.05) {
      continue;
    }
    dir.normalize();
    const loose = n > count * 0.9;
    //keep the opening at the front free
    if (!loose && dir.z > 0.85 && dir.y < 0.45 && Math.abs(dir.x) < 0.4) {
      continue;
    }
    const k = bump(dir.x, dir.y, dir.z) * (0.94 + random() * 0.1);
    const spread = loose ? 1.1 + random() * 0.35 : 1;
    const position = new THREE.Vector3(dir.x * sx * k * spread, loose ? 0.01 : dir.y * sy * k, dir.z * sz * k * spread);
    normal.set(dir.x / sx, loose ? 3 : dir.y / sy, dir.z / sz).normalize();
    //lying on the heap, turned every way; some stick up at an angle
    normal.add(new THREE.Vector3(random() - 0.5, 0, random() - 0.5).multiplyScalar(random() < 0.15 ? 2 : 0.6)).normalize();
    quaternion.setFromUnitVectors(zAxis, normal);
    twist.setFromAxisAngle(zAxis, random() * Math.PI * 2);
    quaternion.multiply(twist);
    matrix.compose(position, quaternion, new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + random() * 0.7));
    leaves.setMatrixAt(n, matrix);
    leaves.setColorAt(n, color.set(browns[Math.floor(random() * browns.length)]));
    n++;
  }
  heap.add(leaves);
  //a cap of snow on top, the hedgehog's opening at the front stays free
  const snowCap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), toonColor('#eef2f6'));
  snowCap.scale.set(sx * 0.85, sy * 0.45, sz * 0.75);
  snowCap.position.set(0, sy * 0.62, -sz * 0.08);
  heap.add(snowCap);
  //a few leaves hang over the opening and lift when the hedgehog pushes out
  const flaps = [];
  for (let i = 0; i < 5; i++) {
    const flap = new THREE.Group();
    flap.position.set((i - 2) * 0.035, 0.11 + (i % 2) * 0.012, sz * 0.93);
    const leaf = new THREE.Mesh(leafGeo, leafMaterial.clone());
    leaf.material.color.set(browns[i % browns.length]);
    leaf.position.y = -0.035;
    leaf.rotation.set(-0.3, 0, (i - 2) * 0.35);
    flap.add(leaf);
    heap.add(flap);
    flaps.push(flap);
  }
  //the hedgehog inside, facing out of the opening, with a leaf stuck on its head
  const { hedgehog, body } = createHedgehogModel();
  hedgehog.scale.setScalar(0.85);
  const stuck = new THREE.Mesh(leafGeo, leafMaterial.clone());
  stuck.material.color.set('#9a6a3a');
  stuck.position.set(0.01, 0.105, 0.0);
  stuck.rotation.set(-1.2, 0.3, 0.6);
  body.add(stuck);
  group.add(hedgehog);
  //only the face comes out past the front of the heap
  const hidden = new THREE.Vector3(0, 0.0, sz - 0.2);
  const out = new THREE.Vector3(0, 0.01, sz + 0.04);
  hedgehog.position.copy(hidden);
  //in -> out (comes out slowly) -> settle (stops looking round, snout to the front) -> back (ducks and
  //pulls in quickly) -> in; the leaves over the opening swing shut after it and the heap rustles
  let state = 'in';
  let wait = 6.5 + Math.random() * 12.5;
  let progress = 0;
  let look = 0;
  let duck = 0;
  let rustle = 0;
  const flapAngles = flaps.map(() => ({ angle: 0, speed: 0 }));
  return {
    group,
    update(dt, time) {
      wait -= dt;
      if (state === 'in' && wait <= 0) {
        state = 'out';
        wait = 5 + Math.random() * 4;
      } else if (state === 'out' && wait <= 0) {
        state = 'settle';
        wait = 0.6;
      } else if (state === 'settle' && wait <= 0) {
        state = 'back';
      }
      if (state === 'out') {
        progress = Math.min(1, progress + dt * 0.6);
      } else if (state === 'back') {
        progress = Math.max(0, progress - dt * 1.6);
        if (progress === 0) {
          state = 'in';
          wait = 15 + Math.random() * 21;
          rustle = 1;
        }
      }
      //out it eases in and out, back in it speeds up like a quick pull
      const eased = state === 'back' ? progress * progress * (1.5 - 0.5 * progress) : THREE.MathUtils.smoothstep(progress, 0, 1);
      hedgehog.position.lerpVectors(hidden, out, eased);
      hedgehog.visible = progress > 0;
      const open = Math.min(1, eased * 2);
      opening.scale.set(0.3 + 0.9 * open, 0.2 + 0.55 * open, 1);
      look = THREE.MathUtils.damp(look, state === 'out' ? 1 : 0, 3, dt);
      duck = THREE.MathUtils.damp(duck, state === 'back' || state === 'settle' ? 1 : 0, 6, dt);
      //sniffing nods and a slow look to either side while out; ducking the head before pulling in
      hedgehog.rotation.set(-0.12 * eased + Math.sin(time * 9) * 0.04 * look + 0.25 * duck * eased, Math.sin(time * 0.9) * 0.35 * look, 0);
      //the leaves over the opening lift as it comes out and swing shut after it with a little bounce
      flaps.forEach((flap, i) => {
        const f = flapAngles[i];
        const target = -Math.min(1, eased * 1.4) * (0.9 + (i % 2) * 0.3);
        f.speed += (target - f.angle) * 60 * dt;
        f.speed *= Math.exp(-7 * dt);
        f.angle += f.speed * dt;
        flap.rotation.x = f.angle;
      });
      //the heap breathes a little while it sleeps inside, and rustles once when it has crept back in
      rustle = Math.max(0, rustle - dt * 1.5);
      heap.scale.y = 1 + Math.sin(time * 1.1) * 0.012 * (1 - eased) + Math.sin(time * 24) * 0.02 * rustle;
      heap.rotation.z = Math.sin(time * 19) * 0.015 * rustle;
    },
  };
}

//at night a hedgehog snuffles along the metal fence: short trips, stops to sniff, then on again;
//by day it sleeps out of sight
function createHedgehog(area) {
  const { hedgehog, body } = createHedgehogModel();
  const random = seeded(7373);
  const target = new THREE.Vector3();
  const pick = () => target.set(area.x[0] + random() * (area.x[1] - area.x[0]), 0, area.z[0] + random() * (area.z[1] - area.z[0]));
  hedgehog.position.copy(pick());
  let pause = 2;
  let moving = false;
  return {
    group: hedgehog,
    update(dt, time, night) {
      //hedgehogs sleep through the winter
      hedgehog.visible = night > 0.6 && SEASON !== 'winter';
      if (!hedgehog.visible) {
        return;
      }
      if (!moving) {
        pause -= dt;
        body.rotation.x = Math.sin(time * 9) * 0.04;
        if (pause <= 0) {
          pick();
          moving = true;
        }
        return;
      }
      const dx = target.x - hedgehog.position.x;
      const dz = target.z - hedgehog.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.03) {
        moving = false;
        pause = 2 + random() * 5;
        return;
      }
      let turn = Math.atan2(dx, dz) - hedgehog.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      hedgehog.rotation.y += turn * Math.min(1, dt * 4);
      const step = Math.min(distance, dt * 0.16 * Math.max(0.2, Math.cos(turn)));
      hedgehog.position.x += Math.sin(hedgehog.rotation.y) * step;
      hedgehog.position.z += Math.cos(hedgehog.rotation.y) * step;
      //waddles from side to side
      body.rotation.z = Math.sin(time * 10) * 0.08;
      body.rotation.x = 0;
    },
  };
}

//pumpkin leaf painted for its card: five rounded lobes with a toothed edge, light veins fanning out from
//the stalk, green fading to a dry yellow brown towards the rim
function createPumpkinLeafTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size * 0.62;
  ctx.beginPath();
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * Math.PI * 2;
    //five lobes pointing up and to the sides, a notch at the stalk below, small teeth all round
    const lobes = 0.62 + 0.38 * Math.abs(Math.cos((a + Math.PI / 2) * 2.5)) ** 0.7;
    const notch = 1 - 0.55 * Math.exp(-(((a - Math.PI * 1.5) / 0.25) ** 2));
    const teeth = 1 + 0.035 * Math.sin(a * 60);
    const r = size * 0.46 * lobes * notch * teeth;
    const x = cx + Math.cos(a) * r;
    const y = cy - Math.sin(a) * r * 0.95;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.5);
  g.addColorStop(0, '#6f8a32');
  g.addColorStop(0.6, '#8f9a3a');
  g.addColorStop(1, '#a8873a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#3c3a1c';
  ctx.stroke();
  //veins: five main ones to the lobe tips, with side veins
  ctx.strokeStyle = 'rgba(225, 230, 170, 0.75)';
  ctx.lineCap = 'round';
  for (let v = 0; v < 5; v++) {
    const a = Math.PI / 2 + (v - 2) * 0.62;
    const tipX = cx + Math.cos(a) * size * 0.42;
    const tipY = cy - Math.sin(a) * size * 0.4;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    for (let s = 1; s <= 4; s++) {
      const t = s / 5;
      const bx = cx + (tipX - cx) * t;
      const by = cy + (tipY - cy) * t;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + side * 0.9) * 22 * (1 - t * 0.5), by - Math.sin(a + side * 0.9) * 22 * (1 - t * 0.5));
        ctx.stroke();
      }
    }
  }
  //a few dry brown spots
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = 'rgba(120, 80, 30, 0.35)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(i * 2.1) * 70, cy - Math.sin(i * 2.1) * 60, 8 + (i % 3) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//autumn pumpkin: deep ribs with darker grooves, a flattened top sunk in around a twisted woody stem,
//a curly tendril and a wilted leaf; at night a carved face appears whose openings glow from the candle
//inside, while the shell itself stays dark
function createPumpkin({ carved = true, ridgeColor = '#d9741c', grooveColor = '#8a3f0e', withLeaf = true } = {}) {
  const group = new THREE.Group();
  const radius = 0.16;
  const squash = 0.7;
  const ribs = 10;
  const geo = new THREE.SphereGeometry(radius, 60, 32);
  const pos = geo.attributes.position;
  const colors = [];
  const ridge = new THREE.Color(ridgeColor);
  const groove = new THREE.Color(grooveColor);
  const top = new THREE.Color('#a8661c');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    //rounded lobes with narrow grooves between them, a little uneven
    const lobe = Math.abs(Math.cos(angle * ribs / 2)) ** 0.45;
    const r = 0.86 + 0.14 * lobe + 0.015 * Math.sin(angle * 3 + 1);
    //top and bottom pulled in, the top sunk around the stem
    const h = y / radius;
    const sink = h > 0.75 ? (h - 0.75) * 0.5 : 0;
    pos.setXYZ(i, x * r, (y - sink * radius) * squash, z * r);
    const c = groove.clone().lerp(ridge, lobe);
    if (h > 0.8) {
      c.lerp(top, (h - 0.8) * 5);
    }
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const shell = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient });
  const body = inked(geo, shell, 1.03);
  body.position.y = radius * squash;
  group.add(body);
  //twisted woody stem, leaning a little
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.006, 0.035, 0.002), new THREE.Vector3(0.02, 0.06, -0.004), new THREE.Vector3(0.04, 0.072, -0.006),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 12, 0.016, 6, false);
  const stem = inked(stemGeo, toonColor('#5b4a2a'), 1.12);
  stem.position.set(0, radius * squash * 2 - 0.035, 0);
  group.add(stem);
  //curly tendril from the stem
  const curl = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const a = t * Math.PI * 5;
    const r = 0.035 * (1 - t * 0.6);
    curl.push(new THREE.Vector3(-0.02 - t * 0.06 + Math.cos(a) * r * 0.4, 0.02 + Math.sin(a) * r, Math.cos(a) * r));
  }
  const tendril = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl), 60, 0.0028, 5, false), toonColor('#5d6b2a'));
  tendril.position.copy(stem.position);
  group.add(tendril);
  //a wilting pumpkin leaf lying over the shoulder, cupped and drooping at the tip
  const leafGeo = new THREE.PlaneGeometry(0.13, 0.13, 10, 10);
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i);
    const y = lp.getY(i);
    lp.setZ(i, (x * x) * 4 - Math.max(0, y) * y * 5);
  }
  leafGeo.computeVertexNormals();
  const leaf = new THREE.Mesh(leafGeo, new THREE.MeshToonMaterial({ map: createPumpkinLeafTexture(), alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: toonGradient }));
  leaf.position.set(0.055, radius * squash * 2 - 0.005, 0.035);
  leaf.rotation.set(-Math.PI / 2 + 0.45, 0, 0.9);
  leaf.visible = withLeaf;
  group.add(leaf);
  //carved face: a dark cut edge with the glowing inside a little smaller in front of it
  const glow = new THREE.MeshBasicMaterial({ color: '#ffb43a', transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false });
  const cut = new THREE.MeshBasicMaterial({ color: '#4a1e06', transparent: true, opacity: 0, side: THREE.DoubleSide });
  const opening = (points, x, y, z) => {
    const shape = new THREE.Shape(points.map(([px, py]) => new THREE.Vector2(px, py)));
    const edge = new THREE.Mesh(new THREE.ShapeGeometry(shape), cut);
    edge.position.set(x, y, z);
    edge.scale.setScalar(1.18);
    const inner = new THREE.Mesh(new THREE.ShapeGeometry(shape), glow);
    inner.position.set(x, y, z + 0.002);
    face.add(edge, inner);
  };
  const face = new THREE.Group();
  face.position.set(0, radius * squash, radius * 0.94);
  for (const s of [-1, 1]) {
    opening([[-0.026, -0.014], [0.026, -0.014], [s * 0.008, 0.026]], s * 0.052, 0.04, -0.012);
  }
  opening([[-0.012, -0.009], [0.012, -0.009], [0, 0.012]], 0, 0.004, 0);
  const grin = [];
  for (let i = 0; i <= 10; i++) {
    const x = -0.078 + (i / 10) * 0.156;
    grin.push([x, -0.03 + 0.03 * (x / 0.078) ** 2 - (i % 2) * 0.014]);
  }
  for (let i = 10; i >= 0; i--) {
    const x = -0.078 + (i / 10) * 0.156;
    grin.push([x, -0.068 + 0.032 * (x / 0.078) ** 2 + (i % 2 === 1 && i > 2 && i < 8 ? 0.012 : 0)]);
  }
  opening(grin, 0, 0, -0.01);
  group.add(face);
  //soft glow just in front of the openings, no light on the shell
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: createWhiteGlowTexture(), color: '#ff9a2a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(0.32);
  halo.position.set(0, radius * squash, radius + 0.02);
  group.add(halo);
  group.traverse((o) => {
    o.raycast = () => {};
  });
  let lit = 0;
  return {
    group,
    apply(k) {
      //only the carved one gets a face and a candle
      lit = carved ? THREE.MathUtils.smoothstep(k, 0.3, 0.8) : 0;
      face.visible = lit > 0.01;
      halo.visible = face.visible;
    },
    update(time) {
      //an uneven candle flame
      const flicker = 0.78 + 0.12 * Math.sin(time * 11.3) * Math.sin(time * 7.1) + 0.1 * Math.sin(time * 23.7 + Math.sin(time * 3.1));
      glow.opacity = lit;
      cut.opacity = lit;
      glow.color.setRGB(1, 0.55 + 0.2 * flicker, 0.15 + 0.1 * flicker);
      halo.material.opacity = lit * 0.35 * flicker;
    },
  };
}

//in autumn and winter the squirrel lives in a knot hole in the willow trunk: now and then by day it
//pokes its head out, looks around for a while and ducks back in
function createSquirrelInHole(trunk) {
  const group = new THREE.Group();
  //on the side of the trunk facing the garden, above the back of the bench
  const holeY = 1.05;
  const phi = 0.25;
  const out = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi));
  const surface = new THREE.Vector3(trunk.x + 0.06 * holeY, holeY, trunk.z).addScaledVector(out, 0.15);
  const hole = new THREE.Group();
  hole.position.copy(surface);
  hole.rotation.y = phi;
  const dark = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), new THREE.MeshBasicMaterial({ color: '#140d08' }));
  dark.scale.y = 1.3;
  dark.position.z = 0.012;
  hole.add(dark);
  const rim = inked(new THREE.TorusGeometry(0.054, 0.013, 8, 24), toonColor('#5e4935'), 1.08);
  rim.scale.y = 1.3;
  rim.position.z = 0.01;
  hole.add(rim);
  group.add(hole);
  //the squirrel sits inside facing out, only its head reaches out of the hole
  const { squirrel, tail, legs } = createSquirrelModel();
  squirrel.visible = false;
  //tail and legs would poke out through the bark
  for (const part of [tail, ...legs]) {
    part.visible = false;
  }
  group.add(squirrel);
  const inside = surface.clone().addScaledVector(out, -0.17).setY(holeY - 0.098);
  const peeking = surface.clone().addScaledVector(out, -0.045).setY(holeY - 0.098);
  let state = 'hidden';
  let wait = 6 + Math.random() * 14;
  let progress = 0;
  return {
    group,
    update(dt, time, night) {
      wait -= dt;
      if (state === 'hidden' && wait <= 0 && night < 0.4) {
        state = 'out';
        squirrel.visible = true;
        wait = 3 + Math.random() * 4;
      } else if (state === 'out' && wait <= 0) {
        state = 'in';
      }
      progress = THREE.MathUtils.clamp(progress + (state === 'out' ? dt : -dt) * 1.6, 0, 1);
      squirrel.position.lerpVectors(inside, peeking, THREE.MathUtils.smoothstep(progress, 0, 1));
      //looking around while it is out
      squirrel.rotation.set(0, phi + Math.sin(time * 1.3) * 0.35 * progress, Math.sin(time * 0.8) * 0.08 * progress);
      if (state === 'in' && progress <= 0) {
        state = 'hidden';
        squirrel.visible = false;
        wait = 12 + Math.random() * 25;
      }
    },
  };
}

//by day now and then a squirrel scurries out from behind the willow trunk, up its left side into the
//crown, stays up there a while, then comes down again and slips back behind the trunk
function createSquirrel(trunk) {
  const { squirrel, tail } = createSquirrelModel();
  const random = seeded(9191);
  squirrel.visible = false;
  //angle round the trunk: PI is behind it as seen from the front, 1.5 PI its left flank
  const BEHIND = Math.PI;
  const FLANK = Math.PI * 1.5;
  //height where it comes round the trunk, above the back of the bench
  const ROUND_AT = 0.55;
  let phi = BEHIND;
  let state = 'hidden';
  let wait = 8 + random() * 20;
  //clinging to the bark, belly to the trunk, head up or down;
  //the trunk flares at its foot, then leans and thins towards the top
  const cling = (y, headUp) => {
    const r = y < 0.5 ? 0.27 - 0.18 * y : 0.2 - 0.04 * y;
    squirrel.position.set(trunk.x + 0.06 * y + Math.sin(phi) * r, y, trunk.z + Math.cos(phi) * r);
    squirrel.rotation.set(headUp ? -Math.PI / 2 : Math.PI / 2, headUp ? phi + Math.PI : phi, 0, 'YXZ');
  };
  return {
    group: squirrel,
    update(dt, time, night) {
      tail.rotation.x = Math.sin(time * 6) * 0.08;
      wait -= dt;
      const y = squirrel.position.y;
      if (state === 'hidden') {
        if (wait <= 0 && night < 0.4) {
          phi = BEHIND;
          squirrel.visible = true;
          state = 'out';
        }
      } else if (state === 'out') {
        phi = Math.min(FLANK, phi + dt * 2.2);
        cling(ROUND_AT, true);
        if (phi >= FLANK) {
          //a short look around before climbing on
          wait = 1.2 + random();
          state = 'peek';
        }
      } else if (state === 'peek') {
        squirrel.rotation.z = Math.sin(time * 5) * 0.15;
        if (wait <= 0) {
          state = 'up';
        }
      } else if (state === 'up') {
        cling(y + dt * 0.7, true);
        if (y > 1.55) {
          state = 'inCrown';
          squirrel.visible = false;
          wait = 12 + random() * 20;
        }
      } else if (state === 'inCrown') {
        if (wait <= 0) {
          squirrel.visible = true;
          state = 'down';
        }
      } else if (state === 'down') {
        cling(Math.max(ROUND_AT, y - dt * 0.7), false);
        if (y <= ROUND_AT) {
          state = 'back';
        }
      } else if (state === 'back') {
        phi = Math.max(BEHIND, phi - dt * 2.2);
        cling(ROUND_AT, false);
        if (phi <= BEHIND) {
          state = 'hidden';
          squirrel.visible = false;
          wait = 25 + random() * 40;
        }
      }
    },
  };
}

//summer: a little inflatable paddling pool on the lawn, blue and white rings with water and a rubber duck
function createPaddlingPool() {
  const pool = new THREE.Group();
  const lower = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.085, 16, 48), toonColor('#3f9ae0'));
  lower.rotation.x = Math.PI / 2;
  lower.position.y = 0.085;
  pool.add(lower);
  const upper = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 16, 48), toonColor('#f4f4f0'));
  upper.rotation.x = Math.PI / 2;
  upper.position.y = 0.24;
  pool.add(upper);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.48, 40), toonColor('#5fb6e8'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  pool.add(floor);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.47, 40), new THREE.MeshBasicMaterial({ color: '#8fd8f4', transparent: true, opacity: 0.8 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.2;
  pool.add(water);
  //rubber duck bobbing on the water
  const duck = new THREE.Group();
  blob(duck, 0.05, '#f6d23a', [0, 0.03, 0], [1, 0.75, 1.25]);
  blob(duck, 0.032, '#f6d23a', [0, 0.08, 0.04]);
  const bill = inked(new THREE.ConeGeometry(0.015, 0.03, 8).rotateX(Math.PI / 2), toonColor('#f08a1e'), 1.1);
  bill.position.set(0, 0.075, 0.08);
  duck.add(bill);
  for (const s of [-1, 1]) {
    const eye = critterEye(0.006);
    eye.position.set(s * 0.018, 0.09, 0.065);
    duck.add(eye);
  }
  duck.position.set(0.15, 0.2, -0.1);
  pool.add(duck);
  pool.traverse((o) => {
    o.raycast = () => {};
  });
  return {
    group: pool,
    update(time) {
      duck.position.y = 0.2 + Math.sin(time * 1.6) * 0.008;
      duck.rotation.set(Math.sin(time * 1.3) * 0.08, time * 0.15, Math.sin(time * 1.1) * 0.06);
      water.material.color.setHSL(0.54, 0.75, 0.74 + Math.sin(time * 0.9) * 0.02);
    },
  };
}

//blue and white striped canvas for the deck chair
function createDeckChairTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 8;
  const ctx = canvas.getContext('2d');
  const stripes = ['#2f6fc0', '#f4f2ea', '#2f6fc0', '#f4f2ea', '#e8b23a', '#f4f2ea', '#2f6fc0', '#f4f2ea'];
  stripes.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * 8, 0, 8, 8);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

//oiled beech: warm honey brown with fine darker grain running along the length
function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const random = seeded(4747);
  ctx.fillStyle = '#c4915a';
  ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 26; i++) {
    const x = random() * 64;
    ctx.strokeStyle = random() < 0.7 ? 'rgba(120, 72, 36, 0.35)' : 'rgba(236, 196, 140, 0.35)';
    ctx.lineWidth = 0.6 + random() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= 256; y += 16) {
      ctx.lineTo(x + Math.sin(y * 0.03 + i) * 2.5, y);
    }
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const WOOD_INK = new THREE.MeshBasicMaterial({ color: '#4a2f1c', side: THREE.BackSide });

//summer: a classic folding deck chair - main frame leaning back from the front feet, a seat frame crossing it
//and a back leg frame, joined with brass bolts and round dowels, the striped canvas slung from the top dowel
//to the front one and sagging into a deep seat
function createDeckChair() {
  const chair = new THREE.Group();
  const wood = new THREE.MeshToonMaterial({ map: createWoodTexture(), gradientMap: toonGradient });
  const up = new THREE.Vector3(0, 0, 1);
  //a rounded wooden slat between two points in the side plane (y, z), at the given x
  const slat = (x, [y0, z0], [y1, z1], width = 0.045, depth = 0.022) => {
    const from = new THREE.Vector3(x, y0, z0);
    const to = new THREE.Vector3(x, y1, z1);
    const length = from.distanceTo(to);
    const geo = new RoundedBoxGeometry(depth, width, length, 2, 0.007);
    const beam = new THREE.Group();
    const mesh = new THREE.Mesh(geo, wood);
    mesh.castShadow = true;
    //thin dark brown outline of even width
    const hull = new THREE.Mesh(geo, WOOD_INK);
    hull.scale.set(1 + 0.006 / depth, 1 + 0.006 / width, 1 + 0.006 / length);
    beam.add(mesh, hull);
    beam.position.copy(from).lerp(to, 0.5);
    beam.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize());
    chair.add(beam);
  };
  const dowel = (y, z, length) => {
    const geo = new THREE.CylinderGeometry(0.014, 0.014, length, 10).rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, wood);
    mesh.position.set(0, y, z);
    chair.add(mesh);
  };
  const bolt = (x, y, z) => {
    const geo = new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10).rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, toonColor('#c9a24a'));
    mesh.position.set(x, y, z);
    chair.add(mesh);
  };
  const top = [0.98, -0.38];
  const seatFront = [0.4, 0.55];
  for (const s of [-1, 1]) {
    //main frame from the front feet up to the top of the back
    slat(s * 0.27, [0, 0.42], top);
    //back legs from the middle of the main frame down to the ground behind
    slat(s * 0.24, [0.5, 0.04], [0, -0.6]);
    //seat frame from the front dowel back and down, resting in a notch on the back legs
    slat(s * 0.3, seatFront, [0.2, -0.32]);
    bolt(s * 0.29, 0.5, 0.03);
    bolt(s * 0.32, 0.33, 0.22);
  }
  dowel(top[0], top[1], 0.6);
  dowel(seatFront[0], seatFront[1], 0.66);
  dowel(0.07, 0.385, 0.56);
  dowel(0.08, -0.5, 0.5);
  dowel(0.42, -0.08, 0.5);
  //canvas: from the top dowel down and forwards to the front dowel, sagging into a seat
  const cloth = new THREE.PlaneGeometry(0.46, 1.0, 1, 20);
  const cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const v = 0.5 - cp.getY(i);
    const sag = Math.sin(Math.PI * Math.pow(v, 0.75)) * 0.22;
    cp.setXYZ(i, cp.getX(i), THREE.MathUtils.lerp(top[0], seatFront[0], v) - sag + 0.016, THREE.MathUtils.lerp(top[1], seatFront[1], v) - sag * 0.35);
  }
  cloth.computeVertexNormals();
  const canvas = new THREE.Mesh(cloth, new THREE.MeshToonMaterial({ map: createDeckChairTexture(), gradientMap: toonGradient, side: THREE.DoubleSide }));
  canvas.castShadow = true;
  chair.add(canvas);
  chair.traverse((o) => {
    o.raycast = () => {};
  });
  return chair;
}

//---------- fairy lights ----------

function createGlowTextureWarm() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 240, 200, 1)');
  g.addColorStop(0.25, 'rgba(255, 205, 120, 0.6)');
  g.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

//two garlands of small warm bulbs hung around the willow in sagging swags on a thin dark wire;
//by day just little bulbs, at night they glow, twinkle softly and light the bench a little
function createFairyLights(crown, random) {
  const group = new THREE.Group();
  const [a, , c] = crown.radii;
  const points = [];
  const bulbs = [];
  //[height, radius factor, swags around, sag]
  //hung a little inside the curtain of rods, so by day the leaves mostly hide them
  for (const [y, factor, swags, sag] of [[2.05, 0.84, 7, 0.22], [1.45, 0.9, 8, 0.2]]) {
    const wire = [];
    const steps = 240;
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * Math.PI * 2 + y;
      const swag = (i / steps) * swags;
      const droop = Math.sin((swag - Math.floor(swag)) * Math.PI) * sag;
      const point = new THREE.Vector3(Math.cos(angle) * a * factor, y - droop, Math.sin(angle) * c * factor);
      wire.push(point);
      if (i % 3 === 0 && i < steps) {
        bulbs.push(point);
      }
    }
    points.push(wire);
  }
  const wireMaterial = new THREE.LineBasicMaterial({ color: '#2f3a28', transparent: true, opacity: 0 });
  for (const wire of points) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), wireMaterial);
    line.raycast = () => {};
    group.add(line);
  }
  //the bulbs themselves, warm white and golden in turn
  const bulbMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 });
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), bulbMaterial, bulbs.length);
  //over christmas the garlands are colourful
  const christmas = isChristmas();
  const tints = christmas ? FESTIVE_COLORS : [new THREE.Color('#fff1cf'), new THREE.Color('#ffc766')];
  const matrix = new THREE.Matrix4();
  bulbs.forEach((p, i) => {
    bulbMesh.setMatrixAt(i, matrix.makeTranslation(p.x, p.y - 0.02, p.z));
    bulbMesh.setColorAt(i, tints[i % tints.length]);
  });
  bulbMesh.raycast = () => {};
  group.add(bulbMesh);
  //glow around each bulb at night
  const glowPositions = new Float32Array(bulbs.length * 3);
  bulbs.forEach((p, i) => glowPositions.set([p.x, p.y - 0.02, p.z], i * 3));
  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute('position', new THREE.BufferAttribute(glowPositions, 3));
  if (christmas) {
    const glowColors = new Float32Array(bulbs.length * 3);
    bulbs.forEach((p, i) => tints[i % tints.length].toArray(glowColors, i * 3));
    glowGeometry.setAttribute('color', new THREE.BufferAttribute(glowColors, 3));
  }
  const glowMaterial = new THREE.PointsMaterial({
    map: christmas ? createWhiteGlowTexture() : createGlowTextureWarm(),
    vertexColors: christmas,
    size: 0.22,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  const glow = new THREE.Points(glowGeometry, glowMaterial);
  glow.raycast = () => {};
  group.add(glow);
  //a little warm light on the bench and the ground under the tree
  const light = new THREE.PointLight('#ffc773', 0, 4, 1.8);
  light.position.set(0, 1.4, 0.6);
  group.add(light);
  //and a softer one reaching out to the metal fence, where the hedgehog comes by
  const fenceLight = new THREE.PointLight('#ffc773', 0, 4.5, 1.6);
  fenceLight.position.set(-1.6, 0.9, 0.8);
  group.add(fenceLight);
  let night = 0;
  const phase = random() * 10;
  return {
    group,
    apply(k) {
      //by day wire and bulbs stay out of sight; they show up with the dusk and glow at night
      bulbMaterial.color.setRGB(0.32 + k * 0.68, 0.36 + k * 0.64, 0.26 + k * 0.74);
      //fade in slowly through the dusk instead of popping up
      const shown = THREE.MathUtils.smoothstep(k, 0.05, 0.6);
      wireMaterial.opacity = shown;
      bulbMaterial.opacity = shown;
      group.visible = shown > 0.001;
      //glow and light follow the same fade
      night = shown;
    },
    update(time) {
      //only a slow, gentle breathing of the light
      const twinkle = 0.95 + 0.05 * Math.sin(time * 0.7 + phase) * Math.sin(time * 1.1);
      glowMaterial.opacity = night * twinkle;
      light.intensity = night * 1.6 * twinkle;
      fenceLight.intensity = night * 1.3 * twinkle;
    },
  };
}

//---------- all together ----------

export function createNature({ isFree, fence, garden, nightTint, maple: mapleSpot, willow: willowSpot }) {
  treeSnowMaterials.length = 0;
  const random = seeded(99);
  const group = new THREE.Group();
  const plants = createPlants(isFree, fence, garden);
  group.add(plants);
  const maple = createMaple(mapleSpot.position);
  //a bit taller than wide, the gravel and its edging stay flat on the ground
  maple.group.scale.set(1, 1.35, 1);
  const willow = createWillow(willowSpot.position);
  //a mouse scurrying around under the willow, never through the trunk or the fence on the left
  const willowAt = willowSpot.position;
  const mouse = createMouse(willowAt, 1.6, (x, z) => Math.hypot(x - willowAt.x, z - willowAt.z) < 0.5 || x < -6.25);
  group.add(mouse.group);
  //little hidden things to discover: a gnome peeking out behind the maple, a snail on the stone wall,
  //a ladybird on the armrest of the bench
  const maplePos = mapleSpot.position;
  const gnome = createShyGnome(
    new THREE.Vector3(maplePos.x + 0.98, 0, maplePos.z - 0.2),
    //behind the maple as seen from the fence
    new THREE.Vector3(maplePos.x + 0.15, 0, maplePos.z - 0.95),
  );
  //the gnome is put away over winter
  gnome.group.visible = SEASON !== 'winter';
  group.add(gnome.group);
  //in autumn a group of pumpkins sits left of the bench, the big carved one in front facing the viewer
  const pumpkins = isAutumn()
    ? [
      [createPumpkin(), [-0.62, 0.55], 0.35, 1],
      [createPumpkin({ carved: false, ridgeColor: '#e39a2a', grooveColor: '#9a5a12', withLeaf: false }), [-0.95, 0.3], 1.4, 0.75],
      [createPumpkin({ carved: false, ridgeColor: '#c9561a', grooveColor: '#7a300c' }), [-0.88, 0.74], 2.6, 0.62],
      //two more behind them, a pale yellow one and a dark green one
      [createPumpkin({ carved: false, ridgeColor: '#e8b84a', grooveColor: '#a8721a', withLeaf: false }), [-0.75, -0.08], 0.9, 0.8],
      [createPumpkin({ carved: false, ridgeColor: '#86a04a', grooveColor: '#4a5f24' }), [-1.25, 0.32], 2.0, 0.72],
    ].map(([pumpkin, [dx, dz], turn, size]) => {
      pumpkin.group.position.set(willowAt.x + dx, 0, willowAt.z + dz);
      pumpkin.group.rotation.y = turn;
      pumpkin.group.scale.setScalar(size);
      group.add(pumpkin.group);
      return pumpkin;
    })
    : [];
  //summer: a paddling pool and a deck chair on the lawn left of the path
  const pool = SEASON === 'sommer' ? createPaddlingPool() : null;
  if (pool) {
    pool.group.position.set(-3.9, 0, -2.3);
    group.add(pool.group);
    const chair = createDeckChair();
    chair.position.set(-5.0, 0, -1.6);
    chair.scale.setScalar(0.8);
    chair.rotation.y = 0.7;
    group.add(chair);
  }
  //in spring a scratched Stinatz easter egg lies in the grass in front of the bench
  const egg = isSpring() ? createStinatzEgg() : null;
  if (egg) {
    egg.group.position.set(willowAt.x + 0.18, 0, willowAt.z + 0.95);
    egg.group.scale.setScalar(1.3);
    group.add(egg.group);
  }
  //a hedgehog snuffling along the metal fence at night, a squirrel climbing the willow by day in spring and
  //summer, peeking out of its knot hole in autumn and winter
  //in winter it sleeps in a heap of leaves by the fence, level with the bench, peeking out now and then
  const winter = SEASON === 'winter';
  const hedgehog = winter
    ? createHedgehogInLeaves(new THREE.Vector3(garden.fence.x + 0.55, 0, willowAt.z + 0.42), 0.5)
    : createHedgehog({ x: [garden.fence.x + 0.2, garden.fence.x + 0.28], z: [-7, -1.6] });
  group.add(hedgehog.group);
  const squirrel = SEASON === 'herbst' || SEASON === 'winter' ? createSquirrelInHole(willowAt) : createSquirrel(willowAt);
  group.add(squirrel.group);
  const snail = createSnail(fence.from, fence.to, fence.front - 0.04);
  //snails hide away over winter
  snail.group.visible = SEASON !== 'winter';
  group.add(snail.group);
  const ladybird = createLadybird();
  ladybird.position.set(willowAt.x - 0.286, 0.343, willowAt.z + 0.47);
  ladybird.rotation.y = -0.6;
  //ladybirds overwinter hidden away
  ladybird.visible = SEASON !== 'winter';
  group.add(ladybird);
  group.add(willow.group);
  group.add(maple.group);
  const plantMaterial = plants.children[0].material;
  const white = new THREE.Color('#ffffff');
  //upright cards catch less light than the ground, so they darken less
  const nightGlow = nightTint.clone().lerp(white, 0.45);

  const butterflyArea = { x: [-5, 6], y: [0.35, 1.7], z: [-1.5, 3.5] };
  const beeArea = { x: [-3, 4], y: [0.2, 0.6], z: [0.3, 1.6] };
  const butterflies = BUTTERFLY_PATTERNS.map((pattern) => createButterfly(pattern, random));
  const bees = [createBee(random), createBee(random)];
  for (const flyer of [...butterflies, ...bees]) {
    const area = flyer.bee ? beeArea : butterflyArea;
    flyer.root.position.set(area.x[0] + random() * 8, area.y[0] + 0.3, area.z[0] + random());
    group.add(flyer.root);
  }
  const fireflies = createFireflies(random, 30);
  for (const fly of fireflies) {
    group.add(fly.sprite);
  }

  let night = 0;
  return {
    group,
    hitsGnome: (raycaster) => gnome.group.visible && gnome.hits(raycaster),
    scareGnome: () => gnome.scare(),
    hitsEgg: (raycaster) => Boolean(egg) && raycaster.intersectObject(egg.hit).length > 0,
    //k: 0 = day, 1 = night
    apply(k) {
      night = k;
      plantMaterial.color.lerpColors(white, nightGlow, k);
      willow.apply(k, nightTint);
      for (const material of treeSnowMaterials) {
        material.color.lerpColors(SNOW_DAY, SNOW_NIGHT, k * 0.75);
      }
      gnome.light(k);
      for (const pumpkin of pumpkins) {
        pumpkin.apply(k);
      }
    },
    update(dt, time) {
      windTime.value = time;
      maple.update(time, dt);
      willow.update(time, dt);
      mouse.update(dt, time);
      snail.update(dt, time);
      gnome.update(dt, time);
      for (const pumpkin of pumpkins) {
        pumpkin.update(time);
      }
      hedgehog.update(dt, time, night);
      pool?.update(time);
      squirrel.update(dt, time, night);
      //no butterflies and bees in the rain, in winter, from mid October or at night; in early autumn only
      //a few; checked every frame, so a rebuilt scene never shows them before the first day/night change
      const flying = night < 0.5 && (!WEATHER.rain || Boolean(WEATHER.april)) && SEASON !== 'winter' && !isLateAutumn();
      butterflies.forEach((butterfly, i) => {
        butterfly.root.visible = flying && (!isAutumn() || i < 2);
      });
      bees.forEach((bee, i) => {
        bee.root.visible = flying && (!isAutumn() || i < 1);
      });
      if (flying) {
        for (const butterfly of butterflies) {
          flyTowards(butterfly, dt, time, butterflyArea, random);
        }
        for (const bee of bees) {
          flyTowards(bee, dt, time, beeArea, random);
        }
      }
      //no fireflies in winter
      const glow = SEASON === 'winter' ? 0 : THREE.MathUtils.smoothstep(night, 0.4, 1);
      for (const fly of fireflies) {
        fly.sprite.visible = glow > 0.01;
        if (!fly.sprite.visible) {
          continue;
        }
        const t = time * 0.4 + fly.phase;
        fly.sprite.position.set(
          fly.home.x + Math.sin(t) * 0.6,
          fly.home.y + Math.sin(t * 1.7) * 0.2,
          fly.home.z + Math.cos(t * 0.8) * 0.5,
        );
        //slow blinking
        fly.sprite.material.opacity = glow * (0.35 + 0.65 * Math.max(0, Math.sin(time * fly.blink + fly.phase)));
      }
    },
  };
}
