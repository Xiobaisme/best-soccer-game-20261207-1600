// Garuda Strikers — the pitch: striped turf, markings, goals and nets.
// One job: draw everything that never moves.

import { PITCH } from './config.js';

export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  ctx.save();
  // Turf: alternating mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3d';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // Surround: a darker apron just outside the touchline.
  ctx.strokeStyle = '#1e7a2e';
  ctx.lineWidth = 10;
  ctx.strokeRect(x - 5, y - 5, width + 10, height + 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? x : x + width - 150;
    const sx = left ? x : x + width - 58;
    ctx.strokeRect(bx, y + height / 2 - 165, 150, 330);
    ctx.strokeRect(sx, y + height / 2 - 95, 58, 190);
    const spotX = left ? x + 105 : x + width - 105;
    ctx.beginPath();
    ctx.arc(spotX, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(spotX, y + height / 2, 78, left ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, left ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + height]) {
      ctx.beginPath();
      ctx.arc(left ? x : x + width, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  ctx.restore();
}

function drawGoal(ctx, side) {
  const { x, y, height, goalWidth, goalDepth } = PITCH;
  const gy = y + height / 2 - goalWidth / 2;
  const gx = side === 0 ? x - goalDepth : x + PITCH.width;
  ctx.save();
  // Net: translucent white mesh over a dark frame.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, gy, goalDepth, goalWidth);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const lx = gx + (goalDepth / 6) * i;
    ctx.beginPath();
    ctx.moveTo(lx, gy);
    ctx.lineTo(lx, gy + goalWidth);
    ctx.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    const ly = gy + (goalWidth / 8) * i;
    ctx.beginPath();
    ctx.moveTo(gx, ly);
    ctx.lineTo(gx + goalDepth, ly);
    ctx.stroke();
  }
  // Frame: thick white posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx, gy + goalWidth);
  ctx.moveTo(side === 0 ? x : x + PITCH.width, gy);
  ctx.lineTo(side === 0 ? x : x + PITCH.width, gy + goalWidth);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(side === 0 ? x : x + PITCH.width, gy);
  ctx.moveTo(gx, gy + goalWidth);
  ctx.lineTo(side === 0 ? x : x + PITCH.width, gy + goalWidth);
  ctx.stroke();
  ctx.restore();
}
