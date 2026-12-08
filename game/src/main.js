// main.js — bootstrap and game loop for Soccer Night.
//
// One fixed 1280×800 canvas, scaled by CSS to fit the window. The loop
// clamps delta time so a tab switch never teleports the ball.

import { CANVAS } from './pitch.js';
import { createMatch, update, startMatch } from './sim.js';
import { draw } from './render.js';
import * as input from './input.js';
import * as audio from './audio.js';
import { applyShot, shotFromUrl } from './staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.w;
canvas.height = CANVAS.h;

const match = createMatch();
window.__match = match; // debug handle for automated playtests

input.initInput(() => audio.initAudio());
applyShot(match, shotFromUrl());

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  // Global keys.
  if (input.wasPressed('Enter')) {
    if (match.state === 'title' || match.state === 'fulltime') startMatch(match);
  }
  if (input.wasPressed('KeyP')) {
    if (match.state === 'play' || match.state === 'countdown') {
      match.prevState = match.state;
      match.state = 'paused';
    } else if (match.state === 'paused') {
      match.state = match.prevState;
    }
  }
  if (input.wasPressed('KeyR')) {
    if (match.state !== 'title') startMatch(match);
  }
  if (input.wasPressed('KeyM')) {
    audio.toggleMute();
  }
  if (input.wasPressed('KeyH')) {
    match.state = match.state === 'title' ? match.prevState : 'title';
  }

  update(match, dt);
  draw(ctx, match);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
