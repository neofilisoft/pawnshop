import { V3 } from './math';
import { World } from './world';
import { EmitterData, ParticleSystem } from './particles';
import type { AssetStore } from './assets';
import { stepController } from './anim';

export interface LightData { color: V3; radius: number; flicker: number; offY: number }
export interface AnimatorData { clip: string | null; playing: boolean; t: number; controller?: string | null; state?: string; params?: Record<string, number | boolean>; dirty?: boolean }
export interface DofData { on: boolean; focus: number; aperture: number; maxBlur: number; blades: number; ring: number; boost: number }
export interface EnvData {
  tod: number; auto: boolean; daySeconds: number; bloom: number; vig: number; fog: number; follow: number | null;
  cam: { yaw: number; pitch: number; dist: number; fov: number }; dof: DofData;
}
export const defaultEnv = (): EnvData => ({
  tod: 0.42, auto: false, daySeconds: 120, bloom: 0.9, vig: 0.45, fog: 1.6, follow: null,
  cam: { yaw: 0.6, pitch: 0.62, dist: 22, fov: 0.5 }, dof: { on: true, focus: 0, aperture: 0.7, maxBlur: 14, blades: 6, ring: 0.5, boost: 1.5 },
});
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export class GameObject {
  prev: V3; bob = 0; walkT = 0; ps: ParticleSystem | null = null; state = new Map<string, any>(); self: unknown = null; scriptFailed = false;
  name = 'Object'; scale = 1; sprite: string | null = null; size: [number, number] = [1, 1]; frame = 0; flip = false; shadow = true; emit = 0; tint: V3 = [1, 1, 1]; solid = false;
  light: LightData | null = null; emitter: EmitterData | null = null; animator: AnimatorData | null = null; script: string | null = null; props: Record<string, any> = {};
  constructor(public id: number, public pos: V3 = [0, 0, 0]) { this.prev = [...pos]; }
  data(): any {
    const { id, name, pos, scale, sprite, size, frame, flip, shadow, emit, tint, solid, light, emitter, animator, script, props } = this;
    return clone({ id, name, pos, scale, sprite, size, frame, flip, shadow, emit, tint, solid, light, emitter, animator, script, props });
  }
  static from(d: any): GameObject { const g = new GameObject(d.id, d.pos); Object.assign(g, clone(d)); g.prev = [...g.pos] as V3; return g; }
  /** Move on the terrain with step and water rules. Returns true if a direction was given. */
  walk(dx: number, dz: number, speed: number, dt: number, w: World): boolean {
    const mv = dx !== 0 || dz !== 0;
    if (mv) {
      const cur = w.heightAt(this.pos[0], this.pos[2]), nx = this.pos[0] + dx * speed * dt, nz = this.pos[2] + dz * speed * dt;
      if (w.walkable(nx, this.pos[2], cur)) this.pos[0] = nx; if (w.walkable(this.pos[0], nz, cur)) this.pos[2] = nz; this.walkT += dt;
    }
    this.pos[1] += (w.heightAt(this.pos[0], this.pos[2]) - this.pos[1]) * Math.min(1, dt * 16);
    this.bob = mv ? Math.abs(Math.sin(this.walkT * 14)) * 0.03 : 0; return mv;
  }
  animate(dt: number, assets: AssetStore) {
    const a = this.animator; if (!a || !a.playing) return;
    if (a.controller) {
      const ctrl = assets.get(a.controller)?.data; if (!ctrl) return;
      const f = stepController(a, ctrl, (n) => assets.byName(n, 'clip')?.data, dt); if (f !== null) this.frame = f; return;
    }
    if (!a.clip) return;
    const c = assets.get(a.clip)?.data; if (!c || !c.frames.length) return;
    a.t += dt; const i = Math.floor(a.t * c.fps), n = c.frames.length; this.frame = c.frames[c.loop ? i % n : Math.min(i, n - 1)];
  }
}

/** A lit 3D box (props, pillars, slabs). Not saved with the scene; cast shadows through the height field. */
export interface Box { x: number; y: number; z: number; w: number; h: number; d: number; color: V3; emit: number }

export class Scene {
  boxes: Box[] = []; boxRev = 0;
  addBox(b: Partial<Box> & { x: number; z: number }): Box { const o: Box = { y: 0, w: 1, h: 1, d: 1, color: [0.5, 0.5, 0.55], emit: 0, ...b }; this.boxes.push(o); this.boxRev++; return o; }
  clearBoxes() { if (this.boxes.length) { this.boxes = []; this.boxRev++; } }
  objects: GameObject[] = []; world = new World(2, 2); env = defaultEnv(); nextId = 1; name = 'Main'; terrainRev = 0;
  add(g: GameObject): GameObject { this.objects.push(g); return g; }
  create(name: string, pos: V3 = [0, 0, 0]): GameObject { const g = new GameObject(this.nextId++, pos); g.name = name; return this.add(g); }
  remove(g: GameObject) { this.objects = this.objects.filter((o) => o !== g); this.rebuildBlocked(); }
  byId(id: number | null): GameObject | undefined { return this.objects.find((o) => o.id === id); }
  find(name: string): GameObject | undefined { return this.objects.find((o) => o.name === name); }
  duplicate(g: GameObject): GameObject { const d = GameObject.from({ ...g.data(), id: this.nextId++ }); d.name = g.name + ' Copy'; d.pos[0] += 1; d.prev = [...d.pos] as V3; return this.add(d); }
  rebuildBlocked() { this.world.blocked.clear(); for (const o of this.objects) if (o.solid) { const x = Math.floor(o.pos[0]), z = Math.floor(o.pos[2]); if (this.world.inside(x, z)) this.world.blocked.add(this.world.idx(x, z)); } }
  serialize(): any { const w = this.world; return clone({ name: this.name, env: this.env, nextId: this.nextId, terrain: { w: w.w, d: w.d, h: Array.from(w.h), kind: Array.from(w.kind) }, objects: this.objects.map((o) => o.data()) }); }
  load(d: any) {
    const t = d.terrain, w = new World(t.w, t.d); w.h.set(t.h); w.kind.set(t.kind); this.world = w;
    const de = defaultEnv(); this.env = { ...de, ...clone(d.env), cam: { ...de.cam, ...d.env?.cam }, dof: { ...de.dof, ...d.env?.dof } };
    this.objects = d.objects.map((o: any) => GameObject.from(o)); this.nextId = d.nextId; this.name = d.name ?? 'Main'; this.terrainRev++; this.rebuildBlocked();
  }
}
