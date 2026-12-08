import type { Room } from '../game/types';

/** Floor plan of the shop on the NoTi tile grid. One tile = one world unit. */
export const GW = 31, GD = 29;
export const FLOOR_H = 1, WALL_LOW = 3, WALL_HIGH = 6; // heights in 0.5-unit steps
export const BACK_Z = 1, MID_Z = 11, FRONT_Z = 20, GLASS_Z = 26, WEST_X = 1, EAST_X = 29, SPLIT_X = 12;
/** Doorway tiles cut into the interior walls. */
export const GAPS: { z: number; xs: number[] }[] = [{ z: MID_Z, xs: [6, 7] }, { z: MID_Z, xs: [20, 21] }, { z: FRONT_Z, xs: [14, 15] }, { z: GLASS_Z, xs: [14, 15] }];
/** Counter run (solid tiles) and the staff and customer sides of it. */
export const COUNTER = { z: 15, x0: 8, x1: 22 };
export const SPOT = {
  customer: [15.5, 17.2], door: [15.0, 20.9], behind: [15.5, 13.2], mirror: [25.5, 16.5],
  courierEnter: [15.0, 21.4], owners: [[13.2, 17.4], [17.8, 17.4]], waiting: [15.0, 26.4], figure: [24.5, 13.6],
} as const;
/** Where the player stands when asked to walk to a room. */
export const ROOM_SPOT: Record<Room, [number, number]> = { counter: [15.5, 13.4], manager: [6.5, 6.5], locker: [20.5, 6.5], front: [15.0, 22.6] };

export function roomAt(x: number, z: number): Room {
  if (z < MID_Z + 1) return x < SPLIT_X + 0.5 ? 'manager' : 'locker';
  if (z < FRONT_Z) return 'counter';
  return 'front';
}

const isGap = (x: number, z: number) => GAPS.some((g) => g.z === z && g.xs.includes(x));
export interface Plan { h: Int8Array; kind: Uint8Array; solid: Set<number> }
/** Tile heights: raised floor inside, walls on the outline and between rooms, low street beyond the glass. */
export function buildPlan(Kind: { Grass: number; Stone: number; Path: number; Sand: number }): Plan {
  const h = new Int8Array(GW * GD), kind = new Uint8Array(GW * GD), solid = new Set<number>(), I = (x: number, z: number) => z * GW + x;
  for (let z = 0; z < GD; z++) for (let x = 0; x < GW; x++) {
    const i = I(x, z); let hh = 0, k = Kind.Stone;
    const inside = x >= WEST_X && x <= EAST_X && z >= BACK_Z && z <= GLASS_Z;
    if (inside) {
      hh = FLOOR_H; k = Kind.Path;
      const wall = x === WEST_X || x === EAST_X || z === BACK_Z || z === GLASS_Z || (z === MID_Z) || (z === FRONT_Z) || (x === SPLIT_X && z < MID_Z);
      if (wall && !isGap(x, z)) { hh = x === WEST_X || z === BACK_Z ? WALL_HIGH : WALL_LOW; k = Kind.Stone; }
    } else if (z > GLASS_Z) { hh = 0; k = z > GLASS_Z + 2 ? Kind.Stone : Kind.Sand; }
    else { hh = 0; k = Kind.Grass; }
    h[i] = hh; kind[i] = k;
  }
  // the street beyond the glass cannot be reached: make the first row a low fence line
  for (let x = WEST_X; x <= EAST_X; x++) if (!isGap(x, GLASS_Z)) { h[I(x, GLASS_Z)] = WALL_LOW; }
  for (const g of GAPS.filter((q) => q.z === GLASS_Z)) for (const x of g.xs) { h[I(x, GLASS_Z + 1)] = WALL_LOW; kind[I(x, GLASS_Z)] = Kind.Sand; }
  return { h, kind, solid };
}

/** Breadth-first path over walkable tiles (4-neighbour). Returns tile-centre waypoints, excluding the start. */
export function findPath(walk: (x: number, z: number) => boolean, from: [number, number], to: [number, number]): [number, number][] {
  const sx = Math.floor(from[0]), sz = Math.floor(from[1]), tx = Math.floor(to[0]), tz = Math.floor(to[1]);
  if (sx === tx && sz === tz) return [];
  const prev = new Map<number, number>(), q: number[] = [sz * GW + sx]; prev.set(q[0], -1);
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi], cx = c % GW, cz = (c / GW) | 0;
    if (cx === tx && cz === tz) break;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, nz = cz + dz, n = nz * GW + nx;
      if (nx < 0 || nz < 0 || nx >= GW || nz >= GD || prev.has(n) || !walk(nx + 0.5, nz + 0.5)) continue;
      prev.set(n, c); q.push(n);
    }
  }
  const t = tz * GW + tx; if (!prev.has(t)) return [];
  const out: [number, number][] = []; for (let c = t; c !== -1 && c !== sz * GW + sx; c = prev.get(c)!) out.push([(c % GW) + 0.5, ((c / GW) | 0) + 0.5]);
  out.reverse(); out[out.length - 1] = [to[0], to[1]]; return out;
}

/** The warp shade's dash across the counter (screen-only scare). */
export const WARP = { x0: 8, x1: 23, y: 2.2, z: 17.6 };
