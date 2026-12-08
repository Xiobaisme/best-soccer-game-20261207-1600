// Garuda Strikers — the match itself: score, clock, events and statistics.
// One job: know the state of the match and what has happened in it.

import { MATCH } from './config.js';

export class Match {
  constructor() {
    this.reset();
  }

  reset() {
    this.phase = 'title'; // title | play | goal | fulltime | paused
    this.previousPhase = 'play';
    this.score = { garuda: 0, visitors: 0 };
    this.remaining = MATCH.lengthSeconds;
    this.goalTimer = 0;
    this.lastScorer = null;
    this.events = [];
    this.stats = {
      garuda: { shots: 0, passes: 0, tackles: 0 },
      visitors: { shots: 0, passes: 0, tackles: 0 },
    };
  }

  startMatch() {
    this.reset();
    this.phase = 'play';
    this.addEvent('Kick-off! Garuda get us under way.');
  }

  addEvent(text) {
    const clock = this.formatClock();
    this.events.unshift({ clock, text });
    if (this.events.length > 4) this.events.length = 4;
  }

  goal(teamId) {
    this.score[teamId] += 1;
    this.lastScorer = teamId;
    const name = teamId === 'garuda' ? 'GARUDA' : 'VISITORS';
    this.addEvent(`GOAL! ${name} score — ${this.score.garuda}–${this.score.visitors}.`);
    this.phase = 'goal';
    this.goalTimer = MATCH.goalCelebrationSeconds;
  }

  registerShot(teamId) {
    this.stats[teamId].shots += 1;
  }

  registerPass(teamId) {
    this.stats[teamId].passes += 1;
  }

  registerTackle(teamId) {
    this.stats[teamId].tackles += 1;
  }

  // The clock only runs while the ball is in play.
  update(dt) {
    if (this.phase !== 'play') return false;
    this.remaining -= dt;
    if (this.remaining <= 0) {
      this.remaining = 0;
      this.phase = 'fulltime';
      return true; // full time reached
    }
    return false;
  }

  result() {
    if (this.score.garuda > this.score.visitors) return 'win';
    if (this.score.garuda < this.score.visitors) return 'lose';
    return 'draw';
  }

  formatClock() {
    const total = Math.max(0, Math.ceil(this.remaining));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  scoreLine() {
    return `${this.score.garuda} – ${this.score.visitors}`;
  }
}
