export class Input {
  /** Pointer callbacks in canvas pixels. They work even when keyboard/touch movement is disabled. */
  onClick: (x: number, y: number, e: PointerEvent) => void = () => {}; onHover: (x: number, y: number) => void = () => {};
  keys = new Set<string>(); taps = new Set<string>(); axis: [number, number] = [0, 0]; enabled = false;
  constructor(el: HTMLElement) {
    const typing = (e: Event) => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };
    addEventListener('keydown', (e) => { if (!this.enabled || typing(e)) return; if (!this.keys.has(e.code)) this.taps.add(e.code); this.keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    let o: [number, number] | null = null;
    el.addEventListener('pointerdown', (e) => { if (!this.enabled) return; o = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!o || !this.enabled) return;
      const dx = e.clientX - o[0], dy = e.clientY - o[1], l = Math.hypot(dx, dy), k = Math.min(1, l / 60);
      this.axis = l > 6 ? [(dx / l) * k, (dy / l) * k] : [0, 0];
    });
    let d: { x: number; y: number; t: number } | null = null;
    const at = (e: PointerEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('pointerdown', (e) => { if (e.button === 0) { const [x, y] = at(e); d = { x, y, t: performance.now() }; } });
    el.addEventListener('pointerup', (e) => { if (!d) return; const [x, y] = at(e); if (Math.hypot(x - d.x, y - d.y) < 8 && performance.now() - d.t < 600) this.onClick(x, y, e); d = null; });
    el.addEventListener('pointermove', (e) => { const [x, y] = at(e); this.onHover(x, y); });
    el.addEventListener('pointerleave', () => this.onHover(-1, -1));
    const up = () => { o = null; this.axis = [0, 0]; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  /** x: right, y: forward (away from the camera). Unit length at most. */
  move(): [number, number] {
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + this.axis[0];
    let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.axis[1];
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return [x, y];
  }
  tap(code: string): boolean { const t = this.taps.has(code); this.taps.delete(code); return t; }
}
