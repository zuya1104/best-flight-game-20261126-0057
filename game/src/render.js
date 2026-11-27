// Aurora Courier — all canvas drawing: dusk sky, aurora, valley mesh,
// rings, the bush plane and the lit HUD.
// One job: turn a plane state into one finished frame, in chase view.

import { PALETTE, VIEW, COURSE, RING_RADIUS } from './config.js';
import {
  terrainHeight, valleyCentre, riverHalfWidth, isWater, isRunway,
  townLights, ringWorld,
} from './world.js';
import { fbm2, noise2, mulberry32 } from './random.js';

const W = VIEW.width;
const H = VIEW.height;
const CX = W / 2;
const CY = H * 0.46;
const FOCAL = H * 1.05;
const TOWN = townLights();

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Project a world point into screen space from a chase camera behind the
// plane. Returns null when the point is behind the camera.
export function project(x, y, z, cam) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  const depth = dx * cam.fx + dz * cam.fz;
  if (depth < 6) return null;
  const lat = dx * cam.rx + dz * cam.rz;
  const vertAngle = Math.atan2(dy, depth) - cam.pitch;
  return {
    sx: CX + (lat / depth) * FOCAL,
    sy: CY - Math.tan(vertAngle) * FOCAL,
    depth,
  };
}

function chaseCamera(plane) {
  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  return {
    x: plane.x - fx * 26,
    y: plane.y + 4.5,
    z: plane.z - fz * 26,
    fx, fz,
    rx: fz, rz: -fx,
    pitch: plane.pitch * 0.85,
  };
}

function skyGradient(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.42, PALETTE.skyMid);
  g.addColorStop(0.62, PALETTE.skyLow);
  g.addColorStop(0.75, PALETTE.horizonGlow);
  g.addColorStop(1, '#2c1a3e');
  return g;
}

function drawSky(ctx, plane, time) {
  ctx.fillStyle = skyGradient(ctx);
  ctx.fillRect(0, 0, W, H);

  // Stars, fading in above the dusk band.
  const rng = mulberry32(99);
  for (let i = 0; i < 130; i++) {
    const sx = rng() * W;
    const sy = rng() * H * 0.34;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i * 1.3));
    ctx.globalAlpha = tw * (1 - sy / (H * 0.4)) * 0.9;
    ctx.fillStyle = '#fff8e0';
    const s = rng() < 0.12 ? 2 : 1;
    ctx.fillRect(sx, sy, s, s);
  }
  ctx.globalAlpha = 1;

  // Low sun, fixed ahead on the valley axis so every shot catches it.
  const sunX = CX - plane.heading * FOCAL * 0.9;
  const sunY = H * 0.60;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
  halo.addColorStop(0.18, 'rgba(255, 158, 87, 0.55)');
  halo.addColorStop(1, 'rgba(255, 158, 87, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();

  drawAurora(ctx, time);
}

function drawAurora(ctx, time) {
  const bands = [
    { base: 96, amp: 34, col: PALETTE.auroraA, speed: 0.21, phase: 0 },
    { base: 150, amp: 44, col: PALETTE.auroraB, speed: 0.13, phase: 2.1 },
    { base: 205, amp: 30, col: PALETTE.auroraC, speed: 0.09, phase: 4.4 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bands) {
    ctx.beginPath();
    ctx.moveTo(0, b.base + Math.sin(time * b.speed + b.phase) * b.amp);
    for (let x = 0; x <= W; x += 32) {
      const y = b.base
        + Math.sin(x * 0.004 + time * b.speed + b.phase) * b.amp
        + Math.sin(x * 0.011 - time * b.speed * 1.7) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, b.base + 130);
    ctx.lineTo(0, b.base + 130);
    ctx.closePath();
    ctx.fillStyle = b.col;
    ctx.fill();
  }
  ctx.restore();
}

// Far ridge silhouettes beyond the terrain mesh, for depth.
function drawRidges(ctx, plane) {
  const layers = [
    { y: H * 0.60, amp: 46, col: PALETTE.ridgeFar, par: 0.12, seed: 5 },
    { y: H * 0.63, amp: 66, col: PALETTE.ridgeMid, par: 0.22, seed: 11 },
  ];
  for (const L of layers) {
    ctx.beginPath();
    ctx.moveTo(-4, H);
    for (let x = -4; x <= W + 4; x += 16) {
      const n = fbm2((x + plane.heading * FOCAL * L.par) * 0.004, L.seed, 7, 3);
      ctx.lineTo(x, L.y - n * L.amp * 2);
    }
    ctx.lineTo(W + 4, H);
    ctx.closePath();
    ctx.fillStyle = L.col;
    ctx.fill();
  }
}

function groundColor(x, z, h, depth) {
  const n = noise2(x * 0.02, z * 0.02, 41);
  if (isWater(x, z)) {
    return n > 0.5 ? PALETTE.waterLight : PALETTE.water;
  }
  if (isRunway(x, z)) {
    return Math.abs(x - COURSE.runwayX) < 1.4 ? PALETTE.runwayLine : PALETTE.runway;
  }
  if (h > 250) return n > 0.45 ? PALETTE.snow : PALETTE.rock;
  if (h > 110) return n > 0.5 ? PALETTE.rock : PALETTE.grassDark;
  if (h > 55) return n > 0.5 ? PALETTE.grassDark : PALETTE.grass;
  return n > 0.55 ? PALETTE.grass : PALETTE.grassDark;
}

// The valley floor and walls as a projected mesh, far to near.
function drawTerrain(ctx, plane, cam) {
  const depths = [16, 24, 34, 48, 66, 90, 122, 165, 222, 300, 400, 535, 715, 950, 1260];
  const cols = 22;
  for (let r = depths.length - 1; r > 0; r--) {
    const dFar = depths[r];
    const dNear = depths[r - 1];
    const zFar = cam.z + cam.fz * dFar;
    const zNear = cam.z + cam.fz * dNear;
    const cxFar = valleyCentre(zFar);
    const cxNear = valleyCentre(zNear);
    for (let k = 0; k < cols; k++) {
      const t0 = k / cols;
      const t1 = (k + 1) / cols;
      const xFar0 = cxFar + (t0 - 0.5) * 1150;
      const xFar1 = cxFar + (t1 - 0.5) * 1150;
      const xNear0 = cxNear + (t0 - 0.5) * 1150;
      const xNear1 = cxNear + (t1 - 0.5) * 1150;
      const pFar0 = project(xFar0, terrainHeight(xFar0, zFar), zFar, cam);
      const pFar1 = project(xFar1, terrainHeight(xFar1, zFar), zFar, cam);
      const pNear0 = project(xNear0, terrainHeight(xNear0, zNear), zNear, cam);
      const pNear1 = project(xNear1, terrainHeight(xNear1, zNear), zNear, cam);
      if (!pFar0 || !pFar1 || !pNear0 || !pNear1) continue;
      const hMid = terrainHeight((xFar0 + xFar1) / 2, zFar);
      ctx.beginPath();
      ctx.moveTo(pNear0.sx, pNear0.sy);
      ctx.lineTo(pNear1.sx, pNear1.sy);
      ctx.lineTo(pFar1.sx, pFar1.sy);
      ctx.lineTo(pFar0.sx, pFar0.sy);
      ctx.closePath();
      ctx.fillStyle = groundColor((xFar0 + xFar1) / 2, zFar, hMid, dFar);
      ctx.fill();
    }
  }
  // Warm haze toward the horizon so far ground melts into the dusk.
  const haze = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.72);
  haze.addColorStop(0, 'rgba(255, 158, 87, 0.34)');
  haze.addColorStop(1, 'rgba(255, 158, 87, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, H * 0.42, W, H * 0.3);
}

function drawClouds(ctx, plane, cam, time) {
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const cz = 300 + i * 260 + Math.sin(i * 7.3) * 90;
    const cx = valleyCentre(cz) + (Math.sin(i * 3.1) * 420);
    const cy = 300 + (i % 4) * 42 + Math.sin(time * 0.2 + i) * 5;
    const p = project(cx, cy, cz, cam);
    if (!p || p.depth > 1500) continue;
    const s = clamp(900 / p.depth, 0.25, 1.4);
    ctx.globalAlpha = 0.16 * s + 0.05;
    ctx.fillStyle = '#ffd9c2';
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, 150 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(p.sx - 70 * s, p.sy + 8 * s, 90 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(p.sx + 80 * s, p.sy + 6 * s, 80 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTownLights(ctx, cam) {
  ctx.save();
  for (const L of TOWN) {
    const p = project(L.x, terrainHeight(L.x, L.z) + 4, L.z, cam);
    if (!p || p.depth > 1400) continue;
    const s = clamp(500 / p.depth, 0.4, 1.6);
    ctx.globalAlpha = clamp(1.4 - p.depth / 1400, 0.15, 0.95);
    ctx.fillStyle = L.warm ? '#ffb454' : '#9fd8ff';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12 * s;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRunwayLights(ctx, cam) {
  const r0 = COURSE.runwayZ;
  const r1 = COURSE.runwayZ + COURSE.runwayLength;
  ctx.save();
  for (let z = r0; z <= r1; z += 40) {
    for (const side of [-13, 13]) {
      const p = project(COURSE.runwayX + side, COURSE.floorHeight + 1, z, cam);
      if (!p || p.depth > 1500) continue;
      ctx.globalAlpha = clamp(1.3 - p.depth / 1500, 0.2, 1);
      ctx.fillStyle = '#ffb454';
      ctx.shadowColor = '#ffb454';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Green threshold bar at the runway head.
  const t = project(COURSE.runwayX, COURSE.floorHeight + 1, r0, cam);
  if (t && t.depth < 1500) {
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#7dffb0';
    ctx.shadowColor = '#7dffb0';
    ctx.shadowBlur = 14;
    ctx.fillRect(t.sx - 26, t.sy - 3, 52, 6);
  }
  ctx.restore();
}

function drawRings(ctx, plane, cam, rings, time) {
  const next = rings[plane.ringsHit];
  const sorted = [...rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    const w = ringWorld(ring);
    const p = project(w.x, w.y, w.z, cam);
    if (!p || p.depth > 1500) continue;
    const idx = rings.indexOf(ring);
    const passed = idx < plane.ringsHit;
    const rx = (RING_RADIUS / p.depth) * FOCAL;
    const ry = rx * 0.96;
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.rotate(plane.roll * 0.12);
    ctx.globalAlpha = passed ? 0.28 : clamp(1.25 - p.depth / 1600, 0.3, 1);
    ctx.lineWidth = Math.max(2, rx * 0.16);
    ctx.strokeStyle = passed ? '#7dffb0' : PALETTE.ringGold;
    ctx.shadowColor = passed ? '#7dffb0' : PALETTE.ringGold;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, rx * 0.05);
    ctx.strokeStyle = PALETTE.ringCore;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Guide chevron on the next ring.
    if (next && ring === next) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 4);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.ringCore;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NEXT RING', 0, -ry - 14);
    }
    ctx.restore();
  }
  // Dotted guide line from the nose to the next ring.
  if (next) {
    const w = ringWorld(next);
    const p = project(w.x, w.y, w.z, cam);
    if (p) {
      ctx.save();
      ctx.setLineDash([6, 10]);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CX, H * 0.62 - 60);
      ctx.lineTo(p.sx, p.sy);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawPlaneShadow(ctx, plane, cam) {
  const gy = terrainHeight(plane.x, plane.z) + 1;
  const p = project(plane.x, gy, plane.z, cam);
  if (!p) return;
  const s = clamp(1400 / (plane.y - gy + 60), 0.3, 1.4);
  ctx.save();
  ctx.globalAlpha = clamp(0.34 - (plane.y - gy) / 900, 0.05, 0.3);
  ctx.fillStyle = '#120a24';
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, 46 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The bush plane, chase view: tail near the camera, nose to the sky.
function drawPlane(ctx, plane, time) {
  const px = CX + plane.roll * 26;
  const py = H * 0.62 + plane.pitch * FOCAL * 0.28;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.roll * 0.85);
  ctx.scale(1, 1);

  // Landing-light beam when low over the valley.
  if (plane.y < 120) {
    const beam = ctx.createLinearGradient(0, -60, 0, -260);
    beam.addColorStop(0, 'rgba(255, 244, 200, 0.30)');
    beam.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-14, -58);
    ctx.lineTo(14, -58);
    ctx.lineTo(90, -260);
    ctx.lineTo(-90, -260);
    ctx.closePath();
    ctx.fill();
  }

  // Main wing, seen from above: cream with red tips.
  ctx.fillStyle = '#f3ead2';
  ctx.beginPath();
  ctx.moveTo(-178, 6);
  ctx.lineTo(-34, -14);
  ctx.lineTo(34, -14);
  ctx.lineTo(178, 6);
  ctx.lineTo(150, 24);
  ctx.lineTo(-150, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(-178, 6);
  ctx.lineTo(-150, 4);
  ctx.lineTo(-138, 22);
  ctx.lineTo(-150, 24);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(178, 6);
  ctx.lineTo(150, 4);
  ctx.lineTo(138, 22);
  ctx.lineTo(150, 24);
  ctx.closePath();
  ctx.fill();

  // Fuselage: tail wide at the bottom, nose narrow at the top.
  const fus = ctx.createLinearGradient(0, 58, 0, -72);
  fus.addColorStop(0, '#e8dcc0');
  fus.addColorStop(1, '#fbf6e6');
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(-24, 58);
  ctx.quadraticCurveTo(-30, 0, -9, -70);
  ctx.quadraticCurveTo(0, -76, 9, -70);
  ctx.quadraticCurveTo(30, 0, 24, 58);
  ctx.quadraticCurveTo(0, 66, -24, 58);
  ctx.fill();
  // Red cheatline down the fuselage sides.
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-22, 52);
  ctx.quadraticCurveTo(-26, 0, -8, -62);
  ctx.moveTo(22, 52);
  ctx.quadraticCurveTo(26, 0, 8, -62);
  ctx.stroke();
  // Cockpit windows, glinting.
  ctx.fillStyle = '#20344d';
  ctx.beginPath();
  ctx.roundRect(-13, -58, 11, 16, 4);
  ctx.roundRect(2, -58, 11, 16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-11, -56, 3, 12);
  ctx.fillRect(4, -56, 3, 12);

  // Vertical fin at the tail, with the courier's mark.
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(-22, 56);
  ctx.lineTo(22, 56);
  ctx.lineTo(9, 12);
  ctx.lineTo(-9, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fbf6e6';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AC', 0, 50);

  // Horizontal stabiliser.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(-72, 46);
  ctx.lineTo(-12, 34);
  ctx.lineTo(12, 34);
  ctx.lineTo(72, 46);
  ctx.lineTo(58, 56);
  ctx.lineTo(-58, 56);
  ctx.closePath();
  ctx.fill();

  // Propeller: spinning disc seen edge-on from behind the nose.
  const spin = time * 26;
  ctx.save();
  ctx.translate(0, -72);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#d8cfae';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.rotate(Math.sin(spin) * 0.9);
  ctx.strokeStyle = '#3a2f22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(30, 0);
  ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Nav lights: red port, green starboard, white tail strobe.
  const strobe = Math.sin(time * 6) > 0.6;
  ctx.save();
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ff3b30';
  ctx.shadowColor = '#ff3b30';
  ctx.beginPath();
  ctx.arc(-176, 14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2eff7a';
  ctx.shadowColor = '#2eff7a';
  ctx.beginPath();
  ctx.arc(176, 14, 5, 0, Math.PI * 2);
  ctx.fill();
  if (strobe) {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 62, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Registration on the rear fuselage.
  ctx.fillStyle = '#7a2d22';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N7AC · AURORA COURIER', 0, 40);

  ctx.restore();
}

function tape(ctx, x, y, w, h, value, step, unit, fmt) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 10, 36, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.clip();
  const per = h / (step * 6);
  const base = Math.floor(value / step) * step;
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    const dy = y - (v - value) * per;
    const major = v % (step * 5) === 0;
    ctx.strokeStyle = PALETTE.hudAmber;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 4, dy);
    ctx.lineTo(x - w / 2 + (major ? 16 : 10), dy);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = PALETTE.hudWhite;
      ctx.fillText(fmt(v), x - w / 2 + 20, dy + 4);
    }
  }
  ctx.restore();
  // Current value readout.
  ctx.save();
  ctx.fillStyle = '#120a24';
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - 6, y - 13, w + 12, 26, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(fmt(value) + unit, x, y + 5);
  ctx.restore();
}

function drawCompass(ctx, plane) {
  const deg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  const y = 34;
  ctx.save();
  ctx.fillStyle = 'rgba(16, 10, 36, 0.72)';
  ctx.beginPath();
  ctx.roundRect(CX - 190, y - 18, 380, 36, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.6)';
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(CX - 190, y - 18, 380, 36);
  ctx.clip();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  for (let d = -75; d <= 75; d += 15) {
    const a = Math.round((deg + d) / 15) * 15;
    const aa = ((a % 360) + 360) % 360;
    const x = CX + (a - deg) * 3.4;
    const label = aa === 0 ? 'N' : aa === 90 ? 'E' : aa === 180 ? 'S' : aa === 270 ? 'W' : String(aa / 10);
    ctx.fillStyle = aa % 90 === 0 ? PALETTE.hudAmber : PALETTE.hudWhite;
    ctx.fillText(label, x, y + 5);
    ctx.strokeStyle = PALETTE.hudAmber;
    ctx.beginPath();
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x, y + 16);
    ctx.stroke();
  }
  ctx.restore();
  // Centre caret + digital heading.
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(CX - 7, y - 22);
  ctx.lineTo(CX + 7, y - 22);
  ctx.lineTo(CX, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HDG ' + String(Math.round(deg)).padStart(3, '0') + '°', CX, y + 34);
}

function drawHorizonGauge(ctx, plane) {
  const x = CX;
  const y = H - 92;
  const r = 52;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  ctx.translate(0, plane.pitch * 160);
  ctx.fillStyle = '#3a6fd8';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-4, 0);
  ctx.lineTo(0, -5);
  ctx.lineTo(4, 0);
  ctx.lineTo(16, 0);
  ctx.lineTo(12, 4);
  ctx.lineTo(-12, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.hudWhite;
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r + 16);
}

function drawHud(ctx, plane, rings, time) {
  const knots = Math.round(plane.speed * 1.944);
  const feet = Math.round(plane.y * 3.281);
  tape(ctx, 62, 150, 104, 220, knots, 10, ' kt', (v) => String(Math.round(v)));
  tape(ctx, W - 62, 150, 104, 220, feet, 100, ' ft', (v) => String(Math.round(v)));

  drawCompass(ctx, plane);
  drawHorizonGauge(ctx, plane);

  // Score, rings and fuel.
  ctx.save();
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = PALETTE.hudWhite;
  ctx.fillText('SCORE ' + plane.score, W - 24, 84);
  ctx.font = '15px monospace';
  ctx.fillStyle = PALETTE.ringGold;
  const next = rings[plane.ringsHit];
  const dist = next ? Math.max(0, Math.round(next.z - plane.z)) : 0;
  ctx.fillText('RINGS ' + plane.ringsHit + '/' + rings.length + (next ? ' · NEXT ' + dist + ' m' : ' · RUNWAY AHEAD'), W - 24, 108);
  // Runway distance once the rings are done: the strip is the mission now.
  if (!next) {
    const rwy = Math.max(0, Math.round((COURSE.runwayZ - plane.z) / 100) / 10);
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.fillText('RWY ' + rwy.toFixed(1) + ' km — GEAR DOWN, FLAPS', W - 24, 132);
  }
  ctx.textAlign = 'left';
  ctx.font = '15px monospace';
  ctx.fillStyle = plane.fuel < 25 ? PALETTE.hudRed : PALETTE.hudGreen;
  ctx.fillText('FUEL ' + Math.round(plane.fuel) + '%', 24, 84);
  ctx.fillStyle = 'rgba(16, 10, 36, 0.72)';
  ctx.fillRect(24, 94, 150, 10);
  ctx.fillStyle = plane.fuel < 25 ? PALETTE.hudRed : PALETTE.hudGreen;
  ctx.fillRect(24, 94, 150 * (plane.fuel / 100), 10);
  ctx.fillStyle = PALETTE.hudWhite;
  ctx.fillText('THR ' + Math.round(plane.throttle * 100) + '%' + (plane.flaps ? ' · FLAPS' : ''), 24, 140);
  ctx.fillStyle = 'rgba(16, 10, 36, 0.72)';
  ctx.fillRect(24, 150, 150, 10);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.fillRect(24, 150, 150 * plane.throttle, 10);
  ctx.restore();

  // Ring bonus flash.
  if (plane.lastRingAt && time - plane.lastRingAt < 1.6) {
    const a = 1 - (time - plane.lastRingAt) / 1.6;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.ringGold;
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.shadowColor = PALETTE.ringGold;
    ctx.shadowBlur = 18;
    ctx.fillText('+' + plane.lastRingBonus + '  RING ' + plane.ringsHit, CX, 130);
    ctx.restore();
  }

  // Warnings.
  const ground = terrainHeight(plane.x, plane.z);
  ctx.save();
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  if (plane.state === 'flying' && plane.y - ground < 35 && !isRunway(plane.x, plane.z)) {
    ctx.fillStyle = Math.sin(time * 8) > 0 ? PALETTE.hudRed : '#ffffff';
    ctx.fillText('⚠ TERRAIN — PULL UP', CX, H - 170);
  }
  if (plane.state === 'flying' && plane.fuel < 20) {
    ctx.fillStyle = PALETTE.hudRed;
    ctx.fillText('LOW FUEL — LAND SOON', CX, H - 146);
  }
  ctx.restore();

  // Vignette.
  const vg = ctx.createRadialGradient(CX, H / 2, H * 0.42, CX, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(10, 6, 24, 0)');
  vg.addColorStop(1, 'rgba(10, 6, 24, 0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Speed streaks at high throttle: faint lines rushing past the edges.
  if (plane.state === 'flying' && plane.speed > 58) {
    const streak = (plane.speed - 58) / 16;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 210, ' + (0.22 * streak).toFixed(2) + ')';
    ctx.lineWidth = 2;
    const rng = mulberry32(4242);
    for (let i = 0; i < 10; i++) {
      const sx = rng() * W;
      const sy = H * 0.15 + rng() * H * 0.7;
      const len = 40 + rng() * 90 * streak;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + len);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTitle(ctx, plane, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 7, 28, 0.45)';
  ctx.fillRect(0, 0, W, H * 0.42);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6d8';
  ctx.shadowColor = PALETTE.ringGold;
  ctx.shadowBlur = 26;
  ctx.font = 'bold 74px Georgia, serif';
  ctx.fillText('AURORA COURIER', CX, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = '22px Georgia, serif';
  ctx.fillText('A fjord mail run at dusk — thread the aurora rings, land the strip', CX, 192);
  ctx.fillStyle = PALETTE.hudWhite;
  ctx.font = '17px monospace';
  ctx.fillText('↑ ↓ pitch      ← → bank      W / S throttle      F flaps', CX, 240);
  ctx.fillText('Mouse steers too — click or press ENTER to take the stick', CX, 268);
  if (Math.sin(time * 3) > -0.2) {
    ctx.fillStyle = PALETTE.ringGold;
    ctx.font = 'bold 20px monospace';
    ctx.fillText('— PRESS ENTER TO FLY —', CX, 316);
  }
  ctx.restore();
}

function drawEndPanel(ctx, plane) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 7, 28, 0.78)';
  ctx.beginPath();
  ctx.roundRect(CX - 300, 170, 600, 300, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudAmber;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  if (plane.state === 'landed') {
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('DELIVERED!', CX, 232);
    ctx.fillStyle = PALETTE.hudWhite;
    ctx.font = '17px monospace';
    ctx.fillText('Rings flown: ' + plane.ringsHit + ' / 12', CX, 276);
    ctx.fillText('Touchdown softness: ' + Math.round(plane.landingSoftness * 100) + '%', CX, 304);
    ctx.fillText('Centreline: ' + Math.round(plane.landingCentre * 100) + '%', CX, 332);
  } else {
    ctx.fillStyle = PALETTE.hudRed;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('DOWN IN THE FJORD', CX, 232);
    ctx.fillStyle = PALETTE.hudWhite;
    ctx.font = '17px monospace';
    ctx.fillText(plane.crashReason || 'The valley wins this round.', CX, 276);
    ctx.fillText('Rings flown: ' + plane.ringsHit + ' / 12', CX, 304);
  }
  ctx.fillStyle = PALETTE.ringGold;
  ctx.font = 'bold 26px monospace';
  ctx.fillText('FINAL SCORE  ' + plane.score, CX, 380);
  ctx.fillStyle = PALETTE.hudWhite;
  ctx.font = '16px monospace';
  ctx.fillText('Press R to fly again', CX, 428);
  ctx.restore();
}

// One finished frame. `rings` is the world ring list (with .z/.dx/.y).
export function drawScene(ctx, plane, rings, time) {
  const cam = chaseCamera(plane);
  drawSky(ctx, plane, time);
  drawRidges(ctx, plane);
  drawTerrain(ctx, plane, cam);
  drawClouds(ctx, plane, cam, time);
  drawRings(ctx, plane, cam, rings, time);
  drawTownLights(ctx, cam);
  drawRunwayLights(ctx, cam);
  drawPlaneShadow(ctx, plane, cam);
  drawPlane(ctx, plane, time);
  drawHud(ctx, plane, rings, time);
  if (plane.state === 'title') drawTitle(ctx, plane, time);
  if (plane.state === 'landed' || plane.state === 'crashed') drawEndPanel(ctx, plane);
}
