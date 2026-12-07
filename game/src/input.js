// Zero-G Kickoff — input.js: keyboard and mouse, nothing else.
// One clear job: track which keys are held, which were just pressed, and where
// the mouse points on the pitch. The game reads this; it never reads events itself.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, inside: false };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
    'w', 'a', 's', 'd', 'W', 'A', 'S', 'D',
    'Shift', 'z', 'Z', 'x', 'X', 'k', 'K', 'Enter', 'p', 'P', 'm', 'M',
  ]);

  function onKeyDown(e) {
    if (!GAME_KEYS.has(e.key)) return;
    e.preventDefault();
    if (!e.repeat) pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  }
  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    mouse.inside = true;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.clicked = true;
  }
  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    // Held movement: WASD or arrows, as a unit vector plus a sprint flag.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y, sprint: keys.has('shift') };
    },
    // True once for the frame the key went down; consumed by endFrame.
    wasPressed(...names) {
      return names.some((n) => pressed.has(n.toLowerCase()));
    },
    passPressed() {
      return this.wasPressed('z', 'k');
    },
    shootPressed() {
      return this.wasPressed('x');
    },
    startPressed() {
      return this.wasPressed('enter', ' ');
    },
    pausePressed() {
      return this.wasPressed('p');
    },
    mutePressed() {
      return this.wasPressed('m');
    },
    mouseClicked() {
      return mouse.clicked;
    },
    mouse() {
      return mouse;
    },
    // Call at the end of every frame so a press is seen exactly once.
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
