import { useEffect, useRef, useState } from 'react';
import { BOONS, META, Run, W, H, metaCost, newMeta, type Input, type MetaState } from './logic';
import { Hell3D } from './stage3d';
import { stinger, thud, tone, whisper } from '../audio';
import { tr } from '../i18n';
import { TouchPad, isTouchDevice } from '../touchpad';

const KEY = 'pawn5.hellrun.meta';
const loadMeta = (): MetaState => { try { return { ...newMeta(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return newMeta(); } };
const saveMeta = (m: MetaState) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ } };
const SFX: Record<string, () => void> = {
  shoot: () => tone(520 + Math.random() * 120, 0.06, 'square', 0.05), hurt: () => { thud(); }, pop: () => tone(900, 0.06, 'triangle', 0.05), burn: () => tone(140, 0.12, 'sawtooth', 0.05), kill: () => tone(180, 0.1, 'sawtooth', 0.08), boom: () => { stinger(); thud(); },
  dash: () => tone(300, 0.12, 'triangle', 0.08), nova: () => { tone(90, 0.5, 'sawtooth', 0.2); tone(180, 0.4, 'square', 0.1); }, soul: () => tone(1200, 0.05, 'sine', 0.04), heal: () => tone(700, 0.2, 'sine', 0.08),
  boon: () => { tone(660, 0.1, 'triangle', 0.12); tone(990, 0.2, 'triangle', 0.1, 0.08); }, room: () => whisper(), boss: () => tone(70, 0.4, 'sawtooth', 0.1), die: () => stinger(), win: () => { tone(523, 0.3, 'triangle', 0.15); tone(784, 0.5, 'triangle', 0.15, 0.2); },
};

/** Secret 666 mode: sign the contract, become the Hell Lord, fight through hell. */
export function HellRun({ onExit, onWin }: { onExit: () => void; onWin: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), ovl = useRef<HTMLCanvasElement>(null), lastState = useRef('');
  const [stage, setStage] = useState<'contract' | 'play'>('contract');
  const [meta, setMeta] = useState<MetaState>(loadMeta);
  const [, tickUI] = useState(0);
  const run = useRef<Run | null>(null);
  const inp = useRef<Input>({ mx: 0, my: 0, ax: W / 2, ay: H / 2, fire: false, dash: false, nova: false });
  const keys = useRef(new Set<string>());
  const start = () => { run.current = new Run((Date.now() ^ 0x666) >>> 0, meta); setStage('play'); };
  const buy = (id: 'hp' | 'dmg' | 'soul') => { const c = metaCost(meta, id); if (meta.bank < c) return; const m = { ...meta, bank: meta.bank - c, [id]: meta[id] + 1 }; setMeta(m); saveMeta(m); };

  useEffect(() => {
    const axes = () => { const k = keys.current; inp.current.mx = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0); inp.current.my = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0); };
    const dn = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); keys.current.add(k); axes(); if (k === ' ' || k === 'shift') inp.current.dash = true; if (k === 'q' || k === 'e') inp.current.nova = true; if (k === 'j') inp.current.fire = true; if (['1', '2', '3'].includes(k) && run.current?.state === 'boon') run.current.pick(+k - 1); if (k === ' ' || k.startsWith('arrow')) e.preventDefault(); };
    const up = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); keys.current.delete(k); axes(); if (k === ' ' || k === 'shift') inp.current.dash = false; if (k === 'q' || k === 'e') inp.current.nova = false; if (k === 'j') inp.current.fire = false; };
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up); return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); };
  }, []);

  useEffect(() => {
    if (stage !== 'play') return; const c = cv.current!, ov = ovl.current!; let sc = 0; const touch = isTouchDevice();
    const h3 = new Hell3D(c, ov, inp.current, () => {
      const R = run.current; if (!R) return;
      for (const e of R.events.splice(0)) SFX[e]?.();
      if (touch) { let b: { x: number; y: number } | null = null, bd = 1e9; for (const e of R.enemies) { const d = Math.hypot(e.x - R.px, e.y - R.py); if (d < bd) { bd = d; b = e; } } if (b && bd < 900) { inp.current.ax = b.x; inp.current.ay = b.y; } else { inp.current.ax = R.px + inp.current.mx * 100; inp.current.ay = R.py + inp.current.my * 100 + 1; } }
      if ((sc++ % 4) === 0 || R.state !== lastState.current) { lastState.current = R.state; tickUI((n) => n + 1); }
      if ((R.state === 'dead' || R.state === 'won') && !(R as any)._saved) { (R as any)._saved = true; saveMeta(R.meta); setMeta({ ...R.meta }); }
    });
    h3.run = run.current; (window as any).__hellrun = run.current; (window as any).__hell3d = h3;
    const aim = (e: PointerEvent) => { if (touch) return; const r = c.getBoundingClientRect(), a = h3.aim(e.clientX - r.left, e.clientY - r.top); inp.current.ax = a[0]; inp.current.ay = a[1]; };
    const md = (e: PointerEvent) => { if (touch) return; aim(e); if (e.button === 2) inp.current.nova = true; else inp.current.fire = true; }; const mu = (e: PointerEvent) => { if (e.button === 2) inp.current.nova = false; else inp.current.fire = false; };
    const cm = (e: Event) => e.preventDefault(); const wrap = c.parentElement!;
    wrap.addEventListener('pointermove', aim); wrap.addEventListener('pointerdown', md); window.addEventListener('pointerup', mu); wrap.addEventListener('contextmenu', cm);
    return () => { h3.dispose(); wrap.removeEventListener('pointermove', aim); wrap.removeEventListener('pointerdown', md); window.removeEventListener('pointerup', mu); wrap.removeEventListener('contextmenu', cm); };
  }, [stage]);

  const R = run.current;
  return (
    <div className="hrun">
      {stage === 'contract' && (
        <div className="hrcontract">
          <div className="hrdev">
            <h2>{tr('สัญญาเลือด', 'The Blood Contract')}</h2>
            <p className="hrq">“{tr('ผู้ปกครองนรกยังดีกว่าเป็นทาสในสวรรค์', 'Better to reign in Hell than serve in Heaven')}.”</p>
            <p>{tr('เสียงทุ้มต่ำจากปลายสาย: “ธนา ข้าเฝ้าดูเจ้ารับจำนำวิญญาณมาทั้งคืน บัลลังก์นรกว่างอยู่ ลงนามแล้วเจ้าจะเป็นเจ้านรกเอง แต่ลูกน้องเก่าของข้าไม่ยอมง่าย ๆ หรอกนะ”', 'A deep voice down the line: “Thana, I have watched you pawn souls all night. The throne of Hell is empty. Sign, and you will rule. My old servants will not kneel so easily.”')}</p>
            <p className="hrsmall">{tr('พื้นลาวาเผา HP ทุกวินาที · เล่นจบ 15 ห้อง ปลดล็อกฉากจบ "เจ้านรก" และโหมด Endless', 'Lava burns you every second. Beat all 15 rooms to unlock the "Lord of Hell" ending and Endless mode')}</p>
            <p className="hrsmall">{tr('ควบคุม: WASD เดิน · เมาส์เล็ง · คลิกซ้าย/J ยิง · Space/Shift แดช · คลิกขวา/Q โนวา · 1-3 เลือกพร', 'Controls: WASD move · mouse aim · LMB/J fire · Space/Shift dash · RMB/Q nova · 1-3 pick a boon')}</p>
            <div className="hrmeta">
              <b>{tr('วิญญาณสะสม', 'Banked souls')}: {meta.bank}</b> · {tr('ห้องที่ไปไกลสุด', 'Best room')}: {meta.best} · {tr('ชนะ', 'Wins')}: {meta.wins}
              {META.map((m) => <button key={m.id} disabled={meta.bank < metaCost(meta, m.id)} onClick={() => buy(m.id)}>{tr(m.th, m.en)} Lv{meta[m.id]} · {tr(m.dth, m.den)} ({metaCost(meta, m.id)})</button>)}
            </div>
            <div className="hrbtns"><button className="hrsign" onClick={start}>{tr('ลงนามด้วยเลือด', 'Sign in blood')}</button><button onClick={onExit}>{tr('ปฏิเสธ แล้วกลับร้าน', 'Refuse and return to the shop')}</button></div>
          </div>
        </div>
      )}
      {stage === 'play' && (
        <>
          {R?.state !== 'boon' && R?.state !== 'dead' && R?.state !== 'won' && <TouchPad buttons={[{ label: tr('ยิง', 'FIRE'), key: 'j', code: 'KeyJ' }, { label: tr('แดช', 'DASH'), key: ' ', code: 'Space' }, { label: tr('โนวา', 'NOVA'), key: 'q', code: 'KeyQ' }]} />}
          <div className="hrstage"><canvas ref={cv} className="hrcanvas" /><canvas ref={ovl} className="hrovl" /></div>
          {R && (
            <div className="hrhud">
              <div className="hrbar"><i style={{ width: `${(R.hp / R.s.maxHp) * 100}%` }} /><span>{Math.ceil(R.hp)}/{R.s.maxHp}</span></div>
              <div>{tr('ห้อง', 'Room')} {R.room}/15 · {tr('วิญญาณ', 'Souls')} {R.souls} · {tr('แดช', 'Dash')} {R.dashCdT > 0 ? R.dashCdT.toFixed(1) : '●'} · {tr('โนวา', 'Nova')} {R.novaT > 0 ? R.novaT.toFixed(0) : '●'}</div>
              {R.banner > 0 && R.state === 'fight' && <div className="hrbanner">{R.bossName ? `${tr('บอส', 'BOSS')}: ${R.bossName}` : `${tr('ห้อง', 'Room')} ${R.room}`}</div>}
              {R.state === 'intro' && <div className="hrbanner">{tr('คลิก/กดปุ่มใดก็ได้เพื่อเริ่ม', 'Click or press a key to begin')}</div>}
            </div>
          )}
          {R?.state === 'boon' && (
            <div className="hrcontract"><div className="hrdev"><h2>{tr('เลือกพรจากนรก', 'Choose a boon')}</h2><div className="hrbtns">
              {R.choices.map((b, i) => <button key={b.id} onClick={() => R.pick(i)}><b>{i + 1}. {tr(b.th, b.en)}</b><br />{tr(b.dth, b.den)}</button>)}</div></div></div>
          )}
          {(R?.state === 'dead' || R?.state === 'won') && (
            <div className="hrcontract"><div className="hrdev">
              <h2>{R.state === 'won' ? tr('เจ้านรกผู้ไร้เทียมทาน', 'Undisputed Lord of Hell') : tr('วิญญาณของเจ้าถูกฉีกทึ้ง', 'Your soul is torn apart')}</h2>
              <p>{tr('ห้องที่ไปถึง', 'Room reached')} {R.room} · {tr('ฆ่า', 'Kills')} {R.kills} · {tr('ได้วิญญาณสะสม', 'Souls banked')} +{R.earned} ({tr('รวม', 'total')} {meta.bank})</p>
              <p className="hrsmall">{BOONS.filter((b) => R.got.includes(b.id)).map((b) => tr(b.th, b.en)).join(' · ') || '-'}</p>
              <div className="hrbtns">{R.state === 'won' && <button className="hrsign" onClick={onWin}>{tr('รับตอนจบ: เจ้านรก (จบเกม)', 'Claim the ending: Lord of Hell (ends the game)')}</button>}{R.state === 'won' && <button onClick={() => { R.continueEndless(); tickUI((n) => n + 1); }}>{tr('ลุยต่อแบบ Endless', 'Fight on: Endless')}</button>}<button className={R.state === 'won' ? '' : 'hrsign'} onClick={() => { setStage('contract'); run.current = null; }}>{tr('ทำสัญญาอีกครั้ง', 'Sign again')}</button><button onClick={onExit}>{tr('กลับร้านรับจำนำ', 'Return to the pawnshop')}</button></div>
            </div></div>
          )}
        </>
      )}
    </div>
  );
}
