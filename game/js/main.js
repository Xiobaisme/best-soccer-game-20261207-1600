// Garuda Strikers — the game itself: loop, rules, control switching, set pieces
// and the deterministic screenshot scenes.
// One job: wire every module together into a playable match.

import { BALL_TUNING, DIFFICULTY, FORMATION_GARUDA, MATCH, PITCH, PLAYER_TUNING, TEAMS, mirrorFormation } from './config.js';
import { Ball } from './ball.js';
import { Crowd } from './crowd.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { drawPitch } from './pitch.js';
import { Player, runTeamAI } from './players.js';
import { SoundFX } from './audio.js';
import { UI } from './ui.js';
import { mulberry32, range } from './random.js';

const CONFETTI_COLORS = ['#c8102e', '#ffffff', '#ffd34d', '#1d4ed8', '#2f9e44'];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.audio = new SoundFX();
    this.ball = new Ball();
    this.crowd = new Crowd();
    this.match = new Match();
    this.difficulty = 'pro';
    this.controlled = null;
    this.shotCharge = null;
    this.confetti = [];
    this.frozen = false; // screenshot scenes render but never advance
    this.shotMode = new URLSearchParams(window.location.search).get('shot');
    this.players = [];
    this.buildTeams();
    this.ui = new UI((action, value) => this.onUIAction(action, value));
    this.ui.setDifficulty(this.difficulty, DIFFICULTY[this.difficulty].label);
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    this.resetPositions();
    if (this.shotMode) this.setupShot(this.shotMode);
    else this.ui.showTitle();
    this.lastTime = performance.now();
    const loop = (t) => {
      const now = t / 1000;
      const dt = Math.min(0.05, Math.max(0, (t - this.lastTime) / 1000));
      this.lastTime = t;
      if (!this.frozen) this.update(dt, now);
      this.render(now);
      this.input.endFrame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  buildTeams() {
    this.players = [];
    for (const spot of FORMATION_GARUDA) this.players.push(new Player('garuda', spot));
    for (const spot of mirrorFormation(FORMATION_GARUDA)) this.players.push(new Player('visitors', spot));
  }

  resetPositions() {
    for (const p of this.players) p.resetToHome();
    this.ball.reset();
    this.confetti = [];
  }

  setControlled(player) {
    if (this.controlled) this.controlled.isControlled = false;
    this.controlled = player;
    if (player) player.isControlled = true;
    this.ui.setStamina(player ? player.stamina / PLAYER_TUNING.staminaMax : 1);
  }

  nearestGarudaToBall(excludeGoalkeeper = true) {
    const candidates = this.players.filter((p) => p.teamId === 'garuda' && (!excludeGoalkeeper || p.role !== 'GK'));
    return candidates.sort((a, b) => a.distanceTo(this.ball.x, this.ball.y) - b.distanceTo(this.ball.x, this.ball.y))[0];
  }

  // ------------------------------------------------------------- actions

  kickBall(player, targetX, targetY, speed, vz = 0) {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const s = Math.min(speed, BALL_TUNING.maxSpeed);
    this.ball.kick((dx / d) * s, (dy / d) * s, vz, player.teamId, performance.now() / 1000);
    this.ball.intendedReceiver = null;
  }

  shootBall(player, targetX, targetY, power) {
    const speed = PLAYER_TUNING.shotMinSpeed + (PLAYER_TUNING.shotMaxSpeed - PLAYER_TUNING.shotMinSpeed) * power;
    const vz = 130 + 300 * power; // a hard shot rises off the turf
    this.kickBall(player, targetX, targetY, speed, vz);
    this.match.registerShot(player.teamId);
    this.audio.kick(power);
  }

  passToPlayer(player, target) {
    const leadX = target.x + target.vx * 0.22;
    const leadY = target.y + target.vy * 0.22;
    this.kickBall(player, leadX, leadY, PLAYER_TUNING.passSpeed, 70);
    this.ball.intendedReceiver = target;
    this.match.registerPass(player.teamId);
    this.audio.pass();
  }

  passToBest(player) {
    const move = this.input.moveVector();
    const dir = move.x !== 0 || move.y !== 0 ? move : player.facing;
    const mates = this.players.filter((p) => p.teamId === player.teamId && p !== player && p.role !== 'GK');
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const dx = m.x - player.x;
      const dy = m.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      const align = (dx / d) * dir.x + (dy / d) * dir.y;
      const score = align * 2 - d / 700;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (best) this.passToPlayer(player, best);
  }

  onUIAction(action, value) {
    this.audio.unlock();
    this.audio.click();
    if (action === 'difficulty') {
      this.difficulty = value;
      this.ui.setDifficulty(value, DIFFICULTY[value].label);
    } else if (action === 'start') {
      this.startMatch();
    } else if (action === 'resume') {
      this.togglePause();
    } else if (action === 'restart') {
      this.startMatch();
    } else if (action === 'quit-to-title') {
      this.quitToTitle();
    }
  }

  startMatch() {
    this.match.startMatch();
    this.resetPositions();
    this.ui.hideOverlays();
    this.ui.setScore(0, 0);
    this.ui.setClock(this.match.formatClock());
    this.ui.feed.innerHTML = '';
    this.syncFeed();
    const kickoffForward = this.players.find((p) => p.teamId === 'garuda' && p.role === 'FW');
    this.ball.owner = kickoffForward;
    this.setControlled(kickoffForward);
    this.audio.whistle(1);
  }

  quitToTitle() {
    this.match.reset();
    this.resetPositions();
    this.setControlled(null);
    this.ui.showTitle();
    this.ui.setScore(0, 0);
    this.ui.setClock('03:00');
    this.ui.setStamina(1);
    this.ui.feed.innerHTML = '';
  }

  togglePause() {
    if (this.match.phase === 'play') {
      this.match.phase = 'paused';
      this.ui.showPause();
    } else if (this.match.phase === 'paused') {
      this.match.phase = 'play';
      this.ui.hidePause();
    }
  }

  syncFeed() {
    for (const e of [...this.match.events].reverse()) this.ui.addFeed(e.clock, e.text);
  }

  // ------------------------------------------------------------- update

  update(dt, now) {
    if (this.match.phase === 'paused') {
      if (this.input.wasPressed('p', 'escape')) this.togglePause();
      return;
    }
    if (this.match.phase === 'goal') {
      this.match.goalTimer -= dt;
      this.updateConfetti(dt);
      this.crowd.update(dt, this.ball.x);
      if (this.match.goalTimer <= 0) this.afterGoalKickoff();
      return;
    }
    if (this.match.phase === 'fulltime') {
      this.crowd.update(dt, this.ball.x);
      if (this.input.wasPressed('r', 'enter')) this.startMatch();
      return;
    }
    if (this.match.phase !== 'play') return; // title screen: the pitch idles
    this.updatePlay(dt, now);
    this.crowd.update(dt, this.ball.x);
    if (this.match.update(dt)) {
      // Full time.
      this.audio.whistle(3);
      this.ui.showFulltime(this.match.result(), this.match.scoreLine(), this.match.stats);
      this.match.addEvent(`Full time — Garuda ${this.match.scoreLine()} Visitors.`);
      this.syncFeed();
    }
  }

  updatePlay(dt, now) {
    const p = this.controlled;
    // --- human control -------------------------------------------------
    if (p) {
      const move = this.input.moveVector();
      const sprint = this.input.sprinting();
      const charging = this.input.down(' ') && this.ball.owner === p;
      const speedFactor = charging ? 0.55 : 1;
      if (charging) this.shotCharge = Math.min(1, (this.shotCharge ?? 0) + dt / PLAYER_TUNING.shotChargeSeconds);
      p.moveVector(move.x * speedFactor, move.y * speedFactor, sprint, dt);
      if (this.input.wasPressed('x')) {
        if (this.ball.owner === p) this.passToBest(p);
      }
      if (this.input.wasPressed('c')) {
        const next = this.nearestGarudaToBall();
        if (next) this.setControlled(next);
      }
      // Release of the shot button fires the shot; losing the ball cancels it.
      if (!this.input.down(' ') && this.shotCharge !== null) {
        if (this.ball.owner === p && this.shotCharge > 0.05) {
          const goalY = PITCH.height / 2;
          const aimY = goalY + move.y * 110 + (Math.random() - 0.5) * 26;
          this.shootBall(p, PITCH.width, aimY, this.shotCharge);
        }
        this.shotCharge = null;
      }
      if (this.ball.owner !== p) this.shotCharge = null;
      // Mouse: with the ball, click shoots at the point; without it, click
      // passes to the teammate nearest the point.
      for (const click of this.input.takeClicks()) {
        const px = click.x - PITCH.x;
        const py = click.y - PITCH.y;
        if (px < -20 || px > PITCH.width + 20 || py < -20 || py > PITCH.height + 20) continue;
        if (this.ball.owner === p) {
          this.shootBall(p, px, py, 0.8);
        } else {
          const mates = this.players.filter((q) => q.teamId === 'garuda' && q !== p && q.role !== 'GK');
          const target = mates.sort((a, b) => a.distanceTo(px, py) - b.distanceTo(px, py))[0];
          if (target && p.distanceTo(target.x, target.y) < 560) this.passToPlayer(p, target);
        }
      }
      this.ui.setStamina(p.stamina / PLAYER_TUNING.staminaMax);
    }
    if (this.input.wasPressed('p', 'escape')) this.togglePause();
    if (this.input.wasPressed('m')) {
      this.audio.setMuted(!this.audio.muted);
      this.match.addEvent(this.audio.muted ? 'Sound off (M to turn back on).' : 'Sound on.');
      this.ui.addFeed(this.match.formatClock(), this.match.events[0].text);
    }
    // --- AI, movement, ball -------------------------------------------
    runTeamAI(this, dt, now);
    for (const player of this.players) player.integrate(dt);
    if (this.ball.owner) this.ball.stickTo(this.ball.owner);
    else this.ball.update(dt);
    this.handleSteals(now);
    this.handleTraps(now);
    this.handlePlayerBallBounce();
    const crossed = this.ball.crossedGoalLine();
    if (crossed) this.onGoal(crossed);
  }

  handleSteals(now) {
    const owner = this.ball.owner;
    if (!owner || this.ball.z > 30) return;
    const diff = DIFFICULTY[this.difficulty];
    for (const foe of this.players) {
      if (foe.teamId === owner.teamId) continue;
      if (now < foe.stealCooldownUntil) continue;
      if (foe.distanceTo(owner.x, owner.y) > PLAYER_TUNING.tackleRange + 4) continue;
      const rate = foe.isControlled ? 1.8 : diff.stealPerSecond;
      if (Math.random() < rate * 0.016) {
        this.ball.owner = foe;
        this.ball.stickTo(foe);
        foe.stealCooldownUntil = now + 0.7;
        owner.stealCooldownUntil = now + 0.7;
        this.match.registerTackle(foe.teamId);
        this.audio.kick(0.3);
        if (foe.teamId === 'garuda') this.setControlled(foe);
        else if (owner.isControlled) {
          const next = this.nearestGarudaToBall();
          if (next) this.setControlled(next);
        }
        return;
      }
    }
  }

  handleTraps(now) {
    const ball = this.ball;
    if (ball.owner || now < ball.immuneUntil || ball.z > 45) return;
    // Goalkeepers smother anything they can reach, even a driven shot.
    for (const gk of this.players.filter((p) => p.role === 'GK')) {
      if (gk.distanceTo(ball.x, ball.y) < 36 && ball.speed < 820) {
        ball.owner = gk;
        ball.stickTo(gk);
        gk.holdUntil = 0;
        this.audio.click();
        return;
      }
    }
    const receiver = ball.intendedReceiver;
    const candidates = this.players.filter((p) => p.role !== 'GK');
    let best = null;
    let bestD = Infinity;
    for (const p of candidates) {
      const d = p.distanceTo(ball.x, ball.y);
      const limit = p === receiver ? 42 : PLAYER_TUNING.trapRange;
      const speedLimit = p === receiver ? 800 : BALL_TUNING.trapSpeed;
      if (d < limit && ball.speed < speedLimit && d < bestD) {
        best = p;
        bestD = d;
      }
    }
    if (best) {
      ball.owner = best;
      ball.stickTo(best);
      ball.intendedReceiver = null;
      this.audio.click();
      if (best.teamId === 'garuda') this.setControlled(best);
    }
  }

  // A fast ball that nobody traps still cannot pass through a player.
  handlePlayerBallBounce() {
    const ball = this.ball;
    if (ball.owner || ball.speed < BALL_TUNING.trapSpeed) return;
    for (const p of this.players) {
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_TUNING.radius + BALL_TUNING.radius;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = p.x + nx * min;
        ball.y = p.y + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 1.6 * dot * nx;
          ball.vy -= 1.6 * dot * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
          this.audio.bounce();
        }
      }
    }
  }

  onGoal(concededGoal) {
    const scoringTeam = concededGoal === 'visitors' ? 'garuda' : 'visitors';
    this.match.goal(scoringTeam);
    this.crowd.erupt();
    this.audio.cheer();
    this.audio.goalHorn();
    this.audio.whistle(1);
    this.ui.setScore(this.match.score.garuda, this.match.score.visitors);
    this.ui.showGoalBanner(TEAMS[scoringTeam].name, this.match.scoreLine());
    this.ui.addFeed(this.match.events[0].clock, this.match.events[0].text);
    const goalCanvasX = PITCH.x + (scoringTeam === 'garuda' ? PITCH.width : 0);
    this.spawnConfetti(goalCanvasX, PITCH.y + PITCH.height / 2);
    // The ball rests in the net while the crowd celebrates.
    this.ball.owner = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.x = scoringTeam === 'garuda' ? PITCH.width + 16 : -16;
    this.ball.y = PITCH.height / 2;
  }

  afterGoalKickoff() {
    this.ui.hideGoalBanner();
    const concedingTeam = this.match.lastScorer === 'garuda' ? 'visitors' : 'garuda';
    this.resetPositions();
    const forward = this.players.find((p) => p.teamId === concedingTeam && p.role === 'FW');
    this.ball.owner = forward;
    if (concedingTeam === 'garuda') this.setControlled(forward);
    else this.setControlled(this.nearestGarudaToBall());
    this.match.phase = 'play';
    this.audio.whistle(1);
  }

  spawnConfetti(x, y) {
    const rng = mulberry32((Math.random() * 1e9) | 0);
    for (let i = 0; i < 110; i++) {
      this.confetti.push({
        x: x + range(rng, -30, 30),
        y: y + range(rng, -40, 40),
        vx: range(rng, -260, 260),
        vy: range(rng, -320, -40),
        rot: range(rng, 0, Math.PI * 2),
        vr: range(rng, -9, 9),
        color: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
        size: range(rng, 4, 8),
        life: range(rng, 1.6, 2.6),
      });
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < PITCH.canvasHeight + 20);
  }

  // ------------------------------------------------------------- render

  render(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, PITCH.canvasWidth, PITCH.canvasHeight);
    this.crowd.draw(ctx, now);
    drawPitch(ctx);
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) p.draw(ctx, PITCH.x, PITCH.y, now);
    this.ball.draw(ctx, PITCH.x, PITCH.y);
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    // Shot-charge bar above the controlled player while aiming.
    if (this.shotCharge !== null && this.controlled && this.ball.owner === this.controlled) {
      const cx = PITCH.x + this.controlled.x;
      const cy = PITCH.y + this.controlled.y - 52;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(cx - 26, cy - 5, 52, 10);
      ctx.fillStyle = this.shotCharge > 0.66 ? '#ff5a5a' : this.shotCharge > 0.33 ? '#ffd34d' : '#7ee081';
      ctx.fillRect(cx - 24, cy - 3, 48 * this.shotCharge, 6);
    }
    // Kick-off hint on the title screen, drawn over the pitch.
    if (this.match.phase === 'title') {
      ctx.fillStyle = 'rgba(10,14,20,0.35)';
      ctx.fillRect(PITCH.x, PITCH.y + PITCH.height / 2 - 34, PITCH.width, 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GARUDA  vs  VISITORS', PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2 - 12);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = '#ffd34d';
      ctx.fillText('Pick a difficulty, then press START — first whistle in 3 minutes of football.', PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2 + 14);
    }
  }

  // ------------------------------------------------------------- screenshots
  //
  // ?shot=start|play|goal|end freezes a deterministic scene so the screenshots
  // are real renders of this game's own code, taken the same way every time.

  setupShot(mode) {
    this.frozen = true;
    const rng = mulberry32(20261207);
    this.resetPositions();
    const garuda = this.players.filter((p) => p.teamId === 'garuda');
    const visitors = this.players.filter((p) => p.teamId === 'visitors');
    const forward = garuda.find((p) => p.role === 'FW');
    if (mode === 'start') {
      this.match.reset();
      this.ball.owner = forward;
      this.setControlled(forward);
      this.ui.showTitle();
      this.ui.setScore(0, 0);
      this.ui.setClock('03:00');
    } else if (mode === 'play') {
      this.match.reset();
      this.match.phase = 'play';
      this.match.score = { garuda: 1, visitors: 0 };
      this.match.remaining = 72;
      // A mid-attack snapshot: Garuda's No. 9 driving at the box, the ball
      // loose a step ahead, defenders closing, keeper set.
      forward.x = 788;
      forward.y = 318;
      this.ball.x = 824;
      this.ball.y = 302;
      this.ball.vx = 130;
      this.ball.vy = -30;
      this.setControlled(forward);
      const spots = [
        [55, 340], [330, 470], [520, 330], [905, 250],
      ];
      garuda.filter((p) => p !== forward).forEach((p, i) => {
        p.x = spots[i][0];
        p.y = spots[i][1];
      });
      const vspots = [[1010, 340], [960, 210], [860, 300], [940, 450], [700, 150]];
      visitors.forEach((p, i) => {
        p.x = vspots[i][0];
        p.y = vspots[i][1];
      });
      this.crowd.excitement = 0.3;
      this.ui.hideOverlays();
      this.ui.setScore(1, 0);
      this.ui.setClock('01:12');
      this.ui.addFeed('02:31', 'Big chance! Garuda No. 9 hits the post.');
      this.ui.addFeed('01:48', 'GOAL! GARUDA score — 1–0.');
    } else if (mode === 'goal') {
      this.match.reset();
      this.match.phase = 'goal';
      this.match.score = { garuda: 2, visitors: 1 };
      this.match.remaining = 41;
      this.ball.x = PITCH.width + 16;
      this.ball.y = PITCH.height / 2 + 8;
      forward.x = 930;
      forward.y = 300;
      this.setControlled(forward);
      const celebrate = [[860, 230], [880, 420], [990, 250], [1000, 430]];
      garuda.filter((p) => p !== forward).forEach((p, i) => {
        p.x = celebrate[i][0] + range(rng, -15, 15);
        p.y = celebrate[i][1] + range(rng, -15, 15);
      });
      const vGoal = [[1010, 340], [760, 210], [700, 470], [820, 120], [640, 560]];
      visitors.forEach((p, i) => {
        p.x = vGoal[i][0] + range(rng, -20, 20);
        p.y = vGoal[i][1] + range(rng, -20, 20);
      });
      this.crowd.erupt();
      for (let i = 0; i < 110; i++) {
        this.confetti.push({
          x: PITCH.x + PITCH.width + range(rng, -260, 40),
          y: PITCH.y + PITCH.height / 2 + range(rng, -190, 190),
          vx: 0,
          vy: 0,
          rot: range(rng, 0, Math.PI * 2),
          vr: 0,
          color: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
          size: range(rng, 4, 8),
          life: 2,
        });
      }
      this.ui.hideOverlays();
      this.ui.setScore(2, 1);
      this.ui.setClock('00:41');
      this.ui.showGoalBanner('GARUDA', '2 – 1');
      this.ui.addFeed('00:41', 'GOAL! GARUDA score — 2–1.');
    } else if (mode === 'end') {
      this.match.reset();
      this.match.phase = 'fulltime';
      this.match.score = { garuda: 3, visitors: 2 };
      this.match.remaining = 0;
      this.match.stats = {
        garuda: { shots: 11, passes: 38, tackles: 14 },
        visitors: { shots: 7, passes: 29, tackles: 11 },
      };
      this.setControlled(forward);
      this.ui.hideOverlays();
      this.ui.setScore(3, 2);
      this.ui.setClock('00:00');
      this.ui.showFulltime('win', '3 – 2', this.match.stats);
    }
  }
}
