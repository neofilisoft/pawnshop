import { V3, hash } from './math';

export const STEP = 0.5;
export enum Kind { Grass, Sand, Stone, Water, Path, Lava, Basalt, Ash }
export const KIND_NAMES = ['Grass', 'Sand', 'Stone', 'Water', 'Path', 'Lava', 'Basalt', 'Ash'];
/** Terrain chunk edge in tiles. The engine streams, culls and LODs the mesh per chunk. */
export const CHUNK = 16;

/** Terrain: a grid of height columns (units of STEP) with a surface kind. Also answers walkability questions. */
export class World {
  h: Int8Array; kind: Uint8Array; blocked = new Set<number>();
  constructor(public w: number, public d: number) { this.h = new Int8Array(w * d); this.kind = new Uint8Array(w * d); }
  idx(x: number, z: number) { return z * this.w + x; }
  inside(x: number, z: number) { return x >= 0 && z >= 0 && x < this.w && z < this.d; }
  heightAt(x: number, z: number): number { const tx = Math.floor(x), tz = Math.floor(z); return this.inside(tx, tz) ? this.h[this.idx(tx, tz)] * STEP : -2; }
  walkable(x: number, z: number, curH: number): boolean {
    const tx = Math.floor(x), tz = Math.floor(z); if (!this.inside(tx, tz)) return false;
    const i = this.idx(tx, tz); return this.kind[i] !== Kind.Water && !this.blocked.has(i) && this.h[i] * STEP <= curH + STEP + 0.01;
  }
  /** Mesh of one CHUNK x CHUNK block. lod 0 = every tile with baked AO; lod 1 = 2x2 merged blocks with skirts (far chunks). Lava tops carry an emissive flag. */
  buildChunk(gl: WebGL2RenderingContext, cx: number, cz: number, lod: number, old?: { vao: WebGLVertexArrayObject; buf: WebGLBuffer } | null): { vao: WebGLVertexArrayObject; buf: WebGLBuffer; count: number } {
    const v: number[] = [], s = lod ? 2 : 1;
    const pal: [V3, V3][] = [[[0.36, 0.62, 0.27], [0.42, 0.3, 0.2]], [[0.8, 0.72, 0.46], [0.62, 0.52, 0.32]], [[0.52, 0.54, 0.6], [0.36, 0.37, 0.43]], [[0.2, 0.45, 0.72], [0.12, 0.28, 0.48]], [[0.66, 0.55, 0.38], [0.45, 0.35, 0.24]],
      [[1.0, 0.3, 0.04], [0.5, 0.1, 0.02]], [[0.34, 0.14, 0.12], [0.2, 0.07, 0.06]], [[0.42, 0.34, 0.32], [0.26, 0.2, 0.19]]];
    const quad = (p: V3[], n: V3, c: V3[], e: number) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i], ...n, ...c[i], e); };
    const sc = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
    const hAt = (x: number, z: number) => { let m = -99; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = x + i, b = z + j; if (this.inside(a, b)) m = Math.max(m, this.h[this.idx(a, b)]); } return m === -99 ? -4 : m; };
    const x0c = cx * CHUNK, z0c = cz * CHUNK;
    for (let z = z0c; z < Math.min(this.d, z0c + CHUNK); z += s) for (let x = x0c; x < Math.min(this.w, x0c + CHUNK); x += s) {
      const i = this.idx(x, z), h = hAt(x, z), kd = this.kind[i], [t, sd] = pal[kd], lava = kd === Kind.Lava;
      const b = 0.88 + 0.24 * hash(x, z) + (((x + z) & 1) ? 0.03 : 0), top = sc(t, lava ? 0.85 + 0.3 * hash(z, x) : b), y = h * STEP, e = lava ? 1 : 0;
      const hh = (a: number, c: number) => (this.inside(a, c) ? this.h[this.idx(a, c)] : h) > h ? 1 : 0;
      const ao = (sx: number, sz: number): V3 => { if (lod || lava) return top; const s1 = hh(x + sx, z), s2 = hh(x, z + sz), cc = hh(x + sx, z + sz), n = s1 && s2 ? 3 : s1 + s2 + cc; return sc(top, 1 - 0.16 * n); };
      quad([[x, y, z], [x + s, y, z], [x + s, y, z + s], [x, y, z + s]], [0, 1, 0], [ao(-1, -1), ao(1, -1), ao(1, 1), ao(-1, 1)], e);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx * s, nz = z + dz * s, nh = this.inside(nx, nz) ? hAt(nx, nz) : -4; if (nh >= h) continue;
        const yb = (lod ? Math.min(nh, h - 2) : nh) * STEP, xe = dx === 1 ? x + s : x, ze = dz === 1 ? z + s : z;
        const A: [number, number] = dx !== 0 ? [xe, z] : [x, ze], B: [number, number] = dx !== 0 ? [xe, z + s] : [x + s, ze];
        const up = sc(sd, b), lo = sc(sd, 0.5);
        quad([[A[0], yb, A[1]], [B[0], yb, B[1]], [B[0], y, B[1]], [A[0], y, A[1]]], [dx, 0, dz], [lo, lo, up, up], lava ? 0.6 : 0);
      }
    }
    if (old) { gl.deleteVertexArray(old.vao); gl.deleteBuffer(old.buf); }
    const vao = gl.createVertexArray()!, buf = gl.createBuffer()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    for (let a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 40, a * 12); } gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 40, 36);
    gl.bindVertexArray(null); return { vao, buf, count: v.length / 10 };
  }
  chunksX() { return Math.ceil(this.w / CHUNK); } chunksZ() { return Math.ceil(this.d / CHUNK); }
}
