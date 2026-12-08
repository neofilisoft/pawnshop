import { Application, Graphics } from 'pixi.js';
import type { Room } from './game/types';

export interface RoomView { parcels: number; ghostParcel: boolean; envelope: number; waiting: boolean; anomaly: number; dark: boolean; thunder: number }
export type SideRoom = Exclude<Room, 'counter'>;
const W = 320, H = 180;
const R = (g: Graphics, x: number, y: number, w: number, h: number, c: number, a = 1) => { g.rect(x, y, w, h).fill({ color: c, alpha: a }); };
const FIVE = ['####', '#...', '###.', '...#', '...#', '#..#', '.##.'];
const glyph = (g: Graphics, rows: string[], x: number, y: number, s: number, c: number, a = 1) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') R(g, x + i * s, y + j * s, s, s, c, a); }));

/** ฉากห้องอื่น ๆ นอกจากเคาน์เตอร์: หน้าร้าน / ห้องล็อกเกอร์ / ห้องผู้จัดการ (วาดด้วยโค้ด 16 บิต พร้อมแอนิเมชัน) */
export async function createRoomScene(host: HTMLElement, room: SideRoom) {
  const app = new Application();
  await app.init({ width: W, height: H, background: 0x0d1220, antialias: false, roundPixels: true, resolution: 1 });
  const cv = app.canvas;
  cv.style.cssText = 'width:100%;height:auto;image-rendering:pixelated;display:block';
  host.appendChild(cv);
  const bg = new Graphics(), dyn = new Graphics(), tint = new Graphics(), flash = new Graphics();
  app.stage.addChild(bg, dyn, tint, flash);

  if (room === 'front') {
    R(bg, 0, 0, W, 180, 0x070b14);
    R(bg, 0, 58, W, 100, 0x2a1d1a); for (let y = 62; y < 158; y += 8) for (let x = (y / 8) % 2 ? 0 : 6; x < W; x += 12) R(bg, x, y, 10, 1, 0x1c1210);
    R(bg, 110, 64, 100, 8, 0xa02828); for (let i = 0; i < 10; i++) if (i % 2) R(bg, 110 + i * 10, 64, 10, 8, 0xe8e0d0);
    R(bg, 126, 70, 68, 90, 0x3a2a1c); R(bg, 132, 76, 56, 84, 0x16222e); R(bg, 158, 76, 4, 84, 0x3a2a1c); R(bg, 176, 120, 4, 6, 0xc8962c);
    R(bg, 0, 150, W, 30, 0x1a1d24); for (let i = 0; i < 9; i++) R(bg, 8 + i * 36, 160 + (i % 3) * 5, 22, 1, 0x2e3446);
    R(bg, 38, 60, 4, 92, 0x444455); R(bg, 30, 56, 20, 5, 0x444455);
  } else if (room === 'locker') {
    R(bg, 0, 0, W, 140, 0x13202a); R(bg, 0, 140, W, 40, 0x1c1814);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 8; i++) { const x = 10 + i * 30, y = 34 + row * 48; R(bg, x, y, 27, 44, 0x4a5a68); R(bg, x + 2, y + 2, 23, 40, 0x3a4854); for (let v = 0; v < 3; v++) R(bg, x + 6, y + 6 + v * 3, 15, 1, 0x1a222a); R(bg, x + 19, y + 24, 3, 3, 0xc8c8d0); R(bg, x + 9, y + 36, 9, 4, 0x1a222a); }
    R(bg, 258, 30, 54, 108, 0x2a2a30); R(bg, 262, 34, 46, 100, 0x34343c); R(bg, 280, 80, 10, 8, 0xc8962c); glyph(bg, FIVE, 276, 42, 3, 0xb8b8c0);
  } else {
    R(bg, 0, 0, W, 130, 0x3a2a22); for (let x = 0; x < W; x += 16) R(bg, x, 0, 1, 130, 0x2a1d17); R(bg, 0, 130, W, 50, 0x3a1a1a);
    R(bg, 40, 86, 130, 8, 0x6a4426); R(bg, 44, 94, 8, 40, 0x4a2f1a); R(bg, 158, 94, 8, 40, 0x4a2f1a); R(bg, 60, 94, 70, 30, 0x5a3820);
    R(bg, 204, 34, 54, 46, 0x1a1a1f); R(bg, 208, 38, 46, 38, 0x4a4a54); R(bg, 226, 52, 10, 10, 0xc8c8d0);
    R(bg, 14, 50, 34, 40, 0x5a5a64); R(bg, 17, 54, 28, 14, 0x3a3a44); R(bg, 17, 72, 28, 14, 0x3a3a44);
    R(bg, 90, 24, 44, 34, 0x6a5a3a); R(bg, 93, 27, 38, 28, 0x2a3a4a);
    R(bg, 150, 0, 14, 5, 0x555560); R(bg, 156, 5, 1, 10, 0x222222); R(bg, 159, 5, 1, 7, 0x222222); // ขาตั้งกล้องที่ถูกตัดสาย (ห้องนี้ไม่มีกล้อง)
  }
  const drops = Array.from({ length: room === 'front' ? 80 : 0 }, () => ({ x: Math.random() * W, y: Math.random() * H }));
  let v: RoomView = { parcels: 0, ghostParcel: false, envelope: 0, waiting: false, anomaly: 0, dark: false, thunder: 0 };
  let t = 0, lastTh = 0, flashT = 0;

  app.ticker.add((tk) => {
    const dt = tk.deltaTime; t += dt / 60;
    dyn.clear();
    if (room === 'front') {
      dyn.circle(40, 54, 14 + Math.sin(t * 3) * 1.5).fill({ color: 0xe8a040, alpha: 0.22 }); R(dyn, 36, 52, 8, 5, 0xffd890);
      const neon = 0.65 + 0.35 * (Math.sin(t * 7) > -0.85 ? 1 : 0); // ป้ายนีออนกะพริบ
      R(dyn, 122, 36, 76, 24, 0x1a0a0a); dyn.rect(122, 36, 76, 24).stroke({ width: 2, color: 0xff3030, alpha: neon }); glyph(dyn, FIVE, 148, 40, 2, 0xff5050, neon);
      R(dyn, 132, 76, 56, 84, 0xe8c060, 0.1 + 0.04 * Math.sin(t * 2));
      if (v.waiting) { const b = Math.sin(t * 2) * 0.8; R(dyn, 212, 104 + b, 14, 14, 0x020305, 0.95); R(dyn, 205, 118 + b, 28, 40, 0x020305, 0.95); R(dyn, 196, 98 + b, 44, 6, 0x0a0a10, 0.95); }
      for (const d of drops) { d.y += 3 * dt; d.x -= 0.5 * dt; if (d.y > H) { d.y = 0; d.x = Math.random() * W; } dyn.rect(d.x, d.y, 1, 5); }
      dyn.fill({ color: 0x8fb0d0, alpha: 0.55 });
    } else if (room === 'locker') {
      const fl = v.anomaly > 20 && Math.sin(t * 37) * Math.sin(t * 11) > 0.9 - v.anomaly / 300 ? 0.45 : 0;
      R(dyn, 150, 0, 2, 12, 0x222222); R(dyn, 144, 12, 14, 6, 0xe8c060, 1 - fl); dyn.circle(151, 22, 22).fill({ color: 0xe8c060, alpha: 0.1 * (1 - fl) });
      for (let i = 0; i < v.parcels && i < 8; i++) { // ล็อกเกอร์ที่มีพัสดุ: ประตูแง้ม เห็นกล่องข้างใน
        const x = 10 + i * 30, y = 34, ghost = v.ghostParcel && i === v.parcels - 1;
        R(dyn, x + 2, y + 2, 23, 40, 0x0a0e12); R(dyn, x + 5, y + 20, 17, 18, ghost ? 0x4a6a7a : 0xa8783a); R(dyn, x + 5, y + 26, 17, 2, ghost ? 0x9fd0e8 : 0xd8b878);
        R(dyn, x + 25, y, 4, 44, 0x4a5a68, 1); // บานประตูที่เปิดออก
        if (ghost) { dyn.circle(x + 13, y + 30, 14 + Math.sin(t * 3) * 2).fill({ color: 0x9fd0e8, alpha: 0.12 }); const dy = (t * 20) % 26; R(dyn, x + 8, y + 40 + dy, 2, 3, 0x9fd0e8, 0.8 - dy / 40); }
      }
      if (v.anomaly >= 40) { const k = Math.sin(t * 9) > 0.92 ? 2 : 0; R(dyn, 10 + 5 * 30 + k, 82, 27, 44, 0x3a4854, 0.55); } // ล็อกเกอร์ที่สั่นเองเมื่อความผิดปกติสูง
      R(dyn, 258 + (Math.sin(t * 25) > 0.97 ? 1 : 0), 30, 3, 108, 0x000000, 0.25);
    } else {
      R(dyn, 40, 86, 130, 4, 0x8a5a30);
      dyn.circle(66, 76, 34 + Math.sin(t * 2) * 2).fill({ color: 0xffc860, alpha: 0.13 }); R(dyn, 62, 80, 8, 6, 0x222222); R(dyn, 60, 70, 12, 8, 0xe8c060, 0.9 + 0.1 * Math.sin(t * 5)); // โคมไฟตั้งโต๊ะ
      if (v.envelope > 0) { R(dyn, 100, 80, 18, 10, 0xb82828); R(dyn, 104, 82, 10, 1, 0xe8c0c0); }
      R(dyn, 60, 64, 30, 40, 0x24160c, 0.0); R(dyn, 54, 50, 40, 36, 0x4a2a1a); R(dyn, 54, 50, 40, 6, 0x5a3624);
      if (v.anomaly >= 50) { const a = 0.35 + 0.25 * Math.sin(t * 0.8); R(dyn, 66, 38, 14, 14, 0x020305, a); R(dyn, 60, 52, 26, 34, 0x020305, a); } // ใครบางคนนั่งอยู่บนเก้าอี้ (ห้องนี้ไม่มีกล้อง)
    }
    tint.clear(); R(tint, 0, 0, W, H, 0x000010, Math.min(0.85, (v.dark ? 0.6 : 0.1) + (room === 'front' ? 0 : 0.03)));
    if (v.thunder !== lastTh) { lastTh = v.thunder; flashT = 0.5; }
    flash.clear();
    if (flashT > 0) { flashT -= dt / 60; const a = flashT > 0.38 ? 0.7 : flashT > 0.28 ? 0.1 : flashT > 0.14 ? 0.5 : Math.max(0, flashT / 0.14) * 0.3; R(flash, 0, 0, W, H, 0xdde8ff, a * (room === 'front' ? 1 : 0.45)); }
  });
  return { set: (x: RoomView) => { v = x; }, destroy: () => { try { app.destroy(true, { children: true }); } catch { /* already destroyed */ } } };
}
export type RoomScene = Awaited<ReturnType<typeof createRoomScene>>;
