import { useEffect, useRef, useState } from 'react';
import { NICOLAE_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap, playTink } from '../../lib/sound';

const W = 360;
const H = 240;
const FLOOR = 206;
/** Swaps and seconds per swap, by difficulty. */
const LEVELS: Record<number, { swaps: number; dur: number }> = {
  1: { swaps: 4, dur: 0.75 },
  2: { swaps: 7, dur: 0.52 },
  3: { swaps: 10, dur: 0.38 },
};
const DROP = 1.0; // seconds per treat dropped at night
const BOOT_COLORS = ['#7a4524', '#a3262e', '#2b2a30', '#6b2a3a', '#a8743f'];

type Phase = 'ready' | 'night' | 'shuffle' | 'morning' | 'won' | 'lost';

function slotX(slot: number, n: number) {
  return 52 + (slot * (W - 104 - 22)) / (n - 1);
}

/** Random sequence of slot swaps, and the boot→slot mapping after each one. */
function makeShuffle(n: number, swaps: number) {
  const maps: number[][] = [Array.from({ length: n }, (_, i) => i)];
  const pairs: [number, number][] = [];
  for (let k = 0; k < swaps; k++) {
    let a = Math.floor(Math.random() * n);
    let b = Math.floor(Math.random() * (n - 1));
    if (b >= a) b += 1;
    if (a > b) [a, b] = [b, a];
    pairs.push([a, b]);
    const prev = maps[maps.length - 1];
    maps.push(prev.map((s) => (s === a ? b : s === b ? a : s)));
  }
  return { maps, pairs };
}

/**
 * Moș Nicolae: on the night of 5 December he fills the clean boots by the door with sweets
 * (or leaves a little rod for the naughty ones). Watch which boots he fills, follow them as
 * they get shuffled, and in the morning pick every boot with sweets.
 */
export default function Nicolae({ day, content, solved }: GameProps) {
  const cfg = content.nicolae ?? {};
  const n = Math.max(3, Math.min(5, cfg.boots ?? 4));
  const level = LEVELS[cfg.difficulty ?? 2] ?? LEVELS[2];
  const treatsCount = n === 3 ? 1 : 2;
  const note = cfg.note?.trim() || 'Ai fost cuminte! 🎅';
  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;

  const [phase, setPhase] = useState<Phase>(solved ? 'won' : 'ready');
  const [treats, setTreats] = useState<number[]>(() => Array.from({ length: treatsCount }, (_, i) => i));
  const [shuffle, setShuffle] = useState(() => makeShuffle(n, 0));
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const [, setFrame] = useState(0);
  const t0 = useRef(0);

  const start = () => {
    const boots = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
    setTreats(boots.slice(0, treatsCount).sort((a, b) => a - b));
    setShuffle(makeShuffle(n, level.swaps));
    setOpened(new Set());
    t0.current = performance.now();
    setPhase('night');
  };

  // Night (the treats go in) and the shuffle run on a timeline.
  useEffect(() => {
    if (phase !== 'night' && phase !== 'shuffle') return;
    let raf = 0;
    const tick = () => {
      const t = (performance.now() - t0.current) / 1000;
      if (phase === 'night' && t > treats.length * DROP + 0.5) {
        t0.current = performance.now();
        setPhase('shuffle');
        return;
      }
      if (phase === 'shuffle' && t > shuffle.pairs.length * level.dur + 0.5) {
        setPhase('morning');
        playTink(1.6, 0.05);
        return;
      }
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, treats.length, shuffle, level.dur]);

  const t = phase === 'night' || phase === 'shuffle' ? Math.max(0, (performance.now() - t0.current) / 1000) : 0;
  const finalMap = shuffle.maps[shuffle.maps.length - 1];

  // Where each boot is right now.
  const pos = Array.from({ length: n }, (_, i) => {
      if (phase !== 'shuffle') {
        const slot = phase === 'night' || phase === 'ready' ? i : finalMap[i];
        return { x: slotX(slot, n), y: 0, scale: 1, z: 0 };
      }
      const k = Math.min(shuffle.pairs.length - 1, Math.floor(t / level.dur));
      const p = Math.min(1, Math.max(0, (t - k * level.dur) / level.dur));
      if (t >= shuffle.pairs.length * level.dur) return { x: slotX(finalMap[i], n), y: 0, scale: 1, z: 0 };
      const from = shuffle.maps[k][i];
      const to = shuffle.maps[k + 1][i];
      if (from === to) return { x: slotX(from, n), y: 0, scale: 1, z: 0 };
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const front = from < to;
      return {
        x: slotX(from, n) + (slotX(to, n) - slotX(from, n)) * e,
        y: -Math.sin(Math.PI * e) * (front ? 22 : 6),
        scale: front ? 1 + Math.sin(Math.PI * e) * 0.06 : 1 - Math.sin(Math.PI * e) * 0.08,
        z: front ? 2 : -1,
      };
    });

  const pick = (boot: number) => {
    if (phase !== 'morning' || opened.has(boot) || busy) return;
    const next = new Set(opened).add(boot);
    setOpened(next);
    if (!treats.includes(boot)) {
      playSnap();
      setPhase('lost');
      void runRef.current('nuielusa'); // counts as a wrong try
      return;
    }
    playClick();
    if (treats.every((b) => next.has(b))) {
      setPhase('won');
      window.setTimeout(playChime, 200);
      void runRef.current(NICOLAE_DONE);
    }
  };

  const night = phase === 'night' || phase === 'shuffle' || phase === 'ready';
  const won = phase === 'won';
  const help = won
    ? 'Moș Nicolae a venit! Boots full of sweets 🍊🍫'
    : phase === 'lost'
      ? 'A nuieluşă! Moș Nicolae thinks someone was naughty 😅'
      : phase === 'ready'
        ? `Clean boots by the door… Watch where Moș Nicolae puts the sweets, follow the boots, and find ${treatsCount === 1 ? 'the boot' : `the ${treatsCount} boots`} with sweets in the morning.`
        : phase === 'night'
          ? 'Shh… Moș Nicolae is here. Watch the boots! 👀'
          : phase === 'shuffle'
            ? 'The boots are getting mixed up… keep your eyes on them!'
            : `Good morning! Tap the boot${treatsCount === 1 ? '' : 's'} with sweets (${treats.filter((b) => opened.has(b)).length}/${treatsCount}).`;

  // The treat being dropped right now (night).
  const dropIdx = phase === 'night' ? Math.floor(t / DROP) : -1;
  const dropP = phase === 'night' ? (t - dropIdx * DROP) / DROP : 0;
  const dropBoot = dropIdx >= 0 && dropIdx < treats.length ? treats[dropIdx] : null;

  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => pos[a].z - pos[b].z);
  const showInside = (b: number) => won ? treats.includes(b) || opened.has(b) : phase === 'lost' || opened.has(b);

  return (
    <div className="game nicolae">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">{help}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="nicolae-svg" role="img" aria-label="Boots by the door">
        <Hallway night={night} />
        {/* Boots */}
        {order.map((b) => {
          const p = pos[b];
          const wiggle = dropBoot === b && dropP > 0.55 ? Math.sin(dropP * 40) * 4 * (1 - dropP) : 0;
          const inside = showInside(b);
          const clickable = phase === 'morning' && !opened.has(b);
          return (
            <g
              key={b}
              transform={`translate(${p.x} ${FLOOR + p.y}) scale(${p.scale}) rotate(${wiggle})`}
              className={clickable ? 'nicolae-boot is-pickable' : 'nicolae-boot'}
              onClick={() => pick(b)}
              role={clickable ? 'button' : undefined}
              aria-label={clickable ? `Boot ${b + 1}` : undefined}
            >
              <ellipse cx="10" cy="2" rx="32" ry="4" fill="rgba(0,0,0,0.22)" />
              {inside && (treats.includes(b) ? <Treats seed={b} /> : <Rod />)}
              <Boot color={BOOT_COLORS[b % BOOT_COLORS.length]} />
            </g>
          );
        })}
        {/* Moș Nicolae's arm, dropping a treat into a boot */}
        {dropBoot !== null && (
          <g>
            {(() => {
              const x = slotX(dropBoot, n) - 2;
              const armY = Math.min(1, dropP * 3) * 70 - 20 - Math.max(0, dropP - 0.7) * 200;
              const fall = Math.max(0, Math.min(1, (dropP - 0.3) / 0.3));
              const gy = armY + 30 + fall * (FLOOR - 80 - armY - 30);
              return (
                <>
                  {dropP < 0.62 && (
                    <g transform={`translate(${x} ${gy})`}>
                      <rect x="-6" y="-6" width="12" height="11" rx="1.5" fill="#c0392b" />
                      <rect x="-1.2" y="-6" width="2.4" height="11" fill="#f1c40f" />
                      <path d="M0 -6 q-5 -5 -6 0 M0 -6 q5 -5 6 0" stroke="#f1c40f" strokeWidth="1.6" fill="none" />
                    </g>
                  )}
                  {dropP >= 0.6 && dropP < 0.95 && <Sparkle x={x + 2} y={FLOOR - 74} p={(dropP - 0.6) / 0.35} />}
                  <g transform={`translate(${x} ${armY})`}>
                    <rect x="-9" y="-80" width="18" height="96" rx="8" fill="#b3202a" />
                    <rect x="-10" y="10" width="20" height="8" rx="4" fill="#f4f4f4" />
                    <ellipse cx="0" cy="24" rx="7" ry="8" fill="#f1c9a5" />
                  </g>
                </>
              );
            })()}
          </g>
        )}
        {won && (
          <g className="nicolae-note">
            <rect x={W / 2 - 80} y="20" width="160" height="30" rx="6" fill="#fffaf0" stroke="#c0392b" strokeWidth="1.5" />
            <text x={W / 2} y="40" textAnchor="middle">{note}</text>
          </g>
        )}
      </svg>
      {(phase === 'ready' || phase === 'lost') && (
        <button type="button" className="game-primary" onClick={start} disabled={busy}>
          {phase === 'ready' ? 'Put the boots out and go to sleep 🌙' : 'Polish the boots and try again'}
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** The hallway by the front door: night or morning. */
function Hallway({ night }: { night: boolean }) {
  return (
    <g>
      <defs>
        <pattern id="nk-paper" width="24" height="24" patternUnits="userSpaceOnUse">
          <rect width="24" height="24" fill="#f1e2c6" />
          <path d="M12 4 l2 4 -2 4 -2 -4 Z M0 16 l2 4 -2 4 M24 16 l-2 4 2 4" fill="#e3cfa8" />
        </pattern>
        <pattern id="nk-floor" width="60" height="12" patternUnits="userSpaceOnUse">
          <rect width="60" height="12" fill="#a8743f" />
          <rect y="11" width="60" height="1" fill="#7a4f26" />
          <rect x="40" width="1" height="12" fill="#7a4f26" />
        </pattern>
        <linearGradient id="nk-morning" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fd0f2" />
          <stop offset="1" stopColor="#fde7c4" />
        </linearGradient>
        <radialGradient id="nk-sun">
          <stop offset="0" stopColor="#fff6d6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff6d6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={FLOOR} fill="url(#nk-paper)" />
      <rect y={FLOOR - 14} width={W} height="14" fill="#efe4d0" />
      <rect y={FLOOR - 15} width={W} height="2" fill="#c9b48e" />
      <rect y={FLOOR} width={W} height={H - FLOOR} fill="url(#nk-floor)" />
      {/* Front door with a wreath */}
      <g transform="translate(8 40)">
        <rect width="58" height={FLOOR - 40} fill="#5a3218" />
        <rect x="6" y="8" width="20" height="60" rx="2" fill="#6e4020" />
        <rect x="32" y="8" width="20" height="60" rx="2" fill="#6e4020" />
        <rect x="6" y="78" width="20" height="70" rx="2" fill="#6e4020" />
        <rect x="32" y="78" width="20" height="70" rx="2" fill="#6e4020" />
        <circle cx="50" cy="90" r="3" fill="#d9b24c" />
        <circle cx="29" cy="40" r="13" fill="none" stroke="#2b6b3f" strokeWidth="6" />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <circle key={k} cx={29 + Math.cos(k) * 13} cy={40 + Math.sin(k) * 13} r="1.6" fill="#c0392b" />
        ))}
        <path d="M25 52 l4 -4 4 4 M29 48 v6" stroke="#c0392b" strokeWidth="2" fill="none" />
      </g>
      {/* Window: moon and stars at night, sun and snow in the morning */}
      <g transform="translate(268 26)">
        <rect width="72" height="86" rx="3" fill={night ? '#0b1638' : 'url(#nk-morning)'} />
        {night ? (
          <>
            <circle cx="50" cy="20" r="9" fill="#fdf1cf" />
            {[[12, 14], [26, 30], [16, 50], [58, 46], [40, 60]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="1.2" fill="#fff" />
            ))}
          </>
        ) : (
          <>
            <circle cx="52" cy="22" r="10" fill="#ffd95a" />
            <path d="M0 70 Q20 60 40 66 T72 62 V86 H0 Z" fill="#fff" />
            <path d="M14 62 L20 46 L26 62 Z" fill="#2f6b3f" />
            <path d="M14 62 L20 46 L26 62" fill="none" stroke="#fff" strokeWidth="1.4" />
          </>
        )}
        <path d="M0 74 Q36 66 72 74 V86 H0 Z" fill="#f4f7fc" opacity={night ? 0.6 : 1} />
        <rect x="-4" y="-4" width="80" height="94" rx="4" fill="none" stroke="#fffaf0" strokeWidth="5" />
        <path d="M36 -2 V88 M-2 43 H74" stroke="#fffaf0" strokeWidth="3" />
        <rect x="-8" y="88" width="88" height="6" rx="2" fill="#fffaf0" />
      </g>
      {/* Doormat */}
      <rect x="70" y={FLOOR - 2} width="280" height="16" rx="3" fill="#8a2a2a" />
      <rect x="74" y={FLOOR + 1} width="272" height="10" rx="2" fill="none" stroke="#d9b24c" strokeWidth="1" strokeDasharray="4 3" opacity="0.8" />
      {!night && <ellipse cx="300" cy="140" rx="110" ry="80" fill="url(#nk-sun)" />}
      <rect width={W} height={H} fill="#0b1638" className="nicolae-night" style={{ opacity: night ? 0.5 : 0 }} pointerEvents="none" />
    </g>
  );
}

/** A winter boot, toe to the right, sole at y = 0. */
function Boot({ color }: { color: string }) {
  return (
    <g>
      <path d="M-15 -66 L13 -66 L14 -26 Q16 -20 27 -17 Q39 -14 39 -5 L39 0 L-16 0 Z" fill={color} />
      <path d="M2 -66 L13 -66 L14 -26 Q16 -20 27 -17 Q39 -14 39 -5 L39 0 L2 0 Z" fill="#000" opacity="0.14" />
      <path d="M-11 -60 Q-12 -36 -10 -12" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.22" />
      <rect x="-17" y="-5" width="57" height="5" rx="2" fill="#1c1410" />
      <rect x="-17" y="-9" width="14" height="5" rx="1" fill="#2b1f18" />
      {/* Laces */}
      {[0, 1, 2].map((k) => (
        <path key={k} d={`M8 ${-46 + k * 9} l7 4 M15 ${-46 + k * 9} l-7 4`} stroke="#f1e6d2" strokeWidth="1.2" />
      ))}
      {/* Fluffy cuff and the dark opening */}
      <ellipse cx="-1" cy="-67" rx="15" ry="3.4" fill="#2a1a10" />
      <rect x="-18" y="-72" width="34" height="10" rx="5" fill="#f4ede0" />
      {[-14, -7, 0, 7, 13].map((x, k) => (
        <circle key={x} cx={x} cy={k % 2 ? -72 : -63} r="3" fill="#f4ede0" />
      ))}
    </g>
  );
}

/** Sweets spilling out of the top of a boot. */
function Treats({ seed }: { seed: number }) {
  return (
    <g className="nicolae-treats">
      {/* Candy cane */}
      <g transform={`translate(${seed % 2 ? 6 : -8} -72) rotate(${seed % 2 ? 12 : -10})`}>
        <path d="M0 0 V-26 q0 -8 7 -8 q7 0 7 8" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <path d="M0 0 V-26 q0 -8 7 -8 q7 0 7 8" fill="none" stroke="#d42a2a" strokeWidth="4" strokeDasharray="3 3" strokeLinecap="butt" />
      </g>
      {/* Chocolate bar */}
      <g transform="translate(-4 -76) rotate(-14)">
        <rect x="-5" y="-20" width="13" height="22" rx="1.5" fill="#5a2e14" />
        <rect x="-5" y="-6" width="13" height="8" fill="#c8ccd2" />
        <rect x="-5" y="-20" width="13" height="5" fill="#2e6e9e" />
      </g>
      {/* Orange */}
      <circle cx={seed % 2 ? -10 : 8} cy="-76" r="7.5" fill="#f39c12" />
      <circle cx={seed % 2 ? -12 : 6} cy="-78" r="1.8" fill="#ffd27a" opacity="0.8" />
      <path d={`M${seed % 2 ? -10 : 8} -83 l3 -3`} stroke="#2f6b3f" strokeWidth="2" strokeLinecap="round" />
      {/* Wrapped bonbon and a walnut */}
      <g transform={`translate(${seed % 2 ? 12 : -14} -74)`}>
        <ellipse rx="4.5" ry="3.5" fill="#c0392b" />
        <path d="M-4.5 0 l-4 -3 v6 Z M4.5 0 l4 -3 v6 Z" fill="#c0392b" />
      </g>
      <ellipse cx={seed % 2 ? 2 : -2} cy="-70" rx="4" ry="3.4" fill="#a8743f" stroke="#7a4f26" strokeWidth="0.8" />
      <Sparkle x={0} y={-96} p={0.5} />
    </g>
  );
}

/** The nuieluşă: a little bundle of twigs with a red ribbon. */
function Rod() {
  return (
    <g className="nicolae-treats">
    <g transform="translate(-2 -68) rotate(-8)">
      {[-4, -1, 2, 5].map((x, k) => (
        <path key={x} d={`M${x} 0 L${x + (k - 1.5) * 3} -46 M${x + (k - 1.5) * 1.6} -24 l${k % 2 ? 5 : -5} -6`} stroke="#6b4423" strokeWidth="1.6" strokeLinecap="round" />
      ))}
      <path d="M-6 -12 h14" stroke="#c0392b" strokeWidth="3" />
      <path d="M1 -12 q-7 -6 -8 1 M1 -12 q7 -6 8 1" stroke="#c0392b" strokeWidth="1.8" fill="none" />
    </g>
    </g>
  );
}

function Sparkle({ x, y, p }: { x: number; y: number; p: number }) {
  const r = 4 + p * 10;
  return (
    <g transform={`translate(${x} ${y})`} opacity={1 - Math.abs(p - 0.5) * 1.4}>
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k / 6) * Math.PI * 2;
        return <path key={k} d={`M${Math.cos(a) * r} ${Math.sin(a) * r} l1.5 -4 1.5 4 -1.5 4 Z`} fill="#ffd34d" />;
      })}
    </g>
  );
}
