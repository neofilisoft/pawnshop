import { describe, expect, it } from 'vitest';
import { CLIPS, CS_CONTROLLER } from './pawnshop/noti/cinechars';
import { setParam, stepController, type AnimRun } from './anim';

const clipOf = (n: string) => CLIPS[n];
const run = (): AnimRun => ({ t: 0, clip: null });
describe('animator state machine', () => {
  it('starts in the entry state and follows the parameters by priority', () => {
    const a = run(); stepController(a, CS_CONTROLLER, clipOf, 0.016); expect(a.state).toBe('idle');
    setParam(a, 'talking', true); stepController(a, CS_CONTROLLER, clipOf, 0.016); expect(a.state).toBe('talk');
    setParam(a, 'moving', true); stepController(a, CS_CONTROLLER, clipOf, 0.016); expect(a.state).toBe('walk');
    setParam(a, 'scared', true); stepController(a, CS_CONTROLLER, clipOf, 0.016); expect(a.state).toBe('scared');
    setParam(a, 'scared', false); setParam(a, 'moving', false); setParam(a, 'talking', false); stepController(a, CS_CONTROLLER, clipOf, 0.016); expect(a.state).toBe('idle');
  });
  it('only evaluates transitions when a parameter really changed', () => {
    const a = run(); setParam(a, 'talking', false); stepController(a, CS_CONTROLLER, clipOf, 0.016);
    a.dirty = false; setParam(a, 'talking', false); expect(a.dirty).toBe(false);
    setParam(a, 'talking', true); expect(a.dirty).toBe(true);
  });
  it('talk clip alternates mouth frames and idle loops with an occasional blink', () => {
    const a = run(); setParam(a, 'talking', true); const f = new Set<number>();
    for (let i = 0; i < 60; i++) f.add(stepController(a, CS_CONTROLLER, clipOf, 1 / 30)!);
    expect(f.has(2) && f.has(3)).toBe(true);
    const b = run(); const g = new Set<number>(); for (let i = 0; i < 200; i++) g.add(stepController(b, CS_CONTROLLER, clipOf, 1 / 30)!);
    expect([...g].sort()).toEqual([0, 1]);
  });
  it('exit-time transitions wait for the one-shot clip to finish', () => {
    const ctl = { entry: 'a', states: { a: { clip: 'once' }, b: { clip: 'once' } }, transitions: [{ from: 'a', to: 'b', when: [] as never[], exit: true }] };
    const c = { once: { fps: 2, frames: [0, 1], loop: false } };
    const a = run(); stepController(a, ctl, (n) => (c as never)[n], 0.1); expect(a.state).toBe('a');
    for (let i = 0; i < 12; i++) stepController(a, ctl, (n) => (c as never)[n], 0.1); expect(a.state).toBe('b');
  });
});
