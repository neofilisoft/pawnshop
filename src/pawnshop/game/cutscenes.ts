import type { Rng } from './rng';

/** คัตซีนสั้น ๆ ต้นคืน (3–4 แบบ) — ดูแล้วคืนถัดไปจะไม่เจออันเดิมอีก */
export const CUTSCENE_IDS = ['cat', 'message', 'photo', 'clock'] as const;
export type CutsceneId = (typeof CUTSCENE_IDS)[number];
export const CUTSCENE_CHANCE = 0.3;

/** สุ่มคัตซีนของคืนนี้: โอกาส 30% และไม่ซ้ำกับที่เคยดู/ที่ยังค้างอยู่
 *  ถ้าไม่มีอันที่ยังไม่เคยเจอเหลือ จะไม่เรียกตัวสุ่มเลย (ลำดับสุ่มของเกมจึงไม่เปลี่ยน) */
export function pickCutscene(r: Rng, seen: readonly string[], pending: string | null): CutsceneId | null {
  if (pending) return null;
  const left = CUTSCENE_IDS.filter((id) => !seen.includes(id));
  if (!left.length || !r.chance(CUTSCENE_CHANCE)) return null;
  return r.pick(left);
}
