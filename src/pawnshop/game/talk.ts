import type { Cat } from './types';

/** บทตอบตอน “สอบถาม” ลูกค้าเพิ่มเติม [ไทย, อังกฤษ] — เลือกจากแฮชของลูกค้า ไม่แตะ rng หลัก และไม่ทับบทที่เป็นเบาะแสของกฎ */
type T = readonly [string, string];
export const BY_CAT: Record<Cat, T[]> = {
  phone: [['รูปในเครื่องผมลบไปหมดแล้ว… ยกเว้นรูปเดียวที่ลบไม่ออก', 'I wiped every photo off it, except one that will not delete.'], ['ตอนตีสามมันมีสายเข้าทุกคืน ผมเลยไม่อยากเก็บไว้', 'It rings at three every night. I do not want to keep it.'], ['ปลดล็อกได้นะครับ รหัสคือวันที่ร้านนี้เปิด', 'You can unlock it. The code is the day this shop opened.']],
  camera: [['อย่าส่องเข้าช่องมองภาพนานนะ มันมองกลับ', 'Do not stare through the viewfinder too long. It looks back.'], ['ฟิล์มม้วนสุดท้ายผมไม่กล้าล้าง', 'I never dared develop the last roll.'], ['ถ่ายใครก็ติดแต่คนข้างหลังเสมอ', 'Whoever I shoot, the person behind them always comes out.']],
  gold: [['ทองชิ้นนี้ยายให้มา ท่านบอกว่าอย่าใส่ตอนฝนตก', 'My grandmother gave me this gold and said never to wear it in the rain.'], ['ชั่งให้ดีนะครับ ผมนับน้ำหนักมาแล้วสามรอบ', 'Weigh it well. I counted the weight three times.'], ['ของแท้ทุกกรัม ตราร้านยังอยู่ครบ', 'Genuine to the last gram, and the shop stamp is intact.']],
  watch: [['ตอนซื้อมาเข็มมันเดินตรงดีนะ ตอนนี้เดินช้ากว่าทุกคืนทีละนาที', 'It ran true when I bought it. Now it loses one minute more every night.'], ['ผมไม่เคยเห็นหน้าปัดมันตอนกลางวันเลย', 'I have never once seen its face in daylight.'], ['ฟังเสียงเดินสิ… มันเดินตามจังหวะหัวใจใคร', 'Listen to it tick. Whose heartbeat is that?']],
  collect: [['มีเรื่องเล่าว่าเจ้าของเก่าไม่ยอมขายให้ใครเลย', 'They say the old owner refused to sell it to anyone.'], ['ของสะสมชิ้นนี้ครบชุดแล้ว ยกเว้นชิ้นที่หายไป', 'The set is complete, except for the piece that went missing.'], ['อย่าเอาไปวางข้างกระจกนะครับ', 'Please do not set it beside a mirror.']],
  antique: [['อายุมากกว่าร้านนี้อีก ถ้าไม่เชื่อลองถามร้านดู', 'Older than this shop. Ask the shop, if you doubt me.'], ['ตอนเช็ดฝุ่น ผมได้ยินเสียงใครสักคนขอบคุณ', 'When I dusted it, I heard someone say thank you.'], ['ของเก่าแบบนี้ ไม่เคยอยู่กับใครนานหรอก', 'Antiques like this never stay with anyone for long.']],
};
export const BY_NIGHT: T[][] = [
  [['เพิ่งเปิดร้านใช่ไหมครับ เห็นไฟหน้าร้านแล้วอุ่นใจดี', 'You have just opened, right? The lamp out front is a comfort.']],
  [['เมื่อคืนผมเดินผ่านร้านนี้ มีคนยืนอยู่หน้าประตูทั้งที่ปิดอยู่', 'I passed this shop last night. Someone stood at the door while it was closed.']],
  [['คืนนี้คนในซอยหายไปหมดเลย ผมเดินมาคนเดียว… จริง ๆ นะ', 'The whole alley is empty tonight. I walked here alone. Really.']],
  [['ผมนับได้ว่าคุณทำงานมาสี่คืนแล้วนะ ไม่เหนื่อยเหรอ', 'I count four nights you have worked. Are you not tired?']],
  [['คืนที่ห้าแล้ว… พวกเขาเริ่มคุ้นหน้าคุณแล้วล่ะ', 'The fifth night. They are starting to know your face.']],
  [['อีกคืนเดียวเองนะ อดทนไว้ แล้วอย่าลืมดูกระจก', 'Only one more night. Hold on, and do not forget the mirror.']],
  [['คืนสุดท้ายแล้ว ใครสักคนกำลังรอคุณอยู่หลังห้องผู้จัดการ', 'The last night. Someone is waiting for you behind the manager’s office.']],
];
export const GENERAL: T[] = [
  ['ฝนไม่หยุดมาสามวันแล้ว คุณว่ามันจะหยุดไหม', 'The rain has not stopped for three days. Do you think it will?'],
  ['กาแฟที่นี่ไม่มีเหรอ… ไม่เป็นไร ผมไม่ได้หิวจริง ๆ หรอก', 'No coffee here? It is fine. I am not really hungry.'],
  ['ผมไม่ได้รีบนะ แต่ขอให้เสร็จก่อนตีสาม', 'I am in no rush, but please finish before three.'],
  ['ร้านนี้เงียบดีจังเลย เงียบจนได้ยินเสียงตัวเอง… สองเสียง', 'This shop is so quiet. I can hear myself, twice over.'],
  ['ผมคุ้นกับที่นี่ เคยมาตอนเด็กกับพ่อ', 'This place feels familiar. I came here as a child with my father.'],
  ['คุณสะกดชื่อผมถูกไหมครับ ไม่มีใครสะกดถูกเลย', 'Did you spell my name right? Nobody ever does.'],
  ['ถ้าได้เงินวันนี้ ผมจะไปเที่ยวทะเล… ถ้ายังมีทะเลเหลืออยู่', 'If I get paid tonight, I will go to the sea. If any sea is left.'],
];
/** อีสเตอร์เอ้ก: โผล่นาน ๆ ครั้ง (ราว 1 ใน 10 คน) */
export const EGGS: T[] = [
  ['ถ้ามีแมวดำนั่งบนเคาน์เตอร์ ให้ถามมันก่อนนะว่าจะรับเงินสดหรือโอน', 'If a black cat sits on your counter, ask it first whether it takes cash or transfer.'],
  ['ผมแวะมาจากร้านจำนำหมายเลข 6 ที่อยู่ถัดไปอีกซอย แต่ที่นั่นไม่มีใครเปิดประตูให้', 'I came from Pawnshop No. 6, one alley over. Nobody there would open the door.'],
  ['ฝากถามทิวาหน่อยว่าเงินเดือนเดือนนี้ได้ซองเดิมหรือเปล่า', 'Please ask Tiwa if this month’s pay comes in the same envelope.'],
  ['ผมได้ยินมาว่ามีกฎเจ็ดข้อ แต่ผมนับเจอแปด', 'I heard there are seven rules. I count eight.'],
  ['ที่ชั้นห้านั่น… ผมไม่เคยพูดว่าผมรู้จัก นะครับ', 'The fifth shelf. I never said I knew it, remember.'],
  ['ช่วยบอกเสียงในหัวผมหน่อยว่าผมไม่ได้ขายมันที่นี่', 'Tell the voice in my head I did not pawn it here.'],
  ['สะพานข้างร้านนี้ มีเก้าสิบเก้าก้าว ใช่ไหม แต่ผมนับได้เก้าสิบเก้าครึ่ง', 'The bridge by this shop is ninety-nine steps, yes? I counted ninety-nine and a half.'],
  ['ถ้าหนึ่งนาทีในร้านนี้เท่ากับสองวินาทีข้างนอก ผมคงไม่มาถึงตีสามหรอกนะ', 'If a minute in this shop is two seconds outside, I would never reach three o’clock.'],
  ['เคาน์เตอร์นี้เคยเป็นของ “พนักงานที่ไม่มีเงา” ใช่ไหม', 'This counter once belonged to a staff member with no shadow, did it not?'],
  ['อย่าลืมกดบันทึกเกมนะครับ ถึงผมจะไม่รู้ว่ามันคืออะไร', 'Do remember to save the game. Though I have no idea what that means.'],
];
import { RECUR_EN } from './recur-en';
export const TALK_EN: Record<string, string> = { ...RECUR_EN };
for (const t of [...Object.values(BY_CAT).flat(), ...BY_NIGHT.flat(), ...GENERAL, ...EGGS]) TALK_EN[t[0]] = t[1];

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** แทนบทตอบที่ไม่ใช่เบาะแสของกฎ (fixed = ช่องที่ห้ามแตะ) ด้วยบทเฉพาะหมวดของ/คืน/ทั่วไป และอีสเตอร์เอ้กนาน ๆ ครั้ง */
export function varyAnswers(answers: string[], fixed: Set<number>, key: string, cat: Cat, night: number): string[] {
  const out = [...answers]; let h = hash(key); const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return h; };
  const pools: T[][] = [BY_CAT[cat] ?? [], BY_NIGHT[Math.min(6, Math.max(0, night - 1))] ?? [], GENERAL];
  const egg = next() % 10 === 0;
  let eggAt = egg ? [0, 1, 2].filter((i) => !fixed.has(i))[next() % 3 % Math.max(1, [0, 1, 2].filter((i) => !fixed.has(i)).length)] : -1;
  for (let i = 0; i < out.length; i++) {
    if (fixed.has(i)) continue;
    if (i === eggAt) { out[i] = EGGS[next() % EGGS.length][0]; continue; }
    if (next() % 100 < 70) { const p = pools[next() % pools.length]; if (p.length) { const t = p[next() % p.length][0]; if (!out.includes(t)) out[i] = t; } }
  }
  return out;
}
