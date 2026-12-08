// sim.js — match simulation: players, ball, AI teammates, rules, clock.
//
// Two teams of three: one human-controlled outfielder each, one AI
// outfielder, one AI goalkeeper. RED attacks the +x goal, BLU the -x goal.
// A match lasts 120 seconds; the team ahead at the whistle wins.

import { FIELD, clamp, dist } from './pitch.js';
import * as input from './input.js';
import * as audio from './audio.js';

export const MATCH_SECONDS = 120;
const WALK_SPEED = 13;
const SPRINT_SPEED = 19.5;
const STAMINA_DRAIN = 26;
const STAMINA_REGEN = 14;
const GRAVITY = 24;
const GROUND_FRICTION = 0.9;
const PICKUP_R = 1.5;
const TACKLE_R = 1.5;

export const TEAM = [
  { name: 'RED', color: '#e5484d', dark: '#a92c31', attack: 1 },
  { name: 'BLU', color: '#3e7bfa', dark: '#2456b8', attack: -1 },
];

function makePlayer(team, role, num, x, y) {
  return {
    team, role, num, x, y, vx: 0, vy: 0,
    faceX: TEAM[team].attack, faceY: 0,
    stamina: 100, kickCd: 0, stealCd: 0, holdT: 0,
  };
}

export function createMatch() {
  const m = {
    state: 'title', // title | countdown | play | goal | paused | fulltime
    prevState: 'play',
    score: [0, 0],
    clock: MATCH_SECONDS,
    countdownT: 0,
    goalT: 0,
    goalTeam: 0,
    crowd: 0.25,
    message: '',
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0, lastKicker: null, kickFreeT: 0 },
    players: [],
    time: 0,
  };
  resetPositions(m, 0);
  return m;
}

function resetPositions(m, kickoffTeam) {
  const b = m.ball;
  b.x = 0; b.y = 0; b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  b.owner = null;
  b.lastTouch = kickoffTeam;
  m.players = [
    makePlayer(0, 'gk', 1, -46, 0),
    makePlayer(0, 'ai', 7, -16, -11),
    makePlayer(0, 'human', 10, -3, 3),
    makePlayer(1, 'gk', 1, 46, 0),
    makePlayer(1, 'ai', 7, 16, 11),
    makePlayer(1, 'human', 10, 3, -3),
  ];
  const kicker = m.players.find((p) => p.team === kickoffTeam && p.role === 'human');
  b.owner = kicker;
  b.x = kicker.x + TEAM[kickoffTeam].attack * 1.3;
  b.y = kicker.y;
}

function goalX(team) {
  // The x of the goal a team ATTACKS.
  return TEAM[team].attack * FIELD.halfW;
}

function ownGoalX(team) {
  return -TEAM[team].attack * FIELD.halfW;
}

function movePlayer(p, mx, my, sprint, dt) {
  const wantSprint = sprint && p.stamina > 4 && (mx !== 0 || my !== 0);
  const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  p.vx = mx * speed;
  p.vy = my * speed;
  p.x = clamp(p.x + p.vx * dt, -FIELD.halfW + 1, FIELD.halfW - 1);
  p.y = clamp(p.y + p.vy * dt, -FIELD.halfH + 1, FIELD.halfH - 1);
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.faceX = mx / len;
    p.faceY = my / len;
  }
}

function teammates(m, team) {
  return m.players.filter((p) => p.team === team);
}

function opponents(m, team) {
  return m.players.filter((p) => p.team !== team);
}

function shoot(m, p) {
  const b = m.ball;
  const gx = goalX(p.team);
  const aimY = clamp(p.y * 0.3 + (Math.random() * 4 - 2), -FIELD.goalHalf + 1, FIELD.goalHalf - 1);
  const dx = gx - b.x;
  const dy = aimY - b.y;
  const len = Math.hypot(dx, dy) || 1;
  const power = 36;
  b.vx = (dx / len) * power;
  b.vy = (dy / len) * power;
  b.vz = 5 + Math.random() * 3;
  b.owner = null;
  b.lastTouch = p.team;
  b.lastKicker = p;
  b.kickFreeT = 0.35;
  p.kickCd = 0.45;
  audio.sfxKick(true);
}

function pass(m, p) {
  const b = m.ball;
  const mates = teammates(m, p.team).filter((q) => q !== p);
  if (mates.length === 0) return;
  // Prefer the teammate furthest upfield with an open lane.
  mates.sort((a, c) => (c.x * TEAM[p.team].attack) - (a.x * TEAM[p.team].attack));
  const target = mates[0];
  const lead = 0.35;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const len = Math.hypot(dx, dy) || 1;
  const power = Math.min(26, Math.max(14, len * 1.1));
  b.vx = (dx / len) * power;
  b.vy = (dy / len) * power;
  b.vz = 1.6;
  b.owner = null;
  b.lastTouch = p.team;
  b.lastKicker = p;
  b.kickFreeT = 0.35;
  p.kickCd = 0.4;
  audio.sfxPass();
}

function tryKick(m, p, shootKey, passKey) {
  if (p.kickCd > 0) return;
  if (m.ball.owner !== p) return;
  if (shootKey) shoot(m, p);
  else if (passKey) pass(m, p);
}

function updateHuman(m, p, dt) {
  const isP1 = p.team === 0;
  const mv = isP1 ? input.p1Move() : input.p2Move();
  const sprint = isP1 ? input.p1Sprint() : input.p2Sprint();
  movePlayer(p, mv.x, mv.y, sprint, dt);
  tryKick(m, p, isP1 ? input.p1ShootPressed() : input.p2ShootPressed(), isP1 ? input.p1PassPressed() : input.p2PassPressed());
}

function updateAiOutfielder(m, p, dt) {
  const b = m.ball;
  const attack = TEAM[p.team].attack;
  let tx;
  let ty;
  if (b.owner && b.owner.team === p.team) {
    // Support: push upfield into an open lane beside the carrier.
    const lane = p.num === 7 ? -1 : 1;
    tx = clamp(b.x + attack * 16, -44, 44);
    ty = clamp(b.y + lane * 15, -26, 26);
  } else {
    // Chase the ball's intercept point.
    tx = b.x + b.vx * 0.3;
    ty = b.y + b.vy * 0.3;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len > 0.6) {
    const sp = len > 12 ? SPRINT_SPEED * 0.9 : WALK_SPEED;
    movePlayer(p, dx / len, dy / len, false, dt);
    p.vx = (dx / len) * sp;
    p.vy = (dy / len) * sp;
    p.x = clamp(p.x + p.vx * dt, -49, 49);
    p.y = clamp(p.y + p.vy * dt, -31, 31);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  if (b.owner === p) {
    // Dribbling AI: shoot when in range, pass when pressed.
    const gx = goalX(p.team);
    const dGoal = dist(p.x, p.y, gx, 0);
    const near = opponents(m, p.team).some((o) => dist(o.x, o.y, p.x, p.y) < 3);
    if (dGoal < 26 && Math.abs(p.y) < 16) shoot(m, p);
    else if (near) pass(m, p);
    else {
      // Carry it upfield.
      const gx2 = goalX(p.team);
      const ddx = gx2 - p.x;
      const ddy = -p.y * 0.4;
      const ll = Math.hypot(ddx, ddy) || 1;
      movePlayer(p, ddx / ll, ddy / ll, false, dt);
    }
  }
}

function updateGk(m, p, dt) {
  const b = m.ball;
  const gx = ownGoalX(p.team);
  const attack = TEAM[p.team].attack;
  if (b.owner === p) {
    p.holdT += dt;
    if (p.holdT > 0.6) {
      // Clear upfield.
      const mates = teammates(m, p.team).filter((q) => q.role !== 'gk');
      const target = mates.sort((a, c) => (c.x * attack) - (a.x * attack))[0];
      b.vx = (target.x - b.x) * 0.9;
      b.vy = (target.y - b.y) * 0.9;
      b.vz = 4;
      b.owner = null;
      b.lastTouch = p.team;
      b.lastKicker = p;
      b.kickFreeT = 0.35;
      p.holdT = 0;
      audio.sfxKick(true);
    }
    return;
  }
  // Track the ball along the line, rush out for a loose ball close in.
  const ballThreat = b.owner === null && Math.abs(b.x - gx) < 10 && Math.abs(b.y) < 12;
  let tx = gx + attack * 4;
  let ty = clamp(b.y * 0.55, -10, 10);
  if (ballThreat) {
    tx = b.x;
    ty = b.y;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len > 0.4) {
    const sp = ballThreat ? SPRINT_SPEED : WALK_SPEED * 0.8;
    p.vx = (dx / len) * sp;
    p.vy = (dy / len) * sp;
    p.x = clamp(p.x + p.vx * dt, -49, 49);
    p.y = clamp(p.y + p.vy * dt, -31, 31);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
}

function updateBallLoose(m, dt) {
  const b = m.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // Ground friction and gravity.
  const fr = Math.max(0, 1 - GROUND_FRICTION * dt);
  b.vx *= fr;
  b.vy *= fr;
  if (b.z > 0 || b.vz !== 0) {
    b.vz -= GRAVITY * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 3) {
        b.vz = -b.vz * 0.45;
        audio.sfxBounce();
      } else {
        b.vz = 0;
      }
    }
  }
  // Touchlines bounce like indoor boards.
  if (b.y < -FIELD.halfH) { b.y = -FIELD.halfH; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.y > FIELD.halfH) { b.y = FIELD.halfH; b.vy = -Math.abs(b.vy) * 0.6; }
  // Behind the goal line.
  if (b.x < -FIELD.halfW || b.x > FIELD.halfW) {
    const side = b.x < 0 ? 0 : 1; // which goal line was crossed
    const inMouth = Math.abs(b.y) < FIELD.goalHalf;
    if (inMouth && b.z < 3.2) {
      onGoal(m, side === 0 ? 1 : 0);
      return;
    }
    // Goal kick for the defending team.
    const defTeam = side;
    const gk = m.players.find((p) => p.team === defTeam && p.role === 'gk');
    b.x = ownGoalX(defTeam) + TEAM[defTeam].attack * 6;
    b.y = 0;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    b.owner = gk;
    b.lastTouch = defTeam;
    gk.holdT = 0;
  }
}

function onGoal(m, scoringTeam) {
  m.score[scoringTeam] += 1;
  m.goalTeam = scoringTeam;
  m.state = 'goal';
  m.goalT = 2.6;
  m.crowd = 1;
  m.message = `GOAL! ${TEAM[scoringTeam].name} SCORES`;
  audio.sfxGoal();
  // Ball rests in the net.
  const b = m.ball;
  b.x = goalX(scoringTeam) - TEAM[scoringTeam].attack * 2;
  b.y = clamp(b.y, -6, 6);
  b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  b.owner = null;
}

function updatePickupsAndTackles(m, dt) {
  const b = m.ball;
  if (b.owner) {
    // Tackle: an opponent close to the carrier knocks it loose.
    const carrier = b.owner;
    if (b.z < 1.0) {
      const tackler = opponents(m, carrier.team).find(
        (o) => o.stealCd <= 0 && dist(o.x, o.y, carrier.x, carrier.y) < TACKLE_R,
      );
      if (tackler) {
        const dx = carrier.x - tackler.x;
        const dy = carrier.y - tackler.y;
        const len = Math.hypot(dx, dy) || 1;
        b.vx = (dx / len) * 9;
        b.vy = (dy / len) * 9;
        b.vz = 1.2;
        b.owner = null;
        tackler.stealCd = 0.6;
        carrier.stealCd = 0.35;
        audio.sfxKick(false);
      }
    }
    return;
  }
  // Loose ball pickup: nearest player in range, low ball.
  const zOk = b.z < 1.2 || (b.z < 2.2 && m.players.some((p) => p.role === 'gk' && dist(p.x, p.y, b.x, b.y) < 1.8));
  if (!zOk) return;
  let best = null;
  let bestD = Infinity;
  for (const p of m.players) {
    if (p.stealCd > 0) continue;
    // The kicker cannot instantly re-catch their own kick.
    if (p === b.lastKicker && b.kickFreeT > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const reach = p.role === 'gk' ? 1.9 : PICKUP_R;
    if (d < reach && d < bestD) { best = p; bestD = d; }
  }
  if (best) {
    b.owner = best;
    b.lastTouch = best.team;
    best.holdT = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
  }
}

function updateDribble(m) {
  const b = m.ball;
  const o = b.owner;
  if (!o) return;
  b.x = o.x + o.faceX * 1.35;
  b.y = o.y + o.faceY * 1.35;
  b.z = 0;
}

export function update(m, dt) {
  m.time += dt;
  m.crowd = Math.max(0.25, m.crowd - dt * 0.25);
  m.ball.kickFreeT = Math.max(0, m.ball.kickFreeT - dt);
  for (const p of m.players) {
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.stealCd = Math.max(0, p.stealCd - dt);
  }

  if (m.state === 'countdown') {
    m.countdownT -= dt;
    if (m.countdownT <= 0) {
      m.state = 'play';
      audio.sfxWhistle(1);
    }
    return;
  }
  if (m.state === 'goal') {
    m.goalT -= dt;
    if (m.goalT <= 0) {
      resetPositions(m, 1 - m.goalTeam);
      m.state = 'countdown';
      m.countdownT = 1.0;
    }
    return;
  }
  if (m.state !== 'play') return;

  m.clock -= dt;
  if (m.clock <= 0) {
    m.clock = 0;
    m.state = 'fulltime';
    m.message = m.score[0] === m.score[1]
      ? 'FULL TIME — DRAW'
      : `FULL TIME — ${TEAM[m.score[0] > m.score[1] ? 0 : 1].name} WINS`;
    audio.sfxWhistle(3);
    return;
  }

  for (const p of m.players) {
    if (p.role === 'human') updateHuman(m, p, dt);
    else if (p.role === 'ai') updateAiOutfielder(m, p, dt);
    else updateGk(m, p, dt);
  }
  updatePickupsAndTackles(m, dt);
  if (m.ball.owner) updateDribble(m);
  else updateBallLoose(m, dt);
}

export function startMatch(m) {
  m.score = [0, 0];
  m.clock = MATCH_SECONDS;
  resetPositions(m, 0);
  m.state = 'countdown';
  m.countdownT = 1.6;
  audio.sfxClick();
}

export function clockText(m) {
  const s = Math.max(0, Math.ceil(m.clock));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
