// config.js — every tunable number for APEX STUNT GP lives here as named
// dictionaries, so the rest of the game reads intent, not magic numbers.
// Side-view 2D stunt / time-attack racer: 3 laps of the Neon Canyon Circuit
// against three rubber-band rivals, with ramps, boost pads, time rings,
// coins, oil slicks and barriers.
export const CANVAS = {
  width: 1280,
  height: 720,
  groundScreenY: 600,
  carScreenX: 360,
};

export const RACE = {
  laps: 3,
  lapLength: 14000,
  seed: 20261202,
  countdownSeconds: 3.0,
  startStagger: 50,
};

export const CAR = {
  accel: 470,
  brakeDecel: 980,
  drag: 0.66,
  rolling: 18,
  topSpeed: 680,
  boostTopSpeed: 830,
  boostAccel: 340,
  boostDrainPerSecond: 38,
  boostMeterMax: 100,
  boostMeterStart: 50,
  gravity: 2400,
  tiltRateDegrees: 150,
  maxTiltDegrees: 42,
  launchSlope: -0.9,
  airDrag: 0.06,
  cleanLandingMaxAngle: 12,
  roughLandingMaxAngle: 25,
  hardImpactSpeed: 1500,
  pixelsPerMeter: 0.1,
};

export const SCORING = {
  coinPoints: 30,
  ringPoints: 300,
  ringTimeBonusSeconds: 2.0,
  airPointsPerSecond: 60,
  cleanLandingPoints: 150,
  roughLandingPoints: -50,
  crashLandingPoints: -200,
  barrierHitPoints: -150,
  timeBonusBaseSeconds: 90,
  timeBonusPerSecond: 80,
  positionBonus: { 1: 1500, 2: 900, 3: 500, 4: 200 },
  championshipPoints: { 1: 25, 2: 18, 3: 15, 4: 12 },
  meterPerCoin: 3,
  meterPerRing: 12,
  meterPerCleanLanding: 8,
  meterPerAirSecond: 6,
};

export const RIVALS = [
  { name: 'VEX', number: 7, color: '#ff9f1c', pace: 592, aggression: 1.0 },
  { name: 'NOVA', number: 23, color: '#b388ff', pace: 582, aggression: 0.96 },
  { name: 'JINX', number: 41, color: '#4ade80', pace: 570, aggression: 0.92 },
];

export const PLAYER = {
  name: 'YOU',
  number: 1,
  color: '#22d3ee',
  accent: '#f0abfc',
};

export const KEYS = {
  gas: ['ArrowUp', 'KeyW'],
  brake: ['ArrowDown', 'KeyS'],
  tiltLeft: ['ArrowLeft', 'KeyA'],
  tiltRight: ['ArrowRight', 'KeyD'],
  boost: ['ShiftLeft', 'ShiftRight', 'Space'],
  pause: ['KeyP'],
  restart: ['KeyR'],
  mute: ['KeyM'],
  start: ['Enter', 'NumpadEnter'],
};

export const COLORS = {
  skyTop: '#12082e',
  skyMid: '#3b115f',
  skyLow: '#ff5e7a',
  sunCore: '#ffd166',
  sunGlow: '#ff7a59',
  mesaFar: '#2a1250',
  mesaNear: '#1c0b38',
  rockTop: '#241533',
  rockMid: '#1a0e26',
  rockDeep: '#120818',
  strataA: '#ff2d78',
  strataB: '#7c3aed',
  strataC: '#0891b2',
  trackSurface: '#191024',
  trackEdge: '#22d3ee',
  trackLine: '#f0abfc',
  panelBg: 'rgba(10, 6, 24, 0.78)',
  panelBorder: '#22d3ee',
  textMain: '#f8fafc',
  textDim: '#a5b4fc',
  gold: '#ffd166',
  ringGold: '#fbbf24',
};

export const SHOT_PRESETS = ['action', 'boost', 'finish', 'title'];

// ---- display helpers shared by the HUD and the finish screen ----

/** Format seconds as M:SS.cc (for example 50.84 -> "0:50.84"). */
export function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const whole = Math.floor(rest);
  const hundredths = Math.floor((rest - whole) * 100);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

/** Format a lap time as SS.cc (for example 23.3 -> "23.30"). */
export function formatLap(seconds) {
  if (seconds === null || seconds === undefined) return '--.--';
  return seconds.toFixed(2);
}

/** Ordinal label for a finishing position: 1 -> "P1". */
export function positionLabel(position) {
  return `P${position}`;
}
