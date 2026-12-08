// Garuda Strikers — the crowd in the stands around the pitch.
// One job: a sea of dots that watches the ball and erupts when it goes in.

import { PITCH, TEAMS } from './config.js';
import { mulberry32, range } from './random.js';

const STAND_COLORS = ['#c8102e', '#ffffff', '#ffd34d', '#1d4ed8', '#f4f4f4', '#222222', '#e8b98a'];

export class Crowd {
  constructor(seed = 20261207) {
    const rng = mulberry32(seed);
    this.dots = [];
    // Four stands: top, bottom, left, right, hugging the pitch rectangle.
    const zones = [
      { x0: PITCH.x - 100, x1: PITCH.x + PITCH.width + 100, y0: 6, y1: PITCH.y - 12 },
      { x0: PITCH.x - 100, x1: PITCH.x + PITCH.width + 100, y0: PITCH.y + PITCH.height + 12, y1: PITCH.canvasHeight - 6 },
      { x0: 6, x1: PITCH.x - 12, y0: PITCH.y, y1: PITCH.y + PITCH.height },
      { x0: PITCH.x + PITCH.width + 12, x1: PITCH.canvasWidth - 6, y0: PITCH.y, y1: PITCH.y + PITCH.height },
    ];
    for (const z of zones) {
      const count = Math.floor(((z.x1 - z.x0) * (z.y1 - z.y0)) / 80);
      for (let i = 0; i < count; i++) {
        const garudaFan = rng() < TEAMS.garuda.crowdShare;
        this.dots.push({
          x: range(rng, z.x0, z.x1),
          y: range(rng, z.y0, z.y1),
          r: range(rng, 2.8, 4.2),
          color: garudaFan ? pickWeighted(rng, ['#c8102e', '#c8102e', '#ffffff', '#ffd34d']) : pickWeighted(rng, STAND_COLORS),
          phase: range(rng, 0, Math.PI * 2),
          jump: range(rng, 0.7, 1.3),
        });
      }
    }
    this.excitement = 0; // 0 calm .. 1 erupting; goals spike it, it decays away
    this.wave = 0; // a slow Mexican wave that runs around the stands
    this.buzz = 0; // baseline stir when the ball is near a goal; update() refreshes it
  }

  erupt() {
    this.excitement = 1;
  }

  update(dt, ballX) {
    this.excitement = Math.max(0, this.excitement - dt * 0.35);
    this.wave += dt * 0.9;
    // The crowd leans toward the action: a little buzz when the ball is near a goal.
    const nearGoal = Math.min(ballX, PITCH.width - ballX) < 220 ? 0.25 : 0;
    this.buzz = Math.max(this.excitement, nearGoal);
  }

  draw(ctx, now) {
    ctx.save();
    // Stand base: dark tiers behind the dots.
    ctx.fillStyle = '#2e333d';
    ctx.fillRect(0, 0, PITCH.canvasWidth, PITCH.y - 8);
    ctx.fillRect(0, PITCH.y + PITCH.height + 8, PITCH.canvasWidth, PITCH.canvasHeight - (PITCH.y + PITCH.height) - 8);
    ctx.fillRect(0, PITCH.y, PITCH.x - 8, PITCH.height);
    ctx.fillRect(PITCH.x + PITCH.width + 8, PITCH.y, PITCH.canvasWidth - (PITCH.x + PITCH.width) - 8, PITCH.height);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(0, PITCH.y - 8, PITCH.canvasWidth, 4);
    ctx.fillRect(0, PITCH.y + PITCH.height + 4, PITCH.canvasWidth, 4);
    for (const d of this.dots) {
      const waveLift = Math.sin(this.wave * 2 + d.x * 0.01 + d.y * 0.01) * 2 * this.buzz;
      const jump = this.excitement * Math.abs(Math.sin(now * 9 + d.phase)) * 7 * d.jump;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump - waveLift, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Advertising boards between the stands and the turf.
    ctx.fillStyle = '#111418';
    ctx.fillRect(PITCH.x - 8, PITCH.y - 8, PITCH.width + 16, 5);
    ctx.fillRect(PITCH.x - 8, PITCH.y + PITCH.height + 3, PITCH.width + 16, 5);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GARUDA STRIKERS  •  MAKE.FUN  •  GARUDA STRIKERS  •  MAKE.FUN', PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height + 5.5);
    ctx.restore();
  }
}

function pickWeighted(rng, colors) {
  return colors[Math.floor(rng() * colors.length)];
}
