import { useEffect, useRef, useState } from 'react';
import { BOW_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap, playTink } from '../../lib/sound';
import { BowDefs, CraftTable, LivingRoom, Scissors } from './bowArt';

const CX = 160;
const CY = 104;
const WRAPS = 6;
const BOWS = 1; // bows to make for the tree
const GROW = 85; // loop growth while holding, px per second
/** By difficulty: the zone for the first loop (px), how close the second must match it (px),
 *  the scissor angle window (degrees), how fast the scissors swing, and mistakes allowed. */
const LEVELS: Record<number, { zone: [number, number]; loop: number; cut: number; swing: number; mistakes: number }> = {
  1: { zone: [60, 84], loop: 7, cut: 9, swing: 360, mistakes: 4 },
  2: { zone: [65, 79], loop: 4.5, cut: 6, swing: 290, mistakes: 3 },
  3: { zone: [68, 75], loop: 3, cut: 4, swing: 230, mistakes: 2 },
};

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
  const tol = LEVELS[cfg.difficulty ?? 2] ?? LEVELS[2];
  const message = cfg.message?.trim() || '';
  const steps: Step[] = [
    { kind: 'loop', side: -1, tier: 0 },
    { kind: 'loop', side: 1, tier: 0 },
    { kind: 'wrap' },
    { kind: 'cut', side: -1 },
    { kind: 'cut', side: 1 },
  ];

  const { error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;
  const [step, setStep] = useState(solved ? steps.length : 0);
  const [loops, setLoops] = useState<number[][]>(() => (solved ? [[72, 72], [0, 0]] : [[0, 0], [0, 0]])); // [tier][side 0=left,1=right]
  const [pulling, setPulling] = useState(0);
  const [wraps, setWraps] = useState(solved ? WRAPS : 0);
  const [cuts, setCuts] = useState<[boolean, boolean]>(solved ? [true, true] : [false, false]);
  const [tails, setTails] = useState<[number, number]>([62, 62]);
  const [angle, setAngle] = useState(0);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [failed, setFailed] = useState(false);
  /** The bows already finished (shown on the table, then on the tree). */
  const [made, setMade] = useState<BowShape[]>(() => (solved ? Array.from({ length: BOWS }, () => DONE_BOW) : []));
  const bowNo = Math.min(BOWS - 1, made.length);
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
    const id = window.setInterval(() => setAngle(Math.sin((Date.now() - start) / tol.swing) * 70), 30);
    return () => window.clearInterval(id);
  }, [cur?.kind, step, tol.swing]);

  const target = (tier: number, side: -1 | 1): [number, number] => {
    if (side === 1) {
      const partner = loops[tier][0];
      return [partner - tol.loop, partner + tol.loop];
    }
    return tier === 0 ? tol.zone : [32, 48];
  };

  /** Counts a mistake; too many and the ribbon is ruined (a wrong try). Returns true if so. */
  const miss = () => {
    const m = mistakes + 1;
    setMistakes(m);
    setTotalMistakes((t) => t + 1);
    if (m > tol.mistakes) {
      setFailed(true);
      setNote({ ok: false, text: 'The ribbon is all frayed and crumpled… start a new one!' });
      void runRef.current('bow frayed'); // counts as a wrong try
      return true;
    }
    return false;
  };
  /** Start the next bow (or this one again after a ruined ribbon). */
  const restart = () => {
    setStep(0);
    setPulling(0);
    setLoops([[0, 0], [0, 0]]);
    setWraps(0);
    setCuts([false, false]);
    setTails([62, 62]);
    setMistakes(0);
    setFailed(false);
    setNote(null);
  };

  const holdStart = () => {
    if (cur?.kind !== 'loop' || failed) return;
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
      if (miss()) return;
      setNote({ ok: false, text: len < lo ? 'Too small, it flopped. Pull a bit longer!' : cur.side === 1 ? 'Too big for its partner. Try again!' : 'Too big, the ribbon slipped. Try again!' });
    }
  };

  const wrap = () => {
    if (cur?.kind !== 'wrap' || failed) return;
    const n = wraps + 1;
    setWraps(n);
    playTink(1 + n * 0.08, 0.05);
    if (n >= WRAPS) {
      setNote({ ok: true, text: 'Tied tight!' });
      setStep(step + 1);
    }
  };

  const cut = () => {
    if (cur?.kind !== 'cut' || failed) return;
    const i = cur.side === -1 ? 0 : 1;
    const want = cur.side === -1 ? -45 : 45;
    if (Math.abs(angle - want) <= tol.cut) {
      playSnap();
      const next: [boolean, boolean] = [...cuts] as [boolean, boolean];
      next[i] = true;
      setCuts(next);
      setNote({ ok: true, text: 'Snip! A neat V.' });
      if (step + 1 >= steps.length) {
        const shape: BowShape = { loops: [loops[0][0], loops[0][1]], tails: [...tails] as [number, number] };
        const all = [...made, shape];
        setMade(all);
        if (all.length >= BOWS) {
          setStep(step + 1);
          window.setTimeout(playChime, 300);
          void runRef.current(BOW_DONE);
        } else {
          playChime();
          restart();
          setNote({ ok: true, text: `Bow ${all.length} done! 🎀 Now bow ${all.length + 1} of ${BOWS}.` });
        }
      } else setStep(step + 1);
    } else {
      playClick();
      if (miss()) return;
      setTails((t) => (i === 0 ? [Math.max(40, t[0] - 5), t[1]] : [t[0], Math.max(40, t[1] - 5)]));
      setNote({ ok: false, text: 'Wonky cut! Snip again when the scissors line up with the mark.' });
    }
  };

  const stars = totalMistakes === 0 ? 3 : totalMistakes <= BOWS ? 2 : 1;
  const left = tol.mistakes - mistakes;
  const help = done
    ? `${BOWS > 1 ? 'All the bows are' : 'Your bow is'} on the tree! ${'⭐'.repeat(stars)}`
    : cur.kind === 'loop'
      ? cur.side === -1
        ? 'Left loop: hold to pull the ribbon, let go inside the dotted zone'
        : 'Right loop: make it exactly as big as the left one'
      : cur.kind === 'wrap'
        ? `Tap to wrap the twine round the middle · ${wraps}/${WRAPS}`
        : `Snip the ${cur.side === -1 ? 'left' : 'right'} tail: tap when the scissors line up with the mark`;

  const which = BOWS > 1 ? `Bow ${bowNo + 1} of ${BOWS} · ` : '';
  const helpLine = done ? help : failed ? `${which}Too many mistakes this time` : `${which}${help} · ${left} mistake${left === 1 ? '' : 's'} left`;

  // Ghost guide for the loop being made.
  const guide = cur?.kind === 'loop' ? target(cur.tier, cur.side) : null;


  return (
    <div className="game bow">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">{helpLine}</p>
      <svg viewBox="0 0 320 250" className={done ? 'bow-svg is-done' : 'bow-svg'} onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd}>
        <BowDefs />
        {done ? <LivingRoom /> : <CraftTable />}

        <g className={done ? 'bow-on-tree' : ''}>
          {/* Finished bows: waiting on the table, or on the tree at the end */}
          {made.map((b, i) => (
            <g key={i} transform={done ? TREE_SPOTS[i] : `translate(${84 + i * 42} -2) scale(0.24)`} className={done ? '' : 'bow-mini'}>
              <FinishedBow shape={b} />
            </g>
          ))}
          {!done && (
          <g transform={`translate(${CX} ${CY}) scale(1.35) translate(${-CX} ${-CY + 6})`}>
            {(step >= 2 || done) && <BowTails tails={tails} cuts={cuts} />}
            {/* Ghost zone for the loop being pulled */}
            {guide && cur?.kind === 'loop' && (
              <g className="bow-guide">
                <path d={loopPath(cur.side, guide[0], cur.tier)} />
                <path d={loopPath(cur.side, guide[1], cur.tier)} />
              </g>
            )}
            {([-1, 1] as const).map((side, i) => (loops[0][i] > 0 ? <JuteLoop key={side} side={side} len={loops[0][i]} tier={0} className="bow-loop" /> : null))}
            {/* The loop being pulled right now */}
            {cur?.kind === 'loop' && pulling > 0 && (
              <JuteLoop side={cur.side} len={pulling} tier={cur.tier} opacity={0.94} />
            )}
            <BowKnot wraps={wraps} />
            {/* Scissors and the angle mark for the tail being cut */}
            {cur?.kind === 'cut' && (
              <g transform={`translate(${CX + cur.side * 26} ${CY + 10 + tails[cur.side === -1 ? 0 : 1]})`}>
                <line x1="0" y1="0" x2={Math.sin((cur.side * 45 * Math.PI) / 180) * 44} y2={-Math.cos((45 * Math.PI) / 180) * 44} stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
                <line x1="0" y1="0" x2={Math.sin((cur.side * 45 * Math.PI) / 180) * 44} y2={-Math.cos((45 * Math.PI) / 180) * 44} stroke="#2e8b57" strokeWidth="2" strokeDasharray="4 3" />
                <circle cx={Math.sin((cur.side * 45 * Math.PI) / 180) * 44} cy={-Math.cos((45 * Math.PI) / 180) * 44} r="3" fill="#2e8b57" />
                <g transform={`rotate(${angle})`}>
                  <Scissors />
                </g>
              </g>
            )}
          </g>
          )}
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
      {failed && (
        <button type="button" className="game-primary" onClick={restart}>
          🎀 Start a new ribbon
        </button>
      )}
      {!done && !failed && cur.kind === 'loop' && (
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
      {!done && !failed && cur.kind === 'wrap' && (
        <button type="button" className="game-primary" onClick={wrap}>
          🧵 Wrap
        </button>
      )}
      {!done && !failed && cur.kind === 'cut' && (
        <button type="button" className="game-primary" onClick={cut}>
          ✂️ Snip!
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

interface BowShape {
  loops: [number, number];
  tails: [number, number];
}
const DONE_BOW: BowShape = { loops: [72, 72], tails: [62, 62] };
/** Where the three finished bows go on the tree (top, then two on the branches). */
const TREE_SPOTS = ['translate(80 18) scale(0.5)', 'translate(83 92) scale(0.3)', 'translate(141 122) scale(0.3)'];

/** A finished bow: tails, two loops and the wrapped knot. */
function FinishedBow({ shape }: { shape: BowShape }) {
  return (
    <g>
      <BowTails tails={shape.tails} cuts={[true, true]} />
      <JuteLoop side={-1} len={shape.loops[0]} tier={0} />
      <JuteLoop side={1} len={shape.loops[1]} tier={0} />
      <BowKnot wraps={WRAPS} />
    </g>
  );
}

function BowTails({ tails, cuts }: { tails: [number, number]; cuts: [boolean, boolean] }) {
  const tailEnd = (side: -1 | 1, len: number, isCut: boolean) => {
    const x0 = CX + side * 6;
    const x1 = CX + side * 26;
    const y = CY + 10 + len;
    return isCut
      ? `M${x0 - 6} ${CY + 8} L${x0 + 6} ${CY + 8} L${x1 + 8} ${y} L${x1} ${y - 9} L${x1 - 8} ${y} Z`
      : `M${x0 - 6} ${CY + 8} L${x0 + 6} ${CY + 8} L${x1 + 8} ${y} L${x1 - 8} ${y} Z`;
  };
  return (
    <>
      {([-1, 1] as const).map((side, i) => (
        <g key={side}>
          <path d={tailEnd(side, tails[i], cuts[i])} fill="url(#jute)" stroke="#8d6c3c" strokeWidth="1.2" strokeDasharray="2 0.8" />
          <path d={tailEnd(side, tails[i], cuts[i])} fill="url(#jute-shade)" />
          <path d={`M${CX + side * 4} ${CY + 10} L${CX + side * 22} ${CY + 6 + tails[i]}`} stroke="#8d6c3c" strokeWidth="0.8" opacity="0.45" />
          {[-6, -2, 3, 7].map((dx, k) => (
            <line
              key={k}
              x1={CX + side * 26 + dx}
              y1={CY + 10 + tails[i] - (cuts[i] && Math.abs(dx) < 4 ? 8 : 1)}
              x2={CX + side * 26 + dx + (k % 2 ? 1 : -1)}
              y2={CY + 13 + tails[i] - (cuts[i] && Math.abs(dx) < 4 ? 8 : 1)}
              stroke="#a07a44"
              strokeWidth="0.7"
            />
          ))}
        </g>
      ))}
    </>
  );
}

function BowKnot({ wraps }: { wraps: number }) {
  return (
    <>
      <rect x={CX - 9} y={CY - 13} width="18" height="24" rx="5" fill="url(#jute)" stroke="#8d6c3c" />
      <rect x={CX - 9} y={CY - 13} width="18" height="24" rx="5" fill="url(#jute-shade)" />
      {Array.from({ length: wraps }, (_, i) => {
        const d = `M${CX - 10.5} ${CY - 10 + i * 3.6} Q${CX} ${CY - 6.6 + i * 3.6} ${CX + 10.5} ${CY - 10 + i * 3.6}`;
        return (
          <g key={i}>
            <path d={d} stroke="#5e4522" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d={d} stroke="#b8945c" strokeWidth="1" fill="none" strokeDasharray="1.4 1.4" />
          </g>
        );
      })}
    </>
  );
}

/** A burlap loop: a flat folded ribbon, gathered (darker, with fold lines) at the knot. */
function JuteLoop({ side, len, tier, className, opacity }: { side: -1 | 1; len: number; tier: number; className?: string; opacity?: number }) {
  const d = loopPath(side, len, tier);
  const lift = tier === 0 ? 0 : -6;
  const y = CY + lift;
  const x = (f: number) => CX + side * len * f;
  return (
    <g className={className} opacity={opacity}>
      <path d={d} fill="url(#jute)" />
      <path d={d} fill={side === -1 ? 'url(#jute-fold-l)' : 'url(#jute-fold-r)'} />
      {/* Fold lines fanning out from the knot */}
      <path
        d={`M${x(0.08)} ${y - 3} Q${x(0.4)} ${y - len * 0.22} ${x(0.78)} ${y - len * 0.2} M${x(0.08)} ${y} Q${x(0.45)} ${y - len * 0.02} ${x(0.85)} ${y + len * 0.02} M${x(0.08)} ${y + 3} Q${x(0.4)} ${y + len * 0.22} ${x(0.76)} ${y + len * 0.22}`}
        fill="none"
        stroke="#7a5a2e"
        strokeWidth="1"
        opacity="0.45"
      />
      {/* Light catching the top edge */}
      <path
        d={`M${x(0.12)} ${y - len * 0.08} C${x(0.38)} ${y - len * 0.5} ${x(0.9)} ${y - len * 0.47} ${x(0.94)} ${y - len * 0.08}`}
        fill="none"
        stroke="#f2d79e"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path d={d} fill="none" stroke="#8d6c3c" strokeWidth="1.3" strokeDasharray="2.2 0.9" />
    </g>
  );
}
