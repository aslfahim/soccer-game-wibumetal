// Zero-G Kickoff — ai.js: how every player who is not under human control thinks.
// One clear job: positioning, pressing, passing and shooting decisions. The human
// controls NEBULA's nearest player to the ball; every other player is driven here,
// and in headless simulation both teams are, so a match plays itself.

import {
  GOAL, PITCH, PLAYER, TEAMS, clamp, dist,
} from './config.js';
import {
  ballCarrier, goalMouthCenter, kickBall, movePlayerToward, ownGoalX,
  passBall, shootAtGoal, trapBall,
} from './world.js';

// The best teammate to pass to: open, ahead of the ball, and not marked.
export function choosePassTarget(state, passer) {
  const mates = state.players.filter((p) => p.team === passer.team && p !== passer);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = TEAMS[passer.team].attacksRight ? m.x - passer.x : passer.x - m.x;
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team !== passer.team) nearestFoe = Math.min(nearestFoe, dist(m.x, m.y, foe.x, foe.y));
    }
    const d = dist(passer.x, passer.y, m.x, m.y);
    const score = forward * 1.4 + nearestFoe * 1.1 - Math.abs(d - 260) * 0.5;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

// Where a player should stand when their team has the ball: hold a shape that
// stretches the defence, pushed upfield by how far the ball has advanced.
export function supportPosition(state, p) {
  const b = state.ball;
  const team = TEAMS[p.team];
  const attackDir = team.attacksRight ? 1 : -1;
  const progress = clamp(((b.x - PITCH.x) / PITCH.w - 0.5) * 2, -1, 1) * attackDir;
  const push = progress * 150;
  let tx = p.homeX + push * attackDir;
  let ty = p.homeY;
  if (p.role === 'FW') { tx = p.homeX + push * attackDir * 1.4; }
  if (p.role === 'DF') { tx = p.homeX + push * attackDir * 0.6; }
  // Spread out from the ball carrier so a pass always has a lane.
  const carrier = ballCarrier(state);
  if (carrier && carrier.team === p.team && carrier !== p) {
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < 130) {
      const away = Math.atan2(p.y - carrier.y, p.x - carrier.x);
      tx = p.x + Math.cos(away) * 60;
      ty = p.y + Math.sin(away) * 60;
    }
  }
  return {
    x: clamp(tx, PITCH.x + 20, PITCH.x + PITCH.w - 20),
    y: clamp(ty, PITCH.y + 24, PITCH.y + PITCH.h - 24),
  };
}

// Where a player should stand when the other team has the ball: press the
// carrier, cut the lane, or drop back toward their own goal.
export function defendPosition(state, p) {
  const b = state.ball;
  const carrier = ballCarrier(state);
  const ownX = ownGoalX(p.team);
  const cy = PITCH.y + PITCH.h / 2;
  if (p.role === 'GK') return { x: ownX + (p.team === 0 ? 34 : -34), y: clamp(b.y, cy - 110, cy + 110) };
  const pressers = state.players
    .filter((q) => q.team === p.team && q.role !== 'GK')
    .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
  const isPresser = pressers[0] === p;
  if (isPresser && carrier && carrier.team !== p.team) {
    // Chase the carrier, aiming a step ahead of them.
    return { x: carrier.x + carrier.vx * 0.18, y: carrier.y + carrier.vy * 0.18 };
  }
  // Everyone else drops between the ball and their own goal.
  const t = 0.42;
  return {
    x: clamp(b.x + (ownX - b.x) * t, PITCH.x + 20, PITCH.x + PITCH.w - 20),
    y: clamp(b.y + (cy - b.y) * t * 0.5, PITCH.y + 24, PITCH.y + PITCH.h - 24),
  };
}

// The goalkeeper shadows the ball along the mouth and rushes a slow ball.
export function goalkeeperTarget(state, p) {
  const b = state.ball;
  const cy = PITCH.y + PITCH.h / 2;
  const gx = ownGoalX(p.team) + (p.team === 0 ? 30 : -30);
  const ballNear = dist(b.x, b.y, gx, cy) < 260;
  const ballLoose = !ballCarrier(state) && Math.hypot(b.vx, b.vy) < 160;
  if (ballNear && ballLoose && b.z < 40) return { x: b.x, y: b.y };
  return { x: gx, y: clamp(cy + (b.y - cy) * 0.45, cy - 105, cy + 105) };
}

// Decide what an AI-controlled ball carrier does: shoot when close, pass when
// pressed, otherwise dribble upfield toward the goal they attack.
export function carrierDecision(state, p, dt, decide) {
  const goal = goalMouthCenter(1 - p.team);
  const goalDist = dist(p.x, p.y, goal.x, goal.y);
  const nearestFoe = Math.min(
    ...state.players.filter((q) => q.team !== p.team).map((q) => dist(p.x, p.y, q.x, q.y)),
  );
  const pressured = nearestFoe < 70;
  if (p.kickTimer > 0) return;
  if (goalDist < 340 && state.rng() < 0.5) {
    shootAtGoal(state, p);
    decide.shot = true;
    return;
  }
  if (pressured || state.rng() < 0.004) {
    const target = choosePassTarget(state, p);
    if (target) {
      passBall(state, p, target);
      decide.pass = true;
      return;
    }
  }
  if (goalDist < 460 && state.rng() < 0.06) {
    shootAtGoal(state, p);
    decide.shot = true;
  }
}

// One AI step for a single player. `controlled` is the human's player, skipped.
export function updateAiPlayer(state, p, dt, controlled, decide) {
  if (p === controlled) return;
  const b = state.ball;
  const carrier = ballCarrier(state);
  if (p.role === 'GK') {
    const t = goalkeeperTarget(state, p);
    movePlayerToward(p, t.x, t.y, dt, dist(p.x, p.y, t.x, t.y) > 120);
    if (!carrier) trapBall(state, p);
    return;
  }
  if (carrier === p) {
    carrierDecision(state, p, dt, decide);
    if (!p.hasBall) return; // they just kicked it
    // Dribble: push upfield, veering away from the nearest opponent.
    const goal = goalMouthCenter(1 - p.team);
    const foe = state.players
      .filter((q) => q.team !== p.team)
      .sort((a, c) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, c.x, c.y))[0];
    let tx = p.x + (goal.x - p.x) * 0.25;
    let ty = p.y + (goal.y - p.y) * 0.25;
    if (foe && dist(p.x, p.y, foe.x, foe.y) < 90) {
      const away = Math.atan2(p.y - foe.y, p.x - foe.x);
      tx += Math.cos(away) * 90;
      ty += Math.sin(away) * 90;
    }
    movePlayerToward(p, clamp(tx, PITCH.x, PITCH.x + PITCH.w), clamp(ty, PITCH.y, PITCH.y + PITCH.h), dt, true);
    return;
  }
  if (carrier && carrier.team === p.team) {
    const t = supportPosition(state, p);
    movePlayerToward(p, t.x, t.y, dt, false);
    return;
  }
  if (carrier && carrier.team !== p.team) {
    const t = defendPosition(state, p);
    const chasing = dist(p.x, p.y, carrier.x, carrier.y) < 130;
    movePlayerToward(p, t.x, t.y, dt, chasing);
    // A tackle: a timed poke at the ball. It can miss, and a won ball goes
    // loose upfield — the tackler must chase it like everyone else.
    if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.tackleRadius && p.kickTimer <= 0) {
      p.kickTimer = 1.0;
      if (state.rng() < 0.6) {
        state.tackles++;
        const goal = goalMouthCenter(1 - p.team);
        kickBall(
          state, carrier,
          carrier.x + (goal.x - carrier.x) * 0.3,
          carrier.y + (state.rng() - 0.5) * 220,
          420, 120,
        );
      }
    }
    return;
  }
  // Loose ball: the nearest two of each team chase it.
  const chasers = state.players
    .filter((q) => q.team === p.team && q.role !== 'GK')
    .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
  if (chasers[0] === p || chasers[1] === p) {
    movePlayerToward(p, b.x, b.y, dt, true);
    trapBall(state, p);
  } else {
    const t = supportPosition(state, p);
    movePlayerToward(p, t.x, t.y, dt, false);
  }
}

// Run every AI player for one tick. Returns what the AI did, for the HUD and SFX.
export function updateAi(state, dt, controlled) {
  const decide = { pass: false, shot: false };
  for (const p of state.players) updateAiPlayer(state, p, dt, controlled, decide);
  return decide;
}

// The human's controlled player: the NEBULA outfielder nearest the ball.
export function pickControlled(state) {
  const b = state.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
