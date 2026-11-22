/**
 * Mulberry32 32-bit pseudorandom number generator.
 * Produces a deterministic sequence in [0, 1) from an integer seed.
 */
export function createMulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function next(): number {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic in-place Fisher-Yates shuffle using a seeded PRNG.
 * Returns a new shuffled array without mutating the original.
 */
export function seededShuffle<T>(array: readonly T[], seed: number | bigint): T[] {
  const numericSeed = typeof seed === 'bigint' ? Number(seed & BigInt(0xffffffff)) : seed;
  const prng = createMulberry32(numericSeed);
  const copy = [...array];

  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(prng() * (i + 1));
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }

  return copy;
}
