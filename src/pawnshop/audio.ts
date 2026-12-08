let ac: AudioContext | undefined;
const ctx = () => { ac ??= new AudioContext(); if (ac.state === 'suspended') void ac.resume(); return ac; };

// ---- mute (persisted) ----
const MUTE_KEY = 'pawn5.mute';
let muted = (() => { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; } })();
export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* noop */ }
  if (rain && ac) rain.master.gain.setTargetAtTime(m || inHell ? 0 : 1, ac.currentTime, 0.15);
  if (lava && ac) lava.master.gain.setTargetAtTime(m || !inHell ? 0 : 1, ac.currentTime, 0.15);
}

// ---- primitives ----
export function tone(f: number, d: number, type: OscillatorType = 'sine', v = 0.25, at = 0) {
  if (muted) return;
  try {
    const c = ctx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.02);
  } catch { /* audio unavailable */ }
}

const noiseCache = new WeakMap<AudioContext, { white: AudioBuffer; brown: AudioBuffer }>();
function noises(c: AudioContext) {
  let n = noiseCache.get(c);
  if (!n) {
    const len = c.sampleRate * 4;
    const white = c.createBuffer(1, len, c.sampleRate), brown = c.createBuffer(1, len, c.sampleRate);
    const w = white.getChannelData(0), b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const x = Math.random() * 2 - 1; w[i] = x; last = (last + 0.02 * x) / 1.02; b[i] = last * 3.5; }
    n = { white, brown }; noiseCache.set(c, n);
  }
  return n;
}
/** เสียงนอยส์ผ่านฟิลเตอร์ พร้อม envelope สั้น ๆ — ใช้ทำเสียงกลอนสั่น เสียงกระซิบ ฯลฯ */
function burst(o: { d: number; at?: number; f: number; q?: number; type?: BiquadFilterType; v?: number; attack?: number; to?: number }) {
  if (muted) return;
  try {
    const c = ctx(), t = c.currentTime + (o.at ?? 0), v = o.v ?? 0.1, atk = o.attack ?? 0.005;
    const src = c.createBufferSource(); src.buffer = noises(c).white;
    const fl = c.createBiquadFilter(); fl.type = o.type ?? 'bandpass'; fl.Q.value = o.q ?? 1;
    fl.frequency.setValueAtTime(o.f, t); if (o.to) fl.frequency.linearRampToValueAtTime(o.to, t + o.d);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(fl).connect(g).connect(c.destination); src.start(t, Math.random() * 3); src.stop(t + o.d + 0.05);
  } catch { /* audio unavailable */ }
}

// ---- ambient rain (loops for the whole session, starts on first user gesture) ----
let rain: { master: GainNode; nodes: AudioScheduledSourceNode[] } | undefined;
export function startRain() {
  if (rain) return;
  try {
    const c = ctx(), n = noises(c);
    const master = c.createGain(); master.gain.value = muted ? 0 : 1; master.connect(c.destination);
    const nodes: AudioScheduledSourceNode[] = [];
    const layer = (buf: AudioBuffer, type: BiquadFilterType, f: number, q: number, vol: number) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = 0; s.loopEnd = buf.duration;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = c.createGain(); g.gain.value = vol;
      s.connect(fl).connect(g).connect(master); s.start(0, Math.random() * 3); nodes.push(s);
      return g;
    };
    const patter = layer(n.white, 'bandpass', 3200, 0.45, 0.028);   // หยดฝนบางเบา
    layer(n.white, 'highpass', 6500, 0.7, 0.006);                    // ซ่าบาง ๆ
    layer(n.brown, 'lowpass', 380, 0.7, 0.05);                       // ฝนไกล ๆ / ก้องใต้หลังคา
    // ความหนักเบาของฝนแกว่งช้า ๆ ไม่ให้ซ้ำจนรู้สึกเป็นลูป
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.01;
    lfo.connect(lg).connect(patter.gain); lfo.start(); nodes.push(lfo);
    rain = { master, nodes };
    document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) void ac.suspend(); else if (!muted) void ac.resume(); });
  } catch { /* audio unavailable */ }
}

// ---- hell ambience (000 and 666): rain fades out, lava pops, viscous bubbling and fire crackle take over ----
let inHell = false, lava: { master: GainNode; timer: number } | undefined;
export function setHellAmbience(on: boolean) {
  inHell = on; if (!ac && !on) return;
  try {
    const c = ctx();
    if (rain) rain.master.gain.setTargetAtTime(muted || on ? 0 : 1, c.currentTime, 0.4);
    if (on && !lava) {
      const n = noises(c), master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
      const layer = (buf: AudioBuffer, type: BiquadFilterType, f: number, q: number, vol: number) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = vol; s.connect(fl).connect(g).connect(master); s.start(0, Math.random() * 3); return g; };
      layer(n.brown, 'lowpass', 170, 0.8, 0.16);              // lava rumble
      const roar = layer(n.white, 'bandpass', 700, 0.6, 0.018); // fire roar
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.23; lg.gain.value = 0.012; lfo.connect(lg).connect(roar.gain); lfo.start();
      const timer = window.setInterval(() => {
        if (muted || !inHell) return; const r = Math.random();
        if (r < 0.34) burst({ d: 0.05 + Math.random() * 0.05, f: 1400 + Math.random() * 3200, q: 2.5, v: 0.09 });                    // lava pop
        else if (r < 0.52) { const f0 = 70 + Math.random() * 60; tone(f0, 0.22, 'sine', 0.1); tone(f0 * 2.1, 0.12, 'sine', 0.05, 0.05); }     // thick bubble
        else if (r < 0.7) { for (let i = 0; i < 3 + Math.floor(Math.random() * 4); i++) burst({ d: 0.03, at: i * 0.035 + Math.random() * 0.03, f: 2500 + Math.random() * 3500, q: 1.2, v: 0.05 }); } // fire crackle
        else if (r < 0.78) burst({ d: 0.7, f: 260, to: 120, q: 1.2, v: 0.05, attack: 0.2, type: 'lowpass' });                       // viscous slosh
      }, 140);
      lava = { master, timer };
    }
    if (lava) lava.master.gain.setTargetAtTime(muted || !on ? 0 : 1, c.currentTime, 0.4);
  } catch { /* audio unavailable */ }
}

// ---- event sfx ----
export const thud = () => { tone(70, 0.18, 'square', 0.5); tone(140, 0.1, 'triangle', 0.3); };
export const ring = () => { tone(880, 0.14, 'square', 0.2); tone(660, 0.14, 'square', 0.2, 0.18); };

/** กระซิบเรียกชื่อ: ลมหายใจนอยส์ 2 พยางค์ ("ธ-นา") + เสียงต่ำกึ่งมีเสียงแผ่วมาก */
export const whisper = () => {
  burst({ d: 0.55, at: 0.0, f: 2600, to: 3600, q: 3, v: 0.16, attack: 0.12 });
  burst({ d: 0.8, at: 0.6, f: 3400, to: 2200, q: 3, v: 0.2, attack: 0.15 });
  burst({ d: 0.9, at: 0.0, f: 900, q: 1.5, v: 0.05, attack: 0.2 });
  tone(150, 0.6, 'sawtooth', 0.025, 0.05); tone(135, 0.8, 'sawtooth', 0.025, 0.65);
};
/** กลอนประตูสั่น: คลิกโลหะถี่ ๆ ลดลงเรื่อย ๆ */
export const rattle = () => {
  let t = 0;
  for (let i = 0; i < 9; i++) {
    const v = 0.16 * (1 - i / 11);
    burst({ d: 0.05, at: t, f: 2200 + Math.random() * 1800, q: 4, v, attack: 0.002 });
    tone(900 + Math.random() * 900, 0.06, 'triangle', v * 0.5, t);
    t += 0.05 + Math.random() * 0.11;
  }
  burst({ d: 0.35, at: 0, f: 160, type: 'lowpass', v: 0.08, attack: 0.01 }); // ตัวประตูสะเทือน
};
export const knockDoor = (n = 3) => { for (let i = 0; i < n; i++) { tone(95, 0.12, 'square', 0.3, i * 0.38); burst({ d: 0.1, at: i * 0.38, f: 400, type: 'lowpass', v: 0.18 }); } };
export const keys = () => { for (let i = 0; i < 7; i++) { const t = i * (0.07 + Math.random() * 0.06); tone(2200 + Math.random() * 1600, 0.2, 'triangle', 0.05, t); tone(3300 + Math.random() * 1200, 0.12, 'sine', 0.03, t + 0.01); } };
export const clockTicks = () => { for (let i = 0; i < 8; i++) { tone(1400, 0.03, 'square', 0.06, i * 0.5); tone(900, 0.03, 'square', 0.04, i * 0.5 + 0.25); } };
/** เสียง “ฟุ้บ” เบา ๆ ตอนเงาวาร์ป */
export const whoosh = () => { burst({ d: 0.4, f: 900, to: 160, q: 0.6, v: 0.06, attack: 0.07 }); burst({ d: 0.3, f: 220, type: 'lowpass', v: 0.04, at: 0.05, attack: 0.05 }); };
/** ฟ้าร้อง: เสียงฟ้าผ่าแหลมสั้น ๆ ตามด้วยเสียงครืนต่ำยาว */
/** ฟ้าผ่า (เสียงแหลมคมสั้น) ตามด้วยฟ้าร้อง (ครืนยาว) — มีย่านกลาง 400–900 Hz และดังพอ จึงได้ยินบนลำโพงโน้ตบุ๊ก/มือถือ (เวอร์ชันเก่าเป็นย่านต่ำมากและเบา) */
export const thunder = () => {
  burst({ d: 0.35, f: 2600, q: 0.7, type: 'bandpass', v: 0.4, attack: 0.002 });
  burst({ d: 0.18, at: 0.01, f: 6000, type: 'highpass', v: 0.25, attack: 0.001 });
  burst({ d: 2.6, at: 0.1, f: 900, to: 110, q: 0.6, type: 'lowpass', v: 0.5, attack: 0.15 });
  burst({ d: 2.0, at: 0.55, f: 520, to: 90, q: 0.5, type: 'lowpass', v: 0.35, attack: 0.25 });
  tone(75, 1.8, 'triangle', 0.25, 0.1); tone(150, 1.4, 'sawtooth', 0.06, 0.15);
};
/** เสียงลมพัด: ลมหวีดย่านกลางค่อย ๆ ดังขึ้นแล้วจางลง ราว 3.5 วินาที */
export const wind = () => {
  burst({ d: 3.6, f: 380, to: 1000, q: 1.4, type: 'bandpass', v: 0.3, attack: 1.3 });
  burst({ d: 3.2, at: 0.5, f: 900, to: 420, q: 1.0, type: 'bandpass', v: 0.2, attack: 1.2 });
  burst({ d: 3.8, f: 160, to: 90, type: 'lowpass', v: 0.25, attack: 1.4 });
};
/** ตุ้งแช่เบา ๆ แบบหนังผี: ตุ้มต่ำสั้น ๆ + เสียงโลหะแตกพร่าเบามาก */
export const stinger = () => {
  tone(58, 0.9, 'sine', 0.28); tone(116, 0.35, 'triangle', 0.08);
  [1480, 1567, 2217].forEach((f, i) => tone(f, 1.1, 'sine', 0.022, 0.05 + i * 0.012));
  burst({ d: 0.5, f: 3000, to: 1200, type: 'bandpass', q: 3, v: 0.025, at: 0.05, attack: 0.01 });
};
/** Prank ringtone for phone number 555: an ORIGINAL cheerful jingle (three short phrases), not a copy of any real song. */
export const prankJingle = () => {
  const N: [number, number][] = [[392, 0], [440, 0.2], [523, 0.4], [440, 0.6], [659, 0.9], [659, 1.15], [587, 1.4], // phrase 1
    [392, 2.0], [440, 2.2], [523, 2.4], [440, 2.6], [587, 2.9], [587, 3.15], [523, 3.4], // phrase 2
    [494, 4.0], [523, 4.2], [494, 4.4], [440, 4.6], [392, 4.9], [392, 5.2], [523, 5.5], // phrase 3
    [523, 6.0], [587, 6.2], [659, 6.4], [587, 6.6], [784, 6.9], [784, 7.15], [698, 7.4], // phrase 4
    [659, 8.0], [698, 8.2], [784, 8.4], [698, 8.6], [880, 8.9], [880, 9.15], [784, 9.4], // phrase 5
    [784, 10.0], [659, 10.2], [587, 10.4], [523, 10.6], [587, 10.9], [659, 11.2], [523, 11.6]]; // phrase 6
  N.forEach(([f, at], i) => { const d = i % 7 === 6 ? 0.45 : 0.17; tone(f, d, 'square', 0.07, at); tone(f / 2, d, 'triangle', 0.05, at); });
};
export const creak = () => { burst({ d: 1.1, f: 500, to: 1100, q: 8, v: 0.07, attack: 0.3 }); tone(62, 1.1, 'sawtooth', 0.05); };

/** เลือกเสียงจากข้อความใน log (บรรทัดหลอน "… ..." และเสียงเคาะประตูหน้าร้านตอนเตรียมกะ) */
export type SfxKey = 'whoosh' | 'stinger' | 'rattle' | 'whisper' | 'keys' | 'clock' | 'knockDoor' | 'creak' | null;
export function sfxKey(line: string): SfxKey {
  if (line.includes('มีเสียงเคาะประตูหน้าร้านเบา')) return 'knockDoor';
  if (!/\] … /.test(line)) return null;
  if (line.includes('กลอนประตูขยับ')) return 'rattle';
  if (line.includes('เสียงเรียกชื่อ') || line.includes('กระซิบ')) return 'whisper';
  if (line.includes('กุญแจ')) return 'keys';
  if (line.includes('เข็มนาฬิกา')) return 'clock';
  return 'creak';
}
export function playSfx(k: SfxKey) {
  if (k === 'stinger') stinger(); else if (k === 'whoosh') whoosh(); else if (k === 'rattle') rattle(); else if (k === 'whisper') whisper(); else if (k === 'keys') keys();
  else if (k === 'clock') clockTicks(); else if (k === 'knockDoor') knockDoor(); else if (k === 'creak') creak();
}

// ---- soft UI sfx (quiet by design) ----
const soft = (f: number, d: number, type: OscillatorType, v: number, at = 0) => { if (!muted) tone(f, d, type, v, at); };
export const tick = () => soft(520, 0.04, 'triangle', 0.04);
export const good = () => { soft(523, 0.09, 'sine', 0.05); soft(784, 0.12, 'sine', 0.05, 0.07); };
export const warn = () => { soft(110, 0.22, 'sawtooth', 0.04); soft(104, 0.22, 'sawtooth', 0.03, 0.02); };
export const bell = () => { soft(1046, 0.5, 'sine', 0.05); soft(1568, 0.4, 'sine', 0.025, 0.01); };

let installed = false;
export function installUiSfx() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('click', (e) => {
    startRain(); // เบราว์เซอร์อนุญาตเสียงหลังมีการกดครั้งแรก
    const b = (e.target as HTMLElement | null)?.closest('button');
    if (!b || (b as HTMLButtonElement).disabled || b.hasAttribute('data-nosfx')) return;
    if (b.textContent?.includes('เรียกลูกค้าถัดไป')) bell();
    else if (b.classList.contains('danger')) warn();
    else if (b.classList.contains('good')) good();
    else tick();
  }, true);
}
