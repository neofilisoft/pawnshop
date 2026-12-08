import { V3, lerp } from './math';

export interface EmitterData {
  on: boolean; burstOnly: boolean; rate: number; max: number; life: [number, number]; speed: [number, number]; spread: number; dir: V3;
  gravity: number; drag: number; turb: number; radius: number; size: [number, number]; c0: [number, number, number, number]; c1: [number, number, number, number];
  additive: boolean; lit: boolean; shape: number;
}
export const SHAPES = ['Soft glow', 'Smoke', 'Droplet', 'Spark'];
export const defaultEmitter = (): EmitterData => ({ on: true, burstOnly: false, rate: 20, max: 400, life: [1, 2], speed: [0.5, 1], spread: 25, dir: [0, 1, 0], gravity: 0, drag: 1, turb: 0, radius: 0.1, size: [0.3, 0.1], c0: [1, 0.6, 0.2, 1], c1: [1, 0.2, 0, 0], additive: true, lit: false, shape: 0 });
export const PRESETS: Record<string, Partial<EmitterData>> = {
  'Fire': { rate: 42, life: [0.45, 0.9], speed: [0.5, 1.1], spread: 12, gravity: -1.6, drag: 1.2, turb: 1.5, radius: 0.08, size: [0.3, 0.04], c0: [1, 0.66, 0.2, 0.9], c1: [0.9, 0.15, 0, 0], additive: true, lit: false, shape: 0, max: 300 },
  'Smoke': { rate: 9, life: [2.5, 4], speed: [0.5, 0.9], spread: 18, gravity: -0.35, drag: 0.7, turb: 1.4, radius: 0.1, size: [0.3, 1.1], c0: [0.32, 0.32, 0.36, 0.38], c1: [0.5, 0.5, 0.55, 0], additive: false, lit: true, shape: 1, max: 160 },
  'Water Spray': { rate: 70, life: [0.7, 1.1], speed: [2.6, 3.6], spread: 20, gravity: 9, drag: 0.1, turb: 0.3, radius: 0.15, size: [0.09, 0.07], c0: [0.72, 0.9, 1, 0.95], c1: [0.8, 0.95, 1, 0], additive: false, lit: true, shape: 2, max: 300 },
  'Mist': { rate: 14, life: [1.6, 2.4], speed: [0.3, 0.6], spread: 70, gravity: -0.12, drag: 1, turb: 0.8, radius: 0.5, size: [0.4, 1.3], c0: [0.85, 0.95, 1, 0.26], c1: [0.9, 1, 1, 0], additive: false, lit: true, shape: 0, max: 120 },
  'Fog': { rate: 3.2, life: [9, 12], speed: [0.08, 0.2], spread: 90, gravity: 0, drag: 0.4, turb: 0.35, radius: 4, size: [3.5, 5.5], c0: [0.82, 0.87, 0.95, 0.2], c1: [0.82, 0.87, 0.95, 0], additive: false, lit: true, shape: 0, max: 140, dir: [1, 0.05, 0] },
  'Sparks': { rate: 12, life: [0.6, 1.2], speed: [1.5, 3], spread: 40, gravity: 6, drag: 0.2, turb: 0.5, radius: 0.05, size: [0.08, 0.02], c0: [1, 0.85, 0.4, 1], c1: [1, 0.3, 0.05, 0], additive: true, lit: false, shape: 3, max: 120 },
  'Dust Puff': { on: true, burstOnly: true, rate: 0, life: [0.5, 0.9], speed: [0.8, 1.6], spread: 85, gravity: 1, drag: 2, turb: 0.4, radius: 0.15, size: [0.2, 0.6], c0: [0.72, 0.62, 0.46, 0.6], c1: [0.72, 0.62, 0.46, 0], additive: false, lit: true, shape: 1, max: 80 },
};
export const emitterFrom = (preset: string): EmitterData => ({ ...defaultEmitter(), ...JSON.parse(JSON.stringify(PRESETS[preset] ?? {})) });
const S = 10;

/** CPU particle simulation in world space. Floats per particle: pos(3) vel(3) age life seed spare. */
export class ParticleSystem {
  n = 0; d = new Float32Array(0); acc = 0; time = 0;
  private grow(cap: number) { if (this.d.length < cap * S) { const nd = new Float32Array(cap * S); nd.set(this.d); this.d = nd; } }
  spawn(e: EmitterData, o: V3) {
    if (this.n >= e.max) return; this.grow(e.max);
    const r = Math.random, i = this.n++ * S, a = r() * 6.2832, rad = Math.sqrt(r()) * e.radius, sp = Math.sin(e.spread * Math.PI / 180);
    let dx = e.dir[0], dy = e.dir[1], dz = e.dir[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const rx = r() * 2 - 1, ry = r() * 2 - 1, rz = r() * 2 - 1; dx += rx * sp; dy += ry * sp; dz += rz * sp;
    const m = Math.hypot(dx, dy, dz) || 1, v = lerp(e.speed[0], e.speed[1], r()), d = this.d;
    d[i] = o[0] + Math.cos(a) * rad; d[i + 1] = o[1]; d[i + 2] = o[2] + Math.sin(a) * rad;
    d[i + 3] = (dx / m) * v; d[i + 4] = (dy / m) * v; d[i + 5] = (dz / m) * v; d[i + 6] = 0; d[i + 7] = lerp(e.life[0], e.life[1], r()); d[i + 8] = r();
  }
  burst(e: EmitterData, o: V3, n: number) { for (let k = 0; k < n; k++) this.spawn(e, o); }
  update(dt: number, e: EmitterData, o: V3) {
    this.time += dt;
    if (e.on && !e.burstOnly) { this.acc = Math.min(this.acc + e.rate * dt, 64); while (this.acc >= 1) { this.acc--; this.spawn(e, o); } }
    const d = this.d, drag = 1 / (1 + e.drag * dt);
    for (let k = 0; k < this.n;) {
      const i = k * S; d[i + 6] += dt;
      if (d[i + 6] >= d[i + 7]) { const j = --this.n * S; if (j !== i) d.copyWithin(i, j, j + S); continue; }
      const seed = d[i + 8];
      d[i + 4] -= e.gravity * dt; d[i + 3] += Math.sin(this.time * 1.7 + seed * 40) * e.turb * dt; d[i + 5] += Math.cos(this.time * 1.3 + seed * 31) * e.turb * dt;
      d[i + 3] *= drag; d[i + 4] *= drag; d[i + 5] *= drag; d[i] += d[i + 3] * dt; d[i + 1] += d[i + 4] * dt; d[i + 2] += d[i + 5] * dt; k++;
    }
  }
  /** Write instances (pos3 color4 size shape seed) into out starting at floats offset off. Returns how many were written. */
  write(out: Float32Array, off: number, e: EmitterData, light: V3): number {
    const d = this.d, room = Math.floor((out.length - off) / S), cnt = Math.min(room, this.n);
    for (let k = 0; k < cnt; k++) {
      const i = k * S, o = off + k * S, t = d[i + 6] / d[i + 7], env = Math.min(1, t / 0.12), lm = e.lit && !e.additive;
      out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2];
      out[o + 3] = lerp(e.c0[0], e.c1[0], t) * (lm ? light[0] : 1); out[o + 4] = lerp(e.c0[1], e.c1[1], t) * (lm ? light[1] : 1); out[o + 5] = lerp(e.c0[2], e.c1[2], t) * (lm ? light[2] : 1);
      out[o + 6] = lerp(e.c0[3], e.c1[3], t) * env; out[o + 7] = lerp(e.size[0], e.size[1], t); out[o + 8] = e.shape; out[o + 9] = d[i + 8];
    }
    return cnt;
  }
}
