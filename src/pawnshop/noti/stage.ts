import { Engine } from '../../engine';
import { Input } from '../../input';
import { Runtime } from '../../framework';
import { artURL } from '../../sprite';
import { HERO, PAL } from '../../project';
import { COAT, HAIR, SKIN } from '../game/data';
import type { Look, Room } from '../game/types';
import { tr } from '../i18n';
import { ROOM_SPOT, WARP, findPath } from './layout';
import { LAMPS, SPRITE, buildShop, person } from './shop';
import { Cine, addCineSprites, type CineId, type Who } from './cine';
import { CINE_SCENES } from './cinescenes';
import { makeMonsters, type HellMon } from './hell';

/** Everything the 3D scene needs to know about the game, flattened. React fills it in each render. */
export interface StageView {
  room: Room; look: Look | null; customerId: string | null; courier: { ghost: boolean } | null; reflection: boolean;
  tiwa: boolean; owners: boolean; waiting: boolean; lingers: boolean; haunt: boolean; anomaly: number; dark: boolean;
  parcels: number; ghostParcel: boolean; envelope: number; thunder: number; knock: number;
  /** A lamp flicker episode may bring the shade; the app turns this on during the shift only. */
  scareOk: boolean;
  /** Latest log line, shown as a subtitle over the scene. */
  caption: string;
  /** Rooms where something is waiting to be found (drawn as a "!" over the room). */
  marks: Room[];
  /** People standing in the free space of the shop while nobody is at the counter, and the ones waiting outside the door before opening. */
  queue: Look[]; qslot: number[]; waiters: Look[];
  /** Counter for idle oddities (knocks, steps, a lamp flicker) and which kind it was. */
  oddSeq: number; oddKind: string;
}
export const EMPTY_VIEW: StageView = {
  room: 'counter', look: null, customerId: null, courier: null, reflection: true, tiwa: false, owners: false, waiting: false, lingers: false, haunt: false,
  anomaly: 0, dark: false, parcels: 0, ghostParcel: false, envelope: 0, thunder: 0, knock: 0, scareOk: false, caption: '', marks: [], queue: [], qslot: [], waiters: [], oddSeq: 0, oddKind: '',
};
export interface StageHooks { onHellTouch?: (url: string) => void; onHellExit?: () => void; onScare?: () => void; onPick?: (action: string) => void; onError?: (m: string) => void }

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const dim = (h: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export const lookName = (l: Look) => `cust-${l.skin}-${l.hair}-${l.style}-${l.coat}`;
export const ROOM_TITLE: Record<Room, [string, string]> = { counter: ['เคาน์เตอร์', 'Counter'], manager: ['ห้องผู้จัดการ', "Manager's office"], locker: ['ห้องล็อกเกอร์', 'Locker room'], front: ['หน้าร้าน', 'Storefront'] };
/** Thunder is two quick flashes, the second weaker (same shape as the old 2D effect). */
export const THUNDER_FLASHES: { at: number; k: number }[] = [{ at: 0, k: 0.8 }, { at: 0.2, k: 0.5 }];

export interface Stage { setGhost(on: boolean): void; teleport(x: number, z: number): void; setHell(on: boolean): void; playCine(id: CineId): void; cineLine(i: number, who: Who, talking: boolean): void; stopCine(): void; setView(v: StageView): void; unlock(): void; setMuted(m: boolean): void; destroy(): void; eng: Engine; rt: Runtime }

/** Boots a NoTi engine on a canvas, builds the shop diorama, and exposes the game to the Lua scripts as `Pawn`. */
export function createNotiStage(canvas: HTMLCanvasElement, hooks: StageHooks = {}): Stage {
  const input = new Input(canvas), eng = new Engine(canvas, input);
  input.enabled = false;
  const rt = new Runtime(eng, (m, l) => { if (l === 'error') hooks.onError?.(m); });
  const shop = buildShop(eng), L = rt.lua, ui = eng.ui;
  addCineSprites(eng);
  let cineAnom = 0, thanaSprite: string | null = shop.thana.sprite;
  const cine = new Cine(eng, (hide) => { if (hide) { thanaSprite = shop.thana.sprite; shop.thana.sprite = null; ui.remove('tip'); ui.remove('room'); ui.remove('caption'); for (const r of Object.keys(ROOM_SPOT)) ui.remove('mark-' + r); } else { shop.thana.sprite = thanaSprite; lastRoom = null; } }, CINE_SCENES);
  cine.onAnomaly = (k) => { cineAnom = k; };
  let hell = false, hellMon: HellMon[] = [], hellAnom = 0, hellCool = 0;
  let cur: StageView = { ...EMPTY_VIEW }, vt = L.table(), lastThunder = 0, lastOdd = 0, lastCaption = '', lastRoom: Room | null = null;
  const base = { vig: eng.scene.env.vig, fog: eng.scene.env.fog };
  const lamps = LAMPS.map((n) => eng.scene.find(n)!).filter(Boolean);
  const lampBase = lamps.map((o) => ({ r: o.light!.radius, f: o.light!.flicker }));
  const pending: { t: number; k: number }[] = [];
  // lamp flicker episode, and the 25% of them where the shade warps across the counter. Screen-only: uses Math.random, never the game RNG.
  let epNext = 12 + Math.random() * 18, ep = 0, scareOn = false, warped = false, scareT = 0, clock = 0, force = false;

  const custSprite = (l: Look): string => {
    const name = lookName(l);
    if (!eng.assets.byName(name, 'sprite')) {
      const coat = hex(COAT[l.coat] ?? COAT[0]), skin = hex(SKIN[l.skin] ?? SKIN[0]);
      eng.assets.add('sprite', name, artURL(HERO, { ...PAL, b: coat, d: dim(coat, 0.55), s: skin, h: l.style === 2 ? skin : hex(HAIR[l.hair] ?? HAIR[0]), r: dim(coat, 1.2) }));
    }
    return name;
  };
  const V = () => (cine.active || hell ? EMPTY_VIEW : cur);
  /** The mirror image of a person: same face and clothes, cooler and darker, so it reads as the same customer. */
  const reflSprite = (l: Look): string => {
    const name = 'refl-' + lookName(l);
    if (!eng.assets.byName(name, 'sprite')) {
      const cool = (h: string, k: number) => '#' + [1, 3, 5].map((i, j) => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k * (j === 2 ? 1.25 : j === 0 ? 0.8 : 1))).toString(16).padStart(2, '0')).join('');
      const coat = cool(hex(COAT[l.coat] ?? COAT[0]), 0.62), skin = cool(hex(SKIN[l.skin] ?? SKIN[0]), 0.78);
      eng.assets.add('sprite', name, artURL(HERO, { ...PAL, b: coat, d: dim(coat, 0.55), s: skin, h: l.style === 2 ? skin : cool(hex(HAIR[l.hair] ?? HAIR[0]), 0.7), r: dim(coat, 1.2) }));
    }
    return name;
  };
  let ghost = false, ghostSet: HellMon[] = [];
  /** Ghost night: about 70% of the customers show their true (monster) form. Deterministic per look, screen-only. */
  const gSprite = (l: Look) => { const n = custSprite(l); if (!ghost || !ghostSet.length) return n; let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 10 < 7 ? ghostSet[h % ghostSet.length].name : n; };
  const names = (ls: Look[]) => { const t = L.table(); ls.forEach((l, i) => t.set(i + 1, gSprite(l))); return t; };
  const nums = (a: number[]) => { const t = L.table(); a.forEach((n, i) => t.set(i + 1, n)); return t; };
  const rebuildTable = () => {
    const view = cine.active || hell ? EMPTY_VIEW : cur;
    const mons = L.table(); hellMon.forEach((m, i) => mons.set(i + 1, m.name));
    vt = L.table({
      hell, monsters: mons, nm: hellMon.length,
      room: view.room, customerSprite: view.look ? gSprite(view.look) : undefined, customerId: view.customerId ?? undefined,
      courier: !!view.courier, courierGhost: !!view.courier?.ghost, reflect: view.reflection, owners: view.owners, tiwa: view.tiwa, waiting: view.waiting,
      reflectSprite: view.look ? reflSprite(view.look) : undefined, queue: names(view.queue), nq: view.queue.length, qslot: nums(view.qslot), waiters: names(view.waiters), nw: view.waiters.length,
      lingers: view.lingers, haunt: view.haunt, anomaly: view.anomaly, dark: view.dark, parcels: view.parcels, ghostParcel: view.ghostParcel, envelope: view.envelope, knock: view.knock,
    });
  };
  rebuildTable();

  rt.expose('Pawn', {
    room: () => V().room,
    hellCheck: (x: number, z: number, i: number) => {
      if (!hell || hellCool > 0) return false;
      const p = shop.thana.pos; if (Math.hypot(p[0] - x, p[2] - z) > 1.25) return false;
      hellCool = 3.5; hellAnom = Math.min(1, hellAnom + 0.2); eng.flash(0.35, [1, 0.9, 0.9], 6); hooks.onHellTouch?.(hellMon[i - 1]?.url ?? ''); return true;
    },
    view: () => vt,
    /** Waypoints from (x, z) to the spot for a room, as an array of {x, z}. Empty when already there or unreachable. */
    route: (x: number, z: number, room: string) => {
      const to = ROOM_SPOT[room as Room] ?? ROOM_SPOT.counter, w = eng.scene.world, cur = shop.thana.pos[1];
      const pts = findPath((px, pz) => w.walkable(px, pz, cur), [x, z], to), out = L.table();
      pts.forEach((p, i) => out.set(i + 1, L.table({ x: p[0], z: p[1] })));
      return out;
    },
  });

  rt.onPick = (_g, action) => hooks.onPick?.(action);
  rt.onHover = (g) => {
    ui.remove('tip');
    const t = g && String(g.props.tip ?? ''); if (!g || !t) return;
    const [th, en] = t.split('|'); ui.world('tip', tr(th, en ?? th), [g.pos[0], g.pos[1] + g.size[1] * g.scale + 0.35, g.pos[2]], { bg: 'rgba(8,10,20,.88)', size: 12 });
  };

  const syncMarks = () => {
    for (const r of Object.keys(ROOM_SPOT) as Room[]) {
      const id = 'mark-' + r, on = V().marks.includes(r) && r !== V().room;
      if (on && !ui.has(id)) ui.world(id, '!', [ROOM_SPOT[r][0], 3.1, ROOM_SPOT[r][1]], { size: 22, color: '#f2c14d', bg: 'rgba(8,10,20,.75)' });
      if (!on) ui.remove(id);
    }
  };
  const setRoomTitle = () => { const [th, en] = ROOM_TITLE[V().room]; ui.label('room', tr(th, en), { x: 0.03, y: 0.05, anchor: 'l', size: 15, color: '#e8dcc0' }); };

  /** Dim, flicker and warm the lamps as the night goes wrong; a flicker episode chops the counter and storefront lamps. */
  const lampsTick = () => {
    const a = cine.active ? cineAnom : hell ? 0.35 + hellAnom * 0.65 : V().anomaly / 100, chop = ep > 0 && Math.sin(clock * 70) > 0;
    lamps.forEach((o, i) => {
      const b = lampBase[i], hit = chop && i < 2;
      o.light!.radius = V().dark ? 1.2 : b.r * (1 - a * 0.35) * (hit ? 0.15 : 1); o.light!.flicker = Math.min(1, b.f + a * 0.9);
    });
    eng.scene.env.vig = base.vig + a * 0.35; eng.scene.env.fog = base.fog + a * 0.9;
  };

  const warpTick = (dt: number) => {
    if (V().scareOk || force) {
      if (ep > 0) { ep -= dt; if (scareOn) scareT += dt; if (ep <= 0) { scareOn = false; warped = false; force = false; } }
      else { epNext -= dt; if (epNext <= 0) { ep = 1; epNext = Math.max(10, 38 - V().anomaly / 4 + Math.random() * 14); scareOn = Math.random() < 0.25; warped = false; scareT = 0; } }
    } else { ep = 0; scareOn = false; warped = false; }
    const w = shop.warp;
    if (scareOn && scareT >= 0.15) {
      if (!warped) { warped = true; hooks.onScare?.(); eng.flash(0.22, [0.55, 0.65, 1], 7); }
      const p = Math.min(1, (scareT - 0.15) / 0.12);
      w.pos = [WARP.x0 + (WARP.x1 - WARP.x0) * p + (p >= 1 ? (Math.random() - 0.5) * 0.25 : 0), WARP.y, WARP.z]; w.prev = [...w.pos];
    } else if (w.pos[1] > -50) { w.pos = [w.pos[0], -60, w.pos[2]]; w.prev = [...w.pos]; }
  };

  eng.onUpdate = (dt) => {
    hellCool = Math.max(0, hellCool - dt);
    eng.hellK += ((hell || cine.id === 'hell' || cine.id === 'true' || cine.id === 'hellord' ? 1 : 0) - eng.hellK) * Math.min(1, dt * 2.5);
    if (hell && shop.thana.pos[2] > 26.2) { hell = false; input.enabled = false; hooks.onHellExit?.(); }
    clock += dt; rt.update(dt); cine.update(dt); warpTick(dt); lampsTick();
    for (let i = pending.length - 1; i >= 0; i--) { pending[i].t -= dt; if (pending[i].t <= 0) { eng.flash(pending[i].k, [0.8, 0.88, 1], 5); pending.splice(i, 1); } }
  };
  eng.mode = 'play'; rt.start(); eng.start();

  return {
    eng, rt,
    setView(v) {
      cur = v; rebuildTable();
      if (v.thunder !== lastThunder) { if (v.thunder > lastThunder) THUNDER_FLASHES.forEach((f) => pending.push({ t: f.at, k: f.k })); lastThunder = v.thunder; } // the app plays the thunder sound itself
      if (v.oddSeq !== lastOdd) {
        if (v.oddSeq > lastOdd && !cine.active) { if (v.oddKind === 'lamp') { ep = 1; scareOn = false; } else if (v.oddKind === 'cold') eng.flash(0.1, [0.55, 0.7, 1], 6); else if (v.oddKind === 'scare') { force = true; ep = 1; scareOn = true; scareT = 0; warped = false; } }
        lastOdd = v.oddSeq;
      }
      if (!cine.active && v.room !== lastRoom) { if (lastRoom) eng.audio.play('step', { vol: 0.35 }); lastRoom = v.room; setRoomTitle(); }
      if (!cine.active && v.caption !== lastCaption) { lastCaption = v.caption; if (v.caption) ui.caption(v.caption, 5); }
      syncMarks();
    },
    setGhost(on) { if (on && !ghostSet.length) ghostSet = makeMonsters(eng, 6); ghost = on; rebuildTable(); },
    teleport(x, z) { shop.thana.pos = [x, shop.thana.pos[1], z]; shop.thana.prev = [...shop.thana.pos]; },
    setHell(on) {
      if (on === hell) return;
      hell = on; input.enabled = on; input.keys.clear(); hellAnom = 0; hellCool = 1.5;
      if (on) { hellMon = makeMonsters(eng, 8); const sp = ROOM_SPOT.counter; shop.thana.pos = [sp[0], shop.thana.pos[1], sp[1]]; shop.thana.prev = [...shop.thana.pos]; eng.flash(0.5, [1, 0.15, 0.1], 2.5); ui.remove('tip'); ui.remove('room'); ui.remove('caption'); }
      else { hellMon = []; lastRoom = null; }
      rebuildTable();
    },
    playCine(id) { cine.start(id); rebuildTable(); },
    cineLine(i, who, talking) { cine.setLine(i, who, talking); },
    stopCine() { cine.stop(); rebuildTable(); },
    unlock() { eng.audio.unlock(); },
    setMuted(m) { eng.audio.setMuted(m); },
    destroy() { cine.stop(); eng.stop(); eng.audio.stopAll(); rt.stop(); },
  };
}
export { person, SPRITE };
