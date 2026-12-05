import { useEffect, useMemo, useState } from 'react';
import { LIGHTS_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playTink } from '../../lib/sound';

/** Tree size and how scrambled the lights start, by difficulty (1 easy – 3 hard). */
const LEVELS: Record<number, { rows: number; taps: number }> = {
  1: { rows: 4, taps: 3 },
  2: { rows: 5, taps: 5 },
  3: { rows: 5, taps: 9 },
};
const COLORS = ['#ff4b3e', '#ffc93c', '#4aa3ff', '#5fd068', '#ff7ac6'];

interface Bulb {
  row: number;
  i: number;
  x: number;
  y: number;
  color: string;
}

/** Bulbs in rows of 1, 2, 3… down the tree; each touches up to six neighbours. */
function layout(rows: number): { bulbs: Bulb[]; links: number[][] } {
  const bulbs: Bulb[] = [];
  const index = (r: number, i: number) => (r * (r + 1)) / 2 + i;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i <= r; i++) {
      const y = 62 + r * (168 / Math.max(1, rows - 1));
      const spread = 18 + r * 19;
      const x = 150 + (r === 0 ? 0 : (i / r - 0.5) * 2 * spread);
      bulbs.push({ row: r, i, x, y, color: COLORS[(r * 2 + i) % COLORS.length] });
    }
  }
  const links = bulbs.map(({ row: r, i }) =>
    [
      [r, i - 1], [r, i + 1],
      [r - 1, i - 1], [r - 1, i],
      [r + 1, i], [r + 1, i + 1],
    ]
      .filter(([rr, ii]) => rr >= 0 && rr < rows && ii >= 0 && ii <= rr)
      .map(([rr, ii]) => index(rr, ii)),
  );
  return { bulbs, links };
}

/**
 * Light up the tree: tapping a bulb switches it and the bulbs touching it on or off.
 * Get every light on to light the star. (Each puzzle starts from a fully lit tree with
 * a few taps undone, so it can always be solved.)
 */
export default function Lights({ day, content, solved }: GameProps) {
  const level = LEVELS[content.lights?.difficulty ?? 2] ?? LEVELS[2];
  const { bulbs, links } = useMemo(() => layout(level.rows), [level.rows]);
  const { error, run } = useGameSubmit(day);

  const scramble = () => {
    for (;;) {
      const on = bulbs.map(() => true);
      const picks = new Set<number>();
      while (picks.size < Math.min(level.taps, bulbs.length)) picks.add(Math.floor(Math.random() * bulbs.length));
      picks.forEach((b) => [b, ...links[b]].forEach((k) => (on[k] = !on[k])));
      if (on.some((x) => !x)) return on;
    }
  };
  const [start, setStart] = useState<boolean[]>(() => (solved ? bulbs.map(() => true) : scramble()));
  const [on, setOn] = useState<boolean[]>(start);
  const [moves, setMoves] = useState(0);
  const [done, setDone] = useState(solved);
  // A new tree when the size changes (e.g. while editing).
  useEffect(() => {
    if (solved) return;
    const s = scramble();
    setStart(s);
    setOn(s);
    setMoves(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bulbs.length]);

  const tap = (b: number) => {
    if (done) return;
    const next = [...on];
    [b, ...links[b]].forEach((k) => (next[k] = !next[k]));
    setOn(next);
    setMoves((m) => m + 1);
    playTink(next[b] ? 0.7 : 1.2, 0.05);
    if (next.every(Boolean)) {
      setDone(true);
      window.setTimeout(playChime, 250);
      void run(LIGHTS_DONE);
    }
  };

  const lit = on.filter(Boolean).length;
  return (
    <div className="game lights">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {done ? 'The tree is shining! ⭐' : `Tap a bulb: it switches itself and the ones touching it · ${lit}/${bulbs.length} on`}
      </p>
      <svg viewBox="0 0 300 300" className={done ? 'lights-svg is-done' : 'lights-svg'} role="img" aria-label={`Christmas tree with ${lit} of ${bulbs.length} lights on`}>
        <defs>
          <radialGradient id="lights-glow">
            <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="lights-tree" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2f7a46" />
            <stop offset="1" stopColor="#1c4d2c" />
          </linearGradient>
        </defs>
        <rect width="300" height="300" rx="16" className="lights-sky" />
        {/* The tree in three tiers, the trunk and a pot */}
        <rect x="138" y="252" width="24" height="22" fill="#6b4423" />
        <path d="M150 34 L198 112 H176 L222 182 H196 L250 256 H50 L104 182 H78 L124 112 H102 Z" fill="url(#lights-tree)" />
        <path d="M150 34 L198 112 H176 L222 182 H196 L250 256 H50 L104 182 H78 L124 112 H102 Z" fill="none" stroke="#174026" strokeWidth="2" strokeLinejoin="round" />
        {/* The wire, looping along each row */}
        {Array.from({ length: level.rows }, (_, r) => {
          const row = bulbs.filter((b) => b.row === r);
          if (row.length < 2) return null;
          const d = row.map((b, k) => (k === 0 ? `M${b.x} ${b.y}` : `Q${(row[k - 1].x + b.x) / 2} ${b.y + 12} ${b.x} ${b.y}`)).join(' ');
          return <path key={r} d={d} className="lights-wire" />;
        })}
        {/* The star */}
        <path
          d="M150 8 L156 24 L173 25 L160 35 L164 52 L150 43 L136 52 L140 35 L127 25 L144 24 Z"
          className={done ? 'lights-star is-lit' : 'lights-star'}
        />
        {bulbs.map((b, k) => (
          <g key={k} className={on[k] ? 'lights-bulb is-on' : 'lights-bulb'} onClick={() => tap(k)} role="button" aria-label={`Bulb ${k + 1}, ${on[k] ? 'on' : 'off'}`}>
            <circle cx={b.x} cy={b.y} r="20" fill="transparent" />
            {on[k] && <circle cx={b.x} cy={b.y} r="19" fill="url(#lights-glow)" style={{ color: b.color }} className="lights-halo" />}
            <rect x={b.x - 3.5} y={b.y - 12} width="7" height="5" rx="1" fill="#3a3a3a" />
            <ellipse cx={b.x} cy={b.y} rx="7" ry="9" fill={on[k] ? b.color : '#2c3330'} stroke={on[k] ? '#fff8' : '#0006'} strokeWidth="1" />
            <ellipse cx={b.x - 2.2} cy={b.y - 3} rx="1.8" ry="2.8" fill={on[k] ? '#fffc' : '#ffffff22'} />
          </g>
        ))}
      </svg>
      {!done && (
        <div className="game-row">
          <span className="lights-moves">{moves} {moves === 1 ? 'tap' : 'taps'}</span>
          <button
            type="button"
            className="game-secondary"
            onClick={() => {
              setOn(start);
              setMoves(0);
            }}
            disabled={moves === 0}
          >
            Start over
          </button>
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
