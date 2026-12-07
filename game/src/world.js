// Zero-G Kickoff — world.js: the pitch, the floating ball and the players.
// One clear job: pure match state and physics. No DOM, no canvas, no sound, so a
// headless Node script can run a whole match through stepMatch and count goals.

import {
  BALL, BOOST_PADS, FORMATION, GOAL, GOAL_CELEBRATION_SECONDS, MATCH_SECONDS, PITCH, PLAYER, SHIELD_BOUNCE, TEAMS,
  clamp, dist, lerp, makeRng,
} from './config.js';

export function goalMouthCenter(teamId) {
  const x = teamId === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w + GOAL.depth;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

export function ownGoalX(teamId) {
  // The goal a team defends: NEBULA defends the left mouth, PULSAR the right.
  return teamId === 0 ? PITCH.x : PITCH.x + PITCH.w;
}

export function makePlayer(teamId, slot, index) {
  const team = TEAMS[teamId];
  const fx = team.attacksRight ? slot.x : 1 - slot.x;
  return {
    team: teamId,
    index,
    role: slot.role,
    number: slot.number,
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + slot.y * PITCH.h,
    homeX: PITCH.x + fx * PITCH.w,
    homeY: PITCH.y + slot.y * PITCH.h,
    vx: 0,
    vy: 0,
    facing: team.attacksRight ? 0 : Math.PI, // radians, 0 = facing right
    stamina: PLAYER.staminaMax,
    exhausted: false,
    kickTimer: 0,
    sprinting: false,
    hasBall: false,
    trail: [],
  };
}

export function createMatch(seed = 1) {
  const rng = makeRng(seed);
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < FORMATION.length; i++) players.push(makePlayer(t, FORMATION[i], i));
  }
  return {
    rng,
    players,
    ball: {
      x: PITCH.x + PITCH.w / 2,
      y: PITCH.y + PITCH.h / 2,
      z: BALL.carryHeight,
      vx: 0,
      vy: 0,
      vz: 0,
      trail: [],
      lastTouchTeam: -1,
      boosted: 0,
      noTrap: 0, // seconds after a kick during which nobody can trap the ball
    },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'title', // title | play | goal | fulltime
    phaseTimer: 0,
    lastScorer: -1,
    goalFlash: 0,
    kicks: 0, // total kicks this match, for the play-test
    passes: 0,
    shots: 0,
    tackles: 0,
    events: [], // { type, team, at } — goals, full time, kickoffs
    crowdExcite: 0, // 0..1, crowd jump energy
    confetti: [],
  };
}

export function resetKickoff(state, scoringTeam) {
  for (const p of state.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.kickTimer = 0;
  }
  // The team that conceded kicks off from the centre spot.
  const kickoffTeam = scoringTeam === -1 ? 0 : 1 - scoringTeam;
  const fw = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  fw.x = PITCH.x + PITCH.w / 2 - (kickoffTeam === 0 ? 30 : -30);
  fw.y = PITCH.y + PITCH.h / 2;
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = PITCH.y + PITCH.h / 2;
  state.ball.z = BALL.carryHeight;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.trail.length = 0;
  state.ball.lastTouchTeam = kickoffTeam;
  state.ball.noTrap = 0;
  fw.hasBall = true;
}

// Move one player toward a target point. Sprint drains stamina; an exhausted
// player cannot sprint again until stamina recovers past recoverAt.
export function movePlayerToward(p, tx, ty, dt, wantSprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  let sprint = false;
  if (wantSprint && !p.exhausted && p.stamina > PLAYER.exhaustedAt && d > 8) {
    sprint = true;
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    if (p.stamina <= PLAYER.exhaustedAt) p.exhausted = true;
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    if (p.exhausted && p.stamina >= PLAYER.recoverAt) p.exhausted = false;
  }
  p.sprinting = sprint;
  const speed = sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (d > 4) {
    const ux = dx / d;
    const uy = dy / d;
    p.vx = lerp(p.vx, ux * speed, Math.min(1, PLAYER.accel * dt / speed));
    p.vy = lerp(p.vy, uy * speed, Math.min(1, PLAYER.accel * dt / speed));
    p.facing = Math.atan2(uy, ux);
  } else {
    p.vx = lerp(p.vx, 0, Math.min(1, 10 * dt));
    p.vy = lerp(p.vy, 0, Math.min(1, 10 * dt));
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
  p.y = clamp(p.y, PITCH.y, PITCH.y + PITCH.h);
  p.trail.push({ x: p.x, y: p.y });
  if (p.trail.length > 6) p.trail.shift();
}

export function ballCarrier(state) {
  return state.players.find((p) => p.hasBall) ?? null;
}

// A player traps the ball when close and low enough; the ball then hovers with them.
// Right after a kick the ball cannot be trapped: without this window a defender
// standing on the shooter swallows every shot and pass on the first frame.
export function trapBall(state, p) {
  const b = state.ball;
  if (b.noTrap > 0) return false;
  if (b.z > 46) return false;
  if (dist(p.x, p.y, b.x, b.y) > BALL.carryDistance + 6) return false;
  for (const q of state.players) q.hasBall = false;
  p.hasBall = true;
  b.lastTouchTeam = p.team;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  return true;
}

export function kickBall(state, p, tx, ty, power, lift) {
  const b = state.ball;
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const speed = power * (0.55 + 0.45 * Math.min(1, d / 500));
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = lift;
  b.lastTouchTeam = p.team;
  b.noTrap = 0.22; // the ball travels clear of the kicker before anyone can trap it
  p.hasBall = false;
  p.kickTimer = PLAYER.kickCooldown;
  state.kicks++;
}

export function passBall(state, p, receiver) {
  kickBall(state, p, receiver.x, receiver.y, PLAYER.passSpeed, PLAYER.passLift);
  state.passes++;
}

export function shootAtGoal(state, p) {
  const target = goalMouthCenter(1 - p.team);
  // Aim at the far post from the goalkeeper, so the keeper has to travel.
  const gk = state.players.find((q) => q.team === 1 - p.team && q.role === 'GK');
  const cy = PITCH.y + PITCH.h / 2;
  const farPost = gk && gk.y >= cy ? cy - 56 : cy + 56;
  const jitter = (state.rng() - 0.5) * 44;
  kickBall(state, p, target.x, farPost + jitter, PLAYER.shootSpeed, PLAYER.shootLift);
  state.shots++;
}

// One physics step for the free ball: low gravity, ground bounce, shield walls,
// boost pads that launch it, and goal-mouth detection.
export function stepBall(state, dt) {
  const b = state.ball;
  if (b.noTrap > 0) b.noTrap = Math.max(0, b.noTrap - dt);
  const carrier = ballCarrier(state);
  if (carrier) {
    b.x = carrier.x + Math.cos(carrier.facing) * 20;
    b.y = carrier.y + Math.sin(carrier.facing) * 20;
    b.z = BALL.carryHeight + Math.sin(state.clock * 6) * 2;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
  } else {
    b.vz -= BALL.gravity * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    const drag = b.z > 1 ? BALL.airDrag : BALL.groundFriction;
    b.vx *= Math.max(0, 1 - drag * dt);
    b.vy *= Math.max(0, 1 - drag * dt);
    if (b.z <= 0) {
      b.z = 0;
      if (b.vz < -40) b.vz = -b.vz * BALL.bounce;
      else b.vz = 0;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > BALL.maxSpeed) {
        b.vx *= BALL.maxSpeed / speed;
        b.vy *= BALL.maxSpeed / speed;
      }
    }
    if (b.z > 260) { b.z = 260; b.vz = Math.min(0, b.vz); }
  }
  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 14) b.trail.shift();

  // Energy shields: the ball rebounds off every edge except inside a goal mouth.
  const inMouth = Math.abs(b.y - (PITCH.y + PITCH.h / 2)) < GOAL.halfHeight;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  if (!carrier) {
    if (b.x < left && !(inMouth && b.x > left - GOAL.depth)) {
      b.x = left;
      b.vx = Math.abs(b.vx) * SHIELD_BOUNCE;
      state.ball.boosted = Math.max(state.ball.boosted, 0.15);
    }
    if (b.x > right && !(inMouth && b.x < right + GOAL.depth)) {
      b.x = right;
      b.vx = -Math.abs(b.vx) * SHIELD_BOUNCE;
      state.ball.boosted = Math.max(state.ball.boosted, 0.15);
    }
    if (b.y < PITCH.y) { b.y = PITCH.y; b.vy = Math.abs(b.vy) * SHIELD_BOUNCE; }
    if (b.y > PITCH.y + PITCH.h) { b.y = PITCH.y + PITCH.h; b.vy = -Math.abs(b.vy) * SHIELD_BOUNCE; }
    if (b.x < left - GOAL.depth) { b.x = left - GOAL.depth; b.vx = Math.abs(b.vx) * SHIELD_BOUNCE; }
    if (b.x > right + GOAL.depth) { b.x = right + GOAL.depth; b.vx = -Math.abs(b.vx) * SHIELD_BOUNCE; }
  }

  // Boost pads launch a free, low ball.
  if (!carrier && b.z < 30) {
    for (const pad of BOOST_PADS) {
      if (dist(b.x, b.y, pad.x, pad.y) < pad.radius) {
        const speed = Math.hypot(b.vx, b.vy);
        const dir = speed > 30 ? Math.atan2(b.vy, b.vx) : state.rng() * Math.PI * 2;
        const boost = (340 + speed * 0.55) * pad.power;
        b.vx = Math.cos(dir) * boost;
        b.vy = Math.sin(dir) * boost;
        b.vz = 300 * pad.power;
        b.boosted = 1;
        state.events.push({ type: 'boost', team: b.lastTouchTeam, at: state.clock });
        // Push the ball off the pad so it cannot retrigger every frame.
        b.x += Math.cos(dir) * (pad.radius + 6);
        b.y += Math.sin(dir) * (pad.radius + 6);
        break;
      }
    }
  }
  if (b.boosted > 0) b.boosted = Math.max(0, b.boosted - dt * 2);
}

// A goal counts when the ball crosses the line inside the mouth, low enough
// to be under the crossbar of the energy shield.
export function checkGoal(state) {
  const b = state.ball;
  if (ballCarrier(state)) return -1;
  if (b.z > 120) return -1;
  const cy = PITCH.y + PITCH.h / 2;
  if (Math.abs(b.y - cy) > GOAL.halfHeight - 4) return -1;
  if (b.x <= PITCH.x - GOAL.depth + 4) return 1; // into the left mouth: PULSAR scores
  if (b.x >= PITCH.x + PITCH.w + GOAL.depth - 4) return 0; // right mouth: NEBULA scores
  return -1;
}

export function celebrateGoal(state, team) {
  state.score[team]++;
  state.lastScorer = team;
  state.phase = 'goal';
  state.phaseTimer = GOAL_CELEBRATION_SECONDS;
  state.goalFlash = 1;
  state.crowdExcite = 1;
  state.events.push({ type: 'goal', team, at: state.clock });
  // Confetti burst from the scoring end.
  const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: gx + (state.rng() - 0.5) * 160,
      y: PITCH.y + PITCH.h / 2 + (state.rng() - 0.5) * 220,
      z: 60 + state.rng() * 220,
      vx: (state.rng() - 0.5) * 260,
      vy: (state.rng() - 0.5) * 200,
      vz: 40 + state.rng() * 160,
      color: TEAMS[team].color,
      life: 1,
    });
  }
}

export function stepConfetti(state, dt) {
  for (const c of state.confetti) {
    c.vz -= 500 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    if (c.z < 0) { c.z = 0; c.vz = Math.abs(c.vz) * 0.3; c.vx *= 0.7; c.vy *= 0.7; }
    c.life -= dt * 0.45;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0);
}

// The clock only runs while the ball is in play.
export function stepClock(state, dt) {
  if (state.phase !== 'play') return;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    state.phaseTimer = 0;
    state.events.push({ type: 'fulltime', team: -1, at: 0 });
  }
}

export function stepTimers(state, dt) {
  if (state.goalFlash > 0) state.goalFlash = Math.max(0, state.goalFlash - dt * 0.8);
  if (state.crowdExcite > 0.12) state.crowdExcite = Math.max(0.12, state.crowdExcite - dt * 0.25);
  for (const p of state.players) {
    if (p.kickTimer > 0) p.kickTimer -= dt;
  }
}
