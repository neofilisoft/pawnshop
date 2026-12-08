import { describe, expect, it } from 'vitest';
import { devEndShift, devEnding, devJumpNight, devOdd, devOpenShop, devSet, devSpawnRegular, newGame, offerEligible } from '../engine';

describe('โหมดผู้พัฒนา', () => {
  it('ข้ามไปคืน 7 แล้วเปิดร้านทันที ข้อเสนอทิวาใช้ได้ และปิดกะได้', () => {
    let g = devJumpNight(newGame(11), 7); expect(g.night).toBe(7); expect(g.phase).toBe('prep'); expect(offerEligible(g)).toBe(true); expect(g.sanity).toBe(100);
    g = devOpenShop(g); expect(g.phase).toBe('shift'); expect(g.minute).toBe(0);
    g = devEndShift(g); expect(['closing', 'event'].includes(g.phase) || g.minute >= 300).toBe(true);
  });
  it('ลูกค้าประจำถูกเรียกได้ และไม่ทำให้ night/arrived เพี้ยน', () => {
    let g = devOpenShop(devJumpNight(newGame(3), 2)); const n = g.night, a = g.arrived;
    g = devSpawnRegular(g, 'wirot', 1); expect(g.customer?.recur).toBe('wirot'); expect(g.night).toBe(n); expect(g.arrived).toBe(a);
  });
  it('ตั้งค่าและบังคับฉากจบ/เรื่องแปลกได้ ค่าอยู่ในช่วง', () => {
    let g = devSet(newGame(1), { sanity: 500, anomaly: -4, cash: -1 }); expect([g.sanity, g.anomaly, g.cash]).toEqual([100, 0, 0]);
    g = devOdd(g, 'scare'); expect(g.odd?.kind).toBe('scare'); g = devEnding(g, 'secret'); expect(g.phase).toBe('ending'); expect(g.ending).toBe('secret');
  });
});
