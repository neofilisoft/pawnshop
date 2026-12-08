/** Animation clips and the animator state machine. Pure data + logic, no GL, so it is unit-tested directly. */
export interface Clip { sprite?: string; fps: number; frames: number[]; loop: boolean }
export type Param = number | boolean;
export type Cond = [name: string, op: '==' | '!=' | '>' | '<' | '>=' | '<=', value: Param];
/** `exit: true` means the transition may only fire once the current (non-looping or looping) clip has played through once. */
export interface Transition { from: string; to: string; when: Cond[]; exit?: boolean }
export interface Controller { entry: string; states: Record<string, { clip: string; speed?: number }>; transitions: Transition[] }
export interface AnimRun { controller?: string | null; state?: string; params?: Record<string, Param>; dirty?: boolean; t: number; clip: string | null }

const cmp = (a: Param | undefined, op: Cond[1], b: Param) => {
  const x = a === undefined ? 0 : +a, y = +b;
  return op === '==' ? x === y : op === '!=' ? x !== y : op === '>' ? x > y : op === '<' ? x < y : op === '>=' ? x >= y : x <= y;
};
/** Transitions grouped by source state once per controller (never rebuilt per frame). '*' transitions apply to every state. */
const index = new WeakMap<Controller, Map<string, Transition[]>>();
const from = (c: Controller, s: string): Transition[] => {
  let m = index.get(c);
  if (!m) { m = new Map(); for (const t of c.transitions) { const l = m.get(t.from) ?? []; l.push(t); m.set(t.from, l); } index.set(c, m); }
  return [...(m.get('*') ?? []), ...(m.get(s) ?? [])];
};
/** Sets a parameter; only a real change marks the animator dirty, so an idle animator costs nothing per frame. */
export function setParam(a: AnimRun, k: string, v: Param) {
  const p = (a.params ??= {}); if (p[k] === v) return; p[k] = v; a.dirty = true;
}
export const clipLength = (c: Clip) => c.frames.length / Math.max(0.0001, c.fps);
/** Advances one animator by dt and returns the frame to show (or null when nothing is playing). */
export function stepController(a: AnimRun, ctrl: Controller, clipOf: (name: string) => Clip | undefined, dt: number): number | null {
  if (!a.state || !ctrl.states[a.state]) { a.state = ctrl.entry; a.t = 0; a.dirty = true; }
  let st = ctrl.states[a.state], clip = clipOf(st.clip);
  if (!clip || !clip.frames.length) return null;
  const finished = a.t * clip.fps * (st.speed ?? 1) >= clip.frames.length;
  if (a.dirty || finished) {
    a.dirty = false;
    for (const t of from(ctrl, a.state)) {
      if (t.to === a.state || !ctrl.states[t.to]) continue;
      if (t.exit && !finished) continue;
      if (t.when.every(([k, op, v]) => cmp(a.params?.[k], op, v))) { a.state = t.to; a.t = 0; st = ctrl.states[t.to]; clip = clipOf(st.clip) ?? clip; break; }
    }
    if (finished && !clip.loop) a.dirty = true; // keep polling exit-time transitions while a one-shot is held on its last frame
  }
  a.t += dt * (st.speed ?? 1);
  const i = Math.floor(a.t * clip.fps), n = clip.frames.length;
  return clip.frames[clip.loop ? i % n : Math.min(i, n - 1)];
}
