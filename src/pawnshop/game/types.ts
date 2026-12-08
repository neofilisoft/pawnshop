export type RuleId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type IdStatus = 'MATCH' | 'OTHER_PERSON' | 'PHOTO_MISMATCH' | 'ALTERED' | 'EXPIRED' | 'UNREADABLE';
export type Cat = 'gold' | 'watch' | 'phone' | 'camera' | 'collect' | 'antique';
export interface Look { skin: number; hair: number; coat: number; style: number }
export interface Item { name: string; cat: Cat; condition: string; trueValue: number; askPrice: number; eyePendant?: boolean; stoppedAt?: string; notes: string[] }
export interface IdDoc { name: string; birth: string; expiry: string; masked: string; status: IdStatus; photo: Look; note: string }
export interface Ticket { no: string | null; holder: string; status: 'ACTIVE' | 'CLOSED'; staffNamed: boolean; poa: boolean; principal: number }
export interface Customer {
  id: string; name: string; kind: 'pawn' | 'redeem'; look: Look; idDoc: IdDoc; item: Item; ticket?: Ticket;
  behavior: string[]; reflection: boolean; greet: string; answers: string[]; triggers: RuleId[];
  /** คืนที่ 5+: ลูกค้าที่ไม่มีเงาบางคนมี “เงาปลอม” ในกระจกตอนเข้าร้าน จนกว่าจะตรวจกระจกหรือฟ้าแลบ */
  fakeReflection?: boolean;
  /** ลูกค้าประจำที่กลับมาหลายคืน (id ของตัวละคร) */
  recur?: string;
}
export type Shelf = number | 'tray'; // 0 = ตู้เซฟใต้เคาน์เตอร์ (ห้องเก็บล็อก)
export interface Stored { item: Item; ticketNo: string; owner: string; principal: number; shelf: Shelf }
export interface Violation { rule: number; level: 1 | 2 | 3; msg: string; night: number }
export interface Decision { act: 'accept' | 'reject' | 'callOwner'; pct?: number; shelf?: Shelf }
export type Room = 'counter' | 'manager' | 'locker' | 'front';
export type Phase = 'prep' | 'shift' | 'event' | 'closing' | 'summary' | 'ending';
export interface Session { id: boolean; item: boolean; ticket: boolean; mirror: boolean; asked: number; engaged: boolean; revealed?: boolean }
export interface Own { ring: 'L' | 'R'; key: 'brass' | 'silver' }
export type GameEvent =
  | { type: 'knock'; count: 1 | 3 | 5; voice: boolean }
  | { type: 'owners'; stage: 'choose' | 'phone' | 'pick'; rings: number; o: Own[]; real: number }
  | { type: 'courier'; ghost: boolean; label: number }
  | { type: 'staffItem' }
  | { type: 'offer' };
export type EventType = GameEvent['type'];
export type EndingId = 'good' | 'normal' | 'bad' | 'madness' | 'secret' | 'pawnman' | 'true' | 'hellord';
export interface GameState {
  v: 1; seed: number; rng: number; night: number; phase: Phase; minute: number;
  cash: number; sanity: number; anomaly: number; float: number;
  inventory: Stored[]; customer: Customer | null; session: Session;
  arrived: number; served: number; correct: number;
  log: string[]; logSeq?: number; violations: Violation[]; flags: Record<string, boolean>;
  envelope: number; ticketSeq: number;
  queue: { at: number; type: EventType }[]; event: GameEvent | null;
  prep: { lock: boolean; light: boolean; cctv: boolean; t: number; knocker: boolean; wall: boolean; asked?: number };
  close: { door: boolean; cash: boolean; inv: boolean; env: boolean; cctv: boolean; figure: boolean };
  nightStart: { cash: number; served: number; correct: number; viol: number };
  ending: EndingId | null;
  /** คัตซีนต้นคืนที่รอเล่น และรายการที่เล่นไปแล้ว (ไม่ซ้ำ) */
  cutscene?: string | null; cutscenesSeen?: string[];
  /** ห้องที่ผู้เล่นอยู่ (ไม่มี = เคาน์เตอร์) และพัสดุที่เก็บในล็อกเกอร์ */
  room?: Room; parcels?: { label: number; ghost: boolean }[];
  /** เรื่องแปลกที่เกิดเองตอนไม่มีลูกค้า (แค่บรรยากาศ ไม่เพิ่มค่าผิดปกติ ไม่นับเป็นการละเมิด) seq เพิ่มทุกครั้งที่เกิด */
  idle?: number;
  odd?: { seq: number; kind: string; n: number };
}
