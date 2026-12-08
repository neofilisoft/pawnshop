import { describe, it, expect, beforeAll } from 'vitest';

// ตัวแทน WebAudio แบบจดบันทึก — ใช้ตรวจว่าเสียงฟ้าร้อง “ดังพอและมีย่านที่ลำโพงเล่นได้” จริง
const rec = { sources: 0, oscs: [] as number[], filters: [] as { type: string; f: number }[], peaks: [] as number[] };
class Param { value = 0; constructor(private onSet?: (v: number) => void) {} setValueAtTime(v: number) { this.onSet?.(v); return this; } linearRampToValueAtTime(v: number) { rec.peaks.push(v); return this; } exponentialRampToValueAtTime() { return this; } setTargetAtTime() { return this; } }
const node = <T extends object>(o: T) => Object.assign(o, { connect: <N>(n: N) => n });
class FakeCtx {
  sampleRate = 8000; currentTime = 0; state = 'running'; destination = {};
  resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
  createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
  createBufferSource() { rec.sources++; return node({ buffer: null as unknown, start() {}, stop() {} }); }
  createBiquadFilter() { const f = { type: '', Q: new Param(), frequency: new Param((v) => rec.filters.push({ type: f.type, f: v })) }; return node(f); }
  createGain() { return node({ gain: new Param((v) => { if (v > 0.01) rec.peaks.push(v); }) }); }
  createOscillator() { const o = { type: '', frequency: { set value(v: number) { rec.oscs.push(v); } }, start() {}, stop() {} }; return node(o); }
}
const reset = () => { rec.sources = 0; rec.oscs.length = 0; rec.filters.length = 0; rec.peaks.length = 0; };
let audio: typeof import('../../audio');
beforeAll(async () => { (globalThis as unknown as { AudioContext: unknown }).AudioContext = FakeCtx; audio = await import('../../audio'); });

describe('เสียงฟ้าร้อง/ฟ้าผ่า', () => {
  it('มีทั้งฟ้าผ่าแหลมคมและฟ้าร้องครืนย่านกลาง และดังพอ (เวอร์ชันเก่า: ย่านต่ำ ≤220Hz เบา)', () => {
    reset(); audio.setMuted(false); audio.thunder();
    expect(rec.sources).toBeGreaterThanOrEqual(4);
    expect(Math.max(...rec.peaks)).toBeGreaterThanOrEqual(0.4);
    const crack = rec.filters.filter((f) => f.type === 'bandpass' && f.f >= 2000); expect(crack).toHaveLength(1);
    expect(rec.filters.filter((f) => f.type === 'highpass' && f.f >= 5000)).toHaveLength(1);
    const rumble = rec.filters.filter((f) => f.type === 'lowpass'); expect(rumble.length).toBeGreaterThanOrEqual(2);
    expect(rumble.every((f) => f.f >= 500)).toBe(true); // ลำโพงเล็กเล่นต่ำกว่า ~150Hz ไม่ได้ จึงเริ่มที่ย่านกลางแล้วไหลลงต่ำ
    expect(rec.oscs.length).toBeGreaterThanOrEqual(2);
  });
  it('เสียงลมพัด: หวีดย่านกลาง 300–1100 Hz ค่อย ๆ ดังขึ้น ยาวหลายวินาที และดังพอได้ยิน', () => {
    reset(); audio.setMuted(false); audio.wind();
    expect(rec.sources).toBeGreaterThanOrEqual(3);
    const mid = rec.filters.filter((f) => f.type === 'bandpass'); expect(mid).toHaveLength(2);
    expect(mid.every((f) => f.f >= 300 && f.f <= 1100)).toBe(true);
    expect(Math.max(...rec.peaks)).toBeGreaterThanOrEqual(0.25);
  });
  it('ปิดเสียงแล้วลมไม่ดังด้วย', () => { reset(); audio.setMuted(true); audio.wind(); audio.setMuted(false); expect(rec.sources + rec.filters.length).toBe(0); });
  it('ปิดเสียง (mute) แล้วไม่สร้างเสียงใด ๆ', () => {
    reset(); audio.setMuted(true); audio.thunder(); audio.setMuted(false);
    expect(rec.sources + rec.oscs.length + rec.filters.length).toBe(0);
  });
});
