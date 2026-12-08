import { describe, expect, it, beforeEach } from 'vitest';
import { hitTest, spriteBox } from './pick';
import { SaveStore } from './saves';

describe('hitTest / spriteBox', () => {
  it('picks the nearest overlapping sprite', () => {
    const far = { ...spriteBox(100, 200, 100, 0.5), depth: 9, ref: 'far' }, near = { ...spriteBox(100, 200, 100, 0.5), depth: 2, ref: 'near' };
    expect(hitTest([far, near], 100, 150)).toBe('near');
    expect(hitTest([near, far], 100, 150)).toBe('near');
  });
  it('misses outside every box', () => { expect(hitTest([{ ...spriteBox(100, 200, 100, 0.5), depth: 1, ref: 'a' }], 300, 150)).toBeNull(); });
  it('gives tiny sprites a minimum hit size', () => { const b = spriteBox(50, 50, 48, 1); expect(b.w).toBeGreaterThanOrEqual(22); expect(b.h).toBeGreaterThanOrEqual(22); });
});

describe('SaveStore', () => {
  const mem = new Map<string, string>();
  beforeEach(() => {
    mem.clear();
    (globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
  });
  it('round-trips data with label', () => {
    const s = new SaveStore('t.a'); s.write('1', { n: 3 }, 'night 3');
    expect(s.read<{ n: number }>('1')?.data.n).toBe(3); expect(s.read('1')?.label).toBe('night 3'); expect(s.list()).toEqual(['1']);
  });
  it('rejects a corrupted record', () => {
    const s = new SaveStore('t.b'); s.write('1', { n: 3 });
    mem.set('t.b.1', mem.get('t.b.1')!.replace('3', '4'));
    expect(s.read('1')).toBeNull();
  });
  it('falls back to memory when storage throws', () => {
    (globalThis as any).localStorage = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); }, key() { return null; }, length: 0 };
    const s = new SaveStore('t.d'); expect(s.write('1', { n: 5 })).toBe(false); expect(s.read<{ n: number }>('1')?.data.n).toBe(5);
  });
  it('remove empties the slot, empty slot reads null', () => {
    const s = new SaveStore('t.c'); s.write('1', 1); s.remove('1'); expect(s.read('1')).toBeNull();
  });
});
