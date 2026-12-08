import { hellVariant } from '../i18n';
import type { GameObject } from '../../scene';
import { ease, clamp01, lerp, Seq, type CineCtx, type CineId, type CineScene, type Shot } from './cine';

type V3 = [number, number, number];
const TOP = 0.85; // counter top above the floor
/** Where the two characters stand behind the counter, as seen from the customer side. */
const T_X = 12.8, W_X = 18.2, STAND_Z = 13.4, C_Z = 15.5;
/** Camera presets. yaw 0 looks north from the street side; pitch stays low for the HD-2D diorama feel. */
const cam = (x: number, z: number, o: Partial<Shot> = {}): Shot => ({ x, z, yaw: 0.0, pitch: 0.36, dist: 8.5, ...o });
const WIDE = cam(15.5, 14.2, { dist: 10.5 }), ON_T = cam(T_X + 0.6, 13.6, { dist: 5.2, y: 0.8 }), ON_W = cam(W_X - 0.6, 13.6, { dist: 5.2, y: 0.8 });

/** Looking south at the shop front from inside (camera on the counter side, yaw PI). */
const FRONT = (o: Partial<Shot> = {}): Shot => cam(15, 24.2, { yaw: Math.PI, dist: 7.5, y: 1.3, pitch: 0.3, ...o });

const at = <T extends GameObject>(o: T, x: number, y: number, z: number) => { o.pos = [x, y, z]; return o; };
/** Standing person: gentle sway, a hop while talking, dimmed when someone else is speaking. */
function person(c: CineCtx, o: GameObject, baseX: number, z: number, talking: boolean, dim: boolean, sway = 1, mood: '' | 'scared' | 'sad' = '') {
  c.param(o, 'talking', talking); c.param(o, 'scared', mood === 'scared'); c.param(o, 'sad', mood === 'sad');
  const hop = talking ? Math.abs(Math.sin(c.t * 13)) * 0.05 : 0;
  at(o, baseX, c.fy + hop + Math.sin(c.t * 1.6 + baseX) * 0.012 * sway, z);
  if (mood === 'scared') { o.pos[0] += Math.sin(c.t * 47) * 0.012; o.pos[1] += Math.abs(Math.sin(c.t * 5.3)) * 0.01; } else if (mood === 'sad') o.pos[1] -= 0.035;
  const k = dim ? 0.55 : 1; o.tint = [k, k, k];
}
const hero = (c: CineCtx, x = T_X, flip = false) => c.actor('Thana', 'Thana CS', x, STAND_Z, [0.84, 1.18], { flip, anim: 'cs-person' });
const tiwa = (c: CineCtx, x = W_X, flip = true) => c.actor('Tiwa', 'Tiwa CS', x, STAND_Z, [0.84, 1.18], { flip, anim: 'cs-person' });
const strobe = (t: number, f: number, th = 0.8) => Math.sin(t * f) * Math.sin(t * f * 0.31) > th;

const cat = (): CineScene => {
  let cat: GameObject, th: GameObject, lamp: GameObject;
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 160, anomaly: 0.2 }); th = hero(c, 13.2);
      cat = c.actor('Cat', 'Cat', 21.5, C_Z + 2.2, [1.1, 0.8], { y: 0, flip: true });
      lamp = c.lamp(17, c.fy + 2.2, 15.2, [1, 0.85, 0.6], 6, 0.2); c.shot(WIDE);
    },
    update(c, dt) {
      const L = c.line, e = ease(c.t / 1.3), leaving = L >= 3 ? clamp01((c.t - this.t3!) / 5) : 0;
      if (L === 3 && this.t3 === undefined) this.t3 = c.t;
      // jump from the floor onto the counter, then sit
      const hop = c.t < 1.3 ? Math.sin(e * Math.PI) * 0.9 : 0;
      if (L < 3) at(cat, lerp(21.5, 17.5, e), c.fy + lerp(0, TOP, e) + hop, lerp(C_Z + 2.2, C_Z, e));
      else at(cat, lerp(17.5, 26.5, leaving), c.fy + TOP - leaving * 0.4, lerp(C_Z, 12.6, leaving));
      cat.frame = Math.sin(c.t * 1.7) > 0.93 ? 1 : L === 2 ? 0 : Math.floor(c.t * 2) % 3 === 2 ? 2 : 0;
      cat.flip = L >= 3 ? false : c.t > 1.3 && L !== 1 ? true : L === 1 ? true : true;
      person(c, th, 13.2, STAND_Z, c.talking && c.who === 'thana', c.who !== 'thana');
      c.env({ anomaly: L >= 2 ? 0.5 + 0.3 * Math.sin(c.t * 2) : 0.2 });
      if (L === 0) { if (c.lt < 2.8) c.shot(cam(lerp(21.5, 17.5, e), lerp(C_Z + 2.2, C_Z, e), { dist: 4.4, y: 1.3, pitch: 0.42, rate: 3 })); else if (c.lt < 2.85) c.cut(WIDE); else c.shot(WIDE); }
      else c.shot(L === 1 ? ON_T : L === 2 ? cam(17.5, C_Z, { dist: 4.4, y: 1.0, pitch: 0.28 }) : cam(22, 14.6, { dist: 8, yaw: 0.35 }));
    },
    t3: undefined as number | undefined,
  } as CineScene & { t3?: number };
};

const message = (): CineScene => {
  let th: GameObject, ph: GameObject, glow: GameObject; const sq = new Seq();
  const MSG = ['“ผมทิวานะ ถ้าคืนนี้ใครอ้างว่าเป็นผม”', '“ให้ดูที่มือซ้ายก่อน”'];
  return {
    start(c) {
      c.env({ tod: 0.02, anomaly: 0.1 }); th = hero(c, 13.8);
      ph = c.actor('Phone', 'Phone', 16.8, C_Z, [0.5, 0.5], { y: TOP, emit: 1, shadow: false });
      glow = c.lamp(16.8, c.fy + TOP + 0.5, C_Z + 0.3, [0.55, 0.88, 1], 4, 0.25); c.shot(WIDE);
    },
    update(c) {
      const L = c.line, vib = L === 0 && Math.sin(c.t * 36) > 0 ? 0.03 : 0;
      at(ph, 16.8 + vib, c.fy + TOP, C_Z); glow.light!.radius = 3.2 + Math.sin(c.t * 6) * 0.8 + (L >= 3 ? -2.6 * clamp01((c.t - 1) / 1) : 0);
      ph.emit = L >= 3 ? 0.2 : 1;
      person(c, th, 13.8, STAND_Z, c.talking && c.who === 'thana', c.who !== 'thana');
      if (L === 1) { c.say('m1', MSG[0], [16.8, c.fy + TOP + 1.0, C_Z], '#bfeaff'); c.say('m2', MSG[1], [16.8, c.fy + TOP + 0.62, C_Z], '#bfeaff'); }
      else if (L >= 3) { c.unsay('m1'); c.unsay('m2'); } else { c.unsay('m1'); c.unsay('m2'); }
      if (L === 1) sq.run(c, [[2.2, cam(16.8, C_Z, { dist: 4.4, y: 1.1, pitch: 0.3 })], [3.4, cam(15.2, 14.4, { dist: 5.6, y: 1.0 }), true], [99, cam(16.8, C_Z, { dist: 3.6, y: 1.0, pitch: 0.28 }), true]]);
      else if (L === 2) sq.run(c, [[1.6, ON_T], [2.6, FRONT({ dist: 6 }), true], [99, ON_T, true]]);
      else c.shot(L === 0 ? WIDE : cam(16.8, C_Z, { dist: 6, y: 1.0, pitch: 0.34 }));
    },
  };
};

const photo = (): CineScene => {
  let th: GameObject, ph: GameObject, last = -1;
  return {
    start(c) {
      c.env({ tod: 0.02, anomaly: 0.3 }); th = hero(c, 13.4);
      ph = c.actor('Photo', 'Photo', 17, C_Z - 0.4, [0.55, 0.66], { y: 4, shadow: true, emit: 0.1 }); c.shot(WIDE);
    },
    update(c) {
      const L = c.line, p = clamp01(c.t / 3);
      if (L === 0) at(ph, 17 + Math.sin(c.t * 2.5) * 0.35 * (1 - p), c.fy + lerp(4, TOP, p * p), C_Z - 0.4);
      else at(ph, 17, c.fy + TOP, C_Z - 0.4);
      ph.emit = L >= 3 ? 0.1 + 0.25 * Math.max(0, Math.sin(c.t * 4)) : 0.1;
      person(c, th, 13.4, STAND_Z, c.talking && c.who === 'thana', c.who !== 'thana');
      if (L !== last) { last = L; if (L === 3) c.eng.flash(0.15, [0.8, 0.2, 0.2], 3); }
      c.shot(L === 0 ? cam(16, 13.8, { dist: 8.5, y: 1.4 }) : L === 1 ? cam(17, C_Z - 0.4, { dist: 3.8, y: 1.0, pitch: 0.28 }) : L === 2 ? ON_T : cam(17, C_Z - 0.4, { dist: 3.2, y: 1.0, pitch: 0.24 }));
    },
  };
};

const clock = (): CineScene => {
  let th: GameObject, ck: GameObject, last = -1; const sq = new Seq();
  return {
    start(c) { c.env({ tod: 0.02, anomaly: 0.2 }); th = hero(c, 13.0); ck = c.actor('Clock', 'Clock', 17.6, 12.2, [1.3, 1.3], { y: 1.5, shadow: false, emit: 0.25 }); c.shot(cam(15.5, 13.2, { dist: 9.5, y: 1.3 })); },
    update(c) {
      const L = c.line; let f: number;
      if (L === 0) f = ((24 - Math.floor(Math.pow(c.t, 1.9) * 2.2) % 24) + 24) % 24;       // runs backwards, faster and faster
      else f = Math.round(33 / 60 * 24) % 24;                                                  // stopped at 03:33
      if (L >= 3 && c.t > 0) f = Math.round(33 / 60 * 24 + Math.min(2, (c.t % 1000) * 0)) % 24;
      ck.frame = f; person(c, th, 13.0, STAND_Z, c.talking && c.who === 'thana', c.who !== 'thana', 1, c.line >= 1 ? 'scared' : '');
      if (L !== last) { last = L; if (L === 1) c.eng.flash(0.3, [0.6, 0.7, 1], 4); }
      if (L === 1) sq.run(c, [[2.4, cam(17.6, 12.2, { dist: 4.4, y: 1.7, pitch: 0.22 })], [3.6, cam(15.3, 13.0, { dist: 5.4, y: 1.3, pitch: 0.2 }), true], [99, cam(17.6, 12.2, { dist: 3.4, y: 1.7, pitch: 0.2 }), true]]);
      else c.shot(L === 0 ? cam(15.5, 13.2, { dist: 9.5, y: 1.3 }) : L === 2 ? ON_T : cam(15.5, 13.2, { dist: 9.5, y: 1.3 }));
    },
  };
};

const dawnScene = (kind: 'good' | 'secret'): CineScene => {
  let th: GameObject, ti: GameObject, env: GameObject, key: GameObject, glint: GameObject, sun: GameObject, t0 = -1;
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 160, anomaly: 0 }); th = hero(c, W_X - 4.2, false); ti = tiwa(c, W_X);
      sun = c.lamp(15, c.fy + 2.4, 21, [1, 0.72, 0.4], 0.1, 0.05); c.shot(WIDE);
      if (kind === 'good') env = c.actor('Pay', 'Pay Envelope', 16, C_Z, [0.55, 0.4], { y: -9, shadow: true });
      else { key = c.actor('Key', 'Key', W_X, STAND_Z, [0.3, 0.5], { y: -9, emit: 0.6, shadow: false }); glint = c.actor('Glint', 'Glint', T_X, STAND_Z, [0.3, 0.3], { y: -9, emit: 1, shadow: false }); }
    },
    update(c) {
      const L = c.line, k = clamp01(c.t / 12);
      c.env({ tod: lerp(0.02, kind === 'good' ? 0.27 : 0.3, k), rain: k > 0.6 ? 0 : 160, anomaly: 0, bloom: 0.8 + k * 0.9, fog: 1.1 + k * 0.5, grade: [1 + 0.35 * k, 1 + 0.1 * k, 1 - 0.3 * k] });
      sun.light!.radius = 0.1 + k * 16;
      const talkT = c.talking && c.who === 'thana', talkW = c.talking && c.who === 'tiwa';
      person(c, th, W_X - 4.6, STAND_Z, talkT, c.who === 'tiwa'); person(c, ti, W_X, STAND_Z, talkW, c.who === 'thana');
      if (kind === 'good') {
        const a = clamp01((c.t - 4) / 1.5); at(env, 16.4, c.fy + (a > 0 ? TOP : -9), C_Z); env.scale = 0.5 + a * 0.5;
      } else {
        if (L >= 3 && t0 < 0) t0 = c.t;
        const p = t0 < 0 ? 0 : ease((c.t - t0) / 2.2);
        at(key, lerp(W_X - 0.4, T_X + 0.2, p), t0 < 0 ? c.fy - 9 : c.fy + 0.55 + Math.sin(p * Math.PI) * 0.25, STAND_Z - 0.2);
        const g = t0 >= 0 && c.t - t0 > 2.2; at(glint, T_X + 0.1 + Math.sin(c.t * 5) * 0.03, g ? c.fy + 0.5 + Math.abs(Math.sin(c.t * 4)) * 0.08 : c.fy - 9, STAND_Z - 0.3); glint.scale = 0.6 + Math.abs(Math.sin(c.t * 4)) * 0.6;
        if (L >= 5) { const v = 1 - clamp01((c.t - (this as any).tv) / 5); ti.scale = Math.max(0.001, v); ti.pos = [W_X, c.fy + (1 - v) * 0.9, STAND_Z]; ti.tint = [1 + (1 - v) * 3, 1 + (1 - v) * 3, 1 + (1 - v) * 3]; }
        if (L === 5 && !(this as any).tv) (this as any).tv = c.t;
      }
      const wide = cam(W_X - 2.2, 14.0, { dist: 9.5 - k * 2.2, y: 1.1 });
      c.shot(L === 0 || L === 3 || (kind === 'good' && L >= 8) ? wide : c.who === 'thana' ? cam(W_X - 4.6, 13.6, { dist: 5.0, y: 0.9, x: W_X - 4.4 }) : cam(W_X - 0.4, 13.6, { dist: 5.0, y: 0.9 }));
    },
  };
};

const normalScene = (): CineScene => {
  let th: GameObject, note: GameObject, tw = -1;
  return {
    start(c) { c.env({ tod: 0.02, rain: 160, anomaly: 0.15, grade: [0.85, 0.92, 1.05] }); th = hero(c, 14.6); note = c.actor('Note', 'Note', 16.2, C_Z, [0.4, 0.5], { y: TOP, shadow: true, emit: 0.1 }); c.shot(WIDE); },
    update(c) {
      const L = c.line;
      if (L >= 5 && tw < 0) tw = c.t;
      const p = tw < 0 ? 0 : clamp01((c.t - tw) / 6);
      at(th, lerp(14.6, 15, p), c.fy + (c.talking && c.who === 'thana' ? Math.abs(Math.sin(c.t * 13)) * 0.05 : 0) + (p > 0 ? Math.abs(Math.sin(c.t * 8)) * 0.04 : 0), lerp(STAND_Z, 24.5, p * p));
      th.flip = p > 0 ? false : false; th.tint = p > 0 ? [lerp(1, 0.35, p), lerp(1, 0.35, p), lerp(1, 0.4, p)] : [1, 1, 1];
      c.shot(L === 0 || L === 1 ? cam(15.4, C_Z, { dist: 6.2, y: 1.0 }) : L <= 4 ? cam(14.6, 13.6, { dist: 5.2, y: 0.8 }) : cam(15.2, 17.5, { dist: 11, y: 0.8, pitch: 0.5 }));
    },
  };
};

const badScene = (): CineScene => {
  let th: GameObject, sh: GameObject, eyes: GameObject, tk: GameObject, red: GameObject, fs: GameObject, last = -1; const sq = new Seq();
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 220, anomaly: 0.85, grade: [1.35, 0.55, 0.55], vig: 0.9 }); th = hero(c, 15.2);
      tk = c.actor('Ticket', 'Ticket', 15.2, C_Z, [0.55, 0.45], { y: TOP, shadow: true, emit: 0.15 });
      sh = c.actor('Shade', 'Shade', 15.2, 11.6, [1.5, 2.3], { shadow: false, emit: 0 }); sh.scale = 1.25;
      eyes = c.actor('Eyes', 'Eyes', 15.2, 11.9, [0.5, 0.19], { y: 2.35, emit: 1, shadow: false });
      fs = c.actor('Shade', 'Shade', 15, 25.3, [1.5, 2.3], { y: -9, shadow: false });
      red = c.lamp(15.2, c.fy + 3, 12.5, [1, 0.15, 0.1], 7, 0.5); c.shot(cam(15.2, C_Z, { dist: 6, y: 1.0 }));
    },
    update(c) {
      const L = c.line, step = L >= 3 ? ease((c.t - 0) / 8) * 0 : 0;
      const fwd = L === 3 ? clamp01((c.t - (this as any).t3) / 4) : L >= 4 ? 1 : 0;
      if (L === 3 && !(this as any).t3) (this as any).t3 = c.t;
      const sz = lerp(11.6, 13.2, ease(fwd)); at(sh, 15.2, c.fy, sz); at(eyes, 15.2, c.fy + 2.0 * 1.25 * (1 - 0.0), sz + 0.4);
      eyes.pos[1] = c.fy + 2.35;
      eyes.emit = c.t > 2 ? 1 : 0; if (c.t < 2) eyes.pos = [15.2, c.fy - 9, sz];
      person(c, th, 15.2 + Math.sin(c.t * 25) * 0.02 * Math.min(1, c.t / 4), STAND_Z, c.talking && c.who === 'thana', false, 0, 'scared');
      red.light!.radius = 5 + (strobe(c.t, 17) ? 5 : 0); red.light!.flicker = 0.6;
      c.env({ anomaly: 0.8 + (strobe(c.t, 17) ? 0.2 : 0) });
      if (L !== last) { last = L; c.shake(L === 4 ? 1.4 : 0.5); if (L === 3) c.eng.flash(0.5, [1, 0.1, 0.1], 4); }
      if (L === 4 && c.t - ((this as any).t4 ??= c.t) > 3) c.env({ grade: [0.05, 0.02, 0.02], vig: 1.4 });
      const peek = L === 2 && c.lt >= 1.2 && c.lt < 2.5; at(fs, 15, peek ? c.fy : c.fy - 9, 25.3);
      if (L === 2) sq.run(c, [[1.2, cam(15.2, 13, { dist: 8.5, y: 2.0, pitch: 0.14 })], [2.5, FRONT({ dist: 6, y: 1.4 }), true], [99, cam(15.2, 13, { dist: 8.5, y: 2.0, pitch: 0.14 }), true]]);
      else if (L === 1) sq.run(c, [[2.5, cam(15.2, C_Z, { dist: 3.8, y: 0.95, pitch: 0.3 })], [99, cam(14.4, 14.4, { dist: 5.2, y: 1.1, yaw: -0.3 }), true]]);
      else c.shot(L === 0 ? cam(15.2, 14.2, { dist: 8, y: 1.3 }) : cam(15.2, 12.8, { dist: 8 - (L === 4 ? 1.2 : 0), y: 2.05, pitch: 0.1 }));
    },
  };
};

const madScene = (): CineScene => {
  let th: GameObject, last = -1; const sq = new Seq();
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 160, anomaly: 1, grade: [0.9, 0.8, 1.2], fog: 2 }); th = c.actor('Thana', 'Thana', 20.5, 4.7, [0.75, 1], { flip: false });
      c.lamp(20.5, c.fy + 2.4, 5.8, [0.7, 0.5, 1], 6, 0.5); c.shot(cam(20.5, 4.6, { dist: 7.2, y: 1.0, pitch: 0.42 }));
    },
    update(c) {
      const L = c.line, kn = Math.sin(c.t * 10) > 0;
      at(th, 20.5 + (kn ? 0.04 : 0) + (Math.random() - 0.5) * 0.03, c.fy + (kn ? 0.05 : 0), L >= 2 ? 4.7 : 4.7); th.flip = L >= 2;
      th.tint = c.who === 'narr' ? [0.8, 0.7, 1] : [1, 0.9, 1];
      c.env({ anomaly: 0.8 + Math.sin(c.t * 3) * 0.2, grade: [0.9 + Math.sin(c.t * 2) * 0.15, 0.75, 1.2 + Math.sin(c.t * 3) * 0.2] });
      if (Math.random() < 0.03) c.eng.flash(0.18, Math.random() < 0.5 ? [0, 1, 1] : [1, 0, 1], 9);
      if (L !== last) { last = L; c.shake(0.6); }
      if (kn && Math.floor(c.t * 10 / (Math.PI * 2)) !== (this as any).kc) { (this as any).kc = Math.floor(c.t * 10 / (Math.PI * 2)); c.eng.audio.play('step', { vol: 0.4 }); }
      if (L === 1) sq.run(c, [[1.8, cam(20.5, 4.7, { dist: 4.4, y: 0.9, pitch: 0.3 })], [3.4, cam(20.5, 2.6, { dist: 3.8, y: 1.2, pitch: 0.2 }), true], [99, cam(20.5, 4.7, { dist: 3.2, y: 0.9, pitch: 0.22 }), true]]);
      else c.shot(L === 0 ? cam(20.5, 4.6, { dist: 7.2, y: 1.0, pitch: 0.42 }) : L === 2 ? cam(20.5, 4.4, { dist: 6, y: 1.0, yaw: 0.2 }) : cam(20.5, 4.6, { dist: 3.4, y: 1.0, pitch: 0.2, yaw: -0.15 }));
    },
  };
};

const intro = (): CineScene => {
  let th: GameObject, ti: GameObject, ph = 0;
  return {
    start(c) { c.env({ tod: 0.02, rain: 160, anomaly: 0.1 }); ti = tiwa(c, 17.6); th = hero(c, 13.4); c.shot(cam(15.5, 14.0, { dist: 11, y: 1.2 })); },
    update(c) {
      const k = clamp01(c.t / 30);
      person(c, ti, 17.6, STAND_Z, c.talking && c.who === 'tiwa', c.who === 'thana'); person(c, th, 13.4, STAND_Z, c.talking && c.who === 'thana', c.who === 'tiwa');
      c.env({ anomaly: 0.1 + (Math.floor(c.t / 6) % 2 && Math.sin(c.t * 50) > 0 ? 0.5 : 0) });
      c.shot(cam(c.who === 'thana' ? 14.6 : c.who === 'tiwa' ? 16.4 : 15.5, 14, { dist: 10.5 - k * 2, y: 1.1 }));
    },
  };
};


/** Short jump-scare cutscenes (about 3.6 s). No dialogue: they run on their own clock. */
const scare1 = (): CineScene => {
  let th: GameObject, sh: GameObject, eyes: GameObject, lamp: GameObject, last = -1;
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 200, anomaly: 0.2 }); th = hero(c, 14.2);
      sh = c.actor('Shade', 'Shade', 15, 25.3, [1.5, 2.3], { y: -9, shadow: false }); eyes = c.actor('Eyes', 'Eyes', 15, 25.4, [0.5, 0.19], { y: -9, emit: 1, shadow: false });
      lamp = c.lamp(15, c.fy + 3, 22, [0.6, 0.7, 1], 6, 0.5); c.shot(cam(14.8, 14.4, { dist: 7, y: 1.2 }));
    },
    update(c) {
      const t = c.t, ph = t < 1.3 ? 0 : t < 2.5 ? 1 : 2;
      person(c, th, 14.2, STAND_Z, false, false, 1, ph === 2 ? 'scared' : '');
      lamp.light!.radius = ph === 0 ? 6 : ph === 1 ? (strobe(t, 30, 0.2) ? 7 : 0.3) : 2;
      at(sh, 15, ph === 1 ? c.fy : c.fy - 9, 25.3); at(eyes, 15, ph === 1 && t > 1.45 ? c.fy + 2.0 : c.fy - 9, 25.45);
      if (ph !== last) { last = ph; if (ph === 1) { c.shake(1.2); c.eng.flash(0.25, [0.7, 0.8, 1], 4); c.cut(FRONT({ dist: 6.4, y: 1.4 })); } else if (ph === 2) { c.shake(1.0); c.cut(cam(14.2, 13.8, { dist: 3.0, y: 1.0, pitch: 0.2 })); } }
      c.env({ anomaly: ph === 1 ? 0.9 : 0.25 });
      if (ph === 0) c.shot(cam(14.8 + t * 0.15, 14.4, { dist: 7 - t * 0.5, y: 1.2 })); else c.shot(ph === 1 ? FRONT({ dist: 6.4 - (t - 1.3) * 0.4, y: 1.4 }) : cam(14.2, 13.8, { dist: 3.0 - (t - 2.5) * 0.2, y: 1.0, pitch: 0.2 }));
    },
  };
};
const scare2 = (): CineScene => {
  let th: GameObject, sh: GameObject, eyes: GameObject, red: GameObject, last = -1;
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 200, anomaly: 0.3 }); th = hero(c, 15.4);
      sh = c.actor('Shade', 'Shade', 15.4, 9.6, [1.5, 2.3], { y: -9, shadow: false }); eyes = c.actor('Eyes', 'Eyes', 15.4, 9.7, [0.5, 0.19], { y: -9, emit: 1, shadow: false });
      red = c.lamp(15.4, c.fy + 3, 11, [1, 0.15, 0.1], 0.1, 0.4); c.shot(cam(15.4, 13.4, { dist: 4.2, y: 1.0, pitch: 0.26 }));
    },
    update(c) {
      const t = c.t, ph = t < 1.7 ? 0 : t < 2.7 ? 1 : 2;
      person(c, th, 15.4, STAND_Z, false, false, 1, ph === 2 ? 'scared' : '');
      const rise = clamp01(t / 1.7);
      at(sh, 15.4, rise > 0.2 ? c.fy : c.fy - 9, lerp(9.6, 12.4, ph === 0 ? rise * 0.5 : 1)); sh.tint = [0.3 + rise * 0.7, 0.3 + rise * 0.7, 0.3 + rise * 0.7];
      at(eyes, 15.4, ph >= 1 ? c.fy + 2.2 : c.fy - 9, sh.pos[2] + 0.1);
      red.light!.radius = ph === 0 ? 0.1 + rise * 2 : ph === 1 ? 7 : 3;
      if (ph !== last) { last = ph; if (ph === 1) { c.shake(1.5); c.eng.flash(0.3, [1, 0.1, 0.1], 5); c.cut(cam(15.4, 12.5, { dist: 4.2, y: 1.5, pitch: 0.12 })); } else if (ph === 2) { c.shake(0.8); th.flip = true; c.cut(cam(15.4, 13.4, { dist: 3.3, y: 1.0, pitch: 0.2, yaw: 0.3 })); } }
      c.env({ anomaly: 0.3 + rise * 0.5 });
      if (ph === 0) c.shot(cam(15.4, 13.4, { dist: 4.2 - t * 0.35, y: 1.0, pitch: 0.26 })); else c.shot(ph === 1 ? cam(15.4, 12.5, { dist: 4.2, y: 1.5, pitch: 0.12 }) : cam(15.4, 13.4, { dist: 3.3, y: 1.0, pitch: 0.2, yaw: 0.3 }));
    },
  };
};

/** Secret scene after leaving the shop in hell mode: the demons drag Thana away (torment) or collar her (servant). */
const HC = (o: Partial<Shot> & { z?: number }): Shot => { const { z = 24.4, ...r } = o; return cam(15, z, { yaw: Math.PI, ...r, pitch: Math.max(r.pitch ?? 0.3, 0.62) }); };
const hellScene = (): CineScene => {
  const kind = hellVariant.v; let th: GameObject; const mons: { o: GameObject; a: number; r: number }[] = []; let boss: GameObject | null = null, eyes: GameObject | null = null; const sq = new Seq();
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 0, anomaly: 1, grade: [1.12, 0.7, 0.62], fog: 1.6, vig: 0.8 }); th = hero(c, 15, false); th.pos = [15, c.fy, 24.4];
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, o = c.actor('Hand' + i, i % 3 === 0 ? 'Demon' : 'Ghoul', 15 + Math.cos(a) * 3.2, 24.4 + Math.sin(a) * 2.2, i % 3 === 0 ? [1.0, 1.5] : [0.9, 0.9], { y: -3, shadow: false, flip: Math.cos(a) > 0 }); mons.push({ o, a, r: 3 }); }
      if (kind === 'servant') { boss = c.actor('Boss', 'Demon', 15, 23.2, [1.9, 2.5], { y: -4, shadow: false }); eyes = c.actor('Eyes', 'Eyes', 15, 24.4, [0.5, 0.19], { y: -9, emit: 1, shadow: false, tint: [1, 0.2, 0.1] }); }
      c.lamp(15, c.fy + 2, 23.5, [1, 0.25, 0.1], 9, 0.6); c.shot(HC({ dist: 7, y: 1.2, pitch: 0.3 }));
    },
    update(c) {
      const L = c.line, rise = clamp01((c.t - (L >= 1 ? 0 : 99)) / 2); void rise;
      const up = L >= 1 ? ease(clamp01((c.t - c.t + c.lt + (L >= 2 ? 3 : 0)) / 3)) : 0;
      const close = L >= 2 ? ease(clamp01((c.lt + (L >= 3 ? 4 : 0)) / (kind === 'torment' ? 4 : 5))) : 0;
      mons.forEach((m, i) => {
        const r = lerp(3.2, 0.7, close), bob = Math.sin(c.t * 2 + i) * 0.06;
        m.o.pos = [15 + Math.cos(m.a + c.t * 0.15) * r, c.fy + lerp(-2.4, 0, up) + bob + (i % 2) * 0.03, 24.4 + Math.sin(m.a + c.t * 0.15) * r * 0.65];
        m.o.tint = [1, 1 - close * 0.1, 1 - close * 0.1];
      });
      const talk = c.talking && c.who === 'thana';
      if (kind === 'torment') {
        const drag = L >= 4 ? ease(clamp01(c.lt / 5)) : 0, sx = Math.sin(c.t * 40) * 0.03 * (L >= 2 ? 1 : 0);
        person(c, th, 15 + sx, 24.4 + drag * 4.2, talk, false, 0, L >= 1 ? 'scared' : ''); th.pos[1] = c.fy - drag * 1.3 + (L >= 4 ? Math.sin(c.t * 18) * 0.05 : 0);
        th.tint = [1.2 - drag, 0.7 - drag * 0.6, 0.6 - drag * 0.5];
        if (L >= 4) { c.env({ vig: 0.8 + drag * 0.8 }); c.shake(0.4); }
      } else {
        person(c, th, 15, 24.4, talk, false, 0.4, L >= 3 ? 'sad' : 'scared'); const dark = L >= 4 ? ease(clamp01(c.lt / 4)) : 0;
        th.tint = [1 - dark * 0.6, 1 - dark * 0.8, 1 - dark * 0.8];
        if (boss) at(boss, 15, c.fy + lerp(-4, 0, ease(clamp01((c.t - 0.5) / 2.5))), lerp(22.6, 23.0, up));
        if (eyes) { at(eyes, 15, L >= 4 ? c.fy + 1.05 : c.fy - 9, 24.5); eyes.emit = 0.6 + Math.abs(Math.sin(c.t * 3)) * 0.4; }
      }
      if (c.lt < 0.05 && L >= 1) c.eng.flash(0.25, [1, 0.2, 0.1], 4);
      c.env({ anomaly: 0.85 + Math.sin(c.t * 3) * 0.15 });
      if (L === 0) c.shot(HC({ dist: 7, y: 1.2, pitch: 0.3 }));
      else if (L === 1) sq.run(c, [[2.0, HC({ dist: 7.5, y: 1.0, pitch: 0.42 })], [99, HC({ dist: 4.6, y: 0.3, pitch: 0.12 }), true]]);
      else if (L === 2) sq.run(c, [[2.2, HC({ dist: 3.6, y: 1.0, pitch: 0.22 })], [99, HC({ dist: 5.6, y: 1.4, pitch: 0.3, yaw: 0.5 }), true]]);
      else if (L === 3) c.shot(kind === 'servant' ? HC({z: 23.4, dist: 4.4, y: 1.8, pitch: 0.14 }) : HC({ dist: 4.4, y: 1.0, pitch: 0.3 }));
      else sq.run(c, [[2.5, HC({z: 24.8, dist: 6.5, y: 1.2, pitch: 0.3 })], [99, kind === 'servant' ? HC({z: 24.2, dist: 3.2, y: 1.0, pitch: 0.2 }) : HC({z: 27, dist: 9, y: 0.8, pitch: 0.5 }), false]]);
    },
  };
};

/** Ending "Pawnshop Man": Thana wakes from a dream, Tiwa fires her, the camera tours the ransacked shop. */
const pawnmanScene = (): CineScene => {
  let th: GameObject, ti: GameObject, last = -1, t4 = -1; const sq = new Seq(); const mess: { o: GameObject; x: number; z: number; y: number }[] = [];
  return {
    start(c) {
      c.env({ tod: 0.02, rain: 200, anomaly: 0.5, grade: [0.8, 0.85, 1.1] }); th = hero(c, 15.5, false); ti = tiwa(c, 15, true); ti.pos = [15, c.fy - 9, 25]; c.lamp(15.5, c.fy + 2.4, 14.5, [1, 0.8, 0.5], 6, 0.1);
      const add = (n: string, spr: string, x: number, z: number, size: [number, number], y = 0, flip = false) => { const o = c.actor(n, spr, x, z, size, { y: -9, flip }); mess.push({ o, x, z, y }); };
      for (let i = 0; i < 7; i++) add('Paper' + i, i % 2 ? 'Note' : 'Ticket', 11 + i * 1.6, 17 + (i % 3) * 0.8, [0.4, 0.5], 0, i % 2 === 0);
      add('Crate1', 'Crate Broken', 12.5, 18.4, [1.1, 0.7]); add('Crate2', 'Crate Broken', 19.6, 17.6, [1.1, 0.7], 0, true); add('Bar', 'Crowbar', 17.2, 18.2, [0.9, 0.3]);
      for (let i = 0; i < 7; i++) add('Pried' + i, 'Locker Pried', 14.5 + i * 2, 2.7, [1, 1.5], 0);
      add('Bar2', 'Crowbar', 20.6, 4.2, [0.9, 0.3]);
      c.shot(cam(15.5, 14.2, { dist: 5, y: 1.0, pitch: 0.3 }));
    },
    update(c) {
      const L = c.line, talkT = c.talking && c.who === 'thana', talkW = c.talking && c.who === 'tiwa';
      const asleep = L <= 0, wake = L === 1 ? clamp01(c.lt / 0.4) : 1;
      // Thana: slumped and breathing, then jolts up
      th.pos = [15.5 + (L === 1 ? Math.sin(c.lt * 40) * 0.05 * (1 - wake) : 0), c.fy + (asleep ? -0.18 + Math.sin(c.t * 1.2) * 0.02 : (L === 1 ? Math.sin(wake * Math.PI) * 0.35 : (talkT ? Math.abs(Math.sin(c.t * 13)) * 0.04 : 0))), STAND_Z];
      c.param(th, 'talking', talkT); c.param(th, 'scared', L === 1 || L === 5 || L === 6); c.param(th, 'sad', L >= 8); th.tint = asleep ? [0.5, 0.5, 0.7] : [1, 1, 1];
      if (asleep) c.say('zz', 'Z z z', [15.5, c.fy + 1.3 + Math.sin(c.t) * 0.05, STAND_Z], '#9fb4ff'); else c.unsay('zz');
      c.env({ anomaly: asleep ? 0.7 + Math.sin(c.t * 3) * 0.2 : L >= 3 ? 0 : 0.2, grade: asleep ? [1.2, 0.6, 0.6] : [0.85, 0.9, 1.05], rain: 200 });
      // Tiwa walks in through the shop door at line 4
      if (L >= 4 && t4 < 0) t4 = c.t;
      const wk = t4 < 0 ? 0 : clamp01((c.t - t4) / 3.2);
      if (L >= 4) { ti.pos = [lerp(15, 17.3, ease(wk)), c.fy + (wk < 1 ? Math.abs(Math.sin(c.t * 9)) * 0.04 : 0) + (talkW ? Math.abs(Math.sin(c.t * 13)) * 0.05 : 0), lerp(24.5, 16.8, ease(wk))]; c.param(ti, 'moving', wk < 1); c.param(ti, 'talking', talkW); ti.flip = true; ti.tint = L === 9 ? [1.15, 0.85, 0.85] : [1, 1, 1]; }
      // clutter appears once Tiwa opens the door
      mess.forEach((m) => { m.o.pos = [m.x, c.fy + (L >= 4 ? m.y : -9), m.z]; });
      if (L !== last) { last = L; if (L === 1) { c.eng.flash(0.4, [1, 1, 1], 5); c.shake(1.0); } if (L === 5) c.shake(0.6); if (L === 9) c.shake(0.5); if (L === 4) c.eng.flash(0.2, [0.7, 0.8, 1], 3); }
      if (L === 10) { th.pos = [lerp(15.5, 15, ease(clamp01(c.lt / 7))), c.fy + Math.abs(Math.sin(c.t * 7)) * 0.03, lerp(STAND_Z, 24.5, ease(clamp01(c.lt / 7)))]; th.tint = [0.7, 0.7, 0.8]; }
      // camera
      if (L === 0) c.shot(cam(15.5, 13.8, { dist: 5.2 - Math.min(c.lt, 6) * 0.12, y: 0.8, pitch: 0.24 }));
      else if (L === 1) c.shot(cam(15.5, 13.6, { dist: 3.2, y: 1.0, pitch: 0.2 }));
      else if (L === 2 || L === 3) c.shot(cam(15.5, 14, { dist: 5.6, y: 1.0 }));
      else if (L === 4) sq.run(c, [[2.2, FRONT({ dist: 7, y: 1.2 })], [99, cam(15.5, 14.6, { dist: 7.5, y: 1.1 }), true]]);
      else if (L === 5) sq.run(c, [[1.6, cam(17.3, 17, { dist: 3.6, y: 1.0, yaw: 0.3 })], [99, cam(16.4, 14.4, { dist: 5.2, y: 1.1, yaw: -0.15 }), true]]);
      else if (L === 6) sq.run(c, [[2.4, cam(15.5, 17.8, { dist: 5.6, y: 0.4, pitch: 0.5 })], [4.8, cam(20.5, 3.6, { dist: 6.4, y: 1.4, pitch: 0.28 }), true], [7.0, cam(20.5, 3.0, { dist: 3.4, y: 1.2, pitch: 0.2, yaw: 0.25 }), true], [99, cam(15.5, 14.4, { dist: 9.5, y: 1.4 }), true]]);
      else if (L === 7) sq.run(c, [[3.0, cam(17.3, 16.6, { dist: 3.8, y: 1.2, yaw: 0.2 })], [99, cam(15.4, 15, { dist: 6.0, y: 1.1 }), true]]);
      else if (L === 8) c.shot(cam(15.5, 13.6, { dist: 3.8, y: 1.0, pitch: 0.24 }));
      else if (L === 9) c.shot(cam(17.3, 16.6, { dist: 3.0, y: 1.3, pitch: 0.2 }));
      else sq.run(c, [[3, cam(15.2, 17, { dist: 7, y: 1.0 })], [99, cam(15.2, 22, { dist: 9, y: 1.2, pitch: 0.4 }), false]]);
    },
  };
};

export const CINE_SCENES: Record<CineId, () => CineScene> = {
  cat, message, photo, clock, good: () => dawnScene('good'), secret: () => dawnScene('secret'), normal: normalScene, bad: badScene, madness: madScene, intro, hell: hellScene, true: hellScene, hellord: hellScene, pawnman: pawnmanScene, scare1, scare2,
};
export type { V3 };
