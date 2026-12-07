// Zero-G Kickoff — main.js: the game loop and the match state machine.
// One clear job: own the loop, the phases (title, play, goal, full time), the
// human player's kicks, and the wiring between input, AI, physics and render.
// The match itself lives in world.js; the thinking lives in ai.js.

import { CANVAS_H, CANVAS_W, GOAL_CELEBRATION_SECONDS, KICKOFF_PAUSE_SECONDS, PITCH } from './config.js';
import {
  ballCarrier, celebrateGoal, checkGoal, createMatch, passBall, resetKickoff,
  shootAtGoal, stepBall, stepClock, stepConfetti, stepTimers, trapBall,
} from './world.js';
import { movePlayerToward } from './world.js';
import { choosePassTarget, pickControlled, updateAi } from './ai.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawFrame } from './render.js';
import { applyShot, shotFromUrl, stepFrozenFrame } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();
const state = createMatch(20261207);
let controlled = pickControlled(state);
let paused = false;
let time = 0;
let kickoffTimer = 0;
let frozenShot = null;

// A staged screenshot pose freezes the match and only animates the cosmetics.
const shot = shotFromUrl();
if (shot) {
  frozenShot = applyShot(state, shot);
  if (frozenShot) {
    state.phase = frozenShot === 'start' ? 'play' : state.phase;
    controlled = pickControlled(state);
  }
}

function startMatch() {
  const fresh = createMatch(20261207);
  Object.assign(state, fresh);
  state.phase = 'play';
  state.phaseTimer = 0;
  controlled = pickControlled(state);
  audio.unlock();
  audio.whistle(false);
}

function humanKick() {
  const carrier = ballCarrier(state);
  if (carrier !== controlled || controlled.kickTimer > 0) return;
  if (input.shootPressed()) {
    shootAtGoal(state, controlled);
    audio.kick();
    return;
  }
  if (input.passPressed()) {
    const target = choosePassTarget(state, controlled);
    if (target) {
      passBall(state, controlled, target);
      audio.pass();
    }
  }
}

function humanMove(dt) {
  const mv = input.moveVector();
  if (mv.x === 0 && mv.y === 0) {
    // No input: coast to a stop, facing the ball.
    controlled.vx *= Math.max(0, 1 - 8 * dt);
    controlled.vy *= Math.max(0, 1 - 8 * dt);
    const b = state.ball;
    controlled.facing = Math.atan2(b.y - controlled.y, b.x - controlled.x);
    controlled.x += controlled.vx * dt;
    controlled.y += controlled.vy * dt;
    return;
  }
  // Steer toward the pressed direction, sprinting on Shift.
  movePlayerToward(controlled, controlled.x + mv.x * 60, controlled.y + mv.y * 60, dt, mv.sprint);
}

function stepPlay(dt) {
  // The human's player is re-picked when the ball changes hands.
  const next = pickControlled(state);
  if (next !== controlled) controlled = next;

  humanMove(dt);
  humanKick();
  const decided = updateAi(state, dt, controlled);
  if (decided.pass) audio.pass();
  if (decided.shot) audio.kick();

  // The controlled player traps a loose ball at their feet.
  trapBall(state, controlled);
  stepBall(state, dt);
  stepConfetti(state, dt);
  stepTimers(state, dt);
  stepClock(state, dt);

  const scorer = checkGoal(state);
  if (scorer !== -1) {
    celebrateGoal(state, scorer);
    audio.goalHorn();
    audio.startCheer();
  }
  if (state.phase === 'fulltime') {
    audio.whistle(true);
    audio.stopCheer();
  }
}

function update(dt) {
  time += dt;
  if (input.mutePressed()) audio.toggleMute();
  if (input.pausePressed() && state.phase === 'play') paused = !paused;

  if (state.phase === 'title') {
    if (input.startPressed() || input.mouseClicked()) startMatch();
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.startPressed()) startMatch();
    if (input.wasPressed('r')) startMatch();
    return;
  }
  if (state.phase === 'goal') {
    state.phaseTimer -= dt;
    stepConfetti(state, dt);
    stepTimers(state, dt);
    if (state.phaseTimer <= 0) {
      state.phase = 'play';
      kickoffTimer = KICKOFF_PAUSE_SECONDS;
      resetKickoff(state, state.lastScorer);
      audio.stopCheer();
      audio.whistle(false);
    }
    return;
  }
  if (paused) return;
  if (kickoffTimer > 0) {
    kickoffTimer -= dt;
    stepBall(state, dt);
    return;
  }
  stepPlay(dt);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (frozenShot) {
    // Staged screenshots: the pose never advances, only the sparkle does.
    stepFrozenFrame(state, dt);
    time += dt;
  } else {
    update(dt);
  }
  drawFrame(ctx, state, controlled, time, paused);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Keep the page title in step with the score, for the tab and the screenshot.
setInterval(() => {
  document.title = `Zero-G Kickoff — ${state.score[0]}:${state.score[1]}`;
}, 1000);

requestAnimationFrame(frame);
