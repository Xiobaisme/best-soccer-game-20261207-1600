// Garuda Strikers — everything drawn in the DOM around the canvas:
// scoreboard, clock, stamina, event feed and the menu overlays.
// One job: keep the page chrome in sync with the match.

export class UI {
  constructor(onAction) {
    this.onAction = onAction; // (action, value) => void, handled by the Game
    this.scoreGaruda = document.getElementById('score-garuda');
    this.scoreVisitors = document.getElementById('score-visitors');
    this.clock = document.getElementById('match-clock');
    this.staminaFill = document.getElementById('stamina-fill');
    this.staminaLabel = document.getElementById('stamina-label');
    this.feed = document.getElementById('feed');
    this.goalBanner = document.getElementById('goal-banner');
    this.goalBannerText = document.getElementById('goal-banner-text');
    this.goalBannerSub = document.getElementById('goal-banner-sub');
    this.titleOverlay = document.getElementById('overlay-title');
    this.pauseOverlay = document.getElementById('overlay-pause');
    this.fulltimeOverlay = document.getElementById('overlay-fulltime');
    this.fulltimeTitle = document.getElementById('fulltime-title');
    this.fulltimeScore = document.getElementById('fulltime-score');
    this.fulltimeStats = document.getElementById('fulltime-stats');
    this.difficultyLabel = document.getElementById('difficulty-label');
    this.hint = document.getElementById('hint');
    this._wireButtons();
  }

  _wireButtons() {
    const click = (id, action, value) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => this.onAction(action, value));
    };
    click('btn-start', 'start');
    click('btn-resume', 'resume');
    click('btn-restart-pause', 'restart');
    click('btn-quit-title', 'quit-to-title');
    click('btn-again', 'restart');
    click('btn-title-after', 'quit-to-title');
    for (const level of ['amateur', 'pro', 'legend']) {
      click(`btn-diff-${level}`, 'difficulty', level);
    }
  }

  setDifficulty(level, label) {
    this.difficultyLabel.textContent = label;
    for (const l of ['amateur', 'pro', 'legend']) {
      document.getElementById(`btn-diff-${l}`).classList.toggle('selected', l === level);
    }
  }

  setScore(garuda, visitors) {
    this.scoreGaruda.textContent = String(garuda);
    this.scoreVisitors.textContent = String(visitors);
  }

  setClock(text) {
    this.clock.textContent = text;
  }

  setStamina(fraction) {
    const pct = Math.round(fraction * 100);
    this.staminaFill.style.width = `${pct}%`;
    this.staminaFill.classList.toggle('low', fraction < 0.25);
    this.staminaLabel.textContent = `STAMINA ${pct}%`;
  }

  addFeed(clock, text) {
    const li = document.createElement('li');
    const time = document.createElement('span');
    time.className = 'feed-time';
    time.textContent = clock;
    li.appendChild(time);
    li.appendChild(document.createTextNode(text));
    this.feed.prepend(li);
    while (this.feed.children.length > 4) this.feed.removeChild(this.feed.lastChild);
  }

  showGoalBanner(teamName, scoreLine) {
    this.goalBannerText.textContent = 'GOAL!';
    this.goalBannerSub.textContent = `${teamName} — ${scoreLine}`;
    this.goalBanner.classList.add('visible');
  }

  hideGoalBanner() {
    this.goalBanner.classList.remove('visible');
  }

  showTitle() {
    this.titleOverlay.classList.add('visible');
    this.pauseOverlay.classList.remove('visible');
    this.fulltimeOverlay.classList.remove('visible');
    this.hideGoalBanner();
    this.hint.textContent = 'WASD / Arrows move · SHIFT sprint · X pass · SPACE hold to shoot · Click shoot / pass · C switch player';
  }

  showPause() {
    this.pauseOverlay.classList.add('visible');
  }

  hidePause() {
    this.pauseOverlay.classList.remove('visible');
  }

  showFulltime(result, scoreLine, stats) {
    const titles = {
      win: 'GARUDA WIN!',
      draw: 'IT\'S A DRAW',
      lose: 'VISITORS WIN',
    };
    this.fulltimeTitle.textContent = titles[result] ?? 'FULL TIME';
    this.fulltimeTitle.className = `result-${result}`;
    this.fulltimeScore.textContent = `GARUDA ${scoreLine} VISITORS`;
    const g = stats.garuda;
    const v = stats.visitors;
    this.fulltimeStats.innerHTML = '';
    const rows = [
      ['Shots', g.shots, v.shots],
      ['Passes', g.passes, v.passes],
      ['Tackles', g.tackles, v.tackles],
    ];
    for (const [label, a, b] of rows) {
      const tr = document.createElement('tr');
      for (const cell of [label, String(a), String(b)]) {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      }
      this.fulltimeStats.appendChild(tr);
    }
    this.fulltimeOverlay.classList.add('visible');
    this.hideGoalBanner();
  }

  hideOverlays() {
    this.titleOverlay.classList.remove('visible');
    this.pauseOverlay.classList.remove('visible');
    this.fulltimeOverlay.classList.remove('visible');
  }
}
