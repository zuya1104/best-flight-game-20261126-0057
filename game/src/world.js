// Aurora Courier — the valley: terrain height, river, town and runway.
// One job: answer "what is the ground doing at (x, z)?" so physics,
// rendering and collision all share one world.

import { COURSE, RINGS, RING_RADIUS } from './config.js';
import { fbm2, noise2 } from './random.js';

const SEED = 20261126;

// The valley snakes gently: its centre line wanders as you fly down it.
export function valleyCentre(z) {
  return 95 * Math.sin(z * 0.0016) + 42 * Math.sin(z * 0.00071 + 1.7);
}

// Half-width of the flat valley floor at distance z.
export function valleyHalfWidth(z) {
  return 240 + 55 * Math.sin(z * 0.0011 + 0.6);
}

// Height of the ground in metres at world (x, z).
export function terrainHeight(x, z) {
  // The airstrip is graded dead flat: the one place a touchdown is fair.
  if (isRunway(x, z)) return COURSE.floorHeight;
  const cx = valleyCentre(z);
  const dx = Math.abs(x - cx);
  const half = valleyHalfWidth(z);
  const floor = COURSE.floorHeight + 6 * noise2(z * 0.01, 3.7, SEED);
  if (dx <= half) {
    // Valley floor: almost flat, a gentle roll toward the river.
    const riverDip = 3 * Math.exp(-Math.pow((x - cx) / 55, 2));
    let height = floor - riverDip + 2 * fbm2(x * 0.01, z * 0.01, SEED, 2);
    // The final approach is graded: the floor flattens toward the strip
    // so a low approach over the threshold is fair, not a lottery.
    if (z > 3250 && z < COURSE.runwayZ) {
      const t = (z - 3250) / (COURSE.runwayZ - 3250);
      height = height + (COURSE.floorHeight - height) * t * 0.92;
    }
    return height;
  }
  // Valley walls: rise steeply, then ridge peaks with snow above 260 m.
  const beyond = (dx - half) / 260;
  const wall = Math.pow(Math.min(beyond, 1.6), 1.7) * 190;
  const ridge = 150 * fbm2(x * 0.004 + 9, z * 0.004, SEED, 3);
  const far = 120 * fbm2(x * 0.0015 + 31, z * 0.0015, SEED, 2);
  return floor + wall + ridge * Math.min(beyond, 1) + far * Math.max(0, beyond - 0.6);
}

// The fjord river runs down the valley centre; its half-width in metres.
export function riverHalfWidth(z) {
  return 34 + 10 * Math.sin(z * 0.0021 + 2.2);
}

export function isWater(x, z) {
  return Math.abs(x - valleyCentre(z)) < riverHalfWidth(z) && z < COURSE.runwayZ - 120;
}

// Runway strip: a flat lit strip at the head of the valley.
export function runwayRect() {
  return {
    x: COURSE.runwayX,
    z0: COURSE.runwayZ,
    z1: COURSE.runwayZ + COURSE.runwayLength,
    halfWidth: 13,
  };
}

export function isRunway(x, z) {
  const r = runwayRect();
  return z >= r.z0 && z <= r.z1 && Math.abs(x - r.x) <= r.halfWidth;
}

export function onRunwayGround(x, z) {
  return isRunway(x, z);
}

// The little lit town on the valley floor, right bank, around z = 2400.
export function townLights() {
  const lights = [];
  for (let i = 0; i < 46; i++) {
    const gx = 150 + ((i * 37) % 210);
    const gz = 2280 + ((i * 53) % 260);
    lights.push({ x: valleyCentre(gz) + gx, z: gz, warm: i % 3 !== 0 });
  }
  return lights;
}

// World position of a ring, resolved against the valley centre line.
// Idempotent: a ring already in world coordinates (no dx) passes through.
export function ringWorld(ring) {
  if (ring.dx === undefined) return { x: ring.x, y: ring.y, z: ring.z, radius: ring.radius ?? RING_RADIUS };
  return {
    x: valleyCentre(ring.z) + ring.dx,
    y: ring.y,
    z: ring.z,
    radius: RING_RADIUS,
  };
}

export function allRings() {
  return RINGS.map(ringWorld);
}

// Distance from the plane to the centre of a ring, in metres.
export function ringDistance(plane, ring) {
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dz = plane.z - ring.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// True when the plane is inside the ring's torus on this frame.
export function ringPassed(plane, ring) {
  if (Math.abs(plane.z - ring.z) > 7) return false;
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  return Math.sqrt(dx * dx + dy * dy) < ring.radius * 0.92;
}

// Metres from the plane to the runway threshold, along the valley.
export function distanceToRunway(plane) {
  return Math.max(0, COURSE.runwayZ - plane.z);
}

// The next ring the plane has not flown through yet, or null past the last.
export function nextRing(plane, rings) {
  return plane.ringsHit < rings.length ? rings[plane.ringsHit] : null;
}

// Straight-line metres from the plane to the next ring's centre.
export function distanceToNextRing(plane, rings) {
  const ring = nextRing(plane, rings);
  if (!ring) return 0;
  const w = ringWorld(ring);
  return Math.round(ringDistance(plane, w));
}
