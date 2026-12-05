import { useState } from 'react';
import { useProgress } from '../../lib/progress';
import type { GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import TextAnswer from './TextAnswer';
import { playClick } from '../../lib/sound';

/** Plate text is split into parts at spaces: "BV 24 DEC" → BV · 24 · DEC. */
export const plateParts = (text: string) => text.trim().toUpperCase().split(/\s+/).filter(Boolean);

/**
 * Number plate riddle: a little red retro car with a Romanian number plate. Each part
 * of the plate hides a clue (tap it); work out what the plate means and type it.
 */
export default function Plate({ day, content, solved }: GameProps) {
  const { byDay } = useProgress();
  const { busy, error, run } = useGameSubmit(day);
  const cfg = content.plate ?? {};
  const parts = plateParts(cfg.text || 'BV 24 DEC');
  const clues = cfg.clues ?? [];
  // Clues can be open from the start, or unlock one per wrong guess.
  const unlocked = solved || !cfg.earnClues ? parts.length : Math.min(parts.length, byDay[day]?.attempts ?? 0);
  const [open, setOpen] = useState<number | null>(null);

  const hasClue = (i: number) => Boolean(clues[i]?.trim());
  const tap = (i: number) => {
    if (!hasClue(i)) return;
    if (i >= unlocked) return setOpen(i); // shows the "locked" note
    playClick();
    setOpen(open === i ? null : i);
  };

  return (
    <div className="game plate">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <RetroCar parts={parts} retro={Boolean(cfg.retro)} open={open} clues={parts.map((_, i) => hasClue(i))} onPart={tap} />
      {parts.some((_, i) => hasClue(i)) && (
        <div className="plate-clue" aria-live="polite">
          {open === null ? (
            <span className="plate-clue-help">Tap a part of the plate for a clue</span>
          ) : open >= unlocked ? (
            <span className="plate-clue-help">🔒 This clue unlocks after {open + 1} wrong {open === 0 ? 'guess' : 'guesses'}</span>
          ) : (
            <>
              <strong>{parts[open]}</strong>
              <span>{clues[open]}</span>
            </>
          )}
        </div>
      )}
      {!solved && <TextAnswer busy={busy} placeholder="What does it mean?" onSubmit={async (a) => Boolean((await run(a))?.correct)} />}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** The front of a little red retro car, with the plate on its chrome bumper. */
export function RetroCar({
  parts,
  retro,
  open,
  clues,
  onPart,
}: {
  parts: string[];
  retro: boolean;
  open: number | null;
  clues: boolean[];
  onPart: (i: number) => void;
}) {
  // Lay the parts out across the plate, sized by their length.
  const strip = retro ? 0 : 16;
  const plateW = 150;
  const chars = parts.reduce((n, p) => n + p.length, 0) + (parts.length - 1) * 0.7;
  const fontSize = Math.min(21, ((plateW - strip - 12) / Math.max(chars, 1)) * 1.62);
  const charW = fontSize * 0.62;
  let x = 85 + strip + (plateW - strip - chars * charW) / 2;
  const laid = parts.map((p) => {
    const w = p.length * charW;
    const item = { text: p, x, w };
    x += w + charW * 0.7;
    return item;
  });

  return (
    <svg viewBox="0 0 320 196" className="plate-car" role="img" aria-label={`A red car with the number plate ${parts.join(' ')}`}>
      <defs>
        <linearGradient id="car-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2453a" />
          <stop offset="0.6" stopColor="#c22a22" />
          <stop offset="1" stopColor="#951c16" />
        </linearGradient>
        <linearGradient id="car-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f6f8" />
          <stop offset="0.45" stopColor="#b9bec5" />
          <stop offset="0.55" stopColor="#8e949c" />
          <stop offset="1" stopColor="#e1e4e8" />
        </linearGradient>
        <radialGradient id="car-lamp" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="0.5" stopColor="#e9dfb9" />
          <stop offset="1" stopColor="#8f8a78" />
        </radialGradient>
      </defs>
      {/* Cobblestones and shadow */}
      <ellipse cx="160" cy="186" rx="150" ry="9" fill="rgba(40,30,20,0.25)" />
      {/* Windscreen and roof */}
      <path d="M62 62 L82 18 Q86 12 94 12 H226 Q234 12 238 18 L258 62 Z" fill="#f2efe8" stroke="#7d1914" strokeWidth="2" />
      <path d="M72 60 L90 22 H230 L248 60 Z" fill="#5d6a76" />
      <path d="M96 26 L84 56 M150 26 L134 56" stroke="rgba(255,255,255,0.35)" strokeWidth="5" strokeLinecap="round" />
      <path d="M118 58 L150 50 M196 58 L228 50" stroke="#222" strokeWidth="2" strokeLinecap="round" />
      {/* Body */}
      <path d="M22 70 Q24 60 40 60 H280 Q296 60 298 70 L304 132 Q304 146 290 146 H30 Q16 146 16 132 Z" fill="url(#car-red)" stroke="#7d1914" strokeWidth="2" />
      <path d="M40 66 H280" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinecap="round" />
      {/* Headlights */}
      {[54, 266].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="98" r="20" fill="url(#car-chrome)" stroke="#6b6f75" strokeWidth="1.2" />
          <circle cx={cx} cy="98" r="15" fill="url(#car-lamp)" />
          <path d={`M${cx - 9} ${92} q5 -5 11 -3`} stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
      ))}
      {/* Grille */}
      <rect x="84" y="80" width="152" height="38" rx="5" fill="#2a2a2c" stroke="url(#car-chrome)" strokeWidth="4" />
      {[87, 93, 99, 105, 111].map((y) => (
        <rect key={y} x="88" y={y} width="144" height="2.6" rx="1.3" fill="url(#car-chrome)" />
      ))}
      <rect x="152" y="92" width="16" height="12" rx="2" fill="url(#car-chrome)" />
      {/* Bumper */}
      <rect x="8" y="132" width="304" height="18" rx="7" fill="url(#car-chrome)" stroke="#7b8088" strokeWidth="1" />
      <rect x="74" y="124" width="10" height="34" rx="3" fill="url(#car-chrome)" stroke="#7b8088" strokeWidth="1" />
      <rect x="236" y="124" width="10" height="34" rx="3" fill="url(#car-chrome)" stroke="#7b8088" strokeWidth="1" />
      {/* Wheels peeking out */}
      <rect x="22" y="150" width="34" height="30" rx="6" fill="#1d1d1f" />
      <rect x="264" y="150" width="34" height="30" rx="6" fill="#1d1d1f" />

      {/* The number plate */}
      <g className="plate-plate">
        <rect x="85" y="140" width={plateW} height="34" rx="3.5" fill="#fbfbf8" stroke="#1d1d1f" strokeWidth="2" />
        {!retro && (
          <g>
            <path d={`M86 141 H${86 + strip} V173 H86 Z`} fill="#1f4fa8" />
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return <circle key={i} cx={86 + strip / 2 + Math.cos(a) * 4.6} cy={150 + Math.sin(a) * 4.6} r="0.9" fill="#ffd200" />;
            })}
            <text x={86 + strip / 2} y="168" textAnchor="middle" className="plate-ro">RO</text>
          </g>
        )}
        {laid.map((p, i) => (
          <g
            key={i}
            className={['plate-part', clues[i] ? 'has-clue' : '', open === i ? 'is-open' : ''].join(' ')}
            onClick={() => onPart(i)}
            role={clues[i] ? 'button' : undefined}
            aria-label={clues[i] ? `Clue for ${p.text}` : undefined}
          >
            <rect x={p.x - 2} y="143" width={p.w + 4} height="28" rx="3" className="plate-part-hit" />
            <text x={p.x + p.w / 2} y={157 + fontSize * 0.36} textAnchor="middle" className="plate-text" style={{ fontSize }}>
              {p.text}
            </text>
            {clues[i] && <circle cx={p.x + p.w + 1} cy="145" r="2.4" className="plate-dot" />}
          </g>
        ))}
      </g>
    </svg>
  );
}
