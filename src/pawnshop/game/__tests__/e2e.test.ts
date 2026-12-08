import { describe, it, expect } from 'vitest';
import { ackCutscene, callNext, canDecide, closeAction, decide, inspect, moveTo, newGame, nextNight, openShelf5, prepAction, resolveEvent, SHIFT_END, waitingRooms } from '../engine';
import { correctAction } from '../rules';
import type { GameState } from '../types';
import { closeGo, prepGo } from './helpers';

function answer(g: GameState): GameState {
  const e = g.event!;
  if (e.type === 'knock') return resolveEvent(g, ({ 1: 'continue', 3: 'lock', 5: 'lights' } as const)[e.count]);
  if (e.type === 'courier') return resolveEvent(g, e.ghost ? 'callOwner' : 'sign');
  if (e.type === 'staffItem') return resolveEvent(g, 'record');
  if (e.type === 'offer') return resolveEvent(g, 'accept');
  if (e.stage === 'choose') return resolveEvent(g, 'lock');
  if (e.stage === 'phone') return resolveEvent(g, e.rings === 1 ? 'answer' : 'ignore');
  return resolveEvent(g, 'pick' + e.real);
}

/** จำลองผู้เล่นที่ทำถูกทุกกฎ ตลอดกะ 00:00–05:00 ครบ 7 คืน */
function playAll(seed: number) {
  let g = newGame(seed), guard = 0, customers = 0;
  while (g.phase !== 'ending' && guard++ < 20000) {
    if (g.phase === 'prep') { if (g.cutscene) g = ackCutscene(g); for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a); while (g.prep.t > 0) g = prepAction(g, 'wait'); g = prepAction(g, 'open'); }
    else if (g.phase === 'event') g = answer(g);
    else if (g.phase === 'shift') {
      if (!g.customer) {
        const w = waitingRooms(g); // เหตุการณ์ค้นพบรออยู่ (กล่องชื่อพนักงานที่ล็อกเกอร์ / ข้อเสนอของทิวาที่ห้องผู้จัดการ) → เดินไปดู
        if (w.length) g = moveTo(g, w[0]); else if (g.room !== 'counter') g = moveTo(g, 'counter'); else g = callNext(g);
        continue;
      }
      const c = g.customer, d = correctAction(c), se = g.session;
      if (d.act !== 'callOwner') {
        if (!se.mirror) { g = inspect(g, 'mirror'); continue; }
        if (!se.id) { g = inspect(g, 'id'); continue; }
        if (!se.item) { g = inspect(g, 'item'); continue; }
        if (c.ticket && !se.ticket) { g = inspect(g, 'ticket'); continue; }
      }
      expect(canDecide(g, d)).toBeNull();
      customers++; g = decide(g, d);
    } else if (g.phase === 'closing') {
      for (const a of ['door', 'cash', 'inv', 'env', 'cctv', 'leave'] as const) { if (a === 'env' && g.envelope === 0) continue; g = closeGo(g, a); }
    } else if (g.phase === 'summary') g = nextNight(g);
  }
  return { g, customers, guard };
}

describe('E2E: เล่นครบ 7 คืน เวลา 00:00–05:00 ไม่ซอฟต์ล็อก', () => {
  for (const seed of Array.from({ length: 20 }, (_, i) => i + 1)) {
    it(`seed ${seed}: จบเกมด้วยฉากจบดี/ลับ และไม่มีการละเมิด`, () => {
      const { g, customers, guard } = playAll(seed);
      expect(guard).toBeLessThan(20000);
      expect(g.phase).toBe('ending');
      expect(g.night).toBe(7);
      expect(customers).toBeGreaterThan(50);
      expect(g.violations).toEqual([]);
      expect(['good', 'secret']).toContain(g.ending);
      expect(g.minute).toBe(SHIFT_END);
    });
  }
  it('ละเมิดร้ายแรง 2 ครั้ง → Bad Ending (ทรัพย์สินหมายเลข 5) ไม่ใช่ Game Over ทันทีที่ครั้งแรก', () => {
    let g = newGame(9); for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a);
    while (g.prep.t > 0) g = prepAction(g, 'wait'); g = prepAction(g, 'open');
    g = openShelf5(g); expect(g.phase).toBe('shift'); expect(g.ending).toBeNull();
    g = openShelf5(g); expect(g.phase).toBe('ending'); expect(g.ending).toBe('bad');
  });
  it('การละเมิดกฎข้อ 1 ระดับ 2 ไม่ทำให้ Game Over ทันที เกมเล่นต่อได้', () => {
    let g = newGame(5); g = structuredClone(g); g.night = 7;
    g = prepGo(g, 'lock'); g = prepGo(g, 'light'); g = prepGo(g, 'cctv'); g = prepAction(g, 'open');
    expect(g.violations.length).toBe(1); expect(g.phase).toBe('shift');
  });
});

describe('E2E: เส้นทาง Secret ผ่านการเดินห้อง', () => {
  it('อย่างน้อยหนึ่งใน 20 seed จบ secret (บอตต้องเดินไปห้องล็อกเกอร์เจอกล่องชื่อพนักงาน และไปห้องผู้จัดการรับข้อเสนอของทิวา)', () => {
    let secret = 0;
    for (let seed = 1; seed <= 20; seed++) if (playAll(seed).g.ending === 'secret') secret++;
    expect(secret).toBeGreaterThan(0);
  });
});
