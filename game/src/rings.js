// rings.js — the course: a winding valley route, 8 target rings, then a runway.
// One job: where the course goes, which ring is next, did the plane pass it,
// and is the plane lined up to land. Pure data + checks, no drawing.

export const COURSE = [
  [0, -40], [130, 700], [-90, 1500], [210, 2300],
  [-160, 3100], [110, 3900], [-40, 4700], [0, 5300],
];

export const RUNWAY = { x: 0, z: 5480, length: 420, width: 34, heading: 0 };
export const RING_RADIUS = 17;

// Ring i sits above course point i+1, at a fair altitude for its valley.
const RING_ALTS = [118, 132, 108, 142, 122, 136, 112, 96];

export function buildCourse() {
  const rings = COURSE.slice(1).map(([x, z], i) => {
    const prev = COURSE[i], next = COURSE[i + 2] || COURSE[COURSE.length - 1];
    const dx = next[0] - prev[0], dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    return {
      x, z, y: RING_ALTS[i],
      nx: dx / len, nz: dz / len, // course direction through the ring
      passed: false, index: i,
    };
  });
  return { rings, runway: RUNWAY, nextRing: 0, done: false };
}

export function courseHeadingAt(course, z) {
  for (let i = 0; i < COURSE.length - 1; i++) {
    if (z <= COURSE[i + 1][1]) {
      const dx = COURSE[i + 1][0] - COURSE[i][0];
      const dz = COURSE[i + 1][1] - COURSE[i][1];
      return Math.atan2(dx, dz);
    }
  }
  return 0;
}

// Called every step while flying. Returns an event object or null.
export function checkRings(course, p) {
  if (course.nextRing >= course.rings.length) return null;
  const ring = course.rings[course.nextRing];
  // Along-track distance: negative = not there yet, positive = flown past it.
  const along = (p.x - ring.x) * ring.nx + (p.z - ring.z) * ring.nz;
  if (along < -30 || along > 30) return null;
  const d = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
  if (d > RING_RADIUS + 26) {
    // Flew past the ring plane without going through it: missed, move on.
    if (along > 12) {
      course.nextRing += 1;
      if (course.nextRing >= course.rings.length) course.done = true;
      return { type: 'miss', ring: ring.index };
    }
    return null;
  }
  if (d <= RING_RADIUS) {
    ring.passed = true;
    course.nextRing += 1;
    if (course.nextRing >= course.rings.length) course.done = true;
    const accuracy = Math.max(0, 1 - d / RING_RADIUS);
    return { type: 'pass', ring: ring.index, accuracy };
  }
  return null;
}

// Landing check: over the strip, low, slow, gentle. Returns 'landed' | 'hard' | null.
export function checkLanding(p, runway, groundY) {
  const dz = p.z - runway.z;
  const dx = p.x - runway.x;
  const overStrip = Math.abs(dz) < runway.length / 2 && Math.abs(dx) < runway.width / 2 + 6;
  const nearGround = p.y - groundY < 6;
  if (!overStrip || !nearGround) return null;
  if (p.speed > 62) return { type: 'fast', vy: p.vy };       // overshoot: keep flying
  if (p.vy < -7.5) return { type: 'hard', vy: p.vy };        // slammed it
  return { type: 'landed', vy: p.vy };
}

export function nextTarget(course) {
  if (course.nextRing < course.rings.length) return course.rings[course.nextRing];
  return { x: RUNWAY.x, z: RUNWAY.z, y: 40, index: course.rings.length, runway: true };
}
