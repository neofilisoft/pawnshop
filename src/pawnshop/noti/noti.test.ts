import { describe, it, expect } from 'vitest';
import { Lua } from '../../lua';
import { Kind, STEP, World } from '../../world';
import { FLOOR_H, GD, GW, ROOM_SPOT, SPOT, buildPlan, findPath, roomAt } from './layout';
import { DIRECTOR_LUA, THANA_LUA } from './scripts';
import { ROOMS } from '../game/engine';
import { EMPTY_VIEW, lookName } from './stage';

const shop = () => {
  const p = buildPlan(Kind), w = new World(GW, GD); w.h.set(p.h); w.kind.set(p.kind);
  // the counter run blocks its tiles, as shop.ts does with solid sprites
  for (let x = 8; x <= 22; x++) w.blocked.add(w.idx(x, 15));
  return w;
};
const walk = (w: World) => (x: number, z: number) => w.walkable(x, z, FLOOR_H * STEP);

describe('NoTi shop floor plan', () => {
  it('every room spot is standing room inside its own room', () => {
    const w = shop();
    for (const r of ROOMS) { const [x, z] = ROOM_SPOT[r]; expect(walk(w)(x, z), r).toBe(true); expect(roomAt(x, z), r).toBe(r); }
  });
  it('every room can walk to every other room, so the Lua route never comes back empty', () => {
    const w = shop();
    for (const a of ROOMS) for (const b of ROOMS) {
      if (a === b) continue;
      const path = findPath(walk(w), [...ROOM_SPOT[a]], [...ROOM_SPOT[b]]);
      expect(path.length, `${a} -> ${b}`).toBeGreaterThan(0);
      const last = path[path.length - 1]; expect(last).toEqual([...ROOM_SPOT[b]]);
    }
  });
  it('customers, the courier and the owners all have a place to stand on the customer side of the counter', () => {
    const w = shop(), spots = [SPOT.customer, SPOT.door, SPOT.courierEnter, SPOT.owners[0], SPOT.owners[1], SPOT.waiting];
    for (const [x, z] of spots) expect(walk(w)(x, z), `${x},${z}`).toBe(true);
    expect(SPOT.customer[1]).toBeGreaterThan(15); // south of the counter run
    expect(ROOM_SPOT.counter[1]).toBeLessThan(15); // staff stands north of it
  });
});

describe('NoTi Lua scripts', () => {
  it('compile with the engine Lua', () => {
    const L = new Lua(() => {});
    expect(() => L.load(THANA_LUA, 'thana.lua')).not.toThrow();
    expect(() => L.load(DIRECTOR_LUA, 'director.lua')).not.toThrow();
  });
  it('the director only reads fields the stage view provides', () => {
    const used = [...DIRECTOR_LUA.matchAll(/\bv\.(\w+)/g)].map((m) => m[1]);
    const provided = ['customerSprite', 'hell', 'monsters', 'nm', 'customerId', 'courier', 'courierGhost', 'reflect', 'owners', 'waiting', 'lingers', 'haunt', 'parcels', 'ghostParcel', 'envelope', 'knock', 'qslot', 'tiwa', 'anomaly', 'dark', 'reflectSprite', 'queue', 'nq', 'waiters', 'nw'];
    for (const k of new Set(used)) expect(provided, k).toContain(k);
  });
  it('look names are stable per look and differ between looks', () => {
    const a = { skin: 0, hair: 1, coat: 2, style: 0 }, b = { ...a, coat: 3 };
    expect(lookName(a)).toBe(lookName({ ...a })); expect(lookName(a)).not.toBe(lookName(b));
    expect(EMPTY_VIEW.room).toBe('counter');
  });
});

import { CINE_SCENES } from './cinescenes';
import { CUTSCENE_IDS } from '../game/cutscenes';
import { ENDING_SCENES, INTRO, VIGNETTES } from '../i18n';
describe('cutscenes run on the NoTi stage', () => {
  it('every vignette, ending and the intro has a scene', () => {
    for (const id of [...CUTSCENE_IDS, ...Object.keys(ENDING_SCENES), 'intro']) expect(typeof (CINE_SCENES as Record<string, unknown>)[id], id).toBe('function');
  });
  it('the story text is still the original script', () => {
    expect(Object.keys(VIGNETTES).sort()).toEqual([...CUTSCENE_IDS].sort());
    expect(Object.keys(ENDING_SCENES).sort()).toEqual(['bad', 'good', 'hellord', 'madness', 'normal', 'pawnman', 'secret', 'true']);
    expect(INTRO.length).toBeGreaterThan(2);
  });
});

describe('secret content', () => {
  it('has scenes for the new cutscenes and keeps the public ending list at five', async () => {
    const { CINE_SCENES } = await import('./cinescenes');
    const { ENDING_ORDER, SECRET_ENDINGS, HELL_SCENES, ENDING_SCENES } = await import('../i18n');
    for (const id of ['hell', 'pawnman', 'scare1', 'scare2'] as const) expect(CINE_SCENES[id]).toBeTypeOf('function');
    expect(ENDING_ORDER).toHaveLength(5);
    expect(ENDING_ORDER).not.toContain('pawnman');
    expect(SECRET_ENDINGS).toEqual(['pawnman', 'true', 'hellord']);
    expect(HELL_SCENES.torment.length).toBeGreaterThan(3);
    expect(HELL_SCENES.servant.length).toBeGreaterThan(3);
    expect(ENDING_SCENES.pawnman.some((l) => l.th.includes('ไล่ออก'))).toBe(true);
  });
  it('phone codes are the documented ones', async () => {
    const d = await import('../devpanel');
    expect([d.POLICE_NUMBER, d.DEV_NUMBER, d.PRANK_NUMBER, d.TIWA_NUMBER, d.HELL_NUMBER, d.PAWNMAN_NUMBER]).toEqual(['191', '444', '555', '999', '000', '*777*888#']);
  });
});
