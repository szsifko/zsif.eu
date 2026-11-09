import * as THREE from 'three';
import { SEASON } from './season.js';

//grass and meadow greens follow the season: fresh in spring, juicy in summer, a faded olive in autumn
//and dull and greyish in winter. [hue towards yellow, saturation factor, lightness]
const SHIFTS = {
  fruehling: [0, 1.05, 0.01],
  sommer: [0, 1, 0],
  herbst: [0.04, 0.62, 0.01],
  winter: [0.03, 0.42, -0.02],
};

const hsl = {};

//the given green as it looks in the current season, as a css colour
export function seasonGreen(color) {
  const [hue, saturation, lightness] = SHIFTS[SEASON];
  const c = new THREE.Color(color);
  c.getHSL(hsl);
  c.setHSL(hsl.h - hue, hsl.s * saturation, hsl.l + lightness);
  return `#${c.getHexString()}`;
}

//same for an rgba() string with 0..255 channels
export function seasonGreenRgba(r, g, b, alpha) {
  const hex = seasonGreen(`rgb(${r}, ${g}, ${b})`);
  const channel = (i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgba(${channel(0)}, ${channel(1)}, ${channel(2)}, ${alpha})`;
}
