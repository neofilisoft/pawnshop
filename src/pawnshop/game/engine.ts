import { makeRng, type Rng } from './rng';
import { genCustomer, mkLook } from './generator';
import { REGULARS, TIWA_NOTES } from './recur';
import { pickCutscene } from './cutscenes';
import { isCursedWatch, judge, SHELF } from './rules';
import { HAUNT, START_CASH } from './data';
import type { Decision, EndingId, Look, EventType, GameState, Own, Room, Session } from './types';

export const SHIFT_END = 300;

/* ---------- ห้องและการเดิน (1.5) ---------- */
export const ROOMS: readonly Room[] = ['counter', 'manager', 'locker', 'front'];
/** กล้องวงจรปิดมี 3 ตัว: เคาน์เตอร์ / ห้องล็อกเกอร์ / หน้าร้าน — ห้องผู้จัดการ (ห้องเจ้าของ) ไม่มีกล้อง */
export const CCTV_ROOMS: readonly Room[] = ['counter', 'locker', 'front'];
export const ROOM_TH: Record<Room, string> = { counter: 'เคาน์เตอร์', manager: 'ห้องผู้จัดการ', locker: 'ห้องล็อกเกอร์', front: 'หน้าร้าน' };
export const WALK_MIN = 1; // เดินเปลี่ยนห้องระหว่างทำงานใช้เวลา 1 นาที (ช่วงเตรียมร้าน/ปิดร้านไม่เสียเวลา)
export const here = (g: Pick<GameState, 'room'>): Room => g.room ?? 'counter';
const EVENT_ROOM: Partial<Record<EventType, Room>> = { staffItem: 'locker', offer: 'manager' }; // เหตุการณ์ “ค้นพบ” ต้องเดินไปที่ห้องนั้นจึงจะเริ่ม
const HINT: Partial<Record<EventType, string>> = { staffItem: 'ได้ยินเสียงกุกกักจากห้องล็อกเกอร์ เหมือนมีบางอย่างถูกลากไปมา', offer: 'เสียงทิวาเรียกมาจากห้องผู้จัดการ: “มาคุยกันหน่อย ก่อนห้าโมงนะ”' };
export const roomReason = (g: Pick<GameState, 'room'>, need: Room | null): string | null => (need && here(g) !== need ? `ต้องไปที่${ROOM_TH[need]}ก่อน` : null);
export function moveBlock(g: GameState, to: Room): string | null {
  if (g.phase !== 'prep' && g.phase !== 'shift' && g.phase !== 'closing') return 'ตอนนี้เดินไปไหนไม่ได้';
  if (here(g) === to) return 'คุณอยู่ที่นี่แล้ว';
  if (g.phase === 'shift' && g.customer) return 'มีลูกค้ารออยู่ที่เคาน์เตอร์ ต้องจัดการให้เสร็จก่อน';
  return null;
}
export const moveTo = (s: GameState, to: Room) => mut(s, (g, r) => {
  if (moveBlock(g, to)) return;
  g.room = to;
  say(g, `เดินไป${ROOM_TH[to]}`);
  if (g.phase === 'shift') { g.minute += WALK_MIN; tick(g, r); } // ช่วงเตรียม/ปิดร้านไม่เดินเวลา และห้ามเรียก tick (จะเปลี่ยน phase)
});
/** เวลาเดินเอง: ในกะ 1 นาทีในเกม = 2 วินาทีจริง (UI เรียกทุก 2 วินาที) */
export const CLOCK_MS = 2000;
export const passTime = (s: GameState, n = 1) => mut(s, (g, r) => {
  if (g.phase !== 'shift') return;
  g.minute += n;
  if (g.customer || g.event) g.idle = g.minute; else idleOdd(g);
  tick(g, r);
});

/* ---------- เรื่องแปลกตอนไม่เรียกลูกค้า / คนรอคิว ---------- */
/** เหตุการณ์บรรยากาศ: ไม่แตะ rng หลัก ไม่เพิ่มค่าผิดปกติ ไม่ลดสติ ไม่นับเป็นละเมิด */
export const ODD: Record<string, string> = {
  knock: 'มีเสียงเคาะกระจกหน้าร้านเบา ๆ สามจังหวะ… ไม่มีใครเดินเข้ามา',
  steps: 'ได้ยินเสียงเท้าย่ำช้า ๆ จากห้องล็อกเกอร์ เมื่อหันไปดูก็เงียบสนิท',
  lamp: 'ไฟหน้าร้านกะพริบสองครั้ง แล้วติดตามปกติ',
  whisper: 'เสียงกระซิบจากคนที่ยืนรอ… แต่ไม่มีใครขยับปาก',
  cold: 'ลมเย็นวูบผ่านหลังคอ กระจกหลังร้านขึ้นฝ้า',
  scare: 'เงาดำวูบผ่านกระจกข้างหลังคุณ… พอหันกลับไปก็ไม่มีอะไร',
};
/** ว่างเกินนี้ (นาทีในเกม; 5 นาที = 10 วินาทีจริง) หลังจบดีล แล้วยังไม่เรียกลูกค้า จะมีเรื่องแปลก */
export const IDLE_LIMIT = 5;
export const ODD_MAX = 24;
const derived = (g: GameState, salt: number) => makeRng((Math.imul(g.seed ^ 0x9e3779b1, 2654435761) ^ Math.imul(g.night + 1, 977) ^ Math.imul(g.minute + 1, 7919) ^ Math.imul(salt, 104729)) >>> 0);
function idleOdd(g: GameState) {
  const o = (g.odd ??= { seq: 0, kind: '', n: 0 });
  if (g.idle === undefined || g.idle > g.minute) { g.idle = g.minute; return; }
  if (g.minute - g.idle < IDLE_LIMIT) return;
  g.idle = g.minute;
  if (o.n >= ODD_MAX) return;
  const kinds = Object.keys(ODD);
  const kind = derived(g, 1).pick(kinds);
  o.seq++; o.n++; o.kind = kind; say(g, ODD[kind]);
}
/** คนที่ยืนรอในร้าน (ภาพอย่างเดียว) — หน้าตาได้จาก seed แยกต่างหาก ไม่กระทบสุ่มของเกม */
export const QUEUE_SLOTS = 8;
/** คนต่อคิวจริง 0-5 คน (ไม่นับคนที่กำลังทำรายการ) สุ่มจาก seed/คืน/ลำดับลูกค้า/ช่วงเวลา ไม่แตะ rng หลัก; ท้ายกะไม่มีคิว */
export const queueSize = (g: Pick<GameState, 'phase' | 'minute'> & Partial<Pick<GameState, 'seed' | 'night' | 'arrived'>>) => {
  if (g.phase !== 'shift' || g.minute >= 285) return 0;
  const gg = { seed: g.seed ?? 1, night: g.night ?? 1, minute: 0 } as GameState;
  return derived(gg, 901 + (g.arrived ?? 0) * 7 + Math.floor(g.minute / 25)).int(0, 5);
};
/** คนที่ยืนรอ: ลำดับที่ 0 คือคนที่จะเข้ามาที่เคาน์เตอร์คนถัดไปจริง ๆ (callNext ใช้หน้าตานี้) */
export const queueLooks = (g: GameState): Look[] => Array.from({ length: queueSize(g) }, (_, i) => mkLook(derived({ ...g, minute: 0 }, 17 + (g.arrived + i) * 31)));
/** ช่องยืนของแต่ละคน (0-7) คงที่ต่อคน สุ่มจุดเริ่มต่อคืน บางครั้งเรียงกันเป็นแถว 1-2 คน */
export const queueSlots = (g: GameState): number[] => {
  const k = derived({ ...g, minute: 0 }, 7001), base = k.int(0, QUEUE_SLOTS - 1), step = k.pick([3, 5]);
  return Array.from({ length: queueSize(g) }, (_, i) => (base + (g.arrived + i) * step) % QUEUE_SLOTS);
};
/** คนที่ยืนรอหน้าประตูก่อนเปิดร้าน (เมื่อมีเสียงเคาะ) 2–3 คน */
export const waiterLooks = (g: GameState): Look[] => (g.phase === 'prep' && g.prep.knocker && g.prep.t <= 1 ? Array.from({ length: g.night >= 4 ? 3 : 2 }, (_, i) => mkLook(derived({ ...g, minute: 0 }, 311 + i * 47))) : []);

/** ตรวจพัสดุในล็อกเกอร์ — ต้องอยู่ห้องล็อกเกอร์ ไม่มีโทษ จะปกติหรือไม่เป็นอีกเรื่อง */
export const checkParcels = (s: GameState) => mut(s, (g, r) => {
  if (g.phase !== 'shift' && g.phase !== 'prep' && g.phase !== 'closing') return;
  if (roomReason(g, 'locker')) return;
  const pc = g.parcels ?? [];
  if (!pc.length) say(g, 'ตรวจล็อกเกอร์: ยังไม่มีพัสดุ');
  else {
    say(g, `ตรวจล็อกเกอร์: มีพัสดุ ${pc.length} ชิ้น ป้ายหน้ากล่องครบทุกใบ`);
    if (pc.some((x) => x.ghost)) say(g, 'กล่องหนึ่งเย็นจัดและมีหยดน้ำเกาะ ทั้งที่ไม่มีใครแตะต้อง');
    else say(g, 'ทุกกล่องแห้งและอุณหภูมิปกติ');
  }
  if (g.phase === 'shift') { g.minute += 1; tick(g, r); }
});
/** ทิวาอยู่ร้าน (นั่งโต๊ะห้องผู้จัดการ): ตั้งแต่ข้อเสนอถึงเวลาและเข้าเงื่อนไข จนจบการคุย */
export const tiwaHere = (g: GameState) => g.phase === 'event' && g.event?.type === 'offer' || (g.phase === 'shift' && offerEligible(g) && g.queue.some((q) => q.type === 'offer' && q.at <= g.minute));
/** ห้องที่มีเหตุการณ์ค้นพบรออยู่ (เช่น กล่องชื่อพนักงานที่ล็อกเกอร์, ข้อเสนอของทิวาที่ห้องผู้จัดการ) */
export function waitingRooms(g: GameState): Room[] {
  const out = new Set<Room>();
  for (const q of g.queue) {
    const room = EVENT_ROOM[q.type];
    if (!room || q.at > g.minute || room === here(g)) continue;
    if (q.type === 'offer' && !offerEligible(g)) continue;
    out.add(room);
  }
  return [...out];
}
export interface CctvFrame { room: Room; customer: boolean; figure: boolean; parcels: number; ghostParcel: boolean; waiting: boolean }
/** ภาพจากกล้องของห้องนั้น (null = ไม่มีกล้อง) */
export function cctvView(g: GameState, room: Room): CctvFrame | null {
  if (!CCTV_ROOMS.includes(room)) return null;
  const parcels = g.parcels ?? [];
  return {
    room, customer: room === 'counter' && !!g.customer,
    figure: room === 'counter' && g.phase === 'closing' && g.close.cctv && g.close.figure,
    parcels: room === 'locker' ? parcels.length : 0, ghostParcel: room === 'locker' && parcels.some((p) => p.ghost),
    waiting: room === 'front' && g.phase === 'prep' && g.prep.knocker && g.prep.t <= 1,
  };
} // 00:00 → 05:00
const pad = (n: number) => String(n).padStart(2, '0');
export const fmt = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const blankSession = (): Session => ({ id: false, item: false, ticket: false, mirror: false, asked: 0, engaged: false });
export const worth = (g: GameState) => g.cash + g.inventory.reduce((a, s) => a + s.principal, 0) - g.float;

function mut(s: GameState, f: (g: GameState, r: Rng) => void): GameState {
  const g = structuredClone(s);
  const r = makeRng(g.rng);
  f(g, r);
  g.rng = r.state();
  return g;
}
export function say(g: GameState, m: string) {
  const t = g.phase === 'prep' ? (g.prep.t > 0 ? `23:${pad(60 - g.prep.t)}` : '00:00') : fmt(Math.min(g.minute, SHIFT_END));
  g.log.push(`[${t}] ${m}`);
  g.logSeq = (g.logSeq ?? g.log.length - 1) + 1;
  if (g.log.length > 80) g.log.shift();
}

export const LOAN = 40000;
/** เงินสำรองจากเจ้าของร้าน: เติมให้เมื่อเงินในลิ้นชักไม่พอ (บันทึกเป็นหนี้ หักจากมูลค่าสุทธิ) และบอกผู้เล่นเสมอ */
export function ensureCash(g: GameState, need: number) {
  let n = 0;
  while (g.cash < need) { g.cash += LOAN; g.float += LOAN; n++; }
  if (n) say(g, `เงินในลิ้นชักไม่พอ — เจ้าของร้านเติมเงินสำรอง ${(n * LOAN).toLocaleString()} บาท (บันทึกเป็นหนี้ หักจากมูลค่าสุทธิ)`);
}
/** เงื่อนไขข้อเสนอรับช่วงกิจการ — ตรวจ ณ เวลาที่ข้อเสนอจะเกิดขึ้นจริง (04:30 คืนที่ 7) ไม่ใช่ตอนเริ่มคืน */
export const offerEligible = (g: GameState) =>
  !!(g.flags.ownersHandled && g.flags.staffItemRecorded && g.flags.staffTicketFiled) && !g.violations.some((v) => v.level === 3);

export function violate(g: GameState, rule: number, level: 1 | 2 | 3, msg: string) {
  g.violations.push({ rule, level, msg, night: g.night });
  const [dc, ds, da] = level === 1 ? [-20, -2, 2] : level === 2 ? [0, -10, 10] : [0, -25, 25];
  g.cash += dc; g.sanity = Math.max(0, g.sanity + ds); g.anomaly = Math.min(100, g.anomaly + da);
  say(g, `[!] ${rule ? `ละเมิดกฎข้อ ${rule}` : 'ข้อผิดพลาด'}: ${msg}`);
  if (level > 1 && HAUNT[rule]) say(g, '… ' + HAUNT[rule]);
  if (g.sanity <= 0 || g.violations.filter((v) => v.level === 3).length >= 2) {
    g.phase = 'ending'; g.ending = g.sanity <= 0 ? 'madness' : 'bad'; g.customer = null; g.event = null;
  }
}

function startNight(g: GameState, r: Rng) {
  const lowCash = g.cash < 30000;
  if (lowCash) { g.cash += LOAN; g.float += LOAN; }
  Object.assign(g, { phase: 'prep', minute: 0, arrived: 0, customer: null, event: null, session: blankSession(), envelope: 0 });
  g.flags.storageLocked = false; g.flags.lightsOff = false;
  g.room = 'counter'; g.parcels ??= []; g.odd = { seq: g.odd?.seq ?? 0, kind: '', n: 0 };
  for (const k of Object.keys(g.flags)) if (k.startsWith('hint:')) delete g.flags[k];
  g.prep = { lock: false, light: false, cctv: false, t: r.int(2, 4), knocker: g.night >= 2 && r.chance(0.6), wall: g.night >= 3 && r.chance(0.6) };
  g.close = { door: false, cash: false, inv: false, env: false, cctv: false, figure: false };
  say(g, TIWA_NOTES[Math.min(6, g.night - 1)]);
  g.nightStart = { cash: g.cash, served: g.served, correct: g.correct, viol: g.violations.length };
  const n = g.night, q: { at: number; type: EventType }[] = [];
  const knocks = n < 2 ? 0 : n < 4 ? 1 : 2;
  for (let i = 0; i < knocks; i++) q.push({ at: r.int(40, 250), type: 'knock' });
  if (n === 6 || (n === 7 && r.chance(0.5))) q.push({ at: r.int(80, 200), type: 'owners' });
  if (n === 5 || (n > 5 && r.chance(0.5))) q.push({ at: r.int(60, 220), type: 'staffItem' });
  if (n === 7) q.push({ at: 270, type: 'offer' }); // ตรวจ offerEligible ตอนถึงเวลาจริงใน tick()
  if (n >= 2 && r.chance(0.5)) q.push({ at: r.int(40, 260), type: 'courier' }); // พนักงานส่งพัสดุชุดแดง
  g.queue = q.sort((a, b) => a.at - b.at);
  say(g, `เตรียมกะคืนที่ ${n} — ยังไม่เปิดร้าน หน้าจอแสดงเวลาก่อน 00:00 น.`);
  if (lowCash) say(g, `เงินสดต้นกะเหลือน้อย — เจ้าของร้านเติมเงินสำรอง ${LOAN.toLocaleString()} บาท (บันทึกเป็นหนี้ หักจากมูลค่าสุทธิ)`);
  // คัตซีนสั้น ๆ ต้นคืน: โอกาส 30% ไม่ซ้ำอันที่เคยเจอ (สุ่มเป็นลำดับสุดท้าย เพื่อไม่กระทบการสุ่มอื่นในคืนเดียวกัน)
  const cs = pickCutscene(r, g.cutscenesSeen ?? [], g.cutscene ?? null);
  if (cs) g.cutscene = cs;
}

export function newGame(seed = Date.now() >>> 0): GameState {
  const g: GameState = {
    v: 1, seed, rng: seed >>> 0, night: 1, phase: 'prep', minute: 0, cash: START_CASH, sanity: 100, anomaly: 0, float: 0,
    inventory: [], customer: null, session: blankSession(), arrived: 0, served: 0, correct: 0, log: [], violations: [], flags: {},
    envelope: 0, ticketSeq: 0, queue: [], event: null,
    prep: { lock: false, light: false, cctv: false, t: 3, knocker: false, wall: false },
    close: { door: false, cash: false, inv: false, env: false, cctv: false, figure: false },
    nightStart: { cash: START_CASH, served: 0, correct: 0, viol: 0 }, ending: null,
  };
  return mut(g, (x, r) => startNight(x, r));
}

const CUTSCENE_LOG: Record<string, string> = {
  cat: 'เหตุการณ์ก่อนเปิดร้าน: แมวดำบนเคาน์เตอร์', message: 'เหตุการณ์ก่อนเปิดร้าน: ข้อความจากเบอร์ไม่มีชื่อ',
  photo: 'เหตุการณ์ก่อนเปิดร้าน: ภาพถ่ายของผู้เฝ้าคนก่อน', clock: 'เหตุการณ์ก่อนเปิดร้าน: นาฬิกาเดินถอยหลัง',
};
/** ดูคัตซีนจบแล้ว: บันทึกว่าเคยเจอ (คืนถัดไปจะไม่สุ่มได้อันนี้อีก) */
export const ackCutscene = (s: GameState) => mut(s, (g) => {
  const id = g.cutscene;
  if (!id) return;
  g.cutscenesSeen = [...(g.cutscenesSeen ?? []), id]; g.cutscene = null;
  say(g, CUTSCENE_LOG[id] ?? id);
});

/** ผ่านแต่ละคืน: ความผิดปกติลดลง 1 ใน 3 แต่ถ้าสูงเกินครึ่ง (เล่นพลาดมาก) จะไม่ลดเลย */
export const ANOMALY_HALF = 50;
export const nightAnomaly = (a: number) => (a > ANOMALY_HALF ? a : Math.round((a * 2) / 3));
export const nextNight = (s: GameState) => mut(s, (g, r) => {
  if (g.phase !== 'summary') return;
  const before = g.anomaly;
  g.night++; g.sanity = Math.min(100, g.sanity + 10); g.anomaly = nightAnomaly(before);
  startNight(g, r);
  if (before > ANOMALY_HALF) say(g, `ความผิดปกติสูงเกินครึ่ง ไม่จางลงเมื่อผ่านคืน (${before})`);
  else if (before > 0) say(g, `ความผิดปกติจางลงหนึ่งในสาม (${before} → ${g.anomaly})`);
});

function startEvent(g: GameState, r: Rng, type: EventType) {
  if ((type === 'courier' || type === 'owners' || type === 'knock') && here(g) !== 'counter') { g.room = 'counter'; say(g, 'มีเหตุการณ์ที่เคาน์เตอร์ คุณรีบเดินกลับมาทันที'); }
  if (type === 'knock') {
    const count = r.pick(g.night < 4 ? ([1, 3] as const) : ([1, 3, 5] as const));
    g.event = { type: 'knock', count, voice: count >= 3 && r.chance(0.5) };
    say(g, 'ได้ยินเสียงเคาะจากห้องเก็บทรัพย์สิน — หยุดงานและนับจำนวนครั้ง');
  } else if (type === 'owners') {
    const fake = r.int(0, 1), v = r.int(0, 2);
    const real: Own = { ring: 'L', key: 'brass' };
    const fk: Own = v === 0 ? { ring: 'R', key: 'brass' } : v === 1 ? { ring: 'L', key: 'silver' } : { ring: 'R', key: 'silver' };
    g.event = { type: 'owners', stage: 'choose', rings: r.chance(0.65) ? 1 : r.int(2, 3), o: fake === 0 ? [fk, real] : [real, fk], real: fake === 0 ? 1 : 0 };
    say(g, 'เจ้าของร้านเดินเข้ามา… สองคนพร้อมกัน เหมือนกันทุกประการ');
  } else if (type === 'courier') {
    g.event = { type: 'courier', ghost: g.night >= 4 && r.chance(0.25), label: r.int(0, 3) };
    say(g, 'พนักงานส่งพัสดุชุดแดง หมวกแดงปีกเหลือง ถือกล่องเดินเข้ามาที่เคาน์เตอร์');
  } else if (type === 'staffItem') {
    g.event = { type: 'staffItem' };
    say(g, 'ในห้องเก็บของ คุณเห็นกล่องใบหนึ่งติดชื่อของคุณเอง');
  } else {
    g.event = { type: 'offer' };
    say(g, 'ทิวา เจ้าของร้านตัวจริง เรียกคุณเข้าไปคุยหลังเคาน์เตอร์');
  }
}

/** เดินเวลา/ตรวจเหตุการณ์/ปิดร้านที่ 05:00 — ทุก action เรียกท้ายสุด */
function tick(g: GameState, r: Rng) {
  if ((g.phase as string) === 'ending') return;
  if (g.event) { g.phase = 'event'; return; }
  const ok = (q: { at: number; type: EventType }) => q.at <= g.minute && (!EVENT_ROOM[q.type] || EVENT_ROOM[q.type] === here(g));
  if (g.queue.some((q) => q.type === 'offer' && q.at <= g.minute) && !offerEligible(g)) g.queue = g.queue.filter((q) => !(q.type === 'offer' && q.at <= g.minute)); // ข้อเสนอที่เงื่อนไขไม่ครบ: ทิ้งเงียบ ๆ ไม่ว่าอยู่ห้องไหน
  const i = g.queue.findIndex(ok);
  if (i >= 0) { const q = g.queue.splice(i, 1)[0]; startEvent(g, r, q.type); g.phase = 'event'; return; }
  for (const w of waitingRooms(g)) { // เหตุการณ์ค้นพบที่ถึงเวลาแล้วแต่ผู้เล่นอยู่ผิดห้อง: บอกใบ้ครั้งเดียวต่อคืน
    const type = (Object.keys(EVENT_ROOM) as EventType[]).find((t) => EVENT_ROOM[t] === w && g.queue.some((q) => q.type === t && q.at <= g.minute));
    const k = `hint:${type}`;
    if (type && !g.flags[k]) { g.flags[k] = true; say(g, HINT[type]!); }
  }
  if (g.minute >= SHIFT_END) {
    g.minute = SHIFT_END; g.customer = null; g.session = blankSession(); g.phase = 'closing';
    say(g, '05:00 น. หยุดรับลูกค้า เริ่มขั้นตอนปิดร้าน');
    return;
  }
  g.phase = 'shift';
}

export const forceEvent = (s: GameState, type: EventType) => mut(s, (g, r) => { startEvent(g, r, type); g.phase = 'event'; });

/* ---------- เตรียมกะ (กฎข้อ 1) ---------- */
/** สอบถามคนที่ยืนรอหน้าประตู: ทุกครั้งที่ถามได้ข้อความต่างกัน ไม่มีโทษ ไม่เพิ่มค่าผิดปกติ */
export const ASK_DOOR = [
  'ผ่านประตู: “ขอเข้าไปหน่อยได้ไหม ฝนตกหนักมากเลย”',
  'ผ่านประตู: “ฉันนัดไว้กับเจ้าของร้าน เขาบอกให้มาตอนเที่ยงคืนตรง”',
  'ผ่านประตู: “ทำไมไม่ตอบล่ะ… ฉันได้ยินเสียงหัวใจคุณอยู่ตรงนี้เลย”',
  'ผ่านประตู: “ถ้าไม่เปิด ฉันจะยืนรออยู่ตรงนี้จนกว่าจะถึงเวลา… พร้อมกับคนอื่น ๆ”',
  'ข้างนอกเงียบสนิท เหลือเพียงเสียงฝน และเงาหลายเงาใต้ช่องประตู',
] as const;
export type PrepA = 'lock' | 'light' | 'cctv' | 'wait' | 'door' | 'open' | 'ask';
/** ขั้นตอนเตรียมร้านแต่ละอย่างต้องทำที่ห้องไหน (null = ที่ไหนก็ได้) */
export const PREP_ROOM: Record<PrepA, Room | null> = { lock: 'front', light: 'front', door: 'front', ask: 'front', cctv: 'counter', wait: null, open: 'counter' };
export const prepReason = (g: GameState) => (!g.prep.lock || !g.prep.light || !g.prep.cctv ? 'ต้องตรวจกลอนประตู ไฟหน้าร้าน และกล้องวงจรปิดให้ครบก่อนเปิดร้าน' : null);
export const prepAction = (s: GameState, a: PrepA) => mut(s, (g, r) => {
  if (g.phase !== 'prep') return;
  const p = g.prep;
  if (roomReason(g, PREP_ROOM[a])) return; // ต้องอยู่ถูกห้อง (เช่น ตรวจกลอน/ไฟที่หน้าร้าน)
  if (a === 'lock') { p.lock = true; say(g, 'ตรวจกลอนประตู: แน่นหนา'); }
  else if (a === 'light') { p.light = true; say(g, 'ตรวจไฟหน้าร้าน: ติดปกติ'); }
  else if (a === 'cctv') { p.cctv = true; say(g, 'ตรวจกล้องวงจรปิด: ทำงานทุกตัว'); }
  else if (a === 'wait') {
    if (p.t > 0) {
      p.t--;
      say(g, p.t > 0 ? `รอเวลา… หน้าจอเกมแสดง 23:${pad(60 - p.t)}` : 'หน้าจอเกมแสดง 00:00 น. แล้ว');
      if (p.knocker && p.t === 1) say(g, 'มีเสียงเคาะประตูหน้าร้านเบา ๆ มีคนยืนรออยู่ด้านนอก');
      else if (p.knocker && p.t === 0) say(g, 'เสียงเคาะประตูหน้าร้านหยุดลง… แต่กลอนประตูขยับเอง');
    }
  } else if (a === 'ask') {
    if (!p.knocker || p.t > 1) say(g, 'แนบหูกับประตู: ไม่มีเสียงอะไรนอกจากเสียงฝน');
    else { const i = p.asked ?? 0; p.asked = i + 1; say(g, ASK_DOOR[Math.min(i, ASK_DOOR.length - 1)]); }
  } else if (a === 'door') {
    if (p.knocker && p.t > 0) { violate(g, 1, 2, 'เปิดประตูให้คนที่ยืนรอก่อนเวลา 00:00 น.'); p.knocker = false; }
  } else if (a === 'open') {
    if (prepReason(g)) return;
    if (p.t > 0) violate(g, 1, 2, 'เปิดร้านก่อนเวลา 00:00 น.');
    if ((g.phase as string) === 'ending') return;
    g.phase = 'shift'; g.minute = 0; say(g, 'เปิดร้านเวลา 00:00 น.');
    tick(g, r);
  }
});

/* ---------- ลูกค้า ---------- */
export const callNext = (s: GameState) => mut(s, (g, r) => {
  if (g.phase !== 'shift' || g.customer || here(g) !== 'counter') return; // ลูกค้ามาที่เคาน์เตอร์เท่านั้น
  const nextLook = queueLooks(g)[0];
  g.minute += 6;
  if (g.minute < SHIFT_END) {
    g.customer = genCustomer(g, r, nextLook); g.arrived++; g.session = blankSession();
    if (g.customer.ticket?.staffNamed) g.flags.staffTicketSeen = true;
    say(g, 'ลูกค้าเดินเข้าร้าน');
  }
  tick(g, r);
});

export type InspectA = 'id' | 'item' | 'ticket' | 'mirror' | 'ask' | 'openBack' | 'windWatch' | 'openPendant' | 'readName' | 'sign';
export const inspect = (s: GameState, what: InspectA) => mut(s, (g, r) => {
  const c = g.customer;
  if (!c || g.phase !== 'shift') return;
  const eng = () => { if (!c.reflection && !g.session.engaged) { g.session.engaged = true; violate(g, 7, 2, 'ทัก/ทำรายการกับลูกค้าที่ไม่ปรากฏในกระจก'); } };
  const cursed = c.item.stoppedAt === '03:33';
  switch (what) {
    case 'id': eng(); g.session.id = true; g.minute += 2; say(g, `ตรวจบัตรประชาชนของ “${c.name}”`); break;
    case 'item': eng(); g.session.item = true; g.minute += 2; say(g, `ตรวจทรัพย์สิน: ${c.item.name}`); break;
    case 'ticket': if (!c.ticket) return; eng(); g.session.ticket = true; g.minute += 2; say(g, 'ตรวจใบรับจำนำ'); break;
    case 'mirror': g.session.mirror = true; g.minute += 1; say(g, c.reflection ? 'ส่องกระจกหลังร้าน: เห็นเงาลูกค้าตามปกติ' : 'ส่องกระจกหลังร้าน: ไม่มีเงาของลูกค้า — มีเพียงเคาน์เตอร์ว่างเปล่า'); break;
    case 'ask': eng(); g.minute += 3; if (g.session.asked < c.answers.length) say(g, `ลูกค้า: “${c.answers[g.session.asked++]}”`); else say(g, 'ลูกค้านิ่งเงียบ ไม่มีอะไรจะพูดเพิ่ม'); break;
    case 'openBack': case 'windWatch':
      if (c.item.cat !== 'watch') return;
      g.minute += 1;
      if (cursed) violate(g, 4, 2, what === 'openBack' ? 'เปิดฝาหลังนาฬิกา 03:33' : 'ไขลาน/ปรับเวลานาฬิกา 03:33');
      else say(g, what === 'openBack' ? 'เปิดฝาหลัง: กลไกธรรมดา ไม่มีสิ่งผิดปกติ' : 'ไขลาน: เข็มเดินตามปกติ');
      break;
    case 'openPendant':
      if (!c.item.name.includes('จี้')) return;
      if (c.item.eyePendant) violate(g, 3, 2, 'แตะ/เปิดจี้รูปดวงตา'); else say(g, 'จี้พระเปิดไม่ได้ ไม่มีสิ่งผิดปกติ');
      break;
    case 'readName': if (c.ticket && c.ticket.no === null) { g.minute += 1; violate(g, 10, 2, 'อ่านชื่อผู้จำนำบนใบที่ไม่มีเลขที่สัญญา'); } break;
    case 'sign': if (c.ticket?.staffNamed) { g.minute += 1; violate(g, 6, 2, 'เซ็นชื่อบนใบรับจำนำที่ระบุชื่อพนักงาน'); } break;
  }
  tick(g, r);
});

export function canDecide(g: GameState, d: Decision): string | null {
  const c = g.customer;
  if (!c) return 'ไม่มีลูกค้าที่หน้าเคาน์เตอร์';
  if (d.act !== 'accept') return null;
  if (!g.session.id) return 'ต้องตรวจบัตรประชาชนก่อนทำรายการ';
  if (!g.session.item) return 'ต้องตรวจทรัพย์สินก่อนทำรายการ';
  if (c.kind === 'redeem' && !g.session.ticket) return 'ต้องตรวจใบรับจำนำก่อนไถ่ถอน';
  if (c.kind === 'pawn') {
    if (d.shelf === undefined && !g.flags.storageLocked) return 'เลือกที่จัดเก็บทรัพย์สินก่อน';
  }
  return null;
}

export const decide = (s: GameState, d0: Decision) => mut(s, (g, r) => {
  const c = g.customer;
  if (!c || g.phase !== 'shift') return;
  const d: Decision = { ...d0 };
  // ห้องเก็บถูกล็อก: ของทั่วไปเข้าตู้เซฟใต้เคาน์เตอร์ ส่วนนาฬิกา 03:33 ต้องอยู่ถาดผ้าดำเสมอ (ไม่นับว่าจัดเก็บผิดชั้น)
  if (g.flags.storageLocked && c.kind === 'pawn') d.shelf = isCursedWatch(c.item) ? 'tray' : 0;
  const why = canDecide(g, d);
  if (why) { say(g, '⛔ ' + why); return; }
  if (d.act === 'callOwner' && c.reflection) { violate(g, 0, 1, 'เรียกเจ้าของร้านโดยไม่มีเหตุจำเป็น'); tick(g, r); return; }
  const vs = judge(c, d, g.session);
  for (const v of vs) violate(g, v.rule, v.level, v.msg);
  if ((g.phase as string) === 'ending') return;
  if (d.act === 'callOwner') {
    say(g, 'กดปุ่มเรียกเจ้าของร้านใต้เคาน์เตอร์ ไม่ทักและไม่ยื่นอะไรให้ รอจนลูกค้าเดินออกไปเอง');
    g.minute += 15;
  } else if (d.act === 'reject') {
    if (c.ticket?.staffNamed) { g.flags.staffTicketFiled = true; say(g, 'เก็บใบรับจำนำไว้ในแฟ้มเอกสารผิดปกติ ไม่เซ็นชื่อ'); }
    else if (c.ticket && c.ticket.no === null) { g.envelope++; say(g, 'ใบรับจำนำไม่มีเลขที่สัญญา: เก็บไว้ใส่ซองแดงตอนปิดร้าน'); }
    say(g, 'ปฏิเสธรายการอย่างสุภาพ'); g.minute += 3;
  } else if (c.kind === 'pawn') {
    const offer = Math.round((c.item.trueValue * (d.pct ?? 75)) / 100);
    const principal = Math.min(offer, Math.round((c.item.trueValue * 75) / 100)); // ส่วนที่เกินนโยบาย (90%) ไม่ถูกนับเป็นมูลค่าสินทรัพย์/ดอกเบี้ย = ขาดทุนจริง
    const no = `P5-${g.night}${String(++g.ticketSeq).padStart(3, '0')}`;
    ensureCash(g, offer);
    g.cash -= offer;
    g.inventory.push({ item: c.item, ticketNo: no, owner: c.name, principal, shelf: d.shelf ?? 0 });
    say(g, `รับจำนำ ${c.item.name} ${offer} บาท ใบรับจำนำเลขที่ ${no} เก็บที่${d.shelf === 'tray' ? 'ถาดผ้าดำ' : d.shelf === 0 || d.shelf === undefined ? 'ตู้เซฟใต้เคาน์เตอร์' : ` ชั้น ${d.shelf}`}`);
    g.minute += 4;
  } else {
    const i = g.inventory.findIndex((x) => x.ticketNo === c.ticket?.no);
    if (i >= 0) { const st = g.inventory.splice(i, 1)[0]; const pay = Math.round(st.principal * 1.15); g.cash += pay; say(g, `คืน ${st.item.name} รับเงินไถ่ถอน ${pay} บาท`); }
    else say(g, 'ไม่พบทรัพย์สินตามสัญญานี้ในคลัง');
    g.minute += 4;
  }
  g.served++; if (!vs.length) g.correct++;
  g.customer = null; g.session = blankSession(); g.idle = g.minute;
  tick(g, r);
});

/** เงาปลอมหายไป (ฟ้าแลบ) — บันทึกใน session จึงคงอยู่หลังโหลดเซฟ */
export const revealFake = (s: GameState) => mut(s, (g) => {
  const c = g.customer;
  if ((g.phase !== 'shift' && g.phase !== 'event') || !c?.fakeReflection || g.session.revealed) return;
  g.session.revealed = true;
});

/* ---------- ห้องเก็บของ ชั้น 5 (กฎข้อ 5) ---------- */
export const openShelf5 = (s: GameState) => mut(s, (g, r) => {
  if (g.phase !== 'shift' && g.phase !== 'event') return;
  violate(g, 5, 3, 'พยายามเปิดชั้นที่ห้า');
  tick(g, r);
});

/* ---------- เหตุการณ์พิเศษ ---------- */
export const resolveEvent = (s: GameState, choice: string) => mut(s, (g, r) => {
  const e = g.event;
  if (!e || g.phase !== 'event') return;
  if (e.type === 'knock') {
    const need = ({ 1: 'continue', 3: 'lock', 5: 'lights' } as const)[e.count];
    if (choice === 'answer') violate(g, 8, 3, 'ตอบรับเสียงเรียกชื่อจากห้องเก็บของ');
    else if (choice === 'open') violate(g, 8, 2, 'เปิดประตูห้องเก็บทรัพย์สินระหว่างเสียงเคาะ');
    else if (choice !== need) violate(g, 8, 2, `ปฏิบัติไม่ตรงกับจำนวนเสียงเคาะ (${e.count} ครั้ง)`);
    else say(g, `เคาะ ${e.count} ครั้ง — ปฏิบัติถูกต้องตามกฎข้อ 8`);
    if (choice === 'lock') { g.flags.storageLocked = true; say(g, 'ปิดประตูห้องเก็บของด้านนอก ทรัพย์สินใหม่จะเก็บที่ตู้เซฟใต้เคาน์เตอร์จนถึง 05:00'); }
    if (choice === 'lights') { g.flags.lightsOff = true; say(g, 'ปิดไฟห้องเก็บของ ถอยกลับมาหลังเคาน์เตอร์ ไม่หันไปมองประตู'); }
    g.event = null; g.minute += 3;
  } else if (e.type === 'courier') {
    if (choice !== 'sign' && choice !== 'refuse' && choice !== 'callOwner') return;
    if (choice === 'sign') {
      if (e.ghost) violate(g, 7, 2, 'เซ็นรับพัสดุจากผู้ที่ไม่ปรากฏในกระจก'); else say(g, 'เซ็นรับพัสดุ — พนักงานส่งพัสดุโค้งให้แล้วเดินออกไป');
      (g.parcels ??= []).push({ label: e.label, ghost: e.ghost }); say(g, 'นำพัสดุไปเก็บในล็อกเกอร์ ห้องล็อกเกอร์');
    }
    else if (choice === 'refuse') { if (e.ghost) violate(g, 7, 1, 'ปฏิเสธพัสดุจากผู้ที่ไม่ปรากฏในกระจกโดยไม่กดเรียกเจ้าของร้าน (กฎข้อ 7)'); else violate(g, 0, 1, 'ปฏิเสธพัสดุที่ส่งมาตามปกติ'); }
    else if (e.ghost) say(g, 'กดปุ่มเรียกเจ้าของร้านใต้เคาน์เตอร์ ไม่เซ็นรับและไม่แตะกล่อง รอจนพนักงานส่งพัสดุเดินออกไปเอง');
    else violate(g, 0, 1, 'เรียกเจ้าของร้านโดยไม่มีเหตุจำเป็น');
    g.event = null; g.minute += choice === 'callOwner' && e.ghost ? 15 : 4;
  } else if (e.type === 'staffItem') {
    if (choice === 'record') { g.flags.staffItemRecorded = true; say(g, 'บันทึกตำแหน่งกล่อง จะแจ้งเจ้าของร้านหลังจบกะ ไม่แตะต้อง'); }
    else violate(g, 5, 3, 'นำของที่มีชื่อพนักงานออกจากห้องเก็บเอง');
    g.event = null; g.minute += 3;
  } else if (e.type === 'offer') {
    if (choice === 'accept') { g.flags.offerAccepted = true; say(g, 'คุณรับข้อเสนอรับช่วงกิจการ'); } else say(g, 'คุณปฏิเสธข้อเสนออย่างสุภาพ');
    g.event = null;
  } else {
    if (e.stage === 'choose') {
      if (choice === 'lock') { e.stage = 'phone'; say(g, 'ล็อกประตูเคาน์เตอร์ ปิดการทำรายการชั่วคราว รอโทรศัพท์ภายในร้าน'); }
      else { violate(g, 9, 3, 'เลือกเชื่อเจ้าของร้านคนใดคนหนึ่ง/ส่งมอบกุญแจ'); g.event = null; g.minute += 10; }
    } else if (e.stage === 'phone') {
      if (choice === 'answer') {
        if (e.rings > 1) { violate(g, 9, 3, 'รับสายโทรศัพท์ที่ดังมากกว่าหนึ่งครั้ง'); g.event = null; g.minute += 10; }
        else { e.stage = 'pick'; say(g, 'ปลายสาย: “คนที่แหวนอยู่นิ้วนางซ้ายและถือกุญแจทองเหลือง คือผมเอง ปล่อยเขาเข้ามา ส่วนอีกคนให้ไล่ออกไป”'); }
      } else {
        if (e.rings === 1) violate(g, 9, 1, 'ไม่รับสายโทรศัพท์ที่ดังเพียงหนึ่งครั้ง');
        else { g.flags.ownersHandled = true; say(g, 'ไม่รับสายตามกฎ เมื่อเสียงเงียบ คนทั้งสองเดินออกไปจากร้าน'); }
        g.event = null; g.minute += 10;
      }
    } else {
      const idx = choice === 'pick0' ? 0 : 1;
      if (idx === e.real) { g.flags.ownersHandled = true; say(g, 'ปล่อยเจ้าของร้านตัวจริงเข้ามา อีกคนหายไปในเงามืด'); }
      else violate(g, 9, 3, 'ปล่อยเจ้าของร้านปลอมเข้ามา');
      g.event = null; g.minute += 10;
    }
  }
  tick(g, r);
});

/* ---------- ปิดร้าน (กฎข้อ 10) ---------- */
export type CloseA = 'door' | 'cash' | 'inv' | 'env' | 'cctv' | 'leave' | 'keep';
/** ขั้นตอนปิดร้านแต่ละอย่างต้องทำที่ห้องไหน */
export const CLOSE_ROOM: Record<CloseA, Room | null> = { door: 'front', cash: 'counter', inv: 'locker', env: 'manager', cctv: 'counter', leave: 'counter', keep: 'counter' };
export const closeReason = (g: GameState) => {
  const c = g.close;
  if (!c.door || !c.cash || !c.inv || (g.envelope > 0 && !c.env)) return 'ต้องปิดประตู ตรวจเงินสด ตรวจทรัพย์สิน และใส่ซองแดง (ถ้ามี) ให้ครบก่อน';
  return null;
};
export function decideEnding(g: GameState): EndingId {
  const l3 = g.violations.filter((v) => v.level === 3).length;
  if (g.sanity <= 0) return 'madness';
  if (l3 >= 2) return 'bad';
  const l2 = g.violations.filter((v) => v.level === 2).length;
  // Secret ต้องรับข้อเสนอ และเล่นสะอาดกว่า Good: ไม่มีละเมิดระดับ 2+ เลย สติ >= 60
  if (g.flags.offerAccepted && l2 === 0 && g.sanity >= 60) return 'secret';
  // Good ง่ายกว่า: พลาดระดับ 2 ได้ 1 ครั้ง สติ >= 35 มูลค่าไม่ลดเกิน 20%
  if (l2 <= 1 && g.sanity >= 35 && worth(g) >= START_CASH * 0.8) return 'good';
  return 'normal';
}
export const closeAction = (s: GameState, a: CloseA) => mut(s, (g, r) => {
  if (g.phase !== 'closing') return;
  const c = g.close;
  if (roomReason(g, CLOSE_ROOM[a])) return;
  if (a === 'door') { c.door = true; say(g, 'ปิดประตูหน้าร้าน ลงกลอน'); }
  else if (a === 'cash') { c.cash = true; say(g, `ตรวจเงินสดในลิ้นชัก: ${g.cash} บาท`); }
  else if (a === 'inv') { c.inv = true; say(g, `ตรวจทรัพย์สิน ${g.inventory.length} ชิ้น ตู้เก็บของเรียบร้อย ชั้นที่ 5 ยังล็อกอยู่`);
    const pc = g.parcels ?? [];
    if (pc.length) { say(g, `ตรวจล็อกเกอร์: มีพัสดุ ${pc.length} ชิ้น`); if (pc.some((x) => x.ghost)) say(g, 'ล็อกเกอร์ช่องหนึ่งเย็นจัดและมีหยดน้ำเกาะ ทั้งที่ไม่มีใครแตะต้อง'); }
  }
  else if (a === 'env') { if (g.envelope > 0) { c.env = true; say(g, `ใส่ใบรับจำนำไม่มีเลขที่ ${g.envelope} ใบลงซองแดง เก็บในลิ้นชักเจ้าของร้าน โดยไม่อ่านชื่อ`); } }
  else if (a === 'cctv') {
    if (closeReason(g)) return;
    c.cctv = true; c.figure = r.chance(Math.min(0.85, 0.12 + g.anomaly / 110));
    say(g, c.figure ? 'กล้องย้อนหลัง 03:12 — มีร่างหนึ่งยืนหลังเคาน์เตอร์ ทั้งที่คุณไม่ได้อยู่ตรงนั้น' : 'กล้องย้อนหลัง: ไม่พบสิ่งผิดปกติหลังเคาน์เตอร์');
  } else if (a === 'keep') {
    if (c.cctv) { if (c.figure) violate(g, 10, 3, 'ดูกล้องวงจรปิดต่อทั้งที่มีคนยืนหลังเคาน์เตอร์'); else say(g, 'ดูต่ออีกครู่ ไม่พบอะไรเพิ่ม'); }
  } else if (a === 'leave') {
    if (!c.cctv || closeReason(g)) return;
    say(g, c.figure ? 'ปิดจอทันทีและออกจากร้านโดยไม่หันกลับไป' : 'ปิดจอ ออกจากร้าน');
    g.inventory.forEach((x) => { if (x.shelf === 0) x.shelf = SHELF[x.item.cat]; });
    g.envelope = 0;
    if (g.phase === 'closing') {
      if (g.night >= 7) { g.phase = 'ending'; g.ending = decideEnding(g); } else g.phase = 'summary';
    }
  }
});


/* ---------- โหมดผู้พัฒนา (Debug): ฟังก์ชันล้วนบน state เหมือนส่วนอื่น ใช้ผ่านแผงดีบักในเกมเท่านั้น ---------- */
/** ธงที่ทำให้ข้อเสนอของทิวา/จบ Secret ใช้ได้ เหมือนเล่นมาดีจนถึงคืนนี้ */
const DEV_FLAGS = ['ownersHandled', 'staffItemRecorded', 'staffTicketFiled'] as const;
/** ข้ามไปคืนที่ n: รีเซ็ตคืน (เหมือนเริ่มคืนใหม่) เก็บเงิน/ของ/สติไว้ ถ้า fresh=true ตั้งสถานะ “เล่นมาดี” ให้ */
export const devJumpNight = (s: GameState, n: number, fresh = true) => mut(s, (g, r) => {
  g.night = Math.max(1, Math.min(7, n)); g.ending = null; g.cutscene = null; g.event = null;
  if (fresh) { for (const f of DEV_FLAGS) g.flags[f] = true; g.sanity = 100; g.anomaly = Math.min(g.anomaly, 20); g.violations = []; g.cash = Math.max(g.cash, START_CASH); }
  startNight(g, r); say(g, `[DEV] jump to night ${g.night}`);
});
/** เตรียมกะให้ครบแล้วเปิดร้านทันที (ไม่ผ่านกฎข้อ 1) */
export const devOpenShop = (s: GameState) => mut(s, (g) => {
  if (g.phase !== 'prep') return;
  g.cutscene = null; g.prep = { ...g.prep, lock: true, light: true, cctv: true, t: 0, knocker: false, wall: false }; g.room = 'counter'; g.phase = 'shift'; g.minute = 0; g.idle = 0; say(g, '[DEV] shop opened');
});
export const devEndShift = (s: GameState) => mut(s, (g, r) => { if (g.phase === 'shift') { g.customer = null; g.event = null; g.minute = SHIFT_END; tick(g, r); } });
export const devSet = (s: GameState, patch: Partial<Pick<GameState, 'cash' | 'sanity' | 'anomaly' | 'minute'>>) => mut(s, (g) => {
  if (patch.cash !== undefined) g.cash = Math.max(0, patch.cash);
  if (patch.sanity !== undefined) g.sanity = Math.max(0, Math.min(100, patch.sanity));
  if (patch.anomaly !== undefined) g.anomaly = Math.max(0, Math.min(100, patch.anomaly));
  if (patch.minute !== undefined) g.minute = Math.max(0, Math.min(SHIFT_END, patch.minute));
});
export const devClearViolations = (s: GameState) => mut(s, (g) => { g.violations = []; say(g, '[DEV] violations cleared'); });
export const devFlag = (s: GameState, key: string, on: boolean) => mut(s, (g) => { g.flags[key] = on; });
export const devCutscene = (s: GameState, id: string) => mut(s, (g, r) => { if (g.phase !== 'prep') startNight(g, r); g.cutscene = id; });
export const devEnding = (s: GameState, id: EndingId) => mut(s, (g) => { g.phase = 'ending'; g.ending = id; g.customer = null; g.event = null; });
export const devOdd = (s: GameState, kind: string) => mut(s, (g) => { const o = (g.odd ??= { seq: 0, kind: '', n: 0 }); o.seq++; o.kind = kind; say(g, ODD[kind] ?? kind); });
/** เรียกลูกค้าประจำตามรอบที่เลือก (ต้องอยู่ในกะ) แทนลูกค้าคนปัจจุบัน */
export const devSpawnRegular = (s: GameState, id: string, visit: number) => mut(s, (g, r) => {
  const reg = REGULARS.find((x) => x.id === id), v = reg?.visits[visit]; if (!v || g.phase !== 'shift') return;
  const keep = { night: g.night, arrived: g.arrived };
  g.night = v.night; g.arrived = v.at; const c = genCustomer(g, r); g.night = keep.night; g.arrived = keep.arrived;
  g.customer = c; g.session = blankSession(); g.idle = g.minute; say(g, `[DEV] regular spawned: ${reg!.id} (night ${v.night})`);
});
/** ลูกค้าใหม่แบบสุ่มตามคืนปัจจุบัน (ทับคนปัจจุบัน) */
export const devSpawnRandom = (s: GameState) => mut(s, (g, r) => { if (g.phase !== 'shift') return; g.customer = genCustomer(g, r); g.session = blankSession(); g.idle = g.minute; });
