// Aurora Courier — keyboard and mouse input.
// One job: turn keys and pointer movement into one clean input frame:
// pitch, roll and throttle axes in [-1, 1], plus edge-triggered actions.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    pitch: 0,
    roll: 0,
    throttle: 0,
    pointerSteer: 0,
    pointerPitch: 0,
    pointerActive: false,
    actions: [],
  };

  function pushAction(name) {
    input.actions.push(name);
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.key === 'Enter' || e.key === ' ') pushAction('start');
      if (e.key === 'r' || e.key === 'R') pushAction('restart');
      if (e.key === 'f' || e.key === 'F') pushAction('flaps');
      if (e.key === 'p' || e.key === 'P') pushAction('pause');
      if (e.key === 'm' || e.key === 'M') pushAction('mute');
    }
    keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    input.pointerSteer = Math.max(-1, Math.min(1, nx * 2.4));
    input.pointerPitch = Math.max(-1, Math.min(1, -ny * 2.0));
    input.pointerActive = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pushAction('start');
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    input.pointerSteer = Math.max(-1, Math.min(1, nx * 2.4));
    input.pointerPitch = Math.max(-1, Math.min(1, -ny * 2.0));
    input.pointerActive = true;
  });
  canvas.addEventListener('pointerleave', () => {
    input.pointerActive = false;
  });

  // Recompute the axes from the current key set. Call once per frame.
  // Arrows fly the plane (pitch + bank); W/S work the throttle; A/D bank.
  input.poll = function poll() {
    let pitch = 0;
    let roll = 0;
    let throttle = 0;
    if (keys.has('arrowup')) pitch += 1;
    if (keys.has('arrowdown')) pitch -= 1;
    if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
    if (keys.has('arrowright') || keys.has('d')) roll += 1;
    if (keys.has('w')) throttle += 1;
    if (keys.has('s')) throttle -= 1;
    if (keys.has('shift')) throttle += 1;
    if (keys.has('control')) throttle -= 1;
    // Mouse steering blends in when the pointer is over the canvas:
    // horizontal position banks, vertical position pitches gently.
    if (input.pointerActive) {
      roll += input.pointerSteer * 0.85;
      pitch += input.pointerPitch * 0.6;
    }
    input.pitch = Math.max(-1, Math.min(1, pitch));
    input.roll = Math.max(-1, Math.min(1, roll));
    input.throttle = Math.max(-1, Math.min(1, throttle));
  };

  // Drain the actions queued since the last frame.
  input.drainActions = function drainActions() {
    const out = input.actions;
    input.actions = [];
    return out;
  };

  return input;
}
