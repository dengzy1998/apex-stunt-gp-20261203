// random.js — deterministic seeded randomness. The track, the coin arcs, the
// canyon speckles and the rival quirks all come from one seed, so every run
// of the game builds the identical Neon Canyon Circuit.
export function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A small random helper object bound to one seed. */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}

/** Smoothstep blend between 0 and 1. */
export function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Cosine interpolation between a and b. */
export function lerpCosine(a, b, t) {
  const u = (1 - Math.cos(t * Math.PI)) / 2;
  return a + (b - a) * u;
}

// ---- value-noise helpers used to roughen the canyon strata ----

/** Deterministic 1D value noise in [0, 1] from an integer lattice. */
export function valueNoise1D(index, seed) {
  const hashed = hashSeed(`${seed}:${index}`);
  return mulberry32(hashed)();
}

/** A deterministic speckle field: n points in a band, for rock texture. */
export function makeSpeckles(seed, count, xMin, xMax, yMin, yMax) {
  const rng = makeRng(hashSeed(`speckle:${seed}`));
  const points = [];
  for (let i = 0; i < count; i++) {
    points.push({
      x: rng.range(xMin, xMax),
      y: rng.range(yMin, yMax),
      r: rng.range(0.6, 2.2),
      a: rng.range(0.12, 0.4),
    });
  }
  return points;
}
