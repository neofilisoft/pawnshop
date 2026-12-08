import { describe, expect, it } from 'vitest';
import { EGGS, varyAnswers } from '../talk';
import { genCustomer } from '../generator';
import { makeRng } from '../rng';
import { newGame, tiwaHere } from '../engine';
import { trEn } from '../en';

describe('บทตอบตอนสอบถามหลากหลาย + อีสเตอร์เอ้ก', () => {
  it('ไม่แตะช่องที่เป็นเบาะแสของกฎ และให้ผลเท่าเดิมกับ key เดิม', () => {
    const base = ['a', 'b', 'c']; const fixed = new Set([1]);
    for (let i = 0; i < 100; i++) { const o = varyAnswers(base, fixed, 'k' + i, 'gold', 3); expect(o[1]).toBe('b'); expect(varyAnswers(base, fixed, 'k' + i, 'gold', 3)).toEqual(o); }
  });
  it('มีบทใหม่หลายแบบ และอีสเตอร์เอ้กโผล่ราว 1 ใน 10 และทุกบทมีคำแปลอังกฤษ', () => {
    const seen = new Set<string>(); let eggs = 0; const N = 600;
    for (let i = 0; i < N; i++) {
      const g = { ...newGame(i + 1), night: 1 + (i % 7), arrived: i % 9 }; const c = genCustomer(g, makeRng(i + 7));
      let egg = false; for (const a of c.answers) { seen.add(a); if (EGGS.some((e) => e[0] === a)) egg = true; expect(/[ก-๙]/.test(trEn(a)) && !a.startsWith('เ')).toBe(false); }
      if (egg) eggs++;
    }
    expect(seen.size).toBeGreaterThan(40); expect(eggs).toBeGreaterThan(N * 0.04); expect(eggs).toBeLessThan(N * 0.2);
  });
  it('ทิวาไม่อยู่ร้านตอนเริ่ม', () => { expect(tiwaHere(newGame(1))).toBe(false); });
});

import { REGULARS, TIWA_NOTES, visitAt } from '../recur';
import { RECUR_EN } from '../recur-en';
import { computeTriggers } from '../rules';
describe('ลูกค้าประจำ โน้ตทิวา', () => {
  it('ลูกค้าประจำโผล่ถูกคืน/ลำดับ ปกติ ไม่มีกฎผิด และมีคำแปลครบ', () => {
    for (const r of REGULARS) for (const v of r.visits) {
      const g = { ...newGame(5), night: v.night, arrived: v.at }; const c = genCustomer(g, makeRng(v.night * 31 + v.at));
      expect(c.recur).toBe(r.id); expect(c.name).toBe(r.name); expect(c.idDoc.status).toBe('MATCH'); expect(c.reflection).toBe(true); expect(c.triggers).toEqual([]); expect(computeTriggers(c)).toEqual([]);
      for (const t of [v.item.name, v.item.note, v.greet, ...v.answers]) expect(RECUR_EN[t], t).toBeTruthy();
      expect(visitAt(v.night, v.at)?.r.id).toBe(r.id);
    }
    expect(REGULARS.every((r) => r.visits.length === 3)).toBe(true);
  });
  it('ไม่มีลูกค้าประจำสองคนชนช่องเดียวกัน และลูกค้าคนแรกของคืนไม่ถูกแทน', () => {
    const seen = new Set<string>(); for (const r of REGULARS) for (const v of r.visits) { const k = v.night + ':' + v.at; expect(seen.has(k)).toBe(false); seen.add(k); expect(v.at).toBeGreaterThan(0); }
  });
  it('โน้ตทิวาขึ้นทุกต้นคืนและมีคำแปล', () => {
    expect(TIWA_NOTES.length).toBe(7); for (const t of TIWA_NOTES) expect(RECUR_EN[t], t).toBeTruthy();
    expect(newGame(3).log.some((l) => String(l).includes('โน้ตของทิวา'))).toBe(true);
  });
});
