// track.js — the Neon Canyon Circuit. One seeded lap of 14,000 px, repeated
// three times. The ground profile is a sum of whole-cycle sines (so the lap
// wraps seamlessly at the start/finish line), flattened near the line, with
// five jump ramps, three kicker bumps, five boost pads, four oil slicks and
// three barriers. Rings, coins and pads are placed in named dictionaries;
// every coordinate is lap-local and the lap offset is added by callers.
import { RACE } from './config.js';
import { makeRng, hashSeed, smoothstep } from './random.js';

const LAP = RACE.lapLength;

const RAMP_X = [2100, 4800, 7300, 9800, 12400];
const PAD_X = [900, 3400, 5900, 8600, 11200];
const OIL_X = [1500, 4100, 6700, 10600];
const BARRIER_X = [2800, 6500, 11800];
const COIN_GROUND_ARCS = [1200, 3600, 5400, 7900, 10300, 12900];
/** Air coins ride the jump arcs of ramps 1, 2, 4 and 5 (4 coins each). */
const COIN_AIR_RAMPS = [0, 1, 3, 4];
const COIN_AIR_DX = [150, 210, 270, 320];
const COIN_AIR_LIFT = [95, 130, 140, 120];

/** Ramp bump height at a distance u past the ramp lip (u in px). */
function rampBump(u) {
  if (u < 0 || u > 300) return 0;
  if (u <= 110) return (u / 110) * 120;
  if (u <= 170) return 120 - ((u - 110) / 60) * 170;
  return -50 + ((u - 170) / 130) * 50;
}

/** Kicker bump height at a distance u past the kicker start. */
function kickerBump(u) {
  if (u < 0 || u > 90) return 0;
  if (u <= 55) return (u / 55) * 45;
  return 45 - ((u - 55) / 35) * 45;
}

export function buildTrack(seed) {
  const rng = makeRng(hashSeed(`track:${seed}`));
  const phase1 = rng.range(0, Math.PI * 2);
  const phase2 = rng.range(0, Math.PI * 2);
  const phase3 = rng.range(0, Math.PI * 2);

  // Rolling hills from whole-cycle sines: groundAt(0) === groundAt(LAP).
  function hills(x) {
    const twoPi = Math.PI * 2;
    return (
      90 +
      55 * Math.sin((twoPi * 2 * x) / LAP + phase1) +
      35 * Math.sin((twoPi * 5 * x) / LAP + phase2) +
      18 * Math.sin((twoPi * 9 * x) / LAP + phase3)
    );
  }

  // Flatten the hills near the start/finish line for a clean grid.
  function flattenFactor(x) {
    const nearStart = smoothstep(0, 500, x);
    const nearEnd = smoothstep(LAP, LAP - 500, x);
    return Math.min(nearStart, nearEnd);
  }

  const baseAt = (x) => {
    const wrapped = ((x % LAP) + LAP) % LAP;
    const flat = hills(0);
    return flat + (hills(wrapped) - flat) * flattenFactor(wrapped);
  };

  const kickerAt = (x) => {
    let bump = 0;
    for (const barrierX of BARRIER_X) {
      bump += kickerBump(x - (barrierX - 130));
    }
    return bump;
  };

  const rampAt = (x) => {
    let bump = 0;
    for (const rampX of RAMP_X) bump += rampBump(x - rampX);
    return bump;
  };

  function groundAt(x) {
    const wrapped = ((x % LAP) + LAP) % LAP;
    return baseAt(wrapped) + kickerAt(wrapped) + rampAt(wrapped);
  }

  function slopeAt(x) {
    const step = 4;
    return (groundAt(x + step) - groundAt(x - step)) / (2 * step);
  }

  const ramps = RAMP_X.map((x, index) => ({ id: `ramp-${index + 1}`, x, width: 300 }));
  const pads = PAD_X.map((x, index) => ({ id: `pad-${index + 1}`, x0: x, x1: x + 160 }));
  const oils = OIL_X.map((x, index) => ({ id: `oil-${index + 1}`, x0: x, x1: x + 130 }));
  const barriers = BARRIER_X.map((x, index) => ({
    id: `barrier-${index + 1}`,
    x,
    kickerX: x - 130,
    height: 42,
  }));

  // ---- coins: 52 per lap -----------------------------------------------
  const coins = [];
  for (let lap = 0; lap < RACE.laps; lap++) {
    const offset = lap * LAP;
    for (const center of COIN_GROUND_ARCS) {
      for (let i = 0; i < 6; i++) {
        const x = center - 115 + i * 46;
        coins.push({ id: `coin-l${lap + 1}-${coins.length}`, lap: lap + 1, x: offset + x, y: groundAt(x) + 36, taken: false });
      }
    }
    for (const rampIndex of COIN_AIR_RAMPS) {
      const rampX = RAMP_X[rampIndex];
      const lipHeight = groundAt(rampX + 110);
      for (let i = 0; i < 4; i++) {
        const x = rampX + COIN_AIR_DX[i];
        coins.push({ id: `coin-l${lap + 1}-${coins.length}`, lap: lap + 1, x: offset + x, y: lipHeight + COIN_AIR_LIFT[i], taken: false });
      }
    }
  }

  // ---- rings: 12 in the whole race, 4 per lap, riding the jump arcs ------
  // Ramps 1 and 3 carry a ring on the natural jump arc; ramps 2 and 4 carry
  // one higher up, banked only by a driver who boosts into the ramp.
  const RING_SPOTS = [
    { ramp: 0, dx: 230, lift: 95 },
    { ramp: 1, dx: 250, lift: 150 },
    { ramp: 2, dx: 230, lift: 95 },
    { ramp: 3, dx: 250, lift: 150 },
  ];
  const rings = [];
  for (let lap = 0; lap < RACE.laps; lap++) {
    const offset = lap * LAP;
    for (const spot of RING_SPOTS) {
      const rampX = RAMP_X[spot.ramp];
      const lipHeight = groundAt(rampX + 110);
      rings.push({ id: `ring-l${lap + 1}-r${spot.ramp + 1}`, lap: lap + 1, x: offset + rampX + spot.dx, y: lipHeight + spot.lift, taken: false });
    }
  }

  function resetPickups() {
    for (const coin of coins) coin.taken = false;
    for (const ring of rings) ring.taken = false;
  }

  return {
    seed,
    lapLength: LAP,
    laps: RACE.laps,
    groundAt,
    slopeAt,
    ramps,
    pads,
    oils,
    barriers,
    coins,
    rings,
    resetPickups,
  };
}
