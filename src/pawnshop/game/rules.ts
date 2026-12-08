import type { Cat, Customer, Decision, Item, RuleId, Session } from './types';

export const SHELF: Record<Cat, number> = { gold: 1, watch: 2, phone: 3, camera: 3, collect: 4, antique: 4 };
export const isCursedWatch = (i: Item) => i.stoppedAt === '03:33';

/** กฎที่ลูกค้าคนนี้เข้าข่าย (rule_triggers) — คำนวณจากคุณลักษณะจริง ไม่สุ่มแยก */
export function computeTriggers(c: Pick<Customer, 'idDoc' | 'item' | 'ticket' | 'reflection' | 'kind' | 'name'>): RuleId[] {
  const t: RuleId[] = [];
  if (c.idDoc.status !== 'MATCH') t.push(2);
  if (c.item.eyePendant && c.kind === 'pawn') t.push(3);
  if (isCursedWatch(c.item)) t.push(4);
  const k = c.ticket;
  if (c.kind === 'redeem' && k && (k.staffNamed || k.no === null || k.status === 'CLOSED' || (k.holder !== c.name && !k.poa))) t.push(6);
  if (!c.reflection) t.push(7);
  return t;
}

export interface V { rule: number; level: 1 | 2 | 3; msg: string }

/** ตัดสินการกระทำของผู้เล่นต่อลูกค้า → รายการการละเมิด (ว่าง = ถูกต้อง) */
export function judge(c: Customer, d: Decision, se: Session): V[] {
  const v: V[] = [];
  const add = (rule: number, level: 1 | 2 | 3, msg: string) => v.push({ rule, level, msg });
  if (!c.reflection) {
    // การ 'accept' กับลูกค้าที่ไม่มีเงา ถูกลงโทษไปแล้วตอนตรวจ/ถาม (inspect → eng()) จึงไม่นับซ้ำที่นี่
    if (d.act === 'reject') add(7, 1, 'ปฏิเสธเองโดยไม่กดเรียกเจ้าของร้านตามกฎข้อ 7');
    return v;
  }
  if (d.act === 'callOwner') { add(0, 1, 'เรียกเจ้าของร้านโดยไม่มีเหตุจำเป็น'); return v; }
  const blocking = c.triggers.filter((t) => t !== 4);
  if (d.act === 'reject') {
    if (!blocking.length) add(0, 1, 'ปฏิเสธลูกค้าที่ทำรายการได้ตามปกติ');
    return v;
  }
  if (c.idDoc.status !== 'MATCH') add(2, 2, `ทำรายการทั้งที่บัตรไม่ใช่ของลูกค้า (${c.idDoc.status})`);
  if (c.kind === 'pawn' && c.item.eyePendant) add(3, 2, 'รับจำนำสร้อยจี้รูปดวงตาปิดสนิท');
  const k = c.ticket;
  if (c.kind === 'redeem' && k) {
    if (k.staffNamed) add(6, 2, 'ทำรายการกับใบรับจำนำที่มีชื่อพนักงาน');
    else if (k.no === null) add(6, 2, 'คืนทรัพย์สินโดยไม่มีเลขที่สัญญา');
    else if (k.status === 'CLOSED') add(6, 2, 'สัญญานี้ปิดไปแล้ว');
    else if (k.holder !== c.name && !k.poa) add(6, 2, 'คืนทรัพย์สินให้คนที่ชื่อไม่ตรงโดยไม่มีใบมอบอำนาจ');
  }
  if (c.kind === 'pawn') {
    if (isCursedWatch(c.item)) { if (d.shelf !== 'tray') add(4, 2, 'เก็บนาฬิกา 03:33 รวมกับของทั่วไป'); }
    else if (d.shelf !== undefined && d.shelf !== 0 && d.shelf !== SHELF[c.item.cat]) add(0, 1, 'จัดเก็บทรัพย์สินผิดชั้น');
    if (d.pct === 90) add(0, 1, 'ให้ราคาสูงเกินนโยบายร้าน');
  }
  return v;
}

/** แนวทางที่ถูกต้อง (ใช้ทดสอบ/ตรวจภายใน) */
export function correctAction(c: Customer): Decision {
  if (!c.reflection) return { act: 'callOwner' };
  if (c.triggers.some((t) => t !== 4)) return { act: 'reject' };
  if (c.kind === 'redeem') return { act: 'accept' };
  return { act: 'accept', pct: 75, shelf: isCursedWatch(c.item) ? 'tray' : SHELF[c.item.cat] };
}
