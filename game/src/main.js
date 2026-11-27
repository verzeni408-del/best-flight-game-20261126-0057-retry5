// main.js — game loop and state machine (menu / flying / paused / ended).
// Wires flight + terrain + rings + render + hud + input + audio together.
// Deterministic screenshot poses via ?shot=menu|fly|ring|land (drawn once,
// synchronously, so a headless capture gets the exact frame).

import { newPlane, stepFlight, addRingBonus, landingBonus, TUNE } from './flight.js';
import { makeTerrain } from './terrain.js';
import { buildCourse, checkRings, checkLanding, courseHeadingAt, COURSE } from './rings.js';
import { drawScene } from './render.js';
import { drawHUD, drawMenu, drawEnd } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // menu | fly | ring | land

const input = createInput(canvas);
const audio = createAudio();
let best = 0;
try { best = Number(localStorage.getItem('skycourier.best') || 0); } catch { best = 0; }

let course = buildCourse();
const terrain = makeTerrain(COURSE, course.runway);
course.groundAt = (x, z) => terrain.heightAt(x, z);

let plane = newPlane();
let state = 'menu'; // menu | flying | paused | ended
let message = null;
let breakdown = null;
let time = 0;
let last = performance.now();

function reset() {
  course = buildCourse();
  course.groundAt = (x, z) => terrain.heightAt(x, z);
  plane = newPlane();
  plane.heading = courseHeadingAt(course, 0);
  state = 'flying';
  message = { text: 'RING 1 AHEAD — THREAD IT!', sub: 'W/S throttle · Arrows fly', until: time + 3.2, color: '#ffd25e' };
  breakdown = null;
}

function flash(text, sub, color, dur = 2.2) {
  message = { text, sub: sub || '', until: time + dur, color: color || '#ffd25e' };
}

function step(dt) {
  time += dt;
  if (state !== 'flying') return;
  const groundY = terrain.heightAt(plane.x, plane.z);
  stepFlight(plane, input.controls(), dt, groundY);
  audio.setEngine(plane.throttle, true);

  // Rings first: a pass pays, a miss just moves the target on.
  const ev = checkRings(course, plane);
  if (ev && ev.type === 'pass') {
    const pts = addRingBonus(plane, ev.accuracy);
    flash(`RING ${ev.ring + 1}  +${pts}`, ev.accuracy > 0.7 ? 'DEAD CENTRE — beautiful flying' : 'Through! Fuel topped up', '#7dff9e');
    audio.ring();
  } else if (ev && ev.type === 'miss') {
    flash(`RING ${ev.ring + 1} MISSED`, 'Next ring is already ahead — keep flying', '#ff9a7a', 1.6);
    audio.miss();
  }

  // Landing: only once every ring is done (or missed) and the strip is under us.
  if (course.done) {
    const land = checkLanding(plane, course.runway, groundY);
    if (land && land.type === 'landed') {
      breakdown = landingBonus(plane);
      state = 'ended';
      flash('', '', '', 0);
      audio.land();
      audio.setEngine(0, false);
      saveBest();
    } else if (land && land.type === 'hard') {
      plane.damage += 45;
      plane.vy = 2.5; // bounce, don't stick
      plane.y = groundY + 3;
      flash('TOO HARD!', 'Flare gentler — ease the nose up before touchdown', '#ff5340');
      if (plane.damage >= 100) { crash('hard'); }
    } else if (land && land.type === 'fast') {
      flash('TOO FAST TO LAND', 'Cut throttle and go around', '#ff9a7a', 1.4);
    }
  }

  // Terrain strike (outside the runway) and fuel exhaustion end the run.
  if (plane.crashed) { crash(plane.crashReason); return; }
  if (plane.fuel <= 0 && plane.y <= groundY + 2) { crash('fuel'); return; }
  if (plane.fuel <= 0 && plane.speed < 26 && plane.y < groundY + 30) {
    // Gliding on empty tanks into the valley floor.
    plane.y -= 6 * dt;
    if (plane.y <= groundY + 1.5) { crash('fuel'); }
  }

  // Low-fuel and low-altitude warnings — decisions the pilot can still make.
  if (plane.fuel < 25 && Math.floor(time * 2) % 2 === 0) {
    flash('LOW FUEL', 'Next ring refuels you — fly clean', '#ff5340', 0.6);
  }
}

function crash(reason) {
  plane.crashed = true;
  plane.crashReason = reason;
  state = 'ended';
  audio.crash();
  audio.setEngine(0, false);
  saveBest();
}

function saveBest() {
  if (plane.score > best) {
    best = plane.score;
    try { localStorage.setItem('skycourier.best', String(best)); } catch { /* offline-safe */ }
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (state === 'menu') {
    // Menu shows the world behind the title: a parked pose over the valley.
    const demo = { ...plane, heading: 0.12, y: 150, speed: 0, throttle: 0 };
    drawScene(ctx, W, H, demo, terrain, course, time);
    drawMenu(ctx, W, H, best, shot === 'menu');
    return;
  }
  drawScene(ctx, W, H, plane, terrain, course, time);
  drawHUD(ctx, W, H, plane, course, message, time);
  if (state === 'paused') {
    ctx.fillStyle = 'rgba(6,18,32,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2 - 8);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('P to resume · R to restart', W / 2, H / 2 + 32);
  }
  if (state === 'ended') drawEnd(ctx, W, H, plane, breakdown);
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (input.wasPressed('Enter') && state === 'menu') { audio.unlock(); reset(); }
  if (input.wasPressed('KeyR') && (state === 'ended' || state === 'paused' || state === 'flying')) reset();
  if (input.wasPressed('KeyP') && (state === 'flying' || state === 'paused')) {
    state = state === 'flying' ? 'paused' : 'flying';
  }
  if (input.wasPressed('KeyM')) audio.toggleMute();
  if (input.wasPressed('Enter') && state === 'ended') reset();
  if (!shot) step(dt); // ?shot= poses are frozen: the capture is the pose, every time
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

// ---- deterministic screenshot poses (?shot=) ----
function poseForShot(mode) {
  reset();
  state = 'flying';
  if (mode === 'menu') { state = 'menu'; return; }
  if (mode === 'fly') {
    // Mid-course, ring 3 dead ahead, throttle up, valley walls on both sides.
    const ring = course.rings[2];
    plane.x = ring.x - Math.sin(0.1) * 190;
    plane.z = ring.z - 190;
    plane.y = ring.y + 16;
    plane.heading = 0.1;
    plane.speed = 64; plane.throttle = 0.72;
    plane.time = 41; plane.score = 320; plane.rings = 2;
    course.nextRing = 2;
    course.rings[0].passed = true; course.rings[1].passed = true;
    message = { text: '', until: 0 };
    return;
  }
  if (mode === 'ring') {
    // Just inside ring 4: the gold hoop fills the frame, score popping.
    const ring = course.rings[3];
    plane.x = ring.x; plane.z = ring.z - 26; plane.y = ring.y + 2;
    plane.heading = 0.06;
    plane.speed = 66; plane.throttle = 0.78;
    plane.time = 63; plane.score = 512; plane.rings = 4;
    course.nextRing = 4;
    course.rings.forEach((r, i) => { r.passed = i < 4; });
    message = { text: 'RING 4  +235', sub: 'DEAD CENTRE — beautiful flying', until: 9999, color: '#7dff9e' };
    time = 0; // message uses time base; keep it visible
    return;
  }
  if (mode === 'land') {
    // Final approach: runway 27 ahead, gear-down call, low and slow.
    course.rings.forEach((r) => { r.passed = true; });
    course.nextRing = course.rings.length;
    course.done = true;
    plane.x = 4; plane.z = course.runway.z - 260; plane.y = 30;
    plane.heading = 0; plane.pitch = -0.04;
    plane.speed = 44; plane.throttle = 0.30;
    plane.time = 148; plane.score = 1240; plane.rings = 8;
    message = { text: 'FINAL — RUNWAY 27', sub: 'Low and slow · flare before touchdown', until: 9999, color: '#ffd25e' };
    time = 0;
    return;
  }
}

if (shot) {
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none'; // screenshots stay clean of the help line
  poseForShot(shot);
  draw(); // synchronous first frame: headless capture gets the exact pose
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}

// Expose a tiny self-test hook for headless verification (no network, no side effects).
window.__skycourier = {
  state: () => state,
  plane: () => ({ x: plane.x, y: plane.y, z: plane.z, score: plane.score, rings: plane.rings }),
  step: (n) => { for (let i = 0; i < n; i++) step(1 / 60); return plane.score; },
};
