// Tidebound Isle — boot and the one loop: input is read every frame, the
// island advances one fixed 1/60 s step per animation frame, and the renderer
// paints what is there. No clock is read anywhere in the loop: the
// simulation's only inputs are the fixed step and the seeded generator, so
// the same inputs always give the same game. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the island. ?shot=start|play|storm|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, DEFAULT_SEED, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DRINK, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_OVER, EVENT_SHARK_DOWN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => {
    // The mouse is already in logical 1280x720 coords; add the camera offset.
    const p = world.state.player;
    const camX = Math.max(0, Math.min(2560 - 1280, p.x - 640));
    const camY = Math.max(0, Math.min(1600 - 720, p.y - 360));
    return { x: camX + x, y: camY + y };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Gather palm wood, stone and coconuts before the storm.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`The tide takes you. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) audio.pickup();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_DRINK) audio.drink();
    if (events & EVENT_SHARK_DOWN) audio.sharkDown();
    if (events & EVENT_HIT) audio.hurt();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { dx: 0, dy: 0 }, true);
      return;
    }
    const pressed = input.takePressed();
    const dir = input.direction();
    const aim = input.aimWorld();
    const events = world.step(STEP, {
      dx: dir.dx, dy: dir.dy,
      gather: pressed.gather, attack: pressed.attack,
      craft: pressed.craft, eat: pressed.eat, drink: pressed.drink,
      aimX: aim.x, aimY: aim.y,
    }, false);
    playEvents(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(world.state.player.health <= 25 ? 'Hurt — find fire or shelter, fast.' : 'A shark bites!');
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) step();
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('mousedown', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  });

  announce('Tidebound Isle. Press Space or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
