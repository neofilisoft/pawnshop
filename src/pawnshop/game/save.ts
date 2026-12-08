import type { GameState } from './types';
const KEY = 'pawn5.save.v1';
export const save = (g: GameState) => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* storage unavailable */ } };
export function load(): GameState | null {
  try {
    const s = localStorage.getItem(KEY);
    if (!s) return null;
    const g = JSON.parse(s) as GameState;
    return g && g.v === 1 && typeof g.night === 'number' ? g : null;
  } catch { return null; }
}
export const clearSave = () => { try { localStorage.removeItem(KEY); } catch { /* noop */ } };

const EKEY = 'pawn5.endings.v1';
export function loadEndings(): string[] { try { const v = JSON.parse(localStorage.getItem(EKEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } }
export function markEnding(id: string): string[] { const s = new Set(loadEndings()); s.add(id); const out = [...s]; try { localStorage.setItem(EKEY, JSON.stringify(out)); } catch { /* storage unavailable */ } return out; }
