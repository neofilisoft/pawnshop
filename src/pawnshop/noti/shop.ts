import type { Engine } from '../../engine';
import { Scene } from '../../scene';
import { Kind, World, STEP } from '../../world';
import { artURL, paintURL } from '../../sprite';
import { emitterFrom } from '../../particles';
import { HERO, PAL } from '../../project';
import { COUNTER, FLOOR_H, GD, GW, ROOM_SPOT, SPOT, buildPlan } from './layout';
import { DIRECTOR_LUA, THANA_LUA } from './scripts';

/** Palette for a person sprite built from the shared 12x16 NoTi hero art. */
export const person = (o: Partial<typeof PAL>) => artURL(HERO, { ...PAL, ...o });
const shade = (hex: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

/** Names of the sprite and clip assets the Lua scripts look up. */
export const SPRITE = { thana: 'Thana', courier: 'Courier', owner: 'Owner', shade: 'Shade', waiting: 'Waiting', reflection: 'Reflection', box: 'Parcel', ghostBox: 'Parcel Cold', envelope: 'Red Envelope' } as const;

/** Lamp objects the host dims, flickers and brightens as the night goes wrong. */
export const LAMPS = ['Lamp Counter', 'Lamp Front', 'Lamp Locker', 'Lamp Manager'] as const;

export function buildShop(eng: Engine) {
  const A = eng.assets, sc = new Scene();
  A.load([]);
  const sp = (n: string, d: { url: string; fw: number; fh: number }) => A.add('sprite', n, d).id;
  const hero = sp(SPRITE.thana, person({ b: '#4a6a8a', d: '#2a3548', h: '#2a1c14', r: '#f0c9a0' }));
  sp(SPRITE.courier, person({ b: '#c0392b', d: '#7a1e16', h: '#f2c14d', r: '#c0392b' }));
  sp(SPRITE.owner, person({ b: '#1c2a5a', d: '#0f1735', h: '#3a3a44', r: '#c8cad6' }));
  const shadeId = sp(SPRITE.shade, person({ b: '#0b0910', d: '#0b0910', h: '#0b0910', s: '#17131f', r: '#0b0910', w: '#0b0910', k: '#0b0910' }));
  sp(SPRITE.waiting, person({ b: '#5a5f6a', d: '#2f323a', h: '#1b1626', s: '#b9bcc4', r: '#5a5f6a' }));
  sp('Tiwa Seated', paintURL(14, 14, 1, (x) => {
    const r = (c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
    r('#2a1c14', 2, 3, 10, 11); r('#d8d8e0', 3, 0, 8, 3); r('#d8d8e0', 3, 2, 1, 3); r('#d8d8e0', 10, 2, 1, 3);
    r('#e8d2b8', 4, 3, 6, 5); r('#1a1a24', 5, 5, 1, 2); r('#1a1a24', 8, 5, 1, 2); r('#1a1a24', 6, 7, 2, 1);
    r('#e8d2b8', 4, 8, 6, 1); r('#23232f', 3, 9, 8, 5); r('#e8d2b8', 4, 12, 2, 1); r('#e8d2b8', 8, 12, 2, 1);
  }));
  sp(SPRITE.reflection, person({ b: '#4a6a8a', d: '#2a3548', h: '#2a1c14', r: '#f0c9a0' }));

  const counter = sp('Counter', paintURL(16, 16, 1, (x) => { x.fillStyle = '#3a2517'; x.fillRect(0, 6, 16, 10); x.fillStyle = '#5a3b26'; x.fillRect(0, 3, 16, 5); x.fillStyle = '#7a5236'; x.fillRect(0, 3, 16, 1); x.fillStyle = '#2a1a10'; x.fillRect(0, 15, 16, 1); }));
  const locker = sp('Locker', paintURL(16, 24, 1, (x) => { x.fillStyle = '#4b5666'; x.fillRect(1, 1, 14, 23); x.fillStyle = '#3a4352'; x.fillRect(1, 1, 14, 1); x.fillRect(8, 2, 1, 22); x.fillStyle = '#2a313c'; for (let i = 0; i < 3; i++) { x.fillRect(3, 4 + i, 4, 1); x.fillRect(10, 4 + i, 4, 1); } x.fillStyle = '#c9b25a'; x.fillRect(6, 13, 1, 2); x.fillRect(11, 13, 1, 2); }));
  const desk = sp('Desk', paintURL(32, 16, 1, (x) => { x.fillStyle = '#4a3220'; x.fillRect(0, 5, 32, 11); x.fillStyle = '#6d4a2e'; x.fillRect(0, 3, 32, 4); x.fillStyle = '#2a1a10'; x.fillRect(2, 8, 12, 6); x.fillRect(18, 8, 12, 6); x.fillStyle = '#d8cfb0'; x.fillRect(20, 1, 6, 3); x.fillStyle = '#c9b25a'; x.fillRect(7, 10, 2, 1); x.fillRect(23, 10, 2, 1); }));
  const mirror = sp('Mirror', paintURL(16, 24, 1, (x) => { x.fillStyle = '#b08a3a'; x.fillRect(0, 0, 16, 24); x.fillStyle = '#7a5e22'; x.fillRect(1, 1, 14, 22); const g = x.createLinearGradient(0, 2, 0, 22); g.addColorStop(0, '#b8d0e0'); g.addColorStop(1, '#6f8fa6'); x.fillStyle = g; x.fillRect(2, 2, 12, 20); x.fillStyle = '#ffffff55'; x.fillRect(3, 3, 2, 8); }));
  const door = sp('Front Door', paintURL(32, 32, 1, (x) => { x.fillStyle = '#1b1626'; x.fillRect(0, 0, 32, 32); x.fillStyle = '#3d5a78'; x.fillRect(2, 2, 12, 28); x.fillRect(18, 2, 12, 28); x.fillStyle = '#7fa6c6'; x.fillRect(3, 3, 3, 20); x.fillRect(19, 3, 3, 20); x.fillStyle = '#c9b25a'; x.fillRect(14, 14, 1, 5); x.fillRect(17, 14, 1, 5); }));
  const box = sp(SPRITE.box, paintURL(16, 16, 1, (x) => { x.fillStyle = '#b88a55'; x.fillRect(2, 5, 12, 10); x.fillStyle = '#d9ac72'; x.fillRect(2, 5, 12, 3); x.fillStyle = '#e8dcc0'; x.fillRect(7, 5, 2, 10); x.fillStyle = '#7a5a36'; x.fillRect(2, 14, 12, 1); }));
  sp(SPRITE.ghostBox, paintURL(16, 16, 1, (x) => { x.fillStyle = '#8fb4c8'; x.fillRect(2, 5, 12, 10); x.fillStyle = '#b8d8e8'; x.fillRect(2, 5, 12, 3); x.fillStyle = '#e8f4ff'; x.fillRect(7, 5, 2, 10); x.fillStyle = '#5a8cb0'; x.fillRect(3, 11, 1, 3); x.fillRect(8, 12, 1, 2); x.fillRect(12, 10, 1, 4); }));
  sp(SPRITE.envelope, paintURL(8, 8, 1, (x) => { x.fillStyle = '#b3262e'; x.fillRect(0, 2, 8, 5); x.fillStyle = '#d8434a'; x.fillRect(0, 2, 8, 1); x.fillStyle = '#7a1219'; x.fillRect(3, 3, 2, 2); }));
  const bulb = sp('Bulb', paintURL(8, 8, 1, (x) => { x.fillStyle = '#4a4a55'; x.fillRect(3, 0, 2, 3); x.fillStyle = '#fff1b8'; x.fillRect(2, 3, 4, 4); x.fillStyle = '#ffffff'; x.fillRect(3, 4, 2, 2); }));
  const post = sp('Street Post', paintURL(8, 24, 1, (x) => { x.fillStyle = '#2a2a33'; x.fillRect(3, 5, 2, 19); x.fillRect(1, 3, 6, 3); x.fillStyle = '#ffe9a8'; x.fillRect(2, 4, 4, 1); }));
  const plant = sp('Plant', paintURL(16, 16, 1, (x) => { x.fillStyle = '#5a3b26'; x.fillRect(5, 10, 6, 6); x.fillStyle = '#2f7d3b'; x.fillRect(4, 3, 8, 8); x.fillStyle = '#58ad4f'; x.fillRect(6, 2, 4, 5); }));
  const clip = (name: string, frames: number[], fps: number) => A.add('clip', name, { sprite: hero, fps, frames, loop: true }).id;
  clip('idle', [0], 1); clip('walk', [1, 2], 7);
  A.add('script', 'thana', { src: THANA_LUA }); const director = A.add('script', 'director', { src: DIRECTOR_LUA }).id, thana = A.byName('thana', 'script')!.id;

  const plan = buildPlan(Kind), w = new World(GW, GD); w.h.set(plan.h); w.kind.set(plan.kind); sc.world = w;
  const fy = FLOOR_H * STEP, put = (name: string, sprite: string, x: number, z: number, size: [number, number], solid = false, y = fy) => {
    const o = sc.create(name, [x, y, z]); o.sprite = sprite; o.size = size; o.solid = solid; return o;
  };
  // counter run: staff side north, customer side south
  const tag = <T extends { props: Record<string, any> }>(o: T, pick: string, th: string, en: string): T => { o.props.pick = pick; o.props.tip = th + '|' + en; return o; };
  for (let x = COUNTER.x0; x <= COUNTER.x1; x++) tag(put('Counter', counter, x + 0.5, COUNTER.z + 0.5, [1, 1], true), 'counter', 'เคาน์เตอร์', 'Counter');
  // the counter telephone: click it to dial (the developer-mode code lives here)
  const phoneSp = sp('Phone', paintURL(10, 8, 1, (x) => { const r = (c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h); }; r('#1a1a1f', 0, 3, 10, 5); r('#2b2b33', 1, 4, 8, 3); r('#8f8f99', 3, 5, 4, 1); r('#111', 1, 1, 8, 2); r('#2b2b33', 0, 1, 2, 2); r('#2b2b33', 8, 1, 2, 2); r('#d9b45a', 4, 6, 2, 1); }));
  const ph = tag(put('Phone', phoneSp, 13.2, COUNTER.z + 0.5, [0.7, 0.56], false, fy + 0.8), 'act:phone', 'โทรศัพท์ · กดเพื่อใช้', 'Telephone · click to use'); ph.shadow = false;
  // lockers along the back wall of the locker room, desk and plant in the manager's office
  for (let i = 0; i < 7; i++) tag(put('Locker', locker, 14.5 + i * 2, 2.5, [1, 1.5], true), 'room:locker', 'ตู้ล็อกเกอร์ · ไปห้องล็อกเกอร์', 'Lockers · go to the locker room').shadow = true;
  tag(put('Desk', desk, 6.5, 3.2, [2, 1], true), 'room:manager', 'โต๊ะผู้จัดการ · ไปห้องผู้จัดการ', "Manager's desk · go to the office"); put('Plant', plant, 2.6, 2.4, [0.9, 0.9], true); put('Plant', plant, 27.4, 18.4, [0.9, 0.9], true);
  tag(put('Mirror', mirror, SPOT.mirror[0], SPOT.mirror[1], [1, 1.5], true), 'inspect:mirror', 'กระจก · ตรวจกระจก', 'Mirror · check the mirror').emit = 0.12;
  const d = tag(put('Front Door', door, 15.0, 26.4, [2, 2]), 'room:front', 'ประตูหน้าร้าน · ไปหน้าร้าน', 'Front door · go to the storefront'); d.shadow = false; d.emit = 0.1;
  // the black shape that warps across the counter during a lamp flicker; parked far below the floor until the host sends it
  const warp = put('Warp Shade', shadeId, 0, 17.6, [1.5, 2.3], false, -60); warp.shadow = false;
  // lamps: one per room, plus the street post outside the glass
  const lamp = (name: string, x: number, z: number, color: [number, number, number], radius: number) => {
    const o = put(name, bulb, x, z, [0.4, 0.4], false, fy + 2.3); o.shadow = false; o.emit = 1; o.light = { color, radius, flicker: 0.15, offY: -0.5 };
  };
  lamp(LAMPS[0], 15.5, 16.8, [1, 0.82, 0.52], 11); lamp(LAMPS[1], 15, 23, [1, 0.9, 0.7], 9); lamp(LAMPS[2], 20.5, 6.5, [0.75, 0.9, 1], 10); lamp(LAMPS[3], 6.5, 6.5, [1, 0.78, 0.48], 8);
  const sp1 = put('Street Post', post, 8.5, 28.2, [0.5, 1.5], false, 0); sp1.light = { color: [1, 0.85, 0.5], radius: 9, flicker: 0.4, offY: 1.3 };
  const sp2 = put('Street Post', post, 22.5, 28.2, [0.5, 1.5], false, 0); sp2.light = { color: [1, 0.85, 0.5], radius: 9, flicker: 0.4, offY: 1.3 };
  // rain over the street and a little fog drifting inside
  const rain = sc.create('Rain', [15, 7, 28]); rain.emitter = { ...emitterFrom('Water Spray'), rate: 160, max: 500, dir: [0.15, -1, 0], spread: 4, speed: [7, 9], life: [0.7, 0.9], gravity: 4, radius: 9, size: [0.05, 0.04], c0: [0.7, 0.82, 1, 0.55], c1: [0.7, 0.82, 1, 0] };
  sc.create('Fog Bank', [15, fy + 0.4, 17]).emitter = { ...emitterFrom('Fog'), rate: 1.2, max: 20 };
  const h = sc.create('Thana', [ROOM_SPOT.counter[0], fy, ROOM_SPOT.counter[1]]); h.sprite = hero; h.size = [0.75, 1]; h.animator = { clip: null, playing: true, t: 0 }; h.script = thana;
  const dir = sc.create('Director', [0, 0, 0]); dir.script = director;
  sc.env.follow = h.id; sc.env.tod = 0.02; sc.env.auto = false; sc.env.bloom = 0.8; sc.env.vig = 0.6; sc.env.fog = 1.1;
  sc.env.cam = { yaw: 0, pitch: 0.95, dist: 25, fov: 0.5 }; sc.env.dof = { ...sc.env.dof, on: true, aperture: 0.12, maxBlur: 5 };
  sc.rebuildBlocked(); eng.scene = sc; eng.focusOn(h.pos); eng.follow = null;
  return { thana: h, scene: sc, warp };
}
