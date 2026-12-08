import { describe, it, expect } from 'vitest';
import appSrc from '../../App.tsx?raw';
import cctvSrc from '../../cctv.tsx?raw';
import { CCTV_ROOMS, CLOSE_ROOM, PREP_ROOM, ROOMS, SHIFT_END, WALK_MIN, callNext, cctvView, closeAction, decide, forceEvent, here, moveBlock, moveTo, newGame, nextNight, prepAction, resolveEvent, roomReason, waitingRooms } from '../engine';
import { prepGo, closeGo } from './helpers';
import { hasThai, trLine } from '../en';
import type { GameState, Room } from '../types';

const open = (seed: number) => {
  let g = newGame(seed);
  for (const a of ['lock', 'light', 'cctv'] as const) g = prepGo(g, a);
  while (g.prep.t > 0) g = prepAction(g, 'wait');
  return prepAction(g, 'open');
};
const toClosing = (seed = 1) => { let g = structuredClone(open(seed)); g.minute = SHIFT_END; g.queue = []; return callNext(g); };
const logs = (g: GameState) => g.log.map((l) => l);

describe('1.5 ห้อง 4 ห้อง และการเดิน', () => {
  it('มี 4 ห้อง เริ่มที่เคาน์เตอร์ และกล้องวงจรปิด 3 ตัว (ห้องผู้จัดการไม่มี)', () => {
    expect([...ROOMS].sort()).toEqual(['counter', 'front', 'locker', 'manager']);
    expect(here(newGame(1))).toBe('counter');
    expect([...CCTV_ROOMS].sort()).toEqual(['counter', 'front', 'locker']); expect(CCTV_ROOMS).not.toContain('manager');
    const g = open(1);
    expect(cctvView(g, 'manager')).toBeNull();
    for (const r of CCTV_ROOMS) expect(cctvView(g, r)?.room).toBe(r);
  });
  it('เดินช่วงเตรียมร้าน/ปิดร้านไม่เสียเวลาและไม่เปลี่ยนเฟส (ห้ามสะดุ้งไปเฟสทำงาน)', () => {
    let g = newGame(2); const t0 = g.prep.t;
    for (const r of ['front', 'manager', 'locker', 'counter'] as Room[]) { g = moveTo(g, r); expect(here(g)).toBe(r); expect(g.phase).toBe('prep'); expect(g.prep.t).toBe(t0); expect(g.minute).toBe(0); }
    let c = toClosing(); expect(c.phase).toBe('closing'); c = moveTo(c, 'front'); expect(c.phase).toBe('closing'); expect(c.minute).toBe(SHIFT_END);
  });
  it('เดินระหว่างทำงานใช้เวลา 1 นาที และมีบันทึก', () => {
    let g = open(3); const m = g.minute; g = moveTo(g, 'locker');
    expect(g.minute).toBe(m + WALK_MIN); expect(here(g)).toBe('locker'); expect(logs(g).at(-1)).toContain('เดินไปห้องล็อกเกอร์'); expect(hasThai(trLine(g.log.at(-1)!))).toBe(false);
  });
  it('เดินไม่ได้: ห้องเดิม / มีลูกค้ารออยู่ / ช่วงเหตุการณ์ สรุปคืน จบเกม', () => {
    let g = open(4); expect(moveBlock(g, 'counter')).toMatch(/อยู่ที่นี่แล้ว/); expect(moveTo(g, 'counter').minute).toBe(g.minute);
    g = callNext(g); expect(g.customer).toBeTruthy(); expect(moveBlock(g, 'front')).toMatch(/ลูกค้า/); expect(here(moveTo(g, 'front'))).toBe('counter');
    const ev = structuredClone(forceEvent(open(4), 'staffItem')); expect(moveBlock(ev, 'front')).toMatch(/เดินไปไหนไม่ได้/);
    for (const phase of ['summary', 'ending'] as const) { const x = structuredClone(newGame(1)); x.phase = phase; expect(moveBlock(x, 'front')).toBeTruthy(); }
  });
  it('เรียกลูกค้าได้เฉพาะที่เคาน์เตอร์', () => {
    let g = moveTo(open(5), 'front'); const m = g.minute; g = callNext(g);
    expect(g.customer).toBeNull(); expect(g.minute).toBe(m);
    g = callNext(moveTo(g, 'counter')); expect(g.customer).toBeTruthy();
  });
});

describe('1.5 ขั้นตอนที่ต้องทำในห้องที่ถูกต้อง', () => {
  it('เตรียมร้าน: ตรวจกลอน/ไฟ/เปิดประตูที่หน้าร้าน ตรวจกล้อง/เปิดร้านที่เคาน์เตอร์ รอได้ทุกห้อง', () => {
    expect(PREP_ROOM).toEqual({ lock: 'front', light: 'front', door: 'front', ask: 'front', cctv: 'counter', wait: null, open: 'counter' });
    let g = newGame(6);
    g = prepAction(g, 'lock'); expect(g.prep.lock).toBe(false); // อยู่ที่เคาน์เตอร์
    expect(roomReason(g, PREP_ROOM.lock)).toMatch(/หน้าร้าน/);
    g = moveTo(g, 'front'); g = prepAction(g, 'lock'); g = prepAction(g, 'light'); expect(g.prep.lock && g.prep.light).toBe(true);
    g = prepAction(g, 'cctv'); expect(g.prep.cctv).toBe(false);
    const t = g.prep.t; g = prepAction(g, 'wait'); expect(g.prep.t).toBe(Math.max(0, t - 1));
    g = moveTo(g, 'counter'); g = prepAction(g, 'cctv'); expect(g.prep.cctv).toBe(true);
    g = moveTo(g, 'locker'); while (g.prep.t > 0) g = prepAction(g, 'wait'); g = prepAction(g, 'open'); expect(g.phase).toBe('prep'); // เปิดร้านต้องอยู่เคาน์เตอร์
    g = moveTo(g, 'counter'); g = prepAction(g, 'open'); expect(g.phase).toBe('shift');
  });
  it('ปิดร้าน: ทุกขั้นตอนมีห้องของตัวเอง และทำถูกห้องแล้วจบคืนได้ (ลำดับห้องใดก็ได้)', () => {
    expect(CLOSE_ROOM).toEqual({ door: 'front', cash: 'counter', inv: 'locker', env: 'manager', cctv: 'counter', leave: 'counter', keep: 'counter' });
    let g = toClosing(); g = closeAction(g, 'door'); expect(g.close.door).toBe(false); // ยังอยู่เคาน์เตอร์
    for (const a of ['inv', 'door', 'cash'] as const) g = closeGo(g, a);
    expect(g.close).toMatchObject({ door: true, cash: true, inv: true });
    g = closeGo(g, 'cctv'); expect(g.close.cctv).toBe(true);
    g = moveTo(g, 'front'); g = closeAction(g, 'leave'); expect(g.phase).toBe('closing'); // ออกจากร้านต้องอยู่ที่เคาน์เตอร์
    g = closeGo(g, 'leave'); expect(g.phase).toBe('summary');
  });
  it('ซองแดงต้องใส่ที่ห้องผู้จัดการ', () => {
    let g = structuredClone(toClosing()); g.envelope = 1;
    for (const a of ['door', 'cash', 'inv'] as const) g = closeGo(g, a);
    g = closeAction(g, 'env'); expect(g.close.env).toBe(false);
    g = closeGo(g, 'env'); expect(g.close.env).toBe(true); expect(here(g)).toBe('manager');
  });
  it('คืนใหม่เริ่มที่เคาน์เตอร์เสมอ', () => {
    let g = structuredClone(newGame(1)); g.phase = 'summary'; g.room = 'front'; g = nextNight(g);
    expect(here(g)).toBe('counter'); expect(g.phase).toBe('prep');
  });
});

describe('1.5 เหตุการณ์กับห้อง', () => {
  it('เสียงเคาะ พนักงานส่งพัสดุ เจ้าของร้านสองคน ดึงผู้เล่นกลับมาที่เคาน์เตอร์', () => {
    for (const type of ['knock', 'courier', 'owners'] as const) {
      const g = forceEvent(moveTo(open(7), 'locker'), type);
      expect(g.phase).toBe('event'); expect(here(g)).toBe('counter'); expect(g.log.some((l) => l.includes('รีบเดินกลับ'))).toBe(true);
    }
  });
  it('กล่องชื่อพนักงานเริ่มเมื่อเดินเข้าห้องล็อกเกอร์ (บอกใบ้ครั้งเดียว) ห้องอื่นไม่เริ่ม', () => {
    let g = structuredClone(open(8)); g.night = 5; g.queue = [{ at: 0, type: 'staffItem' }];
    g = moveTo(g, 'manager'); expect(g.phase).toBe('shift'); expect(g.log.filter((l) => l.includes('เสียงกุกกัก'))).toHaveLength(1);
    expect(waitingRooms(g)).toEqual(['locker']);
    g = moveTo(g, 'front'); g = moveTo(g, 'manager'); expect(g.log.filter((l) => l.includes('เสียงกุกกัก'))).toHaveLength(1); // ไม่บอกใบ้ซ้ำ
    g = moveTo(g, 'locker'); expect(g.phase).toBe('event'); expect(g.event?.type).toBe('staffItem'); expect(waitingRooms(g)).toEqual([]);
    g = resolveEvent(g, 'record'); expect(g.flags.staffItemRecorded).toBe(true); expect(g.phase).toBe('shift');
  });
  it('ข้อเสนอของทิวาเริ่มที่ห้องผู้จัดการ เฉพาะเมื่อเข้าเงื่อนไข ถ้าไม่เข้าเงื่อนไขก็ไม่บอกใบ้', () => {
    const mk = (eligible: boolean) => { const g = structuredClone(open(9)); g.night = 7; g.queue = [{ at: 0, type: 'offer' }]; g.flags = eligible ? { ownersHandled: true, staffItemRecorded: true, staffTicketFiled: true } : {}; return g; };
    let a = moveTo(mk(true), 'front'); expect(waitingRooms(a)).toEqual(['manager']); expect(a.log.some((l) => l.includes('ก่อนห้าโมง'))).toBe(true);
    a = moveTo(a, 'manager'); expect(a.phase).toBe('event'); expect(a.event?.type).toBe('offer');
    let b = moveTo(mk(false), 'front'); expect(waitingRooms(b)).toEqual([]); expect(b.log.some((l) => l.includes('ก่อนห้าโมง'))).toBe(false);
    b = moveTo(b, 'manager'); expect(b.phase).toBe('shift'); expect(b.queue.some((q) => q.type === 'offer')).toBe(false);
  });
  it('ปิดร้านโดยไม่ได้ไปห้องค้นพบ: คืนนั้นข้ามไปเฉย ๆ ไม่ซอฟต์ล็อก', () => {
    let g = structuredClone(open(10)); g.night = 5; g.queue = [{ at: 0, type: 'staffItem' }]; g.minute = SHIFT_END - 1;
    g = moveTo(g, 'front'); expect(g.phase).toBe('closing');
  });
});

describe('1.5 พัสดุในล็อกเกอร์', () => {
  const courier = (ghost: boolean) => { let g = structuredClone(forceEvent(open(11), 'courier')); g.event = { type: 'courier', ghost, label: 2 }; return g; };
  it('เซ็นรับแล้วพัสดุเข้าล็อกเกอร์ (ของไม่มีเงามีธงผิดปกติ) ปฏิเสธ/เรียกเจ้าของร้านไม่เก็บ', () => {
    let a = resolveEvent(courier(false), 'sign'); expect(a.parcels).toEqual([{ label: 2, ghost: false }]); expect(a.log.some((l) => l.includes('นำพัสดุไปเก็บในล็อกเกอร์'))).toBe(true);
    const b = resolveEvent(courier(true), 'sign'); expect(b.parcels).toEqual([{ label: 2, ghost: true }]); expect(b.violations.some((v) => v.rule === 7)).toBe(true);
    expect(resolveEvent(courier(false), 'refuse').parcels ?? []).toEqual([]); expect(resolveEvent(courier(true), 'callOwner').parcels ?? []).toEqual([]);
    a = structuredClone(a); a.phase = 'summary'; a = nextNight(a); expect(a.parcels).toHaveLength(1); // พัสดุอยู่ข้ามคืน
  });
  it('ตรวจล็อกเกอร์ตอนปิดร้านแสดงจำนวนพัสดุและกล่องเย็นจัด และกล้องห้องล็อกเกอร์เห็นเหมือนกัน', () => {
    let g = structuredClone(toClosing()); g.parcels = [{ label: 0, ghost: false }, { label: 1, ghost: true }];
    g = closeGo(g, 'inv'); const l = g.log.join('\n'); expect(l).toContain('มีพัสดุ 2 ชิ้น'); expect(l).toContain('เย็นจัด');
    expect(g.log.every((x) => !hasThai(trLine(x)))).toBe(true);
    expect(cctvView(g, 'locker')).toMatchObject({ parcels: 2, ghostParcel: true }); expect(cctvView(g, 'front')?.parcels).toBe(0);
  });
});

describe('1.5 ภาพจากกล้อง 3 ตัว', () => {
  it('เคาน์เตอร์เห็นลูกค้า; ร่างหลังเคาน์เตอร์เห็นเฉพาะตอนตรวจกล้องปิดร้านที่เคาน์เตอร์; หน้าร้านเห็นคนยืนรอก่อนเปิด', () => {
    let g = callNext(open(12)); expect(cctvView(g, 'counter')?.customer).toBe(true); expect(cctvView(g, 'locker')?.customer).toBe(false);
    let c = structuredClone(toClosing()); c.close.cctv = true; c.close.figure = true; expect(cctvView(c, 'counter')?.figure).toBe(true); expect(cctvView(c, 'locker')?.figure).toBe(false); expect(cctvView(c, 'front')?.figure).toBe(false);
    c.close.figure = false; expect(cctvView(c, 'counter')?.figure).toBe(false);
    let p = structuredClone(newGame(13)); p.prep.knocker = true; p.prep.t = 1; expect(cctvView(p, 'front')?.waiting).toBe(true); p.prep.t = 3; expect(cctvView(p, 'front')?.waiting).toBe(false);
  });
});

describe('1.5 หน้าจอ (ตรวจจากซอร์ส)', () => {
  it('มอนิเตอร์กล้องสร้างแท็บจาก CCTV_ROOMS เท่านั้น (ไม่มีแท็บห้องผู้จัดการ)', () => {
    expect(cctvSrc).toContain('CCTV_ROOMS.map'); expect(cctvSrc).not.toMatch(/setCam\('manager'\)/);
  });
  it('App ใช้แถบห้อง ฉากห้อง มอนิเตอร์กล้อง และจำกัดชั้น 5 ไว้ที่ห้องล็อกเกอร์', () => {
    expect(appSrc).toContain('ROOMS.map'); expect(appSrc).toContain('moveTo(s, rm)'); expect(appSrc).toContain('<NotiStage'); expect(appSrc).not.toContain('<RoomBox'); expect(appSrc).toContain('<CctvMonitor');
    expect(appSrc).toContain("room !== 'locker'"); expect(appSrc.match(/<CctvMonitor/g)!.length).toBeGreaterThanOrEqual(2);
  });
});

describe('v1.5.1: ปุ่มเตรียม/ปิดร้านต้องกดได้จากทุกห้อง (เดินอัตโนมัติ)', () => {
  it('UI ไม่ปิดปุ่มตรวจกลอน/ไฟ/ปิดประตูด้วย roomReason แต่เดินไปห้องที่ถูกให้เอง', () => {
    expect(appSrc).not.toMatch(/disabled=\{[^}]*\b(pw|cw)\(/);
    expect(appSrc).toContain("walkTo(s, PREP_ROOM['lock'])");
    expect(appSrc).toContain("walkTo(s, PREP_ROOM['light'])");
    expect(appSrc).toContain("walkTo(s, CLOSE_ROOM['door'])");
  });
  it('เริ่มที่เคาน์เตอร์: ตรวจกลอนจากเคาน์เตอร์ → เดินไปหน้าร้านฟรี แล้วตรวจสำเร็จ', () => {
    const g0 = newGame(7);
    expect(here(g0)).toBe('counter');
    const g1 = prepAction(moveTo(g0, 'front'), 'lock');
    expect(here(g1)).toBe('front');
    expect(g1.prep.lock).toBe(true);
    expect(g1.minute).toBe(g0.minute);
  });
});
