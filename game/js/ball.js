// Garuda Strikers — the ball: position, height, velocity, walls and goals.
// One job: move the ball, bounce it off everything but a goal mouth, and say
// when it crossed the line.

import { BALL_TUNING, PITCH } from './config.js';

export class Ball {
  constructor() {
    this.reset();
  }

  reset(x = PITCH.width / 2, y = PITCH.height / 2) {
    this.x = x;
    this.y = y;
    this.z = 0; // height above the turf; a shot rises, its shadow stays down
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // the Player dribbling it, or null when loose
    this.lastTouch = null; // team id of the last player who kicked it
    this.immuneUntil = 0; // seconds during which nobody may trap it
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  kick(vx, vy, vz, teamId, now) {
    this.owner = null;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.lastTouch = teamId;
    this.immuneUntil = now + 0.12;
  }

  // Dribbling: the ball rides just ahead of its owner, at the owner's pace.
  stickTo(owner) {
    this.owner = owner;
    this.x = owner.x + owner.facing.x * 24;
    this.y = owner.y + owner.facing.y * 24;
    this.z = 0;
    this.vx = owner.vx;
    this.vy = owner.vy;
    this.vz = 0;
    this.lastTouch = owner.teamId;
  }

  update(dt) {
    if (this.owner) return; // the owner moves it; see stickTo
    const damp = Math.pow(this.z > 1 ? BALL_TUNING.airFriction : BALL_TUNING.friction, dt * 60);
    this.vx *= damp;
    this.vy *= damp;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: a shot climbs, gravity brings it back down, it lands with a bounce.
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= BALL_TUNING.gravity * dt;
      if (this.z <= 0) {
        this.z = 0;
        if (Math.abs(this.vz) > 140) this.vz = -this.vz * 0.4;
        else this.vz = 0;
      }
    }
    const r = BALL_TUNING.radius;
    const goalTop = PITCH.height / 2 - PITCH.goalWidth / 2;
    const goalBottom = PITCH.height / 2 + PITCH.goalWidth / 2;
    const inMouth = this.y > goalTop + r && this.y < goalBottom - r;
    // Top and bottom walls always bounce.
    if (this.y < r) {
      this.y = r;
      this.vy = Math.abs(this.vy) * BALL_TUNING.wallBounce;
    } else if (this.y > PITCH.height - r) {
      this.y = PITCH.height - r;
      this.vy = -Math.abs(this.vy) * BALL_TUNING.wallBounce;
    }
    // Left and right walls bounce, except through an open goal mouth.
    if (this.x < r && !inMouth) {
      this.x = r;
      this.vx = Math.abs(this.vx) * BALL_TUNING.wallBounce;
    } else if (this.x > PITCH.width - r && !inMouth) {
      this.x = PITCH.width - r;
      this.vx = -Math.abs(this.vx) * BALL_TUNING.wallBounce;
    }
    // Goal posts are solid circles; the ball glances off them.
    for (const post of goalPosts()) {
      const dx = this.x - post.x;
      const dy = this.y - post.y;
      const d = Math.hypot(dx, dy);
      const min = r + PITCH.postRadius;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        this.x = post.x + nx * min;
        this.y = post.y + ny * min;
        const dot = this.vx * nx + this.vy * ny;
        if (dot < 0) {
          this.vx -= 2 * dot * nx;
          this.vy -= 2 * dot * ny;
          this.vx *= 0.8;
          this.vy *= 0.8;
        }
      }
    }
  }

  // Which goal, if any, the ball has fully crossed: 'garuda' means the ball is
  // in Garuda's goal (Visitors score), 'visitors' the other way round.
  crossedGoalLine() {
    const goalTop = PITCH.height / 2 - PITCH.goalWidth / 2;
    const goalBottom = PITCH.height / 2 + PITCH.goalWidth / 2;
    if (this.y < goalTop || this.y > goalBottom) return null;
    if (this.x < -PITCH.goalDepth) return 'garuda';
    if (this.x > PITCH.width + PITCH.goalDepth) return 'visitors';
    return null;
  }

  draw(ctx, ox, oy) {
    // Shadow stays on the turf; the ball itself lifts with z.
    const sx = ox + this.x;
    const sy = oy + this.y;
    const lift = this.z * 0.55;
    const shadowScale = Math.max(0.55, 1 - this.z / 260);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 4, BALL_TUNING.radius * shadowScale, (BALL_TUNING.radius * 0.55) * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // Classic ball: white with black pentagons (drawn as a pentagon + dots).
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy - lift, BALL_TUNING.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(sx, sy - lift, 3.4, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 7.5, sy - lift + Math.sin(a) * 7.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function goalPosts() {
  const top = PITCH.height / 2 - PITCH.goalWidth / 2;
  const bottom = PITCH.height / 2 + PITCH.goalWidth / 2;
  return [
    { x: 0, y: top },
    { x: 0, y: bottom },
    { x: PITCH.width, y: top },
    { x: PITCH.width, y: bottom },
  ];
}
