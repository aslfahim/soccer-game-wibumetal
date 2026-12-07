// Zero-G Kickoff — shots.js: staged scenes for the entry's screenshots.
// One clear job: given a ?shot= name, put a fresh match into a fixed, readable
// pose — kickoff, live play, a goal celebration, or full time — and freeze it
// there so a headless screenshot is the same every run. Real gameplay never
// calls this; it only runs when the page is opened with a shot parameter.

import { GOAL, PITCH, TEAMS } from './config.js';
import {
  celebrateGoal, createMatch, resetKickoff, stepBall, stepConfetti,
} from './world.js';

function placePlayersForPlay(state) {
  // Spread both teams into a mid-match shape around a loose ball.
  const spots = [
    [0.42, 0.3], [0.4, 0.72], [0.55, 0.5], [0.62, 0.24], [0.6, 0.68],
    [0.5, 0.32], [0.52, 0.7], [0.44, 0.48], [0.38, 0.55], [0.34, 0.42],
  ];
  state.players.forEach((p, i) => {
    const [fx, fy] = spots[i];
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + fy * PITCH.h;
    p.vx = 0;
    p.vy = 0;
  });
}

export function applyShot(state, shot) {
  if (shot === 'cover') {
    // The cover: a live mid-match moment with the full checklist readable at a
    // glance — spread teams, a pass travelling with its trail, 0-0, 2:47 left.
    state.phase = 'play';
    state.clock = 167; // 2:47 left
    state.score = [0, 0];
    // Explicit spread: the pass happens on the right side, clear of the
    // centre pad, with both defences holding their shape.
    const coverSpots = [
      [0.06, 0.5], [0.3, 0.28], [0.3, 0.72], [0.52, 0.68], [0.8, 0.32],
      [0.94, 0.5], [0.74, 0.3], [0.74, 0.72], [0.62, 0.45], [0.58, 0.58],
    ];
    state.players.forEach((p, i) => {
      const [fx, fy] = coverSpots[i];
      p.x = PITCH.x + fx * PITCH.w;
      p.y = PITCH.y + fy * PITCH.h;
      p.vx = 0;
      p.vy = 0;
    });
    const passer = state.players.find((p) => p.team === 0 && p.role === 'MF');
    const receiver = state.players.find((p) => p.team === 0 && p.role === 'FW');
    state.ball.x = passer.x + 110;
    state.ball.y = passer.y - 70;
    state.ball.z = 48;
    state.ball.vx = 430;
    state.ball.vy = -260;
    state.ball.vz = 70;
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      state.ball.trail.push({
        x: passer.x + 110 * t,
        y: passer.y - 70 * t,
        z: 20 + 34 * t,
      });
    }
    passer.stamina = 64;
    receiver.stamina = 91;
    return 'cover';
  }
  if (shot === 'start') {
    state.phase = 'play';
    state.clock = 180;
    resetKickoff(state, -1);
    state.players.forEach((p) => { p.hasBall = false; });
    const fw = state.players.find((p) => p.team === 0 && p.role === 'FW');
    fw.hasBall = true;
    return 'start';
  }
  if (shot === 'play') {
    state.phase = 'play';
    state.clock = 84; // 1:24 left, score 1-0 to NEBULA
    state.score = [1, 0];
    placePlayersForPlay(state);
    // The ball is travelling between two NEBULA players: a pass in flight.
    const passer = state.players.find((p) => p.team === 0 && p.role === 'MF');
    const receiver = state.players.find((p) => p.team === 0 && p.role === 'FW');
    state.ball.x = passer.x + 60;
    state.ball.y = passer.y - 10;
    state.ball.z = 42;
    state.ball.vx = 420;
    state.ball.vy = -60;
    state.ball.vz = 60;
    // A visible arc behind the ball.
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      state.ball.trail.push({
        x: passer.x + 60 * t,
        y: passer.y - 10 * t,
        z: 20 + 30 * t,
      });
    }
    // Stamina tells the story: the carrier just sprinted.
    passer.stamina = 42;
    receiver.stamina = 78;
    return 'play';
  }
  if (shot === 'goal') {
    state.phase = 'goal';
    state.phaseTimer = 2.2;
    state.clock = 61; // 1:01 left, NEBULA just made it 2-0
    state.score = [2, 0];
    state.lastScorer = 0;
    state.goalFlash = 0.9;
    state.crowdExcite = 1;
    placePlayersForPlay(state);
    // The ball is in the back of the PULSAR net; NEBULA players rush to celebrate.
    state.ball.x = PITCH.x + PITCH.w + GOAL.depth - 8;
    state.ball.y = PITCH.y + PITCH.h / 2 + 12;
    state.ball.z = 30;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    const scorer = state.players.find((p) => p.team === 0 && p.role === 'FW');
    scorer.x = PITCH.x + PITCH.w - 130;
    scorer.y = PITCH.y + PITCH.h / 2 + 20;
    const gk = state.players.find((p) => p.team === 1 && p.role === 'GK');
    gk.x = PITCH.x + PITCH.w - 60;
    gk.y = PITCH.y + PITCH.h / 2 - 90;
    celebrateGoal(state, 0);
    state.score = [2, 0]; // celebrateGoal adds one; keep the staged 2-0
    state.phase = 'goal';
    state.phaseTimer = 2.2;
    // Let the confetti fall a little so the frame is full of it.
    for (let i = 0; i < 24; i++) stepConfetti(state, 1 / 60);
    return 'goal';
  }
  if (shot === 'end') {
    state.phase = 'fulltime';
    state.clock = 0;
    state.score = [2, 1];
    state.lastScorer = 0;
    state.crowdExcite = 0.6;
    placePlayersForPlay(state);
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
    state.ball.z = 24;
    return 'end';
  }
  return null;
}

// A frozen frame for screenshots: advance the cosmetic bits (confetti, ball
// trail) without moving the match, so the staged pose stays put.
export function stepFrozenFrame(state, dt) {
  stepConfetti(state, dt);
  if (state.ball.trail.length > 0) stepBall(state, 0);
}

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot') || null;
}

export { TEAMS };
