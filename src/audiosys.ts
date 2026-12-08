import type { V3 } from './math';
import type { GameObject } from './scene';

/**
 * NoTi audio: Web Audio with three buses (sfx / music / amb) under one master, procedural sound recipes (no asset files),
 * distance + pan for a fixed-angle camera computed by hand (no HRTF), a voice cap that drops the oldest voice,
 * and a gesture unlock. Sounds are mono Float32 recipes rendered once into AudioBuffers and cached.
 */
export type BusName = 'sfx' | 'music' | 'amb';
export type Recipe = (sr: number, rnd: () => number) => Float32Array;
export interface SoundDef { gen: Recipe; vol: number; loop: boolean; bus: BusName }
export interface PlayOpts { vol?: number; pitch?: number; loop?: boolean; bus?: BusName; pos?: V3; ref?: number; fade?: number }
export interface Voice { stop(fade?: number): void; set(vol?: number, pan?: number, pitch?: number): void; readonly alive: boolean }

const sounds = new Map<string, SoundDef>();
/** Register or replace a sound recipe. Games add their own with this. */
export function registerSound(name: string, gen: Recipe, o: Partial<Omit<SoundDef, 'gen'>> = {}) { sounds.set(name, { gen, vol: o.vol ?? 1, loop: o.loop ?? false, bus: o.bus ?? 'sfx' }); }
export const soundNames = () => [...sounds.keys()];

/* ---------- recipe helpers ---------- */
const TAU = Math.PI * 2;
const lp = (a: Float32Array, k: number) => { let y = 0; for (let i = 0; i < a.length; i++) { y += (a[i] - y) * k; a[i] = y; } return a; };
const hp = (a: Float32Array, k: number) => { let y = 0; for (let i = 0; i < a.length; i++) { y += (a[i] - y) * k; a[i] -= y; } return a; };
const env = (a: Float32Array, atk: number, dec: number, sr: number) => { for (let i = 0; i < a.length; i++) { const t = i / sr; a[i] *= Math.min(1, t / Math.max(1e-4, atk)) * Math.exp(-t / dec); } return a; };
const noise = (n: number, rnd: () => number) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = rnd() * 2 - 1; return a; };
const mixIn = (dst: Float32Array, src: Float32Array, g = 1, at = 0) => { for (let i = 0; i < src.length && i + at < dst.length; i++) dst[i + at] += src[i] * g; return dst; };
const sine = (n: number, f: number, sr: number, g = 1, ph = 0) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.sin(TAU * f * i / sr + ph) * g; return a; };
/** Make a noise loop seamless by cross-fading its tail into its head. */
const seam = (a: Float32Array, sr: number) => { const x = Math.min(a.length >> 2, Math.floor(sr * 0.3)); for (let i = 0; i < x; i++) { const w = i / x; a[i] = a[i] * w + a[a.length - x + i] * (1 - w); } return a.subarray(0, a.length - x); };
const norm = (a: Float32Array, peak = 0.9) => { let m = 1e-6; for (const v of a) m = Math.max(m, Math.abs(v)); const k = peak / m; for (let i = 0; i < a.length; i++) a[i] *= k; return a; };

registerSound('step', (sr, r) => { const n = (sr * 0.14) | 0, a = lp(noise(n, r), 0.12); mixIn(a, sine(n, 70, sr, 0.8)); return norm(env(a, 0.004, 0.035, sr), 0.8); }, { vol: 0.35 });
registerSound('step2', (sr, r) => { const n = (sr * 0.12) | 0, a = lp(noise(n, r), 0.2); mixIn(a, sine(n, 95, sr, 0.5)); return norm(env(a, 0.003, 0.03, sr), 0.7); }, { vol: 0.3 });
registerSound('knock', (sr, r) => { const n = (sr * 0.32) | 0, a = lp(noise(n, r), 0.05); mixIn(a, sine(n, 88, sr, 1.2)); mixIn(a, sine(n, 176, sr, 0.4)); return norm(env(a, 0.002, 0.07, sr)); }, { vol: 0.9 });
registerSound('door', (sr, r) => { const n = (sr * 0.5) | 0, a = lp(noise(n, r), 0.04); mixIn(a, sine(n, 55, sr, 1)); return norm(env(a, 0.004, 0.11, sr)); }, { vol: 0.7 });
registerSound('creak', (sr, r) => { const n = (sr * 1.2) | 0, a = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / n, f = 180 + 220 * t + 40 * Math.sin(t * 30); ph += TAU * f / sr; a[i] = (Math.sin(ph) + 0.5 * Math.sin(ph * 2.01)) * Math.sin(Math.PI * t) * (0.7 + 0.3 * (r() * 2 - 1)); } return norm(lp(a, 0.35), 0.5); }, { vol: 0.5 });
registerSound('whoosh', (sr, r) => { const n = (sr * 0.7) | 0, a = noise(n, r); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.03 + 0.4 * Math.sin(Math.PI * t) ** 2; y += (a[i] - y) * k; a[i] = y * Math.sin(Math.PI * t); } return norm(a, 0.7); }, { vol: 0.6 });
registerSound('thunder', (sr, r) => {
  const n = (sr * 4.2) | 0, a = lp(lp(noise(n, r), 0.02), 0.03);
  for (let i = 0; i < n; i++) { const t = i / sr; a[i] *= (Math.exp(-t / 1.1) * (0.6 + 0.4 * Math.sin(t * 9)) + 0.5 * Math.exp(-Math.pow(t - 0.9, 2) * 6)) * Math.min(1, t / 0.03); }
  return norm(a, 0.95);
}, { vol: 1, bus: 'amb' });
registerSound('wind', (sr, r) => { const n = (sr * 6) | 0, a = noise(n, r); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.015 + 0.02 * (0.5 + 0.5 * Math.sin(TAU * 2 * t)); y += (a[i] - y) * k; a[i] = y * (0.55 + 0.45 * Math.sin(TAU * 3 * t + 1)); } return norm(seam(a, sr), 0.5); }, { vol: 0.5, loop: true, bus: 'amb' });
registerSound('rain', (sr, r) => { const n = (sr * 4) | 0, a = hp(lp(noise(n, r), 0.5), 0.03); for (let i = 0; i < n; i++) a[i] *= 0.6 + 0.4 * Math.sin(i / sr * 5.3); return norm(seam(a, sr), 0.4); }, { vol: 0.45, loop: true, bus: 'amb' });
registerSound('hum', (sr) => { const n = sr * 2, a = new Float32Array(n); for (const [f, g] of [[100, 1], [200, 0.5], [300, 0.28], [400, 0.12]]) mixIn(a, sine(n, f, sr, g)); return norm(a, 0.35); }, { vol: 0.5, loop: true });
registerSound('drip', (sr) => { const n = (sr * 0.25) | 0, a = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += TAU * (1400 + 2600 * Math.exp(-t * 40)) / sr; a[i] = Math.sin(ph) * Math.exp(-t * 28); } return norm(a, 0.6); }, { vol: 0.5 });
registerSound('tick', (sr, r) => { const n = (sr * 0.05) | 0; return norm(env(hp(noise(n, r), 0.2), 0.001, 0.008, sr), 0.6); }, { vol: 0.4 });
registerSound('chime', (sr) => { const n = (sr * 1.6) | 0, a = new Float32Array(n); for (const [f, g] of [[1046, 1], [1568, 0.5], [2093, 0.2]]) mixIn(a, sine(n, f, sr, g)); return norm(env(a, 0.002, 0.45, sr), 0.6); }, { vol: 0.5 });
registerSound('phone', (sr) => { const n = (sr * 0.9) | 0, a = new Float32Array(n); for (let k = 0; k < 2; k++) { const at = (k * 0.42 * sr) | 0, m = (sr * 0.32) | 0; mixIn(a, env(sine(m, 880, sr), 0.004, 0.5, sr), 0.6, at); mixIn(a, env(sine(m, 660, sr), 0.004, 0.5, sr), 0.4, at); } return norm(a, 0.5); }, { vol: 0.5 });
registerSound('whisper', (sr, r) => { const n = (sr * 1.6) | 0, a = noise(n, r); let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (a[i] - y) * 0.35; z += (y - z) * 0.5; a[i] = (y - z) * Math.sin(Math.PI * t) * (0.5 + 0.5 * Math.sin(TAU * 7 * t)); } return norm(a, 0.5); }, { vol: 0.7 });
registerSound('thud', (sr, r) => { const n = (sr * 0.3) | 0, a = lp(noise(n, r), 0.04); mixIn(a, sine(n, 60, sr, 1.2)); return norm(env(a, 0.003, 0.06, sr)); }, { vol: 0.8 });
registerSound('drone', (sr) => {
  const n = sr * 12, a = new Float32Array(n); // 12 s, every partial an integer number of cycles so the loop is seamless
  for (const [f, g] of [[55, 1], [82.5, 0.55], [110, 0.4], [165, 0.2], [58.25, 0.35]]) { const cyc = Math.round(f * 12), ff = cyc / 12; for (let i = 0; i < n; i++) a[i] += Math.sin(TAU * ff * i / sr) * g * (0.75 + 0.25 * Math.sin(TAU * i / n * 2 + f)); }
  return norm(a, 0.3);
}, { vol: 0.55, loop: true, bus: 'music' });
registerSound('drone_tense', (sr) => {
  const n = sr * 12, a = new Float32Array(n);
  for (const [f, g] of [[55, 1], [58.25, 0.8], [77.75, 0.5], [116.5, 0.35], [233, 0.15]]) { const cyc = Math.round(f * 12), ff = cyc / 12; for (let i = 0; i < n; i++) a[i] += Math.sin(TAU * ff * i / sr) * g * (0.6 + 0.4 * Math.sin(TAU * i / n * 3 + f)); }
  return norm(a, 0.32);
}, { vol: 0.6, loop: true, bus: 'music' });

/* ---------- the system ---------- */
const MAX_VOICES = 24;
interface Live { src: AudioBufferSourceNode; g: GainNode; pan: StereoPannerNode; base: number; bus: BusName; done: boolean }

export class AudioSys {
  ctx: AudioContext | null = null; master!: GainNode; buses = {} as Record<BusName, GainNode>;
  vol: Record<'master' | BusName, number> = { master: 1, sfx: 1, music: 0.8, amb: 1 }; muted = false;
  listener: V3 = [0, 0, 0]; yaw = 0; private voices: Live[] = []; private cache = new Map<string, AudioBuffer>(); private musicVoice: Voice | null = null; private musicName = ''; private srcVoices = new Map<GameObject, { v: Voice; name: string }>();
  ref = 6;

  private init() {
    if (this.ctx) return; const AC = (window as any).AudioContext ?? (window as any).webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC() as AudioContext; this.master = c.createGain(); this.master.connect(c.destination);
    for (const b of ['sfx', 'music', 'amb'] as BusName[]) { this.buses[b] = c.createGain(); this.buses[b].connect(this.master); }
    this.applyVolumes();
  }
  /** Call from a user gesture (a click or key). Safe to call repeatedly. */
  unlock() { try { this.init(); void this.ctx?.resume(); } catch { /* audio unavailable */ } }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  applyVolumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, 0.05); for (const b of ['sfx', 'music', 'amb'] as BusName[]) this.buses[b].gain.setTargetAtTime(this.vol[b], t, 0.05); }
  setVolume(bus: 'master' | BusName, v: number) { this.vol[bus] = Math.max(0, Math.min(1, v)); this.applyVolumes(); }
  setMuted(m: boolean) { this.muted = m; this.applyVolumes(); }
  suspend() { void this.ctx?.suspend(); } resume() { if (this.ctx) void this.ctx.resume(); }
  listen(pos: V3, yaw: number) { this.listener = pos; this.yaw = yaw; }

  buffer(name: string): AudioBuffer | null {
    const c = this.ctx, d = sounds.get(name); if (!c || !d) return null; let b = this.cache.get(name);
    if (!b) { let s = 1234567 + name.length * 977; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; const data = d.gen(c.sampleRate, rnd); b = c.createBuffer(1, data.length, c.sampleRate); b.getChannelData(0).set(data); this.cache.set(name, b); }
    return b;
  }
  /** Volume and pan for a world position seen from the fixed-angle camera: 1 / (1 + d / ref), pan from the camera's right vector. */
  spatial(pos: V3, ref = this.ref): { gain: number; pan: number } {
    const dx = pos[0] - this.listener[0], dy = pos[1] - this.listener[1], dz = pos[2] - this.listener[2], d = Math.hypot(dx, dy, dz);
    const right: V3 = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)], pan = Math.max(-1, Math.min(1, (dx * right[0] + dz * right[2]) / (d + 2)));
    return { gain: 1 / (1 + d / ref), pan };
  }
  play(name: string, o: PlayOpts = {}): Voice | null {
    this.init(); const c = this.ctx, d = sounds.get(name); if (!c || !d || c.state === 'closed') return null; const buf = this.buffer(name); if (!buf) return null;
    const bus = o.bus ?? d.bus, sp = o.pos ? this.spatial(o.pos, o.ref) : { gain: 1, pan: 0 }, base = (o.vol ?? 1) * d.vol;
    const src = c.createBufferSource(), g = c.createGain(), pan = c.createStereoPanner(); src.buffer = buf; src.loop = o.loop ?? d.loop; src.playbackRate.value = o.pitch ?? 1;
    const l: Live = { src, g, pan, base, bus, done: false }; g.gain.value = base * sp.gain; pan.pan.value = sp.pan;
    if (o.fade) { g.gain.value = 0; g.gain.setTargetAtTime(base * sp.gain, c.currentTime, o.fade / 3); }
    src.connect(pan); pan.connect(g); g.connect(this.buses[bus]); src.start();
    this.voices.push(l); if (this.voices.length > MAX_VOICES) { const v = this.voices.find((x) => !x.src.loop) ?? this.voices[0]; this.kill(v); }
    src.onended = () => { l.done = true; this.voices = this.voices.filter((x) => x !== l); };
    return { get alive() { return !l.done; }, stop: (f = 0) => this.stopLive(l, f), set: (v, p, pitch) => { const t = c.currentTime; if (v !== undefined) g.gain.setTargetAtTime(base * v, t, 0.03); if (p !== undefined) pan.pan.setTargetAtTime(p, t, 0.03); if (pitch !== undefined) src.playbackRate.setTargetAtTime(pitch, t, 0.03); } };
  }
  private kill(l: Live) { try { l.src.stop(); } catch { /* already stopped */ } l.done = true; this.voices = this.voices.filter((x) => x !== l); }
  private stopLive(l: Live, fade: number) { if (l.done) return; if (!fade || !this.ctx) { this.kill(l); return; } l.g.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); setTimeout(() => this.kill(l), fade * 1000 + 50); l.done = true; }
  /** Loop a music cue, cross-fading from the previous one. */
  music(name: string, o: { fade?: number; vol?: number } = {}) {
    if (name === this.musicName && this.musicVoice?.alive) return; const fade = o.fade ?? 1.5; this.musicVoice?.stop(fade); this.musicName = name;
    this.musicVoice = name ? this.play(name, { bus: 'music', loop: true, vol: o.vol ?? 1, fade }) : null;
  }
  stopAll() { for (const v of [...this.voices]) this.kill(v); this.musicVoice = null; this.musicName = ''; this.srcVoices.clear(); }

  /** Audio Source components: looping emitters with a radius, updated every step from the listener position. */
  tickSources(objs: GameObject[]) {
    if (!this.ctx || !this.ready) return; const seen = new Set<GameObject>();
    for (const g of objs) {
      const a = g.props.audioSrc as { sound: string; vol: number; radius: number; on?: boolean } | undefined; if (!a || a.on === false || !a.sound) continue; seen.add(g);
      const sp = this.spatial(g.pos, Math.max(0.5, a.radius / 3)); let cur = this.srcVoices.get(g);
      if (!cur || cur.name !== a.sound || !cur.v.alive) { cur?.v.stop(0); const v = this.play(a.sound, { loop: true, vol: 0.0001 }); if (!v) continue; cur = { v, name: a.sound }; this.srcVoices.set(g, cur); }
      const d = Math.hypot(g.pos[0] - this.listener[0], g.pos[2] - this.listener[2]), fall = d >= a.radius ? 0 : 1 - d / a.radius; cur.v.set((a.vol ?? 1) * sp.gain * fall, sp.pan);
    }
    for (const [g, c] of this.srcVoices) if (!seen.has(g)) { c.v.stop(0.1); this.srcVoices.delete(g); }
  }
}
