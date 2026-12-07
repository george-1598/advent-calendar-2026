import { useEffect, useRef, useState } from 'react';
import { ORANGES_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { HOOKS, OrnamentDefs, TreeScene } from './ornamentsArt';
import { playChime, playClick, playSnap, playTink } from '../../lib/sound';

const W = 360;
const H = 240;
const SLICES = 6;
const PATS = 3; // taps per slice on the paper towels
/** Knife sweep (px/s), good thickness (px, ≈ 5–7 mm), oven flip window (s), mistakes allowed. */
const LEVELS: Record<number, { speed: number; zone: [number, number]; flip: number; mistakes: number }> = {
  1: { speed: 22, zone: [7, 14], flip: 3.2, mistakes: 4 },
  2: { speed: 30, zone: [8, 13], flip: 2.4, mistakes: 3 },
  3: { speed: 40, zone: [9, 12], flip: 1.7, mistakes: 2 },
};
const ORANGE = { x0: 118, x1: 242, cy: 100, ry: 62 };
const KNIFE_MAX = 22; // the knife sweeps 2..KNIFE_MAX px past the last cut
const TEMP_OK: [number, number] = [80, 110];
const BAKE = 24; // seconds for "3 hours" in the oven
const FLIPS = [1 / 3, 2 / 3];

type Phase = 'ready' | 'slice' | 'towel' | 'temp' | 'bake' | 'won' | 'failed';

/** A cross-section of an orange slice. `dry` 0..1 darkens and shrinks it a little. */
function OrangeSlice({ x, y, r, dry = 0, wet = 0 }: { x: number; y: number; r: number; dry?: number; wet?: number }) {
  const flesh = dry > 0 ? mix('#ffa62b', '#c8611a', dry) : '#ffa62b';
  const rind = dry > 0 ? mix('#f27b12', '#9a3f0c', dry) : '#f27b12';
  const rr = r * (1 - dry * 0.08);
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={rr} fill={rind} />
      <circle r={rr * 0.86} fill="#fff1d6" opacity={1 - dry * 0.4} />
      {Array.from({ length: 10 }, (_, i) => {
        const a0 = (i / 10) * Math.PI * 2 + 0.05;
        const a1 = ((i + 1) / 10) * Math.PI * 2 - 0.05;
        const R = rr * 0.8;
        return (
          <path
            key={i}
            d={`M${Math.cos(a0) * rr * 0.1} ${Math.sin(a0) * rr * 0.1} L${Math.cos(a0) * R} ${Math.sin(a0) * R} A${R} ${R} 0 0 1 ${Math.cos(a1) * R} ${Math.sin(a1) * R} Z`}
            fill={flesh}
            opacity={0.95 - dry * 0.15}
          />
        );
      })}
      <circle r={rr * 0.1} fill="#fff1d6" />
      {wet > 0 &&
        [[-0.4, -0.2], [0.3, 0.35], [0.15, -0.45], [-0.2, 0.45]].slice(0, wet + 1).map(([dx, dy], i) => (
          <ellipse key={i} cx={dx * rr} cy={dy * rr} rx={rr * 0.12} ry={rr * 0.08} fill="#fff" opacity="0.75" />
        ))}
    </g>
  );
}

function rndDot(n: number) {
  const x = Math.sin(n * 91.7 + 13.3) * 4375.85;
  return x - Math.floor(x);
}

function mix(a: string, b: string, t: number) {
  const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  const c = [1, 3, 5].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Dried orange slices for the tree: slice them evenly, blot them on paper towels, then let
 * them dry slowly in a low oven (flipping them on time). They end up hanging on the tree.
 */
export default function Oranges({ day, content, solved }: GameProps) {
  const cfg = content.oranges ?? {};
  const level = LEVELS[cfg.difficulty ?? 2] ?? LEVELS[2];
  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;

  const [phase, setPhase] = useState<Phase>(solved ? 'won' : 'ready');
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  // Slicing
  const [cutX, setCutX] = useState(ORANGE.x0 + 12);
  const [cuts, setCuts] = useState<{ x: number; ok: boolean }[]>([]);
  const [good, setGood] = useState(0);
  // Towels
  const [pats, setPats] = useState<number[]>(() => Array(SLICES).fill(0));
  // Oven
  const [temp, setTemp] = useState(180);
  const [flipped, setFlipped] = useState<boolean[]>(FLIPS.map(() => false));
  const [missed, setMissed] = useState<boolean[]>(FLIPS.map(() => false));
  const [, setFrame] = useState(0);
  const t0 = useRef(0);
  const now = useRef(0);

  const running = phase === 'slice' || phase === 'bake';
  useEffect(() => {
    if (!running) return;
    t0.current = performance.now();
    let raf = 0;
    const tick = () => {
      now.current = (performance.now() - t0.current) / 1000;
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Restart the clock for each phase (and after each cut while slicing).
  }, [running, phase, cutX]);

  const miss = (text: string) => {
    playSnap();
    setMsg(text);
    const n = mistakes + 1;
    setMistakes(n);
    if (n > level.mistakes) {
      setPhase('failed');
      void runRef.current('oranges burnt'); // counts as a wrong try
    }
  };

  // Knife position: ping-pongs between 2 and KNIFE_MAX px past the last cut.
  const span = KNIFE_MAX - 2;
  const travel = (now.current * level.speed) % (span * 2);
  const knifeOff = 2 + (travel < span ? travel : span * 2 - travel);
  const knifeX = cutX + knifeOff;

  const cut = () => {
    if (phase !== 'slice') return;
    const th = knifeOff;
    const ok = th >= level.zone[0] && th <= level.zone[1];
    const nx = cutX + th;
    setCuts((c) => [...c, { x: nx, ok }]);
    if (ok) {
      playClick();
      setMsg(null);
      const g = good + 1;
      setGood(g);
      if (g >= SLICES) {
        window.setTimeout(() => setPhase('towel'), 500);
        playTink(1.3);
      }
    } else miss(th < level.zone[0] ? 'Too thin, that one would burn.' : 'Too thick, it would never dry.');
    // A fresh orange when this one runs out.
    if (nx > ORANGE.x1 - 16) {
      setCutX(ORANGE.x0 + 12);
      setCuts([]);
    } else setCutX(nx);
  };

  const pat = (i: number) => {
    if (phase !== 'towel' || pats[i] >= PATS) return;
    const next = pats.map((p, k) => (k === i ? p + 1 : p));
    setPats(next);
    playTink(0.7 + next[i] * 0.15, 0.04);
    if (next.every((p) => p >= PATS)) window.setTimeout(() => setPhase('temp'), 450);
  };

  const startOven = () => {
    if (temp < TEMP_OK[0]) return miss(`At ${temp} °C they’d never dry. Go a bit warmer.`);
    if (temp > TEMP_OK[1]) return miss(`At ${temp} °C they’d burn! Low and slow…`);
    setMsg(null);
    playClick();
    setPhase('bake');
  };

  // Oven: flip windows and the end of baking.
  const bakeT = phase === 'bake' ? Math.min(1, now.current / BAKE) : phase === 'won' ? 1 : 0;
  const winIdx = FLIPS.findIndex((f, i) => !flipped[i] && !missed[i] && bakeT >= f && bakeT < f + level.flip / BAKE);
  useEffect(() => {
    if (phase !== 'bake') return;
    FLIPS.forEach((f, i) => {
      if (!flipped[i] && !missed[i] && bakeT >= f + level.flip / BAKE) {
        setMissed((m) => m.map((x, k) => (k === i ? true : x)));
        miss('Too late, they stuck to the paper!');
      }
    });
    if (bakeT >= 1) {
      setPhase('won');
      playChime();
      void runRef.current(ORANGES_DONE);
    }
  });
  useEffect(() => {
    if (winIdx >= 0) playTink(1.6, 0.07);
  }, [winIdx]);

  const flip = () => {
    if (phase !== 'bake') return;
    if (winIdx < 0) return miss('Not yet! Wait for the timer to ding.');
    setFlipped((f) => f.map((x, k) => (k === winIdx ? true : x)));
    playClick();
    setMsg(null);
  };

  const restart = () => {
    setPhase('slice');
    setMistakes(0);
    setMsg(null);
    setCutX(ORANGE.x0 + 12);
    setCuts([]);
    setGood(0);
    setPats(Array(SLICES).fill(0));
    setTemp(180);
    setFlipped(FLIPS.map(() => false));
    setMissed(FLIPS.map(() => false));
  };

  const left = Math.max(0, level.mistakes - mistakes);
  const help =
    phase === 'ready'
      ? 'Slice the oranges evenly, blot them dry, then let them dry slowly in the oven.'
      : phase === 'slice'
        ? `Tap “Cut” when the knife is in the green: thin, even slices (${good}/${SLICES})`
        : phase === 'towel'
          ? 'Lay them on paper towels and pat each slice dry (tap them).'
          : phase === 'temp'
            ? 'Set the oven: oranges need a low temperature to dry, not to cook.'
            : phase === 'bake'
              ? winIdx >= 0
                ? '🔔 Ding! Flip them now!'
                : `Drying… ${Math.floor(bakeT * 180)} min. Flip them when the timer dings.`
              : phase === 'won'
                ? 'Dried, golden and on the tree! 🍊🎄'
                : 'Oh no, this batch is ruined. Try again!';

  return (
    <div className="game oranges">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {help}
        {phase !== 'ready' && phase !== 'won' && phase !== 'failed' && ` · ${left} mistake${left === 1 ? '' : 's'} left`}
      </p>

      {phase === 'won' ? (
        <svg viewBox="0 0 300 300" className="oranges-svg" role="img" aria-label="Dried orange slices on the tree">
          <OrnamentDefs id="o" />
          <TreeScene id="o" />
          {[1, 3, 4, 6, 8, 9, 11].map((h, i) => {
            const [x, y] = HOOKS[h];
            return (
              <g key={h} className="oranges-hang" style={{ animationDelay: `${i * 0.12}s` }}>
                <line x1={x} y1={y - 8} x2={x} y2={y} stroke="#b8925a" strokeWidth="0.9" />
                <path d={`M${x - 4} ${y - 9} q4 -4 8 0`} stroke="#b8925a" strokeWidth="0.9" fill="none" />
                <OrangeSlice x={x} y={y + 9} r={10} dry={0.75} />
              </g>
            );
          })}
        </svg>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="oranges-svg" role="img" aria-label="Kitchen counter">
          <defs>
            <linearGradient id="og-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f7ecd8" />
              <stop offset="1" stopColor="#efdcbc" />
            </linearGradient>
            <linearGradient id="og-board" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d9a86a" />
              <stop offset="1" stopColor="#b5803f" />
            </linearGradient>
            <radialGradient id="og-orange" cx="0.4" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#ffc35a" />
              <stop offset="0.6" stopColor="#f6891a" />
              <stop offset="1" stopColor="#c75c08" />
            </radialGradient>
            <pattern id="og-towel" width="8" height="8" patternUnits="userSpaceOnUse">
              <rect width="8" height="8" fill="#fbfaf6" />
              <circle cx="4" cy="4" r="0.9" fill="#e6e1d6" />
            </pattern>
            <linearGradient id="og-oven" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3a3632" />
              <stop offset="1" stopColor="#24211e" />
            </linearGradient>
            <radialGradient id="og-heat" cx="0.5" cy="0.5" r="0.7">
              <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ff7a1a" stopOpacity="0.1" />
            </radialGradient>
          </defs>
          <rect width={W} height={H} fill="url(#og-wall)" />
          {/* Tiles and counter */}
          {Array.from({ length: 13 }, (_, i) => (
            <line key={i} x1={i * 30} y1="0" x2={i * 30} y2="180" stroke="#e8d6b4" strokeWidth="1" />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <line key={i} x1="0" y1={i * 30} x2={W} y2={i * 30} stroke="#e8d6b4" strokeWidth="1" />
          ))}
          <rect y="180" width={W} height="60" fill="#8a5a33" />
          <rect y="180" width={W} height="6" fill="#a8744a" />
          {/* Twine and a cinnamon stick, for atmosphere */}
          <g transform="translate(320 160)">
            <ellipse rx="16" ry="6" cy="20" fill="#c9a777" />
            <ellipse rx="10" ry="4" cy="18" fill="none" stroke="#a8854f" strokeWidth="1.5" />
          </g>

          {(phase === 'ready' || phase === 'slice' || phase === 'failed') && (
            <g>
              <rect x="70" y="150" width="220" height="40" rx="8" fill="url(#og-board)" />
              <rect x="70" y="150" width="220" height="5" rx="2" fill="#e6bb83" />
              {/* The whole orange (the part not yet sliced) */}
              <g>
                <clipPath id="og-clip">
                  <rect x={cutX} y="0" width={W} height={H} />
                </clipPath>
                <circle cx={(ORANGE.x0 + ORANGE.x1) / 2} cy={ORANGE.cy} r={(ORANGE.x1 - ORANGE.x0) / 2} fill="url(#og-orange)" clipPath="url(#og-clip)" />
                {/* The cut face: as tall as the orange is at this point */}
                {(() => {
                  const R = (ORANGE.x1 - ORANGE.x0) / 2;
                  const dx = cutX - (ORANGE.x0 + R);
                  const h = Math.sqrt(Math.max(0, R * R - dx * dx));
                  return (
                    <>
                      <ellipse cx={cutX} cy={ORANGE.cy} rx={Math.max(2, h * 0.16)} ry={h} fill="#f27b12" />
                      <ellipse cx={cutX} cy={ORANGE.cy} rx={Math.max(1.6, h * 0.14)} ry={h * 0.88} fill="#ffa62b" stroke="#fff1d6" strokeWidth="1" />
                    </>
                  );
                })()}
                <ellipse cx={ORANGE.x1 - 3} cy={ORANGE.cy - 4} rx="2" ry="3" fill="#6b8f3a" />
                {Array.from({ length: 22 }, (_, i) => {
                  const a = rndDot(i) * Math.PI * 2;
                  const r = Math.sqrt(rndDot(i + 50)) * 54;
                  const x = 180 + Math.cos(a) * r;
                  return x > cutX + 3 ? <circle key={i} cx={x} cy={ORANGE.cy + Math.sin(a) * r} r="0.8" fill="#c96a0a" opacity="0.5" /> : null;
                })}
              </g>
              {/* Slices cut so far */}
              {cuts.map((c, i) => (
                <g key={i} opacity={c.ok ? 1 : 0.5}>
                  <OrangeSlice x={40 + (i % 2) * 6} y={196 - i * 7} r={13} />
                </g>
              ))}
              {/* Good-thickness guide on the board */}
              {phase === 'slice' && (
                <>
                  <rect x={cutX + level.zone[0]} y="164" width={level.zone[1] - level.zone[0]} height="12" rx="2" fill="#3fae5a" opacity="0.55" />
                  <rect x={cutX + 2} y="176" width={KNIFE_MAX - 2} height="2" fill="#6b4a2a" opacity="0.4" />
                </>
              )}
              {/* Knife */}
              {phase === 'slice' && (
                <g transform={`translate(${knifeX} 0)`}>
                  <path d="M-1.6 52 L1.6 52 L1.6 168 L-1.6 160 Z" fill="#d7dde2" stroke="#9aa3ab" strokeWidth="0.6" />
                  <rect x="-3.5" y="24" width="7" height="30" rx="2.5" fill="#3a2a20" />
                  <circle cx="0" cy="32" r="0.9" fill="#c9c2b8" />
                  <circle cx="0" cy="44" r="0.9" fill="#c9c2b8" />
                </g>
              )}
            </g>
          )}

          {phase === 'towel' && (
            <g>
              <rect x="36" y="96" width="288" height="128" rx="4" fill="url(#og-towel)" stroke="#e2ddd2" />
              <line x1="132" y1="96" x2="132" y2="224" stroke="#e2ddd2" strokeDasharray="3 2" />
              <line x1="228" y1="96" x2="228" y2="224" stroke="#e2ddd2" strokeDasharray="3 2" />
              {pats.map((p, i) => {
                const x = 84 + (i % 3) * 96;
                const y = 130 + Math.floor(i / 3) * 62;
                return (
                  <g key={i} className={p < PATS ? 'oranges-pat is-wet' : 'oranges-pat'} onClick={() => pat(i)}>
                    <circle cx={x} cy={y} r="28" fill="transparent" />
                    {p > 0 && <circle cx={x + 2} cy={y + 3} r={26 - p * 2} fill="#ffcf8a" opacity={0.35 - p * 0.1} />}
                    <g key={p} className="oranges-press">
                      <OrangeSlice x={x} y={y} r={24} wet={PATS - p} />
                    </g>
                    {p >= PATS && <text x={x + 20} y={y - 18} className="oranges-check">✓</text>}
                  </g>
                );
              })}
            </g>
          )}

          {(phase === 'temp' || phase === 'bake') && (
            <g>
              <rect x="60" y="20" width="240" height="196" rx="10" fill="url(#og-oven)" />
              <rect x="60" y="20" width="240" height="34" rx="10" fill="#4a4540" />
              <text x="180" y="43" textAnchor="middle" className="oranges-display">
                {phase === 'temp' ? `${temp} °C` : `${temp} °C · ${Math.floor(bakeT * 180 / 60)}h ${String(Math.floor(bakeT * 180) % 60).padStart(2, '0')}`}
              </text>
              <rect x="80" y="66" width="200" height="132" rx="6" fill="#1a1715" stroke="#5a544c" strokeWidth="3" />
              {phase === 'bake' && <rect x="83" y="69" width="194" height="126" rx="4" fill="url(#og-heat)" className="oranges-heat" />}
              <line x1="88" y1="162" x2="272" y2="162" stroke="#7a736a" strokeWidth="2" />
              <rect x="96" y="150" width="168" height="10" rx="2" fill="#efe6d4" />
              {Array.from({ length: SLICES }, (_, i) => (
                <g key={i} className={winIdx >= 0 ? 'oranges-jiggle' : undefined}>
                  <OrangeSlice x={112 + i * 27} y={146} r={11} dry={bakeT * 0.8} />
                </g>
              ))}
              <rect x="80" y="66" width="200" height="132" rx="6" fill="#fff" opacity="0.06" />
              <rect x="110" y="204" width="140" height="6" rx="3" fill="#8f877c" />
              {winIdx >= 0 && (
                <text x="180" y="104" textAnchor="middle" className="oranges-ding">
                  🔔 FLIP!
                </text>
              )}
            </g>
          )}
        </svg>
      )}

      {phase === 'ready' && (
        <button type="button" className="game-primary" onClick={() => (setPhase('slice'), playClick())}>
          Start slicing 🔪
        </button>
      )}
      {phase === 'slice' && (
        <button type="button" className="game-primary oranges-big" onClick={cut}>
          Cut 🔪
        </button>
      )}
      {phase === 'temp' && (
        <div className="oranges-temp">
          <button type="button" className="game-secondary" onClick={() => (setTemp((t) => Math.max(50, t - 10)), playClick())} aria-label="Colder">
            − 10°
          </button>
          <button type="button" className="game-primary" onClick={startOven}>
            Put them in at {temp} °C
          </button>
          <button type="button" className="game-secondary" onClick={() => (setTemp((t) => Math.min(250, t + 10)), playClick())} aria-label="Warmer">
            + 10°
          </button>
        </div>
      )}
      {phase === 'bake' && (
        <button type="button" className={winIdx >= 0 ? 'game-primary oranges-big is-ding' : 'game-primary oranges-big'} onClick={flip}>
          Flip the slices ↻
        </button>
      )}
      {phase === 'failed' && (
        <button type="button" className="game-primary" onClick={restart} disabled={busy}>
          Try a new batch 🍊
        </button>
      )}
      {msg && phase !== 'won' && <p className="form-error">{msg}</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
