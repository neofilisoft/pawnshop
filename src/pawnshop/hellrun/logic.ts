/** Hell Lord: real-time action roguelite core. Pure and deterministic given a seed (no DOM, no Math.random). */
import { genHell, type HellMap } from '../../worldgen';
import { Kind } from '../../world';
/** Arena in px (32 px = 1 tile): 85 x 53 tiles, 8x the area of the first version. */
export const W = 2720, H = 1700, TW = 85, TD = 53, TILE = 32;
export type EnemyKind = 'imp' | 'spitter' | 'brute' | 'wraith' | 'boss';
export interface Vec { x: number; y: number }
export interface Enemy { id: number; kind: EnemyKind; x: number; y: number; hp: number; max: number; r: number; speed: number; cd: number; t: number; hit: number; vx: number; vy: number; phase: number }
export interface Shot { x: number; y: number; vx: number; vy: number; r: number; dmg: number; life: number; mine: boolean; pierce: number; homing: number; hp: number }
export interface Pickup { x: number; y: number; kind: 'soul' | 'heal'; t: number }
export interface Fx { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; r: number }
export interface Boon { id: string; th: string; en: string; dth: string; den: string }
export interface Stats { hp: number; maxHp: number; dmg: number; rate: number; speed: number; pierce: number; multi: number; homing: number; dashCd: number; novaCd: number; drain: number; aura: number; souls: number; bolt: number }
export interface Input { mx: number; my: number; ax: number; ay: number; fire: boolean; dash: boolean; nova: boolean }

export const BOONS: Boon[] = [
  { id: 'dmg', th: 'เพลิงกรรม', en: 'Karmic Flame', dth: 'ดาเมจ +25%', den: 'Damage +25%' },
  { id: 'rate', th: 'มือสังหาร', en: 'Reaper Hands', dth: 'ยิงเร็วขึ้น 20%', den: 'Fire rate +20%' },
  { id: 'speed', th: 'เท้าปีศาจ', en: 'Fiend Feet', dth: 'วิ่งเร็วขึ้น 12%', den: 'Move speed +12%' },
  { id: 'hp', th: 'หัวใจนรก', en: 'Infernal Heart', dth: 'HP สูงสุด +30 และฟื้นเต็ม', den: 'Max HP +30 and full heal' },
  { id: 'pierce', th: 'หอกทะลวง', en: 'Piercing Spear', dth: 'กระสุนทะลุศัตรูเพิ่ม 1', den: 'Bolts pierce 1 more' },
  { id: 'multi', th: 'สามเศียร', en: 'Three Heads', dth: 'ยิงเพิ่ม 1 นัด', den: '+1 bolt per volley' },
  { id: 'homing', th: 'ตาวิญญาณ', en: 'Soul Sight', dth: 'กระสุนตามเป้าหมาย', den: 'Bolts home in' },
  { id: 'dash', th: 'เงาวูบ', en: 'Shadowstep', dth: 'แดชคูลดาวน์ -25%', den: 'Dash cooldown -25%' },
  { id: 'nova', th: 'พิโรธ', en: 'Wrath', dth: 'โนวาคูลดาวน์ -25% แรงขึ้น', den: 'Nova cooldown -25%, stronger' },
  { id: 'drain', th: 'ดูดวิญญาณ', en: 'Soul Drain', dth: 'ฟื้น HP เมื่อฆ่าศัตรู', den: 'Heal on kill' },
  { id: 'aura', th: 'ไฟล้อมกาย', en: 'Ring of Fire', dth: 'ไฟเผาศัตรูใกล้ตัว', den: 'Burn nearby enemies' },
  { id: 'bolt', th: 'ลูกไฟยักษ์', en: 'Great Fireball', dth: 'กระสุนใหญ่ขึ้น +40%', den: 'Bigger bolts +40%' },
];

export const META = [
  { id: 'hp', th: 'เลือดจักรพรรดิ', en: 'Imperial Blood', dth: 'HP เริ่มต้น +10 ต่อเลเวล', den: '+10 start HP per level', cost: 40 },
  { id: 'dmg', th: 'คมเขี้ยว', en: 'Sharp Fangs', dth: 'ดาเมจเริ่มต้น +8% ต่อเลเวล', den: '+8% start damage per level', cost: 50 },
  { id: 'soul', th: 'โลภวิญญาณ', en: 'Soul Greed', dth: 'ได้วิญญาณ +15% ต่อเลเวล', den: '+15% souls per level', cost: 60 },
] as const;
export type MetaState = Record<'hp' | 'dmg' | 'soul', number> & { bank: number; best: number; wins: number };
export const newMeta = (): MetaState => ({ hp: 0, dmg: 0, soul: 0, bank: 0, best: 0, wins: 0 });
export const metaCost = (m: MetaState, id: 'hp' | 'dmg' | 'soul') => Math.round(META.find((x) => x.id === id)!.cost * (1 + m[id] * 0.8));
export const BOSS_EVERY = 5, FINAL_ROOM = 15;
export const START_Y = 976, BOSS_Y = 600;

function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Run {
  rnd: () => number; meta: MetaState; seed: number; map!: HellMap; endless = false; burn = 0;
  px = W / 2; py = 976; pvx = 0; pvy = 0; face = 0; hp: number; inv = 0; dashT = 0; dashCdT = 0; novaT = 0; fireT = 0; hurt = 0; shake = 0;
  s: Stats; room = 0; enemies: Enemy[] = []; shots: Shot[] = []; pickups: Pickup[] = []; fx: Fx[] = []; rings: { x: number; y: number; r: number; max: number; c: string }[] = [];
  state: 'fight' | 'boon' | 'dead' | 'won' | 'intro' = 'intro'; choices: Boon[] = []; got: string[] = []; kills = 0; souls = 0; time = 0; nid = 1; spawnQ: { t: number; kind: EnemyKind; x: number; y: number }[] = []; banner = 0; bossName = '';
  events: string[] = []; // one-shot sfx keys for the host to drain
  constructor(seed: number, meta: MetaState) {
    this.rnd = mulberry(seed); this.meta = meta; this.seed = seed;
    const mhp = meta.hp * 10;
    this.s = { hp: 100 + mhp, maxHp: 100 + mhp, dmg: 10 * (1 + meta.dmg * 0.08), rate: 4, speed: 210, pierce: 0, multi: 1, homing: 0, dashCd: 1.1, novaCd: 9, drain: 0, aura: 0, souls: 1 + meta.soul * 0.15, bolt: 1 };
    this.hp = this.s.maxHp; this.nextRoom();
  }
  private r(a: number, b: number) { return a + (b - a) * this.rnd(); }
  private emit(k: string) { if (this.events.length < 16) this.events.push(k); }
  puff(x: number, y: number, c: string, n: number, sp = 120, life = 0.5) { for (let i = 0; i < n; i++) { const a = this.r(0, 6.283), v = this.r(0.2, 1) * sp; if (this.fx.length < 400) this.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, c, r: this.r(1.5, 3.5) }); } }
  private roomPlan(): { kind: EnemyKind; n: number }[] {
    const k = this.room;
    if (k % BOSS_EVERY === 0) return [{ kind: 'boss', n: 1 }, { kind: 'imp', n: 2 + (k / BOSS_EVERY) }];
    return [{ kind: 'imp', n: 3 + Math.floor(k * 0.9) }, { kind: 'spitter', n: k >= 2 ? Math.floor(k / 2) : 0 }, { kind: 'brute', n: k >= 3 ? Math.floor((k - 1) / 3) : 0 }, { kind: 'wraith', n: k >= 4 ? Math.floor((k - 2) / 3) : 0 }];
  }
  nextRoom() {
    this.room++; this.state = 'fight'; this.shots = []; this.pickups = []; this.map = genHell(this.seed + this.room * 977, TW, TD); this.px = W / 2; this.py = START_Y; this.inv = 1; this.banner = 2.2; this.bossName = '';
    this.spawnQ = []; let i = 0;
    for (const p of this.roomPlan()) for (let n = 0; n < Math.ceil(p.n * (p.kind === 'boss' ? 1 : 1.5)); n++) {
      const a = this.r(0, 6.283), x = p.kind === 'boss' ? W / 2 : W / 2 + Math.cos(a) * this.r(450, 1000), y = p.kind === 'boss' ? BOSS_Y : START_Y + Math.sin(a) * this.r(250, 600);
      this.spawnQ.push({ t: 0.5 + i * 0.18, kind: p.kind, x: Math.max(40, Math.min(W - 40, x)), y: Math.max(40, Math.min(H - 40, y)) }); i++;
    }
    if (this.room % BOSS_EVERY === 0) this.bossName = ['ลูซิเฟอร์ผู้ถูกเนรเทศ', 'ราชาแห่งไฟกรรม', 'จอมมารผู้ครองนรก'][Math.min(2, this.room / BOSS_EVERY - 1)];
    this.emit('room');
  }
  private mk(kind: EnemyKind, x: number, y: number) {
    const sc = 1 + (this.room - 1) * 0.12;
    const T: Record<EnemyKind, [number, number, number]> = { imp: [22, 14, 100], spitter: [16, 12, 60], brute: [90, 20, 55], wraith: [30, 13, 135], boss: [700, 38, 70] };
    const [hp, r, sp] = T[kind], m = kind === 'boss' ? 1 + (this.room / BOSS_EVERY - 1) * 0.7 : sc;
    this.enemies.push({ id: this.nid++, kind, x, y, hp: hp * m, max: hp * m, r, speed: sp, cd: this.r(0.5, 1.5), t: 0, hit: 0, vx: 0, vy: 0, phase: 0 });
    this.puff(x, y, '#ff5a1e', 10, 160, 0.4);
  }
  private hitP(d: number) {
    if (this.inv > 0 || this.state !== 'fight') return; this.hp -= d; this.inv = 0.6; this.hurt = 0.25; this.shake = 8; this.emit('hurt'); this.puff(this.px, this.py, '#ff2030', 12, 180);
    if (this.hp <= 0) { this.hp = 0; this.finish(false); }
  }
  finish(won: boolean) {
    this.state = won ? 'won' : 'dead'; const gain = Math.round((this.kills * 1.2 + this.room * 12 + this.souls * 0.5) * this.s.souls * (won ? 1.5 : 1));
    this.meta.bank += gain; this.meta.best = Math.max(this.meta.best, this.room); if (won) this.meta.wins++; this.earned = gain; this.emit(won ? 'win' : 'die');
  }
  earned = 0;
  /** After a win: keep fighting past the final room (rooms keep scaling, a boss every fifth). */
  continueEndless() { if (this.state !== 'won') return; this.endless = true; this.state = 'boon'; this.offer(); }
  kindAt(px: number, py: number): number { const m = this.map, x = Math.floor(px / TILE) + m.border, z = Math.floor(py / TILE) + m.border; return x >= 0 && z >= 0 && x < m.w && z < m.d ? m.kind[z * m.w + x] : Kind.Basalt; }
  heightAt(px: number, py: number): number { const m = this.map, x = Math.floor(px / TILE) + m.border, z = Math.floor(py / TILE) + m.border; return x >= 0 && z >= 0 && x < m.w && z < m.d ? m.h[z * m.w + x] : 0; }
  private dmgE(e: Enemy, d: number, kx = 0, ky = 0) {
    e.hp -= d; e.hit = 0.1; e.x += kx; e.y += ky; this.puff(e.x, e.y, '#ffb347', 3, 90, 0.3);
    if (e.hp <= 0 && e.hp > -1e9) { e.hp = -1e10; this.kills++; this.emit(e.kind === 'boss' ? 'boom' : 'kill'); this.puff(e.x, e.y, '#ff4a18', e.kind === 'boss' ? 60 : 14, 220, 0.7);
      const n = e.kind === 'boss' ? 14 : e.kind === 'brute' ? 4 : 1 + (this.rnd() < 0.3 ? 1 : 0); for (let i = 0; i < n; i++) this.pickups.push({ x: e.x + this.r(-14, 14), y: e.y + this.r(-14, 14), kind: 'soul', t: 0 });
      if (this.rnd() < 0.08 || e.kind === 'boss') this.pickups.push({ x: e.x, y: e.y, kind: 'heal', t: 0 });
      if (this.s.drain) this.hp = Math.min(this.s.maxHp, this.hp + this.s.drain); }
  }
  private fireAt(x: number, y: number, a: number, dmg: number, mine: boolean, sp: number, r: number, life = 2.5) { this.shots.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, dmg, life, mine, pierce: mine ? this.s.pierce : 0, homing: mine ? this.s.homing : 0, hp: mine ? 1 : Math.max(1, Math.round(r / 6)) }); }
  pick(i: number) {
    if (this.state !== 'boon') return; const b = this.choices[i]; if (!b) return; const s = this.s; this.got.push(b.id);
    switch (b.id) { case 'dmg': s.dmg *= 1.25; break; case 'rate': s.rate *= 1.2; break; case 'speed': s.speed *= 1.12; break; case 'hp': s.maxHp += 30; this.hp = s.maxHp; break; case 'pierce': s.pierce++; break;
      case 'multi': s.multi++; break; case 'homing': s.homing = Math.min(1, s.homing + 0.6); break; case 'dash': s.dashCd *= 0.75; break; case 'nova': s.novaCd *= 0.75; break;
      case 'drain': s.drain += 3; break; case 'aura': s.aura++; break; case 'bolt': s.bolt *= 1.4; break; }
    this.emit('boon'); this.nextRoom();
  }
  private offer() {
    const pool = BOONS.slice(), out: Boon[] = []; while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(this.rnd() * pool.length), 1)[0]); this.choices = out; this.state = 'boon';
  }
  step(dt: number, inp: Input) {
    if (this.state === 'intro') { if (inp.fire || inp.dash || inp.nova) this.state = 'fight'; return; }
    for (const f of this.fx) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.94; f.vy *= 0.94; f.life -= dt; } this.fx = this.fx.filter((f) => f.life > 0);
    for (const r of this.rings) r.r += (r.max - r.r) * Math.min(1, dt * 8); this.rings = this.rings.filter((r) => r.r < r.max - 2);
    this.shake = Math.max(0, this.shake - dt * 30); this.hurt = Math.max(0, this.hurt - dt);
    if (this.state !== 'fight') return;
    this.time += dt; this.banner = Math.max(0, this.banner - dt); this.inv = Math.max(0, this.inv - dt); this.fireT -= dt; this.dashCdT -= dt; this.novaT -= dt; this.dashT -= dt;
    const s = this.s;
    // move
    let mx = inp.mx, my = inp.my; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    this.face = Math.atan2(inp.ay - this.py, inp.ax - this.px);
    if (inp.dash && this.dashCdT <= 0) { const l = ml > 0.1 ? 1 : 0, dx = l ? mx : Math.cos(this.face), dy = l ? my : Math.sin(this.face); this.pvx = dx * 640; this.pvy = dy * 640; this.dashT = 0.16; this.dashCdT = s.dashCd; this.inv = Math.max(this.inv, 0.24); this.emit('dash'); this.puff(this.px, this.py, '#9a2cff', 10, 100); }
    if (this.dashT > 0) { /* keep burst velocity */ } else { this.pvx += (mx * s.speed - this.pvx) * Math.min(1, dt * 14); this.pvy += (my * s.speed - this.pvy) * Math.min(1, dt * 14); }
    this.px = Math.max(24, Math.min(W - 24, this.px + this.pvx * dt)); this.py = Math.max(24, Math.min(H - 24, this.py + this.pvy * dt));
    if (this.dashT <= 0 && this.kindAt(this.px, this.py) === Kind.Lava) { this.hp -= 7 * dt; this.burn += dt; this.hurt = Math.max(this.hurt, 0.06); if (this.burn > 0.35) { this.burn = 0; this.puff(this.px, this.py, '#ff7a1a', 6, 90, 0.4); this.emit('burn'); } if (this.hp <= 0) { this.hp = 0; this.finish(false); return; } }
    // shoot
    if (inp.fire && this.fireT <= 0) {
      this.fireT = 1 / s.rate; const sp = 0.14; this.emit('shoot');
      for (let i = 0; i < s.multi; i++) { const a = this.face + (i - (s.multi - 1) / 2) * sp; this.fireAt(this.px + Math.cos(a) * 18, this.py + Math.sin(a) * 18, a, s.dmg, true, 560, 6 * s.bolt, 1.4); }
    }
    if (inp.nova && this.novaT <= 0) {
      this.novaT = s.novaCd; this.emit('nova'); this.shake = 10; this.rings.push({ x: this.px, y: this.py, r: 10, max: 300, c: '#ff7a2a' });
      for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - this.px, e.y - this.py) < 300) { const a = Math.atan2(e.y - this.py, e.x - this.px); this.dmgE(e, s.dmg * 6 * (this.got.includes('nova') ? 1.4 : 1), Math.cos(a) * 60, Math.sin(a) * 60); }
      this.shots = this.shots.filter((b) => b.mine || Math.hypot(b.x - this.px, b.y - this.py) > 300);
    }
    // spawn
    for (const q of this.spawnQ) { q.t -= dt; if (q.t <= 0) { this.mk(q.kind, q.x, q.y); (q as any).done = true; } } this.spawnQ = this.spawnQ.filter((q) => !(q as any).done);
    // enemies
    for (const e of this.enemies) {
      if (e.hp <= 0) continue; e.hit = Math.max(0, e.hit - dt); e.t += dt; e.cd -= dt;
      const dx = this.px - e.x, dy = this.py - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, a = Math.atan2(dy, dx);
      if (e.kind === 'imp') { e.x += ux * e.speed * dt; e.y += uy * e.speed * dt; }
      else if (e.kind === 'spitter') { const want = d > 280 ? 1 : d < 200 ? -1 : 0; e.x += (ux * want + -uy * 0.4) * e.speed * dt; e.y += (uy * want + ux * 0.4) * e.speed * dt; if (e.cd <= 0) { e.cd = 1.8; this.fireAt(e.x, e.y, a, 10 + this.room, false, 230, 6, 4); } }
      else if (e.kind === 'brute') { if (e.phase === 0) { e.x += ux * e.speed * dt; e.y += uy * e.speed * dt; if (e.cd <= 0 && d < 300) { e.phase = 1; e.t = 0; e.vx = ux * 460; e.vy = uy * 460; } } else if (e.phase === 1) { if (e.t < 0.55) { e.x += e.vx * dt * (e.t < 0.25 ? 0.15 : 1); e.y += e.vy * dt * (e.t < 0.25 ? 0.15 : 1); } else { e.phase = 0; e.cd = 2.2; } } }
      else if (e.kind === 'wraith') { const w = Math.sin(e.t * 3) * 0.9; e.x += (ux - uy * w) * e.speed * dt; e.y += (uy + ux * w) * e.speed * dt; if (e.cd <= 0) { e.cd = 2.6; for (let k = -1; k <= 1; k++) this.fireAt(e.x, e.y, a + k * 0.3, 9 + this.room, false, 200, 5, 4); } }
      else { // boss: orbit, radial bursts, summons
        const hpK = e.hp / e.max; e.x += (W / 2 + Math.cos(e.t * 0.5) * 360 - e.x) * dt * 0.8; e.y += (BOSS_Y + Math.sin(e.t * 0.9) * 90 - e.y) * dt * 0.8;
        if (e.cd <= 0) { e.phase = (e.phase + 1) % 3; e.cd = hpK < 0.5 ? 1.1 : 1.7;
          if (e.phase === 0) { const n = hpK < 0.5 ? 22 : 16, o = e.t; for (let k = 0; k < n; k++) this.fireAt(e.x, e.y, o + (k / n) * 6.283, 12 + this.room, false, 190, 7, 5); }
          else if (e.phase === 1) { for (let k = -3; k <= 3; k++) this.fireAt(e.x, e.y, a + k * 0.16, 12 + this.room, false, 260, 7, 4); }
          else { for (let k = 0; k < 2; k++) this.spawnQ.push({ t: 0.3 + k * 0.2, kind: 'imp', x: e.x + (k ? 60 : -60), y: e.y + 40 }); } this.emit('boss'); }
      }
      e.x = Math.max(20, Math.min(W - 20, e.x)); e.y = Math.max(20, Math.min(H - 20, e.y));
      if (d < e.r + 12 && !(e.kind === 'brute' && e.phase === 1 && e.t < 0.25)) this.hitP(e.kind === 'boss' ? 28 : e.kind === 'brute' ? 24 : 12 + Math.floor(this.room / 2));
      if (s.aura && d < 70 + s.aura * 14) this.dmgE(e, s.aura * 9 * dt);
    }
    // soft push apart
    for (let i = 0; i < this.enemies.length; i++) for (let j = i + 1; j < this.enemies.length; j++) { const a = this.enemies[i], b = this.enemies[j]; if (a.hp <= 0 || b.hp <= 0) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = a.r + b.r; if (d < m) { const p = (m - d) / 2 / d; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; } }
    // shots
    for (const b of this.shots) {
      b.life -= dt;
      if (b.mine && b.homing > 0) { let best: Enemy | null = null, bd = 260; for (const e of this.enemies) { if (e.hp <= 0) continue; const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; best = e; } } if (best) { const sp = Math.hypot(b.vx, b.vy), ta = Math.atan2(best.y - b.y, best.x - b.x), ca = Math.atan2(b.vy, b.vx); let da = ta - ca; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; const na = ca + Math.max(-1, Math.min(1, da)) * b.homing * 6 * dt; b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; } }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 0 || b.y < 0 || b.x > W || b.y > H) b.life = 0;
      if (b.mine) { for (const e of this.enemies) { if (e.hp <= 0 || b.life <= 0) continue; if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) { this.dmgE(e, b.dmg, b.vx * 0.01, b.vy * 0.01); if (b.pierce > 0) b.pierce--; else b.life = 0; } } }
      else if (Math.hypot(this.px - b.x, this.py - b.y) < 11 + b.r) { b.life = 0; this.hitP(b.dmg); }
    }
    // hostile projectiles are entities: player bolts destroy them (hp = hits needed)
    for (const a of this.shots) { if (!a.mine || a.life <= 0) continue; for (const b of this.shots) { if (b.mine || b.life <= 0) continue; if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 4) { b.hp -= Math.max(1, Math.round(a.dmg / 10)); this.puff(b.x, b.y, '#d080ff', 4, 80, 0.25); if (b.hp <= 0) { b.life = 0; this.puff(b.x, b.y, '#ffb0ff', 8, 120, 0.35); this.emit('pop'); } if (a.pierce > 0) a.pierce--; else a.life = 0; break; } } }
    this.shots = this.shots.filter((b) => b.life > 0);
    this.enemies = this.enemies.filter((e) => e.hp > -1e9);
    // pickups
    for (const p of this.pickups) { p.t += dt; const d = Math.hypot(this.px - p.x, this.py - p.y); if (d < 140 + (p.t > 0.4 ? 80 : 0) && p.t > 0.25) { p.x += (this.px - p.x) * Math.min(1, dt * 7); p.y += (this.py - p.y) * Math.min(1, dt * 7); } if (d < 18) { if (p.kind === 'soul') { this.souls += 1; this.emit('soul'); } else { this.hp = Math.min(s.maxHp, this.hp + 20); this.emit('heal'); } p.t = -1e9; } }
    this.pickups = this.pickups.filter((p) => p.t > -1e8);
    // clear
    if (!this.enemies.length && !this.spawnQ.length && this.time > 0.6) { if (this.room >= FINAL_ROOM && !this.endless) this.finish(true); else this.offer(); }
  }
}
