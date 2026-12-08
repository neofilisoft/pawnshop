import 'pixi.js/unsafe-eval';
import { Application, Graphics } from 'pixi.js';
import type { Look, Own } from './game/types';
import { COAT, HAIR, SKIN } from './game/data';

export interface SceneView { look: Look | null; reflection: boolean; anomaly: number; haunt: boolean; scareOk: boolean; thunder: number; courier: { ghost: boolean } | null; lingers: boolean; dark: boolean; owners: Own[] | null; knock: number }
const W = 320, H = 180;

function person(g: Graphics, x: number, y: number, l: Look, s = 1, a = 1) {
  const R = (dx: number, dy: number, w: number, h: number, c: number) => { g.rect(x + dx * s, y + dy * s, w * s, h * s).fill({ color: c, alpha: a }); };
  R(-11, 14, 22, 40, COAT[l.coat]); R(-15, 16, 4, 28, COAT[l.coat]); R(11, 16, 4, 28, COAT[l.coat]);
  R(-15, 42, 4, 4, SKIN[l.skin]); R(11, 42, 4, 4, SKIN[l.skin]); R(-7, 0, 14, 14, SKIN[l.skin]);
  if (l.style !== 2) { R(-7, -2, 14, 5, HAIR[l.hair]); if (l.style === 1) { R(-8, 2, 3, 14, HAIR[l.hair]); R(5, 2, 3, 14, HAIR[l.hair]); } }
  R(-4, 6, 2, 2, 0x111111); R(2, 6, 2, 2, 0x111111);
}
function owner(g: Graphics, x: number, o: Own) {
  person(g, x, 56, { skin: 1, hair: 2, coat: 6, style: 0 });
  g.rect(o.ring === 'L' ? x + 11 : x - 15, 98, 4, 2).fill(0xd8dce8); // แหวนเงิน
  g.rect(o.ring === 'L' ? x - 16 : x + 12, 100, 3, 8).fill(o.key === 'brass' ? 0xc8962c : 0xc0c4d0); // กุญแจ
}

/** พนักงานส่งพัสดุ: เครื่องแบบแดง หมวกแดงปีกเหลือง ถือกล่อง */
function courierFig(g: Graphics, x: number, y: number, s = 1, a = 1) {
  const R = (dx: number, dy: number, w: number, h: number, c: number) => { g.rect(x + dx * s, y + dy * s, w * s, h * s).fill({ color: c, alpha: a }); };
  R(-11, 14, 22, 40, 0xc42626); R(-15, 16, 4, 28, 0xc42626); R(11, 16, 4, 28, 0xc42626); R(-11, 30, 22, 3, 0xe8e8e8);
  R(-7, 0, 14, 14, 0xd9a679); R(-7, -5, 14, 7, 0xc42626); R(-9, 1, 18, 2, 0xf0c828); R(-4, 6, 2, 2, 0x111111); R(2, 6, 2, 2, 0x111111);
  R(-9, 34, 18, 14, 0xa8783a); R(-9, 40, 18, 2, 0xd8b878); R(-1, 34, 2, 14, 0xd8b878);
}
export async function createScene(host: HTMLElement, opts: { onScare?: () => void } = {}) {
  const app = new Application();
  await app.init({ width: W, height: H, background: 0x0d1220, antialias: false, roundPixels: true, resolution: 1 });
  const cv = app.canvas;
  cv.style.cssText = 'width:100%;height:auto;image-rendering:pixelated;display:block';
  host.appendChild(cv);

  const bg = new Graphics(), rain = new Graphics(), act = new Graphics(), fg = new Graphics(), lamp = new Graphics(), ov = new Graphics();
  const flash = new Graphics();
  app.stage.addChild(bg, rain, act, fg, lamp, ov, flash);
  // ผนัง พื้น หน้าต่าง
  bg.rect(0, 0, W, 140).fill(0x1a2236).rect(0, 140, W, 40).fill(0x2a1d14);
  bg.rect(12, 18, 70, 72).fill(0x3a2a1c).rect(15, 21, 64, 66).fill(0x0a1326);
  bg.rect(60, 40, 3, 47).fill(0x444455).circle(61, 38, 6).fill({ color: 0xe8a040, alpha: 0.8 });
  // ชั้นวางของหลังร้าน
  const boxes = [0xa85a3a, 0x6a7a8a, 0xc8a040, 0x4a6a5a, 0x8a4a6a];
  for (let i = 0; i < 3; i++) {
    bg.rect(98, 50 + i * 26, 104, 3).fill(0x4a3320);
    for (let j = 0; j < 6; j++) bg.rect(102 + j * 16, 36 + i * 26 + (j % 2) * 4, 11, 14 - (j % 2) * 4).fill(boxes[(i + j) % boxes.length]);
  }
  // นาฬิกาผนัง + กระจก
  bg.rect(206, 10, 20, 20).fill(0xd8c8a0).rect(215, 13, 2, 8).fill(0x222222).rect(215, 19, 6, 2).fill(0x222222);
  bg.rect(233, 20, 72, 94).fill(0x6a5a3a).rect(236, 23, 66, 88).fill(0x2a3a4a).rect(240, 27, 6, 60).fill({ color: 0xffffff, alpha: 0.08 });
  // เคาน์เตอร์ (ด้านหน้า)
  fg.rect(0, 118, W, 62).fill(0x4a2f1a).rect(0, 118, W, 5).fill(0x6a4426).rect(0, 150, W, 2).fill(0x2a1a0e);

  const drops = Array.from({ length: 50 }, () => ({ x: 15 + Math.random() * 64, y: 21 + Math.random() * 66 }));
  let view: SceneView = { look: null, reflection: true, anomaly: 0, haunt: false, scareOk: false, thunder: 0, courier: null, lingers: false, dark: false, owners: null, knock: 0 };
  let t = 0, cx = -20, lastK = 0, shake = 0;

  let lastTh = 0, flashT = 0, refA = 0;
  let shOn = false, shLeft = 6, shTarget = 0, sha = 0;
  let epNext = 12 + Math.random() * 18, ep = 0, scareOn = false, warped = false, scareT = 0;
  app.ticker.add((tk) => {
    const dt = tk.deltaTime; t += dt / 60;
    const v = view;
    rain.clear();
    for (const d of drops) { d.y += 2.5 * dt; if (d.y > 86) { d.y = 21; d.x = 15 + Math.random() * 64; } rain.rect(d.x, d.y, 1, 4); }
    rain.fill(0x7fa0c0);

    act.clear();
    // ร่างหลังเคาน์เตอร์: โผล่/หายเป็นช่วง ๆ แต่ถ้าคืนนี้ผู้เล่นละเมิดกฎ จะค้างอยู่จนจบคืน
    if (!v.haunt) { shTarget = 0; shOn = false; shLeft = 4 + Math.random() * 8; }
    else if (v.lingers) { shOn = true; shTarget = 1; }
    else { shLeft -= dt / 60; if (shLeft <= 0) { shOn = !shOn; shLeft = shOn ? 6 + Math.random() * 10 : 12 + Math.random() * 22; } shTarget = shOn ? 1 : 0; }
    sha += (shTarget - sha) * 0.04 * dt;
    if (sha > 0.02) {
      const al = 0.75 * sha, sx = Math.sin(t * 0.7) * 1.5;
      act.rect(40 + sx, 70, 16, 16).fill({ color: 0x04040a, alpha: al }).rect(34 + sx, 86, 28, 40).fill({ color: 0x04040a, alpha: al });
      if (v.anomaly >= 75 && sha > 0.5) act.rect(44 + sx, 76, 2, 2).fill(0xffffff).rect(50 + sx, 76, 2, 2).fill(0xffffff);
    }
    if (v.owners) { owner(act, 110, v.owners[0]); owner(act, 200, v.owners[1]); cx = -20; }
    else if (v.courier) { cx += (150 - cx) * 0.12 * dt; courierFig(act, cx, 58); }
    else if (v.look) { cx += (150 - cx) * 0.12 * dt; person(act, cx, 58, v.look); }
    else cx = -20;
    // กระจกหลังเคาน์เตอร์: พนักงานเสมอ ลูกค้าเฉพาะที่มีเงา
    act.rect(247, 54, 10, 10).fill(0x0c0c14).rect(241, 64, 22, 30).fill(0x0c0c14);
    // เงาในกระจก: จางเข้า/จางออก (เงาปลอมจะจางหายเมื่อตรวจกระจกหรือฟ้าแลบ); พนักงานส่งพัสดุที่เป็นของจริงมีเงา
    const wantRef = v.owners ? 0 : v.courier ? (v.courier.ghost ? 0 : 0.7) : v.look && v.reflection ? 0.7 : 0;
    refA += (wantRef - refA) * 0.3 * dt;
    if (refA > 0.02 && !v.owners) { if (v.courier) courierFig(act, 285, 38, 0.55, refA); else if (v.look) person(act, 285, 38, v.look, 0.55, refA); }

    // ไฟกะพริบเป็นช่วง ๆ ช่วงละ 1 วินาที — 25% ของครั้ง เงาดำวาร์ปมาที่เคาน์เตอร์ (มีเสียงฟุ้บ) แล้วหายไปเองเมื่อไฟหยุดกะพริบ
    const sec = dt / 60;
    if (v.scareOk) {
      if (ep > 0) { ep -= sec; if (scareOn) scareT += sec; if (ep <= 0) { scareOn = false; warped = false; } }
      else { epNext -= sec; if (epNext <= 0) { ep = 1; epNext = Math.max(10, 38 - v.anomaly / 4 + Math.random() * 14); scareOn = Math.random() < 0.25; warped = false; scareT = 0; } }
    } else { ep = 0; scareOn = false; warped = false; }
    if (scareOn && scareT >= 0.15) {
      if (!warped) { warped = true; opts.onScare?.(); }
      const p = Math.min(1, (scareT - 0.15) / 0.12), x = -40 + 190 * p + (p >= 1 ? (Math.random() - 0.5) * 4 : 0), a = ep < 0.12 ? ep / 0.12 : 0.96;
      act.rect(x - 10, 44, 20, 20).fill({ color: 0x000000, alpha: a }).rect(x - 20, 64, 40, 64).fill({ color: 0x000000, alpha: a });
      act.rect(x - 6, 52, 3, 3).fill({ color: 0xffffff, alpha: a }).rect(x + 3, 52, 3, 3).fill({ color: 0xffffff, alpha: a });
    }
    let fl = v.anomaly > 15 && Math.sin(t * 41) * Math.sin(t * 13) > 0.92 - v.anomaly / 250 ? 0.4 : 0;
    if (ep > 0 && Math.sin(t * 70) > 0) fl = Math.max(fl, 0.7);
    lamp.clear().rect(158, 0, 2, 14).fill(0x222222).rect(150, 14, 18, 6).fill({ color: 0xe8c060, alpha: 1 - fl });
    ov.clear().rect(0, 0, W, H).fill({ color: 0x000010, alpha: Math.min(0.85, (v.dark ? 0.65 : 0.12) + fl) });
    // ฟ้าแลบ: แวบสองครั้งสั้น ๆ (เสียงฟ้าร้องตามมาจากฝั่ง UI)
    if (v.thunder !== lastTh) { lastTh = v.thunder; flashT = 0.5; }
    flash.clear();
    if (flashT > 0) {
      flashT -= dt / 60;
      const a = flashT > 0.38 ? 0.75 : flashT > 0.28 ? 0.1 : flashT > 0.14 ? 0.55 : Math.max(0, flashT / 0.14) * 0.3;
      flash.rect(0, 0, W, H).fill({ color: 0xdde8ff, alpha: a }).rect(15, 21, 64, 66).fill({ color: 0xffffff, alpha: a * 0.7 });
    }

    if (v.knock !== lastK) { lastK = v.knock; shake = 8; }
    if (shake > 0) { shake -= dt; app.stage.position.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4); } else app.stage.position.set(0, 0);
  });
  return { set: (v: SceneView) => { view = v; }, destroy: () => { try { app.destroy(true, { children: true }); } catch { /* already destroyed */ } } };
}
export type Scene = Awaited<ReturnType<typeof createScene>>;
