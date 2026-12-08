import { describe, it, expect } from 'vitest';
import { callNext, decide, inspect, moveTo, newGame, nextNight, offerEligible, prepAction, resolveEvent, waitingRooms, worth, LOAN } from '../engine';
import { genCustomer } from '../generator';
import { makeRng } from '../rng';
import { sfxKey } from '../../audio';
import { HAUNT } from '../data';
import type { GameState, Item } from '../types';
import { closeGo, prepGo } from './helpers';

const open = (seed = 1, night = 1) => {
  let g = newGame(seed); g = { ...g, night };
  for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a);
  while (g.prep.t > 0) g = prepAction(g, 'wait');
  return prepAction(g, 'open');
};
const phone: Item = { name: 'กล่องดนตรีไม้', cat: 'collect', condition: 'ดี', trueValue: 2000, askPrice: 2000, notes: [] };
const atCounter = (cash: number, item: Item = phone) => {
  let g = structuredClone(callNext(open(1, 2))); g.cash = cash; g.customer!.item = item; g.customer!.idDoc.status = 'MATCH'; g.customer!.reflection = true; g.customer!.triggers = []; g.customer!.kind = 'pawn'; g.customer!.ticket = undefined;
  g = inspect(g, 'id'); return inspect(g, 'item');
};

describe('แพตช์ 1: เงินหมดกลางคืน', () => {
  it('เงิน 170 แต่รับจำนำ 1,500 ได้ ไม่โดนบล็อก/ไม่ละเมิด และมีเงินสำรองพร้อม log', () => {
    let g = atCounter(170); const v0 = g.violations.length;
    g = decide(g, { act: 'accept', pct: 75, shelf: 4 });
    expect(g.inventory).toHaveLength(1); expect(g.violations.length).toBe(v0);
    expect(g.float).toBe(LOAN); expect(g.cash).toBe(170 + LOAN - 1500);
    expect(g.log.some((l) => l.includes('เติมเงินสำรอง'))).toBe(true);
  });
  it('เงินพอ → ไม่มีเงินสำรอง', () => { const g = decide(atCounter(50000), { act: 'accept', pct: 75, shelf: 4 }); expect(g.float).toBe(0); });
  it('เงินกู้ต้นกะมี log บอกผู้เล่น', () => {
    let g = structuredClone(newGame(3)); g.cash = 1000; g.phase = 'summary'; g = nextNight(g);
    expect(g.float).toBe(LOAN); expect(g.log.some((l) => l.includes('เติมเงินสำรอง'))).toBe(true);
  });
});

describe('แพตช์ 2: ข้อเสนอรับช่วงกิจการ', () => {
  const toNight7 = (flags: Record<string, boolean>) => { let g = structuredClone(newGame(5)); g.night = 6; g.phase = 'summary'; g = nextNight(g); g.flags = { ...g.flags, ...flags }; return g; };
  it('เข้าคิวเสมอในคืน 7 และเช็กเงื่อนไข ณ เวลาที่เกิดจริง (ไม่ใช่ตอนเริ่มคืน)', () => {
    const g = toNight7({}); expect(g.queue.some((q) => q.type === 'offer')).toBe(true); expect(offerEligible(g)).toBe(false);
  });
  it('ทำเงื่อนไขสุดท้ายสำเร็จ "ในคืน 7" ยังได้ข้อเสนอ', () => {
    let g = toNight7({ ownersHandled: true, staffItemRecorded: true });
    g = structuredClone(g); g.flags.staffTicketFiled = true; // เกิดระหว่างคืน 7
    g.queue = [{ at: 270, type: 'offer' }]; g.phase = 'shift'; g.minute = 270; g.customer = null;
    g = moveTo(g, 'front'); expect(g.event).toBeNull(); expect(waitingRooms(g)).toEqual(['manager']); // ข้อเสนออยู่ที่ห้องผู้จัดการ ต้องเดินไปเอง
    g = moveTo(g, 'manager'); expect(g.event?.type).toBe('offer'); g = resolveEvent(g, 'accept'); expect(g.flags.offerAccepted).toBe(true);
  });
  it('เงื่อนไขไม่ครบ → ข้ามข้อเสนอเงียบ ๆ ไม่ค้างเกม', () => {
    let g = toNight7({ ownersHandled: true, staffItemRecorded: true }); g = structuredClone(g);
    g.queue = [{ at: 270, type: 'offer' }]; g.phase = 'shift'; g.minute = 270; g.customer = null; g = callNext(g);
    expect(g.event).toBeNull(); expect(g.queue).toHaveLength(0);
  });
  it('pity: คืน 5+ ที่ยังไม่เคยเจอใบชื่อพนักงาน ใบไถ่ถอนใบแรกต้องเป็นใบชื่อพนักงาน', () => {
    const inv = [{ item: phone, ticketNo: 'P5-1001', owner: 'ก ข', principal: 1000, shelf: 4 as const }];
    let hit = 0, n = 0; const r = makeRng(11);
    for (let i = 1; i < 400; i++) { const c = genCustomer({ night: 5, arrived: i, inventory: inv, anomaly: 0, flags: {} }, r); if (c.kind === 'redeem') { n++; if (c.ticket?.staffNamed) hit++; } }
    expect(n).toBeGreaterThan(0); expect(hit).toBe(n); // ทุกใบ (เพราะ flag ไม่ถูกตั้งในลูปนี้)
    const seen = [...Array(200)].map((_, i) => genCustomer({ night: 5, arrived: i + 1, inventory: inv, anomaly: 0, flags: { staffTicketSeen: true } }, makeRng(i + 1))).filter((c) => c.kind === 'redeem');
    expect(seen.some((c) => !c.ticket?.staffNamed)).toBe(true); // เจอแล้ว → กลับไปสุ่มปกติ
  });
});

describe('แพตช์ 3-4: เศรษฐกิจและ design leak', () => {
  it('ราคา 90% ขาดทุนจริง: มูลค่าสุทธิลดลงเทียบกับ 75%', () => {
    const a = decide(atCounter(50000), { act: 'accept', pct: 75, shelf: 4 }), b = decide(atCounter(50000), { act: 'accept', pct: 90, shelf: 4 });
    expect(worth(b)).toBeLessThan(worth(a)); expect(b.inventory[0].principal).toBe(a.inventory[0].principal);
  });
  it('บัตรหมดอายุไม่มีโน้ตเฉลย (ผู้เล่นต้องเทียบวันที่เอง)', () => {
    const r = makeRng(1); let seen = 0;
    for (let i = 0; i < 2000 && seen < 5; i++) { const c = genCustomer({ night: 7, arrived: i, inventory: [], anomaly: 0, flags: {} }, r); if (c.idDoc.status === 'EXPIRED') { seen++; expect(c.idDoc.note).toBe(''); expect(Number(c.idDoc.expiry.split('/')[2])).toBeLessThan(2569); } }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('sfx: แปลงบรรทัด log เป็นเสียง', () => {
  it('ทุกบรรทัดหลอนมีเสียงสอดคล้องกับเนื้อหา', () => {
    const l = (n: number) => `[00:10] … ${HAUNT[n]}`;
    expect(sfxKey(l(1))).toBe('rattle'); expect(sfxKey(l(8))).toBe('whisper'); expect(sfxKey(l(5))).toBe('keys'); expect(sfxKey(l(4))).toBe('clock');
    for (const n of [2, 3, 6, 7, 9, 10]) expect(sfxKey(l(n))).toBe('creak');
  });
  it('เคาะประตูหน้าร้านตอนเตรียมกะ → เสียงเคาะ; บรรทัดทั่วไป → เงียบ', () => {
    expect(sfxKey('[23:59] มีเสียงเคาะประตูหน้าร้านเบา ๆ มีคนยืนรออยู่ด้านนอก')).toBe('knockDoor');
    expect(sfxKey('[00:10] ตรวจบัตรประชาชนของ “ก”')).toBeNull(); expect(sfxKey('[00:10] ⚠ ละเมิดกฎข้อ 1: x')).toBeNull();
  });
});
