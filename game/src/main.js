// Aurora Courier — game loop and state machine.
// One job: own the frame loop, wire input to physics to rendering, and
// keep the title / flying / landed / crashed states honest.

import { VIEW, RINGS } from './config.js';
import { freshPlane, stepPlane, stepAttract } from './physics.js';
import { allRings } from './world.js';
import { drawScene } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { shotPlane, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const rings = allRings();
const audio = createAudio();
const input = createInput(canvas);
let plane = freshPlane();
let paused = false;
let last = performance.now();
let shotMode = null;

function startFlight() {
  audio.start();
  if (plane.state === 'title' || plane.state === 'landed' || plane.state === 'crashed') {
    plane = freshPlane();
    plane.state = 'flying';
    paused = false;
  }
}

function handleActions(actions) {
  for (const a of actions) {
    if (a === 'start') startFlight();
    if (a === 'restart' && plane.state !== 'title') startFlight();
    if (a === 'flaps' && plane.state === 'flying') plane.flaps = !plane.flaps;
    if (a === 'pause' && plane.state === 'flying') paused = !paused;
    if (a === 'mute') audio.toggleMute();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  input.poll();
  handleActions(input.drainActions());
  if (!paused) {
    if (plane.state === 'title') {
      stepAttract(plane, rings, dt);
    } else if (plane.state === 'flying') {
      const ringsBefore = plane.ringsHit;
      stepPlane(plane, input, rings, dt);
      if (plane.ringsHit > ringsBefore) audio.ringChime(plane.combo);
      if (plane.state === 'landed') audio.fanfare();
      if (plane.state === 'landed' || plane.state === 'crashed') audio.thud();
    }
    audio.update(plane);
  }

  drawScene(ctx, plane, rings, plane.time);
  if (!shotMode) requestAnimationFrame(frame);
}

// Pause when the tab loses focus mid-flight, so a stray tab switch is not
// a mountain.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && plane.state === 'flying') paused = true;
});

// Screenshot mode: pose one frame from ?shot= and stop. The frame is a
// real render of the game's own code; the loop never starts.
function runShot() {
  const shot = shotFromUrl();
  if (!shot) return false;
  const posed = shotPlane(shot.name, shot.seed);
  if (!posed) return false;
  plane = posed;
  shotMode = shot.name;
  drawScene(ctx, plane, rings, plane.time);
  drawScene(ctx, plane, rings, plane.time + 0.05);
  window.__shotReady = true;
  return true;
}

if (!runShot()) {
  requestAnimationFrame(frame);
}
