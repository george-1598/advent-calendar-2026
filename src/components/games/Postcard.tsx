import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { STAMPS_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playSnap } from '../../lib/sound';
import { HOUSES, HouseDefs } from './postcardHouses';

// The postcard is drawn in a 300 × 200 box (its back: divider, address lines, stamp box).
const W = 300;
const H = 200;
const DIVIDER = { x: 168, y1: 16, y2: 184 };
const ADDRESS = [110, 136, 162].map((y) => ({ y, x1: 186, x2: 282 }));
const STAMP_BOX = { x: 236, y: 16, w: 46, h: 50 };
const LINE = 1.2; // half the thickness of a printed line

/** Stamp size and how much an edge may graze a line, by difficulty (1 very easy – 4 hard). */
const DIFFICULTY: Record<number, { size: number; grace: number }> = {
  1: { size: 50, grace: 6 },
  2: { size: 56, grace: 4 },
  3: { size: 62, grace: 2 },
  4: { size: 68, grace: 0 },
};
/** Seconds for one sweep across, by speed setting (the up-and-down sweep is a bit slower). */
const SWEEP: Record<number, number> = { 1: 4.4, 2: 3.2, 3: 2.2 };

interface Placed {
  x: number;
  y: number;
  design: number;
  tilt: number;
  bad?: boolean;
}
type Rect = { x: number; y: number; w: number; h: number };
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** What a stamp at (x, y) would touch: a printed line, or another stamp. */
function clash(x: number, y: number, size: number, grace: number, placed: Placed[]): 'line' | 'stamp' | null {
  const r: Rect = { x: x - size / 2 + grace, y: y - size / 2 + grace, w: size - grace * 2, h: size - grace * 2 };
  const lines: Rect[] = [
    { x: DIVIDER.x - LINE, y: DIVIDER.y1, w: LINE * 2, h: DIVIDER.y2 - DIVIDER.y1 },
    ...ADDRESS.map((l) => ({ x: l.x1, y: l.y - LINE, w: l.x2 - l.x1, h: LINE * 2 })),
    { x: STAMP_BOX.x - LINE, y: STAMP_BOX.y - LINE, w: STAMP_BOX.w + LINE * 2, h: STAMP_BOX.h + LINE * 2 },
  ];
  if (lines.some((l) => overlaps(r, l))) return 'line';
  if (placed.some((p) => overlaps(r, { x: p.x - size / 2, y: p.y - size / 2, w: size, h: size }))) return 'stamp';
  return null;
}

/**
 * Stamp the postcard: a wooden stamp glides over the back of a postcard; tap to press
 * it down. Place every stamp without touching a printed line or another stamp.
 */
export default function Postcard({ day, content, solved }: GameProps) {
  const uid = useId().replace(/:/g, '');
  const needed = Math.max(2, Math.min(5, content.postcard?.stamps ?? 3));
  const speed = Math.max(1, Math.min(3, content.postcard?.speed ?? 2));
  const level = DIFFICULTY[content.postcard?.difficulty ?? 2] ?? DIFFICULTY[2];
  const message = content.postcard?.message?.trim() ?? '';
  const size = level.size;

  const { busy, error, run } = useGameSubmit(day);
  const [placed, setPlaced] = useState<Placed[]>(() => (solved ? solvedLayout(needed) : []));
  const [state, setState] = useState<'playing' | 'won' | 'lost'>(solved ? 'won' : 'playing');
  const [why, setWhy] = useState<'line' | 'stamp' | null>(null);
  const [pressing, setPressing] = useState(false);

  // The stamp's position moves every frame without re-rendering React.
  const pos = useRef({ x: W / 2, y: H / 2 });
  const clock = useRef(Math.random() * 10);
  const paused = useRef(false);
  const block = useRef<SVGGElement>(null);
  useEffect(() => {
    if (state !== 'playing') return;
    let raf = 0;
    let last = performance.now();
    const m = size / 2 + 4;
    const tick = (now: number) => {
      if (!paused.current) clock.current += (now - last) / 1000;
      last = now;
      const t = clock.current;
      const sx = SWEEP[speed];
      // Two sweeps at different rates trace a path that keeps changing.
      const x = m + ((Math.sin((t * Math.PI) / sx) + 1) / 2) * (W - 2 * m);
      const y = m + ((Math.sin((t * Math.PI) / (sx * 1.37) + 1.1) + 1) / 2) * (H - 2 * m);
      pos.current = { x, y };
      block.current?.setAttribute('transform', `translate(${x} ${y})`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, speed, size]);

  const nextDesign = placed.length % HOUSES.length;

  const press = useCallback(() => {
    if (state !== 'playing' || busy || paused.current) return;
    const { x, y } = pos.current;
    const hit = clash(x, y, size, level.grace, placed);
    const stamp: Placed = { x, y, design: nextDesign, tilt: Math.random() * 3 - 1.5, bad: Boolean(hit) };
    // The stamp stops, presses down, and lifts again.
    paused.current = true;
    setPressing(true);
    window.setTimeout(() => {
      playSnap();
      const next = [...placed, stamp];
      setPlaced(next);
      setPressing(false);
      if (hit) {
        setWhy(hit);
        setState('lost');
        void run('stamp smudged'); // counts as a wrong try, like other games
      } else if (next.length >= needed) {
        setState('won');
        playChime();
        void run(STAMPS_DONE);
      }
      window.setTimeout(() => (paused.current = false), 260);
    }, 170);
  }, [state, busy, size, level.grace, placed, nextDesign, needed, run]);

  // Space bar or Enter stamps too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        press();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press]);

  const retry = () => {
    setPlaced([]);
    setWhy(null);
    paused.current = false;
    setState('playing');
  };

  const good = placed.filter((p) => !p.bad).length;
  const Next = HOUSES[nextDesign];
  return (
    <div className="game postcard">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {state === 'won'
          ? 'Postcard ready to send! ✉️'
          : state === 'lost'
            ? why === 'line'
              ? 'Oops, the stamp touched a line!'
              : 'Oops, the stamps overlap!'
            : `Tap to stamp · don’t touch the lines or other stamps · ${good}/${needed}`}
      </p>

      <button
        type="button"
        className={state === 'won' ? 'postcard-stage is-done' : 'postcard-stage'}
        onClick={press}
        disabled={state !== 'playing'}
        aria-label={state === 'playing' ? 'Press the stamp here' : 'The postcard'}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="postcard-svg" role="img" aria-label={`Postcard with ${good} stamps`}>
          <HouseDefs id={uid} />
          <defs>
            <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d8a96b" />
              <stop offset="0.55" stopColor="#b98049" />
              <stop offset="1" stopColor="#9b6634" />
            </linearGradient>
            <pattern id={`${uid}-grain`} width="40" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(4)">
              <path d="M0 2 Q10 0.5 20 2 T40 2 M0 6.5 Q12 5 22 6.8 T40 6" fill="none" stroke="rgba(80,45,15,0.25)" strokeWidth="0.6" />
            </pattern>
            <filter id={`${uid}-shadow`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>

          {/* The back of the postcard */}
          <rect x="1" y="1" width={W - 2} height={H - 2} rx="4" className="postcard-paper" />
          <g className="postcard-print">
            <line x1={DIVIDER.x} y1={DIVIDER.y1} x2={DIVIDER.x} y2={DIVIDER.y2} />
            {ADDRESS.map((l) => (
              <line key={l.y} x1={l.x1} y1={l.y} x2={l.x2} y2={l.y} />
            ))}
            <rect x={STAMP_BOX.x} y={STAMP_BOX.y} width={STAMP_BOX.w} height={STAMP_BOX.h} fill="none" />
          </g>
          <text x={DIVIDER.x / 2} y={H - 7} className="postcard-caption" textAnchor="middle">
            CARTE POȘTALĂ · VISCRI
          </text>

          {/* Stamped houses */}
          {placed.map((p, i) => {
            const House = HOUSES[p.design];
            return (
              <g
                key={i}
                className={p.bad ? 'postcard-imprint is-bad' : 'postcard-imprint'}
                transform={`translate(${p.x - size / 2} ${p.y - size / 2}) rotate(${p.tilt} ${size / 2} ${size / 2}) scale(${size / 100})`}
              >
                <g filter={`url(#${uid}-crayon)`}>
                  <House id={uid} />
                </g>
              </g>
            );
          })}

          {/* When it's done: the written message and a postmark */}
          {state === 'won' && (
            <>
              {message &&
                wrap(message, 17, ADDRESS.length).map((line, i) => (
                  <text key={i} x={ADDRESS[i].x1 + 2} y={ADDRESS[i].y - 4} className="postcard-writing">
                    {line}
                  </text>
                ))}
              <g transform={`translate(${STAMP_BOX.x + STAMP_BOX.w / 2 - 6} ${STAMP_BOX.y + STAMP_BOX.h / 2 + 4}) rotate(-14)`}>
              <g className="postcard-postmark">
                <circle r="19" />
                <circle r="13.5" />
                <text y="-5.5" textAnchor="middle">VISCRI</text>
                <text y="3" textAnchor="middle">{`${day}.12`}</text>
                <text y="10" textAnchor="middle">2026</text>
                <path d="M-19 -6 q-5 -2.5 -10 0 t-10 0 M-19.5 0 q-5 -2.5 -10 0 t-10 0 M-19 6 q-5 -2.5 -10 0 t-10 0" fill="none" />
              </g>
              </g>
            </>
          )}

          {/* The wooden stamp, with the house carved (mirrored) on its face */}
          {state === 'playing' && (
            <g ref={block} transform={`translate(${pos.current.x} ${pos.current.y})`}>
              <rect x={-size / 2 + 5} y={-size / 2 + 8} width={size} height={size} rx="5" fill="rgba(40,20,5,0.35)" filter={`url(#${uid}-shadow)`} className={pressing ? 'postcard-shadow is-pressing' : 'postcard-shadow'} />
              <g className={pressing ? 'postcard-block is-pressing' : 'postcard-block'}>
                <rect x={-size / 2 - 3} y={-size / 2 - 3} width={size + 6} height={size + 6} rx="5" fill={`url(#${uid}-wood)`} />
                <rect x={-size / 2 - 3} y={-size / 2 - 3} width={size + 6} height={size + 6} rx="5" fill={`url(#${uid}-grain)`} />
                <rect x={-size / 2 - 3} y={-size / 2 - 3} width={size + 6} height={size + 6} rx="5" className="postcard-block-edge" />
                <g transform={`translate(${size / 2} ${-size / 2}) scale(${-size / 100} ${size / 100})`} className="postcard-carving">
                  <Next id={uid} />
                </g>
              </g>
            </g>
          )}
        </svg>
      </button>

      <div className="postcard-count" aria-hidden="true">
        {Array.from({ length: needed }, (_, i) => (
          <span key={i} className={i < good ? 'is-done' : ''} />
        ))}
      </div>

      {state === 'lost' && (
        <button type="button" className="game-primary" onClick={retry} disabled={busy}>
          Take a fresh postcard and retry
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** Split the message into short lines for the address lines. */
function wrap(text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

/** A tidy arrangement to show on a day that's already solved. */
function solvedLayout(count: number): Placed[] {
  const spots = [
    { x: 44, y: 48 },
    { x: 122, y: 48 },
    { x: 44, y: 140 },
    { x: 122, y: 140 },
    { x: 202, y: 60 },
  ];
  return spots.slice(0, count).map((s, i) => ({ x: s.x, y: s.y, design: i % HOUSES.length, tilt: (i % 2 ? 1 : -1) * 0.8 }));
}
