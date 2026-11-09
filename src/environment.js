import * as THREE from 'three';

import { createScenery } from './scenery.js';
import { SEASON, WEATHER, isNewYearsEve } from './season.js';
import { createFireworks, createShootingStar } from './festive.js';
import { FENCE_TOP, groundDrop } from './constants.js';
import { toonGradient } from './cats.js';
import { seasonGreen } from './palette.js';

export { FENCE_TOP };

//light and sky for day and night, built fresh for every scene because the weather can change
function makePresets() {
  const presets = {
    day: {
      sky: new THREE.Color('#9ccbea'),
      skyTop: new THREE.Color('#5aa3dc'),
      skyHorizon: new THREE.Color('#d3e8f2'),
      fog: new THREE.Color('#cfe3ef'),
      hemiSky: new THREE.Color('#ffffff'),
      hemiGround: new THREE.Color('#6d7a4a'),
      hemiIntensity: 1.4,
      sunColor: new THREE.Color('#fff1d6'),
      sunIntensity: 2.6,
      sunPos: new THREE.Vector3(4, 7, 3),
      grass: new THREE.Color('#7d9a4f'),
    },
    night: {
      //a deep blue rather than near black, so black fur and Odin's tufts still read against the sky
      sky: new THREE.Color('#1f2d4d'),
      skyTop: new THREE.Color('#0f1830'),
      skyHorizon: new THREE.Color('#3b4c78'),
      fog: new THREE.Color('#33436a'),
      hemiSky: new THREE.Color('#6f86bd'),
      hemiGround: new THREE.Color('#1a1f2b'),
      hemiIntensity: 1.05,
      sunColor: new THREE.Color('#b4c6ff'),
      sunIntensity: 1.5,
      sunPos: new THREE.Vector3(-4, 6, 2),
      grass: new THREE.Color('#33463a'),
    },
  };

  //summer: warmer, more golden light from a sun standing higher
  if (SEASON === 'sommer' && !WEATHER.overcast) {
    Object.assign(presets.day, {
      skyHorizon: new THREE.Color('#e6e6cf'),
      hemiSky: new THREE.Color('#fff2d8'),
      sunColor: new THREE.Color('#ffdca0'),
      sunIntensity: 2.9,
      sunPos: new THREE.Vector3(3, 9, 3),
    });
  }

  //overcast autumn days: a grey, hazy sky and soft light without hard sunshine
  if (WEATHER.overcast) {
    Object.assign(presets.day, {
      sky: new THREE.Color('#b9c6d1'),
      skyTop: new THREE.Color('#9aabbb'),
      skyHorizon: new THREE.Color('#dfe3e6'),
      fog: new THREE.Color('#d6dbdf'),
      hemiIntensity: 1.55,
      sunColor: new THREE.Color('#eef0f2'),
      sunIntensity: 1.3,
    });
    Object.assign(presets.night, {
      skyTop: new THREE.Color('#141b2c'),
      skyHorizon: new THREE.Color('#38425e'),
    });
  }
  return presets;
}

//meadows, pastures and dry patches around the garden, so the land is not one flat colour
const GROUND_PATCHES = ['#5f7d3c', '#7d9a4f', '#93ad5c', '#a7ad5c', '#c2b46e', '#7a9447', '#a4bc68', '#6c8a40'];
//the same land under snow in winter
const SNOW_PATCHES = ['#e2e9ef', '#eef2f6', '#f4f7fa', '#e8eef3', '#dde5ec', '#f0f4f7', '#e6ecf1', '#eaeff4'];

//smooth value noise, about 0..1
function valueNoise(seed) {
  const hash = (x, z) => {
    const s = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  return (x, z) => {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const u = (x - xi) * (x - xi) * (3 - 2 * (x - xi));
    const v = (z - zi) * (z - zi) * (3 - 2 * (z - zi));
    const a = hash(xi, zi);
    const b = hash(xi + 1, zi);
    const c = hash(xi, zi + 1);
    const d = hash(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

function paintGround(geo) {
  const colors = SEASON === 'winter' ? SNOW_PATCHES.map((c) => new THREE.Color(c)) : GROUND_PATCHES.map((c) => new THREE.Color(seasonGreen(c)));
  const coarse = valueNoise(1);
  const fine = valueNoise(2);
  const pos = geo.attributes.position;
  const out = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n = THREE.MathUtils.clamp(coarse(x / 16, z / 16) * 0.75 + fine(x / 5, z / 5) * 0.25, 0, 0.999) * (colors.length - 1);
    const k = Math.floor(n);
    c.lerpColors(colors[k], colors[k + 1], THREE.MathUtils.smoothstep(n - k, 0.3, 0.7));
    c.toArray(out, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
}

function createStars() {
  const count = 500;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 60;
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r * 0.6 + 2;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 20;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0, depthWrite: false, fog: false }));
}

function paintedSprite(size, draw, scale, position) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  sprite.scale.setScalar(scale);
  sprite.position.copy(position);
  return sprite;
}

function glow(color) {
  return (ctx, c) => {
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, `rgba(${color}, 0.55)`);
    g.addColorStop(0.3, `rgba(${color}, 0.22)`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c * 2, c * 2);
  };
}

function drawSun(ctx, c) {
  //bright soft disc whose edge melts into a warm glow, no outline and no rays
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, '#fffdf0');
  g.addColorStop(0.3, '#fff3c4');
  g.addColorStop(0.4, '#ffe9a0');
  g.addColorStop(0.44, 'rgba(255, 228, 150, 0.55)');
  g.addColorStop(0.6, 'rgba(255, 226, 150, 0.18)');
  g.addColorStop(1, 'rgba(255, 226, 150, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c * 2, c * 2);
}

function drawMoon(ctx, c) {
  //soft crescent: a pale disc with a second, slightly blurred disc cut out of it
  const r = c * 0.6;
  ctx.filter = `blur(${c * 0.012}px)`;
  const g = ctx.createRadialGradient(c - r * 0.4, c - r * 0.2, 0, c, c, r);
  g.addColorStop(0, '#fffdf0');
  g.addColorStop(1, '#f3e9c2');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.filter = `blur(${c * 0.03}px)`;
  ctx.beginPath();
  ctx.arc(c + r * 0.42, c - r * 0.22, r * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
}

const DUSK_HORIZON = new THREE.Color('#f3a27a');
const DUSK_TOP = new THREE.Color('#7d6aa6');

export function createEnvironment(scene) {
  const presets = makePresets();
  scene.background = new THREE.Color();
  //on overcast days the haze comes closer
  scene.fog = WEATHER.overcast ? new THREE.Fog(new THREE.Color(), 15, 48) : new THREE.Fog(new THREE.Color(), 18, 55);

  //sky dome with a gradient: deep blue overhead, hazy and light towards the horizon
  const skyUniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(95, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 top;
        uniform vec3 horizon;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 1.8, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizon, top, pow(h, 0.65)), 1.0);
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  skyDome.renderOrder = -1;
  skyDome.raycast = () => {};
  scene.add(skyDome);

  const hemi = new THREE.HemisphereLight();
  scene.add(hemi);

  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -8;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.02;
  sun.target.position.set(0, 1, 0);
  scene.add(sun, sun.target);

  //the ground colours are in the vertices; the material only darkens them for the night
  const grassMaterial = new THREE.MeshToonMaterial({ gradientMap: toonGradient, vertexColors: true });
  const nightGround = new THREE.Color(
    presets.night.grass.r / presets.day.grass.r,
    presets.night.grass.g / presets.day.grass.g,
    presets.night.grass.b / presets.day.grass.b,
  );
  const white = new THREE.Color('#ffffff');
  //behind the house the land falls away gently into the plain below
  const groundGeo = new THREE.PlaneGeometry(400, 400, 160, 200);
  groundGeo.rotateX(-Math.PI / 2);
  const groundPos = groundGeo.attributes.position;
  for (let i = 0; i < groundPos.count; i++) {
    groundPos.setY(i, groundDrop(groundPos.getZ(i)));
  }
  groundGeo.computeVertexNormals();
  paintGround(groundGeo);
  const ground = new THREE.Mesh(groundGeo, grassMaterial);
  ground.receiveShadow = true;
  scene.add(ground);

  const scenery = createScenery(scene);

  const stars = createStars();
  scene.add(stars);
  const shootingStar = createShootingStar();
  scene.add(shootingStar.object);
  const fireworks = createFireworks(isNewYearsEve());
  scene.add(fireworks.group);

  //sun and moon are painted cards with a soft halo behind them
  const moonPos = new THREE.Vector3(-9, 11, -30);
  const sunPos = new THREE.Vector3(8, SEASON === 'sommer' ? 12.5 : 9.5, -30);
  const moonHalo = paintedSprite(256, glow('190, 205, 255'), 8, moonPos);
  const moon = paintedSprite(512, drawMoon, 3.6, moonPos);
  const sunHalo = paintedSprite(256, glow('255, 230, 150'), 12, sunPos);
  const sunDisc = paintedSprite(512, drawSun, 7.5, sunPos);
  for (const sprite of [moonHalo, moon, sunHalo, sunDisc]) {
    scene.add(sprite);
  }

  //0 = day, 1 = night
  let current = 0;
  let target = 0;

  function apply(k) {
    const d = presets.day;
    const n = presets.night;
    scene.background.lerpColors(d.sky, n.sky, k);
    skyUniforms.top.value.lerpColors(d.skyTop, n.skyTop, k);
    skyUniforms.horizon.value.lerpColors(d.skyHorizon, n.skyHorizon, k);
    scene.fog.color.lerpColors(d.fog, n.fog, k);
    //long summer evenings: halfway between day and night the sky glows pink and orange
    if (SEASON === 'sommer' && !WEATHER.overcast) {
      const dusk = Math.sin(Math.PI * k) ** 1.5;
      skyUniforms.horizon.value.lerp(DUSK_HORIZON, dusk * 0.85);
      skyUniforms.top.value.lerp(DUSK_TOP, dusk * 0.5);
      scene.fog.color.lerp(DUSK_HORIZON, dusk * 0.6);
      scene.background.lerp(DUSK_HORIZON, dusk * 0.6);
    }
    hemi.color.lerpColors(d.hemiSky, n.hemiSky, k);
    hemi.groundColor.lerpColors(d.hemiGround, n.hemiGround, k);
    hemi.intensity = THREE.MathUtils.lerp(d.hemiIntensity, n.hemiIntensity, k);
    sun.color.lerpColors(d.sunColor, n.sunColor, k);
    sun.intensity = THREE.MathUtils.lerp(d.sunIntensity, n.sunIntensity, k);
    sun.position.lerpVectors(d.sunPos, n.sunPos, k);
    grassMaterial.color.lerpColors(white, nightGround, k);
    //behind the clouds of an overcast sky only a few stars and a pale moon show
    const clearSky = WEATHER.overcast ? 0.35 : 1;
    stars.material.opacity = k * k * clearSky;
    for (const sprite of [moon, moonHalo]) {
      sprite.material.opacity = k * (WEATHER.overcast ? 0.6 : 1);
      sprite.visible = k > 0.01;
    }
    for (const sprite of [sunDisc, sunHalo]) {
      sprite.material.opacity = (1 - k) * clearSky;
      sprite.visible = k < 0.99;
    }
    scenery.apply(k);
  }

  return {
    get nightAmount() {
      return current;
    },
    setNight(night, instant = false) {
      target = night ? 1 : 0;
      scenery.setNight(night, instant);
      if (instant) {
        current = target;
        apply(current);
      }
    },
    update(dt) {
      if (current !== target) {
        const step = dt * 1.2;
        current = Math.abs(target - current) < step ? target : current + Math.sign(target - current) * step;
        apply(current);
      }
      scenery.update(dt);
      shootingStar.update(dt, current);
      fireworks.update(dt, current);
    },
    //a short firework show, only at night
    startFireworks() {
      if (current > 0.7) {
        fireworks.start();
      }
    },
    hitsShutter: (raycaster) => scenery.hitsShutter(raycaster),
    hitsBird: (raycaster) => scenery.hitsBird(raycaster),
    hitsGnome: (raycaster) => scenery.hitsGnome(raycaster),
    scareGnome: () => scenery.scareGnome(),
    hitsEgg: (raycaster) => scenery.hitsEgg(raycaster),
    scareBird: () => scenery.scareBird(),
    toggleShutter: () => scenery.toggleShutter(),
    hitsGlobe: (raycaster) => scenery.hitsGlobe(raycaster),
    toggleGlobe: () => scenery.toggleGlobe(),
    apply,
  };
}
