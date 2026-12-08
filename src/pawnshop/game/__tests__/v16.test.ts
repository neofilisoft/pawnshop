import { describe, expect, it } from 'vitest';
import { ASK_DOOR, ODD, ODD_MAX, checkParcels, moveTo, newGame, passTime, prepAction, callNext, queueLooks, queueSlots, queueSize, waiterLooks } from '../engine';
import type { GameState } from '../types';

const shift = (seed = 11, night = 3): GameState => ({ ...newGame(seed), phase: 'shift', minute: 0, night, customer: null, event: null, queue: [], cutscene: null });

describe('เรื่องแปลกตอนไม่เรียกลูกค้า', () => {
  it('เกิดได้ แต่ไม่เพิ่มค่าผิดปกติ ไม่ลดสติ ไม่ละเมิด และไม่แตะ rng หลัก', () => {
    let hit = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let g = shift(seed); const before = { a: g.anomaly, s: g.sanity, v: g.violations.length, rng: g.rng };
      for (let i = 0; i < 250 && g.phase === 'shift'; i++) g = passTime(g, 1);
      expect(g.anomaly).toBe(before.a); expect(g.sanity).toBe(before.s); expect(g.violations.length).toBe(before.v); expect(g.rng).toBe(before.rng);
      expect(g.odd!.n).toBeLessThanOrEqual(ODD_MAX); if (g.odd!.n > 0) hit++;
      expect(Object.keys(ODD)).toContain(g.odd!.n ? g.odd!.kind : Object.keys(ODD)[0]);
    }
    expect(hit).toBeGreaterThan(20);
  });
  it('ไม่เกิดตอนมีลูกค้าอยู่ที่เคาน์เตอร์', () => {
    let g = shift(5); g = { ...g, customer: { } as never };
    for (let i = 0; i < 100; i++) g = passTime(g, 1);
    expect(g.odd!.n).toBe(0);
  });
});

describe('ว่างเกิน 10 วินาที (5 นาทีเกม) หลังจบดีล', () => {
  it('ไม่เกินเกณฑ์ไม่เกิด / พอครบ 5 นาทีเกิดเรื่องแปลกทันที และซ้ำทุก 5 นาที', () => {
    let g = shift(7); g = passTime(g, 1); // ตั้งจุดเริ่มนับ
    for (let i = 0; i < 4; i++) g = passTime(g, 1);
    expect(g.odd!.n).toBe(0);
    g = passTime(g, 1); expect(g.odd!.n).toBe(1);
    for (let i = 0; i < 5; i++) g = passTime(g, 1);
    expect(g.odd!.n).toBe(2);
  });
  it('มีเหตุ scare ได้ โดยไม่แตะ anomaly/sanity/violations/rng', () => {
    const kinds = new Set<string>(); let rngOk = true;
    for (let seed = 1; seed <= 60; seed++) {
      let g = shift(seed); const r0 = g.rng, a0 = g.anomaly, s0 = g.sanity;
      for (let i = 0; i < 120 && g.phase === 'shift'; i++) { g = passTime(g, 1); if (g.odd?.kind) kinds.add(g.odd.kind); }
      if (g.rng !== r0 || g.anomaly !== a0 || g.sanity !== s0 || g.violations.length) rngOk = false;
    }
    expect(rngOk).toBe(true); expect(kinds.has('scare')).toBe(true);
  });
});

describe('สอบถามคนหน้าประตู', () => {
  const prep = (): GameState => { const g = newGame(3); return { ...g, phase: 'prep', room: 'front', prep: { ...g.prep, knocker: true, t: 1 } }; };
  it('ทุกครั้งที่ถามได้บทสนทนาต่างกัน ไม่มีโทษ', () => {
    let g = prep(); const seen = new Set<string>(); const log0 = g.log.length;
    for (let i = 0; i < ASK_DOOR.length; i++) { g = prepAction(g, 'ask'); seen.add(g.log[g.log.length - 1]); }
    expect(seen.size).toBe(ASK_DOOR.length); expect(g.violations.length).toBe(0); expect(g.anomaly).toBe(0); expect(g.log.length).toBeGreaterThan(log0);
  });
  it('ไม่มีคนรอ → ได้ยินแต่เสียงฝน และต้องอยู่หน้าร้านจึงถามได้', () => {
    let g = prep(); g = { ...g, prep: { ...g.prep, knocker: false } }; g = prepAction(g, 'ask'); expect(g.log[g.log.length - 1]).toContain('เสียงฝน');
    const at = { ...prep(), room: 'counter' as const }; expect(prepAction(at, 'ask').prep.asked).toBeUndefined();
  });
});

describe('คนยืนรอ', () => {
  it('คิวจริง: 0-5 คน คงที่ตาม seed ไม่แตะ state ท้ายกะไม่มีคิว', () => {
    const sizes = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) for (let m = 0; m < 285; m += 10) { const g = { ...shift(seed), minute: m }; const n = queueSize(g); sizes.add(n); expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(5); expect(queueLooks(g).length).toBe(n); expect(queueSlots(g)).toEqual(queueSlots(g)); expect(new Set(queueSlots(g)).size).toBe(n); }
    expect([...sizes].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    const g = shift(9); const before = JSON.stringify(g); queueLooks(g); queueSlots(g); expect(JSON.stringify(g)).toBe(before);
    expect(queueSize({ phase: 'shift', minute: 290 })).toBe(0); expect(queueSize({ phase: 'prep', minute: 0 })).toBe(0);
  });
  it('คนหัวแถวคือลูกค้าคนถัดไปที่เดินเข้ามาจริง และคนถัดมาขยับขึ้นมาแทน', () => {
    let checked = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let g: GameState = { ...shift(seed), minute: 5, room: 'counter' }; const q = queueLooks(g); if (!q.length) continue;
      g = callNext(g); expect(g.customer!.look).toEqual(q[0]); checked++;
      if (q.length > 1 && queueSize(g) >= q.length - 1 && g.minute === 11) expect(queueLooks(g)[0]).toEqual(q[1]);
    }
    expect(checked).toBeGreaterThan(30);
  });
  it('คนรอหน้าประตูตอนเตรียมร้าน 2 คน (คืน 4+ เป็น 3 คน)', () => {
    const g = newGame(3); const w = (n: number) => waiterLooks({ ...g, night: n, phase: 'prep', prep: { ...g.prep, knocker: true, t: 1 } }).length;
    expect(w(2)).toBe(2); expect(w(5)).toBe(3); expect(waiterLooks({ ...g, prep: { ...g.prep, knocker: false } })).toEqual([]);
  });
});

describe('ตรวจพัสดุ', () => {
  it('ต้องอยู่ห้องล็อกเกอร์ และบอกถ้ากล่องเย็นผิดปกติ ไม่มีโทษ', () => {
    let g = shift(4); g = { ...g, parcels: [{ label: 0, ghost: true }, { label: 1, ghost: false }] };
    expect(checkParcels(g).log.length).toBe(g.log.length); // อยู่เคาน์เตอร์: ไม่ทำอะไร
    g = moveTo(g, 'locker'); const m0 = g.minute; g = checkParcels(g);
    expect(g.log.join('\n')).toContain('พัสดุ 2 ชิ้น'); expect(g.log.join('\n')).toContain('เย็นจัด'); expect(g.violations.length).toBe(0); expect(g.minute).toBe(m0 + 1);
  });
  it('กล่องปกติ → แห้งและอุณหภูมิปกติ', () => {
    let g = moveTo({ ...shift(4), parcels: [{ label: 2, ghost: false }] }, 'locker'); g = checkParcels(g); expect(g.log.join('\n')).toContain('แห้งและอุณหภูมิปกติ');
  });
});
