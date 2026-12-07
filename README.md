# Zero-G Kickoff — Anti-Grav Soccer

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/aslfahim/soccer-game-wibumetal/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/aslfahim/soccer-game-wibumetal/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**Zero-G Kickoff** is an original 5-a-side anti-grav soccer game for the
[make.fun "Make the best soccer game" bounty](https://make.fun/c/best-soccer-game-20261207-1600).
The ball floats in low gravity, energy shields keep it in play instead of walls,
and glowing **BOOST** pads launch it sky-high. Two original teams — **NEBULA**
(cyan) vs **PULSAR** (magenta) — play a 3:00 match under the neon lights, and
the crowd along the touchlines erupts every time the ball crosses the line.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts --port 8080
# then open http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move your player (the ringed NEBULA player nearest the ball) |
| Z | Pass to the best open teammate |
| X | Shoot at goal — shots rise in the low gravity |
| Shift | Sprint (drains stamina; an exhausted player must recover) |
| P | Pause |
| M | Mute |
| Enter | Kick off / play again |
| R | Restart at full time |

## What is in the game

- **A complete soccer game:** a marked neon pitch (halfway line, centre circle,
  penalty boxes and arcs, corner arcs), two goals with nets, two 5-a-side teams
  in distinct kits with shirt numbers, a floating ball with a shadow and a
  motion trail, a scoreboard and a 3:00 clock, and a match that ends at full
  time with a result screen and a restart.
- **Fun and depth:** real passing to the best open teammate, AI pressing that
  hunts the carrier, shooting from range, tackles that steal the ball, and
  stamina that makes sprinting a choice rather than a default. Boost pads
  reward shaping a move through the middle.
- **Feel and polish:** passes travel with a lift, shots rise and arc, the ball
  bounces softly off the energy shields, and a goal brings a banner, confetti,
  a horn and a cheering crowd that jumps in the stands.
- **Original art and sound:** everything is drawn in code on one canvas and
  every sound is synthesized with WebAudio — no images, no audio files, no
  network requests, no libraries, no copied names or kits.

## Structure

| File | Job |
| --- | --- |
| `game/src/config.js` | Constants, teams, pitch geometry, boost pads |
| `game/src/world.js` | Match state, low-gravity ball physics, shields, goals |
| `game/src/ai.js` | Positioning, pressing, passing and shooting decisions |
| `game/src/input.js` | Keyboard and mouse |
| `game/src/render.js` | Canvas drawing: pitch, crowd, players, ball, scoreboard |
| `game/src/audio.js` | Synthesized WebAudio sound effects |
| `game/src/shots.js` | Staged scenes for the entry's screenshots (`?shot=`) |
| `game/src/main.js` | Game loop and match state machine |
| `main.ts` | Hands the entry in: copies `game/` + `screenshots/`, writes `dossier.json` |
| `serve.ts` | Tiny static server for local play |

## Screenshots

`1-cover.jpg` is the cover: a live mid-match pass, the full pitch, both goals, both teams,
the ball with its trail, the scoreboard and the clock. `2-pass.jpg` shows a pass travelling
between NEBULA players mid-match at 1:24. `3-goal.jpg` shows a goal celebration —
banner, confetti and a cheering crowd. They are real renders of this game's
own code in headless Chromium, staged with `?shot=` parameters (see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).
