import { describe, it, expect } from 'vitest';
import { callNext, closeAction, decide, forceEvent, inspect, newGame, nextNight, openShelf5, prepAction, resolveEvent, canDecide, SHIFT_END } from '../engine';
import { correctAction } from '../rules';
import type { GameState } from '../types';
import { closeGo, prepGo } from './helpers';

const open = (seed = 1, night = 1) => {
  let g = newGame(seed);
  g = { ...g, night };
  for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a);
  while (g.prep.t > 0) g = prepAction(g, 'wait');
  return prepAction(g, 'open');
};
const rule = (g: GameState, n: number) => g.violations.filter((v) => v.rule === n);
const withEvent = (e: GameState['event']): GameState => { let g = forceEvent(open(), 'knock'); g = structuredClone(g); g.event = e; return g; };

describe('กฎข้อ 1 เวลาเปิดร้าน', () => {
  it('ถูกต้อง: รอ 00:00 แล้วเปิด ไม่ละเมิด', () => { const g = open(); expect(g.phase).toBe('shift'); expect(g.minute).toBe(0); expect(g.violations).toEqual([]); expect(g.customer).toBeNull(); });
  it('ละเมิด: เปิดก่อนเวลา', () => {
    let g = newGame(2); for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a);
    g = prepAction(g, 'open'); expect(rule(g, 1)).toHaveLength(1);
  });
  it('ไม่ตรวจกลอน/ไฟ/กล้องแล้วเปิดไม่ได้', () => { let g = newGame(2); g = prepAction(g, 'open'); expect(g.phase).toBe('prep'); });
  it('ไม่มีลูกค้าก่อน 00:00 (phase prep ไม่เรียกลูกค้าได้)', () => { const g = callNext(newGame(3)); expect(g.customer).toBeNull(); });
});
describe('กฎข้อ 2/ลำดับการทำรายการ (integration)', () => {
  it('รับจำนำก่อนตรวจบัตรไม่ได้', () => {
    let g = callNext(open()); const c = g.customer!; expect(c).toBeTruthy();
    expect(canDecide(g, { act: 'accept', pct: 75, shelf: 1 })).toMatch(/บัตร/);
    g = decide(g, { act: 'accept', pct: 75, shelf: 1 }); expect(g.customer).toBeTruthy(); expect(g.inventory).toHaveLength(0);
    g = inspect(g, 'id'); expect(canDecide(g, { act: 'accept', pct: 75, shelf: 1 })).toMatch(/ทรัพย์สิน/);
  });
  it('ทำตามลำดับ: รับ → เงินสด/คลัง/ใบรับจำนำเปลี่ยนจริง (คืน 1 มีจี้ตา ต้องปฏิเสธ)', () => {
    let g = callNext(open()); const c = g.customer!; expect(c.item.eyePendant).toBe(true);
    g = inspect(g, 'id'); g = inspect(g, 'item');
    const cash = g.cash; g = decide(g, correctAction(c)); expect(g.cash).toBe(cash); expect(g.inventory).toHaveLength(0); expect(g.violations).toEqual([]);
  });
  it('รับของจี้ตาแล้วเป็นการละเมิดข้อ 3 และผลต่อสติ/ความผิดปกติ', () => {
    let g = callNext(open()); g = inspect(g, 'id'); g = inspect(g, 'item');
    g = decide(g, { act: 'accept', pct: 75, shelf: 1 }); expect(rule(g, 3)).toHaveLength(1); expect(g.sanity).toBeLessThan(100); expect(g.anomaly).toBeGreaterThan(0); expect(g.inventory).toHaveLength(1);
  });
  it('เปิดจี้รูปดวงตาเอง = ละเมิดข้อ 3', () => { let g = callNext(open()); g = inspect(g, 'item'); g = inspect(g, 'openPendant'); expect(rule(g, 3)).toHaveLength(1); });
});
describe('กฎข้อ 5 ชั้นที่ห้า', () => {
  it('ละเมิดร้ายแรง: เปิดชั้น 5', () => { const g = openShelf5(open()); expect(rule(g, 5)[0].level).toBe(3); });
  it('ถูกต้อง: พบของชื่อพนักงาน → บันทึกตำแหน่ง', () => {
    let g = forceEvent(open(), 'staffItem'); expect(g.phase).toBe('event');
    g = resolveEvent(g, 'record'); expect(g.flags.staffItemRecorded).toBe(true); expect(g.violations).toEqual([]); expect(g.phase).toBe('shift');
  });
  it('ละเมิด: นำของออกเอง', () => { const g = resolveEvent(forceEvent(open(), 'staffItem'), 'take'); expect(rule(g, 5)[0].level).toBe(3); });
});
describe('กฎข้อ 8 เสียงเคาะ', () => {
  const need = { 1: 'continue', 3: 'lock', 5: 'lights' } as const;
  for (const n of [1, 3, 5] as const) {
    it(`เคาะ ${n} ครั้ง: ถูกต้อง`, () => { const g = resolveEvent(withEvent({ type: 'knock', count: n, voice: false }), need[n]); expect(g.violations).toEqual([]); expect(g.phase).toBe('shift'); });
    it(`เคาะ ${n} ครั้ง: ละเมิดเมื่อทำผิดจำนวน`, () => {
      const wrong = n === 1 ? 'lock' : 'continue';
      expect(rule(resolveEvent(withEvent({ type: 'knock', count: n, voice: false }), wrong), 8)).toHaveLength(1);
    });
  }
  it('ตอบเสียงเรียกชื่อ = ละเมิดร้ายแรง', () => expect(rule(resolveEvent(withEvent({ type: 'knock', count: 3, voice: true }), 'answer'), 8)[0].level).toBe(3));
  it('เคาะ 3 ครั้งแล้วล็อก → รับจำนำเก็บที่ตู้เซฟใต้เคาน์เตอร์ ไม่ซอฟต์ล็อก', () => {
    let g = resolveEvent(withEvent({ type: 'knock', count: 3, voice: false }), 'lock'); expect(g.flags.storageLocked).toBe(true);
    g = callNext(g); expect(g.customer).toBeTruthy();
  });
});
describe('กฎข้อ 9 เจ้าของร้านสองคน', () => {
  const ev = (rings: number) => withEvent({ type: 'owners', stage: 'choose', rings, real: 1, o: [{ ring: 'R', key: 'silver' }, { ring: 'L', key: 'brass' }] });
  it('ถูกต้อง: ล็อก → โทรดังครั้งเดียว → รับสาย → เลือกคนที่มีแหวนซ้าย+กุญแจทองเหลือง', () => {
    let g = resolveEvent(ev(1), 'lock'); g = resolveEvent(g, 'answer'); g = resolveEvent(g, 'pick1');
    expect(g.violations).toEqual([]); expect(g.flags.ownersHandled).toBe(true);
  });
  it('ละเมิด: เลือกเชื่อคนใดคนหนึ่งทันที', () => expect(rule(resolveEvent(ev(1), 'trust0'), 9)[0].level).toBe(3));
  it('ละเมิด: เลือกคนปลอมหลังโทรศัพท์', () => { let g = resolveEvent(ev(1), 'lock'); g = resolveEvent(g, 'answer'); g = resolveEvent(g, 'pick0'); expect(rule(g, 9)[0].level).toBe(3); });
  it('ถูกต้อง: โทรดังหลายครั้งไม่รับสาย / ละเมิดถ้ารับ', () => {
    const g = resolveEvent(resolveEvent(ev(3), 'lock'), 'ignore'); expect(g.violations).toEqual([]);
    const b = resolveEvent(resolveEvent(ev(3), 'lock'), 'answer'); expect(rule(b, 9)[0].level).toBe(3);
  });
});
describe('กฎข้อ 10 ปิดร้าน', () => {
  const toClose = () => { let g = open(); g = structuredClone(g); g.minute = SHIFT_END; g.queue = []; return callNext(g); };
  it('05:00 หยุดรับลูกค้า เข้าสู่การปิดร้าน', () => { const g = toClose(); expect(g.phase).toBe('closing'); expect(g.customer).toBeNull(); });
  it('ถูกต้อง: ทำครบตามลำดับ แล้วออกจากร้าน', () => {
    let g = toClose(); expect(closeAction(g, 'cctv').close.cctv).toBe(false);
    for (const a of ['door', 'cash', 'inv', 'cctv', 'leave'] as const) g = closeGo(g, a);
    expect(g.phase).toBe('summary'); expect(g.violations).toEqual([]);
  });
  it('ใบไม่มีเลขที่สัญญา ต้องใส่ซองแดง จึงปิดร้านได้', () => {
    let g = structuredClone(toClose()); g.envelope = 1;
    for (const a of ['door', 'cash', 'inv', 'cctv'] as const) g = closeGo(g, a);
    expect(g.close.cctv).toBe(false); g = closeGo(g, 'env'); g = closeGo(g, 'cctv'); g = closeGo(g, 'leave'); expect(g.phase).toBe('summary');
  });
  it('ละเมิด: เห็นร่างหลังเคาน์เตอร์แล้วดูต่อ', () => {
    let g = toClose(); for (const a of ['door', 'cash', 'inv', 'cctv'] as const) g = closeGo(g, a);
    g = structuredClone(g); g.close.figure = true; g = closeAction(g, 'keep'); expect(rule(g, 10)[0].level).toBe(3);
  });
  it('คืนถัดไปเริ่มที่ 00:00 และไม่มีลูกค้าก่อนเปิด', () => {
    let g = toClose(); for (const a of ['door', 'cash', 'inv', 'cctv', 'leave'] as const) g = closeGo(g, a);
    g = nextNight(g); expect(g.night).toBe(2); expect(g.phase).toBe('prep'); expect(g.customer).toBeNull();
  });
});
