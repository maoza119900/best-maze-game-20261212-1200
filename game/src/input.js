// Keyboard + mouse input: held-key gliding, click-to-walk pathfinding.
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas, hooks) {
  const held = [];
  const input = { held, dashing: false, clickQueue: [] };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { input.dashing = true; return; }
    const dir = KEYMAP[e.code];
    if (dir) {
      e.preventDefault();
      input.clickQueue.length = 0;
      if (!held.includes(dir)) held.push(dir);
    } else if (e.code === 'KeyH') hooks.onHint();
    else if (e.code === 'KeyR') hooks.onRestart();
    else if (e.code === 'KeyN' || e.code === 'Enter' || e.code === 'Space') hooks.onNext();
    else if (e.code === 'KeyM') hooks.onMute();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.dashing = false;
    const dir = KEYMAP[e.code];
    if (dir) {
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    hooks.onClickCell(x, y, input);
  });
  return input;
}

// The direction the player wants right now: newest held key, else click path.
export function wantedDirection(input) {
  if (input.held.length) return input.held[input.held.length - 1];
  return input.clickQueue[0] || null;
}

export function consumeClickStep(input) {
  if (!input.held.length && input.clickQueue.length) input.clickQueue.shift();
}
