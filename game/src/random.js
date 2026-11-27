// Aurora Courier — deterministic randomness.
// One job: a small seeded generator plus smooth value noise, so the valley,
// the clouds and the gusts look the same on every run with the same seed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Smooth 2D value noise in [0, 1). Deterministic for a given seed.
export function noise2(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  const u = smooth(fx);
  const v = smooth(fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Fractal noise: a few octaves of value noise, still in roughly [0, 1).
export function fbm2(x, z, seed, octaves) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, z * freq, seed + i * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

// Pick a stable pseudo-random value in [0, 1) for an integer id.
export function pickFor(id, seed) {
  return hash2(id * 7 + 3, id * 13 + 11, seed);
}

// Pick one element of an array with a seeded generator.
export function pickFrom(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A stable coin flip for an integer id: true half the time, deterministically.
export function coinFor(id, seed) {
  return hash2(id * 31 + 5, id * 17 + 23, seed) > 0.5;
}

// Linear interpolation, the one-liner every animation reaches for.
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
