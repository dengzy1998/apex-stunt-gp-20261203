// main.js — the game itself: state machine, frame loop, autopilot, and the
// wiring between input, physics, rivals, scoring, audio and rendering.
// States: title -> countdown -> racing -> finish, with paused on the side.
// `?demo=1` starts the race on the autopilot; `?shot=<name>` freezes a
// screenshot preset. The game object is exposed as window.__game so the
// headless self-test can read the race state.
import { CANVAS, RACE, RIVALS, CAR, SCORING } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, stepCar, resolvePickups } from './physics.js';
import { makeRivals, stepRival, playerPosition, standingsOrder } from './rivals.js';
import {
  makeScore,
  applyEvent,
  liveTotalTime,
  liveScore,
  recordLap,
  finishRace,
  loadBestTime,
  saveBestTime,
} from './scoring.js';
import { makeInput, bindKeyboard, bindButton, drainActions } from './input.js';
import {
  makeAudio,
  resumeAudio,
  setMuted,
  playCoin,
  playRing,
  playLanding,
  playBarrier,
  playBoost,
  playCountdownBeep,
  playFinish,
  startEngine,
  updateEngine,
  stopEngine,
} from './audio.js';
import { buildScenery, render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function createGame() {
  const track = buildTrack(RACE.seed);
  const game = {
    state: 'title',
    prevState: 'title',
    lap: 1,
    time: 0,
    countdownT: RACE.countdownSeconds,
    countdownBeep: 4,
    car: makeCar(),
    rivals: makeRivals(track, RIVALS),
    track,
    score: makeScore(),
    input: makeInput(),
    audio: makeAudio(),
    scenery: buildScenery(RACE.seed),
    ticker: [],
    position: 4,
    standings: [],
    cameraX: -360,
    demo: false,
    frozen: false,
    lastLapCrossed: 0,
    boostWasOn: false,
  };
  game.car.h = track.groundAt(0);
  game.score.bestTime = loadBestTime();
  game.position = playerPosition(0, game.rivals);
  game.standings = standingsOrder(0, game.rivals);
  return game;
}

const game = createGame();

function pushTicker(text) {
  game.ticker.push({ text, at: game.time });
  if (game.ticker.length > 3) game.ticker.shift();
}

function resetRace() {
  const track = game.track;
  track.resetPickups();
  game.car = makeCar();
  game.car.h = track.groundAt(0);
  game.rivals = makeRivals(track, RIVALS);
  game.score = makeScore();
  game.score.bestTime = loadBestTime();
  game.ticker = [];
  game.lap = 1;
  game.time = 0;
  game.countdownT = RACE.countdownSeconds;
  game.countdownBeep = 4;
  game.lastLapCrossed = 0;
  game.position = playerPosition(0, game.rivals);
  game.standings = standingsOrder(0, game.rivals);
  game.cameraX = -360;
}

function startRace() {
  resetRace();
  game.state = 'countdown';
  resumeAudio(game.audio);
  startEngine(game.audio);
  updateMenuButtons();
}

function pauseGame() {
  if (game.state !== 'racing' && game.state !== 'countdown') return;
  game.prevState = game.state;
  game.state = 'paused';
  stopEngine(game.audio);
  updateMenuButtons();
}

function resumeGame() {
  if (game.state !== 'paused') return;
  game.state = game.prevState;
  resumeAudio(game.audio);
  updateMenuButtons();
}

function toggleMute() {
  setMuted(game.audio, !game.audio.muted);
  const button = document.getElementById('btn-mute');
  if (button) button.textContent = game.audio.muted ? 'OFF' : 'SND';
}

function finishPlayerRace() {
  const position = playerPosition(game.car.x, game.rivals);
  finishRace(game.score, position);
  game.score.isNewBest = saveBestTime(game.score.finalTime);
  game.state = 'finish';
  stopEngine(game.audio);
  playFinish(game.audio);
  pushTicker(`FINISH  P${position}  ${game.score.finalTime.toFixed(2)}s`);
  updateMenuButtons();
}

// ---- autopilot (?demo=1): gas always, boost on the straights, tilt to the
// slope in the air, and never touch the brakes. ------------------------------
function autopilotInput(game) {
  const car = game.car;
  const input = { gas: true, brake: false, tiltLeft: false, tiltRight: false, boost: false };
  const slopeAhead = game.track.slopeAt(car.x + 140);
  const slopeAngle = (Math.atan(slopeAhead) * 180) / Math.PI;
  if (!car.grounded) {
    if (car.angle < slopeAngle - 3) input.tiltRight = true;
    else if (car.angle > slopeAngle + 3) input.tiltLeft = true;
  }
  if (
    car.boostMeter > 55 &&
    car.vx < 780 &&
    Math.abs(slopeAhead) < 0.3 &&
    !car.onOil
  ) {
    input.boost = true;
  }
  return input;
}

function handleEvents(events) {
  for (const event of events) {
    applyEvent(game.score, event);
    if (event.type === 'coin') playCoin(game.audio);
    else if (event.type === 'ring') {
      playRing(game.audio);
      pushTicker('RING BANKED  -2.0s');
    } else if (event.type === 'landing') {
      playLanding(game.audio, event.quality);
      if (event.quality === 'clean' && event.airTime > 0.3) {
        pushTicker(`CLEAN LANDING  +${SCORING.cleanLandingPoints}`);
      } else if (event.quality === 'rough') {
        pushTicker('ROUGH LANDING  -50');
      } else if (event.quality === 'crash') {
        pushTicker('CRASH LANDING  -200');
      }
    } else if (event.type === 'barrier') {
      playBarrier(game.audio);
      pushTicker('BARRIER HIT  -150');
    }
  }
}

function update(dt) {
  if (game.state === 'countdown') {
    const prev = game.countdownT;
    game.countdownT -= dt;
    const beep = Math.ceil(game.countdownT);
    if (beep !== game.countdownBeep && game.countdownT > 0) {
      game.countdownBeep = beep;
      playCountdownBeep(game.audio, false);
    }
    if (prev > 0 && game.countdownT <= 0) {
      playCountdownBeep(game.audio, true);
    }
    if (game.countdownT <= 0) game.state = 'racing';
    return;
  }
  if (game.state !== 'racing') return;

  game.score.elapsed += dt;
  const input = game.demo ? autopilotInput(game) : game.input;
  const events = stepCar(game.car, input, game.track, dt, game.score.elapsed);
  events.push(...resolvePickups(game.car, game.track, game.score.elapsed));
  handleEvents(events);
  if (game.car.boost && !game.boostWasOn) playBoost(game.audio);
  game.boostWasOn = game.car.boost;

  for (const rival of game.rivals) {
    stepRival(rival, game.car.x, game.track, dt, game.score.elapsed);
  }
  game.position = playerPosition(game.car.x, game.rivals);
  game.standings = standingsOrder(game.car.x, game.rivals);
  game.score.totalTime = liveTotalTime(game.score);
  game.score.score = liveScore(game.score);

  // Lap crossings and the finish line.
  const lapLength = RACE.lapLength;
  const crossed = Math.floor(game.car.x / lapLength);
  if (crossed > game.lastLapCrossed && crossed <= RACE.laps) {
    game.lastLapCrossed = crossed;
    if (crossed < RACE.laps) {
      recordLap(game.score, game.score.elapsed);
      game.lap = crossed + 1;
      pushTicker(`LAP ${game.lap}  -  ${game.score.lapTimes[game.score.lapTimes.length - 1].toFixed(2)}s`);
    }
  }
  if (game.car.x >= lapLength * RACE.laps) {
    recordLap(game.score, game.score.elapsed);
    game.lap = RACE.laps;
    finishPlayerRace();
    return;
  }

  // Oil slick warning.
  if (game.car.onOil && game.car.grounded) {
    if (Math.random() < dt * 2) pushTicker('OIL SLICK!');
  }
  updateEngine(game.audio, game.car.speed / CAR.boostTopSpeed, game.car.boost, true);
}

// ---- one-shot actions from keyboard and buttons -----------------------------
function handleActions() {
  for (const action of drainActions(game.input)) {
    if (action === 'start') {
      resumeAudio(game.audio);
      if (game.state === 'title' || game.state === 'finish') startRace();
      else if (game.state === 'paused') resumeGame();
    } else if (action === 'pause') {
      if (game.state === 'paused') resumeGame();
      else pauseGame();
    } else if (action === 'restart') {
      if (game.state !== 'title') startRace();
    } else if (action === 'mute') {
      toggleMute();
    } else if (action === 'title') {
      resetRace();
      game.state = 'title';
      stopEngine(game.audio);
      updateMenuButtons();
    }
  }
}

// ---- menu buttons (START RACE / RACE AGAIN / TITLE) --------------------------
function updateMenuButtons() {
  const start = document.getElementById('btn-start');
  const again = document.getElementById('btn-again');
  const title = document.getElementById('btn-title');
  const show = (el, visible) => {
    if (el) el.style.display = visible ? 'block' : 'none';
  };
  show(start, game.state === 'title');
  show(again, game.state === 'finish');
  show(title, game.state === 'finish');
}

// ---- frame loop ---------------------------------------------------------------
// Fixed-timestep physics: the frame advances the game in 1/60s substeps, so
// landings, jump arcs and pickups behave identically at any frame rate, and
// the game clock keeps up with wall time (up to 8 substeps per frame).
const STEP = 1 / 60;
let lastNow = null;
let accumulator = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  if (lastNow === null) lastNow = nowMs;
  let dt = (nowMs - lastNow) / 1000;
  lastNow = nowMs;
  if (dt > 0.25) dt = 0.25;
  if (dt < 0) dt = 0;
  if (!game.frozen) {
    game.time += dt;
    handleActions();
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 8) {
      update(STEP);
      accumulator -= STEP;
      steps++;
    }
    if (steps === 8) accumulator = 0;
  }
  game.cameraX = game.car.x - CANVAS.carScreenX;
  render(ctx, game);
}

// ---- boot ---------------------------------------------------------------------
bindKeyboard(game.input, window);
bindButton(game.input, 'btn-gas', 'hold', 'gas');
bindButton(game.input, 'btn-brake', 'hold', 'brake');
bindButton(game.input, 'btn-tilt-left', 'hold', 'tiltLeft');
bindButton(game.input, 'btn-tilt-right', 'hold', 'tiltRight');
bindButton(game.input, 'btn-boost', 'hold', 'boost');
bindButton(game.input, 'btn-pause', 'tap', 'pause');
bindButton(game.input, 'btn-restart', 'tap', 'restart');
bindButton(game.input, 'btn-mute', 'tap', 'mute');
bindButton(game.input, 'btn-start', 'tap', 'start');
bindButton(game.input, 'btn-again', 'tap', 'start');
bindButton(game.input, 'btn-title', 'tap', 'title');

const params = new URLSearchParams(window.location.search);
if (params.get('demo') === '1') {
  game.demo = true;
  startRace();
} else if (params.has('shot')) {
  applyShot(game, params.get('shot'));
}
updateMenuButtons();
requestAnimationFrame(frame);

// Exposed for the headless self-test and the screenshot tool.
window.__game = game;
