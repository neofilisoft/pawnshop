import { describe, expect, it } from 'vitest';
import { BOSS_EVERY, FINAL_ROOM, Run, newMeta, metaCost, type Input } from './logic';
import { phoneAction } from '../devpanel';
import { genHell } from '../../worldgen';
import { Kind } from '../../world';
import { W, H } from './logic';

const idle = (o: Partial<Input> = {}): Input => ({ mx: 0, my: 0, ax: 480, ay: 100, fire: false, dash: false, nova: false, ...o });
const sim = (r: Run, sec: number, inp: Input) => { for (let i = 0; i < sec * 60; i++) r.step(1 / 60, inp); };

describe('Hell Lord roguelite', () => {
  it('666 dials the devil', () => { expect(phoneAction('666', 1, false).kind).toBe('devil'); });
  it('is deterministic for a seed', () => {
    const a = new Run(5, newMeta()), b = new Run(5, newMeta()); a.step(1 / 60, idle({ fire: true })); b.step(1 / 60, idle({ fire: true }));
    sim(a, 3, idle({ fire: true })); sim(b, 3, idle({ fire: true }));
    expect(a.enemies.map((e) => [e.kind, Math.round(e.x), Math.round(e.y)])).toEqual(b.enemies.map((e) => [e.kind, Math.round(e.x), Math.round(e.y)]));
    expect(a.kills).toBe(b.kills);
  });
  it('enemies spawn, can be killed, then a boon is offered', () => {
    const r = new Run(1, newMeta()); r.state = 'fight'; r.s.dmg = 500; sim(r, 1.5, idle());
    expect(r.enemies.length).toBeGreaterThan(0);
    for (let i = 0; i < 60 * 40 && r.state === 'fight'; i++) { const e = r.enemies[0]; r.step(1 / 60, idle({ fire: true, ax: e ? e.x : 480, ay: e ? e.y : 100, mx: 0 })); r.hp = r.s.maxHp; }
    expect(r.state).toBe('boon'); expect(r.choices).toHaveLength(3);
    r.pick(0); expect(r.room).toBe(2); expect(r.state).toBe('fight');
  });
  it('dying banks souls into the meta state', () => {
    const m = newMeta(), r = new Run(2, m); r.state = 'fight'; r.hp = 1; r.kills = 10; sim(r, 20, idle());
    expect(r.state).toBe('dead'); expect(m.bank).toBeGreaterThan(0); expect(m.best).toBe(1);
  });
  it('bosses appear every fifth room and the final room is a win condition', () => {
    const r = new Run(3, newMeta()); r.room = BOSS_EVERY - 1; r.nextRoom(); sim(r, 3, idle({})); r.hp = 1e9;
    expect(r.enemies.some((e) => e.kind === 'boss')).toBe(true); expect(FINAL_ROOM % BOSS_EVERY).toBe(0);
  });
  it('meta upgrade cost grows with level', () => { const m = newMeta(); const c0 = metaCost(m, 'hp'); m.hp = 2; expect(metaCost(m, 'hp')).toBeGreaterThan(c0); });
  it('arena is 8x the first version and maps are seeded', () => {
    expect((W * H) / (960 * 600)).toBeGreaterThan(7.9);
    const a = genHell(42, 85, 53), b = genHell(42, 85, 53), c = genHell(43, 85, 53);
    expect(Array.from(a.kind)).toEqual(Array.from(b.kind)); expect(Array.from(a.h)).not.toEqual(Array.from(c.h));
    expect(a.kind.includes(Kind.Lava)).toBe(true); expect(a.flames.length).toBeGreaterThan(0);
  });
  it('spawn clearing is never lava and standing in lava burns', () => {
    const r = new Run(9, newMeta()); expect(r.kindAt(r.px, r.py)).not.toBe(Kind.Lava);
    r.state = 'fight'; const m = r.map; let lx = -1, ly = -1;
    for (let z = 0; z < m.d && lx < 0; z++) for (let x = 0; x < m.w; x++) if (m.kind[z * m.w + x] === Kind.Lava) { lx = (x - m.border + 0.5) * 32; ly = (z - m.border + 0.5) * 32; break; }
    r.spawnQ = []; r.px = lx; r.py = ly; r.inv = 0; const hp = r.hp; for (let i = 0; i < 60; i++) { r.step(1 / 60, idle({ ax: lx, ay: ly })); r.px = lx; r.py = ly; }
    expect(r.hp).toBeLessThan(hp);
  });
  it('winning allows an endless continuation', () => {
    const r = new Run(4, newMeta()); r.state = 'fight'; r.room = 15; r.enemies = []; r.spawnQ = []; r.time = 1; r.step(1 / 60, idle());
    expect(r.state).toBe('won'); r.continueEndless(); expect(r.state).toBe('boon'); r.pick(0); expect(r.room).toBe(16);
  });
  it('hostile projectiles are entities that player bolts destroy', () => {
    const r = new Run(8, newMeta()); r.state = 'fight'; r.spawnQ = []; r.enemies = []; r.px = 1000; r.py = 1000; r.inv = 5;
    r.shots.push({ x: 1000, y: 700, vx: 0, vy: 0, r: 6, dmg: 5, life: 3, mine: false, pierce: 0, homing: 0, hp: 1 });
    r.shots.push({ x: 1000, y: 705, vx: 0, vy: 0, r: 6, dmg: 10, life: 3, mine: true, pierce: 0, homing: 0, hp: 1 });
    r.time = 0; r.step(1 / 60, idle()); expect(r.shots.filter((b) => !b.mine)).toHaveLength(0);
    expect(r.events).toContain('pop');
  });
});
