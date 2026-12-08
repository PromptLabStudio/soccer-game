[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/PromptLabStudio/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/PromptLabStudio/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Soccer Night — a 2.5D local duel

An entry for [make.fun's best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

One keyboard, two players, two minutes under the floodlights. RED vs BLU,
3-a-side with AI teammates and goalkeepers, on a low-angle 2.5D pitch where
shots visibly rise over the keeper. Pass, press, shoot — first to lead when
the whistle blows takes the night.

## How to play

```sh
node serve.ts
# open http://localhost:8080
```

- **P1 (RED)** — WASD move · **Q** shoot · **E** pass · **Shift** sprint
- **P2 (BLU)** — Arrows move · **,** pass · **.** shoot · **/** sprint
- **Enter** kick off · **P** pause · **R** rematch · **M** mute

Stamina drains while sprinting and comes back when you ease off. The AI
outfielder supports your runs and presses the carrier; the keeper tracks the
ball and rushes loose balls near the line. Shots rise — a high ball sails
over a standing challenge.

## Layout

- `game/index.html` — the page, one 1280×800 canvas
- `game/src/pitch.js` — field geometry and the 2.5D projection
- `game/src/input.js` — keyboard state for two local players
- `game/src/sim.js` — players, ball, AI teammates, rules, match clock
- `game/src/render.js` — stadium, pitch, players, ball, HUD, screens
- `game/src/audio.js` — WebAudio synth, no audio files
- `game/src/staging.js` — deterministic `?shot=` presets for screenshots
- `game/src/main.js` — bootstrap and game loop
- `main.ts` — hands game/ and screenshots/ in, writes dossier.json
