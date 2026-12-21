// The caldera itself: a turquoise lake inside a dawn-lit volcanic rim, a lava
// river pouring down the north-east wall, a smoking cone island, shore villages.
import { LAKE_RADIUS, PONTOON, VILLAGES } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Lava river: from a breach in the NE rim, bending down to the lake shore.
export const LAVA_PATH = [
  [1420, -1420], [1180, -1180], [960, -1010], [790, -850], [665, -690],
  [560, -520], [505, -360], [470, -210], [455, -60],
];
export const CRATER = { x: -385, z: -525, radius: 210, height: 265 };

function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  const ex = ax + dx * t - px, ez = az + dz * t - pz;
  return Math.hypot(ex, ez);
}

export function lavaDistance(x, z) {
  let best = Infinity;
  for (let i = 0; i < LAVA_PATH.length - 1; i++) {
    const [ax, az] = LAVA_PATH[i], [bx, bz] = LAVA_PATH[i + 1];
    best = Math.min(best, distToSegment(x, z, ax, az, bx, bz));
  }
  const craterPool = Math.hypot(x - CRATER.x, z - CRATER.z) - 62;
  return Math.min(best, craterPool);
}

export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  // Lake bed below water, sandy shore, then grassy ash slopes.
  let h = -14 + 20 * smooth(LAKE_RADIUS - 90, LAKE_RADIUS + 130, r);
  h += 90 * smooth(1050, 1500, r);
  // The caldera rim: a jagged ring wall, tallest to the north-west.
  const rimCrest = 1850 + 190 * Math.sin(ang * 3 + 1.2) + 90 * Math.sin(ang * 7);
  const rim = Math.exp(-((r - rimCrest) ** 2) / (2 * 330 ** 2));
  h += rim * (330 + 120 * Math.sin(ang * 5 + 0.6) + 60 * Math.sin(ang * 11 + 2));
  h += 160 * smooth(2300, 3400, r); // outer highlands rolling away
  // Smoking cone island with a crater dip.
  const dc = Math.hypot(x - CRATER.x, z - CRATER.z);
  h += CRATER.height * Math.exp(-(dc ** 2) / (2 * 150 ** 2));
  h -= 46 * Math.exp(-(dc ** 2) / (2 * 58 ** 2));
  // Carve the lava channel so the river sits in a glowing trench.
  const ld = lavaDistance(x, z);
  if (ld < 90) h -= (1 - ld / 90) * 16;
  // Gentle undulation everywhere except open water.
  h += (Math.sin(x * 0.004 + z * 0.0027) + Math.sin(z * 0.0051 - x * 0.0019)) * 7 * smooth(880, 1150, r);
  return h;
}

export function surfaceAt(x, z) {
  if (Math.abs(x - PONTOON.x) <= PONTOON.halfWidth && z >= PONTOON.zMin && z <= PONTOON.zMax) {
    return { y: PONTOON.deckY, kind: 'pontoon' };
  }
  const h = terrainHeight(x, z);
  if (h < 0.5 && Math.hypot(x, z) < LAKE_RADIUS + 40) return { y: 0, kind: 'water' };
  return { y: h, kind: lavaDistance(x, z) < 34 ? 'lava' : 'land' };
}

// Deterministic scatter: pine forest on the slopes, houses in each village,
// boats moored on the lake. Built once from a seed, identical every load.
export function buildScatter(seed = 20261221) {
  const rng = makeRng(seed);
  const trees = [];
  for (let i = 0; i < 900 && trees.length < 420; i++) {
    const ang = rng() * Math.PI * 2;
    const r = 960 + rng() * 950;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    const h = terrainHeight(x, z);
    if (h < 8 || h > 300 || lavaDistance(x, z) < 70) continue;
    trees.push({ x, z, y: h, size: 13 + rng() * 15, tint: rng() });
  }
  const houses = [];
  for (const v of VILLAGES) {
    for (let i = 0; i < v.houses; i++) {
      const ang = rng() * Math.PI * 2, rr = 18 + rng() * 85;
      const x = v.x + Math.cos(ang) * rr, z = v.z + Math.sin(ang) * rr;
      houses.push({ x, z, y: Math.max(2, terrainHeight(x, z)), w: 16 + rng() * 14, hgt: 12 + rng() * 12, hue: v.hue, rot: rng() * Math.PI });
    }
  }
  const boats = [];
  for (let i = 0; i < 9; i++) {
    const ang = rng() * Math.PI * 2, r = 260 + rng() * 520;
    boats.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r, rot: rng() * Math.PI * 2, hue: ['#e85d3d', '#2a9db8', '#f2c14e', '#7fc98a'][i % 4] });
  }
  return { trees, houses, boats };
}

export function thermalLiftAt(x, y, z, thermals) {
  let lift = 0, inside = null;
  for (const t of thermals) {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < t.radius && y < 720) {
      const strength = t.lift * (1 - d / t.radius) * (1 - y / 900);
      if (strength > lift) { lift = strength; inside = t; }
    }
  }
  return { lift, inside };
}
