// plane.js — draws the courier plane in chase view, built from parts so it reads
// as an aircraft, not a doodle: fuselage, canopy, wings, tail, spinning prop,
// nav lights. One job: paint the plane at (cx, cy) with a bank angle.

export function drawPlane(ctx, cx, cy, bank, pitch, throttle, time, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.55);          // the airframe rolls with the bank
  ctx.scale(scale, scale);
  const wob = Math.sin(time * 2.1) * 1.5; // faint engine vibration

  // Soft shadow blob on the ground is drawn by the scene; here: the plane itself.
  // Far wing (upper, slightly darker) first, so the fuselage overlaps it.
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.moveTo(-14, -6 + wob); ctx.lineTo(-150, -52); ctx.lineTo(-158, -40);
  ctx.lineTo(-16, 10 + wob); ctx.closePath(); ctx.fill();

  // Tail: horizontal stabiliser + vertical fin.
  ctx.fillStyle = '#a93226';
  ctx.beginPath();
  ctx.moveTo(-58, -2); ctx.lineTo(-118, -26); ctx.lineTo(-122, -16); ctx.lineTo(-60, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8e2a20';
  ctx.beginPath();
  ctx.moveTo(-64, -4); ctx.lineTo(-96, -58); ctx.lineTo(-82, -58); ctx.lineTo(-52, -6);
  ctx.closePath(); ctx.fill();

  // Fuselage: tapered body with a cream cheatline and a tail stripe.
  const body = ctx.createLinearGradient(0, -26, 0, 26);
  body.addColorStop(0, '#f4ede0');
  body.addColorStop(0.55, '#e8dcc4');
  body.addColorStop(1, '#cbb891');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(108, 0);
  ctx.quadraticCurveTo(70, -24, 10, -26);
  ctx.quadraticCurveTo(-70, -24, -108, -8);
  ctx.quadraticCurveTo(-112, 0, -108, 8);
  ctx.quadraticCurveTo(-70, 24, 10, 26);
  ctx.quadraticCurveTo(70, 24, 108, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c23b2e';
  ctx.fillRect(-104, -5, 196, 7); // cheatline

  // Canopy: dark glass with a sky glint, the "instruments lit" cue from outside.
  const glass = ctx.createLinearGradient(30, -24, 70, 4);
  glass.addColorStop(0, '#9fd4ef');
  glass.addColorStop(0.5, '#2c5f7e');
  glass.addColorStop(1, '#12364c');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(28, -22); ctx.quadraticCurveTo(58, -26, 82, -6);
  ctx.quadraticCurveTo(58, 2, 28, -2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(52, -16, 12, 4, -0.4, 0, Math.PI * 2); ctx.fill();

  // Near wing (lower, brighter) over the fuselage.
  ctx.fillStyle = '#d84a35';
  ctx.beginPath();
  ctx.moveTo(10, 8 + wob); ctx.lineTo(150, 58); ctx.lineTo(158, 44);
  ctx.lineTo(14, -8 + wob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6e8c8';
  ctx.beginPath(); ctx.moveTo(148, 56); ctx.lineTo(158, 44); ctx.lineTo(150, 42); ctx.lineTo(140, 54); ctx.closePath(); ctx.fill();

  // Livery text last, so the wing never paints over it.
  ctx.fillStyle = '#2c4a6b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKY COURIER', -8, 5);

  // Propeller: translucent disc + two blades, spin speed follows throttle.
  const spin = time * (6 + throttle * 34);
  ctx.fillStyle = 'rgba(30,30,30,0.16)';
  ctx.beginPath(); ctx.ellipse(112, 0, 12, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(112, 0); ctx.rotate(spin);
  ctx.fillStyle = 'rgba(40,32,28,0.75)';
  ctx.fillRect(-3, -52, 6, 104);
  ctx.restore();
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath(); ctx.arc(112, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8b25a';
  ctx.beginPath(); ctx.arc(112, 0, 3.5, 0, Math.PI * 2); ctx.fill();

  // Nav lights: red left wingtip, green right, white tail — they blink.
  const blink = (Math.sin(time * 4) > 0) ? 1 : 0.25;
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath(); ctx.arc(-156, -44, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2dff5e';
  ctx.beginPath(); ctx.arc(156, 48, 4, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  ctx.restore();
}
