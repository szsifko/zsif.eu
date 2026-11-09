//height of the top rail the cats sit on
export const FENCE_TOP = 1.1;

//behind the house the ground falls this far down into the plain
export const PLAIN_DEPTH = 3.2;

//height of the ground at z: flat around the house, then a soft slope down behind it
export function groundDrop(z) {
  const t = Math.min(1, Math.max(0, (-10 - z) / 16));
  return -PLAIN_DEPTH * t * t * (3 - 2 * t);
}
