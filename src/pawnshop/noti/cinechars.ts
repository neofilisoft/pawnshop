import type { Engine } from '../../engine';
import { paintURL } from '../../sprite';
import type { Clip, Controller } from '../../anim';

/** Dedicated cutscene character sprite sheets (20x28, 8 frames) and the animation clips + state machine that drive them. */
export const CS_W = 20, CS_H = 28;
export const CS_FRAME = { idle: 0, blink: 1, talkA: 2, talkB: 3, walkA: 4, walkB: 5, scared: 6, sad: 7 } as const;
interface Pal { hair: string; skin: string; coat: string; shade: string; scarf: string; pants: string; ink: string; long: boolean }

function draw(x: CanvasRenderingContext2D, p: Pal, f: number) {
  const r = (c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const sad = f === CS_FRAME.sad, scared = f === CS_FRAME.scared, walk = f === CS_FRAME.walkA || f === CS_FRAME.walkB;
  const dy = sad ? 1 : 0, step = f === CS_FRAME.walkA ? 1 : f === CS_FRAME.walkB ? -1 : 0, up = scared ? -1 : 0;
  // legs
  r(p.pants, 6, 22, 3, 5); r(p.pants, 11, 22, 3, 5); r(p.ink, 6, 27, 3, 1); r(p.ink, 11, 27, 3, 1);
  if (walk) { r(p.pants, 6, 22 - (step > 0 ? 1 : 0), 3, 4); r(p.ink, 6 + step, 26, 3, 2); r(p.ink, 11 - step, 26, 3, 2); }
  // torso and arms
  r(p.coat, 5, 13, 10, 9); r(p.shade, 5, 19, 10, 3); r(p.shade, 9, 13, 2, 9);
  const armY = 13;
  r(p.coat, 3, armY, 2, 7); r(p.coat, 15, armY, 2, 7); r(p.skin, 3, armY + 7, 2, 2); r(p.skin, 15, armY + 7, 2, 2);
  if (walk) { r(p.coat, 3, 13 + step, 2, 7); r(p.coat, 15, 13 - step, 2, 7); }
  // scarf
  r(p.scarf, 6, 12 + dy, 8, 2);
  // hair behind head
  if (p.long) { r(p.hair, 4, 4 + dy, 12, 10); r(p.hair, 3, 9 + dy, 2, 8); r(p.hair, 15, 9 + dy, 2, 8); }
  // head
  r(p.skin, 6, 5 + dy, 8, 7); r(p.hair, 5, 3 + dy, 10, 3); r(p.hair, 5, 5 + dy, 2, p.long ? 6 : 3); r(p.hair, 13, 5 + dy, 2, p.long ? 6 : 3);
  r(p.hair, 6, 5 + dy, 8, 1);
  // face
  const eyeY = 8 + dy;
  if (f === CS_FRAME.blink) { r(p.ink, 7, eyeY + 1, 2, 1); r(p.ink, 11, eyeY + 1, 2, 1); }
  else if (scared) { r('#ffffff', 7, eyeY - 1, 2, 3); r('#ffffff', 11, eyeY - 1, 2, 3); r(p.ink, 8, eyeY, 1, 1); r(p.ink, 12, eyeY, 1, 1); }
  else if (sad) { r(p.ink, 7, eyeY + 1, 1, 1); r(p.ink, 12, eyeY + 1, 1, 1); r(p.ink, 7, eyeY - 1, 2, 1); }
  else { r(p.ink, 7, eyeY, 1, 2); r(p.ink, 12, eyeY, 1, 2); r('#ffffff', 8, eyeY, 1, 1); r('#ffffff', 11, eyeY, 1, 1); }
  const my = 11 + dy;
  if (f === CS_FRAME.talkA) r(p.ink, 9, my, 2, 1); else if (f === CS_FRAME.talkB) { r(p.ink, 9, my, 2, 2); r('#7a2a2a', 9, my, 2, 1); } else if (scared) { r(p.ink, 9, my, 2, 2); } else if (sad) r(p.ink, 9, my + 1, 2, 1); else r(p.ink, 9, my, 2, 1);
  void up;
}
const sheet = (p: Pal) => paintURL(CS_W, CS_H, 8, (x, f) => draw(x, p, f));
const THANA: Pal = { hair: '#2a1c14', skin: '#e8c9a0', coat: '#4a6a8a', shade: '#2a3548', scarf: '#e8c9a0', pants: '#23232f', ink: '#1a1410', long: false };
const TIWA: Pal = { hair: '#d8d8e0', skin: '#e8d2b8', coat: '#23232f', shade: '#15151f', scarf: '#e8d2b8', pants: '#15151f', ink: '#1a1a24', long: false };

export const CLIPS: Record<string, Clip> = {
  'cs-idle': { fps: 3, frames: [0, 0, 0, 0, 0, 1], loop: true },
  'cs-talk': { fps: 8, frames: [2, 3, 2, 0, 3, 2], loop: true },
  'cs-walk': { fps: 7, frames: [4, 0, 5, 0], loop: true },
  'cs-scared': { fps: 6, frames: [6, 6, 6, 1], loop: true },
  'cs-sad': { fps: 1, frames: [7], loop: true },
};
/** Parameters: talking, moving, scared, sad (bool). Priority is the order of the wildcard transitions. */
export const CS_CONTROLLER: Controller = {
  entry: 'idle',
  states: { idle: { clip: 'cs-idle' }, talk: { clip: 'cs-talk' }, walk: { clip: 'cs-walk' }, scared: { clip: 'cs-scared' }, sad: { clip: 'cs-sad' } },
  transitions: [
    { from: '*', to: 'scared', when: [['scared', '==', true]] },
    { from: '*', to: 'walk', when: [['scared', '==', false], ['moving', '==', true]] },
    { from: '*', to: 'sad', when: [['scared', '==', false], ['moving', '==', false], ['sad', '==', true]] },
    { from: '*', to: 'talk', when: [['scared', '==', false], ['moving', '==', false], ['sad', '==', false], ['talking', '==', true]] },
    { from: '*', to: 'idle', when: [['scared', '==', false], ['moving', '==', false], ['sad', '==', false], ['talking', '==', false]] },
  ],
};
export const CS_NAMES = { thana: 'Thana CS', tiwa: 'Tiwa CS', controller: 'cs-person' } as const;

export function addCineChars(eng: Engine) {
  const A = eng.assets;
  if (!A.byName(CS_NAMES.thana, 'sprite')) A.add('sprite', CS_NAMES.thana, sheet(THANA));
  if (!A.byName(CS_NAMES.tiwa, 'sprite')) A.add('sprite', CS_NAMES.tiwa, sheet(TIWA));
  for (const [n, c] of Object.entries(CLIPS)) if (!A.byName(n, 'clip')) A.add('clip', n, c);
  if (!A.byName(CS_NAMES.controller, 'controller')) A.add('controller', CS_NAMES.controller, CS_CONTROLLER);
}
