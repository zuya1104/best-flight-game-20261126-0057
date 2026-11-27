// Aurora Courier — arcade flight model.
// One job: turn throttle, pitch and roll inputs into a plane state that
// feels like flying: speed follows throttle, bank turns the nose, slow
// flight sinks, and the ground (and the runway) decides the ending.

import { COURSE, PLANE, SCORE, gustAt } from './config.js';
import { ringPassed, terrainHeight, isRunway, onRunwayGround } from './world.js';

export function freshPlane() {
  return {
    x: 0,
    y: PLANE.startAltitude,
    z: COURSE.startZ,
    heading: 0,
    pitch: 0,
    roll: 0,
    speed: PLANE.startSpeed,
    throttle: 0.62,
    fuel: PLANE.startFuel,
    flaps: false,
    gearDown: true,
    ringsHit: 0,
    combo: 0,
    score: 0,
    state: 'title', // title | flying | landed | crashed
    crashReason: '',
    landingSoftness: 0,
    landingCentre: 0,
    time: 0,
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Step the plane one frame. `input` holds pitch/roll/throttle axes in
// [-1, 1] plus flags; `rings` is the world ring list; dt is seconds.
export function stepPlane(plane, input, rings, dt) {
  if (plane.state !== 'flying') return plane;
  plane.time += dt;

  // Throttle: W/S or Shift/Ctrl move it; it sets the target speed.
  plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.45, 0, 1);
  const targetSpeed = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  const lift = plane.flaps ? 1.12 : 1.0;
  plane.speed += (targetSpeed * lift - plane.speed) * Math.min(1, dt * 0.7);

  // Pitch and roll follow the stick with a little smoothing. Valley gusts
  // nudge the nose mid-course, so the player is always trimming.
  const pitchTarget = clamp(input.pitch, -1, 1) * 0.32;
  const rollTarget = clamp(input.roll, -1, 1) * 1.05;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * PLANE.pitchRate * 2.4);
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * PLANE.rollRate * 2.2);
  plane.heading += gustAt(plane.z, plane.time) * dt * 0.4;

  // Banking turns the nose; pitching trades speed for climb. A positive
  // roll is a bank to the right, and the nose follows it to the right.
  plane.heading += plane.roll * PLANE.turnRate * (plane.speed / PLANE.cruiseSpeed) * dt;
  const climb = Math.sin(plane.pitch) * plane.speed;
  const sink = plane.speed < 30 ? (30 - plane.speed) * 0.55 : 0;
  // Flaps bite the air: slower, steadier, kinder on the flare.
  const flare = plane.flaps && plane.y < 60 ? 0.45 : 0;
  plane.y += (climb - sink + flare * Math.max(0, -climb)) * dt;
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;

  // Fuel: the throttle drinks it; empty tanks glide you down.
  plane.fuel = Math.max(0, plane.fuel - PLANE.fuelBurn * (0.35 + plane.throttle) * dt);
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.2);

  // Rings: fly through one and the aurora pays out, combo included.
  const ring = rings[plane.ringsHit];
  if (ring && ringPassed(plane, ring)) {
    plane.combo += 1;
    const bonus = SCORE.ring + (plane.combo - 1) * SCORE.ringComboStep;
    plane.score += bonus;
    plane.ringsHit += 1;
    plane.lastRingBonus = bonus;
    plane.lastRingAt = plane.time;
  }

  // The ground: the runway forgives a gentle touchdown, the valley does not.
  const ground = terrainHeight(plane.x, plane.z);
  const verticalSpeed = climb - sink;
  if (plane.y <= ground + 1.5) {
    if (isRunway(plane.x, plane.z) && plane.y <= ground + 2.5) {
      landPlane(plane, verticalSpeed);
    } else {
      crashPlane(plane, plane.y <= 2 ? 'Ditched in the fjord' : 'Clipped the mountainside');
    }
  }

  // Past the strip with no landing is a long walk home: count it a crash.
  if (plane.z > COURSE.finishZ + 120 && plane.state === 'flying') {
    crashPlane(plane, 'Overshot the valley airstrip');
  }
  // Ceiling: the aurora is pretty but thin air is not a runway.
  if (plane.y > 620) plane.y = 620;
  return plane;
}

function landPlane(plane, verticalSpeed) {
  plane.state = 'landed';
  plane.y = COURSE.floorHeight + 1.2;
  plane.speed = Math.max(0, plane.speed - 18);
  plane.landingSoftness = clamp(1 - Math.abs(verticalSpeed) / 9, 0, 1);
  plane.landingCentre = clamp(1 - Math.abs(plane.x - COURSE.runwayX) / 13, 0, 1);
  plane.score += SCORE.landingBase;
  plane.score += Math.round(SCORE.landingSoftBonus * plane.landingSoftness);
  plane.score += Math.round(SCORE.landingCentreBonus * plane.landingCentre);
  plane.score += plane.ringsHit * 10;
}

function crashPlane(plane, reason) {
  plane.state = 'crashed';
  plane.crashReason = reason;
}

// Autopilot for the title screen: a gentle cruise down the valley so the
// backdrop is alive before the player takes the stick.
export function stepAttract(plane, rings, dt) {
  plane.time += dt;
  plane.throttle = 0.55;
  plane.speed += (PLANE.cruiseSpeed - plane.speed) * dt * 0.5;
  plane.heading = Math.sin(plane.time * 0.05) * 0.06;
  plane.roll = Math.sin(plane.time * 0.05) * -0.12;
  plane.pitch = Math.sin(plane.time * 0.11) * 0.04;
  plane.y = 165 + Math.sin(plane.time * 0.13) * 14;
  plane.z += plane.speed * dt;
  if (plane.z > 900) plane.z = 0;
  return plane;
}
