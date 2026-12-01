// Tidebound Isle — keyboard and mouse. It reports, every frame, which way the
// castaway walks, what they do, and where the mouse points in world space.
// It holds no game rules: the island decides what an action does.
import { VIEW } from './config.js';
import { craftButtons } from './render.js';

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  const actions = { value: 0 };
  const pressed = { gather: false, attack: false, eat: false, drink: false, craft: null };
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, down: false };

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions.value |= ACTION_CONFIRM;
    if (event.key.toLowerCase() === 'p' || event.key === 'Escape') actions.value |= ACTION_PAUSE;
    if (event.key.toLowerCase() === 'e') pressed.gather = true;
    if (event.key.toLowerCase() === 'f') pressed.eat = true;
    if (event.key.toLowerCase() === 'r') pressed.drink = true;
    if (['1', '2', '3', '4'].includes(event.key)) {
      pressed.craft = ['campfire', 'spear', 'hut', 'barrel'][Number(event.key) - 1];
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', updateMouse);
  canvas.addEventListener('mousedown', (event) => {
    updateMouse(event);
    mouse.down = true;
    for (const b of craftButtons()) {
      if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) {
        pressed.craft = b.kind;
        return;
      }
    }
    if (event.button === 0) pressed.attack = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let dx = 0;
    let dy = 0;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    return { dx, dy };
  }

  function takeActions() {
    const value = actions.value;
    actions.value = 0;
    return value;
  }

  function takePressed() {
    const out = { ...pressed, craft: pressed.craft };
    pressed.gather = false;
    pressed.attack = false;
    pressed.eat = false;
    pressed.drink = false;
    pressed.craft = null;
    return out;
  }

  function aimWorld() {
    return toWorld(mouse.x, mouse.y);
  }

  return { direction, takeActions, takePressed, aimWorld, mouse };
}
