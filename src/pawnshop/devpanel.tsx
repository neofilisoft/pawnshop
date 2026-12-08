import { useEffect, useRef, useState } from 'react';
import { useAdvanceKeys } from './cineDialog';
import type { EventType, GameState } from './game/types';
import { ODD, SHIFT_END, devClearViolations, devCutscene, devEnding, devEndShift, devFlag, devJumpNight, devOdd, devOpenShop, devSet, devSpawnRandom, devSpawnRegular, fmt, forceEvent, passTime } from './game/engine';
import { REGULARS } from './game/recur';
import { CUTSCENE_IDS } from './game/cutscenes';
import { ENDING_ORDER } from './i18n';
import { Ico } from './icons';
import { clearSave } from './game/save';
import { tr } from './i18n';

const KEY = 'pawn5.dev';
export const devEnabled = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setDevEnabled = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage unavailable */ } };
/** รหัสโทรออกที่สลับโหมดผู้พัฒนา */
export const POLICE_NUMBER = '191', DEV_NUMBER = '444', PRANK_NUMBER = '555', TIWA_NUMBER = '999', HELL_NUMBER = '000', PAWNMAN_NUMBER = '*777*888#', DEVIL_NUMBER = '666';
const TIWA_CALL = [
  ['ทิวาพูดครับ มีอะไรเหรอ ถ้าไม่ด่วนไว้คุยตอนเช้านะ อ่านสมุดกฎให้ครบด้วย', 'Tiwa here. What is it? If it can wait, talk in the morning. And read the rulebook.'],
  ['ผมเองครับ ถ้าได้ยินเสียงเคาะจากห้องเก็บของ อย่าตอบกลับ แค่นั้นพอ', 'It’s me. If you hear knocking from storage, do not knock back. That’s all.'],
  ['ผมยังอยู่ นอนไม่หลับเหมือนกัน เมื่อคืนลูกค้าเป็นยังไงบ้าง ธนาไหวไหม', 'I’m still up too. How were the customers last night? Are you holding up?'],
  ['ใครโทรมา… อ๋อ ธนาเหรอ ถ้ามีคนอ้างว่าเป็นผม ให้ดูที่มือซ้ายก่อนนะ', 'Who’s calling… oh, Thana. If anyone claims to be me, check the left hand first.'],
  ['อีกไม่กี่คืนแล้ว อดทนอีกนิดนะ ผมเชื่อว่าธนาทำได้', 'Only a few nights left. Hang in there. I believe you can do it.'],
] as const;

const FLAVOR = [
  ['สายไม่ว่าง', 'The line is busy.'], ['หมายเลขที่ท่านเรียกไม่มีอยู่ในระบบ', 'The number you dialled is not in service.'],
  ['…ได้ยินเสียงฝนอยู่ปลายสาย ไม่มีใครพูด', '…Only rain on the other end. Nobody speaks.'], ['ตู๊ด… ตู๊ด… ตู๊ด… (ไม่มีใครรับ)', 'Beep… beep… beep… (no answer)'],
  ['ปลายสายกระซิบว่า “อย่าโทรมาหลังตีสาม”', 'A whisper on the line: “Do not call after three.”'],
] as const;

export type CallLine = { who: [string, string]; th: string; en: string };
export type PhoneAction = { kind: 'dialog'; lines: CallLine[]; jingle?: boolean } | { kind: 'dev' } | { kind: 'hell' } | { kind: 'devil' } | { kind: 'pawnman' };
const PH: [string, string] = ['โทรศัพท์', 'Phone'];
const POLICE: [string, string] = ['ตำรวจ', 'Police'];
const POLICE_CALL: CallLine[][] = [
  [{ who: POLICE, th: 'สถานีตำรวจ สายด่วน 191 ครับ มีเหตุอะไรหรือเปล่า', en: 'Police emergency line, 191. What is the emergency?' }, { who: POLICE, th: 'ร้านรับจำนำหมายเลข 5? ผมไม่ส่งรถไปหรอกครับ ที่ตรงนั้นเป็นที่ว่าง คุณโทรมาป่วนอีกแล้วใช่ไหม', en: 'Pawnshop No. 5? I’m not sending a car. That lot is empty. You’re prank calling us again, aren’t you?' }, { who: POLICE, th: 'สายนี้ไว้ใช้กับเหตุฉุกเฉินจริง ถ้าโทรมาป่วนอีก ผมจะแจ้งข้อหาขัดขวางการปฏิบัติหน้าที่ของเจ้าหน้าที่ เข้าใจไหม', en: 'This line is for real emergencies. Call and mess around again and I’ll charge you with obstructing an officer in the performance of duty. Understood?' }],
  [{ who: POLICE, th: '191 ครับ …เสียงฝนดังมาก อ้อ เบอร์นี้อีกแล้วเหรอ', en: '191. …Loud rain. Oh, this number again?' }, { who: POLICE, th: 'ลูกค้าไม่มีเงา? ทุกคืนเลยนะ คุณโทรมาเล่าเรื่องผีแบบนี้ ผมมีสายอื่นรออยู่อีกเยอะ', en: 'Customers with no shadow? Every night, ghost stories. I have real callers waiting on the line.' }, { who: POLICE, th: 'ผมเตือนแล้วนะ โทรมาป่วนอีกครั้งเดียว ผมจะตามเบอร์และเอาเรื่องคุณจริง ๆ วางสายได้แล้ว', en: 'I’m warning you. One more prank call and I will trace this number and press charges. Hang up.' }],
  [{ who: POLICE, th: 'สายด่วน 191 …ธนาใช่ไหม ทิวาเคยโทรมาบ่นเรื่องคุณแล้วนะ ว่าชอบโทรมาถามเรื่องเหนือธรรมชาติ', en: '191… Thana, is it? Tiwa already called to complain that you keep ringing about the supernatural.' }, { who: POLICE, th: 'สายนี้ไม่ใช่ที่ระบายความเหงากะดึก ถ้าโทรมารบกวนอีก ผมจะดำเนินคดีข้อหารบกวนการปฏิบัติหน้าที่ครับ', en: 'This line is not for chatting through lonely nights. Call again and I will file a case for obstructing duty.' }, { who: POLICE, th: 'ไปทำงานของคุณเถอะ วางสายครับ', en: 'Go do your job. Hang up.' }],
];
const TIWA_TAG: [string, string] = ['ทิวา', 'Tiwa'];
export const phoneAction = (num: string, night: number, dev: boolean): PhoneAction => {
  void dev;
  if (num === DEV_NUMBER) return { kind: 'dev' };
  if (num === PRANK_NUMBER) return { kind: 'dialog', jingle: true, lines: [{ who: PH, th: 'มีคนรับสาย… แต่ไม่มีใครพูดอะไรเลย', en: 'Someone picks up… and says nothing at all.' }, { who: ['♪', '♪'], th: 'เสียงเพลงสนุก ๆ ดังขึ้นมาจากปลายสาย… แล้วสายก็ตัดไป', en: 'A cheerful tune plays from the other end… then the line goes dead.' }] };
  if (num === TIWA_NUMBER) { const l = TIWA_CALL[Math.max(0, night - 1) % TIWA_CALL.length]; return { kind: 'dialog', lines: [{ who: PH, th: 'ตู๊ด… ตู๊ด… มีคนรับสาย', en: 'Ring… ring… someone answers.' }, { who: TIWA_TAG, th: l[0], en: l[1] }] }; }
  if (num === POLICE_NUMBER) return { kind: 'dialog', lines: POLICE_CALL[Math.max(0, night - 1) % POLICE_CALL.length] };
  if (num === HELL_NUMBER) return { kind: 'hell' };
  if (num === DEVIL_NUMBER) return { kind: 'devil' };
  if (num === PAWNMAN_NUMBER) return { kind: 'pawnman' };
  const f = FLAVOR[(num.length * 7 + num.charCodeAt(0)) % FLAVOR.length];
  return { kind: 'dialog', lines: [{ who: PH, th: f[0], en: f[1] }] };
};

export function PhoneModal({ onClose, onDial }: { onClose: () => void; onDial: (num: string) => void }) {
  const [num, setNum] = useState('');
  const numRef = useRef(num); numRef.current = num;
  const press = (k: string) => setNum((n) => (n.length < 12 ? n + k : n));
  const call = () => { if (numRef.current) onDial(numRef.current); };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9*#]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); press(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); setNum((n) => n.slice(0, -1)); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); call(); }
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="modal" onClick={onClose}>
      <div className="panel phone" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2><Ico n="phone" /> {tr('โทรศัพท์ที่เคาน์เตอร์', 'Counter telephone')}</h2><button onClick={onClose}><Ico n="x" />{tr('ปิด', 'Close')}</button></div>
        <div className="dial">{num || <span className="dim">{tr('กดเบอร์… (ใช้แป้นพิมพ์ได้)', 'Dial a number… (keyboard works)')}</span>}</div>
        <div className="keys">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => <button key={k} onClick={() => press(k)}>{k}</button>)}</div>
        <div className="row"><button onClick={() => setNum(num.slice(0, -1))}>⌫</button><button className="good" onClick={call}><Ico n="phone" />{tr('โทรออก', 'Call')}</button></div>
      </div>
    </div>
  );
}

/** Result of a phone call, shown after the dial pad closes. E / Enter advances. */
export function CallDialog({ lines, onDone }: { lines: CallLine[]; onDone: () => void }) {
  const [i, setI] = useState(0), l = lines[i], last = i + 1 >= lines.length;
  const next = () => (last ? onDone() : setI(i + 1));
  useAdvanceKeys(next);
  return (
    <div className="modal" onClick={next}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <h2><Ico n="phone" /> {tr(l.who[0], l.who[1])}</h2>
        <p style={{ minHeight: 64 }}>{tr(l.th, l.en)}</p>
        <div className="grid"><button className="good" onClick={next}>{last ? tr('วางสาย', 'Hang up') : tr('ต่อไป', 'Next')}</button></div>
      </div>
    </div>
  );
}

const EVENTS: EventType[] = ['knock', 'owners', 'courier', 'staffItem', 'offer'];
const TICKS = [0, 1, 4, 10] as const;
export type DevSpeed = (typeof TICKS)[number];

export function DevPanel({ g, run, speed, setSpeed, onClose, onUnlockEndings, onRestart }: {
  g: GameState; run: (f: (s: GameState) => GameState) => void; speed: DevSpeed; setSpeed: (s: DevSpeed) => void; onClose: () => void; onUnlockEndings: () => void; onRestart: () => void;
}) {
  const [tab, setTab] = useState<'time' | 'state' | 'content' | 'cust'>('time');
  const c = g.customer;
  const B = ({ f, children, cls }: { f: () => void; children: React.ReactNode; cls?: string }) => <button className={cls} onClick={f}>{children}</button>;
  return (
    <div className="devpanel">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <b>DEV · คืน {g.night} · {g.phase} · {fmt(g.minute)} · seed {g.seed}</b><button onClick={onClose}><Ico n="x" /></button>
      </div>
      <div className="tabs">{(['time', 'state', 'content', 'cust'] as const).map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{{ time: 'คืน/เวลา', state: 'ค่า', content: 'ฉาก/เหตุการณ์', cust: 'ลูกค้า' }[t]}</button>)}</div>
      {tab === 'time' && (
        <>
          <p>ข้ามไปคืน (ตั้งสถานะ “เล่นมาดี”: ธงข้อเสนอทิวา, สติ 100, ล้างการละเมิด)</p>
          <div className="grid7">{[1, 2, 3, 4, 5, 6, 7].map((n) => <B key={n} cls={g.night === n ? 'on' : ''} f={() => run((s) => devJumpNight(s, n, true))}>{n}</B>)}</div>
          <p>ข้ามไปคืน (เก็บสถานะเดิม)</p>
          <div className="grid7">{[1, 2, 3, 4, 5, 6, 7].map((n) => <B key={n} f={() => run((s) => devJumpNight(s, n, false))}>{n}</B>)}</div>
          <div className="row wrap">
            <B f={() => run(devOpenShop)}>เปิดร้านทันที</B><B f={() => run(devEndShift)}>ข้ามไปปิดกะ</B>
            <B f={() => run((s) => passTime(s, 10))}>+10 นาที</B><B f={() => run((s) => devSet(s, { minute: Math.floor(SHIFT_END * 0.5) }))}>ไปกลางกะ</B>
          </div>
          <p>ความเร็วนาฬิกา (ปกติ 1 นาทีเกม = 2 วิ)</p>
          <div className="row">{TICKS.map((t) => <B key={t} cls={speed === t ? 'on' : ''} f={() => setSpeed(t)}>{t === 0 ? 'หยุด' : `x${t}`}</B>)}</div>
        </>
      )}
      {tab === 'state' && (
        <>
          <p>เงิน {g.cash.toLocaleString()} · สติ {g.sanity} · ผิดปกติ {g.anomaly} · ละเมิด {g.violations.length}</p>
          <div className="row wrap">
            <B f={() => run((s) => devSet(s, { cash: s.cash + 10000 }))}>เงิน +10k</B><B f={() => run((s) => devSet(s, { cash: 0 }))}>เงิน 0</B>
            <B f={() => run((s) => devSet(s, { sanity: s.sanity - 20 }))}>สติ -20</B><B f={() => run((s) => devSet(s, { sanity: 100 }))}>สติ 100</B>
            <B f={() => run((s) => devSet(s, { anomaly: s.anomaly + 20 }))}>ผิดปกติ +20</B><B f={() => run((s) => devSet(s, { anomaly: 0 }))}>ผิดปกติ 0</B>
            <B f={() => run((s) => devSet(s, { anomaly: 100 }))}>ผิดปกติ 100</B><B f={() => run(devClearViolations)}>ล้างการละเมิด</B>
          </div>
          <p>ธง</p>
          <div className="row wrap">{(['ownersHandled', 'staffItemRecorded', 'staffTicketFiled', 'offerAccepted'] as const).map((k) => <B key={k} cls={g.flags[k] ? 'on' : ''} f={() => run((s) => devFlag(s, k, !s.flags[k]))}>{k}</B>)}</div>
          <div className="row wrap"><B f={() => navigator.clipboard?.writeText(JSON.stringify(g)).catch(() => {})}>คัดลอก state (JSON)</B><B f={onUnlockEndings}>ปลดล็อกฉากจบทั้งหมด</B><B cls="danger" f={() => { clearSave(); onRestart(); }}>เริ่มเกมใหม่</B></div>
        </>
      )}
      {tab === 'content' && (
        <>
          <p>เหตุการณ์ (ต้องอยู่ในกะ)</p>
          <div className="row wrap">{EVENTS.map((e) => <B key={e} f={() => run((s) => forceEvent(s, e))}>{e}</B>)}</div>
          <p>เรื่องแปลก / จั้มสแกร์</p>
          <div className="row wrap">{[...Object.keys(ODD)].map((k) => <B key={k} f={() => run((s) => devOdd(s, k))}>{k}</B>)}</div>
          <p>คัตซีนต้นคืน (เริ่มคืนใหม่แล้วเล่นคัตซีน)</p>
          <div className="row wrap">{CUTSCENE_IDS.map((id) => <B key={id} f={() => run((s) => devCutscene(s, id))}>{id}</B>)}</div>
          <p>ฉากจบ</p>
          <div className="row wrap">{ENDING_ORDER.map((id) => <B key={id} f={() => run((s) => devEnding(s, id))}>{id}</B>)}</div>
        </>
      )}
      {tab === 'cust' && (
        <>
          <div className="row wrap"><B f={() => run(devSpawnRandom)}>ลูกค้าสุ่มใหม่</B></div>
          <p>ลูกค้าประจำ (ต้องอยู่ในกะ)</p>
          {REGULARS.map((r) => <div key={r.id} className="row wrap"><span>{r.name}</span>{r.visits.map((v, i) => <B key={i} f={() => run((s) => devSpawnRegular(s, r.id, i))}>คืน {v.night}</B>)}</div>)}
          <p>เฉลยลูกค้าปัจจุบัน</p>
          {c ? (
            <div className="hint">
              <div>{c.name} · {c.kind} · {c.recur ? `ประจำ(${c.recur})` : 'สุ่ม'}</div>
              <div>ของ: {c.item.name} ({c.item.trueValue.toLocaleString()} / ขอ {c.item.askPrice.toLocaleString()})</div>
              <div>บัตร: {c.idDoc.status} · เงาในกระจก: {c.reflection ? 'มี' : 'ไม่มี'}{c.fakeReflection ? ' (เงาปลอม)' : ''}</div>
              <div>กฎที่ติด: {c.triggers.length ? c.triggers.map((t) => `ข้อ ${t}`).join(', ') : 'ไม่มี (รับได้)'}</div>
              <div>คำตอบตอนถาม: {c.answers.join(' | ')}</div>
            </div>
          ) : <p className="dim">ไม่มีลูกค้า</p>}
        </>
      )}
    </div>
  );
}
