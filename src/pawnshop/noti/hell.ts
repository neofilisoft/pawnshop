import type { Engine } from '../../engine';
import { paintURL } from '../../sprite';

/** Secret underworld mode: random monster look-alikes of the customers. Pure drawing, screen-only (Math.random is fine here). */
export const MONSTER_KINDS = ['ghost', 'bloody', 'beast', 'tall', 'eyes', 'demon'] as const;
export type MonsterKind = (typeof MONSTER_KINDS)[number];
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const SKINS = ['#d8d4c8', '#c9c4b8', '#b9c4bd', '#d4c0b8', '#aab0a8'];

/** Draws one monster. Returns [w, h] of the pixel sheet so the caller can size the sprite. */
export function monsterDims(kind: MonsterKind): [number, number] { return kind === 'tall' ? [12, 24] : kind === 'beast' ? [18, 14] : [16, 16]; }
export function drawMonster(x: CanvasRenderingContext2D, kind: MonsterKind) {
  const r = (c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const skin = pick(SKINS), blood = pick(['#8a0f12', '#a01418', '#6e0a0c']), bw = 1 + Math.floor(Math.random() * 3);
  const drip = (px: number, py: number, n: number) => { for (let i = 0; i < n; i++) r(blood, px + (i % 2), py + i, 1, 1); };
  if (kind === 'ghost') {
    r('#e6e6ee', 4, 2, 8, 12); r('#e6e6ee', 3, 6, 10, 8); for (let i = 0; i < 5; i++) r('#e6e6ee', 3 + i * 2, 14 + (i % 2), 2, 1);
    r('#111118', 5, 5, 2, 3); r('#111118', 9, 5, 2, 3); r('#111118', 7, 10, 2, 3); drip(5, 8, 5 + bw); drip(10, 8, 4); r(blood, 6, 9, 1, 2);
  } else if (kind === 'bloody') {
    r('#3a3030', 4, 9, 8, 6); r(skin, 4, 2, 8, 7); r('#1a1414', 4, 1, 8, 3); r('#111', 5, 5, 2, 2); r('#c82020', 9, 5, 2, 2); r('#111', 6, 8, 4, 1);
    r(blood, 4, 4 + bw, 3, 4); r(blood, 8, 9, 4, 3); r(blood, 5, 11, 2, 4); r(blood, 7, 8, 1, 3); r(skin, 2, 10, 2, 5); r(skin, 12, 10, 2, 5); r(blood, 2, 13, 2, 2);
  } else if (kind === 'beast') {
    r('#2a1418', 2, 5, 14, 8); r('#3a1a20', 1, 7, 16, 5); r('#2a1418', 4, 2, 10, 5); r('#e8d8b8', 3, 0, 1, 3); r('#e8d8b8', 14, 0, 1, 3);
    r('#f2c14d', 5, 4, 2, 1); r('#f2c14d', 8, 3, 2, 1); r('#f2c14d', 11, 4, 2, 1); r('#e8e0d0', 6, 7, 1, 2); r('#e8e0d0', 9, 7, 1, 2); r('#e8e0d0', 12, 7, 1, 2);
    r('#2a1418', 2, 12, 2, 2); r('#2a1418', 14, 12, 2, 2); r(blood, 7, 8, 3, 2);
  } else if (kind === 'tall') {
    r('#14141a', 4, 8, 4, 14); r(skin, 3, 0, 6, 8); r('#111', 4, 3, 1, 2); r('#111', 7, 3, 1, 2); r('#111', 5, 6, 2, 1); r('#14141a', 1, 8, 2, 14); r('#14141a', 9, 8, 2, 14); r(skin, 1, 20, 2, 3); r(skin, 9, 20, 2, 3); r(blood, 5, 5, 1, 4);
  } else if (kind === 'eyes') {
    r('#3a2038', 3, 4, 10, 10); r('#3a2038', 5, 2, 6, 14);
    for (let i = 0; i < 7; i++) { const ex = 4 + (i * 5) % 9, ey = 4 + (i * 3) % 8; r('#fff', ex, ey, 2, 2); r('#c01010', ex + (i % 2), ey, 1, 1); }
    r('#111', 6, 12, 4, 1); r(blood, 7, 13, 1, 3);
  } else {
    r('#6a1010', 4, 5, 8, 10); r('#3a0808', 3, 8, 10, 7); r('#e8e0d0', 4, 1, 8, 5); r('#111', 5, 3, 2, 2); r('#111', 9, 3, 2, 2); r('#111', 7, 5, 2, 1); r('#e8e0d0', 3, 0, 1, 2); r('#e8e0d0', 12, 0, 1, 2);
    r('#6a1010', 2, 0, 1, 2); r('#6a1010', 13, 0, 1, 2); r('#f2c14d', 6, 6, 4, 1); r(blood, 7, 9, 2, 4);
  }
}
export interface HellMon { name: string; size: [number, number]; url: string }
export function makeMonsters(eng: Engine, n: number): HellMon[] {
  const out: HellMon[] = [];
  for (let i = 0; i < n; i++) {
    const kind = pick(MONSTER_KINDS), [w, h] = monsterDims(kind), name = `hell-${Math.floor(Math.random() * 1e9).toString(36)}`;
    const pu = paintURL(w, h, 1, (x) => drawMonster(x, kind)), url = pu.url; eng.assets.add('sprite', name, pu);
    out.push({ name, size: [w / 16, h / 16], url });
  }
  return out;
}
