import type { Customer, GameState, IdDoc, IdStatus, Item, Look, Ticket } from './types';
import type { Rng } from './rng';
import { FIRST, GHOST_BEH, ITEMS, LAST, LINES, NORMAL_BEH, STAFF } from './data';
import { computeTriggers } from './rules';
import { varyAnswers } from './talk';
import { applyRegular } from './recur';

const p50 = (n: number) => Math.round(n / 50) * 50;
const full = (r: Rng) => `${r.pick(FIRST)} ${r.pick(LAST)}`;
export const mkLook = (r: Rng): Look => ({ skin: r.int(0, 3), hair: r.int(0, 3), coat: r.int(0, 5), style: r.int(0, 2) });
const other = (l: Look, r: Rng): Look => { let o = mkLook(r); while (o.skin === l.skin && o.hair === l.hair && o.style === l.style) o = mkLook(r); return o; };
const date = (r: Rng, a: number, b: number) => `${r.int(1, 28)}/${r.int(1, 12)}/${r.int(a, b)}`;
const BAD: IdStatus[] = ['OTHER_PERSON', 'PHOTO_MISMATCH', 'ALTERED', 'EXPIRED', 'UNREADABLE'];

export function mkItem(r: Rng, night: number, first: boolean): Item {
  if (first && (night === 1 || r.chance(0.35))) {
    const v = p50(r.int(8000, 14000));
    return { name: 'สร้อยทองพร้อมจี้รูปดวงตา', cat: 'gold', condition: 'ดี', trueValue: v, askPrice: p50(v * 1.5), eyePendant: true, notes: ['จี้รูปดวงตา ปิดสนิท ไม่มีรอยต่อให้เปิด', 'โลหะเย็นผิดปกติเมื่อสัมผัส'] };
  }
  const t = r.pick(ITEMS);
  const v = p50(r.int(t.v[0], t.v[1]));
  const it: Item = { name: t.name, cat: t.cat, condition: r.pick(['ดีมาก', 'ดี', 'พอใช้', 'เก่า']), trueValue: v, askPrice: p50(v * (0.8 + r.next() * 0.9)), notes: [r.pick(t.notes)] };
  if (t.cat === 'watch') {
    const s = night >= 3 && r.chance(0.35) ? '03:33' : r.pick(['07:12', '11:45', '02:10', '09:58', '']);
    if (s) it.stoppedAt = s;
    it.notes.push(s ? `เข็มหยุดอยู่ที่ ${s} น.` : 'เข็มเดินปกติ ตรงกับเวลาจริง');
  }
  return it;
}

export function genCustomer(g: Pick<GameState, 'night' | 'arrived' | 'inventory' | 'anomaly'> & { flags?: GameState['flags'] }, r: Rng, forceLook?: Look): Customer {
  const n = g.night, first = g.arrived === 0;
  const redeem = !first && n >= 2 && g.inventory.length > 0 && r.chance(0.35);
  const drawn = mkLook(r), look = forceLook ?? drawn; // วาดจาก rng เสมอ เพื่อให้สายสุ่มเท่าเดิม
  let name = full(r);
  let item: Item;
  let ticket: Ticket | undefined;
  if (redeem) {
    const st = r.pick(g.inventory);
    let v = r.next();
    if (n >= 5 && g.flags && !g.flags.staffTicketSeen) v = 0.9; // pity: ใบที่มีชื่อพนักงานต้องเจอก่อนคืนสุดท้ายแน่นอน
    item = structuredClone(st.item);
    ticket = { no: st.ticketNo, holder: st.owner, status: 'ACTIVE', staffNamed: false, poa: false, principal: st.principal };
    if (v < 0.55) name = st.owner;
    else if (v < 0.7) ticket.poa = r.chance(0.4);
    else {
      item = mkItem(r, n, false);
      if (v < 0.8) { ticket.status = 'CLOSED'; ticket.no = `P5-${r.int(1, n)}${r.int(100, 999)}`; name = st.owner; }
      else if (v < 0.85) { ticket.no = null; ticket.holder = name; }
      else { ticket.no = `P5-${r.int(1, n)}${r.int(100, 999)}`; ticket.staffNamed = true; ticket.holder = STAFF; }
    }
  } else item = mkItem(r, n, first);

  let status: IdStatus = 'MATCH';
  if (r.chance(Math.min(0.35, 0.1 + 0.04 * n))) status = r.pick(BAD);
  const doc: IdDoc = { name, birth: date(r, 2510, 2545), expiry: date(r, 2570, 2578), masked: `${r.int(1, 8)}-${r.int(1000, 9999)}-XXXXX-${r.int(10, 99)}-${r.int(0, 9)}`, status, photo: look, note: '' };
  if (status === 'OTHER_PERSON') { doc.name = full(r); doc.photo = other(look, r); }
  if (status === 'PHOTO_MISMATCH') doc.photo = other(look, r);
  if (status === 'ALTERED') doc.note = 'ตัวเลขวันเกิดมีรอยลบและเขียนทับด้วยหมึกต่างสี';
  if (status === 'EXPIRED') doc.expiry = date(r, 2563, 2568);
  if (status === 'UNREADABLE') { doc.name = '░░░░░ ░░░░░'; doc.birth = '░░/░░/░░░░'; doc.note = 'ข้อมูลเลือนจนอ่านไม่ได้'; }

  const reflection = !(n >= 2 && r.chance(Math.min(0.22, 0.04 * (n - 1) + g.anomaly / 600)));
  // เงาปลอม: สุ่มเฉพาะคืนที่ 5+ และเฉพาะลูกค้าที่ไม่มีเงาจริง (ไม่เรียกตัวสุ่มในกรณีอื่น เพื่อไม่กระทบลำดับสุ่มเดิม)
  const fakeReflection = n >= 5 && !reflection && r.chance(0.45);
  const behavior = reflection ? [r.pick(NORMAL_BEH)] : [r.pick(GHOST_BEH), r.pick(NORMAL_BEH)];
  const pool = [...LINES];
  const answers: string[] = [];
  for (let i = 0; i < 3; i++) answers.push(pool.splice(r.int(0, pool.length - 1), 1)[0]);
  if (item.eyePendant) answers[0] = 'จี้นั่นเป็นของแถมน่ะ ไม่ต้องสนใจหรอก ให้ราคาเท่าไรก็ได้';
  if (item.stoppedAt === '03:33') answers[1] = 'มันหยุดมาตั้งแต่คืนนั้น… อย่าไขมันเลยนะ';
  if (status === 'OTHER_PERSON') answers[1] = 'บัตรของญาติน่ะ เขาฝากมา ใช้แทนกันได้ไหม';
  if (!reflection) answers[2] = 'ฉันมาที่นี่ทุกคืน… คุณจำฉันไม่ได้หรือ';
  if (ticket && ticket.holder !== name && !ticket.staffNamed && ticket.no !== null) answers[0] = ticket.poa ? 'เจ้าของฝากมาไถ่แทน นี่ใบมอบอำนาจ' : 'เพื่อนฝากให้มาไถ่แทนน่ะ';

  // บทที่เป็นเบาะแสของกฎห้ามแตะ ที่เหลือสลับเป็นบทเฉพาะหมวด/คืน/อีสเตอร์เอ้ก (ใช้แฮช ไม่ใช้ rng หลัก)
  const fixed = new Set<number>();
  if (item.eyePendant) fixed.add(0); if (item.stoppedAt === '03:33') fixed.add(1); if (status === 'OTHER_PERSON') fixed.add(1); if (!reflection) fixed.add(2);
  if (ticket && ticket.holder !== name && !ticket.staffNamed && ticket.no !== null) fixed.add(0);
  const shown = varyAnswers(answers, fixed, `${name}|${item.name}|${n}|${g.arrived}`, item.cat, n);
  const c: Customer = {
    id: `C${r.int(1000, 9999)}`, name, kind: redeem ? 'redeem' : 'pawn', look, idDoc: doc, item, ticket, behavior, reflection,
    greet: redeem ? 'มาไถ่ของครับ นี่ใบรับจำนำ' : 'สวัสดีครับ ขอจำนำของหน่อย', answers: shown, triggers: [],
  };
  const out = applyRegular(c, n, g.arrived);
  out.triggers = computeTriggers(out);
  if (fakeReflection && !out.recur) out.fakeReflection = true;
  return out;
}
