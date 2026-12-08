// render.js — every pixel: stadium, pitch, players, ball, HUD, screens.
//
// The scene is a night match under floodlights. The crowd is a fixed dot
// field (seeded once, so it never flickers); it jumps when a goal goes in.

import { FIELD, CANVAS, project, pitchCorners, clamp } from './pitch.js';
import { TEAM, clockText } from './sim.js';

// Seeded crowd dots, two stands (top and bottom of the screen).
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const CROWD_COLORS = ['#e8e4d8', '#f2c14e', '#e5484d', '#3e7bfa', '#7ec8a9', '#f2f2f2'];
const crowd = [];
{
  const rnd = mulberry32(20261208);
  for (let i = 0; i < 520; i++) {
    crowd.push({
      x: 30 + rnd() * 1220,
      y: 18 + rnd() * 96,
      c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
      ph: rnd() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 260; i++) {
    crowd.push({
      x: 30 + rnd() * 1220,
      y: 748 + rnd() * 16,
      c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
      ph: rnd() * Math.PI * 2,
    });
  }
}

function line(ctx, ax, ay, bx, by) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

function drawStadium(ctx, m) {
  // Night sky and stands.
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.22, '#131b3d');
  sky.addColorStop(1, '#0a0e22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 800);

  // Floodlight glow.
  for (const fx of [150, 1130]) {
    const g = ctx.createRadialGradient(fx, 60, 4, fx, 60, 260);
    g.addColorStop(0, 'rgba(255,244,200,0.55)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 260, 0, 520, 320);
    ctx.fillStyle = '#fff8d0';
    ctx.fillRect(fx - 26, 34, 52, 10);
  }

  // Crowd: jumps when a goal was just scored.
  const jump = m.state === 'goal' ? 1 : m.crowd;
  for (const d of crowd) {
    const bob = jump > 0.5 ? Math.abs(Math.sin(m.time * 9 + d.ph)) * 7 * jump : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - bob, 3, 3);
  }

  // Advertising boards.
  ctx.fillStyle = '#101736';
  ctx.fillRect(0, 128, 1280, 26);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('MAKE.FUN  •  SOCCER NIGHT  •  ROUND 2', 24, 147);
  ctx.textAlign = 'right';
  ctx.fillText('2.5D LOCAL DUEL', 1256, 147);
  ctx.textAlign = 'center';
}

function drawPitch(ctx) {
  const c = pitchCorners();
  // Mowing stripes along the field's length (world y bands).
  const bands = 8;
  for (let i = 0; i < bands; i++) {
    const y0 = -FIELD.halfH + (FIELD.halfH * 2 * i) / bands;
    const y1 = -FIELD.halfH + (FIELD.halfH * 2 * (i + 1)) / bands;
    const p00 = project(-FIELD.halfW, y0);
    const p10 = project(FIELD.halfW, y0);
    const p11 = project(FIELD.halfW, y1);
    const p01 = project(-FIELD.halfW, y1);
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y);
    ctx.lineTo(p10.x, p10.y);
    ctx.lineTo(p11.x, p11.y);
    ctx.lineTo(p01.x, p01.y);
    ctx.closePath();
    ctx.fill();
  }
  // Outline.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c[0].x, c[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(c[i].x, c[i].y);
  ctx.closePath();
  ctx.stroke();

  ctx.lineWidth = 2.5;
  // Halfway line and centre circle.
  const t0 = project(0, -FIELD.halfH);
  const t1 = project(0, FIELD.halfH);
  line(ctx, t0.x, t0.y, t1.x, t1.y);
  const cc = project(0, 0);
  ctx.beginPath();
  ctx.ellipse(cc.x, cc.y, 62 * cc.s + 26, 26 * cc.s + 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cc.x, cc.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  for (const side of [-1, 1]) {
    const gx = side * FIELD.halfW;
    const bx = side * (FIELD.halfW - 16);
    const a = project(bx, -20);
    const b = project(bx, 20);
    const c1 = project(gx, 20);
    const c2 = project(gx, -20);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c1.x, c1.y);
    ctx.lineTo(c2.x, c2.y);
    ctx.closePath();
    ctx.stroke();
    // Penalty spot.
    const sp = project(gx - side * 11, 0);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGoals(ctx) {
  for (const side of [-1, 1]) {
    const gx = side * FIELD.halfW;
    const top = project(gx, -FIELD.goalHalf);
    const bot = project(gx, FIELD.goalHalf);
    const topBack = project(gx + side * FIELD.goalDepth, -FIELD.goalHalf);
    const botBack = project(gx + side * FIELD.goalDepth, FIELD.goalHalf);
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.lineTo(botBack.x, botBack.y);
    ctx.lineTo(topBack.x, topBack.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    line(ctx, top.x, top.y, bot.x, bot.y);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(top.x, top.y, 4, 0, Math.PI * 2);
    ctx.arc(bot.x, bot.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShadow(ctx, p, rx, ry) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.groundY + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, m, p) {
  const pr = project(p.x, p.y, 0);
  const s = pr.s;
  const r = 13 * s + 4;
  drawShadow(ctx, pr, r * 1.1, r * 0.42);
  const team = TEAM[p.team];
  const isHuman = p.role === 'human';
  const isBallCarrier = m.ball.owner === p;

  // Ring for the two human-controlled players.
  if (isHuman) {
    ctx.strokeStyle = p.team === 0 ? '#ffd166' : '#9fd8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(pr.x, pr.y, r + 7, (r + 7) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: jersey circle + head.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(pr.x, pr.y - 6 * s, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.arc(pr.x, pr.y - 6 * s, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(pr.x, pr.y - (16 * s + 6), r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.round(11 * s + 4)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), pr.x, pr.y - 6 * s);
  // P1 / P2 tag + stamina bar for humans.
  if (isHuman) {
    const tag = p.team === 0 ? 'P1' : 'P2';
    ctx.font = `bold ${Math.round(10 * s + 5)}px Arial`;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(tag, pr.x, pr.y - (26 * s + 8));
    ctx.fillText(tag, pr.x, pr.y - (26 * s + 8));
    // Stamina bar.
    const bw = 34;
    const bx = pr.x - bw / 2;
    const by = pr.y + 8;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = p.stamina > 25 ? '#7ee787' : '#ff7b72';
    ctx.fillRect(bx, by, bw * (p.stamina / 100), 5);
  }
  // Ball carrier indicator.
  if (isBallCarrier) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y - 6 * s, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.textBaseline = 'alphabetic';
}

function drawBall(ctx, m) {
  const b = m.ball;
  const pr = project(b.x, b.y, b.z);
  const s = pr.s;
  drawShadow(ctx, { x: pr.x, groundY: pr.groundY }, 9 * s + 2, 3.5 * s + 1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pr.x, pr.y, 7 * s + 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(pr.x - 1.5, pr.y - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function panel(ctx, x, y, w, h, r) {
  ctx.fillStyle = 'rgba(8,12,28,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawScoreboard(ctx, m) {
  const w = 340;
  const x = (CANVAS.w - w) / 2;
  panel(ctx, x, 12, w, 52, 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAM[0].color;
  ctx.fillRect(x + 14, 26, 26, 24);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('RED', x + 27, 38);
  ctx.fillStyle = TEAM[1].color;
  ctx.fillRect(x + w - 40, 26, 26, 24);
  ctx.fillStyle = '#fff';
  ctx.fillText('BLU', x + w - 27, 38);
  ctx.font = 'bold 30px Arial';
  ctx.fillText(`${m.score[0]}  –  ${m.score[1]}`, 640, 38);
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(clockText(m), 640, 56);
  ctx.textBaseline = 'alphabetic';
}

function drawHints(ctx, m) {
  // Dark pill behind the text so the crowd dots never cross the letters.
  ctx.fillStyle = 'rgba(8,12,28,0.82)';
  ctx.beginPath();
  ctx.roundRect(150, 766, 980, 28, 8);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = '13px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('P1: WASD move · Q shoot · E pass · Shift sprint      P2: Arrows move · , pass · . shoot · / sprint      P pause · R restart · M mute', 640, 785);
}

function drawBanner(ctx, title, sub, color) {
  panel(ctx, 340, 300, 600, 130, 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 52px Arial';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 640, 345);
  ctx.fillStyle = '#fff';
  ctx.font = '22px Arial';
  ctx.fillText(sub, 640, 392);
  ctx.textBaseline = 'alphabetic';
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(5,8,20,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px Arial';
  ctx.fillText('SOCCER NIGHT', 640, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '28px Arial';
  ctx.fillText('2.5D local duel — two players, one keyboard, 2 minutes', 640, 300);
  ctx.font = 'bold 20px Arial';
  ctx.fillStyle = '#ff7b72';
  ctx.fillText('RED  —  P1:  WASD move · Q shoot · E pass · Shift sprint', 640, 380);
  ctx.fillStyle = '#7fb3ff';
  ctx.fillText('BLU  —  P2:  Arrows move · , pass · . shoot · / sprint', 640, 412);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Arial';
  ctx.fillText('First to lead when the whistle blows takes the night.  P pause · R restart · M mute', 640, 462);
  // Blinking start prompt.
  if (Math.floor(performance.now() / 500) % 2 === 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('—  PRESS ENTER TO KICK OFF  —', 640, 540);
  }
}

function drawCountdown(ctx, m) {
  const n = Math.ceil(m.countdownT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 110px Arial';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(1, n)), 640, 380);
  ctx.textBaseline = 'alphabetic';
}

function drawFulltime(ctx, m) {
  ctx.fillStyle = 'rgba(5,8,20,0.6)';
  ctx.fillRect(0, 0, 1280, 800);
  const winner = m.score[0] === m.score[1] ? null : (m.score[0] > m.score[1] ? 0 : 1);
  drawBanner(ctx, 'FULL TIME', m.message.replace('FULL TIME — ', ''), winner === null ? '#fff' : TEAM[winner].color);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px Arial';
  ctx.fillText(`${m.score[0]}  –  ${m.score[1]}`, 640, 470);
  ctx.font = '20px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Press R for a rematch', 640, 520);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5,8,20,0.6)';
  ctx.fillRect(0, 0, 1280, 800);
  drawBanner(ctx, 'PAUSED', 'Press P to resume · R to restart', '#fff');
}

export function draw(ctx, m) {
  drawStadium(ctx, m);
  drawPitch(ctx);
  drawGoals(ctx);
  // Draw players far-to-near so nearer ones overlap correctly.
  const order = [...m.players].sort((a, b) => a.y - b.y);
  for (const p of order) drawPlayer(ctx, m, p);
  drawBall(ctx, m);
  if (m.state !== 'title') drawScoreboard(ctx, m);
  if (m.state === 'play' || m.state === 'countdown' || m.state === 'goal') drawHints(ctx, m);
  if (m.state === 'title') drawTitle(ctx);
  else if (m.state === 'countdown') drawCountdown(ctx, m);
  else if (m.state === 'goal') {
    drawBanner(ctx, 'GOAL!', `${TEAM[m.goalTeam].name} scores — ${m.score[0]} : ${m.score[1]}`, TEAM[m.goalTeam].color);
  } else if (m.state === 'paused') drawPaused(ctx);
  else if (m.state === 'fulltime') drawFulltime(ctx, m);
}
