import * as THREE from 'three';
//font is bundled with the site, no request to Google Fonts
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './style.css';
import { createCat, updateCat, toggleFacing, setInkNight } from './cats.js';
import { catProfiles } from './catProfiles.js';
import { createEnvironment, FENCE_TOP } from './environment.js';
import { chooseSeason, currentSeasonKey } from './season.js';

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
//the christmas tree in the kitchen window is cut to the window frame
renderer.localClippingEnabled = true;

let scene = new THREE.Scene();
const BASE_FOV = 35;
const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 200);
//look slightly past the cats so the house behind them is in view too
const lookTarget = new THREE.Vector3(0, FENCE_TOP + 0.85, -3);

let environment = createEnvironment(scene);

//Loki left, Mira in the middle, Odin right
const cats = catProfiles.map((profile, i) => {
  const cat = createCat(profile);
  cat.root.position.set((i - 1) * 0.95, FENCE_TOP, 0);
  scene.add(cat.root);
  return cat;
});
//the rigged Somali cat from somali.js, right of Odin: kept in the code but switched off; while off, neither the
//module nor its model is loaded or built into the site
const SHOW_SOMALI = false;
let somali = null;
let updateSomali = null;
if (SHOW_SOMALI) {
  import('./somali.js').then((module) => {
    somali = module.createSomali();
    updateSomali = module.updateSomali;
    scene.add(somali.root);
    resize();
  });
}

//rough local sunrise and sunset in Austria per month, as hours (summer time included)
const SUN_TIMES = [
  [7.7, 16.6], [7.2, 17.3], [6.5, 18.2], [6.3, 19.8], [5.4, 20.4], [4.9, 20.9],
  [5.2, 20.8], [5.8, 20.2], [6.6, 19.1], [7.2, 17.8], [7.1, 16.5], [7.6, 16.1],
];

function isNightNow(date = new Date()) {
  const [sunrise, sunset] = SUN_TIMES[date.getMonth()];
  const hour = date.getHours() + date.getMinutes() / 60;
  return hour < sunrise || hour >= sunset;
}

//day/night follows the clock; a click on the toggle only counts until the tab is closed
const toggle = document.querySelector('#daynight');
function readNightPreference() {
  try {
    const stored = sessionStorage.getItem('zsifeu-night');
    if (stored !== null) {
      return stored === '1';
    }
  } catch {
    //storage blocked, fall back to local time
  }
  return isNightNow();
}
let night = readNightPreference();
let chosenByHand = night !== isNightNow();
function setNight(value, instant) {
  night = value;
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  toggle.setAttribute('aria-pressed', String(night));
  toggle.title = night ? 'Tag' : 'Nacht';
  environment.setNight(night, instant);
}
setNight(night, true);
toggle.addEventListener('click', () => {
  setNight(!night, false);
  chosenByHand = true;
  try {
    sessionStorage.setItem('zsifeu-night', night ? '1' : '0');
  } catch {
    //ignore, preference just won't persist
  }
});
//while the page stays open it turns to night at dusk and back at dawn, unless the visitor chose
setInterval(() => {
  if (!chosenByHand && isNightNow() !== night) {
    setNight(isNightNow(), false);
  }
}, 60000);

//pointer: heads follow it, click turns a cat around
const pointer = new THREE.Vector2();
const look = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

//newer phone photos for Odin and Mira still carry their camera file names; once they are renamed
//properly in public/cats, these overrides can simply be removed again
const PHOTO_OVERRIDES = {
  odin: 'PXL_20261216_132901115.jpg',
  mira: 'PXL_20261225_190940628.MP.jpg',
};

//clicking a name opens a real photo of that cat
const photoDialog = document.querySelector('#cat-photo');
const photoImg = photoDialog.querySelector('img');
const photoName = photoDialog.querySelector('h2');
let photoCat = null;
const labels = cats.map((cat) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'cat-label';
  el.textContent = cat.name;
  el.title = `Foto von ${cat.name}`;
  el.addEventListener('click', () => {
    const file = PHOTO_OVERRIDES[cat.name.toLowerCase()] ?? `${cat.name.toLowerCase()}.jpg`;
    photoImg.src = `cats/${file}`;
    photoImg.alt = `Foto von ${cat.name}`;
    photoName.textContent = cat.name;
    photoCat = cat;
    photoDialog.showModal();
    //keep the cat facing the viewer while the photo is open
    clearTimeout(cat.turnBackTimer);
  });
  document.body.appendChild(el);
  return el;
});

//after closing the photo the cat turns back to the view a little later
photoDialog.addEventListener('close', () => {
  const cat = photoCat;
  if (cat) {
    cat.turnBackTimer = setTimeout(() => {
      if (cat.facing) {
        toggleFacing(cat);
      }
    }, 3000);
  }
});
//close when clicking the dark backdrop next to the photo
photoDialog.addEventListener('click', (e) => {
  if (e.target === photoDialog) {
    photoDialog.close();
  }
});

function catAt(clientX, clientY) {
  const ndc = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects([...cats, somali].filter((c) => c?.root.visible).map((c) => c.root), true).find((h) => h.object.userData.cat);
  return hit?.object.userData.cat ?? null;
}

//assembled at runtime so the address is not in the html source
const mailAddress = ['stefan.zsifkovits', 'gmail.com'].join('@');
document.querySelector('#mail-link').href = `mailto:${mailAddress}`;
document.querySelectorAll('[data-mail]').forEach((el) => {
  el.textContent = mailAddress;
  el.href = `mailto:${mailAddress}`;
});

const fade = document.querySelector('#fade');
let fadeDone = false;
//the loader stops once the cover has faded out, so it doesn't jump back while still visible
fade.addEventListener('transitionend', () => {
  if (!fade.classList.contains('visible')) {
    fade.classList.remove('loading');
  }
});
//the whole scenery is built for one season: a switch builds a new scene behind the fade and keeps the cats
const seasonButtons = [...document.querySelectorAll('.seasons button')];
function markSeason() {
  for (const button of seasonButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.season === currentSeasonKey()));
  }
}
function disposeScene(old) {
  old.traverse((o) => {
    o.geometry?.dispose();
    for (const material of [].concat(o.material ?? [])) {
      material.map?.dispose();
      material.dispose();
    }
  });
}
function rebuildScene() {
  const old = scene;
  scene = new THREE.Scene();
  environment = createEnvironment(scene);
  for (const cat of cats) {
    scene.add(cat.root);
  }
  if (somali) {
    scene.add(somali.root);
  }
  environment.setNight(night, true);
  disposeScene(old);
}
markSeason();
for (const button of seasonButtons) {
  button.addEventListener('click', () => {
    if (button.dataset.season === currentSeasonKey() || fade.classList.contains('visible')) {
      return;
    }
    chooseSeason(button.dataset.season);
    markSeason();
    //the loader starts over from the left
    fade.classList.remove('loading');
    void fade.offsetWidth;
    fade.classList.add('visible', 'loading');
    //once the cover is fully there, swap the scene and fade back in after the next frames
    setTimeout(() => {
      rebuildScene();
      setTimeout(() => fade.classList.remove('visible'), 80);
    }, 470);
  });
}

//the hidden easter egg opens a photo of real scratched eggs from Stinatz
const eggDialog = document.querySelector('#egg-photo');
eggDialog.addEventListener('click', (e) => {
  if (e.target === eggDialog) {
    eggDialog.close();
  }
});

const imprint = document.querySelector('#imprint');
document.querySelector('#imprint-open').addEventListener('click', () => imprint.showModal());
canvas.addEventListener('click', (e) => {
  if (swiped) {
    swiped = false;
    return;
  }
  const cat = catAt(e.clientX, e.clientY);
  if (cat) {
    toggleFacing(cat);
    clearTimeout(cat.turnBackTimer);
    if (cat.facing) {
      cat.turnBackTimer = setTimeout(() => {
        if (cat.facing) {
          toggleFacing(cat);
        }
      }, 15000);
    }
  } else if (environment.hitsGnome(raycaster)) {
    environment.scareGnome();
  } else if (environment.hitsEgg(raycaster)) {
    eggDialog.showModal();
  } else if (environment.hitsGlobe(raycaster)) {
    environment.toggleGlobe();
  } else if (environment.hitsBird(raycaster)) {
    environment.scareBird();
  } else if (environment.hitsShutter(raycaster)) {
    //catAt already aimed the raycaster at the click position
    environment.toggleShutter();
  }
});
canvas.addEventListener('pointermove', (e) => {
  canvas.style.cursor = catAt(e.clientX, e.clientY) || environment.hitsShutter(raycaster) || environment.hitsBird(raycaster) || environment.hitsGnome(raycaster) || environment.hitsEgg(raycaster)
    || environment.hitsGlobe(raycaster) ? 'pointer' : '';
});

//phones: swipe sideways to turn the view from a fixed spot, like turning your head: left to the
//willow, right to the maple; the view glides after the finger
let viewX = 0;
let pan = 0;
let panTarget = 0;
let panLimits = [0, 0];
let touchTurning = false;
let anglePerPixel = 0;
let swipe = null;
let swiped = false;
canvas.style.touchAction = 'none';
const swipeHint = document.createElement('div');
swipeHint.className = 'swipe-hint';
swipeHint.textContent = '← wischen →';
document.body.appendChild(swipeHint);
function hideSwipeHint() {
  swipeHint.classList.remove('visible');
}
//one finger turns the view, two fingers pinch to zoom in
const touches = new Map();
let pinch = null;
let zoom = 1;
const touchDistance = () => {
  const [a, b] = [...touches.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || !touchTurning) {
    return;
  }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 2) {
    swipe = null;
    pinch = { distance: touchDistance(), zoom };
  } else if (touches.size === 1) {
    swiped = false;
    swipe = { x: e.clientX, start: panTarget, moved: false };
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch' || !touches.has(e.pointerId)) {
    return;
  }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && touches.size === 2) {
    zoom = THREE.MathUtils.clamp(pinch.zoom * (pinch.distance / Math.max(1, touchDistance())), 0.5, 1);
    camera.fov = BASE_FOV * zoom;
    camera.updateProjectionMatrix();
    swiped = true;
    hideSwipeHint();
    return;
  }
  if (!swipe) {
    return;
  }
  const dx = e.clientX - swipe.x;
  if (Math.abs(dx) > 8) {
    swipe.moved = true;
    hideSwipeHint();
  }
  //dragging to the right turns the view to the left, as if pulling the scene along; zoomed in it turns slower
  panTarget = THREE.MathUtils.clamp(swipe.start + dx * anglePerPixel * zoom, ...panLimits);
});
const endTouch = (e) => {
  touches.delete(e.pointerId);
  if (touches.size < 2) {
    pinch = null;
  }
  if (touches.size === 0) {
    //a swipe must not also count as a tap on a cat
    swiped = swiped || (swipe?.moved ?? false);
    swipe = null;
  }
};
window.addEventListener('pointerup', endTouch);
window.addEventListener('pointercancel', endTouch);

//on the computer: A and D turn the view left and right, W and S zoom in and out
const heldKeys = new Set();
window.addEventListener('keydown', (e) => {
  if (['w', 'a', 's', 'd'].includes(e.key.toLowerCase()) && !e.target.closest?.('dialog')) {
    hideSwipeHint();
    heldKeys.add(e.key.toLowerCase());
  }
  //K hides the cats and their names, to look at the garden alone
  if (e.key.toLowerCase() === 'k' && !e.repeat && !e.target.closest?.('dialog')) {
    for (const cat of cats) {
      cat.root.visible = !cat.root.visible;
    }
  }
  //hidden extra: F lets off fireworks at night
  if (e.key.toLowerCase() === 'f' && !e.repeat && !e.target.closest?.('dialog')) {
    environment.startFireworks();
  }
});
window.addEventListener('keyup', (e) => heldKeys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => heldKeys.clear());
function steerByKeys(dt) {
  const turn = (heldKeys.has('a') ? 1 : 0) - (heldKeys.has('d') ? 1 : 0);
  if (turn) {
    panTarget = THREE.MathUtils.clamp(panTarget + turn * dt * 0.45 * zoom, ...panLimits);
  }
  const zoomIn = (heldKeys.has('w') ? 1 : 0) - (heldKeys.has('s') ? 1 : 0);
  if (zoomIn) {
    zoom = THREE.MathUtils.clamp(zoom - zoomIn * dt * 0.45, 0.5, 1);
    camera.fov = BASE_FOV * zoom;
    camera.updateProjectionMatrix();
  }
}

//the camera stays where it is and turns by the swipe angle around its own vertical axis
const lookAhead = new THREE.Vector3();
function placeCamera() {
  camera.position.x = viewX;
  lookAhead.set(0, lookTarget.y - camera.position.y, lookTarget.z - camera.position.z);
  lookAhead.applyAxisAngle(THREE.Object3D.DEFAULT_UP, pan);
  camera.lookAt(camera.position.x + lookAhead.x, camera.position.y + lookAhead.y, camera.position.z + lookAhead.z);
}

//[x, z] points that must stay inside the view: the cats on the fence and the house corners with margin
const FRAME_POINTS = [[-1.5, 0], [1.5, 0], [-1.6, -6.5], [4.6, -6.5]];

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  //narrow screens: move a bit towards the middle of the house and far enough back that the cats
  //and the house stay in frame; the right edge stops at the side fence, so a bit of the willow shows on the left
  const narrow = THREE.MathUtils.clamp((1.3 - camera.aspect) / 0.8, 0, 1);
  const cx = narrow * 0.75;
  const framePoints = FRAME_POINTS.map(([x, z]) => {
    if (z === 0) {
      return [x, z];
    }
    return [x < 0 ? x - narrow * 0.7 : x - narrow * 0.75, z];
  });
  //the cats move along the fence with the view, so they stay near the middle of the screen
  const catShift = cx * 0.8;
  cats.forEach((cat, i) => {
    cat.root.position.x = (i - 1) * 0.95 + catShift;
  });
  somali?.root.position.set(2 * 0.95 + catShift, FENCE_TOP, 0);
  const tanH = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * camera.aspect;
  let distance = 5.6;
  for (const [x, z] of framePoints) {
    const shifted = z === 0 ? x + catShift : x;
    distance = Math.max(distance, Math.abs(shifted - cx) / tanH + z);
  }
  camera.position.set(cx, FENCE_TOP + 0.9, distance);
  viewX = cx;
  //turning works everywhere with the keys, by swiping on narrow screens: left as far as the willow, right to the maple
  panLimits = [-0.32, 0.42];
  touchTurning = narrow > 0;
  panTarget = THREE.MathUtils.clamp(panTarget, ...panLimits);
  pan = THREE.MathUtils.clamp(pan, ...panLimits);
  //how far the view turns per pixel of finger movement
  anglePerPixel = (2 * Math.atan(tanH)) / w;
  placeCamera();
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
//a short hint how to look around: swiping on phones, the keys on the computer
if (!touchTurning) {
  swipeHint.textContent = 'A / D umschauen · W / S zoomen';
}
setTimeout(() => swipeHint.classList.add('visible'), 1200);
setTimeout(hideSwipeHint, 5200);

//TEMP debug: P pauses all animation, R turns all cats by 90° (side views for screenshots)
let paused = false;
const pauseBadge = document.createElement('div');
pauseBadge.className = 'pause-badge';
pauseBadge.textContent = 'Pausiert – P: weiter, R: drehen';
document.body.appendChild(pauseBadge);
window.addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'P') {
    paused = !paused;
    pauseBadge.classList.toggle('visible', paused);
  }
  if (e.key === 'r' || e.key === 'R') {
    cats.forEach((cat) => {
      cat.yaw += Math.PI / 2;
      cat.turnProgress = 1;
      cat.root.rotation.y = cat.yaw;
    });
  }
});

const labelPos = new THREE.Vector3();
const lookRay = new THREE.Raycaster();
const lookPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.6);
const lookPoint = new THREE.Vector3(0, 1.6, 1.6);
const clock = new THREE.Clock();
let time = 0;
renderer.setAnimationLoop(() => {
  const delta = Math.min(clock.getDelta(), 0.1);
  if (paused) {
    renderer.render(scene, camera);
    return;
  }
  const dt = delta;
  time += dt;
  look.lerp(pointer, Math.min(1, dt * 5));
  //the point under the pointer on an upright plane just in front of the fence, for the cats facing us
  lookRay.setFromCamera(look, camera);
  lookRay.ray.intersectPlane(lookPlane, lookPoint);
  environment.update(dt);
  steerByKeys(dt);
  if (pan !== panTarget) {
    pan = Math.abs(panTarget - pan) < 0.001 ? panTarget : THREE.MathUtils.lerp(pan, panTarget, Math.min(1, dt * 8));
    placeCamera();
  }
  setInkNight(environment.nightAmount);
  if (somali) {
    updateSomali(somali, dt, look, lookPoint);
  }
  cats.forEach((cat, i) => {
    updateCat(cat, time, dt, look, lookPoint);
    cat.head.getWorldPosition(labelPos);
    labelPos.y += 0.32;
    labelPos.project(camera);
    const el = labels[i];
    el.style.transform = `translate(-50%, -100%) translate(${(labelPos.x * 0.5 + 0.5) * window.innerWidth}px, ${(-labelPos.y * 0.5 + 0.5) * window.innerHeight}px)`;
    el.classList.toggle('visible', cat.facing && cat.root.visible);
  });
  renderer.render(scene, camera);
  //the first finished frame uncovers the page
  if (fade.classList.contains('visible') && !fadeDone) {
    fadeDone = true;
    requestAnimationFrame(() => fade.classList.remove('visible'));
  }
});