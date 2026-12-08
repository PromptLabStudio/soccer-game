// staging.js — deterministic ?shot= presets for screenshots.
//
// ?shot=start  title screen
// ?shot=play   mid-match: 1–0, 01:23 left, ball mid-pass up the left wing
// ?shot=goal   goal celebration: RED just scored, 2–1, ball in the net
// ?shot=end    full time: RED wins 2–1
// Without a param the game starts on the title screen as normal.

import { TEAM } from './sim.js';

function place(m, positions) {
  for (const [i, x, y] of positions) {
    m.players[i].x = x;
    m.players[i].y = y;
    m.players[i].vx = 0;
    m.players[i].vy = 0;
  }
}

export function applyShot(m, shot) {
  const b = m.ball;
  if (shot === 'play') {
    m.state = 'play';
    m.score = [1, 0];
    m.clock = 83;
    // RED human carries up the left wing, BLU human closing in.
    place(m, [
      [0, -46, 2], [1, -14, -12], [2, -18, -6],
      [3, 46, -2], [4, 6, 8], [5, -8, -2],
    ]);
    b.owner = m.players[2];
    b.x = -16.6; b.y = -6; b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    m.players[2].faceX = 1; m.players[2].faceY = 0.2;
    m.crowd = 0.5;
  } else if (shot === 'goal') {
    m.state = 'goal';
    m.goalT = 2.4;
    m.goalTeam = 0;
    m.score = [2, 1];
    m.clock = 41;
    m.message = 'GOAL! RED SCORES';
    place(m, [
      [0, -46, 0], [1, -6, -14], [2, 34, 4],
      [3, 43, 6], [4, 22, -10], [5, 30, 8],
    ]);
    b.owner = null;
    b.x = 47; b.y = -5; b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    m.crowd = 1;
  } else if (shot === 'end') {
    m.state = 'fulltime';
    m.score = [2, 1];
    m.clock = 0;
    m.message = 'FULL TIME — RED WINS';
    place(m, [
      [0, -46, 0], [1, -10, -8], [2, -20, 14],
      [3, 46, 0], [4, 24, 16], [5, 20, -14],
    ]);
    b.owner = null;
    b.x = 0; b.y = 0; b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    m.crowd = 0.6;
  }
  // 'start' or anything else: leave the title screen as-is.
}

export function shotFromUrl() {
  try {
    return new URLSearchParams(window.location.search).get('shot');
  } catch {
    return null;
  }
}
