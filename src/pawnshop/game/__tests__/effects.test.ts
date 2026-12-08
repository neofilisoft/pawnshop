import { describe, it, expect } from 'vitest';
import { THUNDER_CHANCE, rollThunder } from '../../effects';
import { ENDING_SCENES, ENDING_ORDER } from '../../i18n';
import { hasThai } from '../en';
import { makeRng } from '../rng';

describe('ฟ้าร้อง 15%', () => {
  it('ค่าคงที่ 15% และเงื่อนไขขอบถูกต้อง', () => {
    expect(THUNDER_CHANCE).toBe(0.15);
    expect(rollThunder(0)).toBe(true); expect(rollThunder(0.1499)).toBe(true);
    expect(rollThunder(0.15)).toBe(false); expect(rollThunder(0.9999)).toBe(false);
  });
  it('สุ่มจริงได้ใกล้ 15% (ตัวอย่าง 20,000 ครั้ง)', () => {
    const r = makeRng(2026); let hit = 0;
    for (let i = 0; i < 20000; i++) if (rollThunder(r.next())) hit++;
    expect(hit / 20000).toBeGreaterThan(0.14); expect(hit / 20000).toBeLessThan(0.16);
  });
});

describe('บทคัตซีนฉากจบ', () => {
  it('ทุกฉากจบมีบท ≥ 4 บรรทัด ภาษาไทยมีไทย ภาษาอังกฤษไม่มีไทย และผู้พูดถูกต้อง', () => {
    expect(ENDING_ORDER).toHaveLength(5);
    for (const id of ENDING_ORDER) {
      const lines = ENDING_SCENES[id];
      expect(lines.length).toBeGreaterThanOrEqual(4);
      for (const l of lines) { expect(['tiwa', 'thana', 'narr']).toContain(l.who); expect(hasThai(l.th)).toBe(true); expect(hasThai(l.en)).toBe(false); expect(l.en.trim().length).toBeGreaterThan(5); }
    }
  });
  it('ฉากที่ทิวาพูด (good/secret) มีทิวาในบท ส่วน bad/madness/normal ไม่มีทิวาพูด', () => {
    for (const id of ['good', 'secret'] as const) expect(ENDING_SCENES[id].some((l) => l.who === 'tiwa')).toBe(true);
    for (const id of ['bad', 'madness', 'normal'] as const) expect(ENDING_SCENES[id].some((l) => l.who === 'tiwa')).toBe(false);
  });
});
