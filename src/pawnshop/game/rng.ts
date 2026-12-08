export interface Rng { next(): number; int(a: number, b: number): number; pick<T>(a: readonly T[]): T; chance(p: number): boolean; state(): number }
export function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (a, b) => a + Math.floor(next() * (b - a + 1)), pick: (a) => a[Math.floor(next() * a.length)], chance: (p) => next() < p, state: () => s };
}
