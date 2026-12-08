import { setParam, type AnimRun } from './anim';
import { Lua, LuaTable, LuaError, Multi } from './lua';
import { Engine } from './engine';
import { GameObject } from './scene';
import { AssetType } from './assets';
import { ParticleSystem, emitterFrom, EmitterData, SHAPES, PRESETS, defaultEmitter } from './particles';
import { V3 } from './math';
import { SaveStore } from './saves';
import type { UIOpts } from './ui';

/* ---------- Component registry: describes components to the editor, like reflection in a native engine ---------- */
export type FieldType = 'num' | 'int' | 'bool' | 'color' | 'color4' | 'vec3' | 'pair' | 'asset' | 'select' | 'text';
export interface Field { label: string; type: FieldType; get: () => any; set: (v: any) => void; min?: number; max?: number; step?: number; assetType?: AssetType; options?: string[] }
export interface ComponentDef {
  id: string; label: string; removable: boolean; has: (g: GameObject) => boolean; add: (g: GameObject) => void; remove: (g: GameObject) => void;
  fields: (g: GameObject, rt: Runtime) => Field[]; actions?: (g: GameObject) => { label: string; run: () => void }[];
}
const f = <T extends object>(o: T, k: keyof T & string, label: string, type: FieldType, extra: Partial<Field> = {}): Field => ({ label, type, get: () => (o as any)[k], set: (v) => { (o as any)[k] = v; }, ...extra });
export const components: ComponentDef[] = [
  { id: 'transform', label: 'Transform', removable: false, has: () => true, add() {}, remove() {},
    fields: (g) => [{ label: 'Position', type: 'vec3', get: () => g.pos, set: (v) => { g.pos = v; g.prev = [...v] as V3; }, step: 0.1 }, f(g, 'scale', 'Scale', 'num', { min: 0.1, max: 8, step: 0.05 })] },
  { id: 'sprite', label: 'Sprite', removable: true, has: (g) => g.sprite !== null, add: (g) => { g.sprite = ''; }, remove: (g) => { g.sprite = null; },
    fields: (g) => [f(g, 'sprite', 'Image', 'asset', { assetType: 'sprite' }), f(g, 'size', 'Size', 'pair', { step: 0.05 }), f(g, 'frame', 'Frame', 'int', { min: 0, max: 255 }), f(g, 'flip', 'Flip X', 'bool'), f(g, 'shadow', 'Shadow', 'bool'),
      f(g, 'emit', 'Emissive', 'num', { min: 0, max: 1, step: 0.05 }), f(g, 'tint', 'Tint', 'color'), f(g, 'solid', 'Blocks tile', 'bool')] },
  { id: 'animator', label: 'Animator', removable: true, has: (g) => g.animator !== null, add: (g) => { g.animator = { clip: null, playing: true, t: 0 }; }, remove: (g) => { g.animator = null; },
    fields: (g) => [f(g.animator!, 'clip', 'Clip', 'asset', { assetType: 'clip' }), f(g.animator!, 'playing', 'Playing', 'bool')] },
  { id: 'light', label: 'Point Light', removable: true, has: (g) => g.light !== null, add: (g) => { g.light = { color: [1, 0.7, 0.4], radius: 8, flicker: 0.3, offY: 0.8 }; }, remove: (g) => { g.light = null; },
    fields: (g) => [f(g.light!, 'color', 'Color', 'color'), f(g.light!, 'radius', 'Radius', 'num', { min: 1, max: 30, step: 0.5 }), f(g.light!, 'flicker', 'Flicker', 'num', { min: 0, max: 1, step: 0.05 }), f(g.light!, 'offY', 'Height', 'num', { min: -2, max: 5, step: 0.1 })] },
  { id: 'emitter', label: 'Particle Emitter', removable: true, has: (g) => g.emitter !== null, add: (g) => { g.emitter = defaultEmitter(); }, remove: (g) => { g.emitter = null; g.ps = null; },
    fields: (g) => { const e = g.emitter as EmitterData; return [f(e, 'on', 'Emitting', 'bool'), f(e, 'burstOnly', 'Burst only', 'bool'), f(e, 'rate', 'Rate /s', 'num', { min: 0, max: 400, step: 1 }), f(e, 'max', 'Max particles', 'int', { min: 1, max: 4000 }),
      f(e, 'life', 'Lifetime', 'pair', { step: 0.1 }), f(e, 'speed', 'Speed', 'pair', { step: 0.1 }), f(e, 'spread', 'Spread deg', 'num', { min: 0, max: 180, step: 1 }), f(e, 'dir', 'Direction', 'vec3', { step: 0.1 }),
      f(e, 'gravity', 'Gravity', 'num', { min: -10, max: 20, step: 0.1 }), f(e, 'drag', 'Drag', 'num', { min: 0, max: 5, step: 0.05 }), f(e, 'turb', 'Turbulence', 'num', { min: 0, max: 5, step: 0.05 }), f(e, 'radius', 'Spawn radius', 'num', { min: 0, max: 8, step: 0.05 }),
      f(e, 'size', 'Size start/end', 'pair', { step: 0.02 }), f(e, 'c0', 'Color start', 'color4'), f(e, 'c1', 'Color end', 'color4'), f(e, 'additive', 'Additive', 'bool'), f(e, 'lit', 'Scene lit', 'bool'),
      { label: 'Shape', type: 'select', options: SHAPES, get: () => SHAPES[e.shape], set: (v) => { e.shape = SHAPES.indexOf(v); } }]; },
    actions: (g) => [...Object.keys(PRESETS).map((p) => ({ label: p, run: () => { g.emitter = emitterFrom(p); g.ps = null; } })), { label: 'Burst x20', run: () => g.ps?.burst(g.emitter!, [g.pos[0], g.pos[1] + 0.05, g.pos[2]], 20) }] },
  { id: 'script', label: 'Lua Script', removable: true, has: (g) => g.script !== null, add: (g) => { g.script = ''; }, remove: (g) => { g.script = null; g.scriptFailed = false; },
    fields: (g, rt) => [f(g, 'script', 'Script', 'asset', { assetType: 'script' }), ...(g.script ? rt.schema(g.script) : []).map((p): Field => {
      const t = typeof p.value === 'number' ? 'num' : typeof p.value === 'boolean' ? 'bool' : 'text';
      return { label: p.key, type: t, step: 0.1, get: () => g.props[p.key] ?? p.value, set: (v) => { g.props[p.key] = v; } };
    })] },
  { id: 'audio', label: 'Audio Source', removable: true, has: (g) => 'audioSrc' in g.props, add: (g) => { g.props.audioSrc = { sound: 'hum', vol: 0.6, radius: 8, on: true }; }, remove: (g) => { delete g.props.audioSrc; },
    fields: (g) => { const a = g.props.audioSrc; return [f(a, 'sound', 'Sound', 'text'), f(a, 'vol', 'Volume', 'num', { min: 0, max: 2, step: 0.05 }), f(a, 'radius', 'Radius', 'num', { min: 1, max: 40, step: 0.5 }), { label: 'Playing', type: 'bool', get: () => a.on !== false, set: (v) => { a.on = v; } }]; } },
];
export const registerComponent = (d: ComponentDef) => { components.push(d); };

/* ---------- Lua runtime: scripts become behaviours attached to objects ---------- */
type Level = 'log' | 'warn' | 'error';
const KEYS: Record<string, string> = { space: 'Space', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', shift: 'ShiftLeft', enter: 'Enter', escape: 'Escape', tab: 'Tab' };
const keyCode = (n: string) => KEYS[n.toLowerCase()] ?? (/^[a-zA-Z]$/.test(n) ? 'Key' + n.toUpperCase() : /^\d$/.test(n) ? 'Digit' + n : n);
interface Mod { src: string; mod: LuaTable | null; err: string | null; props: { key: string; value: any }[] }

export class Runtime {
  /** Called after an object's own `click` script ran: the host (TypeScript) gets the object and its `props.pick` action. */
  onPick: ((g: GameObject, action: string) => void) | null = null; onHover: ((g: GameObject | null) => void) | null = null;
  lua: Lua; mods = new Map<string, Mod>(); playing = false; private goOf = new WeakMap<LuaTable, GameObject>(); private dead = new Set<GameObject>(); private timeT: LuaTable;
  constructor(public eng: Engine, public log: (msg: string, level: Level) => void) {
    this.lua = new Lua((s, l) => log(s, (l as Level) ?? 'log')); this.timeT = this.lua.table({ dt: 0, time: 0 }); this.install(); this.wirePointer();
  }
  private msg(e: any): string { return e instanceof LuaError ? (typeof e.value === 'string' ? e.value : this.lua.tostr(e.value)) : e instanceof RangeError ? 'stack overflow' : String(e?.message ?? e); }
  module(id: string): Mod | null {
    const a = this.eng.assets.get(id); if (!a || a.type !== 'script') return null; const c = this.mods.get(id); if (c && c.src === a.data.src) return c;
    const m: Mod = { src: a.data.src, mod: null, err: null, props: [] };
    try {
      const r = this.lua.call(this.lua.load(a.data.src, a.name + '.lua'))[0]; m.mod = r instanceof LuaTable ? r : this.lua.table();
      const p = m.mod.get('props'); if (p instanceof LuaTable) for (const k of p.keys()) m.props.push({ key: String(k), value: p.get(k) });
    } catch (e) { this.lua.depth = 0; m.err = this.msg(e); this.log(`${a.name}: ${m.err}`, 'error'); }
    this.mods.set(id, m); return m;
  }
  schema(id: string) { return this.module(id)?.props ?? []; }
  check(src: string): string | null { try { this.lua.load(src, 'script'); return null; } catch (e) { return this.msg(e); } }
  private invoke(g: GameObject, fn: string, ...args: any[]) {
    if (!g.script || g.scriptFailed) return; const m = this.module(g.script);
    if (!m?.mod) { g.scriptFailed = true; return; } const f = m.mod.get(fn); if (f === undefined) return;
    try { this.lua.call(f, [g.self, ...args]); } catch (e) { this.lua.depth = 0; g.scriptFailed = true; this.log(`${this.eng.assets.get(g.script)?.name}.lua: ${this.msg(e)} (script disabled on '${g.name}')`, 'error'); }
  }
  proxy(g: GameObject): LuaTable {
    const t = new LuaTable(); this.goOf.set(t, g); g.self = t; g.scriptFailed = false;
    const p = new LuaTable(); if (g.script) for (const d of this.schema(g.script)) p.set(d.key, g.props[d.key] ?? d.value); g.state.set('__props', p);
    t.meta = this.lua.table({
      __index: (o: LuaTable, k: string) => { const x = this.goOf.get(o)!; switch (k) { case 'name': return x.name; case 'x': return x.pos[0]; case 'y': return x.pos[1]; case 'z': return x.pos[2]; case 'flip': return x.flip; case 'frame': return x.frame; case 'emissive': return x.emit; case 'scale': return x.scale; case 'id': return x.id; case 'props': return x.state.get('__props'); } return this.methods.get(k) ?? x.state.get(k); },
      __newindex: (o: LuaTable, k: string, v: any) => { const x = this.goOf.get(o)!; switch (k) { case 'name': x.name = String(v); break; case 'x': x.pos[0] = v; break; case 'y': x.pos[1] = v; break; case 'z': x.pos[2] = v; break; case 'flip': x.flip = !!v; break; case 'frame': x.frame = v; break; case 'emissive': x.emit = v; break; case 'scale': x.scale = v; break; default: x.state.set(k, v); } },
    });
    return t;
  }
  start() { this.playing = true; this.dead.clear(); for (const g of this.eng.scene.objects) if (g.script) { this.proxy(g); this.invoke(g, 'start'); } }
  update(dt: number) {
    this.timeT.set('dt', dt); this.timeT.set('time', this.eng.time);
    for (const g of [...this.eng.scene.objects]) {
      if (g.script) { if (!g.self) { this.proxy(g); this.invoke(g, 'start'); } this.invoke(g, 'update', dt); }
      const ttl = g.state.get('__ttl'); if (ttl !== undefined) { g.state.set('__ttl', ttl - dt); if (ttl - dt <= 0) this.dead.add(g); }
    }
    if (this.dead.size) { for (const g of this.dead) { this.invoke(g, 'stop'); this.eng.scene.remove(g); } this.dead.clear(); }
  }
  stop() { for (const g of this.eng.scene.objects) if (g.script) this.invoke(g, 'stop'); this.playing = false; this.dead.clear(); this.eng.audio.stopAll(); }
  /** Make host (TypeScript) functions callable from Lua as `Name.fn(...)`. Lua tables are passed through unchanged; return values may be numbers, strings, booleans or tables. */
  expose(name: string, fns: Record<string, (...a: any[]) => any>) { const L = this.lua; L.G.set(name, L.table(fns)); }
  wrap(g: GameObject): LuaTable { return (g.self as LuaTable) ?? this.proxy(g); }

  private methods = new Map<string, any>([
    ['move', (o: LuaTable, dx: number, dz: number, speed: number, dt: number) => this.goOf.get(o)!.walk(dx ?? 0, dz ?? 0, speed ?? 3, dt ?? 1 / 60, this.eng.scene.world)],
    ['play', (o: LuaTable, name: string) => { const g = this.goOf.get(o)!, c = this.eng.assets.byName(name, 'clip'); if (!c) return false; g.animator ??= { clip: null, playing: true, t: 0 }; if (g.animator.clip !== c.id) { g.animator.clip = c.id; g.animator.t = 0; } g.animator.playing = true; return true; }],
    ['controller', (o: LuaTable, name: string) => { const g = this.goOf.get(o)!, c = this.eng.assets.byName(name, 'controller'); if (!c) return false; g.animator ??= { clip: null, playing: true, t: 0 }; if (g.animator.controller !== c.id) { g.animator.controller = c.id; g.animator.state = undefined; g.animator.t = 0; } g.animator.playing = true; return true; }],
    ['param', (o: LuaTable, k: string, v: any) => { const g = this.goOf.get(o)!; if (!g.animator) return; setParam(g.animator as AnimRun & { t: number }, String(k), typeof v === 'boolean' ? v : +v); }],
    ['burst', (o: LuaTable, n = 12) => { const g = this.goOf.get(o)!; if (g.emitter) { g.ps ??= new ParticleSystem(); g.ps.burst(g.emitter, [g.pos[0], g.pos[1] + 0.05, g.pos[2]], n); } }],
    ['emitting', (o: LuaTable, on: boolean) => { const g = this.goOf.get(o)!; if (g.emitter) g.emitter.on = !!on; }],
    ['destroy', (o: LuaTable) => { this.dead.add(this.goOf.get(o)!); }],
    ['distance', (o: LuaTable, p: LuaTable) => { const a = this.goOf.get(o)!, b = this.goOf.get(p); return b ? Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) : undefined; }],
  ]);

  /** An object can be clicked when its script has a `click` function or it carries a `props.pick` action string. */
  private pickable = (g: GameObject): boolean => !!g.props.pick || (!!g.script && this.module(g.script)?.mod?.get('click') !== undefined);
  private wirePointer() {
    const eng = this.eng;
    eng.input.onClick = (x, y) => {
      if (!this.playing) return; const g = eng.pickObject(x, y, this.pickable); if (!g) return;
      this.invoke(g, 'click'); this.onPick?.(g, String(g.props.pick ?? ''));
    };
    eng.input.onHover = (x, y) => {
      if (!this.playing) return; const g = x < 0 ? null : eng.pickObject(x, y, this.pickable);
      if (g === eng.hover) return; const old = eng.hover; eng.hover = g; eng.canvas.style.cursor = g ? 'pointer' : '';
      if (old) this.invoke(old, 'hover', false); if (g) this.invoke(g, 'hover', true); this.onHover?.(g);
    };
  }
  private toJS(v: any, depth = 0): any {
    if (v instanceof LuaTable) {
      if (depth > 12) return null; const ks = v.keys(), arr = ks.length > 0 && ks.every((k, i) => k === i + 1);
      if (arr) return ks.map((k) => this.toJS(v.get(k), depth + 1)); const o: Record<string, any> = {};
      for (const k of ks) { const x = this.toJS(v.get(k), depth + 1); if (x !== undefined) o[String(k)] = x; } return o;
    }
    return typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' ? v : undefined;
  }
  private fromJS(v: any, depth = 0): any {
    if (Array.isArray(v) && depth < 12) { const t = this.lua.table(); v.forEach((x, i) => t.set(i + 1, this.fromJS(x, depth + 1))); return t; }
    if (v && typeof v === 'object' && depth < 12) { const t = this.lua.table(); for (const k of Object.keys(v)) t.set(k, this.fromJS(v[k], depth + 1)); return t; }
    return v === null ? undefined : v;
  }
  private uiOpts(o: any, extra: Partial<UIOpts> = {}): UIOpts {
    const g = (k: string) => (o instanceof LuaTable ? o.get(k) : undefined), f = g('onclick');
    return { x: g('x'), y: g('y'), anchor: g('anchor'), size: g('size'), color: g('color'), bg: g('bg'), secs: g('secs'),
      onclick: f !== undefined ? () => { try { this.lua.call(f, []); } catch (e) { this.lua.depth = 0; this.log('UI: ' + this.msg(e), 'error'); } } : undefined, ...extra };
  }

  private install() {
    const L = this.lua, G = L.G, T = L.table.bind(L), eng = this.eng;
    const M = (...v: any[]) => new Multi(v);
    G.set('Time', this.timeT);
    G.set('Log', T({ info: (...a: any[]) => this.log(a.map((x) => L.tostr(x)).join(' '), 'log'), warn: (...a: any[]) => this.log(a.map((x) => L.tostr(x)).join(' '), 'warn'), error: (...a: any[]) => this.log(a.map((x) => L.tostr(x)).join(' '), 'error') }));
    G.set('Input', T({ down: (k: string) => eng.input.keys.has(keyCode(k)), pressed: (k: string) => eng.input.taps.has(keyCode(k)), axis: () => M(...eng.input.move()) }));
    G.set('Camera', T({
      follow: (o: LuaTable | undefined) => { eng.follow = o ? this.goOf.get(o) ?? null : null; }, rotate: (d: number) => { eng.yawT = (eng.yawT ?? eng.scene.env.cam.yaw) + d * Math.PI / 4; },
      toWorld: (mx: number, my: number) => { const y = eng.scene.env.cam.yaw, s = Math.sin(y), c = Math.cos(y); return M(c * mx - s * my, -s * mx - c * my); },
      setDistance: (d: number) => { eng.scene.env.cam.dist = Math.max(8, Math.min(40, d)); },
    }));
    G.set('World', T({ height: (x: number, z: number) => eng.scene.world.heightAt(x, z), walkable: (x: number, z: number) => eng.scene.world.walkable(x, z, eng.scene.world.heightAt(x, z)) }));
    G.set('Audio', T({
      play: (n: string, o?: LuaTable) => { const g = (k: string) => (o instanceof LuaTable ? o.get(k) : undefined), has = g('x') !== undefined || g('z') !== undefined; const v = eng.audio.play(String(n), { vol: g('vol'), pitch: g('pitch'), loop: g('loop'), bus: g('bus'), pos: has ? [g('x') ?? 0, g('y') ?? 0, g('z') ?? 0] : undefined, ref: g('ref') }); return !!v; },
      music: (n?: string, o?: LuaTable) => { eng.audio.music(n ? String(n) : '', { fade: o instanceof LuaTable ? o.get('fade') : undefined, vol: o instanceof LuaTable ? o.get('vol') : undefined }); },
      stop: () => { eng.audio.stopAll(); }, volume: (bus: string, v: number) => { eng.audio.setVolume(bus as any, v); },
    }));
    G.set('Env', T({
      /** Env.flash(k, r, g, b, decay): flash the screen. */
      flash: (k = 1, r = 1, g = 1, b = 1, decay = 4) => eng.flash(Number(k), [Number(r), Number(g), Number(b)], Number(decay)),
      set: (key: string, v: number) => { if (['tod', 'bloom', 'vig', 'fog'].includes(key)) (eng.scene.env as any)[key] = Number(v); },
      get: (key: string) => { const x = (eng.scene.env as any)[key]; return typeof x === 'number' ? x : undefined; },
    }));
    G.set('UI', T({
      label: (id: string, text: string, o?: LuaTable) => eng.ui.label(String(id), String(text), this.uiOpts(o)),
      button: (id: string, text: string, o?: LuaTable) => eng.ui.button(String(id), String(text), this.uiOpts(o)),
      world: (id: string, text: string, x: number, y: number, z: number, o?: LuaTable) => eng.ui.world(String(id), String(text), [Number(x), Number(y), Number(z)], this.uiOpts(o)),
      toast: (text: string, secs?: number, o?: LuaTable) => eng.ui.toast(String(text), secs === undefined ? 2.5 : Number(secs), this.uiOpts(o)),
      caption: (text: string, secs?: number) => eng.ui.caption(String(text ?? ''), secs === undefined ? 4 : Number(secs)),
      remove: (id: string) => eng.ui.remove(String(id)), clear: () => eng.ui.clear(),
    }));
    G.set('Save', T({
      /** Save.write(slot, table [, label]) -> true when it reached persistent storage. */
      write: (slot: string, t: any, label?: string) => eng.saves.write(String(slot), this.toJS(t) ?? {}, label === undefined ? '' : String(label)),
      read: (slot: string) => { const r = eng.saves.read(String(slot)); return r ? this.fromJS(r.data) : undefined; },
      has: (slot: string) => !!eng.saves.read(String(slot)), remove: (slot: string) => eng.saves.remove(String(slot)),
      list: () => { const t = L.table(); eng.saves.list().forEach((s, i) => t.set(i + 1, s)); return t; },
    }));
    G.set('Pick', T({ at: (x: number, y: number) => { const g = eng.pickObject(Number(x), Number(y), this.pickable); return g ? this.wrap(g) : undefined; } }));
    G.set('Scene', T({
      find: (n: string) => { const g = eng.scene.find(n); return g ? this.wrap(g) : undefined; },
      destroy: (o: LuaTable) => { const g = this.goOf.get(o); if (g) this.dead.add(g); },
      spawn: (o: LuaTable) => {
        const g = eng.scene.create(String(o.get('name') ?? 'Spawned'), [o.get('x') ?? 0, o.get('y') ?? 0, o.get('z') ?? 0]), s = eng.assets.byName(String(o.get('sprite') ?? ''), 'sprite'), pr = o.get('preset');
        if (s) { g.sprite = s.id; g.size = [s.data.fw / 16, s.data.fh / 16]; } const pk = o.get('pick'), tp = o.get('tip'); if (typeof pk === 'string' && pk) g.props.pick = pk; if (typeof tp === 'string') g.props.tip = tp; if (typeof pr === 'string' && PRESETS[pr]) g.emitter = emitterFrom(pr);
        const sc = eng.assets.byName(String(o.get('script') ?? ''), 'script'); if (sc) g.script = sc.id; if (o.get('life') !== undefined) g.state.set('__ttl', o.get('life'));
        eng.scene.rebuildBlocked(); const p = this.proxy(g); if (g.script) this.invoke(g, 'start'); return p;
      },
    }));
  }
}
