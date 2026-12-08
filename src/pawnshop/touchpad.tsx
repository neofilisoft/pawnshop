import { useEffect, useRef, useState } from 'react';

/** True on phones and tablets whose main pointer is a finger. Desktop never shows the pad. */
export const isTouchDevice = (): boolean => { try { return window.matchMedia('(pointer: coarse)').matches; } catch { return false; } };

const press = (type: 'keydown' | 'keyup', key: string, code: string) => window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true }));
const DIRS: [string, string, number, number][] = [['w', 'KeyW', 0, -1], ['s', 'KeyS', 0, 1], ['a', 'KeyA', -1, 0], ['d', 'KeyD', 1, 0]];

/** On-screen joystick (and optional hold buttons) that feeds the game through ordinary key events, so every mode keeps one input path. */
export function TouchPad({ buttons = [] }: { buttons?: { label: string; key: string; code: string }[] }) {
  const [on] = useState(isTouchDevice), base = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), held = useRef(new Set<string>());
  useEffect(() => () => { for (const k of held.current) { const d = DIRS.find((x) => x[0] === k); if (d) press('keyup', d[0], d[1]); } held.current.clear(); }, []);
  if (!on) return null;
  const set = (key: string, code: string, v: boolean) => { if (v === held.current.has(key)) return; if (v) held.current.add(key); else held.current.delete(key); press(v ? 'keydown' : 'keyup', key, code); };
  const drive = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / (r.width / 2));
    const ux = (dx / l) * k, uy = (dy / l) * k; if (knob.current) knob.current.style.transform = `translate(${ux * r.width * 0.3}px,${uy * r.width * 0.3}px)`;
    for (const [key, code, ax, ay] of DIRS) set(key, code, ax * ux + ay * uy > 0.38 && k > 0.2);
  };
  const end = () => { for (const [key, code] of DIRS) set(key, code, false); if (knob.current) knob.current.style.transform = ''; };
  return (
    <div className="tpad" onContextMenu={(e) => e.preventDefault()}>
      <div ref={base} className="tpad-stick" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drive(e); }} onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') drive(e); }} onPointerUp={end} onPointerCancel={end}><div ref={knob} className="tpad-knob" /></div>
      <div className="tpad-btns">{buttons.map((b) => <button key={b.key} className="tpad-btn" onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); press('keydown', b.key, b.code); }} onPointerUp={() => press('keyup', b.key, b.code)} onPointerCancel={() => press('keyup', b.key, b.code)}>{b.label}</button>)}</div>
    </div>
  );
}
