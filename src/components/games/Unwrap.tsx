import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { UNWRAP_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playTear } from '../../lib/sound';

/** How long the tearer takes to cross the bar once, by speed setting. */
const CROSS_SECONDS: Record<number, number> = { 1: 3.2, 2: 2.3, 3: 1.6 };
/** The foil is tracked as this many thin columns. */
const CELLS = 120;

interface Piece {
  id: number;
  from: number;
  to: number;
  spin: number;
}

/**
 * Unwrap the chocolate: a tearer glides left and right under a foil-wrapped bar,
 * and each tap tears away the strip of foil above it. Get all the foil off
 * within the allowed taps to solve the day.
 */
export default function Unwrap({ day, content, solved }: GameProps) {
  const taps = Math.max(3, Math.min(12, content.foil?.taps ?? 6));
  const speed = Math.max(1, Math.min(3, content.foil?.speed ?? 2));
  const message = content.foil?.message?.trim() || '';
  // Each tear is a bit wider than a perfect share, so one or two taps can be "spare".
  const tearWidth = 1.25 / taps;

  const { busy, error, run } = useGameSubmit(day);
  const [covered, setCovered] = useState<boolean[]>(() => Array(CELLS).fill(!solved));
  const [used, setUsed] = useState(0);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [state, setState] = useState<'playing' | 'won' | 'lost'>(solved ? 'won' : 'playing');
  const [shake, setShake] = useState(0);

  // The tearer's position (0–1) moves every frame without re-rendering React.
  const pos = useRef(0);
  const marker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state !== 'playing') return;
    let raf = 0;
    const start = performance.now() - pos.current * CROSS_SECONDS[speed] * 1000;
    const tick = (t: number) => {
      const phase = ((t - start) / (CROSS_SECONDS[speed] * 1000)) % 2;
      pos.current = phase <= 1 ? phase : 2 - phase;
      if (marker.current) marker.current.style.left = `${pos.current * 100}%`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, speed]);

  const left = covered.filter(Boolean).length;

  const tear = useCallback(() => {
    if (state !== 'playing' || busy) return;
    const x = pos.current;
    const from = Math.max(0, x - tearWidth / 2);
    const to = Math.min(1, x + tearWidth / 2);
    let removed = 0;
    const next = covered.map((c, i) => {
      const mid = (i + 0.5) / CELLS;
      if (c && mid >= from && mid <= to) {
        removed++;
        return false;
      }
      return c;
    });
    const usedNow = used + 1;
    setUsed(usedNow);
    if (removed) {
      playTear();
      setCovered(next);
      const id = Date.now() + Math.random();
      setPieces((p) => [...p.slice(-5), { id, from, to, spin: Math.random() * 80 - 40 }]);
    } else {
      setShake((n) => n + 1); // tapped where the foil was already gone
    }
    const remaining = next.filter(Boolean).length;
    if (remaining === 0) {
      setState('won');
      playChime();
      void run(UNWRAP_DONE);
    } else if (usedNow >= taps) {
      setState('lost');
      // Counts as a wrong try (hints unlock after a few, like other games).
      void run('foil left');
    }
  }, [state, busy, tearWidth, covered, used, taps, run]);

  // Space bar or Enter tears too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        tear();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tear]);

  const retry = () => {
    setCovered(Array(CELLS).fill(true));
    setUsed(0);
    setPieces([]);
    pos.current = 0;
    setState('playing');
  };

  // The foil still on the bar, as runs of neighbouring columns.
  const runs: { from: number; to: number }[] = [];
  covered.forEach((c, i) => {
    if (!c) return;
    const last = runs[runs.length - 1];
    if (last && last.to === i) last.to = i + 1;
    else runs.push({ from: i, to: i + 1 });
  });

  const done = state === 'won';
  return (
    <div className="game unwrap">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {done
          ? used ? `Unwrapped in ${used} ${used === 1 ? 'tap' : 'taps'}! 🍫` : 'Unwrapped! 🍫'
          : state === 'lost'
            ? `Out of taps, ${Math.round((left / CELLS) * 100)}% of the foil is still on.`
            : `Tap to tear the foil · ${taps - used} ${taps - used === 1 ? 'tap' : 'taps'} left`}
      </p>

      <button
        type="button"
        className={done ? 'unwrap-stage is-done' : 'unwrap-stage'}
        onClick={tear}
        disabled={state !== 'playing'}
        aria-label={state === 'playing' ? 'Tear the foil where the tearer is' : 'Chocolate bar'}
      >
        <div className="unwrap-bar" key={shake} data-shake={shake > 0 || undefined}>
          <div className="unwrap-choc" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} />
            ))}
            {message && <strong className="unwrap-message">{message}</strong>}
          </div>
          {runs.map((r) => (
            <span
              key={r.from}
              className="unwrap-foil"
              style={{ left: `${(r.from / CELLS) * 100}%`, width: `${((r.to - r.from) / CELLS) * 100}%` } as CSSProperties}
            />
          ))}
          {pieces.map((p) => (
            <span
              key={p.id}
              className="unwrap-piece"
              style={{ left: `${p.from * 100}%`, width: `${(p.to - p.from) * 100}%`, '--spin': `${p.spin}deg` } as CSSProperties}
            />
          ))}
          {done && <span className="unwrap-shine" aria-hidden="true" />}
        </div>

        <div className="unwrap-track" aria-hidden="true">
          {state === 'playing' && (
            <div className="unwrap-tearer" ref={marker} style={{ width: `${tearWidth * 100}%`, left: `${pos.current * 100}%` }}>
              <span>▲</span>
            </div>
          )}
        </div>
      </button>

      <div className="unwrap-taps" aria-hidden="true">
        {Array.from({ length: taps }, (_, i) => (
          <span key={i} className={i < used ? 'is-used' : ''} />
        ))}
      </div>

      {state === 'lost' && (
        <button type="button" className="game-primary" onClick={retry} disabled={busy}>
          Wrap it up again and retry
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
