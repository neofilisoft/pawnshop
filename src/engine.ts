import { V3, clamp, lerp, mix3, norm, perspective, lookAt, mul } from './math';
import { Program, Target, compile } from './gl';
import * as S from './shaders';
import { Scene, GameObject } from './scene';
import { STEP, CHUNK } from './world';
import { AssetStore } from './assets';
import { Input } from './input';
import { ParticleSystem } from './particles';
import { AudioSys } from './audiosys';
import { UILayer } from './ui';
import { SaveStore } from './saves';
import { PickItem, hitTest, spriteBox } from './pick';

export const STEP_DT = 1 / 60;
export type Mode = 'edit' | 'play' | 'pause';
const MAXP = 12000, PS = 10;

export interface Profile { fps: number; low: number; ms: number; maxMs: number; update: number; render: number; draws: number; tris: number; particles: number; lights: number; frames: Float32Array; head: number }

export class Engine {
  gl: WebGL2RenderingContext; input: Input; scene = new Scene(); assets: AssetStore; mode: Mode = 'edit';
  target: V3 = [20, 0, 20]; prevTarget: V3 = [20, 0, 20]; follow: GameObject | null = null; yawT: number | null = null;
  audio = new AudioSys(); ui: UILayer; saves = new SaveStore(); hover: GameObject | null = null;
  /** Screen flash added after tone mapping: intensity k fades at `decay` per second. Use flash() to trigger it. */
  flashK = 0; grade: V3 = [1, 1, 1]; flashColor: V3 = [1, 1, 1]; flashDecay = 4;
  time = 0; onUpdate: (dt: number) => void = () => {}; onFrame: () => void = () => {};
  prof: Profile = { fps: 0, low: 0, ms: 0, maxMs: 0, update: 0, render: 0, draws: 0, tris: 0, particles: 0, lights: 0, frames: new Float32Array(120), head: 0 };
  vp: Float32Array = new Float32Array(16); camPos: V3 = [0, 0, 0]; cw = 1; ch = 1;
  private chunks = new Map<number, { vao: WebGLVertexArrayObject; buf: WebGLBuffer; count: number; lod: number; rev: number }>(); private terrainRev = -1;
  /** Terrain streaming knobs (tiles): chunks beyond viewDist are freed, beyond lodDist use the merged LOD mesh, at most chunkBudget meshes are built per frame once the first frame is up. */
  viewDist = 110; lodDist = 48; chunkBudget = 3; chunkStats = { drawn: 0, lod1: 0, culled: 0, built: 0, resident: 0 };
  private pT: Program; private pS: Program; private pP: Program; private pB: Program; private pBl: Program; private pC: Program;
  private emptyVao: WebGLVertexArrayObject; private partVao: WebGLVertexArrayObject; private partBuf: WebGLBuffer;
  private scn!: Target; private b1!: Target; private b2!: Target; private running = false;
  /** Rendering quality knobs. shadows: height-field shadows for sun and lamps; ao: screen-space AO strength; film: filmic tone-map blend; autoScale: adapt resolution to keep ~50 fps. */
  shadows = true; ao = 0.55; film = 0.35; autoScale = true; renderScale = 1;
  private htTex: WebGLTexture | null = null; private htRev = -1; private htBox = -1; private htW = 0; private htH = 0;
  private boxVao: WebGLVertexArrayObject | null = null; private boxBuf: WebGLBuffer | null = null; private boxCount = 0; private boxRevB = -1; private slow = 0; private fast = 0;
  private bufA = new Float32Array(MAXP * PS); private bufB = new Float32Array(MAXP * PS);

  constructor(public canvas: HTMLCanvasElement, input: Input) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is required'); this.gl = gl; this.input = input; this.ui = new UILayer(canvas.parentElement ?? document.body, (p) => this.project(p)); this.assets = new AssetStore(gl);
    this.pT = compile(gl, S.TERRAIN_VS, S.TERRAIN_FS); this.pS = compile(gl, S.SPRITE_VS, S.SPRITE_FS); this.pP = compile(gl, S.PARTICLE_VS, S.PARTICLE_FS);
    this.pB = compile(gl, S.FULL_VS, S.BRIGHT_FS); this.pBl = compile(gl, S.FULL_VS, S.BLUR_FS); this.pC = compile(gl, S.FULL_VS, S.COMPOSITE_FS);
    this.emptyVao = gl.createVertexArray()!; this.partVao = gl.createVertexArray()!; gl.bindVertexArray(this.partVao);
    this.partBuf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferData(gl.ARRAY_BUFFER, MAXP * PS * 4, gl.DYNAMIC_DRAW);
    [[3, 0], [4, 12], [3, 28]].forEach(([n, o], a) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, PS * 4, o); gl.vertexAttribDivisor(a, 1); });
    gl.bindVertexArray(null);
  }

  /** Fixed 60 Hz simulation, variable rate rendering with interpolation. Frame spikes are capped at 0.1 s. */
  start() {
    if (this.running) return; this.running = true; let last = performance.now(), acc = 0, fa = 0, fc = 0, upd = 0, rend = 0, n = 0;
    const frame = (now: number) => {
      if (!this.running) return;
      const raw = now - last, dt = Math.min(0.1, raw / 1000); last = now; acc += dt;
      const t0 = performance.now(); while (acc >= STEP_DT) { this.step(STEP_DT); acc -= STEP_DT; } this.input.taps.clear();
      const t1 = performance.now(); this.render(acc / STEP_DT); const t2 = performance.now();
      const p = this.prof; p.frames[p.head++ % 120] = raw; upd += t1 - t0; rend += t2 - t1; n++; fc++; fa += raw;
      if (this.autoScale) { if (raw > 24) { this.slow++; this.fast = 0; } else if (raw < 15) { this.fast++; this.slow = 0; } else this.slow = this.fast = 0; if (this.slow > 40 && this.renderScale > 0.6) { this.renderScale = Math.max(0.6, this.renderScale - 0.1); this.slow = 0; } else if (this.fast > 240 && this.renderScale < 1) { this.renderScale = Math.min(1, this.renderScale + 0.1); this.fast = 0; } }
      if (fa >= 500) {
        p.fps = (fc * 1000) / fa; p.ms = fa / fc; p.update = upd / n; p.render = rend / n;
        const s = Array.from(p.frames).filter((v) => v > 0).sort((a, b) => a - b); p.maxMs = s[s.length - 1] ?? 0; p.low = s.length ? 1000 / s[Math.min(s.length - 1, Math.floor(s.length * 0.99))] : 0;
        fa = fc = n = 0; upd = rend = 0;
      }
      this.ui.update(dt); this.onFrame(); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /** Stop the render loop (a later start() resumes it). */
  stop() { this.running = false; this.ui.destroy(); }

  /** Flash the whole screen. k is the peak intensity (about 0.3 is a soft pulse, 1 is blinding), color is RGB 0..1, decay is how fast it fades (per second). */
  flash(k = 1, color: V3 = [1, 1, 1], decay = 4) { this.flashK = Math.max(0, k); this.flashColor = color; this.flashDecay = Math.max(0.01, decay); }

  /** The nearest sprite object under a canvas pixel, optionally limited by a filter. */
  pickObject(sx: number, sy: number, only: (g: GameObject) => boolean = () => true): GameObject | null {
    const items: PickItem<GameObject>[] = [];
    for (const g of this.scene.objects) {
      if (!g.sprite || !only(g)) continue;
      const hi = g.size[1] * g.scale, b = this.project([g.pos[0], g.pos[1], g.pos[2]]), t = this.project([g.pos[0], g.pos[1] + hi, g.pos[2]]);
      if (!b || !t) continue;
      items.push({ ...spriteBox(b[0], b[1], t[1], g.size[0] / Math.max(0.01, g.size[1])), depth: b[2], ref: g });
    }
    return hitTest(items, sx, sy);
  }

  private step(dt: number) {
    this.flashK = Math.max(0, this.flashK - dt * this.flashDecay);
    if (this.mode === 'pause') return;
    const sc = this.scene, env = sc.env, cam = env.cam; this.time += dt; this.prevTarget = [...this.target] as V3;
    for (const g of sc.objects) g.prev = [...g.pos] as V3;
    if (this.mode === 'play') { this.onUpdate(dt); if (env.auto) env.tod = (env.tod + dt / env.daySeconds) % 1; }
    for (const g of sc.objects) {
      g.animate(dt, this.assets);
      if (g.emitter) { g.ps ??= new ParticleSystem(); g.ps.update(dt, g.emitter, [g.pos[0], g.pos[1] + 0.05, g.pos[2]]); } else g.ps = null;
    }
    if (this.yawT !== null) { cam.yaw += (this.yawT - cam.yaw) * Math.min(1, dt * 8); if (Math.abs(this.yawT - cam.yaw) < 1e-4) { cam.yaw = this.yawT; this.yawT = null; } }
    const f = this.mode === 'play' ? this.follow ?? sc.byId(env.follow) ?? null : null;
    this.audio.listen(this.target, cam.yaw); if (this.mode === 'play') this.audio.tickSources(sc.objects);
    if (f) for (let k = 0; k < 3; k++) this.target[k] += (f.pos[k] + (k === 1 ? 0.6 : 0) - this.target[k]) * Math.min(1, dt * 5);
  }

  focusOn(p: V3) { this.target = [p[0], p[1] + 0.6, p[2]]; this.prevTarget = [...this.target] as V3; }
  project(p: V3): [number, number, number] | null {
    const v = this.vp, w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; if (w <= 0.01) return null;
    const x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12], y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13];
    return [(x / w * 0.5 + 0.5) * this.cw, (1 - (y / w * 0.5 + 0.5)) * this.ch, w];
  }
  ray(sx: number, sy: number): { o: V3; d: V3 } {
    const c = this.scene.env.cam, t = this.target, o = this.camPos, f = norm([t[0] - o[0], t[1] - o[1], t[2] - o[2]]), r: V3 = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
    const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], th = Math.tan(c.fov / 2), nx = (sx / this.cw) * 2 - 1, ny = 1 - (sy / this.ch) * 2, a = th * (this.cw / this.ch);
    return { o, d: norm([f[0] + r[0] * nx * a + u[0] * ny * th, f[1] + r[1] * nx * a + u[1] * ny * th, f[2] + r[2] * nx * a + u[2] * ny * th]) };
  }
  /** First terrain tile hit by a screen ray, by marching along it. */
  pickTile(sx: number, sy: number): [number, number] | null {
    const { o, d } = this.ray(sx, sy), w = this.scene.world;
    for (let t = 0; t < 200; t += 0.2) { const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t; if (w.inside(Math.floor(x), Math.floor(z)) && y <= w.heightAt(x, z)) return [Math.floor(x), Math.floor(z)]; }
    return null;
  }

  /** 0..1: blends the whole lighting model toward a blood-red underworld (used by the secret "hell" mode). */
  hellK = 0;
  private env() {
    const e = this.scene.env, a = e.tod * Math.PI * 2, c = -Math.cos(a), day = clamp(c * 1.7 + 0.4, 0, 1), dusk = clamp(1 - Math.abs(c) * 3.2, 0, 1);
    const out = {
      day, sunD: norm([Math.sin(a) * 0.8, 0.25 + Math.max(c, 0) * 0.9, 0.5]), sunC: mix3(mix3([0.14, 0.18, 0.38], [0.8, 0.72, 0.58], day), [1.2, 0.55, 0.28], dusk * 0.5),
      amb: mix3([0.1, 0.12, 0.22], [0.4, 0.44, 0.52], day), sky: mix3(mix3([0.04, 0.05, 0.11], [0.62, 0.78, 0.9], day), [0.9, 0.5, 0.35], dusk * 0.45), tint: mix3([0.86, 0.92, 1.12], [1.02, 1, 0.98], day),
    };
    const k = this.hellK; if (k > 0) { out.sky = mix3(out.sky, [0.2, 0.05, 0.05], k * 0.8); out.sunC = mix3(out.sunC, [0.9, 0.38, 0.28], k * 0.8); out.amb = mix3(out.amb, [0.3, 0.12, 0.12], k * 0.8); out.tint = mix3(out.tint, [1.0, 0.82, 0.8], k * 0.8); }
    return out;
  }
  private rebuild(W: number, H: number) { for (const t of [this.scn, this.b1, this.b2]) t?.dispose(); this.scn = new Target(this.gl, W, H, 'tex'); this.b1 = new Target(this.gl, W >> 1, H >> 1, false); this.b2 = new Target(this.gl, W >> 1, H >> 1, false); }

  private setScene(p: Program, env: ReturnType<Engine['env']>, VP: Float32Array, cp: V3, L: { pos: V3; color: V3; radius: number; flicker: number; phase: number }[]) {
    const gl = this.gl, c = this.scene.env.cam; gl.uniformMatrix4fv(p.u('uVP'), false, VP); gl.uniform3fv(p.u('uCam'), cp); gl.uniform3fv(p.u('uFog'), env.sky);
    gl.uniform2f(p.u('uFogR'), c.dist * this.scene.env.fog, c.dist * this.scene.env.fog * 2); gl.uniform3fv(p.u('uAmb'), env.amb); gl.uniform3fv(p.u('uSunC'), env.sunC); gl.uniform3fv(p.u('uSunD'), env.sunD);
    const lp = new Float32Array(32), lc = new Float32Array(24), boost = 1 + (1 - env.day) * 1.6;
    L.forEach((l, i) => { const f = boost * (1 + l.flicker * (Math.sin(this.time * 13 + l.phase) * 0.5 + Math.sin(this.time * 7.3 + l.phase * 2) * 0.5) * 0.5); lp.set([...l.pos, l.radius], i * 4); lc.set([l.color[0] * f, l.color[1] * f, l.color[2] * f], i * 3); });
    gl.uniform1i(p.u('uN'), L.length); gl.uniform4fv(p.u('uLP'), lp); gl.uniform3fv(p.u('uLC'), lc);
    gl.uniform1i(p.u('uHT'), 3); gl.uniform2f(p.u('uHS'), this.htW, this.htH); gl.uniform1f(p.u('uShOn'), this.shadows ? 1 : 0);
  }

  /** Streams, culls and draws terrain chunks. Returns [draw calls, triangles]. */
  private drawTerrain(VP: Float32Array, tg: V3): [number, number] {
    const gl = this.gl, w = this.scene.world, st = this.chunkStats; st.drawn = st.lod1 = st.culled = st.built = 0; let tris = 0;
    const nx = w.chunksX(), nz = w.chunksZ(), vis: { k: number; cx: number; cz: number; d: number }[] = [];
    for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) {
      const k = cz * nx + cx, mx = cx * CHUNK + CHUNK / 2, mz = cz * CHUNK + CHUNK / 2, d = Math.hypot(mx - tg[0], mz - tg[2]) - CHUNK * 0.7;
      const c = this.chunks.get(k);
      if (d > this.viewDist) { if (c) { gl.deleteVertexArray(c.vao); gl.deleteBuffer(c.buf); this.chunks.delete(k); } st.culled++; continue; }
      const x0 = cx * CHUNK, x1 = x0 + CHUNK, z0 = cz * CHUNK, z1 = z0 + CHUNK; let out = false;
      for (let pl = 0; pl < 5 && !out; pl++) {
        let all = true;
        for (let q = 0; q < 8 && all; q++) {
          const px = q & 1 ? x1 : x0, py = q & 2 ? 9 : -2, pz = q & 4 ? z1 : z0, cw = VP[3] * px + VP[7] * py + VP[11] * pz + VP[15];
          const X = VP[0] * px + VP[4] * py + VP[8] * pz + VP[12], Y = VP[1] * px + VP[5] * py + VP[9] * pz + VP[13];
          const o = pl === 0 ? X < -cw : pl === 1 ? X > cw : pl === 2 ? Y < -cw : pl === 3 ? Y > cw : cw < 0.5; if (!o) all = false;
        }
        if (all) out = true;
      }
      if (out) { st.culled++; continue; }
      vis.push({ k, cx, cz, d });
    }
    vis.sort((a, b) => a.d - b.d); let budget = this.chunks.size === 0 ? 1e9 : this.chunkBudget;
    for (const c of vis) {
      const lod = c.d > this.lodDist ? 1 : 0; let m = this.chunks.get(c.k);
      if ((!m || m.rev !== this.terrainRev || m.lod !== lod) && (budget > 0 || !m)) { if (budget <= 0 && !m) continue; m = { ...w.buildChunk(gl, c.cx, c.cz, lod, m), lod, rev: this.terrainRev }; this.chunks.set(c.k, m); budget--; st.built++; }
      if (!m) continue; gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.count); st.drawn++; if (m.lod) st.lod1++; tris += m.count / 3;
    }
    st.resident = this.chunks.size; return [st.drawn, tris];
  }

  /** Height field texture (terrain plus boxes) used by the shaders to cast shadows. */
  private uploadHeights() {
    const gl = this.gl, sc = this.scene, w = sc.world;
    if (this.htTex && this.htRev === sc.terrainRev && this.htBox === sc.boxRev) return;
    const f = new Float32Array(w.w * w.d); for (let i = 0; i < f.length; i++) f[i] = w.h[i] * STEP;
    for (const b of sc.boxes) for (let z = Math.floor(b.z); z < Math.ceil(b.z + b.d); z++) for (let x = Math.floor(b.x); x < Math.ceil(b.x + b.w); x++) if (w.inside(x, z)) { const i = w.idx(x, z); f[i] = Math.max(f[i], b.y + b.h); }
    if (!this.htTex) this.htTex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.htTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w.w, w.d, 0, gl.RED, gl.FLOAT, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.htW = w.w; this.htH = w.d; this.htRev = sc.terrainRev; this.htBox = sc.boxRev; gl.activeTexture(gl.TEXTURE0);
  }

  /** Box meshes (6 faces, per-face shade) in the terrain vertex layout plus one emissive float. */
  private buildBoxes() {
    const gl = this.gl, sc = this.scene; if (this.boxRevB === sc.boxRev && this.boxVao) return; this.boxRevB = sc.boxRev;
    const v: number[] = [], face = (p: V3[], n: V3, c: V3, k: number, e: number) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i], ...n, c[0] * k, c[1] * k, c[2] * k, e); };
    for (const b of sc.boxes) {
      const x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h, z0 = b.z, z1 = b.z + b.d, c = b.color, e = b.emit;
      face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], c, 1.05, e);
      face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], c, 0.82, e); face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], c, 0.62, e);
      face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], c, 0.74, e); face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], c, 0.68, e);
    }
    if (!this.boxVao) { this.boxVao = gl.createVertexArray()!; this.boxBuf = gl.createBuffer()!; }
    gl.bindVertexArray(this.boxVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.boxBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
    for (let a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 40, a * 12); } gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 40, 36);
    gl.bindVertexArray(null); this.boxCount = v.length / 10;
  }

  private render(alpha: number) {
    const gl = this.gl, c = this.canvas, dpr = Math.min(devicePixelRatio || 1, 2) * this.renderScale, sc = this.scene, ev = sc.env, cam = ev.cam;
    this.cw = c.clientWidth; this.ch = c.clientHeight;
    const W = Math.max(2, Math.floor(this.cw * dpr)), H = Math.max(2, Math.floor(this.ch * dpr));
    if (W !== c.width || H !== c.height || !this.scn) { c.width = W; c.height = H; this.rebuild(W, H); }
    this.terrainRev = sc.terrainRev;
    this.uploadHeights(); this.buildBoxes(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.htTex); gl.activeTexture(gl.TEXTURE0);
    const env = this.env(), tg: V3 = [lerp(this.prevTarget[0], this.target[0], alpha), lerp(this.prevTarget[1], this.target[1], alpha), lerp(this.prevTarget[2], this.target[2], alpha)];
    const cp: V3 = [tg[0] + cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw), tg[1] + cam.dist * Math.sin(cam.pitch), tg[2] + cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw)];
    const VP = mul(perspective(cam.fov, W / H, 0.5, 160), lookAt(cp, tg)), right: V3 = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
    this.vp = VP; this.camPos = cp; let draws = 0, tris = 0;
    const fwd = norm([tg[0] - cp[0], tg[1] - cp[1], tg[2] - cp[2]]);
    const lights = sc.objects.filter((g) => g.light).map((g) => ({ pos: [g.pos[0], g.pos[1] + g.light!.offY, g.pos[2]] as V3, color: g.light!.color, radius: g.light!.radius, flicker: g.light!.flicker, phase: g.id * 1.7 }))
      .sort((a, b) => d2(a.pos, tg) - d2(b.pos, tg)).slice(0, 8);
    const pos = (g: GameObject): V3 => [lerp(g.prev[0], g.pos[0], alpha), lerp(g.prev[1], g.pos[1], alpha), lerp(g.prev[2], g.pos[2], alpha)];

    this.scn.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.clearColor(env.sky[0], env.sky[1], env.sky[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pT.p); this.setScene(this.pT, env, VP, cp, lights); gl.uniform1f(this.pT.u('uT'), this.time); const td = this.drawTerrain(VP, tg); draws += td[0]; tris += td[1];
    if (this.boxCount && this.boxVao) { gl.bindVertexArray(this.boxVao); gl.drawArrays(gl.TRIANGLES, 0, this.boxCount); draws++; tris += this.boxCount / 3; }
    gl.useProgram(this.pS.p); this.setScene(this.pS, env, VP, cp, lights); gl.bindVertexArray(this.emptyVao);
    gl.uniform3fv(this.pS.u('uRight'), right); gl.uniform1i(this.pS.u('uTex'), 0); gl.activeTexture(gl.TEXTURE0);
    const sprites = sc.objects.filter((g) => g.sprite);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1i(this.pS.u('uShadow'), 1); gl.bindTexture(gl.TEXTURE_2D, null);
    for (const g of sprites) if (g.shadow) { gl.uniform3fv(this.pS.u('uPos'), pos(g)); gl.uniform2f(this.pS.u('uSize'), g.size[0] * g.scale * 0.9, g.size[1]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++; tris += 2; }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1i(this.pS.u('uShadow'), 0);
    for (const g of sprites) {
      const sh = this.assets.sheet(g.sprite); if (!sh) continue; const p = pos(g); p[1] += g.bob; gl.bindTexture(gl.TEXTURE_2D, sh.tex);
      gl.uniform3fv(this.pS.u('uPos'), p); gl.uniform2f(this.pS.u('uSize'), g.size[0] * g.scale, g.size[1] * g.scale); gl.uniform4fv(this.pS.u('uUV'), sh.uv(g.frame));
      gl.uniform1f(this.pS.u('uFlip'), g.flip ? 1 : 0); gl.uniform1f(this.pS.u('uEmit'), Math.min(1, g.emit + (g === this.hover ? 0.3 : 0))); gl.uniform3fv(this.pS.u('uTint'), g.tint); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); draws++; tris += 2;
    }
    const pc = this.drawParticles(env, VP, right, cp, fwd); draws += pc.draws; tris += pc.n * 2;

    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.emptyVao);
    const pass = (p: Program, src: Target, dst: Target, set: () => void) => { dst.bind(); gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform1i(p.u('uTex'), 0); set(); gl.drawArrays(gl.TRIANGLES, 0, 3); draws++; };
    const bloomOn = ev.bloom > 0;
    if (bloomOn) {
      pass(this.pB, this.scn, this.b1, () => gl.uniform1f(this.pB.u('uTh'), 0.85));
      for (let i = 1; i <= 2; i++) { pass(this.pBl, this.b1, this.b2, () => gl.uniform2f(this.pBl.u('uDir'), (1.4 * i) / this.b1.w, 0)); pass(this.pBl, this.b2, this.b1, () => gl.uniform2f(this.pBl.u('uDir'), 0, (1.4 * i) / this.b1.h)); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); const p = this.pC, d = ev.dof; gl.useProgram(p.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scn.tex); gl.uniform1i(p.u('uScene'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.b1.tex); gl.uniform1i(p.u('uBloom'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.scn.depthTex); gl.uniform1i(p.u('uDepth'), 2);
    gl.uniform2f(p.u('uRes'), W, H); gl.uniform1f(p.u('uNear'), 0.5); gl.uniform1f(p.u('uFar'), 160); gl.uniform1i(p.u('uDof'), d.on ? 1 : 0);
    gl.uniform1f(p.u('uFocus'), d.focus > 0 ? d.focus : cam.dist); gl.uniform1f(p.u('uAp'), d.aperture); gl.uniform1f(p.u('uMaxB'), d.maxBlur); gl.uniform1f(p.u('uBlades'), d.blades);
    gl.uniform1f(p.u('uRing'), d.ring); gl.uniform1f(p.u('uBoost'), d.boost); gl.uniform1f(p.u('uAO'), this.ao); gl.uniform1f(p.u('uFilm'), this.film); gl.uniform1f(p.u('uBloomK'), bloomOn ? ev.bloom : 0); gl.uniform1f(p.u('uVig'), ev.vig); gl.uniform3f(p.u('uTint'), env.tint[0] * this.grade[0], env.tint[1] * this.grade[1], env.tint[2] * this.grade[2]); gl.uniform3f(p.u('uFlash'), this.flashColor[0] * this.flashK, this.flashColor[1] * this.flashK, this.flashColor[2] * this.flashK);
    gl.drawArrays(gl.TRIANGLES, 0, 3); draws++; gl.activeTexture(gl.TEXTURE0);
    Object.assign(this.prof, { draws, tris: Math.round(tris), particles: pc.n, lights: lights.length });
  }

  private drawParticles(env: ReturnType<Engine['env']>, VP: Float32Array, right: V3, cp: V3, fwd: V3): { n: number; draws: number } {
    const gl = this.gl, light: V3 = [env.amb[0] + env.sunC[0] * 0.45, env.amb[1] + env.sunC[1] * 0.45, env.amb[2] + env.sunC[2] * 0.45]; let na = 0, nb = 0;
    for (const g of this.scene.objects) if (g.ps && g.emitter && g.ps.n) { if (g.emitter.additive) nb += g.ps.write(this.bufB, nb * PS, g.emitter, light); else na += g.ps.write(this.bufA, na * PS, g.emitter, light); }
    if (!na && !nb) return { n: 0, draws: 0 };
    gl.useProgram(this.pP.p); gl.uniformMatrix4fv(this.pP.u('uVP'), false, VP); gl.uniform3fv(this.pP.u('uRight'), right); gl.bindVertexArray(this.partVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
    gl.enable(gl.BLEND); gl.depthMask(false); let draws = 0;
    if (na) {
      const dep = new Float32Array(na), a = this.bufA; for (let i = 0; i < na; i++) dep[i] = (a[i * PS] - cp[0]) * fwd[0] + (a[i * PS + 1] - cp[1]) * fwd[1] + (a[i * PS + 2] - cp[2]) * fwd[2];
      const idx = Array.from({ length: na }, (_, i) => i).sort((x, y) => dep[y] - dep[x]), out = new Float32Array(na * PS); idx.forEach((s, i) => out.set(a.subarray(s * PS, s * PS + PS), i * PS));
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, na); draws++;
    }
    if (nb) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.bufB.subarray(0, nb * PS)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nb); draws++; }
    gl.disable(gl.BLEND); gl.depthMask(true); return { n: na + nb, draws };
  }
}
const d2 = (a: V3, b: V3) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
