import { Kind, World } from './world';

/** Seeded value-noise terrain generation (Minecraft style: same seed, same world; any area can be sampled without generating the rest). */
function hash2(seed: number, x: number, z: number): number { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function valueNoise(seed: number, x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(seed, xi, zi), b = hash2(seed, xi + 1, zi), c = hash2(seed, xi, zi + 1), d = hash2(seed, xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(seed: number, x: number, z: number, oct = 4): number { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * valueNoise(seed + i * 101, x * f, z * f); n += a; a *= 0.5; f *= 2; } return s / n; }

export interface HellMap { w: number; d: number; border: number; h: Int8Array; kind: Uint8Array; flames: [number, number][]; embers: [number, number][]; pillars: { x: number; z: number; h: number }[] }
/** Hell arena: lava lakes, basalt plateaus, ash ridges, a flat safe spawn clearing and a tall wall ring. (tw x td) is the playable area in tiles. */
export function genHell(seed: number, tw: number, td: number, border = 3): HellMap {
  const w = tw + border * 2, d = td + border * 2, h = new Int8Array(w * d), kind = new Uint8Array(w * d), flames: [number, number][] = [], embers: [number, number][] = [], pillars: HellMap['pillars'] = [];
  const cx = w / 2, cz = d / 2 + 4;
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    const i = z * w + x, edge = x < border || z < border || x >= w - border || z >= d - border;
    if (edge) { h[i] = 9 + Math.floor(hash2(seed, x, z) * 3); kind[i] = Kind.Basalt; continue; }
    const n = fbm(seed, x * 0.06, z * 0.06), r = fbm(seed + 77, x * 0.11, z * 0.11, 3), safe = Math.hypot(x - cx, (z - cz) * 1.2);
    if (safe < 9) { h[i] = 0; kind[i] = Kind.Basalt; continue; }
    if (n < 0.4) { h[i] = -2; kind[i] = Kind.Lava; }
    else if (n < 0.45) { h[i] = -1; kind[i] = Kind.Ash; }
    else if (r > 0.64) { h[i] = Math.min(6, 2 + Math.floor((r - 0.64) * 18)); kind[i] = Kind.Ash; }
    else { h[i] = Math.floor((n - 0.45) * 7); kind[i] = Kind.Basalt; }
  }
  for (let z = border + 1; z < d - border - 1; z++) for (let x = border + 1; x < w - border - 1; x++) {
    const i = z * w + x, hs = hash2(seed + 5, x, z);
    if (kind[i] === Kind.Lava) { if (hs < 0.012) embers.push([x + 0.5, z + 0.5]); else if (hs < 0.03 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => kind[(z + b) * w + x + a] !== Kind.Lava)) flames.push([x + 0.5, z + 0.5]); }
    else if (kind[i] !== Kind.Lava && hs > 0.992 && Math.hypot(x - cx, (z - cz) * 1.2) > 12) pillars.push({ x, z, h: 2.5 + hash2(seed + 9, x, z) * 3 });
  }
  return { w, d, border, h, kind, flames: flames.slice(0, 44), embers: embers.slice(0, 40), pillars: pillars.slice(0, 40) };
}
export function applyMap(world: World, m: HellMap) { world.h.set(m.h); world.kind.set(m.kind); }
export const newHellWorld = (m: HellMap) => { const w = new World(m.w, m.d); applyMap(w, m); return w; };
