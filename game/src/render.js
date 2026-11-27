// render.js — scene composition: sky, terrain mesh, rings, runway, course guide
// and the plane, in chase view. Owns the camera + projection; nothing else here
// decides game state.

import { drawSky, groundColor } from './terrain.js';
import { drawPlane } from './plane.js';
import { RING_RADIUS } from './rings.js';

const FOCAL = 640; // px at 720p — matches the 1280x720 canvas

function makeCamera(p) {
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  const rx = Math.cos(p.heading), rz = -Math.sin(p.heading);
  // Chase camera: behind and above the tail, looking where the nose points.
  const cam = {
    x: p.x - fx * 15, z: p.z - fz * 15, y: p.y + 4.6,
    fx, fz, rx, rz,
  };
  return cam;
}

// World point -> screen. Returns null behind the camera.
function project(cam, wx, wy, wz, W, H, horizonY) {
  const dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
  const fwd = dx * cam.fx + dz * cam.fz;
  if (fwd < 2) return null;
  const right = dx * cam.rx + dz * cam.rz;
  const s = FOCAL / fwd;
  return { x: W / 2 + right * s, y: horizonY - dy * s, s, fwd };
}

export function drawScene(ctx, W, H, p, terrain, course, time) {
  const horizonY = drawSky(ctx, W, H, p.heading, time);
  const cam = makeCamera(p);

  // Base ground under the mesh: the mesh is a trapezoid in the middle of the
  // frame, so the ground must already be green at the screen edges, not sky.
  const gg = ctx.createLinearGradient(0, horizonY, 0, H);
  gg.addColorStop(0, '#a9c191');
  gg.addColorStop(0.35, '#8fb573');
  gg.addColorStop(1, '#5d8a52');
  ctx.fillStyle = gg;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  drawTerrainMesh(ctx, W, H, cam, terrain, horizonY);
  drawCourseGuide(ctx, W, H, cam, course, horizonY);
  drawRunway(ctx, W, H, cam, course.runway, terrain, horizonY);
  drawRings(ctx, W, H, cam, course, horizonY, time);
  drawGroundShadow(ctx, W, H, p, terrain);

  // The plane sits low-centre in frame, nose slightly above the horizon line.
  const planeY = H * 0.62 + p.pitch * 90;
  drawPlane(ctx, W / 2, planeY, p.bank, p.pitch, p.throttle, time, 1.0);
}

function drawTerrainMesh(ctx, W, H, cam, terrain, horizonY) {
  // Rows march away from the camera with growing steps; columns fan outward.
  // Far rows first so near quads paint over them.
  const ROWS = 30;
  const COLS = 15;
  const dists = [];
  let d = 18;
  for (let i = 0; i < ROWS; i++) { dists.push(d); d *= 1.16; }
  const grid = [];
  for (let r = 0; r < ROWS; r++) {
    const fwd = dists[r];
    const half = 26 + fwd * 0.55;
    const row = [];
    for (let c = 0; c <= COLS; c++) {
      const lat = -half + (2 * half * c) / COLS;
      const wx = cam.x + cam.fx * fwd + cam.rx * lat;
      const wz = cam.z + cam.fz * fwd + cam.rz * lat;
      const wy = terrain.heightAt(wx, wz);
      const s = project(cam, wx, wy, wz, W, H, horizonY);
      row.push({ s, h: wy, ix: Math.round(wx / 40), iz: Math.round(wz / 40) });
    }
    grid.push(row);
  }
  for (let r = ROWS - 2; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const a = grid[r][c], b = grid[r][c + 1], cc = grid[r + 1][c + 1], dd = grid[r + 1][c];
      if (!a.s || !b.s || !cc.s || !dd.s) continue;
      const hm = (a.h + b.h + cc.h + dd.h) / 4;
      ctx.fillStyle = groundColor(hm, a.ix, a.iz);
      ctx.beginPath();
      ctx.moveTo(a.s.x, a.s.y); ctx.lineTo(b.s.x, b.s.y);
      ctx.lineTo(cc.s.x, cc.s.y); ctx.lineTo(dd.s.x, dd.s.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Horizon seam: paint the far edge so no sky shows through the mesh.
  ctx.fillStyle = '#7fae7a';
  ctx.fillRect(0, horizonY - 2, W, 3);
}

function drawCourseGuide(ctx, W, H, cam, course, horizonY) {
  // Small amber chevrons on the ground along the route — the pilot can always
  // see where the valley (and the next ring) goes.
  const pts = [];
  for (const [x, z] of course.rings.map(r => [r.x, r.z])) pts.push([x, z]);
  pts.push([course.runway.x, course.runway.z]);
  ctx.fillStyle = 'rgba(255,176,32,0.9)';
  // Sample the terrain height per guide point via the projection of a ground point.
  // (Height is looked up by the caller through course.groundAt — fallback: y=6.)
  const groundAt = course.groundAt || (() => 6);
  for (const [x, z] of pts) {
    const s = project(cam, x, groundAt(x, z) + 1.5, z, W, H, horizonY);
    if (!s || s.fwd > 1400) continue;
    const r = Math.max(2, 90 / s.fwd * 8);
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRunway(ctx, W, H, cam, runway, terrain, horizonY) {
  const hl = runway.length / 2, hw = runway.width / 2;
  const gy = terrain.heightAt(runway.x, runway.z);
  const corners = [
    [runway.x - hw, gy + 0.4, runway.z - hl], [runway.x + hw, gy + 0.4, runway.z - hl],
    [runway.x + hw, gy + 0.4, runway.z + hl], [runway.x - hw, gy + 0.4, runway.z + hl],
  ].map(([x, y, z]) => project(cam, x, y, z, W, H, horizonY));
  if (corners.some(c => !c)) return;
  ctx.fillStyle = '#3c4148';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (const c of corners.slice(1)) ctx.lineTo(c.x, c.y);
  ctx.closePath(); ctx.fill();
  // Centreline dashes + threshold bars, drawn in strip space.
  ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    const z0 = runway.z + i * 22, z1 = z0 + 11;
    const a = project(cam, runway.x, gy + 0.6, z0, W, H, horizonY);
    const b = project(cam, runway.x, gy + 0.6, z1, W, H, horizonY);
    if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  }
  ctx.stroke();
  // "27" threshold marking.
  const t = project(cam, runway.x, gy + 0.8, runway.z - hl + 26, W, H, horizonY);
  if (t) {
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(10, Math.min(44, 900 / t.fwd * 22))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('27', t.x, t.y);
  }
}

function drawRings(ctx, W, H, cam, course, horizonY, time) {
  for (let i = 0; i < course.rings.length; i++) {
    const ring = course.rings[i];
    const isNext = i === course.nextRing;
    const s = project(cam, ring.x, ring.y, ring.z, W, H, horizonY);
    if (!s || s.fwd > 1600) continue;
    const r = RING_RADIUS * s.s;
    if (r < 2) continue;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.08 : 1;
    const rr = r * pulse;
    ctx.save();
    ctx.lineWidth = Math.max(2, rr * 0.09);
    ctx.strokeStyle = ring.passed ? 'rgba(120,200,120,0.85)'
      : isNext ? '#ffb020' : 'rgba(160,220,255,0.75)';
    if (isNext) {
      ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, rr, rr * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Inner glow ring + number so the pilot can read which ring this is.
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, rr * 0.82, rr * 0.76, 0, 0, Math.PI * 2); ctx.stroke();
    if (rr > 16) {
      ctx.fillStyle = isNext ? '#ffb020' : 'rgba(255,255,255,0.85)';
      ctx.font = `bold ${Math.max(11, rr * 0.42)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(ring.index + 1), s.x, s.y - rr * 1.28);
    }
    ctx.restore();
  }
}

function drawGroundShadow(ctx, W, H, p, terrain) {
  // Elliptical shadow under the plane: the closer to the ground, the darker
  // and sharper it is — the landing cue that matters most.
  const gy = terrain.heightAt(p.x, p.z);
  const above = Math.max(0, p.y - gy);
  if (above > 260) return;
  const alpha = Math.max(0.05, 0.34 - above * 0.0011);
  const size = 34 + above * 0.22;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#1c2a1a';
  ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.62 + 108 + above * 0.12, size * 1.5, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
