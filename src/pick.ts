/** Screen-space hit testing for billboard sprites. Pure, so it can be tested without a GL context. */
export interface PickItem<T = unknown> { x: number; y: number; w: number; h: number; depth: number; ref: T }

/** Box of a sprite whose base centre projects to (bx, by) and whose top centre projects to (_, ty). Tiny sprites get a minimum hit size. */
export function spriteBox(bx: number, by: number, ty: number, aspect: number, minPx = 22): { x: number; y: number; w: number; h: number } {
  let h = Math.abs(by - ty), w = h * aspect;
  const top = Math.min(by, ty);
  if (h < minPx) { h = minPx; } if (w < minPx) w = minPx;
  return { x: bx - w / 2, y: Math.min(top, by - h), w, h };
}

/** The nearest item (smallest depth) whose box contains the point; later items win ties. */
export function hitTest<T>(items: PickItem<T>[], sx: number, sy: number): T | null {
  let best: PickItem<T> | null = null;
  for (const i of items) {
    if (sx < i.x || sx > i.x + i.w || sy < i.y || sy > i.y + i.h) continue;
    if (!best || i.depth <= best.depth) best = i;
  }
  return best ? best.ref : null;
}
