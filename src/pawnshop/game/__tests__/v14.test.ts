import { describe, it, expect } from 'vitest';
import appSrc from '../../App.tsx?raw';
import { CUTSCENE_CHANCE, CUTSCENE_IDS, pickCutscene } from '../cutscenes';
import { ackCutscene, nextNight, newGame, prepAction } from '../engine';
import { makeRng } from '../rng';
import { rollWeather, THUNDER_CHANCE, WIND_CHANCE } from '../../effects';
import { VIGNETTES } from '../../i18n';
import { hasThai, trEn, trLine } from '../en';
import type { GameState } from '../types';
import { closeGo, prepGo } from './helpers';

describe('1.4 ฟ้าแลบ/ฟ้าร้อง 15% และลมพัด 10% (สุ่มครั้งเดียวต่อลูกค้า)', () => {
  it('ค่าคงที่และขอบเขต', () => {
    expect([THUNDER_CHANCE, WIND_CHANCE]).toEqual([0.15, 0.1]);
    expect(rollWeather(() => 0.149)).toEqual({ thunder: true, wind: false });
    expect(rollWeather(() => 0.0999)).toEqual({ thunder: true, wind: true });
    expect(rollWeather(() => 0.15)).toEqual({ thunder: false, wind: false });
  });
  it('สัดส่วนจริง ≈15% / ≈10% และสุ่มแยกกัน (ฟ้าแลบพร้อมลม ≈1.5%)', () => {
    const r = makeRng(14); let th = 0, wi = 0, both = 0; const N = 40000;
    for (let i = 0; i < N; i++) { const w = rollWeather(r.next); if (w.thunder) th++; if (w.wind) wi++; if (w.thunder && w.wind) both++; }
    expect(th / N).toBeGreaterThan(0.14); expect(th / N).toBeLessThan(0.16);
    expect(wi / N).toBeGreaterThan(0.09); expect(wi / N).toBeLessThan(0.11);
    expect(both / N).toBeGreaterThan(0.011); expect(both / N).toBeLessThan(0.019);
  });
  it('ในโค้ด UI มีการสุ่มสภาพอากาศแค่ที่เดียว (ไม่มีทางที่ฟ้าแลบจะเกิดจากการสุ่มอื่น)', () => {
    expect(appSrc.match(/rollWeather\(/g)).toHaveLength(1);
    expect(appSrc.match(/setThunder\(/g)).toHaveLength(1);
    expect(appSrc.match(/thunderSfx/g)?.length).toBe(2); // import + ใช้งานคู่กับ setThunder
  });
});

describe('1.4 ปุ่มตัวเลือกต้องไม่มีสีเขียว/แดงที่บอกใบ้คำตอบ', () => {
  const block = (from: string, to: string) => { const a = appSrc.indexOf(from), b = appSrc.indexOf(to, a); expect(a).toBeGreaterThan(-1); expect(b).toBeGreaterThan(a); return appSrc.slice(a, b); };
  const hasHint = (s: string) => /className="(good|danger)"|'good' : 'danger'/.test(s);
  it('พัสดุ เสียงเคาะ เจ้าของร้านสองคน กล่องชื่อพนักงาน ข้อเสนอ ไม่มีสีบอกใบ้', () => {
    expect(hasHint(block("{ev?.type === 'courier' && (", "{ev?.type === 'staffItem' && ("))).toBe(false);
    expect(hasHint(block("function KnockEv(", "function OwnersEv("))).toBe(false);
    expect(hasHint(block("function OwnersEv(", "export default function App("))).toBe(false);
    expect(hasHint(block("{ev?.type === 'staffItem' && (", "{ev?.type === 'offer' && ("))).toBe(false);
  });
  it('เตรียมกะ (เปิดร้าน/เปิดประตู) ปิดร้าน (ออก/ดูต่อ) และปุ่มต้องห้ามในหน้าต่างตรวจ ไม่มีสีบอกใบ้', () => {
    expect(hasHint(block("<h2>{tr('เตรียมร้านก่อนเปิด'", "{lastLog}"))).toBe(false);
    expect(hasHint(block("<h2>{tr('05:00 น. — ปิดร้าน'", "{lastLog}"))).toBe(false);
    expect(hasHint(block("const itm = modal === 'item'", "const stm = modal === 'store'"))).toBe(false);
    expect(hasHint(block("const stm = modal === 'store'", "const lgm = modal === 'log'"))).toBe(false);
  });
});

describe('1.4 คัตซีนสุ่มต้นคืน (30%, 4 แบบ, ไม่ซ้ำ)', () => {
  it('มี 4 แบบ และทุกแบบมีบท 2 ภาษาครบ (อังกฤษไม่มีไทย)', () => {
    expect(CUTSCENE_IDS).toHaveLength(4); expect(CUTSCENE_CHANCE).toBe(0.3);
    expect(Object.keys(VIGNETTES).sort()).toEqual([...CUTSCENE_IDS].sort());
    for (const id of CUTSCENE_IDS) {
      const v = VIGNETTES[id]; expect(v.lines.length).toBeGreaterThanOrEqual(3);
      expect(hasThai(v.title.th)).toBe(true); expect(hasThai(v.title.en)).toBe(false);
      for (const l of v.lines) { expect(['thana', 'narr']).toContain(l.who); expect(hasThai(l.th)).toBe(true); expect(hasThai(l.en)).toBe(false); }
    }
  });
  it('pickCutscene: โอกาส ≈30% ไม่ซ้ำที่เคยดู/ที่ค้างอยู่ และไม่แตะตัวสุ่มเมื่อดูครบแล้ว', () => {
    const r = makeRng(77); let hit = 0; const N = 30000;
    for (let i = 0; i < N; i++) if (pickCutscene(r, [], null)) hit++;
    expect(hit / N).toBeGreaterThan(0.28); expect(hit / N).toBeLessThan(0.32);
    for (let i = 0; i < 2000; i++) { const p = pickCutscene(r, ['cat', 'clock'], null); expect(p === null || p === 'message' || p === 'photo').toBe(true); }
    expect(pickCutscene(r, [], 'cat')).toBeNull();
    const a = makeRng(5), b = makeRng(5); expect(pickCutscene(a, [...CUTSCENE_IDS], null)).toBeNull(); expect(a.state()).toBe(b.state());
  });
  const play = (seed: number) => { // เล่นหลายคืน: ดูคัตซีนทุกครั้งที่ขึ้น
    let g: GameState = newGame(seed); const seen: string[] = []; let nights = 0, withScene = 0;
    for (let n = 0; n < 7; n++) {
      nights++;
      if (g.cutscene) { withScene++; seen.push(g.cutscene); g = ackCutscene(g); }
      g = structuredClone(g); g.phase = 'summary'; g = nextNight(g);
    }
    return { seen, nights, withScene, g };
  };
  it('7 คืน × 300 เกม: ไม่เคยซ้ำ ไม่เกิน 4 แบบ และเลื่อนเข้าเกมจริง', () => {
    let any = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { seen, g } = play(seed);
      expect(new Set(seen).size).toBe(seen.length); expect(seen.length).toBeLessThanOrEqual(4);
      expect(g.cutscenesSeen ?? []).toEqual(seen); any += seen.length;
    }
    expect(any).toBeGreaterThan(300 * 7 * 0.2); // ส่วนใหญ่ได้เจอ (คาดราว 30% ต่อคืน ลดลงเมื่อเจอไปแล้ว)
  });
  it('คืนที่ยังไม่ได้ดูค้างอยู่ จะไม่สุ่มซ้อน และ ack เมื่อไม่มีอะไรค้างไม่ทำอะไร', () => {
    let g: GameState = structuredClone(newGame(3)); g.cutscene = 'cat';
    for (let i = 0; i < 20; i++) { g = structuredClone(g); g.phase = 'summary'; g = nextNight(g); expect(g.cutscene).toBe('cat'); }
    expect(ackCutscene(g).cutscenesSeen).toEqual(['cat']);
    const none = structuredClone(newGame(2)); none.cutscene = null; expect(ackCutscene(none).cutscenesSeen).toBeUndefined();
  });
  it('บันทึกเหตุการณ์ของคัตซีนแปลเป็นอังกฤษครบ', () => {
    for (const id of CUTSCENE_IDS) { let g: GameState = structuredClone(newGame(1)); g.cutscene = id; g = ackCutscene(g); const l = g.log.at(-1)!; expect(l).toContain('เหตุการณ์ก่อนเปิดร้าน'); expect(hasThai(trLine(l))).toBe(false); expect(hasThai(trEn('เหตุการณ์ก่อนเปิดร้าน: แมวดำบนเคาน์เตอร์'))).toBe(false); }
  });
  it('ชนิดคัตซีนทุกอันเข้า prepAction ปกติ (ไม่บล็อกเกม)', () => {
    let g: GameState = structuredClone(newGame(4)); g.cutscene = 'photo'; g = prepGo(g, 'lock'); expect(g.prep.lock).toBe(true);
  });
});
