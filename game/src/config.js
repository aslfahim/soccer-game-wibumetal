// Zero-G Kickoff — anti-grav soccer. config.js: every number that tunes the game.
// One clear job: constants, teams, pitch geometry and boost-pad layout. Nothing here
// touches the DOM, the canvas or the clock, so the match can be simulated headlessly.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The neon pitch, in canvas pixels. Goals sit on the left and right edges.
export const PITCH = { x: 70, y: 108, w: 1140, h: 540 };
export const GOAL = { depth: 42, halfHeight: 78 };
export const MATCH_SECONDS = 180; // 3:00 on the clock, then full time
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const KICKOFF_PAUSE_SECONDS = 0.8;

// Low-gravity ball flight: gentle pull, floaty arcs, a soft bounce.
export const BALL = {
  radius: 13,
  gravity: 620, // px per second squared, far below Earth soccer
  bounce: 0.55, // z-velocity kept after a ground bounce
  groundFriction: 0.55, // per second while rolling on the deck
  airDrag: 0.12, // per second while airborne
  maxSpeed: 980,
  carryDistance: 26, // how close a player must be to trap the ball
  carryHeight: 24, // the ball hovers this high while dribbled
};

// Energy-shield walls: the ball rebounds instead of leaving play.
export const SHIELD_BOUNCE = 0.82;

export const PLAYER = {
  radius: 17,
  walkSpeed: 235,
  sprintSpeed: 330,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 34, // per second while sprinting
  staminaRegen: 16, // per second while not sprinting
  exhaustedAt: 12, // below this, sprint is refused until recovered
  recoverAt: 35,
  kickCooldown: 0.35,
  passSpeed: 620,
  passLift: 130, // the ball rises a little on every pass
  shootSpeed: 880,
  shootLift: 320, // shots rise in the low gravity
  tackleRadius: 30,
};

// Two original teams. NEBULA in cyan, PULSAR in magenta, both with shirt numbers.
export const TEAMS = [
  {
    id: 0,
    name: 'NEBULA',
    short: 'NEB',
    color: '#22d3ee',
    dark: '#0e7490',
    glow: '#67e8f9',
    kit: '#164e63',
    attacksRight: true,
  },
  {
    id: 1,
    name: 'PULSAR',
    short: 'PUL',
    color: '#e879f9',
    dark: '#a21caf',
    glow: '#f5d0fe',
    kit: '#701a75',
    attacksRight: false,
  },
];

// Formation slots, given as fractions of the pitch (x across, y down) for the team
// that attacks to the right. The other team mirrors them. Roles: GK, DF, MF, FW.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, number: 1 },
  { role: 'DF', x: 0.2, y: 0.24, number: 2 },
  { role: 'DF', x: 0.2, y: 0.76, number: 3 },
  { role: 'MF', x: 0.45, y: 0.5, number: 7 },
  { role: 'FW', x: 0.68, y: 0.5, number: 9 },
];

// Boost pads: glowing hex pads that launch the ball. Two near each half, one central.
export const BOOST_PADS = [
  { x: 0.28, y: 0.3, power: 1.0 },
  { x: 0.28, y: 0.7, power: 1.0 },
  { x: 0.5, y: 0.5, power: 1.35 },
  { x: 0.72, y: 0.3, power: 1.0 },
  { x: 0.72, y: 0.7, power: 1.0 },
].map((pad) => ({
  x: PITCH.x + pad.x * PITCH.w,
  y: PITCH.y + pad.y * PITCH.h,
  radius: 34,
  power: pad.power,
}));

// Crowd stands: rows of spectators along both touchlines, outside the shields.
export const CROWD = { rows: 3, gap: 16, yTop: 78, yBottom: 668 };

// Seeded random, so staged screenshots are identical every load.
export function makeRng(seed) {
  let s = seed >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Format seconds as M:SS for the clock.
export function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
