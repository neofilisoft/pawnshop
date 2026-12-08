import { useEffect, useRef, useState } from 'react';
import { tr } from './i18n';
import type { CineId, Who } from './noti/cine';

/** E or Enter runs `fn` (dialogue keyboard shortcut). */
export function useAdvanceKeys(fn: () => void, on = true) {
  const f = useRef(fn); f.current = fn;
  useEffect(() => {
    if (!on) return;
    const h = (e: KeyboardEvent) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target as HTMLElement | null; if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) return; if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') { e.preventDefault(); f.current(); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [on]);
}

export interface CineLine { who: Who; th: string; en: string }
export interface CineEventDetail { id: CineId; line: number; who: Who; talking: boolean }
const send = (d: CineEventDetail | null) => window.dispatchEvent(new CustomEvent('pawn-cine', { detail: d }));

/** Subtitle box for a cutscene. The picture is the live NoTi stage behind it; this reports the current line and speaker to the stage. */
export function CineDialog({ id, lines, title, names, sfx, nextLabel, finishLabel, onDone }: {
  id: CineId; lines: CineLine[]; title?: string; names: Partial<Record<Who, string>>; sfx?: () => void; nextLabel?: string; finishLabel: string; onDone: () => void;
}) {
  const [i, setI] = useState(0), [n, setN] = useState(0);
  const ln = lines[i], text = tr(ln.th, ln.en), done = n >= text.length;
  const rep = useRef({ id, i, who: ln.who, talking: !done });
  rep.current = { id, i, who: ln.who, talking: !done };
  useEffect(() => { sfx?.(); return () => { send(null); }; }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { send({ id: rep.current.id, line: rep.current.i, who: rep.current.who, talking: rep.current.talking }); });
  useEffect(() => {
    setN(0);
    const t = window.setInterval(() => setN((k) => { if (k >= text.length) { window.clearInterval(t); return k; } return k + 1; }), 28);
    return () => window.clearInterval(t);
  }, [i, text]);
  const advance = () => (!done ? setN(text.length) : i + 1 < lines.length ? setI(i + 1) : onDone());
  useAdvanceKeys(advance);
  return (
    <div className="cinebox" onClick={advance}>
      {title && <div className="dim cinetitle">{title}</div>}
      <div className="nm">{names[ln.who] || ' '}</div>
      <p style={ln.who === 'narr' ? { fontStyle: 'italic' } : undefined}>{text.slice(0, n)}</p>
      <div className="grid" onClick={(e) => e.stopPropagation()}>
        <button className="good" onClick={advance}>{i + 1 < lines.length ? nextLabel ?? tr('ต่อไป', 'Next') : finishLabel}</button>
        <button onClick={onDone}>{tr('ข้าม', 'Skip')}</button>
      </div>
    </div>
  );
}
