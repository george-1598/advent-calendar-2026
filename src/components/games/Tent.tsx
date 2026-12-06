import { useCallback, useEffect, useRef, useState } from 'react';
import { TENT_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playSnap, playTear } from '../../lib/sound';

/** How hard the wind pulls (lift per second during a gust) and how often gusts come, by difficulty. */
const LEVELS: Record<number, { pull: number; gap: [number, number]; drift: number }> = {
  1: { pull: 0.32, gap: [1.8, 3.2], drift: 0.02 },
  2: { pull: 0.46, gap: [1.3, 2.6], drift: 0.035 },
  3: { pull: 0.62, gap: [0.9, 2.0], drift: 0.05 },
};
const HAMMER = 0.45; // how much one tap knocks a peg back in

interface Peg {
  x: number;
  y: number;
  side: -1 | 1;
  /** Where the rope meets the tent. */
  rx: number;
  ry: number;
}
const PEGS4: Peg[] = [
  { x: 28, y: 214, side: -1, rx: 78, ry: 128 },
  { x: 72, y: 230, side: -1, rx: 104, ry: 140 },
  { x: 248, y: 230, side: 1, rx: 216, ry: 140 },
  { x: 292, y: 214, side: 1, rx: 242, ry: 128 },
];
const PEGS5: Peg[] = [...PEGS4.slice(0, 2), { x: 160, y: 236, side: -1, rx: 160, ry: 150 }, ...PEGS4.slice(2)];

/**
 * Hold down the wedding tent: a storm hits the wedding. Gusts of wind tug the tent's
 * pegs out of the ground; tap a peg to hammer it back in. Two pegs out and the tent
 * flies away. Hold on until the storm passes.
 */
export default function Tent({ day, content, solved }: GameProps) {
  const cfg = content.tent ?? {};
  const seconds = Math.max(15, Math.min(60, cfg.seconds ?? 30));
  const level = LEVELS[cfg.difficulty ?? 2] ?? LEVELS[2];
  const pegs = (cfg.pegs ?? 4) >= 5 ? PEGS5 : PEGS4;
  const toast = cfg.toast?.trim() || 'Casă de piatră!';

  const { busy, error, run } = useGameSubmit(day);
  // The game loop reads the latest submit without restarting every frame.
  const runRef = useRef(run);
  runRef.current = run;
  const [state, setState] = useState<'ready' | 'storm' | 'flown' | 'won'>(solved ? 'won' : 'ready');
  const [lift, setLift] = useState<number[]>(() => pegs.map(() => 0));
  const [popped, setPopped] = useState<boolean[]>(() => pegs.map(() => false));
  const [gust, setGust] = useState<-1 | 0 | 1>(0);
  const [left, setLeft] = useState(seconds);
  const [hammering, setHammering] = useState<number | null>(null);
  const sim = useRef({ lift: pegs.map(() => 0), popped: pegs.map(() => false), gust: 0 as -1 | 0 | 1, gustUntil: 0, nextGust: 0, t: 0 });

  const start = () => {
    const fresh = { lift: pegs.map(() => 0), popped: pegs.map(() => false), gust: 0 as const, gustUntil: 0, nextGust: 1.2, t: 0 };
    sim.current = fresh;
    setLift(fresh.lift);
    setPopped(fresh.popped);
    setGust(0);
    setLeft(seconds);
    setState('storm');
  };

  // The storm: gusts from the left or right pull on that side's pegs.
  useEffect(() => {
    if (state !== 'storm') return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - prev) / 1000));
      prev = now;
      const s = sim.current;
      s.t += dt;
      if (s.gust && s.t > s.gustUntil) s.gust = 0;
      if (!s.gust && s.t > s.nextGust) {
        s.gust = Math.random() < 0.5 ? -1 : 1;
        s.gustUntil = s.t + 0.9 + Math.random() * 1.1;
        s.nextGust = s.gustUntil + level.gap[0] + Math.random() * (level.gap[1] - level.gap[0]);
      }
      s.lift = s.lift.map((l, i) => {
        if (s.popped[i]) return 1;
        const pull = (s.gust === pegs[i].side ? level.pull : 0) + level.drift;
        return Math.min(1, l + pull * dt * (0.8 + Math.random() * 0.4));
      });
      let poppedNow = false;
      s.popped = s.popped.map((p, i) => {
        if (!p && s.lift[i] >= 1) {
          poppedNow = true;
          return true;
        }
        return p;
      });
      if (poppedNow) playTear();
      setLift(s.lift);
      setPopped(s.popped);
      setGust(s.gust);
      setLeft(Math.max(0, seconds - s.t));
      if (s.popped.filter(Boolean).length >= 2) {
        setState('flown');
        void runRef.current('tent flew away'); // counts as a wrong try
        return;
      }
      if (s.t >= seconds) {
        setState('won');
        playChime();
        void runRef.current(TENT_DONE);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, seconds, level, pegs]);

  const hammer = useCallback((i: number) => {
    const s = sim.current;
    if (state !== 'storm' || s.popped[i]) return;
    s.lift = s.lift.map((l, k) => (k === i ? Math.max(0, l - HAMMER) : l));
    setLift(s.lift);
    setHammering(i);
    playSnap();
    window.setTimeout(() => setHammering((h) => (h === i ? null : h)), 160);
  }, [state]);

  const out = popped.filter(Boolean).length;
  const tilt = state === 'storm' ? (popped.reduce((n, p, i) => n + (p ? -pegs[i].side : 0), 0) * 4 + gust * -1.5) : 0;
  const stormy = state === 'storm' || state === 'flown' || state === 'ready';

  return (
    <div className="game tent">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {state === 'won'
          ? `The tent held! ${toast} 🥂`
          : state === 'flown'
            ? 'Oh no, the tent flew away! 🎪💨'
            : state === 'ready'
              ? `A storm is coming! Tap the pegs to hammer them in. Hold on for ${seconds} seconds.`
              : `Hold on! ${Math.ceil(left)}s left${out ? ` · ${out} peg out` : ''}`}
      </p>
      <svg viewBox="0 0 320 250" className={['tent-svg', stormy ? 'is-stormy' : 'is-clear', state === 'flown' ? 'is-flown' : ''].join(' ')}>
        <defs>
          <linearGradient id="tent-sky-storm" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b4552" />
            <stop offset="1" stopColor="#7b8792" />
          </linearGradient>
          <linearGradient id="tent-sky-clear" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8cc3ef" />
            <stop offset="1" stopColor="#f3e2c2" />
          </linearGradient>
          <linearGradient id="tent-cloth" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e7e2d8" />
          </linearGradient>
        </defs>
        <rect width="320" height="250" fill={stormy ? 'url(#tent-sky-storm)' : 'url(#tent-sky-clear)'} />
        {!stormy && (
          <g className="tent-sun">
            <circle cx="270" cy="44" r="22" fill="#ffd34d" />
            <path d="M40 120 A120 120 0 0 1 280 120" fill="none" stroke="#ff6b6b" strokeWidth="5" opacity="0.5" />
            <path d="M46 120 A114 114 0 0 1 274 120" fill="none" stroke="#ffd34d" strokeWidth="5" opacity="0.5" />
            <path d="M52 120 A108 108 0 0 1 268 120" fill="none" stroke="#6bc46b" strokeWidth="5" opacity="0.5" />
            <path d="M58 120 A102 102 0 0 1 262 120" fill="none" stroke="#5aa0e6" strokeWidth="5" opacity="0.5" />
          </g>
        )}
        {stormy && (
          <g className="tent-clouds">
            <ellipse cx="60" cy="30" rx="70" ry="24" fill="#2b323b" />
            <ellipse cx="170" cy="22" rx="90" ry="26" fill="#262c34" />
            <ellipse cx="280" cy="34" rx="70" ry="24" fill="#2e353f" />
          </g>
        )}
        <rect y="196" width="320" height="54" fill={stormy ? '#4f6b3d' : '#77a356'} />
        {/* Wind streaks during a gust */}
        {state === 'storm' && gust !== 0 && (
          <g className={gust === 1 ? 'tent-wind is-right' : 'tent-wind is-left'}>
            {[40, 70, 100, 150, 180].map((y, i) => (
              <path key={y} d={`M0 ${y} q20 -6 40 0 t40 0`} style={{ animationDelay: `${i * 0.12}s` }} />
            ))}
          </g>
        )}
        {stormy && state !== 'ready' && (
          <g className="tent-rain">
            {Array.from({ length: 26 }, (_, i) => (
              <line key={i} x1={(i * 37) % 330} y1="-10" x2={(i * 37) % 330 - 6} y2="10" style={{ animationDelay: `${(i % 7) * 0.09}s` }} />
            ))}
          </g>
        )}

        {/* Ropes and pegs */}
        {pegs.map((p, i) => (
          <line
            key={`r${i}`}
            x1={p.rx}
            y1={p.ry}
            x2={p.x}
            y2={p.y - lift[i] * 14}
            className={popped[i] ? 'tent-rope is-loose' : lift[i] > 0.7 ? 'tent-rope is-tight' : 'tent-rope'}
          />
        ))}

        {/* The tent and the wedding inside */}
        <g className="tent-body" style={{ transform: state === 'flown' ? undefined : `rotate(${tilt}deg)` }}>
          <g className="tent-inside">
            <rect x="92" y="150" width="136" height="50" fill="#f6efe2" />
            <rect x="104" y="176" width="36" height="5" fill="#fff" stroke="#d8cfbf" />
            <rect x="180" y="176" width="36" height="5" fill="#fff" stroke="#d8cfbf" />
            <g className="tent-cake">
              <rect x="154" y="168" width="12" height="8" fill="#fff" stroke="#d6c7b0" />
              <rect x="156" y="161" width="8" height="7" fill="#fff" stroke="#d6c7b0" />
              <circle cx="160" cy="159" r="2" fill="#e05a6d" />
            </g>
            {/* The couple */}
            <circle cx="140" cy="160" r="5" fill="#e9c2a0" />
            <path d="M133 196 L136 168 Q140 164 144 168 L148 196 Z" fill="#fff" stroke="#e3dccf" />
            <circle cx="182" cy="160" r="5" fill="#d9ad85" />
            <path d="M176 196 L177 168 Q182 164 187 168 L188 196 Z" fill="#2d2f3a" />
          </g>
          <path d="M72 150 L160 82 L248 150 Z" fill="url(#tent-cloth)" stroke="#cfc6b6" strokeWidth="1.5" />
          <path d="M72 150 Q86 160 100 150 Q114 160 128 150 Q142 160 160 150 Q178 160 192 150 Q206 160 220 150 Q234 160 248 150" fill="#fff" stroke="#cfc6b6" />
          <path d="M88 152 V200 M232 152 V200" stroke="#cfc6b6" strokeWidth="3" />
          <path d="M160 82 V74" stroke="#9a8f7c" strokeWidth="2" />
          <path d="M160 74 l10 4 l-10 4 Z" fill="#e05a6d" />
          {/* Fairy lights */}
          {Array.from({ length: 9 }, (_, i) => (
            <circle key={i} cx={84 + i * 19} cy={154 + (i % 2) * 3} r="1.8" className="tent-bulb" style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </g>

        {pegs.map((p, i) => (
          <g key={`p${i}`} className={['tent-peg', popped[i] ? 'is-out' : '', lift[i] > 0.7 && !popped[i] ? 'is-danger' : '', hammering === i ? 'is-hit' : ''].join(' ')} onClick={() => hammer(i)} role="button" aria-label={`Peg ${i + 1}`}>
            <circle cx={p.x} cy={p.y - 6} r="20" fill="transparent" />
            <rect x={p.x - 3} y={p.y - 16 - lift[i] * 14} width="6" height="20" rx="1.5" fill="#8a5a33" stroke="#5c3a1e" />
            <rect x={p.x - 6} y={p.y - 18 - lift[i] * 14} width="12" height="4" rx="1" fill="#6f4624" />
            {!popped[i] && <rect x={p.x - 10} y={p.y + 6} width="20" height="3" rx="1.5" fill={lift[i] > 0.7 ? '#e2453a' : lift[i] > 0.4 ? '#f0b13c' : '#5fb36b'} />}
            {hammering === i && <text x={p.x + 8} y={p.y - 26 - lift[i] * 14} className="tent-bonk">🔨</text>}
          </g>
        ))}

        {state === 'won' && (
          <g className="tent-toast">
            <rect x="70" y="58" width="180" height="30" rx="15" fill="#fff" stroke="#e0c27a" strokeWidth="2" />
            <text x="160" y="78" textAnchor="middle">🥂 {toast}</text>
          </g>
        )}
      </svg>

      <div className="tent-timer" aria-hidden="true">
        <span style={{ width: `${(1 - left / seconds) * 100}%` }} />
      </div>

      {(state === 'ready' || state === 'flown') && (
        <button type="button" className="game-primary" onClick={start} disabled={busy}>
          {state === 'ready' ? 'Here comes the storm!' : 'Put the tent back up and try again'}
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
