import { describe, it, expect } from 'vitest';
import { computeTriggers, correctAction, judge } from '../rules';
import { blankSession, callNext, inspect, newGame, prepAction } from '../engine';
const openG = () => { let g = newGame(1); g = { ...g, night: 3 }; for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a); while (g.prep.t > 0) g = prepAction(g, 'wait'); return prepAction(g, 'open'); };
import { genCustomer } from '../generator';
import { makeRng } from '../rng';
import type { Customer } from '../types';
import { closeGo, prepGo } from './helpers';

function cust(over: Partial<Customer> = {}): Customer {
  const look = { skin: 1, hair: 0, coat: 0, style: 0 };
  const c: Customer = {
    id: 'T', name: 'สมชาย ใจดี', kind: 'pawn', look,
    idDoc: { name: 'สมชาย ใจดี', birth: '1/1/2530', expiry: '1/1/2575', masked: '1-XXXX', status: 'MATCH', photo: look, note: '' },
    item: { name: 'โทรศัพท์มือถือ', cat: 'phone', condition: 'ดี', trueValue: 2000, askPrice: 2000, notes: [] },
    behavior: [], reflection: true, greet: '', answers: [], triggers: [], ...over,
  };
  c.triggers = computeTriggers(c);
  return c;
}
const ok = { act: 'accept' as const, pct: 75, shelf: 3 };
const se = blankSession();

describe('กฎข้อ 2 บัตรประชาชน', () => {
  it('ถูกต้อง: บัตรตรงตัว รับได้', () => expect(judge(cust(), ok, se)).toEqual([]));
  it('ถูกต้อง: บัตรคนอื่น → ปฏิเสธ', () => {
    const c = cust({ idDoc: { ...cust().idDoc, status: 'OTHER_PERSON' } });
    expect(correctAction(c).act).toBe('reject');
    expect(judge(c, { act: 'reject' }, se)).toEqual([]);
  });
  it('ละเมิด: รับจำนำทั้งที่บัตรไม่ตรง', () => {
    for (const s of ['OTHER_PERSON', 'PHOTO_MISMATCH', 'ALTERED', 'EXPIRED', 'UNREADABLE'] as const)
      expect(judge(cust({ idDoc: { ...cust().idDoc, status: s } }), ok, se).some((v) => v.rule === 2 && v.level === 2)).toBe(true);
  });
});
describe('กฎข้อ 3 จี้รูปดวงตา', () => {
  const pend = { name: 'สร้อยทองพร้อมจี้รูปดวงตา', cat: 'gold' as const, condition: 'ดี', trueValue: 9000, askPrice: 13000, eyePendant: true, notes: [] };
  it('ถูกต้อง: ปฏิเสธ', () => { const c = cust({ item: pend }); expect(correctAction(c).act).toBe('reject'); expect(judge(c, { act: 'reject' }, se)).toEqual([]); });
  it('ละเมิด: รับจำนำ', () => expect(judge(cust({ item: pend }), { ...ok, shelf: 1 }, se).some((v) => v.rule === 3)).toBe(true));
});
describe('กฎข้อ 4 นาฬิกา 03:33', () => {
  const w = (t: string) => ({ name: 'นาฬิกาพก', cat: 'watch' as const, condition: 'ดี', trueValue: 3000, askPrice: 3000, stoppedAt: t, notes: [] });
  it('ถูกต้อง: เก็บในถาดผ้าดำแยก', () => { const c = cust({ item: w('03:33') }); const d = correctAction(c); expect(d.shelf).toBe('tray'); expect(judge(c, d, se)).toEqual([]); });
  it('ละเมิด: เก็บรวมชั้นนาฬิกา', () => expect(judge(cust({ item: w('03:33') }), { ...ok, shelf: 2 }, se).some((v) => v.rule === 4)).toBe(true));
  it('นาฬิกาหยุดเวลาอื่นเป็นของธรรมดา', () => expect(judge(cust({ item: w('07:12') }), { ...ok, shelf: 2 }, se)).toEqual([]));
});
describe('กฎข้อ 6 ใบรับจำนำ', () => {
  const t = (o = {}) => ({ no: 'P5-1001', holder: 'สมชาย ใจดี', status: 'ACTIVE' as const, staffNamed: false, poa: false, principal: 1000, ...o });
  it('ถูกต้อง: ชื่อตรง คืนได้', () => expect(judge(cust({ kind: 'redeem', ticket: t() }), { act: 'accept' }, se)).toEqual([]));
  it('ถูกต้อง: ชื่อไม่ตรงแต่มีใบมอบอำนาจ', () => expect(judge(cust({ kind: 'redeem', ticket: t({ holder: 'อื่น', poa: true }) }), { act: 'accept' }, se)).toEqual([]));
  it('ละเมิด: ชื่อไม่ตรงไม่มีใบมอบอำนาจ / ชื่อพนักงาน / ไม่มีเลข / สัญญาปิด', () => {
    for (const o of [{ holder: 'อื่น' }, { staffNamed: true, holder: 'ธนา' }, { no: null }, { status: 'CLOSED' as const }]) {
      const c = cust({ kind: 'redeem', ticket: t(o) });
      expect(c.triggers).toContain(6);
      expect(correctAction(c).act).toBe('reject');
      expect(judge(c, { act: 'accept' }, se).some((v) => v.rule === 6)).toBe(true);
    }
  });
});
describe('กฎข้อ 7 ไม่ปรากฏในกระจก', () => {
  it('ถูกต้อง: เรียกเจ้าของร้าน', () => { const c = cust({ reflection: false }); expect(correctAction(c).act).toBe('callOwner'); expect(judge(c, { act: 'callOwner' }, se)).toEqual([]); });
  it('ละเมิด: ทักทาย/ตรวจ/รับรายการกับคนไม่มีเงา → ถูกลงโทษที่ engine ครั้งเดียว (ไม่นับซ้ำตอน accept)', () => {
    let g = callNext(openG()); g = structuredClone(g); g.customer!.reflection = false; g = inspect(g, 'id');
    expect(g.violations.filter((v) => v.rule === 7 && v.level === 2)).toHaveLength(1);
    g = inspect(g, 'item'); g = inspect(g, 'ask'); expect(g.violations.filter((v) => v.rule === 7)).toHaveLength(1);
    expect(judge(g.customer!, ok, g.session)).toEqual([]);
  });
  it('ลูกค้าปกติไม่ถูกปฏิเสธด้วยกฎนี้', () => expect(cust().triggers).not.toContain(7));
});
describe('การสุ่มลูกค้า', () => {
  it('ใช้ seed เดียวกันได้ผลเดิม', () => {
    const g = { night: 4, arrived: 1, inventory: [], anomaly: 20 };
    expect(genCustomer(g, makeRng(42))).toEqual(genCustomer(g, makeRng(42)));
  });
  it('หลากหลาย ครบข้อมูล และมีคนปกติ/ผิดปกติ', () => {
    const r = makeRng(7); const seen = new Set<string>(); let clean = 0, odd = 0;
    for (let i = 0; i < 300; i++) {
      const c = genCustomer({ night: 5, arrived: i, inventory: [], anomaly: 30 }, r);
      expect(c.name && c.idDoc && c.item && c.answers.length === 3 && c.behavior.length).toBeTruthy();
      seen.add(c.item.name); c.triggers.length ? odd++ : clean++;
    }
    expect(seen.size).toBeGreaterThan(8); expect(clean).toBeGreaterThan(50); expect(odd).toBeGreaterThan(30);
  });
  it('ลูกค้าคนแรกคืนที่ 1 มีจี้ตา และตรวจพบได้จากรายละเอียด', () => {
    const c = genCustomer({ night: 1, arrived: 0, inventory: [], anomaly: 0 }, makeRng(3));
    expect(c.item.eyePendant).toBe(true); expect(c.item.notes.join()).toContain('จี้รูปดวงตา');
  });
});
