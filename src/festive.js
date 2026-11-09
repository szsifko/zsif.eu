import * as THREE from 'three';

//little extras in the sky and for the holidays: shooting stars, new year's fireworks, colourful lights

export const FESTIVE_COLORS = ['#ff4a4a', '#3fd16b', '#4a8dff', '#ffd23f', '#ff8a2a', '#e45cff'].map((c) => new THREE.Color(c));

//soft round white glow, tinted by the colour of each point
export function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.25, 'rgba(255, 255, 255, 0.55)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

//a string of colourful bulbs: little pointed glass bulbs hanging from dark green sockets on a green wire,
//with a coloured glow around each at night; by day just the coloured glass. Without wire for loose bulbs
export function createColorfulBulbs(points, bulbRadius, glowSize, { wire = true, strands = [points] } = {}) {
  const group = new THREE.Group();
  const r = bulbRadius;
  //pointed bulb hanging downwards from its socket at the top
  const profile = [[0.001, -2.2], [0.35, -1.9], [0.8, -1.2], [1, -0.5], [0.85, 0], [0.55, 0.2], [0.001, 0.2]]
    .map(([x, y]) => new THREE.Vector2(x * r, y * r));
  const bulbGeo = new THREE.LatheGeometry(profile, 12);
  const bulbMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMaterial, points.length);
  const socketGeo = new THREE.CylinderGeometry(r * 0.55, r * 0.6, r * 0.9, 8);
  const sockets = new THREE.InstancedMesh(socketGeo, new THREE.MeshBasicMaterial({ color: '#1f3a24' }), points.length);
  const matrix = new THREE.Matrix4();
  const colors = new Float32Array(points.length * 3);
  const positions = new Float32Array(points.length * 3);
  const position = new THREE.Vector3();
  points.forEach((p, i) => {
    const color = FESTIVE_COLORS[i % FESTIVE_COLORS.length];
    //sockets sit on the wire, the bulbs hang just below
    sockets.setMatrixAt(i, matrix.makeTranslation(p.x, p.y + r * 0.2, p.z));
    position.set(p.x, p.y - r * 0.35, p.z);
    bulbs.setMatrixAt(i, matrix.makeTranslation(position.x, position.y, position.z));
    bulbs.setColorAt(i, color);
    colors.set([color.r, color.g, color.b], i * 3);
    positions.set([position.x, position.y - r * 0.9, position.z], i * 3);
  });
  for (const mesh of [bulbs, sockets]) {
    mesh.raycast = () => {};
    group.add(mesh);
  }
  const cableMaterial = new THREE.MeshBasicMaterial({ color: '#1f3a24' });
  for (const strand of wire ? strands : []) {
    if (strand.length < 2) {
      continue;
    }
    const curve = new THREE.CatmullRomCurve3(strand.map((p) => new THREE.Vector3(p.x, p.y + r * 0.6, p.z)));
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, strand.length * 3, r * 0.12, 4, false), cableMaterial);
    cable.raycast = () => {};
    group.add(cable);
  }
  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  glowGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const glowMaterial = new THREE.PointsMaterial({
    map: createGlowTexture(),
    size: glowSize,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  const glow = new THREE.Points(glowGeometry, glowMaterial);
  glow.raycast = () => {};
  group.add(glow);
  return {
    group,
    //k: 0 = day, 1 = night; by day the bulbs are just a little duller
    apply(k) {
      bulbMaterial.color.setScalar(0.6 + 0.4 * k);
      glowMaterial.opacity = THREE.MathUtils.smoothstep(k, 0.1, 0.7);
    },
  };
}

//bright streak with a fading tail, the head on the right end
function createStreakTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.85, 'rgba(225, 235, 255, 0.7)');
  g.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(250, 5);
  ctx.arc(250, 8, 3, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(0, 8);
  ctx.fill();
  return new THREE.CanvasTexture(canvas);
}

//now and then at night a shooting star flits down across the sky behind the house
export function createShootingStar() {
  const material = new THREE.MeshBasicMaterial({
    map: createStreakTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    opacity: 0,
  });
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.12), material);
  streak.visible = false;
  streak.raycast = () => {};
  const from = new THREE.Vector3();
  const direction = new THREE.Vector3();
  let wait = 30 + Math.random() * 60;
  let age = -1;
  const duration = 0.9;
  return {
    object: streak,
    update(dt, night) {
      if (age < 0) {
        wait -= dt;
        if (wait <= 0 && night > 0.8) {
          //somewhere high up, flying left or right and slanting down
          const side = Math.random() < 0.5 ? -1 : 1;
          from.set((Math.random() - 0.5) * 50, 14 + Math.random() * 10, -45 - Math.random() * 10);
          direction.set(side, -0.35 - Math.random() * 0.25, 0).normalize();
          streak.rotation.z = Math.atan2(direction.y, direction.x);
          age = 0;
          streak.visible = true;
        }
        return;
      }
      age += dt;
      const t = age / duration;
      if (t >= 1) {
        age = -1;
        streak.visible = false;
        wait = 45 + Math.random() * 120;
        return;
      }
      streak.position.copy(from).addScaledVector(direction, t * 26);
      material.opacity = Math.sin(t * Math.PI) * night;
    },
  };
}

//far off behind the fields a rocket goes up now and then and bursts into a ball of coloured sparks
//that sink and fade: all night long on new year's eve, otherwise for a short show when started
export function createFireworks(always) {
  const group = new THREE.Group();
  const sparkCount = 120;
  const texture = createGlowTexture();
  const shells = [];
  for (let s = 0; s < 3; s++) {
    const positions = new Float32Array((sparkCount + 1) * 3);
    const colors = new Float32Array((sparkCount + 1) * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      map: texture,
      size: 1.5,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      opacity: 0,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.visible = false;
    points.raycast = () => {};
    group.add(points);
    shells.push({ points, positions, colors, material, velocities: new Float32Array(sparkCount * 3), age: -1, origin: new THREE.Vector3(), top: 0 });
  }
  let wait = 4 + Math.random() * 8;
  //seconds left of a show started by hand
  let show = 0;
  const launch = (shell) => {
    shell.origin.set((Math.random() - 0.5) * 36, 0, -50 - Math.random() * 10);
    shell.top = 7 + Math.random() * 5;
    shell.age = 0;
    shell.points.visible = true;
    const a = FESTIVE_COLORS[Math.floor(Math.random() * FESTIVE_COLORS.length)];
    const b = FESTIVE_COLORS[Math.floor(Math.random() * FESTIVE_COLORS.length)];
    for (let i = 0; i < sparkCount; i++) {
      //evenly over a sphere, a little uneven in speed
      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const ring = Math.sqrt(1 - u * u);
      const speed = 9 + Math.random() * 2.5;
      shell.velocities.set([Math.cos(phi) * ring * speed, u * speed, Math.sin(phi) * ring * speed], i * 3);
      const color = i % 3 === 0 ? b : a;
      shell.colors.set([color.r, color.g, color.b], i * 3);
    }
    //the rising rocket is the last point, warm white
    shell.colors.set([1, 0.85, 0.6], sparkCount * 3);
    shell.points.geometry.attributes.color.needsUpdate = true;
  };
  const rise = 1.3;
  const burn = 2.6;
  return {
    group,
    start() {
      show = 20;
      wait = 0;
    },
    update(dt, night) {
      wait -= dt;
      show = Math.max(0, show - dt);
      if (wait <= 0 && (always || show > 0)) {
        //quieter stretches in between, sometimes two at once; a started show comes in quicker succession
        wait = show > 0 ? 1.2 + Math.random() * 2.5 : 6 + Math.random() * 22;
        if (night > 0.7) {
          const free = shells.filter((s) => s.age < 0);
          free.slice(0, Math.random() < 0.25 ? 2 : 1).forEach(launch);
        }
      }
      for (const shell of shells) {
        if (shell.age < 0) {
          continue;
        }
        shell.age += dt;
        const { positions, origin } = shell;
        if (shell.age < rise) {
          //only the rocket climbs, the sparks wait hidden inside it
          const y = origin.y + shell.top * (1 - (1 - shell.age / rise) ** 2);
          for (let i = 0; i <= sparkCount; i++) {
            positions.set([origin.x, y, origin.z], i * 3);
          }
          shell.material.opacity = night;
          shell.material.size = 0.5;
        } else if (shell.age < rise + burn) {
          const t = shell.age - rise;
          for (let i = 0; i < sparkCount; i++) {
            //spreading out, slowing down and sinking
            const spread = (1 - Math.exp(-t * 2.2)) / 2.2;
            positions.set([
              origin.x + shell.velocities[i * 3] * spread,
              origin.y + shell.top + shell.velocities[i * 3 + 1] * spread - 0.9 * t * t,
              origin.z + shell.velocities[i * 3 + 2] * spread,
            ], i * 3);
          }
          positions.set([0, -100, 0], sparkCount * 3);
          shell.material.size = 1.5;
          shell.material.opacity = night * (1 - t / burn) ** 1.5;
        } else {
          shell.age = -1;
          shell.points.visible = false;
        }
        shell.points.geometry.attributes.position.needsUpdate = true;
      }
    },
  };
}
