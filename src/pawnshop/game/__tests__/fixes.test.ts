import { describe, it, expect } from 'vitest';
import { callNext, decide, decideEnding, forceEvent, inspect, newGame, openShelf5, prepAction, resolveEvent } from '../engine';
import { correctAction } from '../rules';
import type { GameState } from '../types';
import { closeGo, prepGo } from './helpers';

const open = (seed: number) => {
  let g = newGame(seed);
  for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a);
  while (g.prep.t > 0) g = prepAction(g, 'wait');
  return prepAction(g, 'open');
};
/** หาลูกค้าที่เป็นคนจำนำปกติ (ข้ามคนอื่นด้วยวิธีที่ถูกต้อง) */
function nextCleanPawn(g: GameState): GameState {
  for (let i = 0; i < 60; i++) {
    g = callNext(g);
    const c = g.customer;
    if (!c) continue;
    if (c.kind === 'pawn' && c.triggers.length === 0) return g;
    g = decide(g, correctAction(c));
  }
  throw new Error('no clean pawn customer found');
}
const lockStorage = (g: GameState) => { g = structuredClone(forceEvent(g, 'knock')); g.event = { type: 'knock', count: 3, voice: false }; return resolveEvent(g, 'lock'); };

describe('บั๊ก: ห้องเก็บถูกล็อกหลังเสียงเคาะ 3 ครั้ง', () => {
  it('เลือกถาดผ้าดำสำหรับของทั่วไปไม่ถูกปรับว่าจัดเก็บผิดชั้น และของเข้าตู้เซฟใต้เคาน์เตอร์', () => {
    let g = lockStorage(open(4)); expect(g.flags.storageLocked).toBe(true);
    g = nextCleanPawn(g); g = inspect(g, 'id'); g = inspect(g, 'item');
    const before = g.violations.length;
    g = decide(g, { act: 'accept', pct: 75, shelf: 'tray' });
    expect(g.violations.length).toBe(before); expect(g.inventory.at(-1)?.shelf).toBe(0);
  });
  it('เลือกตู้เซฟ (0) หรือไม่เลือกเลยก็ผ่าน ไม่ละเมิด', () => {
    for (const shelf of [0, undefined]) {
      let g = lockStorage(open(6)); g = nextCleanPawn(g); g = inspect(g, 'id'); g = inspect(g, 'item');
      g = decide(g, { act: 'accept', pct: 75, shelf }); expect(g.violations).toEqual([]); expect(g.inventory.at(-1)?.shelf).toBe(0);
    }
  });
  it('ถ้าไม่ได้ล็อก การเลือกถาดผ้าดำให้ของทั่วไปยังเป็นข้อผิดพลาดตามเดิม', () => {
    let g = nextCleanPawn(open(4)); g = inspect(g, 'id'); g = inspect(g, 'item');
    g = decide(g, { act: 'accept', pct: 75, shelf: 'tray' }); expect(g.violations.some((v) => v.msg.includes('ผิดชั้น'))).toBe(true);
  });
});

describe('ฉากจบ: สติหมดต่างจากละเมิดร้ายแรงสองครั้ง', () => {
  it('สติเหลือ 0 → madness', () => {
    let g = structuredClone(open(1)); g.sanity = 5; g = openShelf5(g);
    expect(g.phase).toBe('ending'); expect(g.ending).toBe('madness');
    expect(decideEnding({ ...g, sanity: 0, violations: [] })).toBe('madness');
  });
  it('ละเมิดร้ายแรงครบสองครั้งขณะที่สติยังเหลือ → bad', () => {
    let g = openShelf5(open(1)); expect(g.ending).toBeNull(); g = openShelf5(g);
    expect(g.ending).toBe('bad'); expect(g.sanity).toBeGreaterThan(0);
  });
});

import { newGame as _ng, passTime, CLOCK_MS, SHIFT_END as _SE } from '../engine';
describe('เวลาเดินเอง', () => {
  it('1 นาทีเกม = 2 วินาทีจริง และ passTime ไม่ทำอะไรนอกกะ', () => {
    expect(CLOCK_MS).toBe(2000);
    const g = _ng(7); const same = passTime(g, 1); expect(same.minute).toBe(g.minute);
  });
  it('ในกะ เดินทีละนาทีจนถึง 05:00 แล้วเข้าขั้นปิดร้านหรือมีเหตุการณ์คั่น', () => {
    let s = _ng(7); s = { ...s, phase: 'shift', minute: 0 } as typeof s;
    for (let i = 0; i < _SE + 5 && s.phase === 'shift'; i++) s = passTime(s, 1);
    expect(s.phase).not.toBe('shift'); expect(s.minute).toBeLessThanOrEqual(_SE);
  });
});
