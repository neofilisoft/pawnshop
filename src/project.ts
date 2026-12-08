import { Engine } from './engine';
import { Scene, GameObject } from './scene';
import { Kind } from './world';
import { artURL, paintURL } from './sprite';
import { emitterFrom } from './particles';
import { V3, clamp, lerp, hash, vnoise, rng } from './math';
import { World } from './world';

export const HERO = [
  ['....kkkk....', '...khhhhk...', '..khhhhhhk..', '..khsssshk..', '..kskssksk..', '...ssssss...', '...rrrrrr...', '..bbbbbbbb..', '.sbbbwwbbbs.', '.sbbbwwbbbs.', '..bbbbbbbb..', '..dddddddd..', '..ddd..ddd..', '..ddd..ddd..', '..kkk..kkk..', '............'],
  ['....kkkk....', '...khhhhk...', '..khhhhhhk..', '..khsssshk..', '..kskssksk..', '...ssssss...', '...rrrrrr...', '..bbbbbbbb..', '.sbbbwwbbbs.', '.sbbbwwbbbs.', '..bbbbbbbb..', '..dddddddd..', '..dd....ddd.', '..dd....ddd.', '..kk....kkk.', '............'],
  ['....kkkk....', '...khhhhk...', '..khhhhhhk..', '..khsssshk..', '..kskssksk..', '...ssssss...', '...rrrrrr...', '..bbbbbbbb..', '.sbbbwwbbbs.', '.sbbbwwbbbs.', '..bbbbbbbb..', '..dddddddd..', '.ddd....dd..', '.ddd....dd..', '.kkk....kk..', '............'],
];
export const PAL = { h: '#5b3a29', s: '#f0c9a0', k: '#1b1626', r: '#d94f4f', b: '#3f7fc4', w: '#e8eef7', d: '#2c4a7e' };
const tree = (c: string[]) => (x: CanvasRenderingContext2D) => {
  x.fillStyle = '#5a3b26'; x.fillRect(7, 17, 2, 7); x.fillStyle = '#3a2517'; x.fillRect(8, 17, 1, 7);
  for (let py = 0; py < 19; py++) for (let px = 0; px < 16; px++) {
    const dx = (px - 7.5) / 8, dy = (py - 8.5) / 9.5; if (dx * dx + dy * dy > 1) continue;
    const l = dx * -0.6 + dy * -0.8 + (hash(px, py) - 0.5) * 0.7; x.fillStyle = l > 0.35 ? c[2] : l > -0.25 ? c[1] : c[0]; x.fillRect(px, py, 1, 1);
  }
};
export const PLAYER_LUA = `-- Player controller. Public props show up in the Inspector.
local M = { props = { speed = 3.2 } }

function M.start(self)
  self:play("idle")
  Camera.follow(self)
  Log.info("player ready: " .. self.name)
end

function M.update(self, dt)
  local ix, iy = Input.axis()
  local dx, dz = Camera.toWorld(ix, iy)
  if self:move(dx, dz, self.props.speed, dt) then self:play("walk") else self:play("idle") end
  if ix ~= 0 then self.flip = ix < 0 end
  if Input.pressed("space") then self:burst(18) end
  if Input.pressed("q") then Camera.rotate(-1) end
  if Input.pressed("e") then Camera.rotate(1) end
end

return M
`;
export const WANDER_LUA = `-- Villager that walks to random nearby points and rests in between.
local M = { props = { speed = 1.4, radius = 3.0 } }

function M.start(self)
  self.wait = 0.5 + math.random() * 2
  self.gx, self.gz = nil, nil
  self:play("idle")
end

function M.update(self, dt)
  if self.gx then
    local dx, dz = self.gx - self.x, self.gz - self.z
    local d = math.sqrt(dx * dx + dz * dz)
    if d < 0.15 then
      self.gx = nil
      self.wait = 1 + math.random() * 3
      self:play("idle")
    else
      local px, pz = self.x, self.z
      self:move(dx / d, dz / d, self.props.speed, dt)
      if math.abs(self.x - px) + math.abs(self.z - pz) < 1e-5 then self.gx = nil end
      self.flip = dx < 0
      self:play("walk")
    end
  else
    self.wait = self.wait - dt
    if self.wait <= 0 then
      local a, r = math.random() * 6.28, 1 + math.random() * self.props.radius
      self.gx, self.gz = self.x + math.cos(a) * r, self.z + math.sin(a) * r
    end
  end
end

return M
`;

/** Replace the engine content with the sample project. */
export function buildSample(eng: Engine) {
  const A = eng.assets, sc = new Scene(), r = rng(7);
  A.load([]);
  const sp = (n: string, d: { url: string; fw: number; fh: number }) => A.add('sprite', n, d).id;
  const hero = sp('Hero', artURL(HERO, PAL)), npcA = sp('Villager A', artURL(HERO, { ...PAL, b: '#b5453a', d: '#5a2b2b', h: '#d9b45a', r: '#f2e2b0' })), npcB = sp('Villager B', artURL(HERO, { ...PAL, b: '#4f9a5b', d: '#2d5a38', h: '#2a1c14', r: '#f2c14d' }));
  const green = sp('Tree Green', paintURL(16, 24, 1, tree(['#1f5a2e', '#2f7d3b', '#58ad4f']))), autumn = sp('Tree Autumn', paintURL(16, 24, 1, tree(['#7a2f1c', '#b4561f', '#e3a03a']))), 
    post = sp('Torch Post', paintURL(8, 16, 1, (x) => { x.fillStyle = '#4a3524'; x.fillRect(3, 6, 2, 10); x.fillStyle = '#2a2a33'; x.fillRect(1, 4, 6, 3); x.fillStyle = '#6d6d78'; x.fillRect(1, 4, 6, 1); })),
    flame = sp('Flame', paintURL(8, 8, 2, (x, f) => { x.fillStyle = '#e8541a'; x.fillRect(2, 2 + f, 4, 5 - f); x.fillStyle = '#ffb02e'; x.fillRect(3, 3 + f, 2, 4 - f); x.fillStyle = '#fff3a8'; x.fillRect(3, 5, 2, 2); }));
  const clip = (name: string, frames: number[], fps: number) => A.add('clip', name, { sprite: hero, fps, frames, loop: true }).id;
  clip('idle', [0], 1); clip('walk', [1, 2], 7); const flameClip = clip('flame', [0, 1], 9);
  const player = A.add('script', 'player', { src: PLAYER_LUA }).id, wander = A.add('script', 'wander', { src: WANDER_LUA }).id;

  const N = 44, S0 = [22, 24], w = new World(N, N); sc.world = w;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = w.idx(x, z), d = Math.hypot(x - N / 2, z - N / 2 - 2) / (N * 0.46);
    const e = (1 - d * d) * 1.1 + (vnoise(x * 0.09, z * 0.09) * 0.7 + vnoise(x * 0.21, z * 0.21) * 0.3 - 0.5) * 0.7;
    let k = Kind.Grass, h = Math.round(clamp(e, 0, 1) * 5);
    if (e < 0.12) { k = Kind.Water; h = -1; } else if (e < 0.2) { k = Kind.Sand; h = 0; } else if (e > 0.97) k = Kind.Stone;
    if (Math.hypot(x - 30, z - 15) < 3.2) { k = Kind.Water; h = -1; }
    const sd = Math.hypot(x + 0.5 - S0[0], z + 0.5 - S0[1]);
    if (sd < 7) { h = Math.round(lerp(2, h, clamp((sd - 3.5) / 3.5, 0, 1))); if (k === Kind.Water || k === Kind.Stone) k = Kind.Grass; }
    if (sd < 2.4) k = Kind.Path; w.kind[i] = k; w.h[i] = h;
  }
  const gy = (x: number, z: number) => w.heightAt(x, z);
  for (let n = 0; n < 160; n++) {
    const x = (r() * N) | 0, z = (r() * N) | 0, i = w.idx(x, z); if (w.kind[i] !== Kind.Grass || w.h[i] < 1 || Math.hypot(x - S0[0], z - S0[1]) < 6) continue;
    if (sc.objects.some((o) => o.solid && Math.floor(o.pos[0]) === x && Math.floor(o.pos[2]) === z)) continue;
    const t = sc.create('Tree', [x + 0.5, gy(x, z), z + 0.5]); t.sprite = r() < 0.2 ? autumn : green; t.size = [1.15, 1.7]; t.solid = true;
  }
  const torch = (x: number, z: number) => {
    const y = gy(x, z), p = sc.create('Torch Post', [x, y, z]); p.sprite = post; p.size = [0.5, 1]; p.solid = true;
    const f = sc.create('Torch Flame', [x, y + 0.82, z]); f.sprite = flame; f.size = [0.5, 0.5]; f.shadow = false; f.emit = 1; f.animator = { clip: flameClip, playing: true, t: 0 };
    f.light = { color: [1, 0.62, 0.28], radius: 8, flicker: 0.5, offY: 0.2 }; f.emitter = { ...emitterFrom('Fire'), rate: 22, size: [0.2, 0.03], max: 120 };
    const s = sc.create('Torch Smoke', [x, y + 1, z]); s.emitter = { ...emitterFrom('Smoke'), rate: 4, max: 60 };
  };
  for (let a = 0; a < 4; a++) torch(S0[0] + 0.5 + Math.cos(a * 1.571 + 0.785) * 4.2, S0[1] + 0.5 + Math.sin(a * 1.571 + 0.785) * 4.2);
  torch(27.5, 15.5); torch(33.5, 13.5);
  const water = gy(30, 15) + 0.1;
  sc.create('Pond Spray', [30.5, water, 15.5]).emitter = emitterFrom('Water Spray');
  sc.create('Pond Mist', [30.5, water + 0.3, 15.5]).emitter = emitterFrom('Mist');
  for (const [x, z] of [[22, 30], [14, 18], [34, 24]]) sc.create('Fog Bank', [x, gy(x, z) + 0.6, z]).emitter = emitterFrom('Fog');
  [[-2.5, 1.5, npcA], [3, -2, npcB], [-1.5, -3, npcA]].forEach(([dx, dz, s], k) => {
    const x = S0[0] + 0.5 + (dx as number), z = S0[1] + 0.5 + (dz as number), v = sc.create('Villager ' + (k + 1), [x, gy(x, z), z]);
    v.sprite = s as string; v.size = [0.75, 1]; v.animator = { clip: null, playing: true, t: 0 }; v.script = wander;
  });
  const h = sc.create('Hero', [S0[0] + 0.5, gy(S0[0], S0[1]), S0[1] + 0.5]); h.sprite = hero; h.size = [0.75, 1]; h.animator = { clip: null, playing: true, t: 0 }; h.script = player; h.emitter = emitterFrom('Dust Puff');
  sc.env.follow = h.id; sc.rebuildBlocked(); eng.scene = sc; eng.focusOn(h.pos); eng.follow = null;
}

export interface ProjectFile { format: 'noti-project'; version: 1; scene: any; assets: any[] }
export const toProject = (eng: Engine): ProjectFile => ({ format: 'noti-project', version: 1, scene: eng.scene.serialize(), assets: eng.assets.toJSON() });
export function fromProject(eng: Engine, p: ProjectFile) {
  if (p?.format !== 'noti-project') throw new Error('Not a NoTi project file');
  eng.assets.load(p.assets); const s = new Scene(); s.load(p.scene); eng.scene = s; eng.follow = null;
  const f = s.byId(s.env.follow); eng.focusOn(f ? f.pos : [s.world.w / 2, 0, s.world.d / 2]);
}
const idb = (): Promise<IDBDatabase> => new Promise((res, rej) => { const q = indexedDB.open('noti', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
export async function saveLocal(key: string, v: any) { const db = await idb(); await new Promise<void>((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); db.close(); }
export async function loadLocal(key: string): Promise<any> { const db = await idb(); const v = await new Promise<any>((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); db.close(); return v; }
export type { GameObject, V3 };
