import type { Engine } from '../../engine';
import type { GameObject } from '../../scene';
import { paintURL } from '../../sprite';
import { FLOOR_H } from './layout';
import { STEP } from '../../world';
import { artURL } from '../../sprite';
import { HERO, PAL } from '../../project';
import { addCineChars } from './cinechars';
import { setParam } from '../../anim';
import { drawMonster, monsterDims, type MonsterKind } from './hell';

export type CineId = 'cat' | 'message' | 'photo' | 'clock' | 'good' | 'normal' | 'bad' | 'madness' | 'secret' | 'intro' | 'hell' | 'true' | 'hellord' | 'pawnman' | 'scare1' | 'scare2';
export type Who = 'thana' | 'tiwa' | 'narr';
type V3 = [number, number, number];
/** One camera framing: target on the floor plan (x, z) at height y above the floor, yaw/pitch/dist/fov as in the engine. */
export interface Shot { x: number; z: number; y?: number; yaw: number; pitch: number; dist: number; fov?: number; rate?: number }

export interface CineCtx {
  eng: Engine; t: number; line: number; who: Who; talking: boolean; fy: number;
  actor(name: string, sprite: string, x: number, z: number, size: [number, number], o?: ActorOpts): GameObject;
  lamp(x: number, y: number, z: number, color: V3, radius: number, flicker?: number): GameObject;
  remove(o: GameObject): void;
  shot(s: Shot): void;
  /** Hard cut: jump to the framing at once (no tween). */
  cut(s: Shot): void;
  /** Sets an animator-controller parameter (talking, moving, scared, sad) on an actor. */
  param(o: GameObject, k: string, v: boolean | number): void;
  /** Seconds since the current dialogue line appeared. */
  lt: number;
  env(o: { tod?: number; bloom?: number; vig?: number; fog?: number; grade?: V3; rain?: number; anomaly?: number }): void;
  shake(k: number): void;
  say(id: string, text: string, p: V3, color?: string): void;
  unsay(id: string): void;
}
interface ActorOpts { anim?: string; y?: number; flip?: boolean; emit?: number; tint?: V3; shadow?: boolean; frame?: number; scale?: number }
export interface CineScene {
  start?(c: CineCtx): void;
  /** Called every frame; t is seconds since the scene began, c.line the dialogue line on screen. */
  update(c: CineCtx, dt: number): void;
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * clamp01(k);

export const CINE_SPRITES = ['Locker Pried', 'Crowbar', 'Crate Broken', 'Demon', 'Ghoul', 'Tiwa', 'Cat', 'Phone', 'Photo', 'Clock', 'Note', 'Ticket', 'Key', 'Pay Envelope', 'Glint', 'Eyes'] as const;

/** Paints the few extra sprites the cutscenes need, once. */
export function addCineSprites(eng: Engine) {
  addCineChars(eng);
  const A = eng.assets, sp = (n: string, d: { url: string; fw: number; fh: number }) => { if (!A.byName(n, 'sprite')) A.add('sprite', n, d); };
  sp('Tiwa', artURL(HERO, { ...PAL, h: '#d8d8e0', b: '#23232f', d: '#15151f', r: '#e8d2b8', s: '#e8d2b8' }));
  sp('Cat', paintURL(16, 12, 3, (x, f) => {
    x.fillStyle = '#0c0c16'; x.fillRect(2, 5, 9, 6); x.fillRect(9, 2, 5, 5); x.fillRect(9, 0, 1, 3); x.fillRect(13, 0, 1, 3);
    x.fillStyle = '#0c0c16'; if (f === 2) { x.fillRect(0, 8, 3, 1); x.fillRect(0, 9, 2, 2); } else { x.fillRect(0, 4, 1, 4); x.fillRect(1, 3, 1, 3); x.fillRect(0, 2, 1, 2); }
    x.fillStyle = f === 1 ? '#0c0c16' : '#f0d020'; x.fillRect(10, 3, 1, 1); x.fillRect(12, 3, 1, 1);
    x.fillStyle = '#0c0c16'; x.fillRect(3, 11, 2, 1); x.fillRect(8, 11, 2, 1);
  }));
  sp('Phone', paintURL(8, 8, 1, (x) => { x.fillStyle = '#0a0a10'; x.fillRect(1, 2, 6, 6); x.fillStyle = '#9fe0ff'; x.fillRect(2, 3, 4, 4); x.fillStyle = '#e8fbff'; x.fillRect(3, 4, 2, 1); }));
  sp('Photo', paintURL(10, 12, 1, (x) => {
    x.fillStyle = '#e8e0c8'; x.fillRect(0, 0, 10, 12); x.fillStyle = '#4a4030'; x.fillRect(1, 1, 8, 8); x.fillStyle = '#1a1610'; x.fillRect(4, 2, 2, 2); x.fillRect(3, 4, 4, 4);
    x.strokeStyle = '#a02a2a'; x.lineWidth = 1; x.beginPath(); x.moveTo(1, 1); x.lineTo(9, 9); x.moveTo(9, 1); x.lineTo(1, 9); x.stroke();
  }));
  sp('Clock', paintURL(16, 16, 24, (x, f) => {
    x.fillStyle = '#5a3b26'; x.beginPath(); x.arc(8, 8, 8, 0, 7); x.fill(); x.fillStyle = '#e8dcc0'; x.beginPath(); x.arc(8, 8, 6.6, 0, 7); x.fill();
    x.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillRect(8 + Math.sin(a) * 5.4 - 0.5, 8 - Math.cos(a) * 5.4 - 0.5, 1, 1); }
    x.strokeStyle = '#111'; x.lineWidth = 1; const hand = (a: number, l: number) => { x.beginPath(); x.moveTo(8, 8); x.lineTo(8 + Math.sin(a) * l, 8 - Math.cos(a) * l); x.stroke(); };
    hand((3.55 / 12) * Math.PI * 2, 3.2); x.strokeStyle = '#8a2a2a'; hand((f / 24) * Math.PI * 2, 5);
  }));
  sp('Note', paintURL(8, 10, 1, (x) => { x.fillStyle = '#f0e8c8'; x.fillRect(0, 0, 8, 10); x.fillStyle = '#555'; x.fillRect(1, 2, 6, 1); x.fillRect(1, 4, 5, 1); x.fillRect(1, 6, 6, 1); }));
  sp('Ticket', paintURL(10, 8, 1, (x) => { x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, 10, 8); x.fillStyle = '#8a2a2a'; x.fillRect(1, 2, 7, 1); x.fillRect(1, 4, 5, 1); x.fillStyle = '#555'; x.fillRect(1, 6, 7, 1); }));
  sp('Key', paintURL(6, 10, 1, (x) => { x.fillStyle = '#c8962c'; x.fillRect(1, 0, 4, 4); x.fillStyle = '#2a1a0a'; x.fillRect(2, 1, 2, 2); x.fillStyle = '#c8962c'; x.fillRect(2, 4, 2, 6); x.fillRect(4, 7, 2, 1); x.fillRect(4, 9, 2, 1); }));
  sp('Pay Envelope', paintURL(10, 7, 1, (x) => { x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, 10, 7); x.fillStyle = '#b8b4a8'; x.fillRect(0, 0, 10, 1); x.fillStyle = '#8a2a2a'; x.fillRect(4, 2, 2, 2); }));
  sp('Glint', paintURL(8, 8, 1, (x) => { x.fillStyle = '#ffffff'; x.fillRect(3, 0, 2, 8); x.fillRect(0, 3, 8, 2); x.fillStyle = '#fff6c0'; x.fillRect(2, 2, 4, 4); }));
  sp('Locker Pried', paintURL(16, 24, 1, (x) => {
    x.fillStyle = '#3a4352'; x.fillRect(1, 1, 14, 23); x.fillStyle = '#1a1e26'; x.fillRect(2, 2, 12, 21); x.fillStyle = '#5a6678'; x.fillRect(0, 2, 3, 20); x.fillRect(0, 2, 1, 22);
    x.fillStyle = '#2a313c'; x.fillRect(5, 6, 8, 1); x.fillRect(4, 14, 9, 1); x.fillStyle = '#8a8f98'; x.fillRect(11, 8, 4, 1); x.fillRect(14, 7, 1, 3);
  }));
  sp('Crowbar', paintURL(12, 4, 1, (x) => { x.fillStyle = '#6a2a2a'; x.fillRect(0, 2, 10, 1); x.fillRect(9, 1, 3, 1); x.fillStyle = '#8a8f98'; x.fillRect(1, 1, 8, 1); }));
  sp('Crate Broken', paintURL(14, 8, 1, (x) => {
    x.fillStyle = '#6a4a2a'; x.fillRect(0, 3, 6, 5); x.fillRect(8, 4, 6, 4); x.fillStyle = '#4a3220'; x.fillRect(0, 3, 6, 1); x.fillRect(8, 4, 6, 1); x.fillRect(3, 0, 1, 4); x.fillRect(6, 1, 3, 1);
  }));
  for (const [n, k] of [['Demon', 'demon'], ['Ghoul', 'bloody']] as [string, MonsterKind][]) { const [w, h] = monsterDims(k); sp(n, paintURL(w, h, 1, (x) => drawMonster(x, k))); }
  sp('Eyes', paintURL(8, 3, 1, (x) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 3, 3); x.fillRect(5, 0, 3, 3); }));
}

/** Runs one cutscene on the live NoTi engine: moves the camera between shots, spawns the actors, drives the mood. */
export class Cine {
  t = 0; lt = 0; line = 0; who: Who = 'narr'; talking = false; id: CineId | null = null;
  readonly fy = FLOOR_H * STEP;
  private objs: GameObject[] = []; private scene: CineScene | null = null; private says = new Set<string>();
  private saved: { env: string; follow: number | null } | null = null;
  private cur: Required<Shot> | null = null; private goal: Required<Shot> | null = null; private shk = 0; private shakeAt: V3 = [0, 0, 0];
  private anomalyK = 0; onAnomaly: (k: number) => void = () => {};
  constructor(private eng: Engine, private hideThana: (hide: boolean) => void, private scenes: Record<CineId, () => CineScene>) {}
  get active() { return this.id !== null; }

  private get ctx(): CineCtx {
    const eng = this.eng, me = this;
    return {
      eng, t: this.t, lt: this.lt, line: this.line, who: this.who, talking: this.talking, fy: this.fy,
      actor: (name, sprite, x, z, size, o = {}) => {
        const g = eng.scene.create(name, [x, me.fy + (o.y ?? 0), z]); g.sprite = eng.assets.byName(sprite, 'sprite')?.id ?? sprite; g.size = size; g.solid = false; g.shadow = o.shadow ?? true;
        if (o.anim) { const cid = eng.assets.byName(o.anim, 'controller')?.id; if (cid) g.animator = { clip: null, playing: true, t: 0, controller: cid }; }
        g.flip = !!o.flip; g.emit = o.emit ?? 0; g.tint = o.tint ?? [1, 1, 1]; g.frame = o.frame ?? 0; g.scale = o.scale ?? 1; g.prev = [...g.pos] as V3; me.objs.push(g); return g;
      },
      lamp: (x, y, z, color, radius, flicker = 0.1) => {
        const g = eng.scene.create('Cine Lamp', [x, y, z]); g.sprite = null; g.light = { color, radius, flicker, offY: 0 }; g.prev = [...g.pos] as V3; me.objs.push(g); return g;
      },
      remove: (o) => { eng.scene.remove(o); me.objs = me.objs.filter((x) => x !== o); },
      shot: (s) => me.setShot(s),
      param: (o, k, v) => { if (o.animator) setParam(o.animator as never, k, v); },
      cut: (s) => { me.setShot(s); if (me.goal) me.cur = { ...me.goal }; },
      env: (o) => {
        const e = eng.scene.env;
        if (o.tod !== undefined) e.tod = o.tod; if (o.bloom !== undefined) e.bloom = o.bloom; if (o.vig !== undefined) e.vig = o.vig; if (o.fog !== undefined) e.fog = o.fog;
        if (o.grade) eng.grade = o.grade; if (o.anomaly !== undefined) me.onAnomaly(o.anomaly);
        if (o.rain !== undefined) { const r = eng.scene.find('Rain'); if (r?.emitter) r.emitter.rate = o.rain; }
      },
      shake: (k) => { me.shk = k; },
      say: (id, text, p, color = '#e8f6ff') => { eng.ui.world('cine-' + id, text, p, { bg: 'rgba(8,16,30,.9)', color, size: 13 }); me.says.add(id); },
      unsay: (id) => { eng.ui.remove('cine-' + id); me.says.delete(id); },
    };
  }
  private setShot(s: Shot) {
    const g: Required<Shot> = { y: 0.9, fov: 0.45, rate: 2.2, ...s };
    this.goal = g; if (!this.cur) this.cur = { ...g };
  }
  start(id: CineId) {
    this.stop();
    const e = this.eng.scene.env;
    this.saved = { env: JSON.stringify({ tod: e.tod, bloom: e.bloom, vig: e.vig, fog: e.fog, cam: e.cam, dof: e.dof }), follow: e.follow };
    this.id = id; this.t = 0; this.lt = 0; this.line = 0; this.who = 'narr'; this.talking = false; this.cur = null; this.goal = null; this.shk = 0;
    e.follow = null; this.eng.follow = null; this.hideThana(true);
    e.dof = { ...e.dof, on: true, focus: 0, aperture: 0.55, maxBlur: 9 };
    this.scene = this.scenes[id](); this.scene.start?.(this.ctx);
  }
  setLine(i: number, who: Who, talking: boolean) { if (i !== this.line) this.lt = 0; this.line = i; this.who = who; this.talking = talking; }
  update(dt: number) {
    if (!this.scene || !this.id) return;
    this.t += dt; this.lt += dt; this.scene.update(this.ctx, dt);
    const e = this.eng.scene.env;
    if (this.goal && this.cur) {
      const k = 1 - Math.exp(-dt * this.goal.rate), c = this.cur, g = this.goal;
      for (const f of ['x', 'z', 'y', 'yaw', 'pitch', 'dist', 'fov'] as const) c[f] += (g[f] - c[f]) * k;
      const sh = this.shk * Math.sin(this.t * 61), sv = this.shk * Math.sin(this.t * 47 + 1);
      this.eng.target = [c.x + sh * 0.12, this.fy + c.y - c.dist * 0.075 + sv * 0.08, c.z]; e.cam.yaw = c.yaw; e.cam.pitch = c.pitch; e.cam.dist = Math.max(2.5, c.dist - Math.min(this.lt, 6) * 0.14); e.cam.fov = c.fov;
    }
    this.shk *= Math.exp(-dt * 3);
  }
  stop() {
    if (!this.id) return;
    for (const g of this.objs) this.eng.scene.remove(g); this.objs = [];
    for (const s of [...this.says]) this.eng.ui.remove('cine-' + s); this.says.clear();
    const e = this.eng.scene.env;
    if (this.saved) { const d = JSON.parse(this.saved.env); e.tod = d.tod; e.bloom = d.bloom; e.vig = d.vig; e.fog = d.fog; e.cam = d.cam; e.dof = d.dof; e.follow = this.saved.follow; }
    this.eng.grade = [1, 1, 1]; this.eng.flash(0, [1, 1, 1], 4); this.onAnomaly(0);
    const r = this.eng.scene.find('Rain'); if (r?.emitter) r.emitter.rate = 160;
    this.hideThana(false); this.id = null; this.scene = null; this.saved = null; this.cur = this.goal = null;
  }
}
export { ease, clamp01, lerp };

/** Multi-angle sequencing inside one dialogue line: steps are [endsAtLineTime, shot, hardCut?]. The last step holds. */
export class Seq {
  private line = -1; private idx = -1;
  run(c: CineCtx, steps: [number, Shot, boolean?][]) {
    if (c.line !== this.line) { this.line = c.line; this.idx = -1; }
    let i = steps.findIndex(([e]) => c.lt < e); if (i < 0) i = steps.length - 1;
    const [, sh, cut] = steps[i];
    if (i !== this.idx) { this.idx = i; if (cut) c.cut(sh); else c.shot(sh); } else c.shot(sh);
  }
}
