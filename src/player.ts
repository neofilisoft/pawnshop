import { Engine } from './engine';
import { Input } from './input';
import { Runtime } from './framework';
import { fromProject } from './project';

/** Standalone runtime: boots an exported project and plays it full screen. No editor code runs. */
export function startPlayer(canvas: HTMLCanvasElement, data: any) {
  const input = new Input(canvas), eng = new Engine(canvas, input), err = document.getElementById('err');
  const rt = new Runtime(eng, (m, l) => { if (l === 'error' && err) err.textContent = m; else if (l === 'warn') console.warn(m); else console.log(m); });
  fromProject(eng, data); input.enabled = true; eng.mode = 'play'; const f = eng.scene.byId(eng.scene.env.follow); if (f) eng.focusOn(f.pos);
  eng.onUpdate = (dt) => rt.update(dt); canvas.addEventListener('wheel', (e) => { e.preventDefault(); const c = eng.scene.env.cam; c.dist = Math.max(6, Math.min(45, c.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
  rt.start(); eng.start();
}
