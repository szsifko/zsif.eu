//per-cat look, painted from the reference photos
//local frame: y up, front = -z, back = +z (towards the camera)

const WHITE = '#f4efe6';
const PINK = '#e3a3a0';

function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

//smooth 3d value noise in [0,1]
function valueNoise(x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const w = fade(z - zi);
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}

//two octaves of noise at a given feature size, used to break up edges and stripes
function noise(p, scale) {
  return valueNoise(p.x * scale, p.y * scale, p.z * scale) * 0.65
    + valueNoise(p.x * scale * 2.3 + 7, p.y * scale * 2.3, p.z * scale * 2.3) * 0.35;
}

//Loki: maine coon, cream saddle on a white base, cream head with white blaze
const CREAM = '#e4b886';
const CREAM_DARK = '#cf9a62';
const CREAM_LIGHT = '#f1d9b8';

//soft broken tabby bands on the cream areas
function lokiTabby(p, freq) {
  return Math.sin(p.y * freq + Math.sin(p.x * 12) * 2 + noise(p, 14) * 3) > 0.8;
}

function lokiCream(p) {
  if (lokiTabby(p, 50)) {
    return CREAM_DARK;
  }
  return noise(p, 22) > 0.72 ? CREAM_LIGHT : CREAM;
}

const loki = {
  name: 'Loki',
  scale: 1.28,
  bulk: 1.12,
  longhair: true,
  eyeColor: '#c9922c',
  noseColor: PINK,
  mouthColor: '#5b3a36',
  whiskers: { count: 5, reach: 0.27 },
  earHair: { count: 7, length: 0.075, color: '#f6ead8' },
  paint: {
    body: (p) => {
      const n = noise(p, 16);
      //white chest, mane front and belly, with a soft irregular edge and a few cream wisps
      if (p.z < -0.06 + (n - 0.5) * 0.08) {
        return p.y > 0.45 && n > 0.74 ? CREAM_LIGHT : WHITE;
      }
      //cream saddle over the whole back down to the rump; the sides only turn cream higher up
      const sideEdge = 0.28 + (n - 0.5) * 0.14;
      if (p.z > 0 || p.y > sideEdge) {
        return lokiCream(p);
      }
      return WHITE;
    },
    //thighs cream on top, fading into white fluffy britches towards the paws
    thigh: (p) => {
      if (p.y < 0.1 + (noise(p, 18) - 0.5) * 0.06) {
        return WHITE;
      }
      return lokiCream(p);
    },
    head: (p) => {
      //back of the head is all cream with faint stripes
      if (p.z > -0.02) {
        return lokiTabby(p, 70) ? CREAM_DARK : CREAM;
      }
      //blaze: thin on the forehead, widening down to the nose
      const blazeHalf = 0.01 + Math.max(0, 0.06 - p.y) * 0.35;
      if (Math.abs(p.x) < blazeHalf && p.y < 0.075) {
        return WHITE;
      }
      //white muzzle, chin and lower cheeks
      if (p.y < -0.03 || (p.y < 0 && Math.abs(p.x) > 0.075)) {
        return WHITE;
      }
      //tabby lines on the forehead
      if (p.y > 0.035 && Math.sin(p.x * 140) > 0.55) {
        return CREAM_DARK;
      }
      //slightly darker mask around the eyes
      if (Math.abs(p.y - 0.018) < 0.02 && Math.abs(p.x) > 0.035 && Math.abs(p.x) < 0.085) {
        return CREAM_DARK;
      }
      return CREAM;
    },
    //white legs with a cream patch on the outside of the upper foreleg
    leg: (p) => (p.y > 0.13 && p.y < 0.3 && Math.abs(p.x) > 0.08 ? CREAM : WHITE),
    paw: WHITE,
    ear: CREAM,
    innerEar: '#f3dccd',
    //no contour on the tufts, so a slightly darker cream keeps them visible against the sky
    tuft: (p) => (p.y < 0.125 ? CREAM_DARK : CREAM),
    //cream tail with darker rings towards the tip
    tail: (i, n) => (i >= n - 4 && i % 2 === 1 ? CREAM_DARK : CREAM),
  },
};

//Mira: red mackerel tabby shorthair with white chest and chin, smaller and slimmer
const ORANGE = '#e08a3c';
const ORANGE_DARK = '#b45c27';
const ORANGE_LIGHT = '#f2b679';

//fishbone stripes running down from the spine, broken up by noise
function miraStripe(p) {
  return Math.sin((p.y + Math.abs(p.x) * 0.7) * 58 + noise(p, 12) * 3.2) > 0.3;
}

function miraBody(p) {
  const n = noise(p, 18);
  //white bib from the throat down the chest
  const bibHalf = 0.07 - Math.max(0, 0.45 - p.y) * 0.12;
  if (p.z < -0.09 && Math.abs(p.x) < bibHalf + (n - 0.5) * 0.03 && p.y > 0.22) {
    return WHITE;
  }
  //dark line along the spine
  if (p.z > 0.04 && Math.abs(p.x) < 0.018 + (n - 0.5) * 0.01 && p.y > 0.12) {
    return ORANGE_DARK;
  }
  //lighter underside
  if (p.z < -0.06) {
    return ORANGE_LIGHT;
  }
  return miraStripe(p) ? ORANGE_DARK : ORANGE;
}

const mira = {
  name: 'Mira',
  scale: 1,
  bulk: 0.95,
  longhair: false,
  eyeColor: '#b8b04a',
  noseColor: PINK,
  mouthColor: '#5b3a36',
  whiskers: { count: 4, reach: 0.22 },
  earHair: { count: 4, length: 0.04, color: '#f7dcc0' },
  //slimmer upper body
  torsoWidth: 0.88,
  //vertical forehead stripes like on the photo, soft low-contrast dark and light orange alternating,
  //the light centre line reaching down between the eyes; all run back over the crown
  blaze: [
    { color: '#f0c896', width: 0.004, x: 0, from: 0.2, to: 2.2 },
    { color: '#c87534', width: 0.004, x: -0.008, from: 0.35, to: 2.3 },
    { color: '#c87534', width: 0.004, x: 0.008, from: 0.35, to: 2.3 },
    { color: '#f0c896', width: 0.0036, x: -0.016, from: 0.45, to: 2.2 },
    { color: '#f0c896', width: 0.0036, x: 0.016, from: 0.45, to: 2.2 },
    { color: '#c87534', width: 0.004, x: -0.024, from: 0.5, to: 2.1 },
    { color: '#c87534', width: 0.004, x: 0.024, from: 0.5, to: 2.1 },
  ],
  paint: {
    body: miraBody,
    thigh: miraBody,
    head: (p) => {
      //back of the head: stripes running back from the forehead
      if (p.z > -0.02) {
        return Math.sin(p.x * 90 + noise(p, 30) * 2) > 0.45 ? ORANGE_DARK : ORANGE;
      }
      //white muzzle and chin
      if (p.z < -0.05 && p.y < -0.028) {
        return WHITE;
      }
      //two cheek stripes running back from the eyes
      if (Math.abs(p.x) > 0.07 && p.y > -0.025 && p.y < 0.012 && Math.sin(p.y * 300) > 0.4) {
        return ORANGE_DARK;
      }
      //light fur around the eyes
      if (Math.abs(p.y - 0.018) < 0.022 && Math.abs(p.x) > 0.03 && Math.abs(p.x) < 0.08) {
        return ORANGE_LIGHT;
      }
      return ORANGE;
    },
    leg: (p) => {
      //towards the shoulder the leg takes over the chest pattern, mixed in with noise
      //so there is no visible seam where the leg meets the body
      const shoulder = Math.min(1, Math.max(0, (p.y - 0.2) / 0.14));
      if (noise(p, 45) < shoulder) {
        return miraBody(p);
      }
      //lighter fur on the front of the forelegs, fading into light paws
      //white socks like on the photo, lighter fur on the front of the leg above them
      if (p.y < 0.075 + (noise(p, 30) - 0.5) * 0.02) {
        return WHITE;
      }
      if (p.z < -0.175) {
        return ORANGE_LIGHT;
      }
      //a few thin, broken bars only on the outside of the leg
      if (Math.abs(p.x) > 0.068 && p.y > 0.1 && Math.sin(p.y * 90 + noise(p, 20) * 2) > 0.75) {
        return ORANGE_DARK;
      }
      return ORANGE;
    },
    paw: WHITE,
    //white toes on the hind feet too
    hindFoot: (p) => (p.z < -0.17 + (noise(p, 30) - 0.5) * 0.03 ? WHITE : ORANGE),
    ear: ORANGE,
    innerEar: '#f2c2b0',
    tuft: ORANGE,
    //ringed tail with a dark tip
    tail: (i, n) => (i % 2 === 1 || i === n - 1 ? ORANGE_DARK : ORANGE),
  },
};

//Odin: maine coon, black tuxedo with white bib, socks and forehead line
const BLACK = '#1c181a';
const BLACK_SOFT = '#352e32';
const CHARCOAL = '#4a4247';

//long charcoal fur strands so the black coat has some texture
function odinCoat(p, base) {
  const n = noise({ x: p.x * 1.6, y: p.y * 0.45, z: p.z * 1.6 }, 34);
  if (n > 0.7) {
    return CHARCOAL;
  }
  return n > 0.56 ? BLACK_SOFT : base;
}

const odin = {
  name: 'Odin',
  scale: 1.3,
  bulk: 1.15,
  longhair: true,
  eyeColor: '#9cc443',
  noseColor: '#3f3a40',
  mouthColor: '#6b6468',
  whiskers: { count: 5, reach: 0.27 },
  earHair: { count: 7, length: 0.075, color: '#e9e3e6' },
  //thin white line between the eyes
  blaze: { color: WHITE, width: 0.0035, length: 0.032 },
  paint: {
    body: (p) => {
      const n = noise(p, 16);
      //white bib like on the photo: wide at the throat, then a narrow strip down the belly,
      //so the front legs and the mane tufts in front of them stay black
      const bibHalf = p.y > 0.46 ? 0.03 + (p.y - 0.46) * 0.7 : 0.022;
      if (p.z < -0.08 && Math.abs(p.x) < bibHalf + (n - 0.5) * 0.02 && p.y > 0.12) {
        return WHITE;
      }
      return odinCoat(p, BLACK);
    },
    //a touch lighter so the hind legs read against the black body
    thigh: (p) => odinCoat(p, BLACK),
    head: (p) => {
      //slightly lighter whisker pads give the face some shape
      if (p.z < -0.08 && p.y < -0.02) {
        return BLACK_SOFT;
      }
      return odinCoat(p, BLACK);
    },
    //white socks on the front paws
    leg: (p) => (p.y < 0.09 + (noise(p, 30) - 0.5) * 0.03 ? WHITE : odinCoat(p, BLACK_SOFT)),
    paw: WHITE,
    //only the toes of the hind feet are white, the rest of the foot is black
    hindFoot: (p) => (p.z < -0.19 + (noise(p, 30) - 0.5) * 0.03 ? WHITE : odinCoat(p, BLACK)),
    ear: BLACK,
    innerEar: '#8a7a7c',
    tuft: (p) => (p.y < 0.13 ? BLACK : BLACK_SOFT),
    tail: (i) => (i % 3 === 2 ? BLACK_SOFT : BLACK),
  },
};

export const catProfiles = [loki, mira, odin];
