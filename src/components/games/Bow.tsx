import { useEffect, useRef, useState } from 'react';
import { BOW_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap, playTink } from '../../lib/sound';

const CX = 160;
const CY = 104;
const WRAPS = 6;
const GROW = 62; // loop growth while holding, px per second
/** How close a loop must match its partner (px), and the scissor angle window (degrees), by difficulty. */
const TOL: Record<number, { loop: number; cut: number }> = { 1: { loop: 10, cut: 13 }, 2: { loop: 6, cut: 8 }, 3: { loop: 3.5, cut: 5 } };

type Step = { kind: 'loop'; side: -1 | 1; tier: 0 | 1 } | { kind: 'wrap' } | { kind: 'cut'; side: -1 | 1 };

/** A loop of ribbon from the knot, out to one side. */
const loopPath = (side: -1 | 1, len: number, tier: number) => {
  const h = tier === 0 ? 0.58 : 0.5;
  const lift = tier === 0 ? 0 : -6;
  const x = CX + side * len;
  return `M${CX} ${CY + lift} C${CX + side * len * 0.35} ${CY - len * h + lift} ${x} ${CY - len * 0.55 + lift} ${x} ${CY + lift} C${x} ${CY + len * 0.55 + lift} ${CX + side * len * 0.35} ${CY + len * h + lift} ${CX} ${CY + lift} Z`;
};

/**
 * The jute bow: tie a burlap bow for the top of the tree, step by step. Hold to pull each
 * loop to size (matching its partner), tap to wrap the twine round the middle, then time
 * the scissors for neat V-cut tails.
 */
export default function Bow({ day, content, solved }: GameProps) {
  const cfg = content.bow ?? {};
  const tol = TOL[cfg.difficulty ?? 2] ?? TOL[2];
  const four = (cfg.loops ?? 4) >= 4;
  const message = cfg.message?.trim() || '';
  const steps: Step[] = [
    { kind: 'loop', side: -1, tier: 0 },
    { kind: 'loop', side: 1, tier: 0 },
    ...(four ? ([{ kind: 'loop', side: -1, tier: 1 }, { kind: 'loop', side: 1, tier: 1 }] as Step[]) : []),
    { kind: 'wrap' },
    { kind: 'cut', side: -1 },
    { kind: 'cut', side: 1 },
  ];

  const { error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;
  const [step, setStep] = useState(solved ? steps.length : 0);
  const [loops, setLoops] = useState<number[][]>(() => (solved ? [[70, 70], four ? [40, 40] : [0, 0]] : [[0, 0], [0, 0]])); // [tier][side 0=left,1=right]
  const [pulling, setPulling] = useState(0);
  const [wraps, setWraps] = useState(solved ? WRAPS : 0);
  const [cuts, setCuts] = useState<[boolean, boolean]>(solved ? [true, true] : [false, false]);
  const [tails, setTails] = useState<[number, number]>([62, 62]);
  const [angle, setAngle] = useState(0);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const holding = useRef<number | null>(null);
  const cur = steps[step];
  const done = step >= steps.length;

  // Loops: hold to pull the ribbon out.
  useEffect(() => {
    if (holding.current === null) return;
    let raf = 0;
    const tick = () => {
      if (holding.current === null) return;
      setPulling(Math.min(130, ((Date.now() - holding.current) / 1000) * GROW));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });

  // Scissors swing back and forth over the tail.
  useEffect(() => {
    if (cur?.kind !== 'cut') return;
    const start = Date.now();
    const id = window.setInterval(() => setAngle(Math.sin((Date.now() - start) / 420) * 70), 30);
    return () => window.clearInterval(id);
  }, [cur?.kind, step]);

  const target = (tier: number, side: -1 | 1): [number, number] => {
    if (side === 1) {
      const partner = loops[tier][0];
      return [partner - tol.loop, partner + tol.loop];
    }
    return tier === 0 ? [58, 86] : [32, 48];
  };

  const holdStart = () => {
    if (cur?.kind !== 'loop') return;
    setNote(null);
    holding.current = Date.now();
    setPulling(0.01);
  };
  const holdEnd = () => {
    if (cur?.kind !== 'loop' || holding.current === null) return;
    const len = ((Date.now() - holding.current) / 1000) * GROW;
    holding.current = null;
    setPulling(0);
    const [lo, hi] = target(cur.tier, cur.side);
    if (len >= lo && len <= hi) {
      playClick();
      setLoops((l) => l.map((t, k) => (k === cur.tier ? (cur.side === -1 ? [len, t[1]] : [t[0], len]) : t)));
      setNote({ ok: true, text: cur.side === 1 ? 'A perfect match!' : 'Nice loop!' });
      setStep(step + 1);
    } else {
      playSnap();
      setMistakes((m) => m + 1);
      setNote({ ok: false, text: len < lo ? 'Too small, it flopped. Pull a bit longer!' : cur.side === 1 ? 'Too big for its partner. Try again!' : 'Too big, the ribbon slipped. Try again!' });
    }
  };

  const wrap = () => {
    if (cur?.kind !== 'wrap') return;
    const n = wraps + 1;
    setWraps(n);
    playTink(1 + n * 0.08, 0.05);
    if (n >= WRAPS) {
      setNote({ ok: true, text: 'Tied tight!' });
      setStep(step + 1);
    }
  };

  const cut = () => {
    if (cur?.kind !== 'cut') return;
    const i = cur.side === -1 ? 0 : 1;
    const want = cur.side === -1 ? -45 : 45;
    if (Math.abs(angle - want) <= tol.cut) {
      playSnap();
      const next: [boolean, boolean] = [...cuts] as [boolean, boolean];
      next[i] = true;
      setCuts(next);
      setNote({ ok: true, text: 'Snip! A neat V.' });
      if (step + 1 >= steps.length) {
        setStep(step + 1);
        window.setTimeout(playChime, 300);
        void runRef.current(BOW_DONE);
      } else setStep(step + 1);
    } else {
      playClick();
      setMistakes((m) => m + 1);
      setTails((t) => (i === 0 ? [Math.max(40, t[0] - 5), t[1]] : [t[0], Math.max(40, t[1] - 5)]));
      setNote({ ok: false, text: 'Wonky cut! Snip again when the scissors line up with the mark.' });
    }
  };

  const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
  const help = done
    ? `Your bow is on the tree! ${'⭐'.repeat(stars)}`
    : cur.kind === 'loop'
      ? cur.side === -1
        ? `Loop ${cur.tier === 0 ? 1 : 3}: hold to pull the ribbon, let go inside the dotted zone`
        : `Loop ${cur.tier === 0 ? 2 : 4}: match the loop on the left`
      : cur.kind === 'wrap'
        ? `Tap to wrap the twine round the middle · ${wraps}/${WRAPS}`
        : `Snip the ${cur.side === -1 ? 'left' : 'right'} tail: tap when the scissors line up with the mark`;

  // Ghost guide for the loop being made.
  const guide = cur?.kind === 'loop' ? target(cur.tier, cur.side) : null;
  const tailEnd = (side: -1 | 1, len: number, isCut: boolean) => {
    const x0 = CX + side * 6;
    const x1 = CX + side * 26;
    const y = CY + 10 + len;
    return isCut
      ? `M${x0 - 6} ${CY + 8} L${x0 + 6} ${CY + 8} L${x1 + 8} ${y} L${x1} ${y - 9} L${x1 - 8} ${y} Z`
      : `M${x0 - 6} ${CY + 8} L${x0 + 6} ${CY + 8} L${x1 + 8} ${y} L${x1 - 8} ${y} Z`;
  };

  return (
    <div className="game bow">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">{help}</p>
      <svg viewBox="0 0 320 250" className={done ? 'bow-svg is-done' : 'bow-svg'} onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd}>
        <defs>
          <pattern id="jute" width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#c9a46a" />
            <path d="M0 1.5 H6 M0 4.5 H6" stroke="#a9874f" strokeWidth="1" />
            <path d="M1.5 0 V6 M4.5 0 V6" stroke="#d8b67f" strokeWidth="0.8" />
          </pattern>
          <radialGradient id="bow-bg">
            <stop offset="0" stopColor="#faf3e6" />
            <stop offset="1" stopColor="#ead9bd" />
          </radialGradient>
        </defs>
        <rect width="320" height="250" fill={done ? '#16243a' : 'url(#bow-bg)'} />

        <g className={done ? 'bow-on-tree' : ''}>
          {done && (
            <g>
              {/* The tree the bow goes on */}
              <path d="M160 70 L230 150 H200 L250 210 H70 L120 150 H90 Z" fill="#2f6b3f" transform="translate(0 30)" />
              <rect x="152" y="240" width="16" height="12" fill="#6b4423" />
              {[[130, 190], [190, 180], [160, 215], [110, 225], [215, 228], [150, 160]].map(([x, y]) => (
                <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={['#e05a6d', '#ffd34d', '#6bc4ff'][(x + y) % 3]} className="market-bulb" />
              ))}
            </g>
          )}
          <g transform={done ? 'translate(80 18) scale(0.5)' : `translate(${CX} ${CY}) scale(1.35) translate(${-CX} ${-CY + 6})`}>
            {/* Tails */}
            {([-1, 1] as const).map((side, i) =>
              step >= (four ? 4 : 2) || done ? <path key={side} d={tailEnd(side, tails[i], cuts[i])} fill="url(#jute)" stroke="#8d6c3c" strokeWidth="1" /> : null,
            )}
            {/* Ghost zone for the loop being pulled */}
            {guide && cur?.kind === 'loop' && (
              <g className="bow-guide">
                <path d={loopPath(cur.side, guide[0], cur.tier)} />
                <path d={loopPath(cur.side, guide[1], cur.tier)} />
              </g>
            )}
            {/* Finished loops (big pair, then the small pair on top) */}
            {[0, 1].map((tier) =>
              ([-1, 1] as const).map((side, s) =>
                loops[tier][s] > 0 ? <path key={`${tier}${side}`} d={loopPath(side, loops[tier][s], tier)} fill="url(#jute)" stroke="#8d6c3c" strokeWidth="1.2" className="bow-loop" /> : null,
              ),
            )}
            {/* The loop being pulled right now */}
            {cur?.kind === 'loop' && pulling > 0 && (
              <path d={loopPath(cur.side, pulling, cur.tier)} fill="url(#jute)" stroke="#8d6c3c" strokeWidth="1.2" opacity="0.92" />
            )}
            {/* The knot, wrapped in twine */}
            <rect x={CX - 9} y={CY - 13} width="18" height="24" rx="5" fill="url(#jute)" stroke="#8d6c3c" />
            {Array.from({ length: wraps }, (_, i) => (
              <path key={i} d={`M${CX - 10} ${CY - 10 + i * 3.6} Q${CX} ${CY - 7 + i * 3.6} ${CX + 10} ${CY - 10 + i * 3.6}`} stroke="#6e5530" strokeWidth="1.6" fill="none" />
            ))}
            {/* Scissors and the angle mark for the tail being cut */}
            {cur?.kind === 'cut' && (
              <g transform={`translate(${CX + cur.side * 26} ${CY + 10 + tails[cur.side === -1 ? 0 : 1]})`}>
                <line x1="0" y1="0" x2={Math.sin((cur.side * 45 * Math.PI) / 180) * 40} y2={-Math.cos((45 * Math.PI) / 180) * 40} stroke="#2e8b57" strokeWidth="2" strokeDasharray="4 3" />
                <g transform={`rotate(${angle})`}>
                  <line x1="0" y1="10" x2="0" y2="-46" stroke="#6b6f75" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="-5" cy="16" r="5" fill="none" stroke="#c0392b" strokeWidth="2.4" />
                  <circle cx="5" cy="16" r="5" fill="none" stroke="#c0392b" strokeWidth="2.4" />
                </g>
              </g>
            )}
          </g>
          {done && message && (
            <g className="bow-tag">
              <line x1="166" y1="70" x2="196" y2="92" stroke="#8d6c3c" />
              <rect x="186" y="88" width="98" height="26" rx="4" fill="#f3e3c0" stroke="#b08a52" />
              <circle cx="192" cy="101" r="2" fill="#16243a" />
              <text x="240" y="105" textAnchor="middle">{message}</text>
            </g>
          )}
        </g>
      </svg>

      {note && !done && <p className={note.ok ? 'form-info' : 'form-error'}>{note.text}</p>}
      {!done && cur.kind === 'loop' && (
        <button
          type="button"
          className="game-primary bow-hold"
          onPointerDown={(e) => (e.stopPropagation(), holdStart())}
          onPointerUp={(e) => (e.stopPropagation(), holdEnd())}
          onPointerLeave={holdEnd}
          onContextMenu={(e) => e.preventDefault()}
        >
          ✋ Hold to pull the ribbon
        </button>
      )}
      {!done && cur.kind === 'wrap' && (
        <button type="button" className="game-primary" onClick={wrap}>
          🧵 Wrap
        </button>
      )}
      {!done && cur.kind === 'cut' && (
        <button type="button" className="game-primary" onClick={cut}>
          ✂️ Snip!
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
