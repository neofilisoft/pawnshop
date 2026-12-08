export class Sheet {
  n: number;
  constructor(public tex: WebGLTexture, public fw: number, public fh: number, public cols: number, public rows: number, public W: number, public H: number) { this.n = cols * rows; }
  /** u0, v0 (top), u1, v1 (bottom) of frame i, inset slightly to stop atlas bleeding. */
  uv(i: number): [number, number, number, number] {
    i = Math.max(0, Math.min(this.n - 1, i | 0)); const c = i % this.cols, r = (i / this.cols) | 0, e = 0.02;
    return [(c * this.fw + e) / this.W, (r * this.fh + e) / this.H, ((c + 1) * this.fw - e) / this.W, ((r + 1) * this.fh - e) / this.H];
  }
}
export function fromImage(gl: WebGL2RenderingContext, img: CanvasImageSource & { width: number; height: number }, fw: number, fh: number): Sheet {
  const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img as TexImageSource);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const W = img.width, H = img.height;
  return new Sheet(t, fw, fh, Math.max(1, Math.floor(W / fw)), Math.max(1, Math.floor(H / fh)), W, H);
}
/** Character pixel art to a PNG data URL (one row of frames). */
export function artURL(frames: string[][], pal: Record<string, string>): { url: string; fw: number; fh: number } {
  const fh = frames[0].length, fw = frames[0][0].length, c = document.createElement('canvas'); c.width = fw * frames.length; c.height = fh;
  const x = c.getContext('2d')!;
  frames.forEach((f, i) => f.forEach((row, y) => [...row].forEach((ch, px) => { const col = pal[ch]; if (col) { x.fillStyle = col; x.fillRect(i * fw + px, y, 1, 1); } })));
  return { url: c.toDataURL('image/png'), fw, fh };
}
export function paintURL(fw: number, fh: number, n: number, paint: (x: CanvasRenderingContext2D, f: number) => void): { url: string; fw: number; fh: number } {
  const c = document.createElement('canvas'); c.width = fw * n; c.height = fh; const x = c.getContext('2d')!;
  for (let i = 0; i < n; i++) { x.save(); x.translate(i * fw, 0); paint(x, i); x.restore(); }
  return { url: c.toDataURL('image/png'), fw, fh };
}
