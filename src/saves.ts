/** Slot based save store with a checksum. Uses localStorage and keeps working in memory when storage is blocked. */
export interface SaveRecord<T = unknown> { data: T; label: string; ts: number }

export const fnv = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };

export class SaveStore {
  private mem = new Map<string, string>();
  constructor(public ns = 'noti.save') {}
  private key(slot: string) { return `${this.ns}.${slot}`; }
  /** True when the save reached persistent storage; false when it only lives in memory for this session. */
  write(slot: string, data: unknown, label = ''): boolean {
    const body = JSON.stringify({ v: 1, ts: Date.now(), label, data }), rec = JSON.stringify({ c: fnv(body), b: body }), k = this.key(slot);
    try { localStorage.setItem(k, rec); this.mem.delete(k); return true; } catch { this.mem.set(k, rec); return false; }
  }
  private raw(slot: string): string | null { const k = this.key(slot); try { const v = localStorage.getItem(k); if (v !== null) return v; } catch { /* storage blocked */ } return this.mem.get(k) ?? null; }
  /** Returns null when the slot is empty, damaged or fails its checksum. */
  read<T = unknown>(slot: string): SaveRecord<T> | null {
    const raw = this.raw(slot); if (!raw) return null;
    try {
      const r = JSON.parse(raw); if (typeof r?.b !== 'string' || r.c !== fnv(r.b)) return null;
      const b = JSON.parse(r.b); return b && b.v === 1 && 'data' in b ? { data: b.data as T, label: String(b.label ?? ''), ts: Number(b.ts) || 0 } : null;
    } catch { return null; }
  }
  remove(slot: string) { const k = this.key(slot); this.mem.delete(k); try { localStorage.removeItem(k); } catch { /* storage blocked */ } }
  list(): string[] {
    const p = this.ns + '.', out = new Set<string>();
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(p)) out.add(k.slice(p.length)); } } catch { /* storage blocked */ }
    for (const k of this.mem.keys()) if (k.startsWith(p)) out.add(k.slice(p.length));
    return [...out].filter((s) => this.read(s)).sort();
  }
}
