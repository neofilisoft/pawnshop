import { Engine } from '../../engine';
import { Input as NInput } from '../../input';
import { GameObject } from '../../scene';
import { Kind, STEP } from '../../world';
import { emitterFrom } from '../../particles';
import { newHellWorld, type HellMap } from '../../worldgen';
import { paintURL } from '../../sprite';
import { drawMonster, monsterDims, type MonsterKind } from '../noti/hell';
import { W, H, TILE, type EnemyKind, type Input, type Run } from './logic';

/** Run coordinates (960x600 px) map to world units at 32 px per tile, offset into the arena floor. */
const U = TILE, OX = 3, OZ = 3;
const KIND: Record<EnemyKind, MonsterKind> = { imp: 'demon', spitter: 'eyes', brute: 'beast', wraith: 'ghost', boss: 'demon' };
const SIZE: Record<EnemyKind, number> = { imp: 3, spitter: 3, brute: 4, wraith: 3.4, boss: 9 };
const wx = (x: number) => OX + x / U, wz = (y: number) => OZ + y / U;

/** The Hell Lord arena rendered by the NoTi engine: lit terrain, box pillars, shadows, point lights, bloom. Game rules stay in Run. */
export class Hell3D {
  eng: Engine; run: Run | null = null; inp: Input; overlay: CanvasRenderingContext2D | null;
  private sc: Engine['scene']; private spr: Record<string, string> = {}; private lord: GameObject; private orb: string; private soul: string;
  private enemyObj = new Map<number, GameObject>(); private shotPool: GameObject[] = []; private pickPool: GameObject[] = []; private lights: GameObject[] = []; private pLight: GameObject; private t = 0; private cb: () => void; private mapRef: HellMap | null = null; private flames: GameObject[] = []; private embers: GameObject[] = []; private mini: HTMLCanvasElement | null = null; private room = -1;
  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, inp: Input, onFrame: () => void) {
    this.inp = inp; this.cb = onFrame; const ni = new NInput(canvas); ni.enabled = false; const eng = (this.eng = new Engine(canvas, ni)); const sc = (this.sc = eng.scene);
    this.overlay = overlay.getContext('2d');
    const env = sc.env; env.tod = 0.3; env.auto = false; env.cam = { yaw: 0, pitch: 0.72, dist: 30, fov: 0.62 }; env.bloom = 1.25; env.vig = 0.55; env.fog = 0.9; env.dof.on = false; eng.hellK = 1; eng.film = 0.3; eng.ao = 0.6;
    eng.target = [OX + W / U / 2, 0, OZ + H / U / 2]; eng.prevTarget = [...eng.target] as typeof eng.target;
    const A = eng.assets; A.load([]); const mk = (n: string, d: { url: string; fw: number; fh: number }) => A.add('sprite', n, d).id;
    for (const k of ['demon', 'eyes', 'beast', 'ghost'] as MonsterKind[]) { const [mw, mh] = monsterDims(k); this.spr[k] = mk('hr-' + k, paintURL(mw, mh, 1, (x) => drawMonster(x, k))); }
    this.spr.lord = mk('hr-lord', paintURL(16, 16, 1, (x) => {
      const r = (col: string, a: number, b: number, ww: number, hh: number) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); };
      r('#1a0610', 4, 7, 8, 8); r('#2a0a1c', 3, 9, 10, 6); r('#d9b08c', 5, 2, 6, 6); r('#111', 6, 4, 1, 2); r('#111', 9, 4, 1, 2); r('#ffcc33', 6, 4, 1, 1); r('#ffcc33', 9, 4, 1, 1);
      r('#7a0a14', 3, 0, 2, 3); r('#7a0a14', 11, 0, 2, 3); r('#c8a020', 5, 1, 6, 1); r('#8a1020', 6, 9, 4, 5); r('#ffb030', 7, 10, 2, 2);
    }));
    const orb = (c0: string) => paintURL(8, 8, 1, (x) => { const g = x.createRadialGradient(4, 4, 0, 4, 4, 4); g.addColorStop(0, '#fff'); g.addColorStop(0.5, c0); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 8, 8); });
    this.orb = mk('hr-orb', orb('#ff9a30')); this.spr.eorb = mk('hr-eorb', orb('#b030ff')); this.soul = mk('hr-soul', orb('#7fe0ff')); this.spr.heal = mk('hr-heal', orb('#ff4a6a'));
    this.lord = sc.create('Lord', [0, 0, 0]); this.lord.sprite = this.spr.lord; this.lord.size = [1.3, 1.3]; this.lord.emit = 0.35;
    this.pLight = sc.create('PL', [0, 0, 0]); this.pLight.light = { color: [1, 0.55, 0.25], radius: 8, flicker: 0.15, offY: 1.2 };
    for (let i = 0; i < 7; i++) { const l = sc.create('L' + i, [0, -50, 0]); l.light = { color: [1, 0.5, 0.2], radius: 4, flicker: 0, offY: 0.6 }; this.lights.push(l); }
    for (let i = 0; i < 160; i++) { const g = sc.create('S' + i, [0, -50, 0]); g.size = [0.5, 0.5]; g.shadow = false; g.emit = 1; this.shotPool.push(g); }
    for (let i = 0; i < 80; i++) { const g = sc.create('P' + i, [0, -50, 0]); g.size = [0.4, 0.4]; g.shadow = false; g.emit = 1; this.pickPool.push(g); }
    eng.mode = 'play'; eng.onUpdate = (dt) => this.update(dt); eng.onFrame = () => { this.draw(); this.cb(); }; eng.start();
  }
  /** Screen pixel (canvas CSS space) to run coordinates by intersecting the camera ray with the floor plane. */
  aim(px: number, py: number): [number, number] {
    const { o, d } = this.eng.ray(px, py); if (d[1] >= -1e-4) return [W / 2, H / 2]; const t = -o[1] / d[1];
    return [(o[0] + d[0] * t - OX) * U, (o[2] + d[2] * t - OZ) * U];
  }
  /** Swap in the generated hell map of the current room: terrain (streamed per chunk), pillars, flame and ember emitters, minimap. */
  private loadMap(R: Run) {
    const m = R.map, sc = this.sc; this.mapRef = m; sc.world = newHellWorld(m); sc.terrainRev++; sc.clearBoxes();
    for (const p of m.pillars) { const y = sc.world.heightAt(p.x, p.z); sc.addBox({ x: p.x + 0.15, y, z: p.z + 0.15, w: 0.7, h: p.h, d: 0.7, color: [0.3, 0.1, 0.09], emit: 0 }); sc.addBox({ x: p.x + 0.05, y: y + p.h, z: p.z + 0.05, w: 0.9, h: 0.25, d: 0.9, color: [1, 0.35, 0.08], emit: 1.3 }); }
    for (const g of [...this.flames, ...this.embers]) sc.remove(g); this.flames = []; this.embers = [];
    for (const [fx, fz] of m.flames) { const g = sc.create('F', [fx, sc.world.heightAt(fx, fz), fz]); g.prev = [...g.pos] as typeof g.pos; g.props = { x: fx, z: fz }; this.flames.push(g); }
    for (const [fx, fz] of m.embers) { const g = sc.create('M', [fx, sc.world.heightAt(fx, fz) + 0.1, fz]); g.prev = [...g.pos] as typeof g.pos; g.props = { x: fx, z: fz }; this.embers.push(g); }
    const mc = document.createElement('canvas'); mc.width = m.w; mc.height = m.d; const x = mc.getContext('2d')!; const id = x.createImageData(m.w, m.d);
    for (let i = 0; i < m.w * m.d; i++) { const k = m.kind[i], c = k === Kind.Lava ? [255, 90, 20] : k === Kind.Ash ? [110, 90, 90] : [60, 30, 28]; id.data.set([c[0], c[1], c[2], 200], i * 4); } x.putImageData(id, 0, 0); this.mini = mc;
  }
  private update(dt: number) {
    const R = this.run; this.t += dt; if (!R) return;
    if (this.room !== R.room || this.mapRef !== R.map) { this.room = R.room; this.loadMap(R); }
    R.step(dt, this.inp);
  }
  private hide(g: GameObject) { g.sprite = null; g.pos[1] = -50; }
  private sync(R: Run) {
    const sc = this.sc, eng = this.eng, t = this.t;
    // player
    const l = this.lord, flick = R.inv > 0 && Math.floor(t * 20) % 2 === 0;
    l.sprite = flick ? null : this.spr.lord; l.pos = [wx(R.px), Math.max(this.sc.world.heightAt(wx(R.px), wz(R.py)), -0.7), wz(R.py)]; l.flip = Math.cos(R.face) < 0; l.prev = [...l.pos] as typeof l.pos; this.pLight.pos = [l.pos[0], l.pos[1], l.pos[2]]; this.pLight.prev = [...this.pLight.pos] as typeof l.pos;
    // enemies
    const seen = new Set<number>();
    for (const e of R.enemies) {
      seen.add(e.id); let g: GameObject | undefined = this.enemyObj.get(e.id);
      if (!g) { g = sc.create('E' + e.id, [0, 0, 0]); g.sprite = this.spr[KIND[e.kind]]; const [mw, mh] = monsterDims(KIND[e.kind]); g.size = [(mw * SIZE[e.kind]) / U * 1.9, (mh * SIZE[e.kind]) / U * 1.9]; this.enemyObj.set(e.id, g); }
      g.pos = [wx(e.x), Math.max(this.sc.world.heightAt(wx(e.x), wz(e.y)), -0.7), wz(e.y)]; g.prev = [...g.pos] as typeof g.pos; g.tint = e.hit > 0 ? [3, 3, 3] : e.kind === 'boss' ? [1.4, 0.7, 0.7] : [1, 1, 1]; g.emit = e.hit > 0 ? 1 : 0.3; g.flip = Math.cos(e.t * 2) < 0;
    }
    for (const [id, g] of this.enemyObj) if (!seen.has(id)) { sc.remove(g); this.enemyObj.delete(id); }
    // shots, pickups
    this.shotPool.forEach((g, i) => { const b = R.shots[i]; if (!b) { if (g.sprite) this.hide(g); return; } g.sprite = b.mine ? this.orb : this.spr.eorb; const s = Math.max(0.5, b.r * 0.22); g.size = [s, s]; g.pos = [wx(b.x), Math.max(this.sc.world.heightAt(wx(b.x), wz(b.y)), -0.7) + 0.8, wz(b.y)]; g.prev = [...g.pos] as typeof g.pos; });
    this.pickPool.forEach((g, i) => { const p = R.pickups[i]; if (!p) { if (g.sprite) this.hide(g); return; } g.sprite = p.kind === 'soul' ? this.soul : this.spr.heal; g.pos = [wx(p.x), Math.max(this.sc.world.heightAt(wx(p.x), wz(p.y)), -0.7) + 0.5 + Math.sin(t * 5 + i) * 0.1, wz(p.y)]; g.prev = [...g.pos] as typeof g.pos; });
    // lights: nearest player shots and the boss
    const src: { x: number; y: number; c: [number, number, number]; r: number }[] = [];
    for (const e of R.enemies) if (e.kind === 'boss') src.push({ x: e.x, y: e.y, c: [1, 0.2, 0.15], r: 9 });
    const near = this.flames.map((g) => ({ g, d: Math.hypot(g.pos[0] - l.pos[0], g.pos[2] - l.pos[2]) })).sort((a, b) => a.d - b.d).slice(0, 2); for (const n of near) if (n.d < 22) src.push({ x: (n.g.pos[0] - OX) * U, y: (n.g.pos[2] - OZ) * U, c: [1, 0.45, 0.12], r: 7 });
    for (const b of R.shots) { if (src.length >= this.lights.length) break; src.push({ x: b.x, y: b.y, c: b.mine ? [1, 0.6, 0.2] : [0.7, 0.2, 1], r: 3.5 }); }
    this.lights.forEach((g, i) => { const s = src[i]; if (!s) { g.light!.radius = 0.01; g.pos = [0, -50, 0]; return; } g.pos = [wx(s.x), Math.max(this.sc.world.heightAt(wx(s.x), wz(s.y)), -0.7), wz(s.y)]; g.prev = [...g.pos] as typeof g.pos; g.light!.color = s.c; g.light!.radius = s.r; });
    // emitters only run near the player (streams with the terrain chunks)
    const px = l.pos[0], pz = l.pos[2];
    for (const g of this.flames) { const on = Math.hypot(g.pos[0] - px, g.pos[2] - pz) < 38; if (on && !g.emitter) { g.emitter = { ...emitterFrom('Fire'), rate: 26, max: 70, size: [0.9, 0.1], life: [0.6, 1.2], speed: [0.8, 1.6] }; } else if (!on && g.emitter) g.emitter = null; }
    for (const g of this.embers) { const on = Math.hypot(g.pos[0] - px, g.pos[2] - pz) < 34; if (on && !g.emitter) { g.emitter = { ...emitterFrom('Sparks'), rate: 5, max: 40, gravity: -1.3, speed: [0.6, 1.8], life: [1.4, 2.6], size: [0.14, 0.03], spread: 60, radius: 0.3 }; } else if (!on && g.emitter) g.emitter = null; }
    // camera follows the player (the arena is far bigger than the screen), with shake and hurt flash
    const tg = eng.target; tg[0] += (px - tg[0]) * 0.12; tg[2] += (pz - tg[2]) * 0.12; tg[1] = 0; if (R.shake > 0) tg[0] += (Math.random() - 0.5) * R.shake * 0.03; if (R.hurt > 0.2) eng.flash(0.5, [1, 0.1, 0.1], 6);
    if (R.state === 'dead') eng.grade = [1, 0.6, 0.6];
  }
  private draw() {
    const R = this.run, ov = this.overlay, eng = this.eng; if (!ov) return; const c = ov.canvas, cw = eng.cw, ch = eng.ch;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    ov.clearRect(0, 0, cw, ch); if (!R) return; this.sync(R);
    const P = (x: number, y: number, h = 0) => eng.project([wx(x), h, wz(y)]);
    ov.globalCompositeOperation = 'lighter';
    for (const f of R.fx) { const p = P(f.x, f.y, 0.4); if (!p) continue; ov.globalAlpha = f.life / f.max; ov.fillStyle = f.c; const s = f.r * (cw / 960) * 1.4; ov.fillRect(p[0], p[1], s, s); } ov.globalAlpha = 1;
    for (const r of R.rings) { const p = P(r.x, r.y, 0.05), q = P(r.x + r.r, r.y, 0.05); if (!p || !q) continue; ov.strokeStyle = r.c; ov.lineWidth = 5 * (1 - r.r / r.max) + 1; ov.beginPath(); ov.ellipse(p[0], p[1], Math.abs(q[0] - p[0]), Math.abs(q[0] - p[0]) * 0.62, 0, 0, 6.28); ov.stroke(); }
    ov.globalCompositeOperation = 'source-over';
    for (const e of R.enemies) if (e.hp < e.max) { const p = P(e.x, e.y, 0), top = P(e.x, e.y, e.kind === 'boss' ? 4 : 1.8); if (!p || !top) continue; const w = e.kind === 'boss' ? 120 : 34; ov.fillStyle = '#000a'; ov.fillRect(p[0] - w / 2, top[1] - 8, w, 4); ov.fillStyle = e.kind === 'boss' ? '#ff3030' : '#e8a030'; ov.fillRect(p[0] - w / 2, top[1] - 8, w * Math.max(0, e.hp / e.max), 4); }
    if (this.mini && this.mapRef) { const m = this.mapRef, sw = 170, sh = (sw * m.d) / m.w, x0 = cw - sw - 12, y0 = 12; ov.globalAlpha = 0.85; ov.drawImage(this.mini, x0, y0, sw, sh); ov.globalAlpha = 1; ov.strokeStyle = '#7a2a20'; ov.strokeRect(x0, y0, sw, sh);
      const mp = (x: number, y: number): [number, number] => [x0 + ((x / U + m.border) / m.w) * sw, y0 + ((y / U + m.border) / m.d) * sh];
      for (const e of R.enemies) { const [a, b] = mp(e.x, e.y); ov.fillStyle = e.kind === 'boss' ? '#ff2020' : '#e8e0d0'; ov.fillRect(a - 1, b - 1, e.kind === 'boss' ? 5 : 2, e.kind === 'boss' ? 5 : 2); }
      const [pa, pb] = mp(R.px, R.py); ov.fillStyle = '#7fe0ff'; ov.beginPath(); ov.arc(pa, pb, 3, 0, 6.28); ov.fill(); }
    for (const q of R.spawnQ) { const p = P(q.x, q.y, 0.02); if (!p) continue; ov.strokeStyle = 'rgba(255,90,30,0.8)'; ov.beginPath(); ov.ellipse(p[0], p[1], 22 + Math.sin(this.t * 12) * 4, 12, 0, 0, 6.28); ov.stroke(); }
  }
  dispose() { this.eng.stop(); }
}
