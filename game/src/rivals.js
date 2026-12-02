// rivals.js — the three AI rivals. Each has a base pace and a rubber band:
// a rival falling behind the player speeds up, one pulling away eases off,
// so the gaps stay around a second and the field stays close for a whole
// race. Rivals follow the same ground profile and hop the ramps visually.
import { RACE, CAR } from './config.js';
import { makeRng, hashSeed } from './random.js';

export function makeRivals(track, defs) {
  return defs.map((def, index) => {
    const rng = makeRng(hashSeed(`rival:${def.name}`));
    return {
      name: def.name,
      number: def.number,
      color: def.color,
      pace: def.pace,
      aggression: def.aggression,
      dist: -(index + 1) * RACE.startStagger,
      speed: 0,
      h: track.groundAt(-(index + 1) * RACE.startStagger),
      angle: 0,
      hopUntil: 0,
      hopPeak: 0,
      jitter: rng.range(-8, 8),
      finished: false,
      finishTime: null,
      lap: 1,
    };
  });
}

/**
 * Advance one rival. `playerDist` is the player's total distance; `now` is
 * the race clock. Returns nothing; the rival object is mutated in place.
 */
export function stepRival(rival, playerDist, track, dt, now) {
  if (rival.finished) return;
  const gap = playerDist - rival.dist;
  let target = rival.pace + rival.jitter;
  if (gap > 250) target += Math.min(110, gap * 0.1);
  else if (gap < -250) target -= Math.min(80, -gap * 0.07);
  target = Math.max(520, Math.min(780, target));
  const accel = 300 * rival.aggression;
  if (rival.speed < target) rival.speed = Math.min(target, rival.speed + accel * dt);
  else rival.speed = Math.max(target, rival.speed - accel * 1.4 * dt);

  const prevX = rival.dist;
  rival.dist += rival.speed * dt;
  const localX = ((rival.dist % track.lapLength) + track.lapLength) % track.lapLength;
  const prevLocalX = ((prevX % track.lapLength) + track.lapLength) % track.lapLength;

  // Hop the ramps: when a rival crosses a ramp lip, give it a visual arc.
  for (const ramp of track.ramps) {
    if (prevLocalX < ramp.x + 110 && localX >= ramp.x + 110) {
      rival.hopUntil = now + 0.55;
      rival.hopPeak = 70 + rival.speed * 0.09;
    }
  }
  const ground = track.groundAt(rival.dist);
  let hop = 0;
  if (now < rival.hopUntil) {
    const t = 1 - (rival.hopUntil - now) / 0.55;
    hop = rival.hopPeak * 4 * t * (1 - t);
  }
  rival.h = ground + hop;
  const slope = track.slopeAt(rival.dist);
  rival.angle = (Math.atan(slope) * 180) / Math.PI;
  rival.lap = Math.min(RACE.laps, Math.floor(rival.dist / track.lapLength) + 1);

  if (rival.dist >= track.lapLength * RACE.laps) {
    rival.finished = true;
    rival.finishTime = now;
  }
}

/** Rank the four drivers by total distance, best first. */
export function standingsOrder(playerDist, rivals) {
  const entries = [{ name: 'YOU', number: 1, dist: playerDist, isPlayer: true }];
  for (const rival of rivals) {
    entries.push({ name: rival.name, number: rival.number, dist: rival.dist, isPlayer: false });
  }
  entries.sort((a, b) => b.dist - a.dist);
  return entries;
}

/** The player's current position (1-4) by distance. */
export function playerPosition(playerDist, rivals) {
  let position = 1;
  for (const rival of rivals) {
    if (rival.dist > playerDist) position++;
  }
  return position;
}

// ---- gap strings for the standings panel ----

/** Gap from the leader in seconds, as shown in the standings panel. */
export function gapLabel(leaderDist, dist, speed) {
  if (dist >= leaderDist) return 'Leader';
  const gapSeconds = (leaderDist - dist) / Math.max(200, speed);
  return `+${gapSeconds.toFixed(1)}s`;
}
