// terrain.js — seeded terrain: value-noise heightfield, valley carve along the
// course, a flat shelf for the runway, plus sky, far mountains and clouds.
// Deterministic: one fixed seed reproduces one world (procedural-gen pattern).

export const SEED = 20261126;

// SplitMix64-style integer hash -> [0,1). Same seed, same numbers, every run.
function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t) { return t * t * (3 - 2 * t); }

function valueNoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  const u = smooth(fx), v = smooth(fz);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; // -1..1
}

function fbm(x, z, seed) {
  return valueNoise(x, z, seed) * 0.55
    + valueNoise(x * 2.13 + 11.7, z * 2.13 + 5.3, seed + 7) * 0.3
    + valueNoise(x * 4.31 + 3.1, z * 4.31 + 9.4, seed + 13) * 0.15;
}

// Distance from (x,z) to a polyline — used to carve a flyable valley.
export function distToCourse(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, pz = az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

export function makeTerrain(coursePts, runway) {
  function rawHeight(x, z) {
    const n = fbm(x * 0.0035, z * 0.0035, SEED);
    const ridge = Math.abs(fbm(x * 0.0016 + 40, z * 0.0016 + 17, SEED + 31));
    return 10 + n * 34 + ridge * 46;
  }
  function heightAt(x, z) {
    let h = rawHeight(x, z);
    // Valley carve: the course stays low and flyable, hills rise away from it.
    const d = distToCourse(x, z, coursePts);
    const carve = 0.22 + 0.78 * smooth(Math.min(1, Math.max(0, (d - 70) / 260)));
    h *= carve;
    // Runway shelf: flat ground around the strip so landings are fair.
    const rd = Math.hypot(x - runway.x, z - runway.z);
    if (rd < 420) {
      const k = smooth(Math.min(1, Math.max(0, (rd - 130) / 290)));
      h = 4 + (h - 4) * k;
    }
    return h;
  }
  return { heightAt, rawHeight };
}

// ---- sky, mountains, clouds (drawn behind the terrain mesh) ----

export function drawSky(ctx, W, H, heading, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, '#2f6fb4');
  g.addColorStop(0.55, '#7fb8de');
  g.addColorStop(1, '#cfe8f5');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.56);

  // Sun, fixed in the sky, drifting slowly with the clock.
  const sx = W * 0.78, sy = H * 0.13;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
  sg.addColorStop(0, 'rgba(255,246,200,0.95)');
  sg.addColorStop(0.25, 'rgba(255,226,140,0.55)');
  sg.addColorStop(1, 'rgba(255,226,140,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sx - 95, sy - 95, 190, 190);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();

  // Far mountain ridges, parallaxed by heading so turning feels like turning.
  const horizonY = H * 0.44;
  for (let layer = 0; layer < 2; layer++) {
    const base = horizonY - (layer === 0 ? 34 : 78);
    const amp = layer === 0 ? 42 : 66;
    const shift = heading * (layer === 0 ? 260 : 130) + time * (layer === 0 ? 0 : 0);
    ctx.fillStyle = layer === 0 ? '#5d7d99' : '#42586e';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    for (let x = 0; x <= W; x += 8) {
      const w = (x + shift) * 0.004 + layer * 13.7;
      const y = base - Math.abs(fbm(w, layer * 7.3, SEED + 101)) * amp
        - Math.abs(valueNoise(w * 2.7, 3.3, SEED + 55)) * amp * 0.4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, horizonY + 4);
    ctx.closePath(); ctx.fill();
  }

  // Distant ground haze: fills the band between the mountain line and the
  // near terrain mesh so no bare sky shows at the horizon.
  const haze = ctx.createLinearGradient(0, horizonY, 0, H * 0.56);
  haze.addColorStop(0, '#b7cfa6');
  haze.addColorStop(1, '#8fb573');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY, W, H * 0.56 - horizonY);

  // Soft clouds, seeded positions, slow drift.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 12; i++) {
    const cx = ((hash2(i, 3, SEED) * W * 1.4 + time * (2 + i % 3) - heading * 300) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = H * (0.06 + hash2(i, 9, SEED) * 0.24);
    const s = 26 + hash2(i, 5, SEED) * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s, s * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.7, cy + 4, s * 0.7, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return horizonY;
}

// Height-band colour: grass valley -> dry slopes -> rock -> snow caps.
export function groundColor(h, ix, iz) {
  const dither = ((ix * 7 + iz * 13) % 5 === 0) ? 7 : 0;
  let r, g, b;
  if (h < 14) { r = 96 - dither; g = 148 - dither; b = 74; }
  else if (h < 30) { r = 122 - dither; g = 150; b = 82; }
  else if (h < 52) { r = 146; g = 138 - dither; b = 92; }
  else if (h < 78) { r = 128 - dither; g = 112; b = 96; }
  else { r = 226; g = 232; b = 238; }
  return `rgb(${r|0},${g|0},${b|0})`;
}
