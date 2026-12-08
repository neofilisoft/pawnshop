import type { V3 } from './math';

export interface UIOpts { x?: number; y?: number; anchor?: 'c' | 'l' | 'r'; size?: number; color?: string; bg?: string; onclick?: () => void; secs?: number }
interface Item { el: HTMLElement; world: V3 | null; ttl: number; dy: number }
const BASE = 'position:absolute;white-space:pre-line;text-shadow:0 1px 2px #000,0 0 6px #000;font-weight:600;letter-spacing:.01em;';

/** Text, buttons and world-anchored labels drawn over the canvas. Everything is DOM text, so it is crisp, selectable by screen readers and can be themed. */
export class UILayer {
  root: HTMLDivElement; private items = new Map<string, Item>(); private n = 0;
  constructor(host: HTMLElement, private proj: (p: V3) => [number, number, number] | null) {
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    this.root = document.createElement('div'); this.root.setAttribute('data-noti-ui', '');
    this.root.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;font:600 13px/1.35 system-ui,sans-serif;color:#fff;z-index:2';
    host.appendChild(this.root);
  }
  private put(id: string, text: string, o: UIOpts, interactive: boolean, world: V3 | null): HTMLElement {
    this.remove(id);
    const el = document.createElement(interactive ? 'button' : 'div'); el.textContent = text; el.id = 'ui-' + id.replace(/[^\w-]/g, '_');
    const a = o.anchor ?? 'c', tx = a === 'c' ? '-50%' : a === 'r' ? '-100%' : '0';
    el.style.cssText = BASE + `transform:translate(${tx},-50%);font-size:${o.size ?? 13}px;color:${o.color ?? '#fff'};` + (o.bg ? `background:${o.bg};padding:3px 8px;border:1px solid rgba(255,255,255,.2);border-radius:3px;text-shadow:none;` : '');
    if (!world) { el.style.left = (o.x ?? 0.5) * 100 + '%'; el.style.top = (o.y ?? 0.5) * 100 + '%'; }
    if (interactive) { el.style.pointerEvents = 'auto'; el.style.cursor = 'pointer'; el.style.font = 'inherit'; el.style.fontSize = (o.size ?? 13) + 'px'; el.addEventListener('click', (e) => { e.stopPropagation(); o.onclick?.(); }); el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('pointerup', (e) => e.stopPropagation()); }
    if (world) el.style.display = 'none';
    this.root.appendChild(el); this.items.set(id, { el, world, ttl: o.secs ?? 0, dy: 0 }); return el;
  }
  /** Screen text. x and y are fractions of the canvas (0..1). */
  label(id: string, text: string, o: UIOpts = {}) { this.put(id, text, o, false, null); }
  button(id: string, text: string, o: UIOpts = {}) { this.put(id, text, { bg: 'rgba(14,18,34,.85)', ...o }, true, null); }
  /** Text pinned to a point in the world; it follows the camera and hides when the point is behind it. */
  world(id: string, text: string, p: V3, o: UIOpts = {}) { this.put(id, text, o, false, p); }
  /** Moves an existing world label without rebuilding it. */
  moveWorld(id: string, p: V3) { const i = this.items.get(id); if (i) i.world = p; }
  toast(text: string, secs = 2.5, o: UIOpts = {}) { const id = 'toast-' + this.n++; this.put(id, text, { x: 0.5, y: 0.86, bg: 'rgba(8,10,20,.8)', ...o, secs }, false, null); }
  /** One subtitle line near the bottom; a new caption replaces the previous one. */
  caption(text: string, secs = 4) { if (!text) { this.remove('caption'); return; } this.put('caption', text, { x: 0.5, y: 0.93, size: 14, secs }, false, null); }
  has(id: string) { return this.items.has(id); }
  remove(id: string) { const i = this.items.get(id); if (i) { i.el.remove(); this.items.delete(id); } }
  clear() { for (const i of this.items.values()) i.el.remove(); this.items.clear(); }
  update(dt: number) {
    for (const [id, i] of this.items) {
      if (i.ttl > 0) { i.ttl -= dt; i.el.style.opacity = String(Math.max(0, Math.min(1, i.ttl / 0.5))); if (i.ttl <= 0) { this.remove(id); continue; } }
      if (i.world) { const p = this.proj(i.world); if (!p) { i.el.style.display = 'none'; continue; } i.el.style.display = ''; i.el.style.left = p[0] + 'px'; i.el.style.top = p[1] + 'px'; }
    }
  }
  destroy() { this.root.remove(); this.items.clear(); }
}
