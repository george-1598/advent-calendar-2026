import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type TouchEvent as ReactTouchEvent } from 'react';
import { MARKET_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap, playTink } from '../../lib/sound';

const COLS = 7;
const LANES = 5;
const ROWS = LANES + 2; // stalls on top, crowd lanes, the start at the bottom
const CELL = 44;
const TOP = 84; // sky above the market (Santa flies here)
const W = COLS * CELL;
const H = TOP + ROWS * CELL;

/** Crowd speed (cells per second) and people per lane, by difficulty. */
const LEVELS: Record<number, { speed: [number, number]; people: number }> = {
  1: { speed: [0.55, 0.9], people: 2 },
  2: { speed: [0.8, 1.3], people: 3 },
  3: { speed: [1.1, 1.8], people: 3 },
};
const COATS = ['#a83a32', '#2f5d8c', '#3f6e45', '#6b4a8a', '#8a6a3a', '#3a3f4a', '#c06a2b', '#7a2f52'];
const HATS = ['#e2c044', '#d94c4c', '#ffffff', '#4a90d9', '#2b2b2b', '#e88fb2'];
const SKIN = ['#f1c9a5', '#e0ac85', '#c98d64', '#f5d6bd'];
const SERBIAN_SAYS = ['Zdravo!', 'Ćao!', 'Hvala!', 'Lepo!'];
const LOCAL_SAYS = ['Scuzați!', 'Ce frumos!', 'Vin fiert?', 'Uite ce lumini!', 'Pardon!'];

interface Person {
  lane: number;
  x: number;
  coat: string;
  hat: string;
  skin: string;
  serbian: boolean;
  kid: boolean;
}
interface Lane {
  dir: 1 | -1;
  speed: number;
}

function makeCrowd(level: { speed: [number, number]; people: number }) {
  const lanes: Lane[] = Array.from({ length: LANES }, (_, i) => ({
    dir: i % 2 ? 1 : -1,
    speed: level.speed[0] + Math.random() * (level.speed[1] - level.speed[0]),
  }));
  const people: Person[] = [];
  lanes.forEach((_, lane) => {
    const n = level.people;
    for (let k = 0; k < n; k++) {
      people.push({
        lane,
        x: ((k + Math.random() * 0.4) * (COLS + 2)) / n - 1,
        coat: COATS[Math.floor(Math.random() * COATS.length)],
        hat: HATS[Math.floor(Math.random() * HATS.length)],
        skin: SKIN[Math.floor(Math.random() * SKIN.length)],
        serbian: Math.random() < 0.28,
        kid: Math.random() < 0.15,
      });
    }
  });
  return { lanes, people };
}

/**
 * Christmas market in Craiova: squeeze through the crowded lanes to the mulled-wine
 * stall without bumping into anyone. When Santa flies over the market, everyone stops
 * to look up — that's your moment to dash.
 */
export default function Market({ day, content, solved }: GameProps) {
  const cfg = content.market ?? {};
  const level = LEVELS[cfg.difficulty ?? 2] ?? LEVELS[2];
  const trips = Math.max(1, Math.min(3, cfg.trips ?? 2));
  const stall = cfg.stall?.trim() || 'Vin fiert';

  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;

  const [state, setState] = useState<'ready' | 'playing' | 'lost' | 'won'>(solved ? 'won' : 'ready');
  const [, setFrame] = useState(0);
  const world = useRef({
    ...makeCrowd(level),
    col: 3,
    row: ROWS - 1,
    lives: 3,
    done: 0,
    safeUntil: 0,
    t: 0,
    santaAt: 6,
    santaX: -1, // -1 = not flying
    bubble: null as null | { i: number; text: string; until: number },
    bump: 0,
  });

  const reset = () => {
    world.current = { ...makeCrowd(level), col: 3, row: ROWS - 1, lives: 3, done: 0, safeUntil: 0, t: 0, santaAt: 5, santaX: -1, bubble: null, bump: 0 };
    setState('playing');
  };

  useEffect(() => {
    if (state !== 'playing') return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - prev) / 1000));
      prev = now;
      const w = world.current;
      w.t += dt;
      // Santa flies over every so often; the crowd stops to look up.
      if (w.santaX < 0 && w.t > w.santaAt) w.santaX = 0;
      if (w.santaX >= 0) {
        w.santaX += dt / 3.6;
        if (w.santaX > 1) {
          w.santaX = -1;
          w.santaAt = w.t + 7 + Math.random() * 5;
        }
      }
      const frozen = w.santaX >= 0.08 && w.santaX <= 0.92;
      if (!frozen) {
        for (const p of w.people) {
          const lane = w.lanes[p.lane];
          p.x += lane.dir * lane.speed * dt;
          if (p.x > COLS + 1) p.x -= COLS + 2;
          if (p.x < -1) p.x += COLS + 2;
        }
      }
      // Someone says something now and then.
      if (!w.bubble || w.t > w.bubble.until) {
        if (Math.random() < dt * 0.6) {
          const i = Math.floor(Math.random() * w.people.length);
          const p = w.people[i];
          if (p.x > 0 && p.x < COLS - 1) {
            const lines = p.serbian ? SERBIAN_SAYS : LOCAL_SAYS;
            w.bubble = { i, text: frozen ? (p.serbian ? 'Deda Mraz!' : 'Moș Crăciun!') : lines[Math.floor(Math.random() * lines.length)], until: w.t + 1.6 };
          }
        } else if (w.bubble && w.t > w.bubble.until) w.bubble = null;
      }
      // Bumping into someone sends you back to the start.
      const laneOfPlayer = w.row - 1;
      if (laneOfPlayer >= 0 && laneOfPlayer < LANES && w.t > w.safeUntil) {
        const hit = w.people.some((p) => p.lane === laneOfPlayer && Math.abs(p.x - w.col) < (p.kid ? 0.5 : 0.62));
        if (hit) {
          playSnap();
          w.lives -= 1;
          w.bump = w.t;
          w.col = 3;
          w.row = ROWS - 1;
          w.safeUntil = w.t + 0.9;
          if (w.lives <= 0) {
            setState('lost');
            void runRef.current('bumped into the crowd'); // counts as a wrong try
            return;
          }
        }
      }
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const move = (dc: number, dr: number) => {
    const w = world.current;
    if (state !== 'playing') return;
    w.col = Math.max(0, Math.min(COLS - 1, w.col + dc));
    w.row = Math.max(0, Math.min(ROWS - 1, w.row + dr));
    playTink(1.3, 0.025);
    if (w.row === 0) {
      // Made it to the stall: one more cup, back to the start for the next trip.
      w.done += 1;
      playClick();
      if (w.done >= trips) {
        setState('won');
        playChime();
        void runRef.current(MARKET_DONE);
        return;
      }
      w.row = ROWS - 1;
      w.col = 3;
      w.safeUntil = w.t + 0.6;
    }
    setFrame((f) => f + 1);
  };

  // Arrow keys / WASD.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      const d = k === 'arrowup' || k === 'w' ? [0, -1] : k === 'arrowdown' || k === 's' ? [0, 1] : k === 'arrowleft' || k === 'a' ? [-1, 0] : k === 'arrowright' || k === 'd' ? [1, 0] : null;
      if (d && state === 'playing') {
        e.preventDefault();
        move(d[0], d[1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Tap the street: step toward where you tapped. Swipes work too.
  const svgRef = useRef<SVGSVGElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const stepToward = (clientX: number, clientY: number) => {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    const w = world.current;
    const dx = p.x - (w.col + 0.5) * CELL;
    const dy = p.y - (TOP + (w.row + 0.5) * CELL);
    if (Math.abs(dx) < CELL * 0.4 && Math.abs(dy) < CELL * 0.4) return;
    if (Math.abs(dy) >= Math.abs(dx)) move(0, dy < 0 ? -1 : 1);
    else move(dx < 0 ? -1 : 1, 0);
  };
  const onClick = (e: ReactMouseEvent) => stepToward(e.clientX, e.clientY);
  const onTouchStart = (e: ReactTouchEvent) => (touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: ReactTouchEvent) => {
    const s = touchStart.current;
    touchStart.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.hypot(dx, dy) < 24) return; // a tap: handled by click
    e.preventDefault();
    if (Math.abs(dy) >= Math.abs(dx)) move(0, dy < 0 ? -1 : 1);
    else move(dx < 0 ? -1 : 1, 0);
  };

  const w = world.current;
  const flying = w.santaX >= 0;
  const lookingUp = flying && w.santaX >= 0.08 && w.santaX <= 0.92;
  const blink = w.t < w.safeUntil && Math.floor(w.t * 10) % 2 === 0;
  const px = (w.col + 0.5) * CELL;
  const py = TOP + (w.row + 0.5) * CELL;

  return (
    <div className="game market">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {state === 'won'
          ? `Noroc! Langoș and mulled wine from the ${stall} stall 🍷`
          : state === 'lost'
            ? 'Too many bumps! The wine spilled all over the langoș 🍷💦'
            : state === 'ready'
              ? `Get through the crowd to the ${stall} stall for langoș and mulled wine${trips > 1 ? ` (${trips} trips)` : ''}. Wait for Santa: when he flies over, everyone stops to look!`
              : `${'❤️'.repeat(w.lives)}${'🤍'.repeat(Math.max(0, 3 - w.lives))} · langoș & 🍷 ${w.done}/${trips}${lookingUp ? ' · Everyone’s looking at Santa, go!' : ''}`}
      </p>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="market-svg"
        onClick={onClick}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="img"
        aria-label="Christmas market crowd"
      >
        <defs>
          <linearGradient id="market-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0f1a33" />
            <stop offset="1" stopColor="#2a3358" />
          </linearGradient>
        </defs>
        <rect width={W} height={TOP + CELL} fill="url(#market-sky)" />
        {/* Stars, the Ferris wheel and string lights */}
        {[[20, 14], [70, 30], [130, 10], [200, 24], [290, 12], [250, 40]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="1.2" fill="#fff" opacity="0.8" />
        ))}
        <g className="market-wheel" transform={`translate(262 70)`}>
          <circle r="52" fill="none" stroke="#c9d6f2" strokeWidth="2" opacity="0.8" />
          <g transform={`rotate(${(w.t * 6) % 360})`}>
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i / 12) * Math.PI * 2;
              return (
                <g key={i}>
                  <line x1="0" y1="0" x2={Math.cos(a) * 52} y2={Math.sin(a) * 52} stroke="#c9d6f2" strokeWidth="0.8" opacity="0.6" />
                  <circle cx={Math.cos(a) * 52} cy={Math.sin(a) * 52} r="3.4" fill={['#ff6b6b', '#ffd34d', '#6bc4ff', '#7be07b'][i % 4]} />
                </g>
              );
            })}
          </g>
        </g>
        <path d={`M0 ${TOP - 18} Q${W / 4} ${TOP - 4} ${W / 2} ${TOP - 18} T${W} ${TOP - 18}`} fill="none" stroke="#333" strokeWidth="0.8" />
        {Array.from({ length: 15 }, (_, i) => (
          <circle key={i} cx={10 + i * 20} cy={TOP - 14 + Math.sin(i * 1.3) * 3} r="2.2" fill={['#ffd34d', '#ff6b6b', '#6bc4ff'][i % 3]} className="market-bulb" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}

        {/* Stalls along the top row */}
        {Array.from({ length: COLS }, (_, c) => {
          const x = c * CELL;
          const isWine = c === 3;
          return (
            <g key={c}>
              <rect x={x + 2} y={TOP + 6} width={CELL - 4} height={CELL - 6} fill={isWine ? '#8a4b28' : '#6e4a2c'} />
              <path d={`M${x} ${TOP + 10} L${x + CELL / 2} ${TOP - 6} L${x + CELL} ${TOP + 10} Z`} fill="#f4f4f4" />
              <rect x={x + 6} y={TOP + 16} width={CELL - 12} height="14" fill={isWine ? '#ffcf7a' : '#e8b86a'} opacity="0.9" />
              {isWine && (
                <>
                  <Langos x={x + CELL / 2 - 8} y={TOP + 23} size={1.1} />
                  <text x={x + CELL / 2 + 8} y={TOP + 27} textAnchor="middle" className="market-stall-sign">🍷</text>
                </>
              )}
            </g>
          );
        })}
        <text x={3.5 * CELL} y={TOP - 26} textAnchor="middle" className="market-stall-name">{stall}</text>

        {/* The street: snowy cobbles */}
        <rect y={TOP + CELL} width={W} height={LANES * CELL} fill="#5d5b63" />
        {Array.from({ length: LANES + 1 }, (_, i) => (
          <line key={i} x1="0" x2={W} y1={TOP + (i + 1) * CELL} y2={TOP + (i + 1) * CELL} stroke="#6d6b73" strokeDasharray="4 6" />
        ))}
        <rect y={TOP + (ROWS - 1) * CELL} width={W} height={CELL} fill="#e9eef5" />
        {/* The start: a Christmas tree */}
        <g transform={`translate(${W - 26} ${TOP + (ROWS - 1) * CELL + 4})`}>
          <path d="M0 0 L14 30 H-14 Z" fill="#2f7a46" />
          <rect x="-3" y="30" width="6" height="6" fill="#6b4423" />
          <circle cx="0" cy="-1" r="2.5" fill="#ffd34d" />
        </g>

        {/* The crowd */}
        {w.people.map((p, i) => {
          const x = (p.x + 0.5) * CELL;
          const y = TOP + (p.lane + 1.5) * CELL;
          const s = p.kid ? 0.72 : 1;
          const lane = w.lanes[p.lane];
          return (
            <g key={i} transform={`translate(${x} ${y + (p.kid ? 6 : 0)}) scale(${s})`} className="market-person">
              <ellipse cx="0" cy="17" rx="11" ry="3" fill="rgba(0,0,0,0.25)" />
              <rect x="-9" y="-6" width="18" height="22" rx="7" fill={p.coat} />
              {p.serbian && (
                <g>
                  <rect x="-9" y="-6" width="18" height="2.6" fill="#c6363c" />
                  <rect x="-9" y="-3.4" width="18" height="2.6" fill="#0c4076" />
                  <rect x="-9" y="-0.8" width="18" height="2.6" fill="#ffffff" />
                </g>
              )}
              <circle cx={lookingUp ? 0 : lane.dir * 1.5} cy={lookingUp ? -12 : -11} r="6.5" fill={p.skin} />
              <path d="M-6.5 -13 Q0 -22 6.5 -13 Z" fill={p.serbian ? '#c6363c' : p.hat} />
              {lookingUp && <path d="M-2.5 -14 h1.5 M1 -14 h1.5" stroke="#222" strokeWidth="1.2" />}
            </g>
          );
        })}
        {w.bubble && w.people[w.bubble.i] && (() => {
          const p = w.people[w.bubble.i];
          const x = Math.max(36, Math.min(W - 36, (p.x + 0.5) * CELL));
          const y = TOP + (p.lane + 1.5) * CELL - 28;
          return (
            <g transform={`translate(${x} ${y})`}>
              <g className="market-bubble">
                <rect x="-34" y="-12" width="68" height="16" rx="8" fill="#fff" />
                <text y="0" textAnchor="middle">{w.bubble.text}</text>
              </g>
            </g>
          );
        })()}

        {/* You */}
        {state !== 'won' && (
          <g transform={`translate(${px} ${py})`} opacity={blink ? 0.35 : 1} className="market-you">
            <circle r="17" fill="rgba(255,214,77,0.35)" />
            <rect x="-9" y="-6" width="18" height="22" rx="7" fill="#fff" stroke="#e0b93a" strokeWidth="2" />
            <circle cx="0" cy="-11" r="6.5" fill="#f1c9a5" />
            <path d="M-6.5 -13 Q0 -23 6.5 -13 Z" fill="#c42a22" />
            <circle cx="0" cy="-21" r="2" fill="#fff" />
            <Langos x={-15} y={4} size={0.8} />
            <text x="12" y="6" className="market-cup">🍷</text>
          </g>
        )}

        {/* Santa flying over */}
        {flying && (
          <g transform={`translate(${-60 + w.santaX * (W + 120)} ${28 + Math.sin(w.santaX * 12) * 4})`} className="market-santa">
            <text x="0" y="0" className="market-sleigh">🦌🦌🛷</text>
            <text x="30" y="-10" className="market-santa-emoji">🎅</text>
          </g>
        )}
        {state === 'won' && (
          <g className="market-win">
            <rect x={W / 2 - 90} y={TOP + 2.6 * CELL} width="180" height="40" rx="20" fill="#fff" />
            <Langos x={W / 2 - 62} y={TOP + 2.6 * CELL + 20} size={1.6} />
            <text x={W / 2 + 6} y={TOP + 2.6 * CELL + 26} textAnchor="middle">🍷 Noroc! 🎄</text>
          </g>
        )}
      </svg>

      {state === 'playing' && (
        <div className="market-pad" aria-label="Move">
          <button type="button" onClick={() => move(0, -1)} aria-label="Up">▲</button>
          <button type="button" onClick={() => move(-1, 0)} aria-label="Left">◀</button>
          <button type="button" onClick={() => move(0, 1)} aria-label="Down">▼</button>
          <button type="button" onClick={() => move(1, 0)} aria-label="Right">▶</button>
        </div>
      )}
      {(state === 'ready' || state === 'lost') && (
        <button type="button" className="game-primary" onClick={reset} disabled={busy}>
          {state === 'ready' ? 'Into the crowd!' : 'Get a new cup and try again'}
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** A langoș: golden fried dough with sour cream and grated cheese on top. */
function Langos({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} className="market-langos">
      <path d="M-8 0.5 Q-8.5 -4.5 -3 -5.5 Q1 -7 5 -5 Q8.8 -3.2 8 0.8 Q7 4.6 1 4.8 Q-7 5 -8 0.5 Z" fill="#e0a240" stroke="#a8681c" strokeWidth="0.7" />
      <path d="M-5.5 -0.5 Q-5 -3.6 -1 -3.8 Q3.5 -4 5 -1.4 Q5.2 2 1 2.4 Q-5 2.6 -5.5 -0.5 Z" fill="#fbf6ea" />
      <path d="M-3.5 -1.5 l2 1 M0 -2.6 l1.6 1.6 M2.4 -0.4 l1.6 -1.2 M-1.6 0.8 l2 -0.4" stroke="#f2c230" strokeWidth="0.9" strokeLinecap="round" />
    </g>
  );
}
