import { CLOSE_ROOM, PREP_ROOM, closeAction, here, moveTo, prepAction, type CloseA, type PrepA } from '../engine';
import type { GameState } from '../types';

/** เดินไปห้องที่ขั้นตอนนั้นต้องการ (ถ้ายังไม่อยู่) แล้วทำขั้นตอนเตรียมร้าน */
export const prepGo = (g: GameState, a: PrepA): GameState => { const need = PREP_ROOM[a]; if (need && here(g) !== need) g = moveTo(g, need); return prepAction(g, a); };
/** เดินไปห้องที่ขั้นตอนนั้นต้องการ แล้วทำขั้นตอนปิดร้าน */
export const closeGo = (g: GameState, a: CloseA): GameState => { const need = CLOSE_ROOM[a]; if (need && here(g) !== need) g = moveTo(g, need); return closeAction(g, a); };
