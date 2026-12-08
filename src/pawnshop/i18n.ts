import type { EndingId, Look, Room } from './game/types';
import { trLine } from './game/en';
import { describeFace, describeLook, SHELF_N } from './game/data';
export type Lang = 'th' | 'en';
const KEY = 'pawn5.lang';
let LANG: Lang = (() => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'th'; } catch { return 'th'; } })();
export const getLang = () => LANG;
export function setLang(l: Lang) { LANG = l; try { localStorage.setItem(KEY, l); } catch { /* storage unavailable */ } }
export const tr = (th: string, en: string) => (LANG === 'th' ? th : en);
/** แสดงข้อความที่เกมสร้าง (log, เหตุผล, ชื่อของ) ตามภาษาปัจจุบัน */
export const loc = (s: string) => (LANG === 'th' ? s : trLine(s));

const SKIN = ['fair skin', 'olive skin', 'tan skin', 'dark skin'], HAIR = ['black hair', 'dark brown hair', 'grey hair', 'dark red hair'];
const STYLE = ['short', 'long', 'bald'], COAT = ['grey-blue', 'reddish brown', 'dark green', 'dull yellow', 'dark purple', 'light grey'];
const faceEn = (l: Look) => `${SKIN[l.skin]}, ${l.style === 2 ? 'bald' : `${STYLE[l.style]} ${HAIR[l.hair]}`}`;
export const lookText = (l: Look) => (LANG === 'th' ? describeLook(l) : `${faceEn(l)}, wearing a ${COAT[l.coat] ?? 'navy'} coat`);
export const faceText = (l: Look) => (LANG === 'th' ? describeFace(l) : faceEn(l));
const SHELF_EN: Record<number, string> = { 1: 'Gold / jewellery', 2: 'Watches', 3: 'Electronics', 4: 'Collectibles / antiques' };
export const shelfName = (n: number) => (LANG === 'th' ? SHELF_N[n] : SHELF_EN[n]);

export const RULES_EN = [
  ['Opening time', 'Open the door at exactly 00:00. Check the lock, the front light and the CCTV first. Never open or talk through the door early. If the wall clock disagrees with the screen, trust the screen.'],
  ['Verify every customer', 'Check the ID card: name, photo, birth date. It must belong to the person in front of you. If not (someone else’s, wrong photo, altered, expired, unreadable) refuse at once, even if they say it is a relative’s.'],
  ['The first customer and the eye pendant', 'The first customer of the night may bring jewellery. A pendant shaped like an eye, sealed shut, must never be accepted at any price. Never touch or open it.'],
  ['The watch stopped at 03:33', 'Never open the back, wind it or set the time. Lay it on black cloth in the inspection tray, apart from ordinary watches.'],
  ['Storage and the fifth shelf', 'Shelves 1–4 are sorted by type. Shelf 5 stays locked at all times; never open it no matter who asks. If you find an item bearing a staff member’s name, record where it is and do not take it out.'],
  ['Tickets and redemption', 'Contract number, name, item and status must all match. Do not return an item if the name differs, unless a power of attorney is attached. If a ticket carries a staff name: refuse, file it as abnormal, never sign it.'],
  ['Customers with no reflection', 'If the customer has no reflection in the mirror, do not begin a transaction. Do not greet, do not ask a name, do not hand anything over. Press the owner-call button and wait for them to leave on their own. This applies to everyone who walks up to the counter, including couriers.'],
  ['Knocking from storage', 'Stop and count. 1 knock: carry on. 3 knocks: close the storage door from outside until 05:00. 5 knocks: turn off the storage light, step back, do not look at the door. Never answer a voice calling your name.'],
  ['There is only one owner', 'The owner wears a navy suit, a silver ring on the left ring finger, a brass key. If two people look like the owner, trust neither: lock the counter door, wait for the phone. If it rings once, follow the caller; if more than once, do not answer.'],
  ['Closing the shop', 'At 05:00 stop serving. Lock the door, count the cash, check items and tickets. Tickets without a contract number: never read the name, seal them in the red envelope. Review the CCTV; if someone stands behind the counter, close the screen and leave at once.'],
].map(([title, text], i) => ({ id: i + 1, title, text }));

export const LORE: Record<Lang, string[]> = {
  th: [
    'ยินดีต้อนรับสู่โรงรับจำนำหมายเลข 5\nคุณได้รับหน้าที่ดูแลร้านในช่วงเวลา 00:00 ถึง 05:00 น.\nหน้าที่ของคุณมีเพียงตรวจสอบตัวตน ประเมินทรัพย์สิน และทำรายการให้ถูกต้อง\nลูกค้าทุกคนต้องแสดงบัตรประชาชนก่อนทำรายการ\nโปรดอ่านกฎทั้ง 10 ข้อให้ครบ และจำไว้ว่า…\nไม่ใช่ทุกสิ่งที่ลูกค้านำมาจำนำ จะเป็นสิ่งที่ควรถูกเก็บรักษาไว้',
    'คุณคือ ธนา ธนรัตน์ นักศึกษาที่ต้องการงานพาร์ทไทม์ค่าแรงสูงไว้จ่ายค่าเทอม\nประกาศรับสมัครถูกติดไว้หน้าร้านเก่า ๆ ท้ายซอยหลังตลาด:\n“โรงรับจำนำหมายเลข 5 เปิดเฉพาะเที่ยงคืนถึงตีห้า ไม่ต้องมีประสบการณ์ ขอแค่อ่านกฎให้ครบ”',
    'ร้านนี้เปิดมานานกว่าที่ใครจำได้ แต่ไม่มีใครเคยเห็นมันตอนกลางวัน\nสมุดกฎถูกวางไว้บนเคาน์เตอร์ ที่ข้อ 5 มีรอยขีดทับจนกระดาษเกือบขาด\nเจ้าของร้านชื่อ ทิวา กำลังรอคุณอยู่หลังเคาน์เตอร์',
  ],
  en: [
    'Welcome to Pawnshop No. 5.\nYou are in charge of the shop from 00:00 to 05:00.\nYour job is simple: verify identities, appraise items and process each transaction correctly.\nEvery customer must show an ID card before any transaction.\nRead all 10 rules carefully, and remember…\nNot everything brought in to be pawned is meant to be kept.',
    'You are Thana Thanarat, a student looking for a well-paid part-time job to cover tuition.\nThe job ad was taped to the door of an old shop at the end of an alley behind the market:\n“Pawnshop No. 5. Open midnight to 5 a.m. only. No experience needed. Just read the rules.”',
    'The shop has been open longer than anyone can remember, yet no one has ever seen it by day.\nThe rulebook lies on the counter. Rule 5 has been scratched out so hard the paper has almost torn.\nThe owner, Tiwa, is waiting for you behind the counter.',
  ],
};
export const INTRO: { who: 'tiwa' | 'thana'; th: string; en: string }[] = [
  { who: 'tiwa', th: 'มาตรงเวลาดี ผมทิวา เจ้าของร้านนี้ ที่นี่ดูแปลก ๆ ใช่ไหม ไม่ต้องกังวล ขอแค่ทำตามกฎ', en: 'Right on time. I am Tiwa, the owner. This place feels strange, doesn’t it? Don’t worry. Just follow the rules.' },
  { who: 'thana', th: 'สวัสดี พี่ทิวา… งานนี้ต้องทำอะไรบ้าง', en: 'Hello, Tiwa… what does the job involve?' },
  { who: 'tiwa', th: 'ตรวจบัตร ประเมินของ ออกใบรับจำนำ ง่ายใช่ไหม แต่ลูกค้าตอนดึก ๆ ไม่ใช่ทุกคนที่เป็นอย่างที่เห็น', en: 'Check IDs, appraise items, issue tickets. Easy, right? But not every late-night customer is what they appear to be.' },
  { who: 'thana', th: '…หมายความว่ายังไง', en: '…What do you mean by that?' },
  { who: 'tiwa', th: 'อ่านกฎแล้วทำตามนั้น อย่าเปิดร้านก่อนเที่ยงคืน และอย่าเปิดชั้นที่ห้า ไม่ว่าใครจะบอกว่าเป็นผม', en: 'Read the rules and follow them. Never open before midnight, and never open the fifth shelf, no matter who says they are me.' },
  { who: 'thana', th: 'ไม่ว่าใครจะบอกว่าเป็นพี่…?', en: 'No matter who says they are you…?' },
  { who: 'tiwa', th: 'ผมเป็นเจ้าของร้านคนเดียว ถ้ามีเรื่องอะไรสำคัญ กดปุ่มเรียกเจ้าของร้านใต้เคาน์เตอร์ ผมจะมา… ', en: 'I am the only owner here. If anything important comes up, press the owner-call button under the counter. I will come… ' },
  { who: 'tiwa', th: 'ค่าแรงเข้าบัญชีทุกเช้าหลังตีห้า โชคดีนะ ธนา ธนรัตน์ ขอให้ได้เห็นพระอาทิตย์ขึ้นทุกวัน', en: 'Your pay goes into your account every morning after five. Good luck, Thana Thanarat. May you see the sunrise every day.' },
];
export const ENDINGS: Record<EndingId, Record<Lang, [string, string]>> = {
  good: { th: ['Good Ending: พนักงานกะดีเด่น', 'ธนาทำงานครบทั้งเจ็ดคืนโดยไม่ละเมิดกฎ เงินสดและทรัพย์สินครบถ้วน ทิวาวางซองเงินเดือนไว้บนเคาน์เตอร์ และไม่เอ่ยถึงชั้นที่ห้าอีกเลย'], en: ['Good Ending: Employee of the Month', 'Thana worked all seven nights without breaking a rule. Cash and stock were all accounted for. Tiwa left the pay envelope on the counter and never mentioned the fifth shelf again.'] },
  normal: { th: ['Normal Ending: จบกะตามปกติ', 'ธนารอดมาได้ แม้จะมีข้อผิดพลาดและเรื่องแปลก ๆ บางอย่างยังตามมา เสียงเคาะเบา ๆ ยังดังอยู่ในความฝันทุกคืน'], en: ['Normal Ending: Shift Over', 'Thana survived, though mistakes were made and some strange things followed. A soft knocking still echoes in every dream.'] },
  bad: { th: ['Bad Ending: ทรัพย์สินหมายเลข 5', 'ใบรับจำนำใบใหม่ถูกวางบนเคาน์เตอร์ ชื่อผู้จำนำคือชื่อคุณ… และทรัพย์สินที่ระบุ คือตัวคุณเอง ถูกเก็บไว้ที่ชั้นที่ห้า'], en: ['Bad Ending: Item No. 5', 'A new pawn ticket lies on the counter. The pawner’s name is yours… and the item listed is you, stored on the fifth shelf.'] },
  madness: { th: ['Madness Ending: เสียงที่ไม่หยุดเคาะ', 'สติของคุณขาดสะบั้นก่อนรุ่งสาง คนที่มาเปิดร้านตอนเช้าพบคุณนั่งอยู่หน้าห้องเก็บของ เคาะประตูซ้ำ ๆ… หนึ่ง สาม ห้า… แล้วเงียบฟังว่าใครจะเคาะตอบ'], en: ['Madness Ending: The Knocking That Never Stops', 'Your mind snapped before dawn. The one who opened the shop that morning found you sitting outside the storage room, knocking over and over… one, three, five… then listening to hear who would knock back.'] },
  secret: { th: ['Secret Ending: เจ้าของร้านคนถัดไป', 'ธนารู้แล้วว่าลูกค้าเหล่านั้นคือใคร และทำไมร้านจึงเปิดเพียงตอนเที่ยงคืน กุญแจทองเหลืองถูกวางลงในมือ แหวนเงินสวมอยู่ที่นิ้วนางซ้ายแล้ว'], en: ['Secret Ending: The Next Owner', 'Thana now knows who those customers were, and why the shop opens only at midnight. The brass key rests in a palm, and a silver ring already circles the left ring finger.'] },
  true: { th: ['True Ending', 'ธนาก้าวออกจากร้านในนรก และไม่เคยได้กลับขึ้นมาอีกเลย'], en: ['True Ending', 'Thana walks out of the shop in hell, and never comes back up.'] },
  hellord: { th: ['Lord of Hell', 'ธนานั่งบนบัลลังก์นรก และโรงรับจำนำหมายเลข 5 กลายเป็นร้านของเขา'], en: ['Lord of Hell', 'Thana takes the throne of Hell, and Pawnshop No. 5 becomes his shop.'] },
  pawnman: { th: ['Pawnshop Man', 'ธนาสะดุ้งตื่นขึ้นมา ทุกอย่างเป็นแค่ความฝัน แต่ของในร้านหายไปจริง ๆ'], en: ['Pawnshop Man', 'Thana jolts awake. It was all a dream, but the shop really has been emptied.'] },
};

/** ฉากจบลับ: ไม่อยู่ใน ENDING_ORDER จนกว่าจะปลดล็อก */
export const SECRET_ENDINGS: EndingId[] = ['pawnman', 'true', 'hellord'];
export const ENDING_ORDER: EndingId[] = ['good', 'normal', 'bad', 'madness', 'secret'];
/** เงื่อนไขปลดล็อกของแต่ละฉากจบ (how = เมื่อค้นพบแล้ว, hint = ใบ้ตอนยังไม่เจอ) */
export const ENDING_INFO: Record<EndingId, { how: Record<Lang, string>; hint: Record<Lang, string> }> = {
  good: { how: { th: 'ผ่านครบ 7 คืน ละเมิดกฎระดับ 2 ได้ไม่เกิน 1 ครั้ง (ห้ามระดับ 3) สติไม่ต่ำกว่า 35 และมูลค่าสุทธิไม่ลดเกิน 20%', en: 'Survive all 7 nights with at most one level 2 violation (no level 3), sanity of at least 35 and net worth down by no more than 20%.' }, hint: { th: 'ทำตามกฎอย่างไม่มีที่ติ', en: 'Follow the rules flawlessly.' } },
  normal: { how: { th: 'รอดครบ 7 คืน แต่ไม่เข้าเงื่อนไขของฉากจบอื่น', en: 'Survive all 7 nights without meeting any other ending’s conditions.' }, hint: { th: 'รอดมาได้ก็พอ', en: 'Just getting through is enough.' } },
  bad: { how: { th: 'ละเมิดกฎระดับร้ายแรง (ระดับ 3) ครบ 2 ครั้ง', en: 'Commit two severe (level 3) violations.' }, hint: { th: 'บางข้อห้ามเด็ดขาดจริง ๆ', en: 'Some rules truly are absolute.' } },
  madness: { how: { th: 'สติลดลงเหลือ 0 จากการละเมิดกฎสะสม', en: 'Let your sanity fall to 0 through accumulated violations.' }, hint: { th: 'ทุกคนมีขีดจำกัดของจิตใจ', en: 'Every mind has a limit.' } },
  secret: { how: { th: 'จัดการเจ้าของร้านสองคนให้ถูกต้อง บันทึกกล่องชื่อพนักงานโดยไม่แตะต้อง เก็บใบรับจำนำชื่อพนักงานเข้าแฟ้มผิดปกติ ไม่ละเมิดระดับ 2 ขึ้นไปเลย สติไม่ต่ำกว่า 60 แล้วรับกุญแจจากทิวาในคืนที่ 7', en: 'Handle the two owners correctly, record the staff-named box without touching it, file the staff-named ticket as abnormal, commit no level 2+ violation, keep sanity at 60 or more, then take Tiwa’s key on night 7.' }, hint: { th: 'ร้านนี้ซ่อนอะไรไว้ที่ชั้นที่ห้า? ทิวามีเพียงคนเดียว', en: 'What does this shop hide on the fifth shelf? There is only one Tiwa.' } },
  true: { how: { th: 'โทร 000 แล้วเดินออกจากประตูร้านในนรก', en: 'Dial 000, then walk out of the shop door in hell.' }, hint: { th: '???', en: '???' } },
  hellord: { how: { th: 'โทร 666 ลงนามสัญญา แล้วผ่านนรกครบ 15 ห้อง', en: 'Dial 666, sign the contract, and clear all 15 rooms of Hell.' }, hint: { th: '???', en: '???' } },
  pawnman: { how: { th: 'โทร *777*888# จากโทรศัพท์หน้าเคาน์เตอร์', en: 'Dial *777*888# on the counter phone.' }, hint: { th: '???', en: '???' } },
};

export type SceneLine = { who: 'tiwa' | 'thana' | 'narr'; th: string; en: string };
/** บทคัตซีนของแต่ละฉากจบ (narr = คำบรรยาย) */
export const ENDING_SCENES: Record<EndingId, SceneLine[]> = {
  good: [
    { who: 'tiwa', th: 'ครบเจ็ดคืนแล้วนะ ธนา ผมนับทุกคืนเลย', en: 'Seven nights, Thana. I counted every one.' },
    { who: 'thana', th: 'ไม่มีใครบอกเลยว่ากฎพวกนั้นมีไว้เพื่ออะไร…', en: 'Nobody ever told me what those rules were for…' },
    { who: 'tiwa', th: 'ไม่ต้องรู้ก็ได้ คนที่ทำตามกฎได้ครบ มักได้เห็นพระอาทิตย์ขึ้นเสมอ', en: 'You don’t need to know. Those who keep every rule always see the sun rise.' },
    { who: 'narr', th: 'ทิวาวางซองเงินเดือนไว้บนเคาน์เตอร์ แสงแรกของวันสาดผ่านกระจกหน้าร้านเป็นครั้งแรก', en: 'Tiwa sets the pay envelope on the counter. For the first time, morning light spills through the shop window.' },
    { who: 'thana', th: 'ขอบคุณนะ พี่ทิวา', en: 'Thank you, Tiwa.' },
    { who: 'tiwa', th: 'ชั้นที่ห้าเก็บของที่ไม่มีใครมาไถ่ ไม่ใช่ของนะ ธนา เป็นเงา ของคนที่ลืมว่าเคยฝากไว้', en: 'The fifth shelf keeps what nobody came to redeem. Not objects, Thana. Shadows, of people who forgot they left them here.' },
    { who: 'thana', th: 'แล้วถ้าไม่มีใครกลับมารับเลยล่ะ', en: 'And if no one ever comes back for them?' },
    { who: 'tiwa', th: 'ก็เฝ้าต่อไป เหมือนที่คนก่อนผมเฝ้า แต่เธอไม่ต้องแล้ว กลับไปนอนเถอะ', en: 'Then we keep watching, as the ones before me did. But you do not have to. Go home and sleep.' },
    { who: 'narr', th: 'ธนาเดินออกจากร้านท่ามกลางแสงเช้า เงาของเขาทอดยาวอยู่บนพื้นถนนครบถ้วน ไม่ขาดไปแม้แต่นิดเดียว', en: 'Thana walks out into the morning light. Her shadow stretches long across the road, whole, missing nothing.' },
  ],
  normal: [
    { who: 'narr', th: 'ฝนยังไม่หยุดตก ทิวาไม่อยู่ที่ร้าน เหลือเพียงโน้ตใบเล็กบนเคาน์เตอร์', en: 'The rain has not stopped. Tiwa is not at the shop. Only a small note remains on the counter.' },
    { who: 'narr', th: '“ผ่านมาได้ก็ดีแล้ว เรื่องที่พลาดไป อย่าไปคิดถึงมัน”', en: '“You made it through. Don’t think about what went wrong.”' },
    { who: 'thana', th: '…แต่ทำไมยังได้ยินเสียงเคาะอยู่เลย', en: '…Then why can I still hear the knocking?' },
    { who: 'narr', th: 'ใต้โน้ตมีลายมือเล็ก ๆ อีกบรรทัด: “ชั้นที่ห้า ไม่ต้องถาม ไม่ต้องเปิด คืนนี้ก็เหมือนทุกคืน”', en: 'Beneath the note, one more small line: “The fifth shelf. Do not ask. Do not open. Tonight is like every night.”' },
    { who: 'thana', th: 'ไม่ต้องถาม… แต่ถ้าไม่มีใครถามเลย แล้วใครจะรู้ว่ามีคนหายไป', en: 'Do not ask… but if no one ever asks, who will know someone is missing?' },
    { who: 'narr', th: 'ธนาเดินออกจากร้านตอนเช้าโดยไม่หันกลับไปมอง และไม่แน่ใจว่าจะกลับมาอีกหรือไม่', en: 'Thana leaves in the morning without looking back, unsure whether to ever return.' },
    { who: 'narr', th: 'เงาที่ทอดตามไปบนถนนเปียก ดูสั้นกว่าที่ควรจะเป็นนิดหนึ่ง', en: 'The shadow trailing behind across the wet road looks a little shorter than it should.' },
  ],
  bad: [
    { who: 'narr', th: 'บนเคาน์เตอร์ มีใบรับจำนำใบใหม่วางอยู่ ลายมือสวยเรียบร้อย', en: 'A new pawn ticket lies on the counter in neat handwriting.' },
    { who: 'thana', th: 'ผู้จำนำ… ธนา ธนรัตน์ ทรัพย์สิน… ?', en: 'Pawner… Thana Thanarat. Item… ?' },
    { who: 'narr', th: 'ไม่มีเลขที่สัญญา และไม่มีช่องไถ่ถอน', en: 'No contract number. No redemption date.' },
    { who: 'narr', th: 'เงาหลังเคาน์เตอร์ก้าวออกมาช้า ๆ ชั้นที่ห้าเปิดออกเอง และมีที่ว่างพอดีกับคุณ', en: 'The shadow behind the counter steps forward. The fifth shelf opens by itself, with a space exactly your size.' },
    { who: 'narr', th: 'ทรัพย์สินหมายเลข 5 ถูกบันทึกเรียบร้อย', en: 'Item No. 5 has been recorded.' },
  ],
  madness: [
    { who: 'narr', th: 'ก่อนรุ่งสาง เสียงเคาะไม่ได้มาจากห้องเก็บของอีกแล้ว มันมาจากในหัวของคุณ', en: 'Before dawn, the knocking no longer comes from the storage room. It comes from inside your head.' },
    { who: 'thana', th: 'หนึ่ง… สาม… ห้า… นับครบทุกครั้งตามกฎแล้ว ทำไมมันยังเคาะอยู่', en: 'One… three… five… I counted every time, just as the rule says. Why is it still knocking?' },
    { who: 'narr', th: 'คนที่มาเปิดร้านตอนเช้า พบคุณนั่งอยู่หน้าประตูห้องเก็บของ', en: 'The one who opens the shop in the morning finds you sitting before the storage room door.' },
    { who: 'thana', th: 'อย่าเปิดประตูนะ… ถ้าใครเคาะตอบ มันจะรู้ว่าเราอยู่ตรงนี้', en: 'Do not open the door… if anyone knocks back, it will know we are here.' },
    { who: 'narr', th: 'เคาะซ้ำ ๆ ด้วยรอยยิ้ม และไม่ยอมหันหลังกลับ', en: 'Knocking again and again, smiling, refusing to turn around.' },
  ],
  secret: [
    { who: 'tiwa', th: 'ผมมีตัวเดียวเสมอ ที่ผ่านมาคนที่เดินเข้ามาแล้วอ้างว่าเป็นผม ไม่ใช่ผมสักคน', en: 'There has only ever been one of me. Everyone who walked in claiming to be me was not.' },
    { who: 'thana', th: 'แล้วลูกค้าพวกนั้น… กล่องที่มีชื่อของผม… ชั้นที่ห้า…', en: 'And those customers… the box with my name… the fifth shelf…' },
    { who: 'tiwa', th: 'ร้านนี้ต้องมีคนเฝ้า ตั้งแต่ก่อนผม และจะมีต่อไปหลังจากผม', en: 'This shop needs a keeper. It did before me, and it will after me.' },
    { who: 'narr', th: 'กุญแจทองเหลืองถูกวางลงในมือของธนา แหวนเงินเลื่อนมาอยู่ที่นิ้วนางซ้ายพอดี', en: 'The brass key is placed in Thana’s palm. A silver ring slides onto the left ring finger, a perfect fit.' },
    { who: 'tiwa', th: 'ผมไปก่อนนะ ถึงเวลาที่ผมต้องพักแล้ว', en: 'I’ll be going now. It’s time I rested.' },
    { who: 'narr', th: 'เมื่อพระอาทิตย์ขึ้น ทิวาก็ไม่อยู่ที่เคาน์เตอร์อีกต่อไป', en: 'When the sun rises, Tiwa is no longer at the counter.' },
  ],
  get true() { return HELL_SCENES[hellVariant.v]; },
  hellord: [
    { who: 'narr', th: 'ปีศาจตัวสุดท้ายคุกเข่าลง ไฟนรกที่เคยแผดเผาเขา กลับส่องสว่างเป็นแสงบัลลังก์', en: 'The last demon kneels. The fire that once burned him now glows as the light of a throne.' },
    { who: 'thana', th: 'ผมไม่ได้อยากเป็นเจ้านรกหรอกนะ… แต่ถ้าต้องมีใครสักคนเฝ้าที่นี่', en: 'I never wanted to rule Hell… but someone has to keep watch here.' },
    { who: 'narr', th: 'เสียงทุ้มต่ำจากโทรศัพท์ดังขึ้นอีกครั้ง: “สัญญาเลือดสำเร็จแล้ว ธนา”', en: 'The deep voice on the phone speaks once more: “The blood contract is fulfilled, Thana.”' },
    { who: 'narr', th: 'ชั้นที่ห้าของโรงรับจำนำเปิดออกเอง ข้างในมีบัลลังก์ว่างรอเจ้าของใหม่อยู่ และตั๋วจำนำใบสุดท้ายเขียนชื่อว่า “เจ้านรก”', en: 'Shelf five opens by itself. An empty throne waits inside, and the last pawn ticket reads: “Lord of Hell.”' },
  ],
  pawnman: [
    { who: 'narr', th: 'ฝนยังตกไม่หยุด ธนาฟุบหน้าอยู่บนเคาน์เตอร์ ในความมืดมีเสียงเคาะ… เสียงเคาะ… และเสียงหัวเราะแผ่ว ๆ', en: 'The rain has not stopped. Thana lies face-down on the counter. In the dark: knocking… knocking… and faint laughter.' },
    { who: 'thana', th: 'ฮึก! …ไม่ ไม่นะ อย่าลากผม!', en: 'Huh! …No. No! Don’t drag me!' },
    { who: 'narr', th: 'ธนาสะดุ้งตื่น หอบหายใจ เหงื่อชุ่มหลัง เสียงเคาะเมื่อครู่เป็นแค่เสียงฝนบนหลังคา', en: 'Thana jolts awake, gasping, soaked in sweat. The knocking was only rain on the roof.' },
    { who: 'thana', th: 'ฝันไปเหรอ… ทั้งหมดเป็นแค่ฝัน… ดีแล้ว', en: 'A dream… it was only a dream. Thank god.' },
    { who: 'narr', th: 'ประตูหน้าร้านถูกผลักเปิดดังเอี๊ยด ทิวาก้าวเข้ามาพร้อมร่มเปียกฝน แล้วชะงัก', en: 'The front door creaks open. Tiwa steps in with a wet umbrella, and freezes.' },
    { who: 'tiwa', th: 'ธนา!? …นี่มันอะไรกัน', en: 'Thana!? …What is this?' },
    { who: 'narr', th: 'ลิ้นชักถูกรื้อ กระดาษเกลื่อนพื้น ชั้นเก็บของถูกงัดจนบิดเบี้ยว ช่องที่เคยมีของจำนำว่างเปล่าทั้งแถว', en: 'Drawers pulled out, papers strewn across the floor, shelves pried until they warped. Row after row of pawned items is gone.' },
    { who: 'tiwa', th: 'ผมฝากร้านไว้ให้คุณเฝ้าแค่คืนเดียว คุณหลับในเวลางานจนมีคนเข้ามาขโมยของเกลี้ยงร้านเลยเหรอ!', en: 'I left you in charge for one night. You fell asleep on the job and let someone strip the whole shop!' },
    { who: 'thana', th: 'ผมไม่ได้ตั้งใจ… ผมฝันว่า…', en: 'I didn’t mean to… I dreamed that…' },
    { who: 'tiwa', th: 'ผมไม่อยากฟังความฝัน ไม่ต้องมาทำงานอีกแล้ว คุณถูกไล่ออก!', en: 'I don’t want to hear about dreams. Don’t come back. You’re fired!' },
    { who: 'narr', th: 'ธนาเดินออกจากร้านท่ามกลางสายฝน เขาเพิ่งรู้ว่าสิ่งที่น่ากลัวกว่าผีทุกตัว คือการหลับในเวลางาน', en: 'Thana walks out into the rain, learning that nothing is scarier than falling asleep on the job.' },
  ],
};

/** ป้ายหน้ากล่องพัสดุที่พนักงานส่งพัสดุนำมา */
export const PARCELS: { to: Record<Lang, string>; from: Record<Lang, string> }[] = [
  { to: { th: 'โรงรับจำนำหมายเลข 5 (ถึงเจ้าของร้าน)', en: 'Pawnshop No. 5 (attn: the owner)' }, from: { th: 'ร้านเครื่องเขียนสยาม', en: 'Siam Stationery' } },
  { to: { th: 'เจ้าของร้าน ทิวา', en: 'The owner, Tiwa' }, from: { th: 'บริษัทขนส่งราตรี', en: 'Ratri Freight Co.' } },
  { to: { th: 'โรงรับจำนำหมายเลข 5', en: 'Pawnshop No. 5' }, from: { th: 'ไม่ระบุผู้ส่ง', en: 'Sender not stated' } },
  { to: { th: 'ฝ่ายบัญชี โรงรับจำนำหมายเลข 5', en: 'Accounts, Pawnshop No. 5' }, from: { th: 'ห้างทองเยาวราช', en: 'Yaowarat Gold Shop' } },
];

/** คัตซีนสั้นต้นคืน (สุ่ม 30%, ไม่ซ้ำ): ทุกอันมีเบาะแสเล็ก ๆ เกี่ยวกับกฎ แต่ไม่กระทบผลเกม */
export const VIGNETTES: Record<'cat' | 'message' | 'photo' | 'clock', { title: Record<Lang, string>; lines: SceneLine[] }> = {
  cat: { title: { th: 'แมวดำบนเคาน์เตอร์', en: 'A black cat on the counter' }, lines: [
    { who: 'narr', th: 'แมวดำตัวหนึ่งกระโดดขึ้นมานั่งบนเคาน์เตอร์ ทั้งที่ประตูหน้าร้านยังล็อกอยู่', en: 'A black cat leaps onto the counter, though the front door is still locked.' },
    { who: 'thana', th: '…เข้ามาได้ยังไง', en: '…How did you get in?' },
    { who: 'narr', th: 'มันจ้องไปที่ห้องเก็บของเขม็ง ตาสะท้อนแสงเหมือนมีบางอย่างเดินผ่านหลังคุณ', en: 'It stares fixedly at the storage room, its eyes catching the light as if something has walked past behind you.' },
    { who: 'narr', th: 'แล้วมันก็เดินหายไปในเงามืด โดยที่กระจกหลังร้านไม่มีเงาของมันเลย', en: 'Then it pads off into the dark, and the mirror at the back never showed it at all.' },
  ] },
  message: { title: { th: 'ข้อความจากเบอร์ไม่มีชื่อ', en: 'A message from an unnamed number' }, lines: [
    { who: 'narr', th: 'โทรศัพท์ของร้านสั่นบนเคาน์เตอร์ มีข้อความใหม่จากเบอร์ที่ไม่มีชื่อ', en: 'The shop phone buzzes on the counter. A new message from a number with no name.' },
    { who: 'narr', th: '“ผมทิวานะ ถ้าคืนนี้ใครอ้างว่าเป็นผม ให้ดูที่มือซ้ายก่อน”', en: '“It’s Tiwa. If anyone tonight claims to be me, look at the left hand first.”' },
    { who: 'thana', th: 'มือซ้าย… ทำไมต้องมือซ้ายนะ', en: 'The left hand… why the left?' },
    { who: 'narr', th: 'ข้อความหายไปเองทันทีที่อ่านจบ', en: 'The message deletes itself the moment you finish reading.' },
  ] },
  photo: { title: { th: 'ภาพถ่ายของผู้เฝ้าคนก่อน', en: 'A photograph of the previous keeper' }, lines: [
    { who: 'narr', th: 'ภาพถ่ายเก่าใบหนึ่งร่วงลงมาจากหลังเคาน์เตอร์ เป็นรูปคนยืนอยู่หน้าร้านเดียวกันนี้', en: 'An old photograph drifts down from behind the counter: someone standing in front of this very shop.' },
    { who: 'narr', th: 'ด้านหลังเขียนว่า “ผู้เฝ้าคนก่อน — อย่าเปิดชั้นที่ห้า”', en: 'On the back: “The previous keeper. Never open the fifth shelf.”' },
    { who: 'thana', th: '…แล้วเขาไปไหน', en: '…So where did they go?' },
    { who: 'narr', th: 'รอยขีดฆ่าบนใบหน้าในรูป ตรงกับรอยข่วนบนประตูห้องเก็บของ', en: 'The scratch across the face in the photo matches the gouges on the storage room door.' },
  ] },
  clock: { title: { th: 'นาฬิกาเดินถอยหลัง', en: 'The clock runs backwards' }, lines: [
    { who: 'narr', th: 'นาฬิกาบนผนังเดินถอยหลังเร็วขึ้นเรื่อย ๆ', en: 'The wall clock begins to run backwards, faster and faster.' },
    { who: 'narr', th: 'แล้วหยุดนิ่งที่ 03:33 พอดี', en: 'Then it stops dead at 03:33.' },
    { who: 'thana', th: 'นาฬิกาตรงนั้นเสียเหรอ…', en: 'Is that clock broken?…' },
    { who: 'narr', th: 'เมื่อเข็มขยับต่อ ทุกอย่างก็กลับเป็นปกติ เหมือนไม่มีอะไรเกิดขึ้น', en: 'When the hands move again, everything is as it was, as if nothing had happened.' },
  ] },
};

export const ROOM_ICON: Record<Room, string> = { counter: 'counter', manager: 'desk', locker: 'locker', front: 'door' };
export const ROOM_INFO: Record<Room, { name: Record<Lang, string>; desc: Record<Lang, string> }> = {
  counter: { name: { th: 'เคาน์เตอร์', en: 'Counter' }, desc: { th: 'จุดรับลูกค้า ตรวจบัตร ทำรายการ และมอนิเตอร์กล้องวงจรปิด', en: 'Where you serve customers, check IDs and watch the CCTV monitor.' } },
  manager: { name: { th: 'ห้องผู้จัดการ', en: 'Manager’s office' }, desc: { th: 'ห้องทำงานของทิวา ไม่มีกล้องวงจรปิด ลิ้นชักเก็บซองแดงอยู่ที่นี่', en: 'Tiwa’s office. No CCTV in here. The red-envelope drawer is kept in this room.' } },
  locker: { name: { th: 'ห้องล็อกเกอร์', en: 'Locker room' }, desc: { th: 'เก็บพัสดุที่ส่งมาที่ร้าน และมีประตูไปห้องเก็บทรัพย์สิน (ชั้น 1–5)', en: 'Delivered parcels are kept here, beside the door to the pawn storage (shelves 1–5).' } },
  front: { name: { th: 'หน้าร้าน', en: 'Storefront' }, desc: { th: 'ประตูและไฟหน้าร้าน ตรวจกลอนและไฟที่นี่ ถนนด้านนอกมีกล้อง', en: 'The front door and light. Check the lock and light here. A camera watches the street.' } },
};
export const CAM_NAME: Record<Room, { th: string; en: string } | null> = { counter: { th: 'กล้อง 1 เคาน์เตอร์', en: 'CAM 1 Counter' }, locker: { th: 'กล้อง 2 ห้องล็อกเกอร์', en: 'CAM 2 Locker room' }, front: { th: 'กล้อง 3 หน้าร้าน', en: 'CAM 3 Storefront' }, manager: null};

/** ฉากลับ “นรก” (เดินออกจากประตูร้านในโหมดนรก): สุ่มแบบถูกทรมาน หรือเป็นข้ารับใช้ */
export const hellVariant = { v: 'torment' as 'torment' | 'servant' };
export const HELL_SCENES: Record<'torment' | 'servant', SceneLine[]> = {
  torment: [
    { who: 'narr', th: 'ธนาก้าวพ้นประตูร้านเข้าสู่ความมืดที่ไม่มีถนนอยู่อีกต่อไป', en: 'Thana steps through the door into a darkness where the street no longer exists.' },
    { who: 'narr', th: 'มือซีด ๆ นับสิบโผล่ขึ้นมาจากพื้น ราวกับรออยู่นานแล้ว', en: 'Dozens of pale hands rise from the ground, as if they had been waiting a long time.' },
    { who: 'thana', th: 'อย่า… อย่าลากผม! ผมยังไม่ได้ผิดกฎนะ!', en: 'No… don’t drag me! I haven’t broken any rule!' },
    { who: 'narr', th: 'เสียงหัวเราะต่ำ ๆ ตอบกลับมา “ที่นี่ไม่มีกฎ มีแต่บัญชีหนี้”', en: 'A low laugh answers: “There are no rules here. Only ledgers.”' },
    { who: 'narr', th: 'ธนาถูกลากลงไป ไฟนรกกลืนเสียงร้อง และเสียงเคาะประตูก็เงียบหายไปตลอดกาล', en: 'Thana is dragged below. Hellfire swallows the screaming, and the knocking falls silent forever.' },
  ],
  servant: [
    { who: 'narr', th: 'ธนาก้าวพ้นประตูร้านเข้าสู่ความมืดที่ไม่มีถนนอยู่อีกต่อไป', en: 'Thana steps through the door into a darkness where the street no longer exists.' },
    { who: 'narr', th: 'เงาร่างสูงใหญ่ลุกขึ้นล้อมรอบ เขี้ยวและดวงตาหลายคู่เรืองแสงในความมืด', en: 'Tall shapes rise all around. Rows of fangs and eyes glow in the dark.' },
    { who: 'thana', th: 'พวกคุณเป็นใคร… ปล่อยผมนะ', en: 'Who are you… let me go.' },
    { who: 'narr', th: 'ปีศาจตนใหญ่ยื่นปลอกคอเหล็กให้ “หนี้ชั้นที่ห้า ต้องชดใช้ด้วยการรับใช้”', en: 'The largest demon holds out an iron collar. “The debt of the fifth shelf is paid in service.”' },
    { who: 'narr', th: 'ตั้งแต่คืนนั้น ธนายืนเฝ้าเคาน์เตอร์ในนรกด้วยรอยยิ้มที่ไม่ใช่ของตัวเอง คอยเรียกลูกค้าคนถัดไป', en: 'From that night on, Thana tends a counter in hell with a smile that is not his own, calling the next customer.' },
  ],
};
