import { ENDING_SCENES, tr } from './i18n';
import { bell, creak, knockDoor, whisper } from './audio';
import type { EndingId } from './game/types';
import { CineDialog } from './cineDialog';

const SFX: Record<EndingId, () => void> = { good: bell, normal: creak, bad: whisper, madness: () => knockDoor(3), secret: bell, pawnman: creak, true: whisper, hellord: creak };

/** คัตซีนฉากจบ: เรนเดอร์สดบนเอนจิน NoTi (HD-2D) เฉพาะฉากจบ + กล่องบทสนทนา กดข้ามได้ */
export function EndingStage({ ending, onDone }: { ending: EndingId; onDone: () => void }) {
  return <CineDialog id={ending} lines={ENDING_SCENES[ending]} names={{ tiwa: tr('ทิวา', 'Tiwa'), thana: tr('ธนา', 'Thana') }} sfx={SFX[ending]} finishLabel={tr('จบ', 'Finish')} onDone={onDone} />;
}
