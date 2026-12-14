// Moonpool Angler — boot, input, and the frame loop. Keyboard, mouse and
// touch all drive the same three verbs in world.js (press, release, aim),
// plus shop keys. ?shot=cover|catch|shop|title poses a screenshot scene and
// ?seed=n makes the whole session deterministic for play-testing.

import { W, H, SHOP } from './config.js';
import { World } from './world.js';
import { render } from './render.js';
import { ensureAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = new World(seed);
const shot = params.get('shot');
if (shot) world.poseShot(shot);

// Exposed for the play-test harness (and curious players in devtools).
window.__moonpool = world;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function toGameX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return ((clientX - rect.left) / rect.width) * W;
}
function toGameY(clientY) {
  const rect = canvas.getBoundingClientRect();
  return ((clientY - rect.top) / rect.height) * H;
}

const keys = new Set();
let actionDown = false;

function press() {
  ensureAudio();
  if (actionDown) return;
  actionDown = true;
  world.pressAction();
}
function release() {
  actionDown = false;
  world.releaseAction();
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  ensureAudio();
  if (e.code === 'Space') press();
  else if (e.code === 'Enter') {
    if (world.screen === 'shop') world.nextDay();
    else press();
  } else if (e.code === 'KeyP') {
    if (world.screen === 'play') world.paused = !world.paused;
  } else if (e.code === 'KeyM') {
    const muted = setMuted(!isMuted());
    world.say(muted ? 'Sound off' : 'Sound on', '#b8c9d9', 0.9);
  } else if (e.code === 'KeyH' || e.code === 'Escape') {
    world.showHelp = e.code === 'KeyH' ? !world.showHelp : false;
  } else if (world.screen === 'shop' && /^Digit[1-4]$/.test(e.code)) {
    world.buy(SHOP[Number(e.code.slice(5)) - 1].id);
  }
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') release();
});

canvas.addEventListener('mousemove', (e) => world.setAim(toGameX(e.clientX)));
canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  if (world.screen === 'shop') {
    const gx = toGameX(e.clientX);
    const gy = toGameY(e.clientY);
    // Shop cards: same geometry render.js draws.
    SHOP.forEach((track, i) => {
      const x = 186 + i * 232, y = 142, w = 216, h = 196;
      if (gx >= x && gx <= x + w && gy >= y && gy <= y + h) world.buy(track.id);
    });
    return;
  }
  world.setAim(toGameX(e.clientX));
  press();
});
window.addEventListener('mouseup', release);

canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  ensureAudio();
  const touch = e.changedTouches[0];
  if (world.screen === 'shop') {
    const gx = toGameX(touch.clientX);
    const gy = toGameY(touch.clientY);
    SHOP.forEach((track, i) => {
      const x = 186 + i * 232, y = 142, w = 216, h = 196;
      if (gx >= x && gx <= x + w && gy >= y && gy <= y + h) world.buy(track.id);
    });
    if (gy > 360) world.nextDay();
    return;
  }
  world.setAim(toGameX(touch.clientX));
  press();
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  world.setAim(toGameX(e.changedTouches[0].clientX));
}, { passive: false });
canvas.addEventListener('touchend', (e) => {
  e.preventDefault();
  release();
}, { passive: false });

// Fixed-step simulation (120 Hz) so tension physics feel identical on any
// refresh rate; rendering follows requestAnimationFrame.
let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  // Held arrow keys slide the aim marker.
  if (world.screen === 'play' && !world.paused) {
    if (keys.has('ArrowLeft') || keys.has('KeyA')) world.moveAim(-430 * dt);
    if (keys.has('ArrowRight') || keys.has('KeyD')) world.moveAim(430 * dt);
  }
  if (!world.paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      world.update(STEP);
      accumulator -= STEP;
    }
  }
  render(ctx, world);
}
requestAnimationFrame(frame);
