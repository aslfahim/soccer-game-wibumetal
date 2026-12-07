// Zero-G Kickoff — render.js: everything the eye sees, drawn on one canvas.
// One clear job: turn match state into pixels. No game logic lives here, only
// drawing: the neon pitch, the crowd, the players, the floating ball, the
// scoreboard and the banners. All art is drawn in code; there are no images.

import {
  BOOST_PADS, CANVAS_H, CANVAS_W, CROWD, GOAL, PITCH, TEAMS, clockText, dist,
} from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The starfield and the arena shell behind the pitch.
export function drawBackdrop(ctx, time, excite) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#0a1030');
  grad.addColorStop(1, '#12082b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    const sx = (i * 137.5) % CANVAS_W;
    const sy = (i * 71.3) % 96;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = 0.25 + 0.55 * tw;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

// The crowd: rows of tiny spectators along both touchlines. They bounce when
// the crowd is excited (after a goal) and wave gently the rest of the time.
export function drawCrowd(ctx, state, time) {
  const bounce = state.crowdExcite;
  for (let side = 0; side < 2; side++) {
    const baseY = side === 0 ? CROWD.yTop : CROWD.yBottom;
    for (let row = 0; row < CROWD.rows; row++) {
      const y = baseY + (side === 0 ? row * CROWD.gap : -row * CROWD.gap);
      const n = 72;
      for (let i = 0; i < n; i++) {
        const x = 78 + (i + 0.5) * ((CANVAS_W - 156) / n);
        const hue = (i * 47 + row * 91 + side * 31) % 360;
        const jump = bounce * Math.abs(Math.sin(time * 9 + i * 0.9 + row)) * 9;
        const sway = Math.sin(time * 1.4 + i * 0.6) * 1.5;
        ctx.fillStyle = `hsl(${hue} 80% ${58 + (row % 2) * 8}%)`;
        ctx.beginPath();
        ctx.arc(x + sway, y - jump, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0b1026';
        ctx.beginPath();
        ctx.arc(x + sway, y - jump + 7, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// The pitch: dark deck, neon grid, marked lines, penalty arcs and centre circle.
export function drawPitch(ctx, time) {
  ctx.save();
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.restore();

  const deck = ctx.createLinearGradient(PITCH.x, PITCH.y, PITCH.x, PITCH.y + PITCH.h);
  deck.addColorStop(0, '#0d2b45');
  deck.addColorStop(0.5, '#0a2438');
  deck.addColorStop(1, '#0d2b45');
  ctx.fillStyle = deck;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  // Neon grid, faint, with a slow travelling pulse along the halfway line.
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = PITCH.x + 57; gx < PITCH.x + PITCH.w; gx += 57) {
    ctx.moveTo(gx, PITCH.y);
    ctx.lineTo(gx, PITCH.y + PITCH.h);
  }
  for (let gy = PITCH.y + 54; gy < PITCH.y + PITCH.h; gy += 54) {
    ctx.moveTo(PITCH.x, gy);
    ctx.lineTo(PITCH.x + PITCH.w, gy);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
  ctx.lineWidth = 2.5;
  // Halfway line and centre circle, as separate paths: stroking an arc right
  // after a lineTo would join the two with a stray diagonal.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  // Centre spot.
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 108, 150, PITCH.h - 216);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 180, 62, PITCH.h - 360);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 58, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Boost pads: glowing hexagons that pulse.
  for (const pad of BOOST_PADS) {
    const pulse = 0.55 + 0.35 * Math.sin(time * 3 + pad.x * 0.01);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      const px = pad.x + Math.cos(a) * pad.radius * 0.62;
      const py = pad.y + Math.sin(a) * pad.radius * 0.62;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOOST', pad.x, pad.y);
  }
}

// A goal: glowing frame, net mesh and a pulsing mouth.
export function drawGoal(ctx, side, time) {
  const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
  const y0 = PITCH.y + PITCH.h / 2 - GOAL.halfHeight;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
  ctx.save();
  ctx.shadowColor = side === 0 ? TEAMS[1].color : TEAMS[0].color;
  ctx.shadowBlur = 14 * pulse;
  ctx.strokeStyle = side === 0 ? TEAMS[1].color : TEAMS[0].color;
  ctx.lineWidth = 4;
  ctx.strokeRect(Math.min(x0, x0 + GOAL.depth), y0, GOAL.depth, GOAL.halfHeight * 2);
  ctx.restore();
  // Net mesh.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    const ny = y0 + (i * GOAL.halfHeight * 2) / 5;
    ctx.moveTo(Math.min(x0, x0 + GOAL.depth), ny);
    ctx.lineTo(Math.max(x0, x0 + GOAL.depth), ny);
  }
  for (let i = 1; i < 3; i++) {
    const nx = Math.min(x0, x0 + GOAL.depth) + (i * GOAL.depth) / 3;
    ctx.moveTo(nx, y0);
    ctx.lineTo(nx, y0 + GOAL.halfHeight * 2);
  }
  ctx.stroke();
}

// Players, the ball, the scoreboard, and the banners. Appended to render.js.

export function drawPlayers(ctx, state, controlled, time) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    // Motion trail for a sprinting player.
    if (p.sprinting && p.trail.length > 2) {
      ctx.strokeStyle = team.color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (const t of p.trail) ctx.lineTo(t.x, t.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 12, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: kit disc with a glowing rim and a shirt number.
    ctx.save();
    ctx.shadowColor = team.glow;
    ctx.shadowBlur = p === controlled ? 18 : 8;
    ctx.fillStyle = team.kit;
    ctx.strokeStyle = team.color;
    ctx.lineWidth = p === controlled ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Facing tick: where the player is looking.
    ctx.strokeStyle = team.glow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.facing) * 18, p.y + Math.sin(p.facing) * 18);
    ctx.lineTo(p.x + Math.cos(p.facing) * 26, p.y + Math.sin(p.facing) * 26);
    ctx.stroke();
    // The human's player gets a ring, a marker and a stamina bar.
    if (p === controlled) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26, time * 2, time * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 34);
      ctx.lineTo(p.x - 6, p.y - 44);
      ctx.lineTo(p.x + 6, p.y - 44);
      ctx.closePath();
      ctx.fill();
      const w = 44;
      const frac = p.stamina / 100;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(p.x - w / 2, p.y + 26, w, 6);
      ctx.fillStyle = p.exhausted ? '#f87171' : frac < 0.35 ? '#fbbf24' : '#4ade80';
      ctx.fillRect(p.x - w / 2, p.y + 26, w * frac, 6);
    }
    // A tired player puffs: small grey dots above the head.
    if (p.stamina < 25 && p !== controlled) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(p.x + Math.sin(time * 5 + p.index) * 4, p.y - 26, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The ball: a white energy orb with a neon core, a ground shadow that shrinks
// as it rises, and a trail that shows its arc at speed.
export function drawBall(ctx, state, time) {
  const b = state.ball;
  const heightScale = Math.max(0.25, 1 - b.z / 320);
  // Shadow on the deck.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 8, 12 * heightScale, 5 * heightScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trail, fading back along the flight path.
  if (b.trail.length > 2) {
    for (let i = 1; i < b.trail.length; i++) {
      const t = b.trail[i];
      const f = i / b.trail.length;
      ctx.fillStyle = `rgba(103, 232, 249, ${(f * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - t.z * 0.55, 3 + f * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const by = b.y - b.z * 0.55;
  ctx.save();
  ctx.shadowColor = b.boosted > 0 ? '#facc15' : '#67e8f9';
  ctx.shadowBlur = b.boosted > 0 ? 26 : 16;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = b.boosted > 0 ? '#facc15' : '#22d3ee';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(b.x, by, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Spinning core and panel seams, so the spin reads at speed.
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(b.x + Math.cos(time * 6) * 4, by + Math.sin(time * 6) * 3, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, by, 8, time * 3, time * 3 + Math.PI * 1.2);
  ctx.stroke();
  ctx.restore();
}

// The scoreboard: both teams, the score, the clock, and the match state.
export function drawScoreboard(ctx, state) {
  const cx = CANVAS_W / 2;
  const w = 560;
  const x = cx - w / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(34, 211, 238, 0.6)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(5, 12, 28, 0.92)';
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, 10, w, 74, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].color;
  ctx.fillText(TEAMS[0].name, cx - 92, 36);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].color;
  ctx.fillText(TEAMS[1].name, cx + 92, 36);

  ctx.textAlign = 'center';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, cx, 37);

  // The clock, centred under the score, with the phase label beside it.
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = state.clock <= 30 && state.phase === 'play' ? '#f87171' : '#facc15';
  const phaseLabel = state.phase === 'fulltime' ? 'FULL TIME' : state.phase === 'goal' ? 'GOAL!' : state.phase === 'title' ? 'KICKOFF' : 'LIVE';
  ctx.fillText(`${clockText(state.clock)}   ·   ${phaseLabel}`, cx, 66);
  // Team colour chips.
  ctx.fillStyle = TEAMS[0].color;
  ctx.fillRect(x + 14, 28, 16, 16);
  ctx.fillStyle = TEAMS[1].color;
  ctx.fillRect(x + w - 30, 28, 16, 16);
}

// Confetti pieces, drawn as small bright rectangles that tumble down.
export function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    const cy = c.y - c.z * 0.55;
    ctx.fillRect(c.x - 3, cy - 2, 6, 4);
  }
  ctx.globalAlpha = 1;
}

function banner(ctx, title, sub, color) {
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(3, 7, 18, 0.85)';
  ctx.fillRect(0, 250, CANVAS_W, 150);
  ctx.globalAlpha = 1;
  ctx.shadowColor = color;
  ctx.shadowBlur = 30;
  ctx.fillStyle = color;
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, CANVAS_W / 2, 305);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(sub, CANVAS_W / 2, 362);
  ctx.restore();
}

export function drawGoalBanner(ctx, state) {
  const team = TEAMS[state.lastScorer];
  banner(ctx, 'GOAL!', `${team.name} scores — ${state.score[0]} : ${state.score[1]}`, team.color);
}

export function drawFullTime(ctx, state) {
  const [a, b] = state.score;
  const result = a > b ? `${TEAMS[0].name} WIN THE ZERO-G CUP` : b > a ? `${TEAMS[1].name} WIN THE ZERO-G CUP` : 'A DRAW UNDER THE NEON LIGHTS';
  banner(ctx, 'FULL TIME', `${TEAMS[0].name} ${a} — ${b} ${TEAMS[1].name}  ·  ${result}`, '#facc15');
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press Enter to play again  ·  R to restart', CANVAS_W / 2, 452);
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(3, 7, 18, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('ZERO-G KICKOFF', CANVAS_W / 2, 190);
  ctx.restore();
  ctx.fillStyle = '#f5d0fe';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('ANTI-GRAV SOCCER', CANVAS_W / 2, 248);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText('The ball floats. The shields glow. The pads launch it sky-high.', CANVAS_W / 2, 300);
  ctx.fillText('First to the final whistle wins — 3:00 on the clock.', CANVAS_W / 2, 332);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER to kick off', CANVAS_W / 2, 400);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Move: WASD / Arrows    Pass: Z    Shoot: X    Sprint: Shift (drains stamina)', CANVAS_W / 2, 452);
  ctx.fillText('Yellow pads boost the ball  ·  Energy shields keep it in play  ·  M mutes sound', CANVAS_W / 2, 482);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name} (cyan) vs ${TEAMS[1].name} (magenta)  ·  5-a-side  ·  original art, music and names`, CANVAS_W / 2, 530);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 7, 18, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Press P to resume', CANVAS_W / 2, CANVAS_H / 2 + 44);
}

// The whole frame, in draw order: backdrop, crowd, pitch, goals, players, ball.
export function drawFrame(ctx, state, controlled, time, paused) {
  drawBackdrop(ctx, time, state.crowdExcite);
  drawCrowd(ctx, state, time);
  drawPitch(ctx, time);
  drawGoal(ctx, 0, time);
  drawGoal(ctx, 1, time);
  drawPlayers(ctx, state, controlled, time);
  drawBall(ctx, state, time);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state, time);
  else if (state.phase === 'goal') drawGoalBanner(ctx, state);
  else if (state.phase === 'fulltime') drawFullTime(ctx, state);
  if (paused) drawPaused(ctx);
}
