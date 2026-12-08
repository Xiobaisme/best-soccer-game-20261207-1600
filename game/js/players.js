// Garuda Strikers — the players: movement, dribbling, tackling, and the AI
// that runs every player the human does not control.
// One job: decide where each player goes and what they do with the ball.

import { BALL_TUNING, DIFFICULTY, PITCH, PLAYER_TUNING, TEAMS } from './config.js';

let nextId = 1;

export class Player {
  constructor(teamId, spot) {
    this.id = nextId++;
    this.teamId = teamId;
    this.team = TEAMS[teamId];
    this.role = spot.role;
    this.number = spot.number;
    this.homeX = spot.x;
    this.homeY = spot.y;
    this.x = spot.x;
    this.y = spot.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = { x: teamId === 'garuda' ? 1 : -1, y: 0 };
    this.stamina = PLAYER_TUNING.staminaMax;
    this.sprinting = false;
    this.stealCooldownUntil = 0;
    this.holdUntil = 0; // goalkeeper holding the ball before clearing it
    this.isControlled = false;
    this.aiTarget = null; // where the AI is running to, for the debug-free outline
  }

  get speedLimit() {
    return this.sprinting ? PLAYER_TUNING.sprintSpeed : PLAYER_TUNING.baseSpeed;
  }

  resetToHome() {
    this.x = this.homeX;
    this.y = this.homeY;
    this.vx = 0;
    this.vy = 0;
    this.stamina = PLAYER_TUNING.staminaMax;
    this.facing = { x: this.teamId === 'garuda' ? 1 : -1, y: 0 };
  }

  // Steer toward a point at up to `speed`, with smooth acceleration.
  moveToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      this.vx *= Math.pow(0.0001, dt);
      this.vy *= Math.pow(0.0001, dt);
      return;
    }
    const wantX = (dx / d) * speed;
    const wantY = (dy / d) * speed;
    const k = 1 - Math.exp(-PLAYER_TUNING.accel * dt);
    this.vx += (wantX - this.vx) * k;
    this.vy += (wantY - this.vy) * k;
    if (Math.hypot(this.vx, this.vy) > 12) {
      this.facing = { x: this.vx / Math.hypot(this.vx, this.vy), y: this.vy / Math.hypot(this.vx, this.vy) };
    }
  }

  // Direct velocity control, used for the human player.
  moveVector(mx, my, sprint, dt) {
    const wantSpeed = sprint && this.stamina > 1 ? PLAYER_TUNING.sprintSpeed : PLAYER_TUNING.baseSpeed;
    this.sprinting = sprint && this.stamina > 1 && (mx !== 0 || my !== 0);
    const k = 1 - Math.exp(-PLAYER_TUNING.accel * dt);
    this.vx += (mx * wantSpeed - this.vx) * k;
    this.vy += (my * wantSpeed - this.vy) * k;
    if (mx !== 0 || my !== 0) this.facing = { x: mx, y: my };
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - PLAYER_TUNING.staminaDrainPerSecond * dt);
    else this.stamina = Math.min(PLAYER_TUNING.staminaMax, this.stamina + PLAYER_TUNING.staminaRegenPerSecond * dt);
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const r = PLAYER_TUNING.radius;
    this.x = Math.max(r, Math.min(PITCH.width - r, this.x));
    this.y = Math.max(r, Math.min(PITCH.height - r, this.y));
  }

  distanceTo(x, y) {
    return Math.hypot(this.x - x, this.y - y);
  }

  draw(ctx, ox, oy, now) {
    const cx = ox + this.x;
    const cy = oy + this.y;
    const r = PLAYER_TUNING.radius;
    ctx.save();
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.75, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: a pulsing gold ring and a marker arrow above.
    if (this.isControlled) {
      const pulse = 1 + 0.08 * Math.sin(now * 6);
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, (r + 7) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r - 16);
      ctx.lineTo(cx - 7, cy - r - 26);
      ctx.lineTo(cx + 7, cy - r - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt: a circle with a darker band, shorts dot below, head above.
    ctx.fillStyle = this.team.shirt;
    ctx.strokeStyle = this.team.shirtDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = this.team.shirtDark;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.45, r * 0.62, 0, Math.PI);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.42, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20242a';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.55, r * 0.42, Math.PI, Math.PI * 2);
    ctx.fill();
    // Shirt number, in the trim colour.
    ctx.fillStyle = this.team.trim;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), cx, cy + 1);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Team AI. `game` carries ball, match, difficulty and both teams' players.
// ---------------------------------------------------------------------------

export function runTeamAI(game, dt, now) {
  const diff = DIFFICULTY[game.difficulty];
  const ball = game.ball;
  const myBall = ball.owner && ball.owner.teamId;
  for (const teamId of ['garuda', 'visitors']) {
    const players = game.players.filter((p) => p.teamId === teamId);
    const hasBall = myBall === teamId;
    const carrier = hasBall ? ball.owner : null;
    const foes = game.players.filter((p) => p.teamId !== teamId);
    const oppGoalX = teamId === 'garuda' ? PITCH.width : 0;
    const ownGoalX = teamId === 'garuda' ? 0 : PITCH.width;
    // Pressers: the closest outfielders chase the ball carrier.
    const pressers = foes
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => a.distanceTo(ball.x, ball.y) - b.distanceTo(ball.x, ball.y))
      .slice(0, diff.pressers);
    for (const p of players) {
      if (p.isControlled) continue; // the human drives this one
      if (p.role === 'GK') {
        runGoalkeeperAI(game, p, dt, now, ownGoalX);
        continue;
      }
      if (hasBall && p === carrier) {
        runCarrierAI(game, p, dt, now, oppGoalX, diff);
      } else if (hasBall) {
        runSupportAI(game, p, dt, now, carrier, oppGoalX);
      } else if (ball.owner === null && p === nearestToBall(players, ball)) {
        // Loose ball: the closest player goes and gets it.
        p.moveToward(ball.x, ball.y, PLAYER_TUNING.baseSpeed * diff.aiSpeed, dt);
        p.aiTarget = { x: ball.x, y: ball.y };
      } else if (!hasBall && pressers.includes(p)) {
        // Press the carrier, but stop short of a foul: close to tackling range.
        const tx = carrier.x + (p.x - carrier.x) * 0.05;
        const ty = carrier.y + (p.y - carrier.y) * 0.05;
        p.moveToward(tx, ty, PLAYER_TUNING.baseSpeed * diff.aiSpeed * 1.04, dt);
        p.aiTarget = { x: tx, y: ty };
      } else {
        // Hold shape: home position shifted toward the ball, spread out.
        const shiftX = (ball.x - PITCH.width / 2) * 0.28;
        const shiftY = (ball.y - PITCH.height / 2) * 0.3;
        const tx = clamp(p.homeX + shiftX, 30, PITCH.width - 30);
        const ty = clamp(p.homeY + shiftY, 30, PITCH.height - 30);
        p.moveToward(tx, ty, PLAYER_TUNING.baseSpeed * diff.aiSpeed * 0.75, dt);
        p.aiTarget = { x: tx, y: ty };
      }
    }
  }
}

function runGoalkeeperAI(game, gk, dt, now, ownGoalX) {
  const ball = game.ball;
  const goalY = PITCH.height / 2;
  // Stand a few steps off the line, tracking the ball's height on the pitch.
  const homeGuardX = ownGoalX === 0 ? 46 : PITCH.width - 46;
  const trackY = clamp(ball.y, goalY - 95, goalY + 95);
  let tx = homeGuardX;
  let ty = trackY;
  let speed = PLAYER_TUNING.baseSpeed * 0.85;
  // A shot on target: rush out to cut the angle and smother it.
  const ballFlyingAtGoal =
    ball.owner === null &&
    ball.speed > 380 &&
    ((ownGoalX === 0 && ball.vx < -80) || (ownGoalX === PITCH.width && ball.vx > 80));
  if (ballFlyingAtGoal) {
    tx = ball.x + ball.vx * 0.12;
    ty = ball.y + ball.vy * 0.12;
    speed = PLAYER_TUNING.sprintSpeed;
  } else if (ball.owner === null && gk.distanceTo(ball.x, ball.y) < 150) {
    tx = ball.x;
    ty = ball.y;
    speed = PLAYER_TUNING.baseSpeed;
  }
  gk.moveToward(clamp(tx, 20, PITCH.width - 20), clamp(ty, 30, PITCH.height - 30), speed, dt);
  gk.aiTarget = { x: tx, y: ty };
  // Holding the ball after a save: clear it upfield after a beat.
  if (ball.owner === gk) {
    if (gk.holdUntil === 0) gk.holdUntil = now + 0.9;
    if (now >= gk.holdUntil) {
      gk.holdUntil = 0;
      const mate = game.players
        .filter((p) => p.teamId === gk.teamId && p.role !== 'GK')
        .sort((a, b) => b.x * (gk.teamId === 'garuda' ? 1 : -1) - a.x * (gk.teamId === 'garuda' ? 1 : -1))[0];
      const target = mate ?? { x: PITCH.width / 2, y: PITCH.height / 2 };
      game.kickBall(gk, target.x, target.y, PLAYER_TUNING.passSpeed, 90);
      game.audio.pass();
    }
  }
}

function runCarrierAI(game, p, dt, now, oppGoalX, diff) {
  const ball = game.ball;
  const goalY = PITCH.height / 2;
  const distToGoal = Math.abs(oppGoalX - p.x);
  const nearestFoe = game.players
    .filter((q) => q.teamId !== p.teamId)
    .sort((a, b) => a.distanceTo(p.x, p.y) - b.distanceTo(p.x, p.y))[0];
  const pressed = nearestFoe && nearestFoe.distanceTo(p.x, p.y) < 70;
  // Shoot when close with a lane, with an error that shrinks on easier days.
  if (distToGoal < 300 && Math.abs(p.y - goalY) < 190) {
    const aimY = goalY + (Math.random() - 0.5) * 2 * diff.shotError;
    game.shootBall(p, oppGoalX, aimY, 0.55 + Math.random() * 0.45);
    return;
  }
  // Pressed hard: pass to the most open teammate upfield.
  if (pressed && Math.random() < dt * diff.aiReaction * 2.2) {
    const mates = game.players.filter((q) => q.teamId === p.teamId && q !== p && q.role !== 'GK');
    const best = mates
      .map((m) => ({ m, score: (m.x - p.x) * (p.teamId === 'garuda' ? 1 : -1) - m.distanceTo(p.x, p.y) * 0.4 }))
      .sort((a, b) => b.score - a.score)[0];
    if (best) {
      game.kickBall(p, best.m.x, best.m.y, PLAYER_TUNING.passSpeed, 70);
      game.audio.pass();
      game.match.registerPass(p.teamId);
      return;
    }
  }
  // Otherwise dribble at the goal, sidestepping the nearest defender.
  let tx = oppGoalX;
  let ty = goalY + (p.y - goalY) * 0.35;
  if (nearestFoe && nearestFoe.distanceTo(p.x, p.y) < 90) {
    const away = p.y < nearestFoe.y ? -1 : 1;
    ty = clamp(p.y + away * 120, 60, PITCH.height - 60);
  }
  p.moveToward(tx, ty, PLAYER_TUNING.baseSpeed * diff.aiSpeed, dt);
  p.aiTarget = { x: tx, y: ty };
}

function runSupportAI(game, p, dt, now, carrier, oppGoalX) {
  // Make a run: push upfield and wide of the carrier, ready for a pass.
  const dir = p.teamId === 'garuda' ? 1 : -1;
  const lane = p.homeY < PITCH.height / 2 ? -1 : 1;
  const ahead = carrier.x + dir * 130;
  const tx = clamp(ahead + (p.homeX - PITCH.width / 2) * 0.25, 60, PITCH.width - 60);
  const ty = clamp(carrier.y + lane * 150, 60, PITCH.height - 60);
  p.moveToward(tx, ty, PLAYER_TUNING.baseSpeed * DIFFICULTY[game.difficulty].aiSpeed * 0.85, dt);
  p.aiTarget = { x: tx, y: ty };
}

function nearestToBall(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = p.distanceTo(ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
