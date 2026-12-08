// Garuda Strikers — tuning constants and team definitions.
// One job: every number the rest of the game reads, in one place.

export const PITCH = {
  width: 1050,
  height: 680,
  // Canvas the game draws into (fixed logical size, scaled by CSS).
  canvasWidth: 1280,
  canvasHeight: 800,
  // Pitch top-left corner inside the canvas; the margin holds the crowd.
  x: 115,
  y: 60,
  goalWidth: 150, // mouth height, centred on the pitch middle line
  goalDepth: 34,
  postRadius: 6,
};

export const MATCH = {
  lengthSeconds: 180, // one 3-minute match, then full time
  goalCelebrationSeconds: 2.8,
  kickoffFreezeSeconds: 0.6,
};

export const BALL_TUNING = {
  radius: 11,
  friction: 0.985, // per 60fps frame, on the ground
  airFriction: 0.995,
  wallBounce: 0.55,
  maxSpeed: 1150,
  trapSpeed: 560, // a ball faster than this cannot be trapped on first touch
  gravity: 520, // pulls the ball's height (z) back to the ground
};

export const PLAYER_TUNING = {
  radius: 17,
  baseSpeed: 235,
  sprintSpeed: 325,
  accel: 14, // lerp rate toward target velocity, per second
  dribbleOffset: 24, // ball sits this far ahead of its owner
  tackleRange: 26,
  trapRange: 28,
  staminaMax: 100,
  staminaDrainPerSecond: 30,
  staminaRegenPerSecond: 15,
  passSpeed: 580,
  shotMinSpeed: 620,
  shotMaxSpeed: 980,
  shotChargeSeconds: 0.7,
};

// Difficulty shapes the AI only; the human's numbers never change.
export const DIFFICULTY = {
  amateur: { label: 'Amateur', aiSpeed: 0.8, aiReaction: 0.45, shotError: 95, pressers: 1, stealPerSecond: 0.55 },
  pro: { label: 'Pro', aiSpeed: 0.94, aiReaction: 0.7, shotError: 55, pressers: 2, stealPerSecond: 0.9 },
  legend: { label: 'Legend', aiSpeed: 1.06, aiReaction: 1.0, shotError: 32, pressers: 2, stealPerSecond: 1.25 },
};

export const TEAMS = {
  garuda: {
    id: 'garuda',
    name: 'GARUDA',
    short: 'GRD',
    shirt: '#c8102e', // Garuda red
    shirtDark: '#8f0a1f',
    trim: '#ffffff',
    shorts: '#ffffff',
    attackDirection: 1, // attacks the right-hand goal
    crowdShare: 0.72, // most of the crowd wears red
  },
  visitors: {
    id: 'visitors',
    name: 'VISITORS',
    short: 'VIS',
    shirt: '#1d4ed8', // away blue
    shirtDark: '#153a9e',
    trim: '#ffffff',
    shorts: '#0f2a6b',
    attackDirection: -1, // attacks the left-hand goal
    crowdShare: 0.28,
  },
};

// Kickoff formation, in pitch coordinates, Garuda attacking right.
// [goalkeeper, defender, midfielder, midfielder, forward]
export const FORMATION_GARUDA = [
  { x: 52, y: 340, role: 'GK', number: 1 },
  { x: 270, y: 340, role: 'DF', number: 4 },
  { x: 470, y: 215, role: 'MF', number: 8 },
  { x: 470, y: 465, role: 'MF', number: 10 },
  { x: 690, y: 340, role: 'FW', number: 9 },
];

export function mirrorFormation(formation) {
  return formation.map((p) => ({ ...p, x: PITCH.width - p.x }));
}
