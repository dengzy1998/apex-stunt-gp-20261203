// scoring.js — everything the race pays for. Coins, rings (which also bank
// two seconds off the total), air time, clean landings, barriers and bad
// landings all feed one live score. At the finish the five breakdown rows
// are computed from the same counters, so the rows always add up to the
// total the finish screen shows.
import { SCORING } from './config.js';

export function makeScore() {
  return {
    coins: 0,
    rings: 0,
    airSeconds: 0,
    cleanLandings: 0,
    roughLandings: 0,
    crashLandings: 0,
    barriersHit: 0,
    lapTimes: [],
    lapStartElapsed: 0,
    elapsed: 0,
    totalTime: 0,
    score: 0,
    finished: false,
    finishPosition: null,
    finalTime: null,
    breakdown: [],
    championshipPoints: 0,
    bestTime: null,
    isNewBest: false,
  };
}

/** Apply one physics event to the score counters. */
export function applyEvent(score, event) {
  if (event.type === 'coin') score.coins += 1;
  else if (event.type === 'ring') score.rings += 1;
  else if (event.type === 'airtime') score.airSeconds += event.seconds;
  else if (event.type === 'landing') {
    if (event.quality === 'clean') score.cleanLandings += 1;
    else if (event.quality === 'rough') score.roughLandings += 1;
    else score.crashLandings += 1;
  } else if (event.type === 'barrier') score.barriersHit += 1;
}

/** The live total time: elapsed minus two seconds per ring banked. */
export function liveTotalTime(score) {
  return Math.max(0, score.elapsed - score.rings * SCORING.ringTimeBonusSeconds);
}

/** The live score before the finish bonuses are added. */
export function liveScore(score) {
  const stunts =
    score.airSeconds * SCORING.airPointsPerSecond +
    score.cleanLandings * SCORING.cleanLandingPoints +
    score.roughLandings * SCORING.roughLandingPoints +
    score.crashLandings * SCORING.crashLandingPoints +
    score.barriersHit * SCORING.barrierHitPoints;
  return (
    score.coins * SCORING.coinPoints +
    score.rings * SCORING.ringPoints +
    Math.round(stunts)
  );
}

/** Record a lap crossing; `elapsed` is the race clock at the line. */
export function recordLap(score, elapsed) {
  score.lapTimes.push(elapsed - score.lapStartElapsed);
  score.lapStartElapsed = elapsed;
}

/**
 * Finish the race: compute the final time, the five breakdown rows and the
 * championship points. `position` is 1-4. Returns the breakdown rows.
 */
export function finishRace(score, position) {
  score.finished = true;
  score.finishPosition = position;
  score.finalTime = Math.max(0, score.elapsed - score.rings * SCORING.ringTimeBonusSeconds);
  const timeBonus = Math.max(0, Math.round((SCORING.timeBonusBaseSeconds - score.finalTime) * SCORING.timeBonusPerSecond));
  const ringPoints = score.rings * SCORING.ringPoints;
  const coinPoints = score.coins * SCORING.coinPoints;
  const stuntPoints = Math.round(
    score.airSeconds * SCORING.airPointsPerSecond +
      score.cleanLandings * SCORING.cleanLandingPoints +
      score.roughLandings * SCORING.roughLandingPoints +
      score.crashLandings * SCORING.crashLandingPoints +
      score.barriersHit * SCORING.barrierHitPoints,
  );
  const positionPoints = SCORING.positionBonus[position] ?? 0;
  const penaltyBits = [];
  if (score.roughLandings > 0) penaltyBits.push(`${score.roughLandings} rough`);
  if (score.crashLandings > 0) penaltyBits.push(`${score.crashLandings} crash`);
  if (score.barriersHit > 0) penaltyBits.push(`${score.barriersHit} barriers`);
  const stuntDetail =
    `${score.airSeconds.toFixed(1)}s air, ${score.cleanLandings} clean` +
    (penaltyBits.length > 0 ? `, ${penaltyBits.join(', ')}` : '');
  score.breakdown = [
    { label: 'Finish time bonus', detail: `${score.finalTime.toFixed(2)}s`, points: timeBonus },
    { label: 'Time rings', detail: `${score.rings} rings x ${SCORING.ringPoints}`, points: ringPoints },
    { label: 'Coins', detail: `${score.coins} coins x ${SCORING.coinPoints}`, points: coinPoints },
    { label: 'Stunts (air + landings)', detail: stuntDetail, points: stuntPoints },
    { label: `Position P${position}`, detail: `${position === 1 ? 'Race win' : `Finished P${position}`}`, points: positionPoints },
  ];
  score.score = timeBonus + ringPoints + coinPoints + stuntPoints + positionPoints;
  score.totalTime = score.finalTime;
  score.championshipPoints = SCORING.championshipPoints[position] ?? 0;
  return score.breakdown;
}

/** Best time in localStorage; returns null when nothing is stored yet. */
export function loadBestTime() {
  try {
    const raw = window.localStorage.getItem('apex-stunt-gp-best');
    if (!raw) return null;
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

/** Store a new best time; returns true when it beat the stored one. */
export function saveBestTime(finalTime) {
  const best = loadBestTime();
  if (best !== null && finalTime >= best) return false;
  try {
    window.localStorage.setItem('apex-stunt-gp-best', String(finalTime));
  } catch {
    // Storage unavailable (private mode, blocked origin): the race still counts.
  }
  return true;
}
