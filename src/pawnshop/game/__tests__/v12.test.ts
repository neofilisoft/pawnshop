import { describe, it, expect } from 'vitest';
import { ANOMALY_HALF, forceEvent, inspect, newGame, nextNight, nightAnomaly, prepAction, resolveEvent, revealFake } from '../engine';
import { genCustomer } from '../generator';
import { makeRng } from '../rng';
import type { Customer, GameState } from '../types';
import { closeGo, prepGo } from './helpers';

const open = (seed: number) => {
  let g = newGame(seed);
  for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a);
  while (g.prep.t > 0) g = prepAction(g, 'wait');
  return prepAction(g, 'open');
};
const summary = (night: number, anomaly: number): GameState => { const g = structuredClone(newGame(1)); g.phase = 'summary'; g.night = night; g.anomaly = anomaly; return g; };

describe('1.2 ผ่านแต่ละคืน anomaly ลดลง 1 ใน 3 (เกินครึ่งไม่ลด)', () => {
  it('ตารางค่า', () => {
    expect(ANOMALY_HALF).toBe(50);
    expect([0, 3, 30, 45, 50].map(nightAnomaly)).toEqual([0, 2, 20, 30, 33]);
    expect([51, 75, 100].map(nightAnomaly)).toEqual([51, 75, 100]);
  });
  it('nextNight ใช้กติกานี้จริง พร้อมบันทึก log', () => {
    const a = nextNight(summary(2, 30)); expect(a.night).toBe(3); expect(a.anomaly).toBe(20); expect(a.log.at(-1)).toContain('จางลงหนึ่งในสาม (30 → 20)');
    const b = nextNight(summary(2, 60)); expect(b.anomaly).toBe(60); expect(b.log.at(-1)).toContain('สูงเกินครึ่ง');
    const c = nextNight(summary(2, 50)); expect(c.anomaly).toBe(33);
    const z = summary(2, 0); const d = nextNight(z); expect(d.anomaly).toBe(0); expect(d.log.some((l) => l.includes('จางลง') || l.includes('สูงเกินครึ่ง'))).toBe(false);
  });
});

describe('1.2 เงาปลอม (คืนที่ 5+, ลูกค้าไม่มีเงา, โอกาส 45%)', () => {
  const sample = (night: number, n: number) => {
    const r = makeRng(night * 31 + 7); const out: Customer[] = [];
    for (let i = 0; i < n; i++) out.push(genCustomer({ night, arrived: i + 1, inventory: [], anomaly: 100 }, r));
    return out;
  };
  it('คืน 1–4 ไม่มีเงาปลอมเลย', () => { for (const night of [1, 2, 3, 4]) expect(sample(night, 3000).some((c) => c.fakeReflection)).toBe(false); });
  it('คืน 5–7: เฉพาะลูกค้าที่ไม่มีเงาจริง และสัดส่วนราว 45%', () => {
    for (const night of [5, 6, 7]) {
      const cs = sample(night, 20000), ghosts = cs.filter((c) => !c.reflection), fakes = cs.filter((c) => c.fakeReflection);
      expect(fakes.every((c) => !c.reflection)).toBe(true);
      expect(ghosts.length).toBeGreaterThan(2000);
      const ratio = fakes.length / ghosts.length; expect(ratio).toBeGreaterThan(0.41); expect(ratio).toBeLessThan(0.49);
    }
  });
  it('ลูกค้าเงาปลอมยังเข้าข่ายกฎข้อ 7 (ต้องเรียกเจ้าของร้าน) และตรวจกระจกบอกความจริง', () => {
    const c = sample(5, 5000).find((x) => x.fakeReflection)!; expect(c.triggers).toContain(7);
    let g = structuredClone(open(3)); g.night = 5; g.customer = c;
    g = inspect(g, 'mirror'); expect(g.session.mirror).toBe(true); expect(g.log.at(-1)).toContain('ไม่มีเงาของลูกค้า');
  });
  it('revealFake ทำงานได้แม้มีเหตุการณ์แทรกขึ้นมาพร้อมลูกค้า (ฟ้าแลบกับเหตุการณ์พร้อมกัน)', () => {
    const fake = Array.from({ length: 4000 }, (_, i) => genCustomer({ night: 5, arrived: i + 1, inventory: [], anomaly: 100 }, makeRng(900 + i))).find((x) => x.fakeReflection)!;
    let g = structuredClone(open(3)); g.customer = fake; g = structuredClone(forceEvent(g, 'courier')); expect(g.phase).toBe('event');
    g = revealFake(g); expect(g.session.revealed).toBe(true);
  });
  it('revealFake (ฟ้าแลบ) ทำงานเฉพาะลูกค้าเงาปลอม และจำค่าใน session', () => {
    const cs = sample(6, 6000); const fake = cs.find((x) => x.fakeReflection)!, normal = cs.find((x) => x.reflection)!;
    let g = structuredClone(open(3)); g.customer = fake;
    g = revealFake(g); expect(g.session.revealed).toBe(true);
    const snap = JSON.parse(JSON.stringify(g)) as GameState; expect(snap.session.revealed).toBe(true); // รอดผ่านการเซฟ/โหลด
    let h = structuredClone(open(3)); h.customer = normal; h = revealFake(h); expect(h.session.revealed).toBeUndefined();
    let none = structuredClone(open(3)); none.customer = null; none = revealFake(none); expect(none.session.revealed).toBeUndefined();
  });
});

describe('1.2 พนักงานส่งพัสดุชุดแดง', () => {
  const courier = (ghost: boolean) => { let g = structuredClone(forceEvent(open(4), 'courier')); expect(g.event?.type).toBe('courier'); g.event = { type: 'courier', ghost, label: 1 }; return g; };
  const v = (g: GameState) => g.violations.map((x) => [x.rule, x.level]);
  it('ตัวจริง: เซ็นรับได้ปกติ / ปฏิเสธหรือเรียกเจ้าของร้านเป็นข้อผิดพลาดเล็ก', () => {
    expect(v(resolveEvent(courier(false), 'sign'))).toEqual([]);
    expect(v(resolveEvent(courier(false), 'refuse'))).toEqual([[0, 1]]);
    expect(v(resolveEvent(courier(false), 'callOwner'))).toEqual([[0, 1]]);
  });
  it('ตัวไม่มีเงา (กฎข้อ 7): เรียกเจ้าของร้านถูกต้อง / เซ็นรับร้ายแรง / ปฏิเสธเองผิดเล็กน้อย', () => {
    const ok = resolveEvent(courier(true), 'callOwner'); expect(v(ok)).toEqual([]); expect(ok.phase).toBe('shift');
    expect(v(resolveEvent(courier(true), 'sign'))).toEqual([[7, 2]]);
    expect(v(resolveEvent(courier(true), 'refuse'))).toEqual([[7, 1]]);
  });
  it('ตัวเลือกที่ไม่รู้จักถูกเพิกเฉย (เหตุการณ์ยังค้างอยู่ ไม่ซอฟต์ล็อก)', () => { const g = resolveEvent(courier(false), 'dance'); expect(g.event?.type).toBe('courier'); expect(g.violations).toEqual([]); });
  it('จัดคิวตั้งแต่คืนที่ 2 ราว 50% และไม่มีในคืนที่ 1', () => {
    let night1 = 0;
    for (let seed = 1; seed <= 400; seed++) if (newGame(seed).queue.some((q) => q.type === 'courier')) night1++;
    expect(night1).toBe(0);
    let hit = 0;
    for (let seed = 1; seed <= 400; seed++) { const g = structuredClone(newGame(seed)); g.phase = 'summary'; g.night = 1; if (nextNight(g).queue.some((q) => q.type === 'courier')) hit++; }
    expect(hit / 400).toBeGreaterThan(0.42); expect(hit / 400).toBeLessThan(0.58);
  });
  it('ตัวไม่มีเงาเกิดเฉพาะคืนที่ 4+', () => {
    let early = 0, late = 0;
    for (let seed = 1; seed <= 300; seed++) {
      for (const [night, bump] of [[2, 'early'], [5, 'late']] as const) { const g = structuredClone(open(seed)); g.night = night; const e = forceEvent(g, 'courier').event; if (e?.type === 'courier' && e.ghost) bump === 'early' ? early++ : late++; }
    }
    expect(early).toBe(0); expect(late / 300).toBeGreaterThan(0.17); expect(late / 300).toBeLessThan(0.33);
  });
});
