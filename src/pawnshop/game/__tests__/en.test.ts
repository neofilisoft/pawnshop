import { describe, it, expect } from 'vitest';
import engineSrc from '../engine.ts?raw';
import rulesSrc from '../rules.ts?raw';
import generatorSrc from '../generator.ts?raw';
import { hasThai, trEn, trLine } from '../en';
import { FIRST, HAUNT, ITEMS, LAST, LINES, GHOST_BEH, NORMAL_BEH } from '../data';
import { genCustomer } from '../generator';
import { makeRng } from '../rng';
import { ROOMS, ackCutscene, callNext, closeAction, decide, inspect, moveTo, newGame, nextNight, prepAction, resolveEvent, canDecide, waitingRooms } from '../engine';
import type { GameState } from '../types';
import { closeGo, prepGo } from './helpers';

const SOURCES: Record<string, string> = { 'engine.ts': engineSrc, 'rules.ts': rulesSrc, 'generator.ts': generatorSrc };
const src = (f: string) => SOURCES[f].replace(/\/\/[^\n]*/g, '');
const CODE_ONLY = new Set(['จี้']); // ใช้เช็กชื่อของในโค้ด ไม่ได้แสดงให้ผู้เล่น

describe('การแปลเป็นอังกฤษ: ไม่มีข้อความไทยหลุด', () => {
  it('ทุกสตริงไทยแบบคงที่ใน engine/rules/generator มีคำแปล', () => {
    const missing: string[] = [];
    for (const f of ['engine.ts', 'rules.ts', 'generator.ts']) {
      for (const m of src(f).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\\n$]|\\.)*)`/g)) {
        const lit = m[1] ?? m[2] ?? m[3];
        if (lit && !CODE_ONLY.has(lit) && hasThai(lit) && hasThai(trEn(lit))) missing.push(`${f}: ${lit}`);
      }
    }
    expect(missing).toEqual([]);
  });
  it('ข้อมูลคงที่ (ของ ชื่อ พฤติกรรม คำพูด บทหลอน) แปลครบ', () => {
    const all = [...ITEMS.flatMap((i) => [i.name, ...i.notes]), ...NORMAL_BEH, ...GHOST_BEH, ...LINES, ...Object.values(HAUNT), ...FIRST, ...LAST, 'ธนา ธนรัตน์'];
    expect(all.filter((s) => hasThai(trEn(s)))).toEqual([]);
  });
  it('ลูกค้าที่สุ่มได้ทุกแบบ แปลได้ครบ (ชื่อ ของ ตำหนิ คำพูด บัตร)', () => {
    const r = makeRng(5); const bad = new Set<string>();
    for (let n = 1; n <= 7; n++) for (let i = 0; i < 120; i++) {
      const inv = i % 3 ? [{ item: genCustomer({ night: n, arrived: 1, inventory: [], anomaly: 0 }, r).item, ticketNo: 'P5-1001', owner: 'สมชาย ใจดี', principal: 900, shelf: 1 }] : [];
      const c = genCustomer({ night: n, arrived: i, inventory: inv, anomaly: 40 }, r);
      for (const s of [c.name, c.item.name, c.item.condition, ...c.item.notes, ...c.behavior, c.greet, ...c.answers, c.idDoc.note, c.ticket?.holder ?? '']) if (hasThai(trEn(s))) bad.add(s);
    }
    expect([...bad]).toEqual([]);
  });
  it('เล่นสุ่มหลายสิบเกม: log เหตุผลที่ปฏิเสธ และข้อความละเมิดแปลครบทุกบรรทัด', () => {
    const bad = new Set<string>(); let lines = 0, viol = 0;
    const events: Record<string, string[]> = { knock: ['continue', 'lock', 'lights', 'open', 'answer'], owners: ['trust0', 'lock', 'answer', 'ignore', 'pick0', 'pick1'], staffItem: ['record', 'take'], courier: ['sign', 'refuse', 'callOwner'], offer: ['accept', 'decline'] };
    const check = (g: GameState) => { for (const l of g.log) { lines++; if (hasThai(trLine(l))) bad.add(l); } for (const v of g.violations) { viol++; if (hasThai(trEn(v.msg))) bad.add(v.msg); } };
    for (let seed = 1; seed <= 40; seed++) {
      const r = makeRng(seed * 977); let g = newGame(seed);
      for (let step = 0; step < 1500 && g.phase !== 'ending'; step++) {
        if ((g.phase === 'prep' || g.phase === 'shift' || g.phase === 'closing') && r.chance(0.15)) g = moveTo(g, r.pick(ROOMS));
        else if (g.phase === 'prep' && g.cutscene && r.chance(0.5)) g = ackCutscene(g);
        else if (g.phase === 'prep') { const a = r.pick(['lock', 'light', 'cctv', 'wait', 'wait', 'door', 'open'] as const); g = r.chance(0.6) ? prepGo(g, a) : prepAction(g, a); }
        else if (g.phase === 'event') g = resolveEvent(g, r.pick(events[g.event!.type]));
        else if (g.phase === 'shift') {
          if (!g.customer) { const w = waitingRooms(g); if (w.length && r.chance(0.7)) g = moveTo(g, w[0]); else if (g.room !== 'counter') g = moveTo(g, 'counter'); else g = callNext(g); continue; }
          if (r.chance(0.7)) { g = inspect(g, r.pick(['id', 'item', 'ask', 'mirror', 'ticket', 'openBack', 'windWatch', 'openPendant', 'readName', 'sign'] as const)); continue; }
          const d = r.pick([{ act: 'accept' as const, pct: r.pick([60, 75, 90]), shelf: r.pick([1, 2, 3, 4, 'tray' as const, undefined]) }, { act: 'reject' as const }, { act: 'callOwner' as const }]);
          const why = canDecide(g, d); if (why && hasThai(trEn(why))) bad.add(why);
          g = decide(g, d);
        } else if (g.phase === 'closing') { const a = r.pick(['door', 'cash', 'inv', 'env', 'cctv', 'leave', 'keep'] as const); g = r.chance(0.6) ? closeGo(g, a) : closeAction(g, a); }
        else if (g.phase === 'summary') g = nextNight(g);
        check(g);
      }
    }
    expect([...bad]).toEqual([]); expect(lines).toBeGreaterThan(2000); expect(viol).toBeGreaterThan(200);
  });
});
