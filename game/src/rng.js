// Seeded randomness for The Cartographer's Descent.
// Every maze is grown from one 32-bit seed, so a seed is a shareable map:
// type the same seed and you chart the same labyrinth.

/** Hash any string (a seed word, a date) into a 32-bit unsigned integer. */
export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Final avalanche so nearby seeds ("map1", "map2") diverge completely.
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
}

/** mulberry32: a tiny, fast, well-distributed PRNG. Returns floats in [0, 1). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A friendlier wrapper around makeRng with the helpers the game needs. */
export class Random {
  constructor(seed) {
    this.next = makeRng(seed);
  }
  /** Float in [0, 1). */
  float() {
    return this.next();
  }
  /** Float in [min, max). */
  range(min, max) {
    return min + this.next() * (max - min);
  }
  /** Integer in [min, max], both ends included. */
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  /** True with probability p. */
  chance(p) {
    return this.next() < p;
  }
  /** One element of a non-empty array. */
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }
  /** In-place Fisher-Yates shuffle; returns the same array. */
  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
}

/** Today's daily-chart seed word, e.g. "daily-2026-12-13". Local date, so the
 *  chart turns over at the player's midnight. */
export function dailySeedWord(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `daily-${y}-${m}-${d}`;
}

/** A short pronounceable seed word for a fresh random chart. */
const SYLLABLES = [
  'ash', 'bel', 'cor', 'dun', 'elm', 'fen', 'gal', 'hal', 'ink', 'jor',
  'kel', 'lor', 'mar', 'nor', 'ost', 'pel', 'quil', 'ryn', 'sel', 'tor',
  'ul', 'ves', 'wyn', 'yor', 'zel', 'bri', 'cas', 'dor', 'esk', 'fal',
];
export function randomSeedWord(rng = new Random((Math.random() * 2 ** 32) >>> 0)) {
  const a = rng.pick(SYLLABLES);
  const b = rng.pick(SYLLABLES);
  return `${a}${b}-${rng.int(10, 99)}`;
}
