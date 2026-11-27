// flight.js — plane physics: throttle, pitch, bank, lift, stall, fuel, damage.
// One job: turn control input + time into the next plane state. No drawing here.

export const TUNE = {
  minSpeed: 24,      // m/s — below this the wing stops flying
  maxSpeed: 102,     // m/s at full throttle
  accel: 14,         // m/s^2 toward target speed
  climbRate: 0.62,   // fraction of speed converted to climb by pitch
  turnRate: 0.62,    // rad/s at full bank and healthy speed
  maxPitch: 0.42,    // rad up
  minPitch: -0.38,   // rad down
  pitchSpeed: 1.5,   // rad/s of pitch input
  bankSpeed: 2.4,    // bank units/s
  maxBank: 1.0,
  fuelDrain: 0.55,   // per second at idle
  fuelDrainFull: 1.05, // per second at full throttle
  fuelStart: 100,
};

export function newPlane() {
  return {
    x: 0, y: 132, z: -40,       // metres, y = altitude above sea level
    heading: 0,                 // rad, 0 = north (+z)
    pitch: 0, bank: 0,
    speed: 52, throttle: 0.62,
    vy: 0, fuel: TUNE.fuelStart, damage: 0,
    score: 0, rings: 0, time: 0,
    landed: false, crashed: false, crashReason: '',
  };
}

// controls: { pitchUp, pitchDown, bankLeft, bankRight, throttleUp, throttleDown, brake }
export function stepFlight(p, controls, dt, groundAt) {
  if (p.landed || p.crashed) return p;

  // Throttle: W/S move it, it stays where you leave it (like a real lever).
  if (controls.throttleUp) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (controls.throttleDown) p.throttle = Math.max(0, p.throttle - dt * 0.55);
  if (controls.brake) p.throttle = Math.max(0, p.throttle - dt * 1.4);

  // Pitch and bank ease toward the commanded values — heavy plane, not a twitchy drone.
  const pitchTarget =
    (controls.pitchUp ? TUNE.maxPitch : 0) + (controls.pitchDown ? TUNE.minPitch : 0);
  const bankTarget =
    (controls.bankRight ? TUNE.maxBank : 0) - (controls.bankLeft ? TUNE.maxBank : 0);
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * TUNE.pitchSpeed * 2.2);
  p.bank += (bankTarget - p.bank) * Math.min(1, dt * TUNE.bankSpeed * 1.6);
  if (!controls.pitchUp && !controls.pitchDown) p.pitch *= Math.max(0, 1 - dt * 1.1);
  if (!controls.bankLeft && !controls.bankRight) p.bank *= Math.max(0, 1 - dt * 1.6);

  // Speed chases the throttle setting; drag bites harder the faster you go.
  const targetSpeed = TUNE.minSpeed + p.throttle * (TUNE.maxSpeed - TUNE.minSpeed);
  const drag = p.speed > targetSpeed ? 1.8 : 1.0;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.55 * drag);
  if (p.fuel <= 0) { p.throttle = 0; p.speed = Math.max(18, p.speed - dt * 6); }

  // Turning costs a little speed and needs airspeed to bite.
  const speedFactor = Math.min(1, Math.max(0.15, p.speed / 46));
  p.heading += p.bank * TUNE.turnRate * speedFactor * dt;
  p.speed -= Math.abs(p.bank) * dt * 2.2;

  // Climb: pitch converts speed into altitude; below stall speed the wing gives up
  // and the plane sinks no matter what the pilot commands.
  const stallSink = p.speed < TUNE.minSpeed ? (TUNE.minSpeed - p.speed) * 0.55 : 0;
  p.vy = p.speed * Math.sin(p.pitch) * TUNE.climbRate - stallSink;
  p.y += p.vy * dt;

  // Move over the ground.
  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  p.time += dt;

  // Fuel: throttle is the bill. Running dry is a slow emergency, not an instant fail.
  p.fuel = Math.max(0, p.fuel - (TUNE.fuelDrain + p.throttle * TUNE.fuelDrainFull) * dt);

  // Terrain contact is handled by the caller (runway vs hillside), but the hard
  // floor — sea level — always ends the flight.
  if (p.y <= groundAt + 1.5 && p.vy < -1) {
    p.crashed = true;
    p.crashReason = 'terrain';
  }
  if (p.y < 2) { p.y = 2; p.crashed = true; p.crashReason = 'terrain'; }
  return p;
}

export function addRingBonus(p, accuracy) {
  // accuracy 0..1 (1 = dead centre). Centre hits pay more and refuel a little.
  const pts = 100 + Math.round(accuracy * 150);
  p.score += pts;
  p.rings += 1;
  p.fuel = Math.min(100, p.fuel + 4 + accuracy * 4);
  return pts;
}

export function landingBonus(p) {
  const fuelPts = Math.round(p.fuel) * 5;
  const timePts = Math.max(0, Math.round((240 - p.time)) * 2);
  const gentle = Math.max(0, Math.round((6 - Math.abs(p.vy)) * 20));
  const total = 500 + fuelPts + timePts + gentle;
  p.score += total;
  p.landed = true;
  return { total, fuelPts, timePts, gentle };
}
