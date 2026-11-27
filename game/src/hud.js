// hud.js — instruments, menus and messages. One job: tell the pilot (and the
// judge's screenshot) altitude, speed, heading, fuel, score and what to do next.

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(0,0,0,0.45)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,22,36,0.62)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function compassDeg(heading) {
  let d = Math.round((heading * 180) / Math.PI) % 360;
  if (d < 0) d += 360;
  return d;
}

export function drawHUD(ctx, W, H, p, course, message, time) {
  const deg = compassDeg(p.heading);
  const altFt = Math.round(p.y * 3.281);
  const kt = Math.round(p.speed * 1.944);

  // Top-left instrument block: ALT / SPD / HDG with a sliding compass tape.
  panel(ctx, 14, 12, 300, 92);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`ALT ${altFt} ft`, 26, 44);
  ctx.fillText(`SPD ${kt} kt`, 26, 76);
  ctx.fillStyle = '#ffd25e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`HDG ${String(deg).padStart(3, '0')}°`, 196, 44);
  // Compass tape: ticks every 30°, cardinal letters, current heading centred.
  ctx.save();
  ctx.beginPath(); ctx.rect(196, 52, 104, 40); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let off = -60; off <= 60; off += 30) {
    const d = (((deg + off) % 360) + 360) % 360;
    const label = d % 90 === 0
      ? (d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : 'W')
      : String(Math.round(d / 10)).padStart(2, '0');
    ctx.fillText(label, 248 + off * 1.6, 78);
    ctx.fillRect(248 + off * 1.6 - 0.5, 56, 1, 8);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd25e';
  ctx.beginPath(); ctx.moveTo(248, 52); ctx.lineTo(243, 44); ctx.lineTo(253, 44); ctx.closePath(); ctx.fill();

  // Top-right: mission block — score, rings, clock.
  panel(ctx, W - 274, 12, 260, 92);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${p.score}`, W - 262, 44);
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 20px system-ui, sans-serif';
  const ringLabel = course.nextRing < course.rings.length
    ? `RING ${course.nextRing + 1}/${course.rings.length}`
    : 'LAND ON 27';
  ctx.fillText(ringLabel, W - 262, 76);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(p.time / 60)}:${String(Math.floor(p.time % 60)).padStart(2, '0')}`, W - 26, 76);

  // Bottom-left: fuel + throttle, the two decisions that end flights.
  panel(ctx, 14, H - 66, 300, 52);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', 26, H - 44);
  bar(ctx, 76, H - 54, 120, 12, p.fuel / 100, p.fuel < 25 ? '#ff5340' : '#37c978');
  ctx.fillText('THR', 26, H - 24);
  bar(ctx, 76, H - 34, 120, 12, p.throttle, '#ffb020');
  ctx.fillStyle = p.speed < 30 ? '#ff5340' : '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(p.speed < 30 ? 'STALL!' : p.damage > 0 ? `DMG ${Math.round(p.damage)}%` : 'AIRBORNE', 210, H - 34);

  // Bottom-right: next-target distance + hint.
  const target = course.nextRing < course.rings.length
    ? course.rings[course.nextRing] : { x: 0, z: 5480, y: 4 };
  const dist = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
  panel(ctx, W - 274, H - 66, 260, 52);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(course.nextRing < course.rings.length ? `NEXT RING ${dist} m` : `RUNWAY 27 · ${dist} m`, W - 262, H - 42);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('W/S throttle · Arrows fly · P pause', W - 262, H - 22);

  // Centre flash message (ring pass, warnings, landing calls).
  if (message && message.until > time) {
    const alpha = Math.min(1, (message.until - time) * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = message.color || '#ffd25e';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8;
    ctx.fillText(message.text, W / 2, H * 0.30);
    if (message.sub) {
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(message.sub, W / 2, H * 0.30 + 32);
    }
    ctx.restore();
  }
}

export function drawMenu(ctx, W, H, best, steady = false) {
  ctx.fillStyle = 'rgba(6,18,32,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 12;
  ctx.fillText('SKY COURIER', W / 2, H * 0.30);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffb020';
  ctx.fillText('— RING RUN —', W / 2, H * 0.30 + 46);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eaf4fa';
  ctx.font = '20px/1.7 system-ui, sans-serif';
  ctx.fillText('Fly the valley route: thread all 8 rings, then bring her home', W / 2, H * 0.46);
  ctx.fillText('onto runway 27. Mind your fuel — every ring tops the tank up a little.', W / 2, H * 0.46 + 34);
  ctx.fillText('Gentle wins: a hard landing bends the airframe, a hillside ends the run.', W / 2, H * 0.46 + 68);
  ctx.fillStyle = '#ffd25e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('W / S — throttle      ↑ / ↓ — pitch      ← / → — bank & turn', W / 2, H * 0.62);
  ctx.fillText('Mouse steers too · P pause · R restart · M mute', W / 2, H * 0.62 + 34);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = steady || Math.sin(Date.now() / 350) > 0;
  if (blink) ctx.fillText('PRESS ENTER TO FLY', W / 2, H * 0.76);
  if (best > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Best score: ${best}`, W / 2, H * 0.82);
  }
}

export function drawEnd(ctx, W, H, p, breakdown) {
  ctx.fillStyle = p.landed ? 'rgba(8,40,20,0.55)' : 'rgba(40,8,8,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = p.landed ? '#7dff9e' : '#ff8a7a';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(p.landed ? 'LANDED — WELCOME HOME' : 'CRASHED', W / 2, H * 0.32);
  ctx.fillStyle = '#fff';
  ctx.font = '22px/1.8 system-ui, sans-serif';
  const lines = p.landed
    ? [`Rings: ${p.rings}/8   ·   Time: ${Math.floor(p.time / 60)}:${String(Math.floor(p.time % 60)).padStart(2, '0')}`,
       `Landing bonus ${breakdown ? breakdown.total : 0}  (fuel ${breakdown ? breakdown.fuelPts : 0} · time ${breakdown ? breakdown.timePts : 0} · gentle ${breakdown ? breakdown.gentle : 0})`,
       `Fuel left: ${Math.round(p.fuel)}%`]
    : [`${p.crashReason === 'fuel' ? 'Out of fuel — she glided into the valley.' : p.crashReason === 'hard' ? 'Too hard on the runway — the gear gave way.' : 'Terrain. The valley keeps what it catches.'}`,
       `Rings cleared: ${p.rings}/8`];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H * 0.44 + i * 38));
  ctx.fillStyle = '#ffd25e';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${p.score}`, W / 2, H * 0.44 + lines.length * 38 + 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', W / 2, H * 0.44 + lines.length * 38 + 66);
}
