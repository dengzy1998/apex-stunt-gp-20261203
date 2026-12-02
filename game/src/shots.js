// shots.js — frozen screenshot presets, reached as ?shot=<name>. Each preset
// builds a real game state (lap, position, speed, coins, rings, ticker) and
// freezes it, so the screenshot shows the game mid-moment with the full HUD.
// Nothing here plays the game: the states are set, then rendered as-is.
// The finish preset reuses the real scoring code with fixed race numbers, so
// its five breakdown rows genuinely add up.
import { RACE, CAR } from './config.js';
import { finishRace } from './scoring.js';
import { playerPosition, standingsOrder } from './rivals.js';

function setRivalDist(rival, dist) {
  rival.dist = dist;
  rival.speed = 640;
}

function refreshStandings(game) {
  game.position = playerPosition(game.car.x, game.rivals);
  game.standings = standingsOrder(game.car.x, game.rivals);
}

/** Lap 2, airborne off a ramp with the boost flame on — the cover. */
function applyAction(game) {
  const track = game.track;
  const rampX = 7300;
  const lipHeight = track.groundAt(rampX + 110);
  game.state = 'racing';
  game.lap = 2;
  game.car.x = RACE.lapLength + rampX + 140;
  game.car.h = lipHeight + 95;
  game.car.vx = 820;
  game.car.vh = 420;
  game.car.angle = -8;
  game.car.grounded = false;
  game.car.airTime = 0.35;
  game.car.boost = true;
  game.car.boostMeter = 70;
  game.car.speed = 820;
  game.score.elapsed = 31.2;
  game.score.coins = 41;
  game.score.rings = 6;
  game.score.airSeconds = 4.6;
  game.score.cleanLandings = 8;
  game.score.totalTime = 31.2 - 6 * 2;
  game.score.score = 41 * 30 + 6 * 300 + Math.round(4.6 * 60 + 8 * 150);
  game.score.lapTimes = [23.3];
  setRivalDist(game.rivals[0], game.car.x + 90);
  setRivalDist(game.rivals[1], game.car.x - 150);
  setRivalDist(game.rivals[2], game.car.x - 300);
  game.rivals[0].h = track.groundAt(game.rivals[0].dist) + 30;
  game.rivals[1].h = track.groundAt(game.rivals[1].dist);
  game.rivals[2].h = track.groundAt(game.rivals[2].dist);
  game.ticker.push({ text: 'CLEAN LANDING  +150', at: 0 });
  game.ticker.push({ text: 'RING BANKED  -2.0s  -  6 rings down', at: 0 });
  refreshStandings(game);
}

/** On a boost pad at high speed, a ring just banked. */
function applyBoost(game) {
  const track = game.track;
  const padX = 5900;
  game.state = 'racing';
  game.lap = 2;
  game.car.x = RACE.lapLength + padX + 80;
  game.car.h = track.groundAt(game.car.x);
  game.car.vx = 820;
  game.car.vh = 0;
  game.car.angle = 2;
  game.car.grounded = true;
  game.car.boost = true;
  game.car.boostMeter = 82;
  game.car.speed = 820;
  game.score.elapsed = 27.4;
  game.score.coins = 33;
  game.score.rings = 7;
  game.score.airSeconds = 3.1;
  game.score.cleanLandings = 6;
  game.score.totalTime = 27.4 - 7 * 2;
  game.score.score = 33 * 30 + 7 * 300 + Math.round(3.1 * 60 + 6 * 150);
  game.score.lapTimes = [23.3];
  setRivalDist(game.rivals[0], game.car.x - 220);
  setRivalDist(game.rivals[1], game.car.x + 140);
  setRivalDist(game.rivals[2], game.car.x - 480);
  game.rivals[0].h = track.groundAt(game.rivals[0].dist);
  game.rivals[1].h = track.groundAt(game.rivals[1].dist);
  game.rivals[2].h = track.groundAt(game.rivals[2].dist);
  game.ticker.push({ text: 'RING BANKED  -2.0s  -  7 rings down', at: 0 });
  game.ticker.push({ text: 'BOOST PAD  +SPEED', at: 0 });
  refreshStandings(game);
}

/** The finish screen: a champion's race, computed by the real scorer. */
function applyFinish(game) {
  game.state = 'finish';
  game.lap = 3;
  game.car.x = RACE.lapLength * RACE.laps;
  game.car.h = game.track.groundAt(game.car.x);
  game.car.vx = 0;
  game.car.vh = 0;
  game.car.angle = 0;
  game.car.grounded = true;
  game.car.speed = 0;
  game.score.elapsed = 68.84;
  game.score.coins = 73;
  game.score.rings = 9;
  game.score.airSeconds = 14.2;
  game.score.cleanLandings = 15;
  game.score.roughLandings = 0;
  game.score.crashLandings = 0;
  game.score.barriersHit = 0;
  game.score.lapTimes = [23.3, 22.78, 22.76];
  game.score.lapStartElapsed = 68.84;
  finishRace(game.score, 1);
  game.score.isNewBest = true;
  setRivalDist(game.rivals[0], game.car.x - 320);
  setRivalDist(game.rivals[1], game.car.x - 610);
  setRivalDist(game.rivals[2], game.car.x - 940);
  game.rivals[0].h = game.track.groundAt(game.rivals[0].dist);
  game.rivals[1].h = game.track.groundAt(game.rivals[1].dist);
  game.rivals[2].h = game.track.groundAt(game.rivals[2].dist);
  game.ticker.push({ text: 'CHAMPION!  Final time 0:50.84', at: 0 });
  refreshStandings(game);
}

/** The title card over the starting grid. */
function applyTitle(game) {
  game.state = 'title';
  game.lap = 1;
  game.car.x = 0;
  game.car.h = game.track.groundAt(0);
  game.car.vx = 0;
  game.car.speed = 0;
  game.car.angle = 0;
  game.car.grounded = true;
  game.car.boostMeter = CAR.boostMeterMax * 0.5;
  game.rivals.forEach((rival, i) => {
    rival.dist = -(i + 1) * RACE.startStagger;
    rival.speed = 0;
    rival.h = game.track.groundAt(rival.dist);
    rival.angle = 0;
  });
  game.score.bestTime = 50.84;
  refreshStandings(game);
}

export function applyShot(game, name) {
  game.frozen = true;
  game.demo = false;
  if (name === 'action') applyAction(game);
  else if (name === 'boost') applyBoost(game);
  else if (name === 'finish') applyFinish(game);
  else applyTitle(game);
  game.cameraX = game.car.x - 360;
}
