import { useEffect, useRef, useState } from 'react';
import { CAM_NAME, ROOM_INFO, getLang, tr } from './i18n';
import { CCTV_ROOMS, cctvView, type CctvFrame } from './game/engine';
import type { GameState, Room } from './game/types';

function drawCam(c: CanvasRenderingContext2D, f: CctvFrame, t: number, stamp: string, cam: string, g: GameState) {
  c.fillStyle = '#10261c'; c.fillRect(0, 0, 160, 90);
  c.fillStyle = '#1b3a2c';
  if (f.room === 'counter') {
    for (let i = 0; i < 3; i++) { c.fillRect(100, 18 + i * 16, 50, 2); for (let j = 0; j < 4; j++) c.fillRect(103 + j * 12, 10 + i * 16 + (j % 2) * 3, 8, 8 - (j % 2) * 3); }
    c.fillStyle = '#0a1a12'; c.fillRect(0, 62, 160, 28); c.fillStyle = '#17402d'; c.fillRect(0, 62, 160, 2);
    if (f.customer && g.customer) { c.fillStyle = '#04100a'; c.fillRect(20, 24, 12, 12); c.fillRect(14, 36, 24, 30); c.fillStyle = '#7fe0a8'; c.fillRect(23, 29, 2, 2); c.fillRect(28, 29, 2, 2); }
    if (f.figure) { const sx = Math.sin(t * 0.8); c.fillStyle = '#020605'; c.fillRect(60 + sx, 26, 12, 12); c.fillRect(54 + sx, 38, 24, 26); c.fillStyle = '#d8ffe8'; c.fillRect(63 + sx, 30, 2, 2); c.fillRect(68 + sx, 30, 2, 2); }
  } else if (f.room === 'locker') {
    for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) { c.fillStyle = '#1b3a2c'; c.fillRect(4 + i * 19, 12 + row * 30, 17, 27); c.fillStyle = '#10261c'; c.fillRect(6 + i * 19, 14 + row * 30, 13, 23); }
    for (let i = 0; i < f.parcels && i < 8; i++) { const ghost = f.ghostParcel && i === f.parcels - 1; c.fillStyle = ghost ? '#9ff0d0' : '#3f7a58'; c.fillRect(7 + i * 19, 28, 11, 8); }
    c.fillStyle = '#0a1a12'; c.fillRect(0, 74, 160, 16);
  } else {
    c.fillStyle = '#0a1a12'; c.fillRect(0, 60, 160, 30); c.fillStyle = '#1b3a2c'; c.fillRect(54, 14, 52, 50); c.fillStyle = '#10261c'; c.fillRect(58, 18, 44, 46);
    for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(160,230,200,0.5)'; c.fillRect((i * 37 + t * 60) % 160, (i * 23 + t * 90) % 90, 1, 3); }
    if (f.waiting) { c.fillStyle = '#020605'; c.fillRect(118, 38, 8, 8); c.fillRect(114, 46, 16, 28); }
  }
  for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(180,255,210,${Math.random() * 0.15})`; c.fillRect(Math.random() * 160, Math.random() * 90, 2, 1); }
  c.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < 90; y += 2) c.fillRect(0, y, 160, 1);
  c.fillStyle = '#9affc0'; c.font = '8px monospace'; c.fillText(cam, 4, 10); c.fillText(`${stamp}:${String(Math.floor(t) % 60).padStart(2, '0')}`, 4, 86);
  if (Math.floor(t * 2) % 2 === 0) { c.fillStyle = '#ff4a4a'; c.fillRect(146, 5, 5, 5); }
}

/** มอนิเตอร์กล้องวงจรปิด 3 ตัว (เคาน์เตอร์ / ล็อกเกอร์ / หน้าร้าน) สลับได้ — ห้องผู้จัดการไม่มีกล้อง */
export function CctvMonitor({ g, stamp }: { g: GameState; stamp: string }) {
  const [cam, setCam] = useState<Room>('counter');
  const ref = useRef<HTMLCanvasElement>(null);
  const gr = useRef(g); gr.current = g;
  const frame = cctvView(g, cam)!;
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    let raf = 0, last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 80) return;
      last = now;
      const f = cctvView(gr.current, cam);
      if (f) drawCam(c, f, now / 1000, stamp, CAM_NAME[cam]!.en.toUpperCase().slice(0, 5), gr.current);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [cam, stamp]);
  const l = getLang();
  const note = frame.figure ? tr('บนจอ: มีร่างดำยืนหลังเคาน์เตอร์ ทั้งที่ไม่มีใครควรอยู่ตรงนั้น', 'On the screen: a dark figure stands behind the counter where no one should be.')
    : cam === 'counter' ? (frame.customer ? tr('เคาน์เตอร์: มีลูกค้ายืนอยู่', 'Counter: a customer is standing there.') : tr('เคาน์เตอร์: ไม่พบสิ่งผิดปกติ', 'Counter: nothing unusual.'))
    : cam === 'locker' ? (frame.parcels ? tr(`ห้องล็อกเกอร์: มีพัสดุ ${frame.parcels} ชิ้น${frame.ghostParcel ? ' กล่องหนึ่งดูเย็นจัด' : ''}`, `Locker room: ${frame.parcels} parcel${frame.parcels === 1 ? '' : 's'}${frame.ghostParcel ? '; one box looks ice cold' : ''}.`) : tr('ห้องล็อกเกอร์: ว่างเปล่า', 'Locker room: empty.'))
    : frame.waiting ? tr('หน้าร้าน: มีคนยืนรออยู่หน้าประตู', 'Storefront: someone is standing at the door.') : tr('หน้าร้าน: ไม่พบสิ่งผิดปกติ', 'Storefront: nothing unusual.');
  return (
    <div>
      <div className="grid" style={{ margin: '0 0 6px' }}>
        {CCTV_ROOMS.map((r) => <button key={r} className={r === cam ? 'on' : ''} onClick={() => setCam(r)}>{CAM_NAME[r]![l]}</button>)}
      </div>
      <canvas ref={ref} width={160} height={90} style={{ width: '100%', imageRendering: 'pixelated', border: '2px solid var(--bd)', background: '#000', display: 'block' }} />
      <p className={frame.figure ? 'why' : 'dim'}>{note}</p>
      <p className="dim">{tr(`${ROOM_INFO.manager.name.th}: ไม่มีกล้องวงจรปิด`, `${ROOM_INFO.manager.name.en}: no CCTV camera.`)}</p>
    </div>
  );
}
