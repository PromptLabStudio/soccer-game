// input.js — keyboard state for two local players.
//
// P1 (red, left): WASD to move, Q shoot, E pass, Left Shift sprint.
// P2 (blue, right): arrows to move, , pass, . shoot, / sprint.
// Shared: Enter start/confirm, P pause, R restart, M mute, H help.

const down = new Set();
const pressed = new Set(); // edge-triggered keys, consumed once per frame

const P1_KEYS = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
  shoot: 'KeyQ', pass: 'KeyE', sprint: 'ShiftLeft',
};
const P2_KEYS = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
  shoot: 'Comma', pass: 'Period', sprint: 'Slash',
};

export function initInput(onFirstGesture) {
  let gestured = false;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    down.add(e.code);
    if (!gestured) {
      gestured = true;
      if (onFirstGesture) onFirstGesture();
    }
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
}

function moveVec(keys) {
  let x = 0;
  let y = 0;
  if (down.has(keys.left)) x -= 1;
  if (down.has(keys.right)) x += 1;
  if (down.has(keys.up)) y -= 1;
  if (down.has(keys.down)) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function p1Move() { return moveVec(P1_KEYS); }
export function p2Move() { return moveVec(P2_KEYS); }

export function p1ShootPressed() { return pressed.has(P1_KEYS.shoot); }
export function p1PassPressed() { return pressed.has(P1_KEYS.pass); }
export function p1Sprint() { return down.has(P1_KEYS.sprint); }

export function p2ShootPressed() { return pressed.has(P2_KEYS.shoot); }
export function p2PassPressed() { return pressed.has(P2_KEYS.pass); }
export function p2Sprint() { return down.has(P2_KEYS.sprint); }

// Edge-triggered (true once, on the frame the key went down).
export function wasPressed(code) {
  return pressed.has(code);
}

export function endFrame() {
  pressed.clear();
}
