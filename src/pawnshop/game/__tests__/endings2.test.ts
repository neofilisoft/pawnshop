import { describe, expect, it } from 'vitest';
import { decideEnding, newGame } from '../engine';
import type { GameState } from '../types';

const base = (): GameState => ({ ...newGame(1), phase: 'closing', night: 7 });
const viol = (l: number) => ({ level: l, rule: 1, night: 1, text: 'x' }) as never;
describe('เงื่อนไขฉากจบ: Good ง่ายกว่า Secret', () => {
  it('พลาดระดับ 2 หนึ่งครั้ง ยังได้ Good แต่ไม่ได้ Secret', () => {
    const g = base(); g.violations = [viol(2)]; g.sanity = 70;
    expect(decideEnding(g)).toBe('good');
    g.flags = { ...g.flags, offerAccepted: true }; expect(decideEnding(g)).toBe('good');
  });
  it('สะอาดและรับข้อเสนอ ได้ Secret; สติต่ำกว่า 60 ได้ Good แทน', () => {
    const g = base(); g.flags = { ...g.flags, offerAccepted: true };
    expect(decideEnding(g)).toBe('secret'); g.sanity = 50; expect(decideEnding(g)).toBe('good');
  });
  it('ละเมิดระดับ 2 สองครั้งเป็น normal', () => { const g = base(); g.violations = [viol(2), viol(2)]; expect(decideEnding(g)).toBe('normal'); });
});
