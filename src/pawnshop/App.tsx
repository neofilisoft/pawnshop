import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameEvent, GameState, Look, Shelf, Room } from './game/types';
import {
  callNext, CLOCK_MS, passTime, checkParcels, queueLooks, queueSlots, tiwaHere, waiterLooks, canDecide, closeAction, closeReason, decide, fmt, inspect, newGame, nextNight, openShelf5, prepAction, prepReason,
  resolveEvent, SHIFT_END, worth, type InspectA,
} from './game/engine';
import { COAT, CURRENT_YEAR_BE, HAIR, RULES, SKIN } from './game/data';
import { SHELF } from './game/rules';
import { SaveStore } from '../saves';
import { clearSave, load, loadEndings, markEnding, save } from './game/save';
import { createScene, type Scene, type SceneView } from './scene';
import { Ico } from './icons';
import { CctvMonitor } from './cctv';
import { createRoomScene, type RoomScene, type RoomView } from './roomscene';
import { ROOM_ICON, ROOM_INFO, ENDING_INFO, ENDING_ORDER, SECRET_ENDINGS, HELL_SCENES, hellVariant, ENDING_SCENES, ENDINGS, INTRO, LORE, PARCELS, RULES_EN, faceText, getLang, loc, lookText, setLang, shelfName, tr, type Lang } from './i18n';
import { prankJingle, stinger, creak, isMuted, playSfx, ring, setMuted, sfxKey, thud, thunder as thunderSfx, whisper, wind as windSfx } from './audio';
import { VignetteStage } from './vignetteStage';
import { VIGNETTES } from './i18n';
import type { CutsceneId } from './game/cutscenes';
import { EndingStage } from './ending';
import { setHellAmbience } from './audio';
import { TouchPad } from './touchpad';
import { HellRun } from './hellrun/HellRun';
import { CallDialog, DevPanel, PhoneModal, devEnabled, phoneAction, setDevEnabled, type CallLine, type DevSpeed } from './devpanel';
import { rollWeather } from './effects';
import { createNotiStage, EMPTY_VIEW, type Stage, type StageView } from './noti/stage';
import { CineDialog } from './cineDialog';
import type { CineId, Who } from './noti/cine';

import { CLOSE_ROOM, PREP_ROOM, ROOMS, ackCutscene, here, moveBlock, moveTo, nightAnomaly, revealFake, waitingRooms } from './game/engine';

/** ปุ่มเตรียม/ปิดร้านกดได้เสมอ: ถ้าอยู่ผิดห้องให้เดินไปห้องที่ถูกก่อน (ช่วงนี้ไม่เสียเวลา) */
const walkTo = (s: ReturnType<typeof moveTo>, need: (typeof ROOMS)[number] | null) => (need && here(s) !== need ? moveTo(s, need) : s);

type Modal = 'phone' | 'id' | 'item' | 'ticket' | 'rules' | 'log' | 'store' | 'cctv' | 'slots' | null;
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

function MuteBtn() {
  const [m, setM] = useState(isMuted());
  return <button data-nosfx onClick={() => { setMuted(!m); setM(!m); window.dispatchEvent(new CustomEvent('pawn-mute', { detail: !m })); }} title={tr('เสียง', 'Sound')} aria-label="sound"><Ico n={m ? 'mute' : 'speaker'} /></button>;
}
function Bar({ v, c }: { v: number; c: string }) { return <span className="bar"><i style={{ width: v + '%', background: c }} /></span>; }


/** The NoTi 3D shop diorama. One engine for the whole run; the game state reaches the Lua scripts through StageView. */
function NotiStage({ view, hidden, onPick, onScare, hell = false, ghost = false, onHellExit = () => {}, onHellTouch = () => {} }: { view: StageView; hidden: boolean; onPick: (a: string) => void; onScare: () => void; hell?: boolean; ghost?: boolean; onHellExit?: () => void; onHellTouch?: (url: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef<Stage | null>(null);
  const vr = useRef(view);
  const [err, setErr] = useState('');
  vr.current = view;
  const [full, setFull] = useState(false);
  const hk = useRef({ onPick, onScare, onHellExit, onHellTouch });
  hk.current = { onPick, onScare, onHellExit, onHellTouch };
  useEffect(() => {
    let s: Stage | null = null;
    try { s = createNotiStage(cv.current!, { onError: setErr, onPick: (a) => hk.current.onPick(a), onScare: () => hk.current.onScare(), onHellExit: () => hk.current.onHellExit(), onHellTouch: (u: string) => hk.current.onHellTouch(u) }); s.setMuted(isMuted()); s.setView(vr.current); st.current = s; (window as unknown as { __noti?: Stage }).__noti = s; } catch (e) { setErr(String((e as Error)?.message ?? e)); }
    let cid: string | null = null;
    const cn = (e: Event) => {
      const d = (e as CustomEvent).detail as { id: CineId; line: number; who: Who; talking: boolean } | null;
      if (!s) return;
      if (!d) { if (cid) { s.stopCine(); cid = null; setFull(false); } return; }
      if (cid !== d.id) { s.playCine(d.id); cid = d.id; setFull(true); }
      s.cineLine(d.line, d.who, d.talking);
    };
    window.addEventListener('pawn-cine', cn);
    const un = () => s?.unlock(), mu = (e: Event) => s?.setMuted(!!(e as CustomEvent).detail);
    window.addEventListener('pointerdown', un); window.addEventListener('keydown', un); window.addEventListener('pawn-mute', mu);
    return () => { window.removeEventListener('pointerdown', un); window.removeEventListener('keydown', un); window.removeEventListener('pawn-mute', mu); window.removeEventListener('pawn-cine', cn); s?.destroy(); st.current = null; };
  }, []);
  useEffect(() => { st.current?.setView(view); });
  useEffect(() => { st.current?.setHell(hell); }, [hell]);
  useEffect(() => { st.current?.setGhost(ghost); }, [ghost]);
  return <div className={'stage3d' + (hidden ? ' off' : '') + (full || hell ? ' full' : '') + (hell ? ' hellmode' : '')}><canvas ref={cv} />{err && <div className="why" style={{ position: 'absolute', left: 8, bottom: 8 }}>{err}</div>}</div>;
}

const slotStore = new SaveStore('pawn5.slot');
const SLOTS = ['1', '2', '3'];
/** Most recently written valid save (auto or slots, falling back to the legacy single save). */
function latestSave(): GameState | null {
  const ok = (r: { data: GameState; ts: number } | null) => (r && r.data?.v === 1 && typeof r.data.night === 'number' ? r : null);
  const c = ['auto', ...SLOTS].map((id) => ok(slotStore.read<GameState>(id))).filter(Boolean) as { data: GameState; ts: number }[];
  c.sort((a, b) => b.ts - a.ts); if (c[0]) return c[0].data; const lg = load(); return lg && lg.v === 1 ? lg : null;
}
function SlotsModal({ g, onLoad, onClose }: { g: GameState | null; onLoad: (s: GameState) => void; onClose: () => void }) {
  const [, bump] = useState(0), [msg, setMsg] = useState('');
  const label = g ? `${tr('คืนที่', 'Night')} ${g.night} · ${g.phase}` : '';
  const au0 = slotStore.read<GameState>('auto'), lg = load(), au = au0 ?? (lg ? { data: lg, label: `${tr('คืนที่', 'Night')} ${lg.night} · ${lg.phase}`, ts: Date.now() } : null), auOk = !!au && au.data?.v === 1 && typeof au.data.night === 'number';
  return (
    <Overlay title={tr('เซฟ / โหลด', 'Save / Load')} onClose={onClose}>
      <div className="card" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <b>{tr('ออโต้', 'Auto')}</b>
        <span className="dim" style={{ flex: 1 }}>{auOk ? `${au!.label} · ${new Date(au!.ts).toLocaleString()}` : tr('ว่าง', 'Empty')}</span>
        <button disabled={!auOk} onClick={() => onLoad(au!.data)}>{tr('โหลด', 'Load')}</button>
      </div>
      {SLOTS.map((id) => {
        const r = slotStore.read<GameState>(id), ok = !!r && r.data?.v === 1 && typeof r.data.night === 'number';
        return (
          <div key={id} className="card" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <b>{tr('ช่อง', 'Slot')} {id}</b>
            <span className="dim" style={{ flex: 1 }}>{ok ? `${r!.label} · ${new Date(r!.ts).toLocaleString()}` : r ? tr('ไฟล์เสียหาย', 'Damaged') : tr('ว่าง', 'Empty')}</span>
            <button disabled={!g} onClick={() => { if (!g) return; setMsg(slotStore.write(id, g, label) ? tr('บันทึกแล้ว', 'Saved') : tr('บันทึกในหน่วยความจำชั่วคราว', 'Saved for this session only')); bump((n) => n + 1); }}>{tr('เซฟ', 'Save')}</button>
            <button disabled={!ok} onClick={() => onLoad(r!.data)}>{tr('โหลด', 'Load')}</button>
            <button disabled={!r} onClick={() => { slotStore.remove(id); bump((n) => n + 1); }}>×</button>
          </div>
        );
      })}
      {msg && <p className="dim">{msg}</p>}
    </Overlay>
  );
}

function SceneBox({ view }: { view: SceneView }) {
  const host = useRef<HTMLDivElement>(null);
  const sc = useRef<Scene | null>(null);
  const vr = useRef(view);
  vr.current = view;
  useEffect(() => {
    let dead = false;
    createScene(host.current!, { onScare: () => { playSfx('whoosh'); playSfx('stinger'); } }).then((s) => { if (dead) { s.destroy(); return; } sc.current = s; s.set(vr.current); });
    return () => { dead = true; sc.current?.destroy(); sc.current = null; };
  }, []);
  useEffect(() => { sc.current?.set(view); });
  return <div ref={host} className="scene" />;
}

/** ฉากของห้องอื่นนอกจากเคาน์เตอร์ (หน้าร้าน / ล็อกเกอร์ / ห้องผู้จัดการ) */
function RoomBox({ room, v }: { room: Exclude<Room, 'counter'>; v: RoomView }) {
  const host = useRef<HTMLDivElement>(null);
  const sc = useRef<RoomScene | null>(null);
  const vr = useRef(v);
  vr.current = v;
  useEffect(() => {
    let dead = false;
    createRoomScene(host.current!, room).then((s) => { if (dead) { s.destroy(); return; } sc.current = s; s.set(vr.current); });
    return () => { dead = true; sc.current?.destroy(); sc.current = null; };
  }, [room]);
  useEffect(() => { sc.current?.set(v); });
  return <div ref={host} className="scene" />;
}

function Face({ look }: { look: Look }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    c.fillStyle = '#2b3550'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = hex(COAT[look.coat]); c.fillRect(1, 12, 14, 4);
    c.fillStyle = hex(SKIN[look.skin]); c.fillRect(4, 3, 8, 9);
    if (look.style !== 2) { c.fillStyle = hex(HAIR[look.hair]); c.fillRect(4, 2, 8, 3); if (look.style === 1) { c.fillRect(3, 3, 1, 10); c.fillRect(12, 3, 1, 10); } }
    c.fillStyle = '#111'; c.fillRect(6, 7, 1, 1); c.fillRect(9, 7, 1, 1); c.fillRect(7, 10, 2, 1);
  }, [look]);
  return <canvas ref={ref} width={16} height={16} className="face" />;
}

function EndingGallery({ seen }: { seen: string[] }) {
  const l = getLang();
  const order = [...ENDING_ORDER, ...SECRET_ENDINGS.filter((e) => seen.includes(e))];
  return (
    <div className="card" style={{ marginTop: 8 }}>
      <b>{tr('ฉากจบ', 'Endings')} {seen.length}/{order.length}</b>
      {order.map((id) => (
        <div key={id}>{seen.includes(id) ? <>• <b>{ENDINGS[id][l][0]}</b> — {ENDING_INFO[id].how[l]}</> : <>• ??? — <span className="dim">{ENDING_INFO[id].hint[l]}</span></>}</div>
      ))}
    </div>
  );
}

function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal" onClick={onClose}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2>{title}</h2><button onClick={onClose}><Ico n="x" />{tr('ปิด', 'Close')}</button></div>
        {children}
      </div>
    </div>
  );
}

/** เสียงเคาะ + ภาพจุด ให้นับจำนวนครั้งได้จริง */
function KnockEv({ e, onKnock, onChoose }: { e: Extract<GameEvent, { type: 'knock' }>; onKnock: () => void; onChoose: (c: string) => void }) {
  const [flash, setFlash] = useState(0);
  const [done, setDone] = useState(false);
  const [run, setRun] = useState(0);
  useEffect(() => {
    setFlash(0); setDone(false);
    const ids: number[] = [];
    for (let i = 0; i < e.count; i++) ids.push(window.setTimeout(() => { thud(); setFlash(i + 1); onKnock(); }, 900 + i * 800));
    ids.push(window.setTimeout(() => { if (e.voice) whisper(); setDone(true); }, 900 + e.count * 800 + 500));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);
  return (
    <div className="panel">
      <h2><Ico n="bell" />{tr('เสียงเคาะจากห้องเก็บทรัพย์สิน', 'Knocking from the storage room')}</h2>
      <p className="dim">{tr('หยุดการทำรายการ ฟังและนับจำนวนครั้ง', 'Stop everything. Listen and count the knocks.')}</p>
      <div className="dots">{flash ? Array.from({ length: flash }, (_, i) => <Ico key={i} n="dot" s={24} />) : '…'}</div>
      {done && e.voice && <p style={{ color: '#9a8ab8' }}>{tr('จากหลังประตู มีเสียงกระซิบเรียกชื่อคุณ: “ธนา… ธนา…”', 'From behind the door, a whisper calls your name: “Thana… Thana…”')}</p>}
      {done && (
        <>
          <div className="grid">
            <button onClick={() => onChoose('continue')}>{tr('ทำงานต่อ', 'Carry on working')}</button>
            <button onClick={() => onChoose('lock')}>{tr('ปิดประตูห้องเก็บของด้านนอก', 'Close the storage door from outside')}</button>
            <button onClick={() => onChoose('lights')}>{tr('ปิดไฟห้องเก็บ ถอยหลังเคาน์เตอร์', 'Turn off the storage light, step back')}</button>
            <button onClick={() => onChoose('open')}>{tr('เปิดประตูห้องเก็บดู', 'Open the storage door')}</button>
            {e.voice && <button onClick={() => onChoose('answer')}>{tr('ตอบรับเสียงเรียก', 'Answer the voice')}</button>}
          </div>
          <button onClick={() => setRun((n) => n + 1)}><Ico n="redo" />{tr('ฟังอีกครั้ง', 'Listen again')}</button>
        </>
      )}
    </div>
  );
}

function OwnersEv({ e, onChoose }: { e: Extract<GameEvent, { type: 'owners' }>; onChoose: (c: string) => void }) {
  const [rung, setRung] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (e.stage !== 'phone') return;
    setRung(0); setReady(false);
    const ids: number[] = [];
    for (let i = 0; i < e.rings; i++) ids.push(window.setTimeout(() => { ring(); setRung(i + 1); }, 1000 + i * 1300));
    ids.push(window.setTimeout(() => setReady(true), 1000 + e.rings * 1300 + 400));
    return () => ids.forEach(clearTimeout);
  }, [e.stage, e.rings]);
  const side = [['ซ้ายมือ', 'left'], ['ขวามือ', 'right']];
  const clues = (
    <div className="card">
      {e.o.map((o, i) => (
        <div key={i}><b>{tr('คน' + side[i][0], 'Person on the ' + side[i][1])}:</b> {tr('สูทน้ำเงินเข้ม · แหวนเงินที่นิ้วนาง' + (o.ring === 'L' ? 'ซ้าย' : 'ขวา') + ' · กุญแจ' + (o.key === 'brass' ? 'ทองเหลือง' : 'สีเงิน'), 'Navy suit · silver ring on the ' + (o.ring === 'L' ? 'left' : 'right') + ' ring finger · ' + (o.key === 'brass' ? 'brass' : 'silver') + ' key')}</div>
      ))}
    </div>
  );
  return (
    <div className="panel">
      <h2><Ico n="eye" />{tr('เจ้าของร้านสองคน', 'Two owners')}</h2>
      {clues}
      {e.stage === 'choose' && (
        <div className="grid">
          <button onClick={() => onChoose('trust0')}>{tr('เชื่อคนซ้ายมือ', 'Trust the one on the left')}</button>
          <button onClick={() => onChoose('trust1')}>{tr('เชื่อคนขวามือ', 'Trust the one on the right')}</button>
          <button onClick={() => onChoose('lock')}>{tr('ล็อกประตูเคาน์เตอร์ ปิดรายการ รอโทรศัพท์', 'Lock the counter door and wait for the phone')}</button>
        </div>
      )}
      {e.stage === 'phone' && (
        <>
          <div className="dots">{rung ? Array.from({ length: rung }, (_, i) => <Ico key={i} n="phone" s={24} />) : '…'}</div>
          {ready && (
            <div className="grid">
              <button onClick={() => onChoose('answer')}>{tr('รับสาย', 'Answer')}</button>
              <button onClick={() => onChoose('ignore')}>{tr('ไม่รับสาย', 'Do not answer')}</button>
            </div>
          )}
        </>
      )}
      {e.stage === 'pick' && (
        <>
          <p>{tr('ปลายสาย: “ดูแหวนกับกุญแจ แล้วปล่อยคนที่ถูกต้องเข้ามา”', 'On the line: “Check the ring and the key, and let the right one in.”')}</p>
          <div className="grid">
            <button onClick={() => onChoose('pick0')}>{tr('ปล่อยคนซ้ายมือเข้า', 'Let the left one in')}</button>
            <button onClick={() => onChoose('pick1')}>{tr('ปล่อยคนขวามือเข้า', 'Let the right one in')}</button>
          </div>
        </>
      )}
    </div>
  );
}


/** Short jump-scare cutscene (3.6 s): the stage runs the scene, sound is timed here, then it ends on its own. */
function ScareCine({ id, onDone }: { id: 'scare1' | 'scare2'; onDone: () => void }) {
  useEffect(() => {
    const send = (d: unknown) => window.dispatchEvent(new CustomEvent('pawn-cine', { detail: d }));
    send({ id, line: 0, who: 'narr', talking: false });
    const T = id === 'scare1' ? [1300, 2500] : [1700, 2700];
    const ts = [window.setTimeout(() => creak(), 200), window.setTimeout(() => stinger(), T[0]), window.setTimeout(() => { stinger(); whisper(); }, T[1]), window.setTimeout(() => { send(null); onDone(); }, 3700)];
    return () => { ts.forEach(clearTimeout); send(null); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div style={{ position: 'fixed', inset: 0, zIndex: 9 }} />;
}

export default function App() {
  const [g, setG] = useState<GameState | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [dev, setDev] = useState(devEnabled), [devOpen, setDevOpen] = useState(false), [devSpeed, setDevSpeed] = useState<DevSpeed>(1);
  const [pct, setPct] = useState(75);
  const [devil, setDevil] = useState(false);
  const [hell, setHell] = useState(false);
  const [ghostNight, setGhostNight] = useState(-1);
  const [call, setCall] = useState<CallLine[] | null>(null);
  const [hellFx, setHellFx] = useState<'off' | 'flicker' | 'dark' | 'fade'>('off');
  const [hellScare, setHellScare] = useState<string | null>(null);
  const hellTimers = useRef<number[]>([]);
  useEffect(() => () => hellTimers.current.forEach(clearTimeout), []);
  const [secretCine, setSecretCine] = useState<{ id: CineId; lines: (typeof ENDING_SCENES)['good']; sfx?: () => void } | null>(null);
  const [scareCine, setScareCine] = useState<'scare1' | 'scare2' | null>(null);
  const scareNight = useRef(-1);
  const [shelf, setShelf] = useState<Shelf | undefined>();
  const [knock, setKnock] = useState(0);
  const [hasSave, setHasSave] = useState(() => !!load());
  const [lang, setLangState] = useState<Lang>(getLang());
  const [stage, setStage] = useState<'title' | 'lore' | 'talk' | 'rules'>('title');
  const [page, setPage] = useState(0);
  const switchLang = (l: Lang) => { setLang(l); setLangState(l); };
  useEffect(() => { document.title = tr('โรงรับจำนำหมายเลข 5', 'Pawnshop No. 5'); }, [lang]);
  useEffect(() => { if (g) { save(g); slotStore.write('auto', g, `${tr('คืนที่', 'Night')} ${g.night} · ${g.phase}`); } }, [g]);
  // เวลาในกะเดินเอง 1 นาทีเกม = 2 วินาทีจริง หยุดเมื่อเปิดหน้าต่างอ่าน หรือแท็บถูกซ่อน
  const oddSeq = g?.odd?.seq ?? 0, oddKind = g?.odd?.kind ?? '', lastOdd = useRef(oddSeq);
  useEffect(() => {
    if (oddSeq > lastOdd.current) { if (oddKind === 'knock') { thud(); setKnock((n) => n + 1); } else if (oddKind === 'steps') creak(); else if (oddKind === 'whisper') whisper(); }
    lastOdd.current = oddSeq;
  }, [oddSeq, oddKind]);
  const speed = dev ? devSpeed : 1;
  const flowing = g?.phase === 'shift' && modal === null && speed > 0 && !hell && !devil && !secretCine && !scareCine;
  useEffect(() => {
    if (!flowing) return;
    const id = setInterval(() => { if (!document.hidden) setG((s) => (s && s.phase === 'shift' ? passTime(s, 1) : s)); }, CLOCK_MS / speed);
    return () => clearInterval(id);
  }, [flowing, speed]);
  // เสียงประกอบจากเหตุการณ์ใน log (กลอนประตูขยับ เสียงกระซิบ กุญแจ ฯลฯ) — เล่นเฉพาะบรรทัดที่เพิ่งเกิดใหม่
  const seqRef = useRef<number | null>(null);
  useEffect(() => {
    if (!g) { seqRef.current = null; return; }
    const seq = g.logSeq ?? g.log.length;
    const prev = seqRef.current;
    seqRef.current = seq;
    if (prev === null || seq <= prev) return; // โหลดเซฟ/เริ่มเกมใหม่: ไม่เล่นย้อนหลัง
    g.log.slice(-Math.min(seq - prev, g.log.length)).forEach((l, i) => { const k = sfxKey(l); if (k) window.setTimeout(() => playSfx(k), i * 900); });
  }, [g]);
  const cid = g?.customer?.id;
  useEffect(() => { setShelf(g?.flags.storageLocked ? 0 : undefined); }, [cid, g?.flags.storageLocked]);
  useEffect(() => {
    if (g || stage !== 'lore') return;
    const h = (e: KeyboardEvent) => { if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') { e.preventDefault(); if (page + 1 < LORE[getLang()].length) setPage(page + 1); else { setPage(0); setStage('talk'); } } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  });
  const [seen, setSeen] = useState<string[]>(() => loadEndings());
  const endingId = g?.phase === 'ending' ? g.ending : null;
  const [cutDone, setCutDone] = useState(false);
  useEffect(() => { setCutDone(false); }, [endingId]);
  // ฟ้าแลบ/ฟ้าร้อง: ลูกค้าแต่ละคนที่เดินเข้าร้านมีโอกาส 15% (เอฟเฟกต์หน้าจอล้วน ไม่กระทบ state/RNG ของเกม)
  const [thunder, setThunder] = useState(0);
  const arrRef = useRef<number | null>(null);
  useEffect(() => {
    if (!g) { arrRef.current = null; return; }
    const prev = arrRef.current;
    arrRef.current = g.arrived;
    if (prev === null || g.arrived <= prev) return; // เพิ่งเริ่ม/โหลดเซฟ หรือขึ้นคืนใหม่: ไม่สุ่ม
    if (g.phase !== 'shift' && g.phase !== 'event') return;
    const w = rollWeather(); // สุ่มครั้งเดียวต่อลูกค้า: ฟ้าแลบ+ฟ้าร้อง 15% (มาพร้อมกันเสมอ), ลมพัด 10%
    if (w.thunder) {
      setThunder((x) => x + 1); window.setTimeout(thunderSfx, 220);
      if (g.customer?.fakeReflection) setG((s) => (s ? revealFake(s) : s)); // ฟ้าแลบ: เงาปลอมในกระจกหายไป
    }
    if (w.wind) window.setTimeout(windSfx, 150 + Math.random() * 500);
  }, [g?.arrived, !!g]);
  useEffect(() => { if (endingId) setSeen(markEnding(endingId)); }, [endingId]);
  const playSecret = (id: 'pawnman') => { setSeen(markEnding(id)); setSecretCine({ id, lines: ENDING_SCENES.pawnman, sfx: creak }); };
  /** 000: lights flicker 3-5 times, the shop goes dark for 1.5 s, then the stage turns to hell. */
  const startHell = () => {
    const T = (f: () => void, ms: number) => { hellTimers.current.push(window.setTimeout(f, ms)); };
    setHellFx('flicker'); T(() => setHellFx('dark'), 1500); T(() => { creak(); }, 1500); T(() => { setHell(true); setHellFx('fade'); stinger(); }, 3000); T(() => setHellFx('off'), 4200);
  };
  /** 666: same blackout as 000, then the Hell Lord roguelite replaces the pawnshop. */
  const startDevil = () => {
    const T = (f: () => void, ms: number) => { hellTimers.current.push(window.setTimeout(f, ms)); };
    setHellFx('flicker'); T(() => setHellFx('dark'), 1500); T(() => { creak(); }, 1500); T(() => { setDevil(true); setHellFx('fade'); stinger(); }, 3000); T(() => setHellFx('off'), 4200);
  };
  useEffect(() => { setHellAmbience(hell || devil); return () => setHellAmbience(false); }, [hell, devil]);
  const dial = (num: string) => {
    setModal(null);
    const a = phoneAction(num, g?.night ?? 1, dev);
    if (a.kind === 'hell') startHell();
    else if (a.kind === 'devil') startDevil();
    else if (a.kind === 'pawnman') { setSeen(markEnding('pawnman')); setG((p) => (p ? { ...p, phase: 'ending', ending: 'pawnman' } : p)); }
    else if (a.kind === 'dev') { const on = !dev; setDev(on); setDevEnabled(on); setDevOpen(on); setCall([{ who: ['ระบบ', 'System'], th: on ? 'เปิดโหมดผู้พัฒนาแล้ว' : 'ปิดโหมดผู้พัฒนาแล้ว', en: on ? 'Developer mode ON' : 'Developer mode OFF' }]); }
    else { if (a.jingle) prankJingle(); setCall(a.lines); }
  };
  const onHellTouch = (url: string) => {
    stinger(); whisper(); window.setTimeout(creak, 250); setHellScare(url); hellTimers.current.push(window.setTimeout(() => setHellScare(null), 650));
  };
  const onHellExit = () => { hellVariant.v = Math.random() < 0.5 ? 'torment' : 'servant'; setHell(false); setG((p) => (p ? { ...p, phase: 'ending', ending: 'true' } : p)); };
  const onHellLordWin = () => { hellVariant.v = 'servant'; setSeen(markEnding('hellord')); setDevil(false); setG((p) => (p ? { ...p, phase: 'ending', ending: 'hellord' } : p)); };
  const tryScare = () => {
    if (!g || g.phase !== 'shift' || hell || secretCine || scareCine || scareNight.current === g.night || Math.random() > 0.5) return;
    scareNight.current = g.night; setScareCine(Math.random() < 0.5 ? 'scare1' : 'scare2');
  };
  const run = (f: (s: GameState) => GameState) => setG((s) => (s ? f(s) : s));
  const ins = (w: InspectA) => run((s) => inspect(s, w));

  const rulesModal = modal === 'rules' && (
    <Overlay title={tr('สมุดกฎ 10 ข้อ', 'Rulebook: 10 rules')} onClose={() => setModal(null)}>
      {(lang === 'th' ? RULES : RULES_EN).map((r) => <div key={r.id} className="card"><b>{tr('ข้อ', 'Rule')} {r.id}: {r.title}</b><br />{r.text}</div>)}
    </Overlay>
  );

  /* ---------- หน้าเริ่มเกม / lore / บทสนทนา / กฎ ---------- */
  if (!g) {
    const begin = () => { clearSave(); setHasSave(false); setG(newGame()); setStage('title'); setPage(0); };
    const langBar = (
      <div className="lang">
        <button data-nosfx className={lang === 'th' ? 'on' : ''} onClick={() => switchLang('th')}>ไทย</button>
        <button data-nosfx className={lang === 'en' ? 'on' : ''} onClick={() => switchLang('en')}>English</button>
      </div>
    );
    const lore = LORE[lang], talk = INTRO;
    if (stage === 'talk') {
      const toRules = () => { setPage(0); setStage('rules'); };
      return (
        <>
          <NotiStage view={EMPTY_VIEW} hidden={false} onPick={() => {}} onScare={() => {}} />
          <div className="col cine">
            <CineDialog id="intro" lines={talk} names={{ tiwa: tr('ทิวา', 'Tiwa'), thana: tr('ธนา', 'Thana') }} finishLabel={tr('เริ่ม', 'Begin')} onDone={toRules} />
          </div>
        </>
      );
    }
    return (
      <div className="panel" style={{ marginTop: 24 }}>
        {stage === 'title' && (
          <>
            <h1>{tr('โรงรับจำนำหมายเลข 5', 'Pawnshop No. 5')}</h1>
            <p className="dim">The Midnight Pawnshop · Rule of Horror · v2.3</p>
            {langBar}
            <div className="grid">
              <button className="good" onClick={() => { setPage(0); setStage('lore'); }}><Ico n="key" />{tr('เริ่มเกม', 'Start game')}</button>
              <button disabled={!latestSave()} onClick={() => { const l = latestSave(); if (l) setG(l); }}><Ico n="redo" />{tr('เล่นต่อ', 'Continue')}</button>
              <button onClick={() => setModal('slots')}><Ico n="key" />{tr('โหลดเกม', 'Load game')}</button>
              <button onClick={() => setModal('rules')}><Ico n="book" />{tr('อ่านกฎ 10 ข้อ', 'Read the 10 rules')}</button>
            </div>
            <EndingGallery seen={seen} />
            {modal === 'slots' && <SlotsModal g={null} onLoad={(sv) => { setG(sv); setModal(null); }} onClose={() => setModal(null)} />}
          </>
        )}
        {stage === 'lore' && (
          <>
            <h2>{tr('เรื่องราว', 'The story')} {page + 1}/{lore.length}</h2>
            <div className="card" style={{ whiteSpace: 'pre-line' }}>{lore[page]}</div>
            <div className="grid">
              <button className="good" onClick={() => (page + 1 < lore.length ? setPage(page + 1) : (setPage(0), setStage('talk')))}>{tr('ต่อไป', 'Next')}</button>
              <button onClick={() => { setPage(0); setStage('talk'); }}>{tr('ข้าม', 'Skip')}</button>
            </div>
          </>
        )}
        {stage === 'rules' && (
          <>
            <h2>{tr('สมุดกฎ 10 ข้อ', 'Rulebook: 10 rules')}</h2>
            <p className="dim">{tr('อ่านให้ครบ — เปิดดูซ้ำได้ตลอดจากปุ่มกฎ', 'Read them all. You can reopen them any time from the Rules button.')}</p>
            {(lang === 'th' ? RULES : RULES_EN).map((r) => <div key={r.id} className="card"><b>{tr('ข้อ', 'Rule')} {r.id}: {r.title}</b><br />{r.text}</div>)}
            <button className="good" style={{ width: '100%' }} onClick={begin}><Ico n="key" />{tr('เริ่มกะแรก', 'Begin the first shift')}</button>
          </>
        )}
        {rulesModal}
      </div>
    );
  }

  const c = g.customer;
  const room = here(g);
  const clock = g.phase === 'prep' ? (g.prep.t > 0 ? `23:${String(60 - g.prep.t).padStart(2, '0')}` : '00:00') : fmt(Math.min(g.minute, SHIFT_END));
  const view: SceneView = {
    look: g.phase === 'shift' || (g.phase === 'event' && g.event?.type !== 'courier') ? c?.look ?? null : null,
    courier: g.phase === 'event' && g.event?.type === 'courier' ? { ghost: g.event.ghost } : null,
    reflection: (c?.reflection ?? true) || (!!c?.fakeReflection && !g.session.mirror && !g.session.revealed), anomaly: g.anomaly, thunder, haunt: g.anomaly >= 50, scareOk: g.phase === 'shift' && g.anomaly >= 25, lingers: g.violations.length > g.nightStart.viol, dark: !!g.flags.lightsOff,
    owners: g.event?.type === 'owners' ? g.event.o : null, knock,
  };
  const parcels = g.parcels ?? [];
  const roomView: RoomView = { parcels: parcels.length, ghostParcel: parcels.some((p) => p.ghost), envelope: g.envelope, waiting: g.phase === 'prep' && g.prep.knocker && g.prep.t <= 1, anomaly: g.anomaly, dark: !!g.flags.lightsOff, thunder };
  const stageView: StageView = {
    room, look: view.look, customerId: c?.id ?? null, courier: view.courier, reflection: view.reflection, tiwa: tiwaHere(g), owners: !!view.owners, waiting: roomView.waiting,
    lingers: view.lingers, haunt: view.haunt, anomaly: g.anomaly, dark: !!g.flags.lightsOff, parcels: parcels.length, ghostParcel: roomView.ghostParcel,
    envelope: g.envelope, thunder, knock,
    scareOk: g.phase === 'shift' && g.anomaly >= 25, caption: g.log.length ? String(g.log[g.log.length - 1]) : '', marks: waitingRooms(g),
    queue: queueLooks(g), qslot: queueSlots(g), waiters: waiterLooks(g), oddSeq: g.odd?.seq ?? 0, oddKind: g.odd?.kind ?? '',
  };
  const sceneEl = null; // the room scene now lives in the NoTi stage behind the panels
  const waitRooms = waitingRooms(g);
  const roomBar = (g.phase === 'prep' || g.phase === 'shift' || g.phase === 'closing') && (
    <div className="panel" style={{ padding: 6 }}>
      <div className="grid" style={{ margin: 0 }}>
        {ROOMS.map((rm) => {
          const why = moveBlock(g, rm);
          return (
            <button key={rm} className={rm === room ? 'on' : ''} disabled={!!why} title={why ? loc(why) : undefined} onClick={() => run((s) => moveTo(s, rm))}>
              <Ico n={ROOM_ICON[rm]} />{ROOM_INFO[rm].name[lang]}{waitRooms.includes(rm) && <b style={{ color: 'var(--gold)' }}> !</b>}
            </button>
          );
        })}
      </div>
      <div className="dim">{ROOM_INFO[room].desc[lang]}</div>
      {g.phase === 'shift' && g.customer && <div className="why">{loc('มีลูกค้ารออยู่ที่เคาน์เตอร์ ต้องจัดการให้เสร็จก่อน')}</div>}
    </div>
  );
  const parcelList = parcels.length ? (
    <div className="card">
      <b>{tr('พัสดุในล็อกเกอร์', 'Parcels in the lockers')}</b>
      {parcels.map((p, i) => <div key={i}>• {PARCELS[p.label].from[lang]} → {PARCELS[p.label].to[lang]}{p.ghost ? ` (${tr('กล่องเย็นจัด มีหยดน้ำเกาะ', 'ice cold, beaded with water')})` : ''}</div>)}
    </div>
  ) : <div className="dim">{tr('ล็อกเกอร์ยังว่างเปล่า', 'The lockers are empty.')}</div>;
  const decision = { act: 'accept' as const, pct, shelf };
  const why = c ? canDecide(g, decision) : null;
  const offer = c ? Math.round((c.item.trueValue * pct) / 100) : 0;
  const logLines = [...g.log].reverse().map((l) => loc(l));

  const hud = (
    <div className="hud">
      <span className="clock">{clock}</span>
      <span>{g.phase === 'prep' ? tr('เตรียมกะ', 'Prep') : tr('คืนที่', 'Night')} {g.night}/7</span>
      <span><Ico n={ROOM_ICON[room]} />{ROOM_INFO[room].name[lang]}</span>
      <span><Ico n="coin" />{g.cash.toLocaleString()}</span>
      <span>{tr('สติ', 'Sanity')} <Bar v={g.sanity} c="#5aa874" /></span>
      <span>{tr('ผิดปกติ', 'Anomaly')} <Bar v={g.anomaly} c="#c0504a" /></span>
      <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
        <button data-nosfx onClick={() => switchLang(lang === 'th' ? 'en' : 'th')}>{lang === 'th' ? 'EN' : 'TH'}</button>
        <MuteBtn />
        <button onClick={() => setModal('rules')}><Ico n="book" />{tr('กฎ', 'Rules')}</button>
        <button onClick={() => setModal('store')}><Ico n="box" />{tr('คลัง', 'Stock')}</button>
        <button onClick={() => setModal('log')}><Ico n="note" />{tr('บันทึก', 'Log')}</button>
        <button onClick={() => setModal('slots')}><Ico n="key" />{tr('เซฟ', 'Save')}</button>
      </span>
    </div>
  );

  const lastLog = (
    <div className="panel log">{logLines.slice(0, 4).map((l, i) => <p key={i} className={l.includes('[!]') ? 'w' : l.includes('…') ? 'h' : ''}>{l}</p>)}</div>
  );

  let body: ReactNode = null;

  /* ---------- เตรียมกะ (กฎข้อ 1) ---------- */
  if (g.phase === 'prep') {
    const p = g.prep;
    const pr = prepReason(g);
    body = (
      <>
        {roomBar}
        {sceneEl}
        <div className="panel">
          <h2>{tr('เตรียมร้านก่อนเปิด', 'Prepare the shop')}</h2>
          <p>{tr('หน้าจอเกมแสดง', 'The game screen shows')} <b>{clock}</b> {p.t > 0 ? tr('— ยังไม่ถึงเวลาเปิดร้าน', '— not time to open yet') : tr('— ถึงเวลาเปิดร้านแล้ว', '— time to open')}</p>
          {p.wall && <p className="dim">{tr('นาฬิกาเก่าในร้านเดินเร็วกว่าหน้าจอ และเข็มชี้ที่ 00:00 แล้ว (ให้ยึดเวลาบนหน้าจอเกม)', 'The old wall clock runs fast and already points to 00:00 (trust the game screen).')}</p>}
          {p.knocker && p.t > 0 && p.t <= 1 && <p style={{ color: 'var(--gold)' }}>{tr('มีคนเคาะประตูหน้าร้านและยืนรออยู่ด้านนอก…', 'Someone knocks on the front door and waits outside…')}</p>}
          <div className="grid">
            <button className={p.lock ? 'on' : ''} onClick={() => run((s) => prepAction(walkTo(s, PREP_ROOM['lock']), 'lock'))}><Ico n={p.lock ? 'check' : 'circle'} /><Ico n="lock" />{tr('ตรวจกลอนประตู', 'Check door lock')}</button>
            <button className={p.light ? 'on' : ''} onClick={() => run((s) => prepAction(walkTo(s, PREP_ROOM['light']), 'light'))}><Ico n={p.light ? 'check' : 'circle'} /><Ico n="bulb" />{tr('ตรวจไฟหน้าร้าน', 'Check front light')}</button>
            <button className={p.cctv ? 'on' : ''} onClick={() => run((s) => prepAction(walkTo(s, PREP_ROOM['cctv']), 'cctv'))}><Ico n={p.cctv ? 'check' : 'circle'} /><Ico n="cam" />{tr('ตรวจกล้องวงจรปิด', 'Check CCTV')}</button>
          </div>
          <div className="grid">
            <button disabled={p.t === 0} onClick={() => run((s) => prepAction(s, 'wait'))}><Ico n="clock" />{tr('รอเวลา', 'Wait')}</button>
            {p.knocker && p.t <= 1 && <button onClick={() => run((s) => prepAction(walkTo(s, PREP_ROOM.ask), 'ask'))}><Ico n="chat" />{tr('สอบถามคนหน้าประตู', 'Ask the person at the door')}</button>}
            {p.knocker && <button disabled={p.t === 0} onClick={() => run((s) => prepAction(walkTo(s, PREP_ROOM.door), 'door'))}>{tr('เปิดประตูให้คนที่ยืนรอ', 'Open the door for the person waiting')}</button>}
            <button onClick={() => run((s) => prepAction(walkTo(s, PREP_ROOM['open']), 'open'))}><Ico n="key" />{tr('เปิดร้าน', 'Open the shop')}</button>
          </div>
          <div className="why">{pr ? loc(pr) : pr}</div>
          <div className="dim">{tr('ตรวจกลอน ตรวจไฟ และเปิดประตูทำที่หน้าร้าน · ตรวจกล้องและเปิดร้านทำที่เคาน์เตอร์ — กดปุ่มห้องด้านบนเพื่อเดิน', 'Lock, light and door are done at the storefront; the CCTV check and opening the shop at the counter. Use the room buttons above to walk.')}</div>
        </div>
        {lastLog}
      </>
    );
  }

  /* ---------- ช่วงทำงาน ---------- */
  if (g.phase === 'shift' || g.phase === 'event') {
    const ev = g.event;
    const busy = g.phase === 'event';
    const askLines = c ? c.answers.slice(0, g.session.asked) : [];
    body = (
      <>
        {roomBar}
        {sceneEl}
        {ev?.type === 'knock' && <KnockEv key={g.minute + '-' + ev.count} e={ev} onKnock={() => setKnock((n) => n + 1)} onChoose={(x) => run((s) => resolveEvent(s, x))} />}
        {ev?.type === 'owners' && <OwnersEv key={ev.stage} e={ev} onChoose={(x) => run((s) => resolveEvent(s, x))} />}
        {ev?.type === 'courier' && (
          <div className="panel">
            <h2><Ico n="box" />{tr('พนักงานส่งพัสดุ', 'Parcel delivery')}</h2>
            <p>{tr('พนักงานส่งพัสดุชุดแดง สวมหมวกแดงปีกเหลือง ถือกล่องเดินเข้ามาที่เคาน์เตอร์ “พัสดุถึงร้านครับ ช่วยเซ็นรับด้วย”', 'A courier in a red uniform and a red cap with a yellow brim walks up to the counter holding a box. “Parcel for the shop. Please sign for it.”')}</p>
            <div className="card">
              <div><b>{tr('ผู้รับ', 'To')}:</b> {PARCELS[ev.label].to[lang]}</div>
              <div><b>{tr('ผู้ส่ง', 'From')}:</b> {PARCELS[ev.label].from[lang]}</div>
            </div>
            <p className="dim"><Ico n="mirror" />{tr('สังเกตเงาในกระจกหลังร้านก่อนตัดสินใจ', 'Look at the back mirror before you decide.')}</p>
            <div className="grid">
              <button onClick={() => run((s) => resolveEvent(s, 'sign'))}><Ico n="check" />{tr('เซ็นรับพัสดุ', 'Sign for the parcel')}</button>
              <button onClick={() => run((s) => resolveEvent(s, 'refuse'))}><Ico n="x" />{tr('ปฏิเสธรับ', 'Refuse it')}</button>
              <button onClick={() => run((s) => resolveEvent(s, 'callOwner'))}><Ico n="phone" />{tr('เรียกเจ้าของร้าน', 'Call the owner')}</button>
            </div>
          </div>
        )}
        {ev?.type === 'staffItem' && (
          <div className="panel">
            <h2><Ico n="box" />{tr('กล่องที่มีชื่อของคุณ', 'A box with your name')}</h2>
            <p>{tr('ในห้องเก็บของ มีกล่องเก่าใบหนึ่งติดป้ายชื่อ “ธนา ธนรัตน์” ซึ่งเป็นชื่อของคุณ วางอยู่ใกล้ชั้นที่ห้า', 'In the storage room, an old box labelled “Thana Thanarat” (your name) sits near the fifth shelf.')}</p>
            <div className="grid">
              <button onClick={() => run((s) => resolveEvent(s, 'record'))}>{tr('บันทึกตำแหน่ง ไม่แตะต้อง', 'Record where it is; do not touch')}</button>
              <button onClick={() => run((s) => resolveEvent(s, 'take'))}>{tr('นำกล่องออกมาเอง', 'Take the box out')}</button>
            </div>
          </div>
        )}
        {ev?.type === 'offer' && (
          <div className="panel">
            <h2><Ico n="eye" />{tr('ข้อเสนอจากทิวา', 'An offer from Tiwa')}</h2>
            <p>{tr('ทิวาตัวจริง — แหวนเงินที่นิ้วนางซ้าย กุญแจทองเหลืองในมือ — ยื่นกุญแจให้คุณ “ร้านนี้ต้องมีคนเฝ้า… ธนา อยากรับช่วงต่อไหม”', 'The real Tiwa, silver ring on the left ring finger, brass key in hand, holds out the key: “This shop needs a keeper… Thana, would you take over?”')}</p>
            <div className="grid">
              <button onClick={() => run((s) => resolveEvent(s, 'accept'))}>{tr('รับกุญแจ', 'Take the key')}</button>
              <button onClick={() => run((s) => resolveEvent(s, 'decline'))}>{tr('ปฏิเสธอย่างสุภาพ', 'Politely decline')}</button>
            </div>
          </div>
        )}
        {!busy && (
          <div className="panel">
            {room !== 'counter' ? (
              <>
                <p>{ROOM_INFO[room].desc[lang]}</p>
                {room === 'locker' && parcelList}
                {room === 'locker' && <div className="grid"><button onClick={() => run(checkParcels)}><Ico n="lens" />{tr('ตรวจพัสดุ', 'Check the parcels')}</button></div>}
                <p className="dim">{tr('กลับไปที่เคาน์เตอร์เพื่อรับลูกค้าคนถัดไป', 'Return to the counter to serve the next customer.')}</p>
              </>
            ) : !c ? (
              <>
                <p>{tr('เคาน์เตอร์ว่าง ฝนยังตกอยู่นอกร้าน', 'The counter is empty. Rain still falls outside.')}</p>
                <p className="dim">{tr('ถ้ายังไม่เรียกลูกค้า เวลายังเดินต่อ อาจมีเรื่องแปลกเกิดขึ้น แต่ไม่ทำให้ค่าผิดปกติเพิ่ม', 'If you do not call anyone, time still passes and odd things may happen, but they do not raise the anomaly level.')}</p>
                <div className="grid"><button className="good" onClick={() => run(callNext)}><Ico n="bell" />{tr('เรียกลูกค้าถัดไป', 'Call the next customer')}</button><button onClick={() => setModal('cctv')}><Ico n="cam" />{tr('กล้องวงจรปิด', 'CCTV')}</button></div>
              </>
            ) : (
              <>
                <div className="row">
                  <div style={{ flex: 1 }}>
                    <div><b>{c.kind === 'redeem' ? tr('ผู้ไถ่ถอน', 'Redeemer') : tr('ลูกค้า', 'Customer')}</b> · {lookText(c.look)}</div>
                    <div className="dim">{tr('สังเกต:', 'Observed:')} {c.behavior.map((b) => loc(b)).join(' · ')}</div>
                    <p>“{loc(c.greet)}”</p>
                    {askLines.map((l, i) => <p key={i} style={{ color: 'var(--gold)' }}>“{loc(l)}”</p>)}
                    {g.session.revealed && !g.session.mirror && <div className="dim"><Ico n="mirror" />{tr('ฟ้าแลบ: เงาของลูกค้าในกระจกหายไป', 'Lightning flashes: the customer’s reflection vanishes')}</div>}
                    {g.session.mirror && <div className="dim"><Ico n="mirror" />{c.reflection ? tr('เห็นเงาลูกค้าในกระจก', 'The customer is reflected in the mirror') : tr('ไม่มีเงาของลูกค้าในกระจก', 'No reflection of the customer in the mirror')}</div>}
                  </div>
                </div>
                <div className="grid">
                  <button className={g.session.id ? 'on' : ''} onClick={() => { ins('id'); setModal('id'); }}><Ico n="id" />{tr('ตรวจบัตร', 'Check ID')}</button>
                  <button className={g.session.item ? 'on' : ''} onClick={() => { ins('item'); setModal('item'); }}><Ico n="lens" />{tr('ตรวจทรัพย์สิน', 'Inspect item')}</button>
                  <button onClick={() => ins('ask')}><Ico n="chat" />{tr('สอบถาม', 'Ask')}</button>
                  <button className={g.session.mirror ? 'on' : ''} onClick={() => ins('mirror')}><Ico n="mirror" />{tr('ตรวจกระจก', 'Check mirror')}</button>
                  <button className={g.session.ticket ? 'on' : ''} disabled={!c.ticket} onClick={() => { ins('ticket'); setModal('ticket'); }}><Ico n="ticket" />{tr('ตรวจใบรับจำนำ', 'Check ticket')}</button>
                  <button className="danger" onClick={() => run((s) => decide(s, { act: 'callOwner' }))}><Ico n="phone" />{tr('เรียกเจ้าของร้าน', 'Call the owner')}</button>
                </div>
                <div className="panel" style={{ margin: 0 }}>
                  {c.kind === 'pawn' && (
                    <>
                      <div className="dim">{tr(`ลูกค้าต้องการ ${c.item.askPrice.toLocaleString()} บาท — เลือกราคาให้ (${offer.toLocaleString()} บาท) · นโยบายร้าน: ไม่เกิน 75% ของราคาประเมิน ส่วนที่เกินนับเป็นเงินสูญ`, `Customer asks ${c.item.askPrice.toLocaleString()} baht. Your offer: ${offer.toLocaleString()} baht. Shop policy: at most 75% of appraisal; any excess counts as a loss.`)}</div>
                      <div className="grid">{[60, 75, 90].map((x) => <button key={x} className={pct === x ? 'on' : ''} onClick={() => setPct(x)}>{x}%</button>)}</div>
                      <div className="dim">{tr('ที่จัดเก็บ', 'Storage')}{g.flags.storageLocked ? tr(' (ห้องเก็บถูกล็อก — ใช้ตู้เซฟใต้เคาน์เตอร์ ยกเว้นถาดผ้าดำ)', ' (storage locked: use the counter safe, except the black tray)') : ''}</div>
                      <div className="grid">
                        {[1, 2, 3, 4].map((n) => <button key={n} disabled={!!g.flags.storageLocked} className={shelf === n ? 'on' : ''} onClick={() => setShelf(n)}>{tr('ชั้น', 'Shelf')} {n}<br /><span className="dim">{shelfName(n)}</span></button>)}
                        {g.flags.storageLocked && <button className={shelf === 0 ? 'on' : ''} onClick={() => setShelf(0)}>{tr('ตู้เซฟใต้เคาน์เตอร์', 'Counter safe')}<br /><span className="dim">{tr('ห้องเก็บถูกล็อก', 'storage is locked')}</span></button>}
                        <button className={shelf === 'tray' ? 'on' : ''} onClick={() => setShelf('tray')}>{tr('ถาดผ้าดำ', 'Black tray')}<br /><span className="dim">{tr('แยกต่างหาก', 'kept apart')}</span></button>
                      </div>
                    </>
                  )}
                  <div className="grid">
                    <button className="good" onClick={() => run((s) => decide(s, decision))}><Ico n="check" />{c.kind === 'redeem' ? tr('ไถ่ถอน/คืนทรัพย์สิน', 'Redeem / return item') : tr('รับจำนำ', 'Accept pawn')}</button>
                    <button className="danger" onClick={() => run((s) => decide(s, { act: 'reject' }))}><Ico n="x" />{tr('ปฏิเสธรายการ', 'Reject')}</button>
                  </div>
                  <div className="why">{why ? loc(why) : why}</div>
                </div>
              </>
            )}
          </div>
        )}
        {lastLog}
      </>
    );
  }

  /* ---------- ปิดร้าน (กฎข้อ 10) ---------- */
  if (g.phase === 'closing') {
    const cl = g.close, rs = closeReason(g);
    body = (
      <>
        {roomBar}
        {sceneEl}
        <div className="panel">
          <h2>{tr('05:00 น. — ปิดร้าน', '05:00 — Closing time')}</h2>
          <div className="grid">
            <button className={cl.door ? 'on' : ''} onClick={() => run((s) => closeAction(walkTo(s, CLOSE_ROOM['door']), 'door'))}><Ico n={cl.door ? 'check' : 'circle'} /><Ico n="lock" />{tr('ปิดประตูหน้าร้าน', 'Lock the front door')}</button>
            <button className={cl.cash ? 'on' : ''} onClick={() => run((s) => closeAction(walkTo(s, CLOSE_ROOM['cash']), 'cash'))}><Ico n={cl.cash ? 'check' : 'circle'} /><Ico n="coin" />{tr('ตรวจเงินสด', 'Count the cash')}</button>
            <button className={cl.inv ? 'on' : ''} onClick={() => run((s) => closeAction(walkTo(s, CLOSE_ROOM['inv']), 'inv'))}><Ico n={cl.inv ? 'check' : 'circle'} /><Ico n="box" />{tr('ตรวจทรัพย์สิน/ตู้เก็บของ', 'Check items / storage')}</button>
            {g.envelope > 0 && <button className={cl.env ? 'on' : ''} onClick={() => run((s) => closeAction(walkTo(s, CLOSE_ROOM['env']), 'env'))}><Ico n={cl.env ? 'check' : 'circle'} /><Ico n="ticket" />{tr('ใส่ใบไม่มีเลขที่ลงซองแดง', 'Seal unnumbered tickets in the red envelope')} ({g.envelope})</button>}
            <button className={cl.cctv ? 'on' : ''} disabled={!!rs} onClick={() => run((s) => closeAction(walkTo(s, CLOSE_ROOM.cctv), 'cctv'))}><Ico n="cam" />{tr('ตรวจกล้องย้อนหลัง', 'Review CCTV')}</button>
          </div>
          {cl.cctv && <CctvMonitor g={g} stamp="03:12" />}
          {cl.cctv && (
            <div className="grid">
              <button onClick={() => run((s) => closeAction(walkTo(s, CLOSE_ROOM['leave']), 'leave'))}>{tr('ปิดจอและออกจากร้าน', 'Close the screen and leave')}</button>
              <button onClick={() => run((s) => closeAction(walkTo(s, CLOSE_ROOM['keep']), 'keep'))}>{tr('ดูต่อ', 'Keep watching')}</button>
            </div>
          )}
          <div className="why">{!cl.cctv && rs ? loc(rs) : null}</div>
          <div className="dim">{tr('ปิดประตูที่หน้าร้าน · นับเงินและดูกล้องที่เคาน์เตอร์ · ตรวจของที่ห้องล็อกเกอร์ · ใส่ซองแดงที่ห้องผู้จัดการ', 'Lock the door at the storefront; count the cash and watch the CCTV at the counter; check the items in the locker room; seal the red envelope in the manager’s office.')}</div>
        </div>
        {lastLog}
      </>
    );
  }

  /* ---------- สรุปคืน ---------- */
  if (g.phase === 'summary') {
    const n = g.nightStart;
    const viol = g.violations.slice(n.viol);
    body = (
      <div className="panel">
        <h2>{tr('สรุปคืนที่', 'Summary of night')} {g.night}</h2>
        <div className="kv">
          <span>{tr('ลูกค้าที่ให้บริการ', 'Customers served')}</span><b>{g.served - n.served} ({tr('ถูกต้อง', 'correct')} {g.correct - n.correct})</b>
          <span>{tr('เงินสด', 'Cash')}</span><b>{n.cash.toLocaleString()} → {g.cash.toLocaleString()}</b>
          <span>{tr('มูลค่าสุทธิ', 'Net worth')}</span><b>{worth(g).toLocaleString()}</b>
          <span>{tr('สติ / ผิดปกติ', 'Sanity / anomaly')}</span><b>{g.sanity} / {g.anomaly}</b>
          <span>{tr('ผิดปกติคืนถัดไป', 'Anomaly next night')}</span><b>{g.anomaly} → {nightAnomaly(g.anomaly)}{g.anomaly > 50 ? ` (${tr('สูงเกินครึ่ง ไม่ลด', 'over half: no decay')})` : ''}</b>
          <span>{tr('ข้อละเมิด', 'Violations')}</span><b>{viol.length}</b>
        </div>
        {viol.map((v, i) => <p key={i} className="why">{tr('ข้อ', 'Rule')} {v.rule || '-'} ({tr('ระดับ', 'level')} {v.level}): {loc(v.msg)}</p>)}
        <button className="good" style={{ width: '100%', marginTop: 8 }} onClick={() => run(nextNight)}>{tr('ไปคืนที่', 'Go to night')} {g.night + 1}</button>
      </div>
    );
  }

  /* ---------- ฉากจบ ---------- */
  if (g.phase === 'ending' && g.ending) {
    const [t, d] = ENDINGS[g.ending][lang];
    body = (
      <div className="panel" style={{ marginTop: 24 }}>
        <h1>{t}</h1>
        <p>{d}</p>
        <p className="dim">{tr('เงื่อนไข:', 'How to unlock:')} {ENDING_INFO[g.ending].how[lang]}</p>
        <p className="dim">{tr('ฉากจบที่ค้นพบ', 'Endings discovered')} {seen.length}/{ENDING_ORDER.length + SECRET_ENDINGS.filter((e) => seen.includes(e)).length}</p>
        <div className="kv">
          <span>{tr('คืนที่ไปถึง', 'Night reached')}</span><b>{g.night}</b><span>{tr('ข้อละเมิดทั้งหมด', 'Total violations')}</span><b>{g.violations.length}</b><span>{tr('สติ', 'Sanity')}</span><b>{g.sanity}</b><span>{tr('มูลค่าสุทธิ', 'Net worth')}</span><b>{worth(g).toLocaleString()}</b>
        </div>
        <div className="grid">
          <button className="good" onClick={() => { clearSave(); setHasSave(false); setG(null); setStage('title'); setPage(0); }}>{tr('เล่นใหม่', 'Play again')}</button>
          <button onClick={() => setModal('log')}><Ico n="note" />{tr('ดูบันทึก', 'View log')}</button>
          <button onClick={() => setCutDone(false)}><Ico n="eye" />{tr('ดูฉากจบอีกครั้ง', 'Replay the ending scene')}</button>
        </div>
      </div>
    );
  }

  if (g.phase === 'prep' && g.cutscene && g.cutscene in VIGNETTES) body = <VignetteStage id={g.cutscene as CutsceneId} onDone={() => run(ackCutscene)} />;
  if (g.phase === 'ending' && g.ending && !cutDone) body = <EndingStage ending={g.ending} onDone={() => setCutDone(true)} />;

  /* ---------- หน้าต่างย่อย ---------- */
  const idm = modal === 'id' && c && (
    <Overlay title={tr('บัตรประชาชน', 'ID card')} onClose={() => setModal(null)}>
      <div className="card">
        <div className="row">
          <Face look={c.idDoc.photo} />
          <div className="kv" style={{ flex: 1 }}>
            <span>{tr('ชื่อ-นามสกุล', 'Name')}</span><b>{loc(c.idDoc.name)}</b>
            <span>{tr('วันเกิด', 'Birth date')}</span><b>{c.idDoc.birth}</b>
            <span>{tr('เลขประจำตัว', 'ID number')}</span><b>{c.idDoc.masked}</b>
            <span>{tr('วันหมดอายุ', 'Expiry')}</span><b>{c.idDoc.expiry}</b>
          </div>
        </div>
        {c.idDoc.note && <p><b>{tr('หมายเหตุ:', 'Note:')}</b> {loc(c.idDoc.note)}</p>}
      </div>
      <p><b>{tr('รูปบนบัตร:', 'Photo on card:')}</b> {faceText(c.idDoc.photo)}</p>
      <p className="dim">{tr('ลูกค้าตรงหน้า:', 'Customer in front of you:')} {lookText(c.look)} · {tr('ชื่อที่แจ้ง', 'stated name')} “{loc(c.name)}” · {tr('ปีปัจจุบัน พ.ศ.', 'current year (B.E.)')} {CURRENT_YEAR_BE}</p>
      <p className="dim">{tr('เทียบชื่อ รูป วันเกิด และวันหมดอายุด้วยตนเอง — ระบบไม่ตัดสินให้', 'Compare name, photo, birth date and expiry yourself. The system will not judge for you.')}</p>
    </Overlay>
  );
  const itm = modal === 'item' && c && (
    <Overlay title={tr('ตรวจทรัพย์สิน', 'Item inspection')} onClose={() => setModal(null)}>
      <div className="card">
        <div className="kv">
          <span>{tr('ทรัพย์สิน', 'Item')}</span><b>{loc(c.item.name)}</b>
          <span>{tr('สภาพ', 'Condition')}</span><b>{loc(c.item.condition)}</b>
          <span>{tr('ราคาประเมิน', 'Appraisal')}</span><b>{c.item.trueValue.toLocaleString()} {tr('บาท', 'baht')}</b>
          <span>{tr('ลูกค้าต้องการ', 'Customer asks')}</span><b>{c.item.askPrice.toLocaleString()} {tr('บาท', 'baht')}</b>
          <span>{tr('ประเภท', 'Category')}</span><b>{shelfName(SHELF[c.item.cat])}</b>
        </div>
        {c.item.notes.map((n, i) => <p key={i}>• {loc(n)}</p>)}
      </div>
      <div className="grid">
        {c.item.cat === 'watch' && <button onClick={() => ins('openBack')}>{tr('เปิดฝาหลัง', 'Open the back')}</button>}
        {c.item.cat === 'watch' && <button onClick={() => ins('windWatch')}>{tr('ไขลาน/ปรับเวลา', 'Wind / set the time')}</button>}
        {c.item.name.includes('จี้') && <button onClick={() => ins('openPendant')}>{tr('แตะ/เปิดจี้', 'Touch / open the pendant')}</button>}
      </div>
      <div className="log">{logLines.slice(0, 2).map((l, i) => <p key={i} className={l.includes('[!]') ? 'w' : ''}>{l}</p>)}</div>
    </Overlay>
  );
  const tkm = modal === 'ticket' && c?.ticket && (
    <Overlay title={tr('ใบรับจำนำ', 'Pawn ticket')} onClose={() => setModal(null)}>
      <div className="card">
        <div className="kv">
          <span>{tr('เลขที่สัญญา', 'Contract no.')}</span><b>{c.ticket.no ?? tr('— ไม่มีเลขที่สัญญา —', '— no contract number —')}</b>
          <span>{tr('ผู้จำนำ', 'Pawner')}</span><b>{c.ticket.no === null ? tr('▒▒▒▒▒ (ห้ามอ่านชื่อ)', '▒▒▒▒▒ (do not read the name)') : loc(c.ticket.holder)}</b>
          <span>{tr('ทรัพย์สิน', 'Item')}</span><b>{loc(c.item.name)}</b>
          <span>{tr('สถานะ', 'Status')}</span><b>{c.ticket.status === 'ACTIVE' ? tr('ใช้งานอยู่', 'Active') : tr('ปิดสัญญาแล้ว', 'Closed')}</b>
          <span>{tr('ใบมอบอำนาจ', 'Power of attorney')}</span><b>{c.ticket.poa ? tr('มีแนบมา', 'Attached') : tr('ไม่มี', 'None')}</b>
          <span>{tr('ถือโดย', 'Held by')}</span><b>{loc(c.name)}</b>
        </div>
      </div>
      <div className="grid">
        {c.ticket.no === null && <button onClick={() => ins('readName')}>{tr('ฝืนอ่านชื่อผู้จำนำ', 'Read the pawner’s name anyway')}</button>}
        {c.ticket.staffNamed && <button onClick={() => ins('sign')}>{tr('เซ็นชื่อรับทราบ', 'Sign to acknowledge')}</button>}
      </div>
    </Overlay>
  );
  const stm = modal === 'store' && (
    <Overlay title={tr('ห้องเก็บทรัพย์สิน', 'Storage room')} onClose={() => setModal(null)}>
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="card"><b>{tr('ชั้น', 'Shelf')} {n}: {shelfName(n)}</b>
          {g.inventory.filter((x) => x.shelf === n).map((x) => <div key={x.ticketNo}>• {loc(x.item.name)} ({x.ticketNo}) {x.principal.toLocaleString()} {tr('บาท', 'baht')}</div>)}
        </div>
      ))}
      <div className="card"><b>{tr('ถาดผ้าดำ / ตู้เซฟใต้เคาน์เตอร์', 'Black tray / counter safe')}</b>
        {g.inventory.filter((x) => x.shelf === 'tray' || x.shelf === 0).map((x) => <div key={x.ticketNo}>• {loc(x.item.name)} ({x.ticketNo}) {x.shelf === 'tray' ? tr('[ถาดผ้าดำ]', '[black tray]') : tr('[ตู้เซฟ]', '[safe]')}</div>)}
      </div>
      {room !== 'locker' && <div className="dim">{tr('ต้องไปที่ห้องล็อกเกอร์ก่อนจึงจะแตะชั้น 5 ได้', 'You must be in the locker room to touch shelf 5.')}</div>}
      {parcelList}
      <div className="card"><b>{tr('ชั้น', 'Shelf')} 5: <Ico n="lock" />{tr('ล็อกตลอดเวลา', 'locked at all times')}</b></div>
      <button disabled={g.phase !== 'shift' || room !== 'locker'} onClick={() => { run(openShelf5); setModal(null); }}>{tr('ไขกุญแจชั้น 5', 'Unlock shelf 5')}</button>
    </Overlay>
  );
  const lgm = modal === 'log' && (
    <Overlay title={tr('บันทึกเหตุการณ์', 'Event log')} onClose={() => setModal(null)}>
      <div className="log">{logLines.map((l, i) => <p key={i} className={l.includes('[!]') ? 'w' : l.includes('…') ? 'h' : ''}>{l}</p>)}</div>
      {g.violations.length > 0 && <p className="dim">{tr('การละเมิดกฎทั้งหมด', 'Total rule violations:')} {g.violations.length}</p>}
    </Overlay>
  );

  const ccm = modal === 'cctv' && (
    <Overlay title={tr('กล้องวงจรปิด', 'CCTV')} onClose={() => setModal(null)}>
      <CctvMonitor g={g} stamp={fmt(Math.min(g.minute, 300))} />
    </Overlay>
  );

  const slotsM = modal === 'slots' && <SlotsModal g={g} onLoad={(s) => { setG(s); setModal(null); }} onClose={() => setModal(null)} />;
  const onPick = (a: string) => {
    const [kind, arg] = a.split(':');
    if (kind === 'room') { if (!moveBlock(g, arg as Room)) run((s) => moveTo(s, arg as Room)); }
    else if (kind === 'inspect' && g.phase === 'shift' && g.customer) { ins(arg as InspectA); if (arg === 'id') setModal('id'); }
    else if (kind === 'act' && arg === 'parcels') { if ((g.room ?? 'counter') === 'locker') run(checkParcels); else if (!moveBlock(g, 'locker')) run((s) => moveTo(s, 'locker')); }
    else if (kind === 'act' && arg === 'phone') setModal('phone');
    else if (kind === 'act' && arg === 'ask') { if (g.phase === 'prep') run((s) => prepAction(walkTo(s, PREP_ROOM.ask), 'ask')); }
    else if (a === 'counter') { if (!moveBlock(g, 'counter')) run((s) => moveTo(s, 'counter')); }
  };
  const cinePlaying = (g.phase === 'prep' && !!g.cutscene && g.cutscene in VIGNETTES) || (g.phase === 'ending' && !!g.ending && !cutDone);
  const cover = (g.phase === 'prep' && !!g.cutscene && g.cutscene in VIGNETTES) || (g.phase === 'ending' && !!g.ending);
  return (
    <>
      <NotiStage view={stageView} hidden={cover && !cinePlaying && !hell && !secretCine} hell={hell} ghost={ghostNight === g.night} onHellExit={onHellExit} onHellTouch={onHellTouch} onPick={onPick} onScare={() => { playSfx('whoosh'); playSfx('stinger'); tryScare(); }} />
      {hell && <div className="hellbar"><button onClick={() => { setHell(false); setGhostNight(g.night); }}>{tr('กลับร้าน', 'Back to the shop')}</button></div>}
      {hell && <TouchPad />}
      {devil && <HellRun onExit={() => setDevil(false)} onWin={onHellLordWin} />}
      {hellFx !== 'off' && <div className={'hellfx ' + hellFx} />}
      {hellScare && <div className="hellscare">{hellScare && <img alt="" src={hellScare} />}</div>}
      {scareCine && <ScareCine id={scareCine} onDone={() => setScareCine(null)} />}
      {secretCine && <div className="col cine"><CineDialog id={secretCine.id} lines={secretCine.lines} names={{ tiwa: tr('ทิวา', 'Tiwa'), thana: tr('ธนา', 'Thana') }} sfx={secretCine.sfx} finishLabel={tr('จบ', 'Finish')} onDone={() => setSecretCine(null)} /></div>}
      {!hell && !secretCine && !scareCine && <div className={'col' + (cinePlaying ? ' cine' : cover ? ' wide' : '')}>{g.phase !== 'ending' && !cinePlaying && hud}{body}{rulesModal}{idm}{itm}{tkm}{stm}{lgm}{ccm}{slotsM}{modal === 'phone' && <PhoneModal onClose={() => setModal(null)} onDial={dial} />}{call && <CallDialog lines={call} onDone={() => setCall(null)} />}{dev && !devOpen && <button className="devchip" onClick={() => setDevOpen(true)}>DEV</button>}{dev && devOpen && <DevPanel g={g} run={run} speed={devSpeed} setSpeed={setDevSpeed} onClose={() => setDevOpen(false)} onUnlockEndings={() => ENDING_ORDER.forEach((e) => setSeen(markEnding(e)))} onRestart={() => { setHasSave(false); setG(null); setStage('title'); setPage(0); }} />}</div>}
    </>
  );
}
