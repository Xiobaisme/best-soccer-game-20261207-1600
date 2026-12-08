# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Xiobaisme/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Xiobaisme/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Garuda Strikers — a 3-minute football match in the browser. You are Garuda's No. 9: dribble, pass and shoot past the Visitors before the clock runs out, while a stadium in red roars you on.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/ in desktop Chrome. No build step, no network requests: the whole game is static files under `game/`.

## How to play

- **WASD / arrow keys** — move
- **Shift** — sprint (drains stamina, shown bottom-left)
- **X** — pass to the best teammate in the direction you are facing
- **Space** — hold to charge a shot, release to shoot (aim up/down with W/S)
- **Click** — shoot at the clicked point, or pass toward it when you don't have the ball
- **C** — switch to the teammate nearest the ball
- **P** — pause · **M** — mute · **R** — restart at full time

Three difficulties (Amateur / Pro / Legend) change the AI's speed, reactions, shooting error and pressing. A match lasts 3 minutes; goals bring a celebration with confetti, a horn and a roaring crowd, and full time shows the result with shots, passes and tackles.

## Layout

- `game/index.html` — the page: canvas, scoreboard, feed and menus
- `game/css/style.css` — all page styling
- `game/js/main.js` — game loop, rules, control switching, screenshot scenes
- `game/js/config.js` — tuning numbers and team definitions
- `game/js/players.js` — players and the team AI (pressing, support runs, keeper)
- `game/js/ball.js` — ball physics: bounce, posts, rising shots, goals
- `game/js/pitch.js` — the marked pitch, goals and nets
- `game/js/crowd.js` — the crowd that watches the ball and erupts on goals
- `game/js/match.js` — score, clock, events and statistics
- `game/js/audio.js` — every sound synthesised with WebAudio, no audio files
- `game/js/input.js` — keyboard and mouse
- `game/js/random.js` — seeded RNG for reproducible scenes
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of this game's own code (`?shot=start|play|goal|end`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=bright-otter-19&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
