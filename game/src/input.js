// Ember Isle — input. Keyboard (WASD/arrows, E, Q, 1-4, Space, P, M, R,
// Enter) plus mouse click to attack. Edge-triggered actions (pressed this
// frame) are consumed by the loop so one keypress acts exactly once.
export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    gatherPressed: false,
    eatPressed: false,
    attackPressed: false,
    craftKey: null, // '1'..'4' pressed this frame
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
    startPressed: false,
    mouseX: 0,
    mouseY: 0,
    mousePressed: false,
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

export function bindInput(input, canvas, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) {
      gestured = true;
      if (onFirstGesture) onFirstGesture();
    }
  };

  window.addEventListener('keydown', (e) => {
    gesture();
    const mapped = KEYMAP[e.code];
    if (mapped) {
      input[mapped] = true;
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyE':
        input.gatherPressed = true;
        break;
      case 'KeyQ':
        input.eatPressed = true;
        break;
      case 'Space':
        input.attackPressed = true;
        e.preventDefault();
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
        input.craftKey = e.code.slice(-1);
        break;
      case 'KeyP':
      case 'Escape':
        input.pausePressed = true;
        break;
      case 'KeyM':
        input.mutePressed = true;
        break;
      case 'KeyR':
        input.restartPressed = true;
        break;
      case 'Enter':
        input.startPressed = true;
        break;
      default:
        break;
    }
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    gesture();
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.attackPressed = true;
    input.mousePressed = true;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.sprint = false;
  });
}

// consumeEdges(input): clear every one-frame action after the loop read it.
export function consumeEdges(input) {
  input.gatherPressed = false;
  input.eatPressed = false;
  input.attackPressed = false;
  input.craftKey = null;
  input.pausePressed = false;
  input.mutePressed = false;
  input.restartPressed = false;
  input.startPressed = false;
  input.mousePressed = false;
}
