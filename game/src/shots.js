// Aurora Courier — deterministic screenshot scenes.
// One job: given ?shot=<name>&seed=<n>, pose the plane mid-flight so one
// rendered frame is a finished screenshot. Real game code, real render;
// only the state is staged, never the pixels.

import { COURSE, RINGS } from './config.js';
import { valleyCentre } from './world.js';
import { freshPlane } from './physics.js';

// Build the plane state for a named shot. Returns null for unknown names.
// The seed shifts the aurora phase a touch so re-shoots are never identical.
export function shotPlane(name, seed) {
  const plane = freshPlane();
  const phase = (seed % 7) * 0.9;
  if (name === 'cover') {
    // Mid-valley, sixth ring dead ahead, fjord and town below, dusk light.
    plane.state = 'flying';
    plane.z = 1480;
    plane.x = valleyCentre(1480) + 18;
    plane.y = 168;
    plane.heading = 0.02;
    plane.pitch = 0.02;
    plane.roll = -0.08;
    plane.speed = 56;
    plane.throttle = 0.72;
    plane.fuel = 71;
    plane.ringsHit = 5;
    plane.combo = 3;
    plane.score = 575;
    plane.time = 31.4 + phase;
    plane.lastRingBonus = 150;
    plane.lastRingAt = 30.6 + phase;
    return plane;
  }
  if (name === 'ring') {
    // A breath from the fourth ring: gold torus filling the view.
    plane.state = 'flying';
    plane.z = 1042;
    plane.x = valleyCentre(1100) + 30;
    plane.y = 208;
    plane.heading = -0.01;
    plane.pitch = 0.03;
    plane.roll = 0.14;
    plane.speed = 58;
    plane.throttle = 0.78;
    plane.fuel = 82;
    plane.ringsHit = 3;
    plane.combo = 3;
    plane.score = 375;
    plane.time = 22.8 + phase;
    plane.lastRingBonus = 150;
    plane.lastRingAt = 22.1 + phase;
    return plane;
  }
  if (name === 'landing') {
    // Final approach: lit strip ahead, gear down, low over the fjord.
    plane.state = 'flying';
    plane.z = 3300;
    plane.x = 6;
    plane.y = 52;
    plane.heading = 0.0;
    plane.pitch = -0.05;
    plane.roll = 0.02;
    plane.speed = 34;
    plane.throttle = 0.3;
    plane.fuel = 34;
    plane.flaps = true;
    plane.ringsHit = 12;
    plane.combo = 12;
    plane.score = 1850;
    plane.time = 96.2 + phase;
    return plane;
  }
  if (name === 'title') {
    // Attract mode over the fjord mouth: title card on a live valley.
    plane.state = 'title';
    plane.z = 620;
    plane.x = valleyCentre(620) - 30;
    plane.y = 175;
    plane.heading = 0.04;
    plane.pitch = 0.01;
    plane.roll = -0.06;
    plane.speed = 50;
    plane.throttle = 0.55;
    plane.fuel = 100;
    plane.time = 12.5;
    return plane;
  }
  return null;
}

// Parse ?shot= from the page URL. Returns { name, seed } or null.
export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const name = q.get('shot');
  if (!name) return null;
  return { name, seed: Number(q.get('seed') || '7') };
}
