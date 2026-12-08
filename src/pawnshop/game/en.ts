/** ตารางแปลไทย→อังกฤษของข้อความที่เกมสร้างระหว่างเล่น (log, เหตุผลที่ปฏิเสธ, ชื่อของ, คำพูดลูกค้า) — เป็นฟังก์ชันล้วน ไม่แตะ state */
import { TALK_EN } from './talk';
export const hasThai = (s: string) => /[ก-๙]/.test(s);
const NAMES: Record<string, string> = {
  สมชาย: 'Somchai', วิภา: 'Wipa', ประเสริฐ: 'Prasert', นภา: 'Napa', ธีระ: 'Teera', กานดา: 'Kanda', อนุชา: 'Anucha', ปรียา: 'Preeya', สุรชัย: 'Surachai',
  มณี: 'Manee', พิชัย: 'Pichai', ลดา: 'Lada', เอกพล: 'Ekkapon', รัตนา: 'Rattana', ใจดี: 'Jaidee', แสงทอง: 'Saengthong', บุญมา: 'Boonma',
  เพชรรัตน์: 'Phetrat', ศรีสุข: 'Srisuk', วงศ์ใหญ่: 'Wongyai', ทองคำ: 'Thongkham', รุ่งเรือง: 'Rungrueang', ธนา: 'Thana', ธนรัตน์: 'Thanarat', ทิวา: 'Tiwa',
};
Object.assign(NAMES, { สุดา: 'Suda', ภูมิ: 'Phum', วิโรจน์: 'Wirot' });
const nm = (s: string) => s.split(' ').map((p) => NAMES[p] ?? p).join(' ');

const E: Record<string, string> = {
  // ---- idle oddities, door questions, parcel checks
  'เงาดำวูบผ่านกระจกข้างหลังคุณ… พอหันกลับไปก็ไม่มีอะไร': 'A dark shape slides across the glass behind you… nothing there when you turn.',
  'มีเสียงเคาะกระจกหน้าร้านเบา ๆ สามจังหวะ… ไม่มีใครเดินเข้ามา': 'A soft three-beat knock on the shop window… nobody walks in.',
  'ได้ยินเสียงเท้าย่ำช้า ๆ จากห้องล็อกเกอร์ เมื่อหันไปดูก็เงียบสนิท': 'Slow footsteps from the locker room. When you look, it is dead silent.',
  'ไฟหน้าร้านกะพริบสองครั้ง แล้วติดตามปกติ': 'The storefront light flickers twice, then burns normally.',
  'เสียงกระซิบจากคนที่ยืนรอ… แต่ไม่มีใครขยับปาก': 'Whispers from the people waiting… but no one’s lips move.',
  'ลมเย็นวูบผ่านหลังคอ กระจกหลังร้านขึ้นฝ้า': 'A cold draught crosses the back of your neck. The mirror fogs over.',
  'แนบหูกับประตู: ไม่มีเสียงอะไรนอกจากเสียงฝน': 'Ear to the door: nothing but the rain.',
  'ผ่านประตู: “ขอเข้าไปหน่อยได้ไหม ฝนตกหนักมากเลย”': 'Through the door: “May I come in? The rain is so heavy.”',
  'ผ่านประตู: “ฉันนัดไว้กับเจ้าของร้าน เขาบอกให้มาตอนเที่ยงคืนตรง”': 'Through the door: “I have an appointment with the owner. He said to come at midnight sharp.”',
  'ผ่านประตู: “ทำไมไม่ตอบล่ะ… ฉันได้ยินเสียงหัวใจคุณอยู่ตรงนี้เลย”': 'Through the door: “Why don’t you answer? I can hear your heartbeat right here.”',
  'ผ่านประตู: “ถ้าไม่เปิด ฉันจะยืนรออยู่ตรงนี้จนกว่าจะถึงเวลา… พร้อมกับคนอื่น ๆ”': 'Through the door: “If you won’t open, I’ll wait right here until it’s time… with the others.”',
  'ข้างนอกเงียบสนิท เหลือเพียงเสียงฝน และเงาหลายเงาใต้ช่องประตู': 'Silence outside. Only the rain, and several shadows under the door.',
  'ตรวจล็อกเกอร์: ยังไม่มีพัสดุ': 'Locker check: no parcels yet.',
  'กล่องหนึ่งเย็นจัดและมีหยดน้ำเกาะ ทั้งที่ไม่มีใครแตะต้อง': 'One box is ice cold and beaded with water, though no one has touched it.',
  'ทุกกล่องแห้งและอุณหภูมิปกติ': 'Every box is dry and at normal temperature.',
  // ---- items
  'สร้อยทองพร้อมจี้รูปดวงตา': 'Gold necklace with an eye pendant', 'โทรศัพท์มือถือ': 'Mobile phone', 'แท็บเล็ต': 'Tablet', 'กล้องฟิล์มเก่า': 'Old film camera',
  'กล้องดิจิทัล': 'Digital camera', 'สร้อยทองพร้อมจี้พระ': 'Gold necklace with an amulet', 'แหวนทองคำ': 'Gold ring', 'นาฬิกาพก': 'Pocket watch',
  'นาฬิกาข้อมือ': 'Wristwatch', 'การ์ดสะสมในกรอบ': 'Framed collectible card', 'กล่องดนตรีไม้': 'Wooden music box', 'เครื่องลายครามโบราณ': 'Antique blue-and-white ware',
  'กระดิ่งทองเหลืองเก่า': 'Old brass bell',
  'จอมีรอยขีดข่วน': 'Scratched screen', 'แบตเสื่อมเล็กน้อย': 'Slightly worn battery', 'มีสติกเกอร์การ์ตูนติดหลังเครื่อง': 'Cartoon sticker on the back',
  'มีฟิล์มค้างอยู่ในกล้อง': 'Film still inside the camera', 'สายสะพายเปื่อย': 'Frayed strap', 'เลนส์สะอาด ไม่มีเชื้อรา': 'Clean lens, no fungus',
  'ทองแท้ ตอกตราครบ': 'Real gold, fully hallmarked', 'จี้พระรุ่นเก่า เปิดไม่ได้': 'Old amulet pendant, cannot be opened', 'ตอกตราร้านทอง ครบถ้วน': 'Goldsmith hallmark complete',
  'ฝาหน้ามีรอยบุบ': 'Dent on the front cover', 'สายหนังเก่า': 'Old leather strap', 'กรอบแตกเล็กน้อย': 'Slightly cracked frame', 'ไขลานแล้วมีเสียงเพลงเบา ๆ': 'Plays a faint tune when wound',
  'มีรอยร้าวละเอียดที่ก้น': 'Hairline crack on the base', 'เสียงกังวานผิดปกติ': 'Its ring sounds wrong',
  'จี้รูปดวงตา ปิดสนิท ไม่มีรอยต่อให้เปิด': 'Eye pendant, sealed shut, no seam to open', 'โลหะเย็นผิดปกติเมื่อสัมผัส': 'The metal is unnaturally cold to the touch',
  'เข็มเดินปกติ ตรงกับเวลาจริง': 'Hands running normally, matching the real time',
  ดีมาก: 'Very good', ดี: 'Good', พอใช้: 'Fair', เก่า: 'Old',
  // ---- ID notes / behaviour / dialogue
  'ตัวเลขวันเกิดมีรอยลบและเขียนทับด้วยหมึกต่างสี': 'The birth-date digits are erased and rewritten in a different ink', 'บัตรหมดอายุแล้ว': 'The card has expired', 'ข้อมูลเลือนจนอ่านไม่ได้': 'The data has faded beyond reading',
  'พูดสุภาพ': 'Speaks politely', 'เร่งให้ทำรายการ': 'Hurries you along', 'ตื่นเต้นเล็กน้อย': 'Slightly nervous', 'หาวนอน': 'Yawning', 'กำร่มแน่น': 'Clutching an umbrella',
  'เหลียวมองประตูบ่อย': 'Keeps glancing at the door', 'เสื้อเปียกฝน มีหยดน้ำบนพื้น': 'Soaked by rain; drips pool on the floor', 'ยืนนิ่ง ไม่กะพริบตา': 'Stands still, never blinking',
  'ตัวเปียกฝนแต่ไม่มีรอยน้ำบนพื้น': 'Soaked by rain, yet no water on the floor', 'เสียงพูดมาช้ากว่าปากที่ขยับ': 'Their voice arrives later than their lips move',
  'ผมต้องใช้เงินด่วนครับ': 'I need money urgently.', 'ของชิ้นนี้อยู่กับครอบครัวมานาน': 'This has been in my family for a long time.', 'ขอแค่ราคาที่ยุติธรรมก็พอ': 'A fair price is all I ask.',
  'คืนนี้ฝนตกหนักนะครับ': 'It is raining hard tonight.', 'อย่าถามมากเลย เร่งหน่อยได้ไหม': 'Please don’t ask so much. Can you hurry?', 'ฉันจะกลับมาเอาคืนแน่นอน': 'I will definitely come back for it.',
  'จี้นั่นเป็นของแถมน่ะ ไม่ต้องสนใจหรอก ให้ราคาเท่าไรก็ได้': 'That pendant is just a freebie. Ignore it. Any price is fine.', 'มันหยุดมาตั้งแต่คืนนั้น… อย่าไขมันเลยนะ': 'It stopped that night… please don’t wind it.',
  'บัตรของญาติน่ะ เขาฝากมา ใช้แทนกันได้ไหม': 'It’s a relative’s card. They asked me to bring it. Can it stand in?', 'ฉันมาที่นี่ทุกคืน… คุณจำฉันไม่ได้หรือ': 'I come here every night… don’t you remember me?',
  'เจ้าของฝากมาไถ่แทน นี่ใบมอบอำนาจ': 'The owner sent me to redeem it. Here is the power of attorney.', 'เพื่อนฝากให้มาไถ่แทนน่ะ': 'A friend asked me to redeem it for them.',
  'มาไถ่ของครับ นี่ใบรับจำนำ': 'I’m here to redeem an item. Here is the ticket.', 'สวัสดีครับ ขอจำนำของหน่อย': 'Hello, I’d like to pawn something.', 'ลูกค้านิ่งเงียบ ไม่มีอะไรจะพูดเพิ่ม': 'The customer falls silent and has nothing more to say.',
  // ---- haunt lines
  'เสียงเคาะประตูหน้าร้านหยุดลง… แต่กลอนประตูขยับเอง': 'The knocking at the front door stops… but the latch moves by itself.', 'รูปบนบัตรที่คุณรับไว้ หันมามองคุณช้า ๆ': 'The photo on the card you accepted slowly turns to look at you.',
  'จี้รูปดวงตาในลิ้นชักเปิดขึ้นเล็กน้อย แล้วมองตามคุณ': 'The eye pendant in the drawer opens a crack and follows you.', 'เสียงเข็มนาฬิกาเดินดังก้องไปทั้งร้าน': 'The sound of ticking watch hands echoes through the shop.',
  'เสียงกุญแจกรุ๊งกริ๊งดังมาจากชั้นที่ห้า': 'Keys jingle from the fifth shelf.', 'ลายมือของคุณปรากฏบนเอกสารที่คุณไม่เคยเซ็น': 'Your handwriting appears on a document you never signed.',
  'เงาในกระจกหลังร้านยืนอยู่ข้างคุณ แต่ตัวคุณไม่ได้ขยับ': 'A figure in the back mirror stands beside you, though you have not moved.', 'เสียงเรียกชื่อคุณดังใกล้ขึ้นเรื่อย ๆ': 'The voice calling your name grows nearer.',
  'ชายสูทน้ำเงินยิ้มให้คุณ แล้วหันหลังหายเข้าไปในห้องเก็บของ': 'A man in a navy suit smiles at you, then turns and vanishes into the storage room.', 'บนจอกล้องวงจรปิด มีคนยืนมองคุณอยู่จากหลังเคาน์เตอร์': 'On the CCTV screen, someone stands behind the counter watching you.',
  // ---- engine log
  'ได้ยินเสียงเคาะจากห้องเก็บทรัพย์สิน — หยุดงานและนับจำนวนครั้ง': 'Knocking from the storage room — stop and count the knocks.', 'เจ้าของร้านเดินเข้ามา… สองคนพร้อมกัน เหมือนกันทุกประการ': 'The owner walks in… two of them at once, identical in every way.',
  'ในห้องเก็บของ คุณเห็นกล่องใบหนึ่งติดชื่อของคุณเอง': 'In the storage room you see a box labelled with your own name.', 'ทิวา เจ้าของร้านตัวจริง เรียกคุณเข้าไปคุยหลังเคาน์เตอร์': 'Tiwa, the real owner, calls you behind the counter for a talk.',
  '05:00 น. หยุดรับลูกค้า เริ่มขั้นตอนปิดร้าน': '05:00 — stop serving customers and begin closing procedures.', 'ตรวจกลอนประตู: แน่นหนา': 'Door lock checked: secure.', 'ตรวจไฟหน้าร้าน: ติดปกติ': 'Front light checked: working.',
  'ตรวจกล้องวงจรปิด: ทำงานทุกตัว': 'CCTV checked: every camera is working.', 'มีเสียงเคาะประตูหน้าร้านเบา ๆ มีคนยืนรออยู่ด้านนอก': 'A soft knock at the front door. Someone is waiting outside.',
  'เปิดร้านเวลา 00:00 น.': 'Shop opened at 00:00.', 'หน้าจอเกมแสดง 00:00 น. แล้ว': 'The game screen now shows 00:00.', 'ลูกค้าเดินเข้าร้าน': 'A customer walks in.', 'ตรวจใบรับจำนำ': 'Check the pawn ticket.',
  'จี้พระเปิดไม่ได้ ไม่มีสิ่งผิดปกติ': 'The amulet will not open; nothing unusual.', 'กดปุ่มเรียกเจ้าของร้านใต้เคาน์เตอร์ ไม่ทักและไม่ยื่นอะไรให้ รอจนลูกค้าเดินออกไปเอง': 'Pressed the owner-call button under the counter; said nothing and handed over nothing; waited until the customer walked out.',
  'เก็บใบรับจำนำไว้ในแฟ้มเอกสารผิดปกติ ไม่เซ็นชื่อ': 'Filed the ticket in the abnormal-documents folder without signing.', 'ใบรับจำนำไม่มีเลขที่สัญญา: เก็บไว้ใส่ซองแดงตอนปิดร้าน': 'Ticket has no contract number: kept to seal in the red envelope at closing.',
  'ปฏิเสธรายการอย่างสุภาพ': 'Politely declined the transaction.', 'ไม่พบทรัพย์สินตามสัญญานี้ในคลัง': 'No item matching this contract was found in stock.',
  'ปิดประตูห้องเก็บของด้านนอก ทรัพย์สินใหม่จะเก็บที่ตู้เซฟใต้เคาน์เตอร์จนถึง 05:00': 'Closed the storage door from outside. New items go in the counter safe until 05:00.', 'ปิดไฟห้องเก็บของ ถอยกลับมาหลังเคาน์เตอร์ ไม่หันไปมองประตู': 'Turned off the storage light and stepped back behind the counter without looking at the door.',
  'บันทึกตำแหน่งกล่อง จะแจ้งเจ้าของร้านหลังจบกะ ไม่แตะต้อง': 'Recorded where the box is; will tell the owner after the shift; did not touch it.', 'คุณรับข้อเสนอรับช่วงกิจการ': 'You accepted the offer to take over the shop.', 'คุณปฏิเสธข้อเสนออย่างสุภาพ': 'You politely declined the offer.',
  'ล็อกประตูเคาน์เตอร์ ปิดการทำรายการชั่วคราว รอโทรศัพท์ภายในร้าน': 'Locked the counter door and paused transactions; waiting for the shop phone.', 'ปลายสาย: “คนที่แหวนอยู่นิ้วนางซ้ายและถือกุญแจทองเหลือง คือผมเอง ปล่อยเขาเข้ามา ส่วนอีกคนให้ไล่ออกไป”': 'On the line: “The one with the ring on the left ring finger and the brass key is me. Let them in and send the other out.”',
  'ไม่รับสายตามกฎ เมื่อเสียงเงียบ คนทั้งสองเดินออกไปจากร้าน': 'Did not answer, as the rules say. When the ringing stopped, both of them walked out of the shop.', 'ปล่อยเจ้าของร้านตัวจริงเข้ามา อีกคนหายไปในเงามืด': 'Let the real owner in. The other vanished into the shadows.',
  'ปิดประตูหน้าร้าน ลงกลอน': 'Locked the front door.', 'ดูต่ออีกครู่ ไม่พบอะไรเพิ่ม': 'Watched a little longer; nothing more found.',
  'กล้องย้อนหลัง 03:12 — มีร่างหนึ่งยืนหลังเคาน์เตอร์ ทั้งที่คุณไม่ได้อยู่ตรงนั้น': 'CCTV replay 03:12 — a figure stands behind the counter where you were not.', 'กล้องย้อนหลัง: ไม่พบสิ่งผิดปกติหลังเคาน์เตอร์': 'CCTV replay: nothing unusual behind the counter.',
  'ปิดจอทันทีและออกจากร้านโดยไม่หันกลับไป': 'Turned off the screen at once and left without looking back.', 'ปิดจอ ออกจากร้าน': 'Turned off the screen and left the shop.',
  // ---- violations
  'เปิดประตูให้คนที่ยืนรอก่อนเวลา 00:00 น.': 'Opened the door for the person waiting before 00:00.', 'เปิดร้านก่อนเวลา 00:00 น.': 'Opened the shop before 00:00.', 'ทัก/ทำรายการกับลูกค้าที่ไม่ปรากฏในกระจก': 'Greeted or processed a customer who has no reflection.',
  'แตะ/เปิดจี้รูปดวงตา': 'Touched or opened the eye pendant.', 'อ่านชื่อผู้จำนำบนใบที่ไม่มีเลขที่สัญญา': 'Read the pawner’s name on a ticket with no contract number.', 'เซ็นชื่อบนใบรับจำนำที่ระบุชื่อพนักงาน': 'Signed a pawn ticket that names a staff member.',
  'เรียกเจ้าของร้านโดยไม่มีเหตุจำเป็น': 'Called the owner without need.', 'พยายามเปิดชั้นที่ห้า': 'Tried to open the fifth shelf.', 'ตอบรับเสียงเรียกชื่อจากห้องเก็บของ': 'Answered the voice calling your name from the storage room.',
  'เปิดประตูห้องเก็บทรัพย์สินระหว่างเสียงเคาะ': 'Opened the storage room door during the knocking.', 'นำของที่มีชื่อพนักงานออกจากห้องเก็บเอง': 'Took out an item bearing a staff member’s name on your own.',
  'เลือกเชื่อเจ้าของร้านคนใดคนหนึ่ง/ส่งมอบกุญแจ': 'Trusted one of the two owners / handed over the key.', 'รับสายโทรศัพท์ที่ดังมากกว่าหนึ่งครั้ง': 'Answered a phone that rang more than once.',
  'ไม่รับสายโทรศัพท์ที่ดังเพียงหนึ่งครั้ง': 'Did not answer a phone that rang only once.', 'ปล่อยเจ้าของร้านปลอมเข้ามา': 'Let the fake owner in.', 'ดูกล้องวงจรปิดต่อทั้งที่มีคนยืนหลังเคาน์เตอร์': 'Kept watching the CCTV although someone is standing behind the counter.',
  'ปฏิเสธเองโดยไม่กดเรียกเจ้าของร้านตามกฎข้อ 7': 'Refused on your own without pressing the owner-call button (Rule 7).', 'ปฏิเสธลูกค้าที่ทำรายการได้ตามปกติ': 'Refused a customer whose transaction was fine.',
  'รับจำนำสร้อยจี้รูปดวงตาปิดสนิท': 'Accepted a necklace with a sealed eye pendant.', 'ทำรายการกับใบรับจำนำที่มีชื่อพนักงาน': 'Processed a ticket that names a staff member.', 'คืนทรัพย์สินโดยไม่มีเลขที่สัญญา': 'Returned an item with no contract number.',
  'สัญญานี้ปิดไปแล้ว': 'This contract is already closed.', 'คืนทรัพย์สินให้คนที่ชื่อไม่ตรงโดยไม่มีใบมอบอำนาจ': 'Returned an item to someone whose name does not match, with no power of attorney.', 'เก็บนาฬิกา 03:33 รวมกับของทั่วไป': 'Stored the 03:33 watch together with ordinary items.',
  'จัดเก็บทรัพย์สินผิดชั้น': 'Stored the item on the wrong shelf.', 'ให้ราคาสูงเกินนโยบายร้าน': 'Offered a price above shop policy.',
  ถาดผ้าดำ: 'black tray', ตู้เซฟใต้เคาน์เตอร์: 'counter safe', ข้อผิดพลาด: 'Error',
  'พนักงานส่งพัสดุชุดแดง หมวกแดงปีกเหลือง ถือกล่องเดินเข้ามาที่เคาน์เตอร์': 'A courier in a red uniform and a red cap with a yellow brim walks up to the counter holding a box.',
  'เซ็นรับพัสดุ — พนักงานส่งพัสดุโค้งให้แล้วเดินออกไป': 'Signed for the parcel — the courier bows and walks out.',
  'กดปุ่มเรียกเจ้าของร้านใต้เคาน์เตอร์ ไม่เซ็นรับและไม่แตะกล่อง รอจนพนักงานส่งพัสดุเดินออกไปเอง': 'Pressed the owner-call button under the counter; did not sign or touch the box; waited until the courier walked out.',
  'เซ็นรับพัสดุจากผู้ที่ไม่ปรากฏในกระจก': 'Signed for a parcel from someone with no reflection in the mirror.',
  'ปฏิเสธพัสดุจากผู้ที่ไม่ปรากฏในกระจกโดยไม่กดเรียกเจ้าของร้าน (กฎข้อ 7)': 'Refused a parcel from someone with no reflection without pressing the owner-call button (Rule 7).',
  'ปฏิเสธพัสดุที่ส่งมาตามปกติ': 'Refused a perfectly normal parcel.',
  'เหตุการณ์ก่อนเปิดร้าน: แมวดำบนเคาน์เตอร์': 'Before opening: a black cat on the counter.', 'เหตุการณ์ก่อนเปิดร้าน: ข้อความจากเบอร์ไม่มีชื่อ': 'Before opening: a message from an unnamed number.',
  'เหตุการณ์ก่อนเปิดร้าน: ภาพถ่ายของผู้เฝ้าคนก่อน': 'Before opening: a photograph of the previous keeper.', 'เหตุการณ์ก่อนเปิดร้าน: นาฬิกาเดินถอยหลัง': 'Before opening: the clock running backwards.',
  เคาน์เตอร์: 'counter', ห้องผู้จัดการ: 'manager’s office', ห้องล็อกเกอร์: 'locker room', หน้าร้าน: 'storefront',
  'เดินไปเคาน์เตอร์': 'Walked to the counter.', 'เดินไปห้องผู้จัดการ': 'Walked to the manager’s office.', 'เดินไปห้องล็อกเกอร์': 'Walked to the locker room.', 'เดินไปหน้าร้าน': 'Walked to the storefront.',
  'มีเหตุการณ์ที่เคาน์เตอร์ คุณรีบเดินกลับมาทันที': 'Something is happening at the counter; you hurry back at once.',
  'ได้ยินเสียงกุกกักจากห้องล็อกเกอร์ เหมือนมีบางอย่างถูกลากไปมา': 'Scuffling sounds from the locker room, as if something is being dragged about.',
  'เสียงทิวาเรียกมาจากห้องผู้จัดการ: “มาคุยกันหน่อย ก่อนห้าโมงนะ”': 'Tiwa’s voice calls from the manager’s office: “Come and talk with me before five.”',
  'นำพัสดุไปเก็บในล็อกเกอร์ ห้องล็อกเกอร์': 'Put the parcel in a locker in the locker room.',
  'ล็อกเกอร์ช่องหนึ่งเย็นจัดและมีหยดน้ำเกาะ ทั้งที่ไม่มีใครแตะต้อง': 'One locker is ice cold and beaded with water though no one has touched it.',
  'ต้องไปที่เคาน์เตอร์ก่อน': 'Go to the counter first.', 'ต้องไปที่ห้องผู้จัดการก่อน': 'Go to the manager’s office first.', 'ต้องไปที่ห้องล็อกเกอร์ก่อน': 'Go to the locker room first.', 'ต้องไปที่หน้าร้านก่อน': 'Go to the storefront first.',
  'ตอนนี้เดินไปไหนไม่ได้': 'You can’t walk anywhere right now.', 'คุณอยู่ที่นี่แล้ว': 'You are already here.', 'มีลูกค้ารออยู่ที่เคาน์เตอร์ ต้องจัดการให้เสร็จก่อน': 'A customer is waiting at the counter. Deal with them first.',
  
  // ---- blocked / reasons shown in the UI
  'ไม่มีลูกค้าที่หน้าเคาน์เตอร์': 'No customer at the counter.', 'ต้องตรวจบัตรประชาชนก่อนทำรายการ': 'Check the ID card before any transaction.', 'ต้องตรวจทรัพย์สินก่อนทำรายการ': 'Inspect the item before any transaction.',
  'ต้องตรวจใบรับจำนำก่อนไถ่ถอน': 'Check the pawn ticket before redemption.', 'เลือกที่จัดเก็บทรัพย์สินก่อน': 'Choose where to store the item first.', 'เงินสดในลิ้นชักไม่พอ': 'Not enough cash in the till.',
  'ต้องตรวจกลอนประตู ไฟหน้าร้าน และกล้องวงจรปิดให้ครบก่อนเปิดร้าน': 'Check the door lock, the front light and the CCTV before opening.', 'ต้องปิดประตู ตรวจเงินสด ตรวจทรัพย์สิน และใส่ซองแดง (ถ้ามี) ให้ครบก่อน': 'Lock the door, count the cash, check the items and seal the red envelope (if any) first.',
  'ส่องกระจกหลังร้าน: เห็นเงาลูกค้าตามปกติ': 'Checked the back mirror: the customer is reflected normally.', 'ส่องกระจกหลังร้าน: ไม่มีเงาของลูกค้า — มีเพียงเคาน์เตอร์ว่างเปล่า': 'Checked the back mirror: no reflection of the customer — only an empty counter.',
  'ไขลาน: เข็มเดินตามปกติ': 'Wound it: the hands run normally.', 'เปิดฝาหลัง: กลไกธรรมดา ไม่มีสิ่งผิดปกติ': 'Opened the back: an ordinary movement, nothing unusual.',
  'เปิดฝาหลังนาฬิกา 03:33': 'Opened the back of the 03:33 watch.', 'ไขลาน/ปรับเวลานาฬิกา 03:33': 'Wound or set the time on the 03:33 watch.', 'ทัก/ทำรายการกับลูกค้าที่ไม่ปรากฏในกระจก ': 'Greeted or processed a customer who has no reflection.',
};
const place = (s: string) => (s === 'ถาดผ้าดำ' ? 'in the black tray' : s === 'ตู้เซฟใต้เคาน์เตอร์' ? 'in the counter safe' : /^ ?ชั้น (\d)$/.test(s) ? `on shelf ${s.trim().slice(-1)}` : s);
const P: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^ตรวจล็อกเกอร์: มีพัสดุ (\d+) ชิ้น ป้ายหน้ากล่องครบทุกใบ$/, (m) => `Locker check: ${m[1]} parcel${m[1] === '1' ? '' : 's'}, every label present.`],
  [/^เตรียมกะคืนที่ (\d+) — ยังไม่เปิดร้าน หน้าจอแสดงเวลาก่อน 00:00 น\.$/, (m) => `Preparing night ${m[1]} — not open yet; the screen shows the time before 00:00.`],
  [/^เงินในลิ้นชักไม่พอ — เจ้าของร้านเติมเงินสำรอง (.+) บาท \(บันทึกเป็นหนี้ หักจากมูลค่าสุทธิ\)$/, (m) => `The till ran short — the owner adds a ${m[1]} baht float (recorded as debt, deducted from net worth).`],
  [/^เงินสดต้นกะเหลือน้อย — เจ้าของร้านเติมเงินสำรอง (.+) บาท \(บันทึกเป็นหนี้ หักจากมูลค่าสุทธิ\)$/, (m) => `Starting cash is low — the owner adds a ${m[1]} baht float (recorded as debt, deducted from net worth).`],
  [/^ความผิดปกติสูงเกินครึ่ง ไม่จางลงเมื่อผ่านคืน \((\d+)\)$/, (m) => `The anomaly is over half, so it does not fade after this night (${m[1]}).`],
  [/^ความผิดปกติจางลงหนึ่งในสาม \((\d+) → (\d+)\)$/, (m) => `The anomaly fades by a third (${m[1]} → ${m[2]}).`],
  [/^ตรวจล็อกเกอร์: มีพัสดุ (\d+) ชิ้น$/, (m) => `Checked the lockers: ${m[1]} parcel${m[1] === '1' ? '' : 's'} stored.`],
  [/^รอเวลา… หน้าจอเกมแสดง (.+)$/, (m) => `Waiting… the game screen shows ${m[1]}`],
  [/^ตรวจบัตรประชาชนของ “(.+)”$/, (m) => `Checked the ID card of “${nm(m[1])}”`],
  [/^ตรวจทรัพย์สิน: (.+)$/, (m) => `Inspected the item: ${trEn(m[1])}`],
  [/^ลูกค้า: “(.+)”$/, (m) => `Customer: “${trEn(m[1])}”`],
  [/^รับจำนำ (.+) ([\d,]+) บาท ใบรับจำนำเลขที่ (\S+) เก็บที่(.*)$/, (m) => `Accepted ${trEn(m[1])} for ${m[2]} baht; ticket no. ${m[3]}; stored ${place(m[4])}.`],
  [/^คืน (.+) รับเงินไถ่ถอน ([\d,]+) บาท$/, (m) => `Returned ${trEn(m[1])}; received ${m[2]} baht redemption payment.`],
  [/^เคาะ (\d) ครั้ง — ปฏิบัติถูกต้องตามกฎข้อ 8$/, (m) => `${m[1]} knock${m[1] === '1' ? '' : 's'} — handled correctly under Rule 8.`],
  [/^ตรวจเงินสดในลิ้นชัก: (-?[\d,.]+) บาท$/, (m) => `Counted the till: ${m[1]} baht.`],
  [/^ตรวจทรัพย์สิน (\d+) ชิ้น ตู้เก็บของเรียบร้อย ชั้นที่ 5 ยังล็อกอยู่$/, (m) => `Checked ${m[1]} items; storage in order; shelf 5 is still locked.`],
  [/^ใส่ใบรับจำนำไม่มีเลขที่ (\d+) ใบลงซองแดง เก็บในลิ้นชักเจ้าของร้าน โดยไม่อ่านชื่อ$/, (m) => `Sealed ${m[1]} unnumbered ticket(s) in the red envelope, kept in the owner’s drawer, names unread.`],
  [/^ปฏิบัติไม่ตรงกับจำนวนเสียงเคาะ \((\d) ครั้ง\)$/, (m) => `Did not match the number of knocks (${m[1]}).`],
  [/^ทำรายการทั้งที่บัตรไม่ใช่ของลูกค้า \((.+)\)$/, (m) => `Processed a transaction although the ID is not the customer’s (${m[1]}).`],
  [/^เข็มหยุดอยู่ที่ (.+) น\.$/, (m) => `Hands stopped at ${m[1]}.`],
  [/^\[!\] ละเมิดกฎข้อ (\d+): (.+)$/, (m) => `[!] Rule ${m[1]} violated: ${trEn(m[2])}`],
  [/^\[!\] ข้อผิดพลาด: (.+)$/, (m) => `[!] Error: ${trEn(m[1])}`],
  [/^(⛔|\[!\]) (.+)$/, (m) => `${m[1]} ${trEn(m[2])}`],
  [/^… (.+)$/, (m) => `… ${trEn(m[1])}`],
];
export function trEn(th: string): string {
  const x = E[th] ?? TALK_EN[th];
  if (x) return x;
  for (const [re, f] of P) { const m = th.match(re); if (m) return f(m); }
  if (hasThai(th)) { const n = nm(th); if (!hasThai(n)) return n; }
  return th;
}
export function trLine(l: string): string {
  const m = l.match(/^(\[[^\]]+\] )([\s\S]*)$/);
  return m ? m[1] + trEn(m[2]) : trEn(l);
}
