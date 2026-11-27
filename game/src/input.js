// input.js — keyboard + mouse controls. One job: turn raw device events into
// the small controls object flight.js understands. No game logic here.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, active: false, inside: false };
  const pressed = new Set(); // edge-triggered keys, consumed once per frame

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.active = true;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
  canvas.addEventListener('mousedown', () => { mouse.active = true; });

  function controls() {
    // Mouse steering: hold the mouse off-centre to bank/pitch gently.
    // Keyboard always wins when its keys are down.
    const mx = mouse.active && mouse.inside ? (mouse.x - 0.5) * 2 : 0;
    const my = mouse.active && mouse.inside ? (mouse.y - 0.5) * 2 : 0;
    return {
      pitchUp: keys.has('ArrowUp') || my < -0.18,
      pitchDown: keys.has('ArrowDown') || my > 0.18,
      bankLeft: keys.has('ArrowLeft') || mx < -0.12,
      bankRight: keys.has('ArrowRight') || mx > 0.12,
      throttleUp: keys.has('KeyW'),
      throttleDown: keys.has('KeyS'),
      brake: keys.has('Space'),
    };
  }

  // Returns true once if the key was pressed since the last call.
  function wasPressed(code) {
    if (pressed.has(code)) { pressed.delete(code); return true; }
    return false;
  }
  function endFrame() { pressed.clear(); }

  return { controls, wasPressed, endFrame, keys };
}
