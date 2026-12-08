import { VIGNETTES, getLang, tr } from './i18n';
import { bell, creak, ring, whisper } from './audio';
import type { CutsceneId } from './game/cutscenes';
import { CineDialog } from './cineDialog';

const SFX: Record<CutsceneId, () => void> = { cat: creak, message: ring, photo: whisper, clock: bell };

/** คัตซีนสั้นต้นคืน: เรนเดอร์สดบนเอนจิน NoTi (HD-2D) + กล่องบทสนทนา พิมพ์ทีละตัวอักษร กดข้ามได้ */
export function VignetteStage({ id, onDone }: { id: CutsceneId; onDone: () => void }) {
  const v = VIGNETTES[id];
  return <CineDialog id={id} lines={v.lines} title={`${tr('เหตุการณ์ก่อนเปิดร้าน', 'Before the shop opens')}: ${v.title[getLang()]}`} names={{ thana: tr('ธนา', 'Thana') }} sfx={SFX[id]} finishLabel={tr('เริ่มเตรียมร้าน', 'Start preparing')} onDone={onDone} />;
}
