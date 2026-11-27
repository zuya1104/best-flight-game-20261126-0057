// Aurora Courier — shared tuning: palette, course and flight constants.
// One job: every number the rest of the game reads lives here, so the
// valley, the plane and the HUD all agree about the world.

export const VIEW = { width: 1280, height: 800 };

export const PALETTE = {
  skyTop: '#1b1440',
  skyMid: '#5b2a6e',
  skyLow: '#e2703a',
  horizonGlow: '#ffb347',
  sunCore: '#fff3c4',
  sunHalo: '#ff9e57',
  auroraA: 'rgba(64, 224, 160, 0.55)',
  auroraB: 'rgba(120, 120, 255, 0.40)',
  auroraC: 'rgba(190, 90, 255, 0.30)',
  ridgeFar: '#4a3566',
  ridgeMid: '#33244d',
  ridgeNear: '#241a38',
  snow: '#e8e4f2',
  rock: '#5d4a6e',
  grass: '#3f6b4f',
  grassDark: '#2c4f38',
  water: '#2a6f8e',
  waterLight: '#7fc4dd',
  runway: '#2b2b33',
  runwayLine: '#f5d76e',
  ringGold: '#ffd166',
  ringCore: '#fff6d8',
  hudAmber: '#ffb454',
  hudGreen: '#7dffb0',
  hudRed: '#ff6b6b',
  hudWhite: '#f4f1ff',
};

export const COURSE = {
  startZ: 0,
  runwayZ: 3700,
  runwayLength: 520,
  runwayX: 0,
  finishZ: 4340,
  valleyWidth: 300,
  floorHeight: 18,
};

// Twelve aurora rings down the valley, then the runway. Ring x/y are
// offsets from the valley centre line at that distance.
export const RINGS = [
  { z: 320, dx: -40, y: 150 },
  { z: 580, dx: 55, y: 190 },
  { z: 840, dx: -70, y: 130 },
  { z: 1100, dx: 30, y: 210 },
  { z: 1360, dx: -20, y: 160 },
  { z: 1620, dx: 75, y: 230 },
  { z: 1880, dx: -60, y: 140 },
  { z: 2140, dx: 45, y: 200 },
  { z: 2400, dx: -35, y: 140 },
  { z: 2660, dx: 60, y: 150 },
  { z: 2920, dx: -50, y: 120 },
  { z: 3180, dx: 10, y: 130 },
];
export const RING_RADIUS = 26;

export const PLANE = {
  minSpeed: 26,
  maxSpeed: 74,
  cruiseSpeed: 52,
  climbRate: 1.0,
  rollRate: 1.9,
  pitchRate: 1.1,
  turnRate: 0.42,
  fuelBurn: 0.5,
  startFuel: 100,
  startAltitude: 150,
  startSpeed: 46,
  gustStrength: 0.05,
};

// Wind gusts: slow sine gusts that nudge the nose, strongest mid-valley.
export function gustAt(z, time) {
  const mid = Math.exp(-Math.pow((z - 1800) / 1400, 2));
  return Math.sin(time * 0.6 + z * 0.004) * PLANE.gustStrength * mid;
}

export const SCORE = {
  ring: 100,
  ringComboStep: 25,
  landingBase: 500,
  landingSoftBonus: 300,
  landingCentreBonus: 200,
};

export const SHOTS = [
  { name: '1-cover.jpg', query: '?shot=cover&seed=7' },
  { name: '2-ring.jpg', query: '?shot=ring&seed=7' },
  { name: '3-landing.jpg', query: '?shot=landing&seed=7' },
  { name: '4-title.jpg', query: '?shot=title&seed=7' },
];

// Landing window: gentle descent and near-centreline is what pays.
export const LANDING = {
  maxSink: 9,
  maxOffset: 13,
  minSpeed: 26,
};
