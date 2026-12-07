import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { RADIO_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime } from '../../lib/sound';
import { RadioEngine, type Genre } from './radioAudio';
import { useImageUrl } from './QuestImage';

const MIN = 87.5;
const MAX = 108.0;
const CLEAR = 0.35; // how far (MHz) a station can still be heard

interface Station {
  freq: number;
  genre: Genre;
  name: string;
}
const DECOYS: { genre: Genre; name: string; caption: string }[] = [
  { genre: 'pop', name: 'POP 24', caption: '🎧 a bouncy pop song with a big beat' },
  { genre: 'news', name: 'ȘTIRI NON-STOP', caption: '📰 someone reading the news' },
  { genre: 'carol', name: 'RADIO COLINDE', caption: '🔔 Jingle Bells on little bells' },
  { genre: 'classical', name: 'CLASIC', caption: '🎻 slow, calm classical music' },
  { genre: 'sport', name: 'SPORT LIVE', caption: '⚽ a football match, the crowd roaring' },
];
const FOLK_CAPTION = '🪗 a fiddle and an accordion playing a fast horă';
const SLOTS = [88.6, 90.4, 92.1, 93.8, 95.5, 97.3, 99.1, 100.8, 102.4, 104.1, 105.9, 107.4];
const fmt = (f: number) => f.toFixed(1);

/**
 * Find the station: in the back seat on a night drive, turn the radio dial through
 * static and other stations until you find the folk station, then keep it.
 */
export default function Radio({ day, content, solved }: GameProps) {
  const cfg = content.radio ?? {};
  const target = Math.min(MAX, Math.max(MIN, Math.round((cfg.freq ?? 103.2) * 10) / 10));
  const name = cfg.name?.trim() || 'EUROPA FM';
  const showNames = cfg.names !== false;
  const captions = cfg.captions !== false;
  const songUrl = useImageUrl(cfg.song);
  const songTitle = cfg.songTitle?.trim();
  const folkCaption = songTitle ? `🪗 now playing: «${songTitle}»` : FOLK_CAPTION;

  // The folk station plus five others, spread over the band (the same every visit).
  const stations: Station[] = useMemo(() => {
    const free = SLOTS.filter((f) => Math.abs(f - target) > 1.2);
    const picks = DECOYS.map((d, i) => ({ ...d, freq: free[(i * 2 + day) % free.length] }));
    const seen = new Set<number>();
    const unique = picks.filter((p) => !seen.has(p.freq) && seen.add(p.freq));
    return [{ freq: target, genre: 'folk' as Genre, name: name.toUpperCase() }, ...unique.map((p) => ({ freq: p.freq, genre: p.genre, name: p.name }))];
  }, [target, name, day]);
  const captionOf = (s: Station) => (s.genre === 'folk' ? folkCaption : DECOYS.find((d) => d.genre === s.genre)?.caption ?? '');

  const { busy, error, run } = useGameSubmit(day);
  const [on, setOn] = useState(false);
  const [freq, setFreq] = useState(89.0);
  const [done, setDone] = useState(solved);
  const [feedback, setFeedback] = useState<string | null>(null);
  const engine = useRef<RadioEngine | null>(null);

  const nearest = stations.reduce<{ s: Station; d: number } | null>((best, s) => {
    const d = Math.abs(s.freq - freq);
    return !best || d < best.d ? { s, d } : best;
  }, null);
  const clarity = nearest ? Math.max(0, 1 - nearest.d / CLEAR) : 0;
  const tuned = nearest && clarity > 0.7 ? nearest.s : null;

  // Feed the dial position to the sound.
  useEffect(() => {
    engine.current?.tune(nearest && clarity > 0 ? nearest.s.genre : null, clarity);
  }, [nearest, clarity]);
  useEffect(() => () => engine.current?.close(), []);
  useEffect(() => {
    if (on) engine.current?.setSong(songUrl);
  }, [on, songUrl]);

  const power = () => {
    if (on) {
      engine.current?.close();
      engine.current = null;
      setOn(false);
      return;
    }
    engine.current = new RadioEngine();
    engine.current.resume();
    engine.current.setSong(songUrl);
    engine.current.tune(nearest && clarity > 0 ? nearest.s.genre : null, clarity);
    setOn(true);
  };

  const nudge = (df: number) => {
    setFeedback(null);
    setFreq((f) => Math.min(MAX, Math.max(MIN, Math.round((f + df) * 10) / 10)));
  };
  const seek = (dir: 1 | -1) => {
    setFeedback(null);
    const sorted = [...stations].sort((a, b) => a.freq - b.freq);
    const next = dir === 1 ? sorted.find((s) => s.freq > freq + 0.05) ?? sorted[0] : [...sorted].reverse().find((s) => s.freq < freq - 0.05) ?? sorted[sorted.length - 1];
    setFreq(next.freq);
  };

  // Hold the fine-tune buttons to keep turning.
  const holdTimer = useRef<number>(0);
  const startHold = (df: number) => {
    nudge(df);
    let delay = 350;
    const again = () => {
      nudge(df);
      delay = Math.max(60, delay * 0.8);
      holdTimer.current = window.setTimeout(again, delay);
    };
    holdTimer.current = window.setTimeout(again, delay);
  };
  const stopHold = () => window.clearTimeout(holdTimer.current);

  // Drag the knob sideways to turn it.
  const knobDrag = useRef<{ x: number; f: number } | null>(null);
  const knobDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    knobDrag.current = { x: e.clientX, f: freq };
  };
  const knobMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = knobDrag.current;
    if (!d) return;
    setFeedback(null);
    setFreq(Math.min(MAX, Math.max(MIN, Math.round((d.f + (e.clientX - d.x) / 8 * 0.1) * 10) / 10)));
  };

  const keep = async () => {
    if (!tuned || tuned.genre !== 'folk') {
      setFeedback(
        !tuned
          ? 'That’s just static… keep turning.'
          : `Nope, that’s ${captionOf(tuned).replace(/^\S+ /, '')}. The driver wants folk!`,
      );
      if (tuned) await run(`station ${fmt(freq)}`); // a wrong station counts as a wrong try
      return;
    }
    const result = await run(RADIO_DONE);
    if (result?.correct) {
      setDone(true);
      playChime();
    }
  };

  const display = !on ? '' : tuned && (showNames || done) ? tuned.name : `FM ${fmt(freq)}`;
  return (
    <div className="game radio">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {done
          ? `${name} it is! The whole car is singing along 🎶`
          : on
            ? `Turn the dial to find the folk station${showNames ? ` (${name})` : ''}, then keep it.`
            : 'Turn the radio on (sound on!) 🔊'}
      </p>

      <NightDrive freq={freq} on={on} display={display} />

      <div className={on ? 'radio-panel is-on' : 'radio-panel'}>
        <div className="radio-lcd" aria-live="polite">
          <span className="radio-lcd-main">{on ? display : '- - -'}</span>
          <span className="radio-lcd-sub">{on ? `FM ${fmt(freq)} MHz` : ''}</span>
          <span className="radio-signal" aria-hidden="true">
            {[0.15, 0.4, 0.65, 0.9].map((lvl) => (
              <i key={lvl} className={on && clarity >= lvl ? 'is-on' : ''} />
            ))}
          </span>
        </div>
        {on && captions && (
          <p className="radio-caption">{tuned ? captionOf(tuned) : clarity > 0 ? '📻 something faint behind the static…' : '〰️ static'}</p>
        )}
        <div className="radio-controls">
          <button type="button" className="radio-btn" onClick={power} aria-label={on ? 'Turn the radio off' : 'Turn the radio on'}>
            ⏻
          </button>
          <button type="button" className="radio-btn" onClick={() => seek(-1)} disabled={!on || done} aria-label="Seek down">⏮</button>
          <button type="button" className="radio-btn" onPointerDown={() => on && !done && startHold(-0.1)} onPointerUp={stopHold} onPointerLeave={stopHold} disabled={!on || done} aria-label="Tune down">◀</button>
          <button
            type="button"
            className="radio-knob"
            style={{ transform: `rotate(${(freq - MIN) * 18}deg)` }}
            onPointerDown={knobDown}
            onPointerMove={knobMove}
            onPointerUp={() => (knobDrag.current = null)}
            disabled={!on || done}
            aria-label="Tuning knob: drag sideways"
          />
          <button type="button" className="radio-btn" onPointerDown={() => on && !done && startHold(0.1)} onPointerUp={stopHold} onPointerLeave={stopHold} disabled={!on || done} aria-label="Tune up">▶</button>
          <button type="button" className="radio-btn" onClick={() => seek(1)} disabled={!on || done} aria-label="Seek up">⏭</button>
        </div>
      </div>

      {feedback && <p className="form-error">{feedback}</p>}
      {on && !done && (
        <button type="button" className="game-primary" onClick={keep} disabled={busy}>
          Keep this station 🎶
        </button>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** The view from the back seat: a dark car on a night highway, red dash lights, green barriers rushing by. */
/** The little dashboard screen: squeeze longer names so they stay inside the frame. */
function DashText({ text, dim }: { text: string; dim: boolean }) {
  const room = 38;
  const squeeze = text.length * 4.3 > room; // ~4.3 px per character at 7 px monospace
  return (
    <text
      x="193"
      y="177"
      textAnchor="middle"
      className="radio-scene-lcd"
      style={{ opacity: dim ? 0.2 : 1 }}
      {...(squeeze ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' } : {})}
    >
      {text}
    </text>
  );
}

function NightDrive({ freq, on, display }: { freq: number; on: boolean; display: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setT(Math.max(0, (now - start) / 1000));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // A simple road: things at depth z project toward the vanishing point.
  const VX = 190;
  const VY = 96;
  const F = 22;
  const proj = (x: number, y: number, z: number) => [VX + (x * F) / z, VY + (y * F) / z] as const;
  const speed = 16;
  const cycle = (offset: number, span: number) => span - ((t * speed + offset) % span) + 1.2;

  const lights = [0, 1, 2, 3, 4, 5].map((i) => cycle(i * 6, 36));
  const dashes = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => cycle(i * 4.5, 36));
  const panels = Array.from({ length: 12 }, (_, i) => cycle(i * 3, 36));

  return (
    <svg viewBox="0 0 360 230" className="radio-scene" aria-hidden="true">
      <defs>
        <radialGradient id="rd-glow">
          <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.95" />
          <stop offset="0.3" stopColor="#ffb257" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ff9a3c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="rd-red">
          <stop offset="0" stopColor="#ff5a4a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ff2a2a" stopOpacity="0" />
        </radialGradient>
        <clipPath id="rd-windscreen">
          <path d="M40 34 Q190 18 340 34 L322 140 Q190 132 58 140 Z" />
        </clipPath>
      </defs>
      <rect width="360" height="230" fill="#070605" />

      <g clipPath="url(#rd-windscreen)">
        <rect width="360" height="150" fill="#0d0b0c" />
        <rect y={VY} width="360" height="60" fill="#151414" />
        {/* Road surface between the barriers */}
        <path d={`M${VX} ${VY} L-40 160 L400 160 Z`} fill="#1d1c1d" />
        {/* The green noise barrier on the left, panels rushing past */}
        <path d={`M${VX - 2} ${VY - 2} L-30 54 L-30 150 L${VX - 2} ${VY + 1} Z`} fill="#0f2a1c" />
        {panels.map((z, i) => {
          const [x1, y1] = proj(-9, -3.2, z);
          const [, y2] = proj(-9, 0.6, z);
          return <line key={i} x1={x1} y1={y1} x2={x1} y2={y2} stroke="#2f6b46" strokeWidth={Math.min(3, 18 / z)} opacity="0.7" />;
        })}
        <path d={`M${VX - 2} ${VY - 1} L-30 60`} stroke="#3f8a5c" strokeWidth="1.5" opacity="0.6" />
        {/* Guard rail on the right */}
        <path d={`M${VX + 3} ${VY + 1} L400 132`} stroke="#5d5a55" strokeWidth="1.2" />
        {/* Lane dashes */}
        {dashes.map((z, i) => {
          const [x1, y1] = proj(-1.6, 1.4, z);
          const [x2, y2] = proj(-1.6, 1.4, z + 1.6);
          const [x3, y3] = proj(1.6, 1.4, z);
          const [x4, y4] = proj(1.6, 1.4, z + 1.6);
          return (
            <g key={i} stroke="#bdb6a8" strokeWidth={Math.min(2.5, 8 / z)} opacity="0.6">
              <line x1={x1} y1={y1} x2={x2} y2={y2} />
              <line x1={x3} y1={y3} x2={x4} y2={y4} />
            </g>
          );
        })}
        {/* Street lights on tall poles */}
        {lights.map((z, i) => {
          const [x, y] = proj(5.5, -6, z);
          const [, yb] = proj(5.5, 1.4, z);
          const r = Math.min(26, 60 / z);
          return (
            <g key={i}>
              <line x1={x} y1={y} x2={x} y2={yb} stroke="#2a2826" strokeWidth={Math.min(2, 6 / z)} />
              <circle cx={x} cy={y} r={r} fill="url(#rd-glow)" />
            </g>
          );
        })}
        {/* Tail lights of the cars ahead */}
        {[
          [-1.2, 9, 0.6],
          [1.4, 12, 1.7],
          [0.2, 20, 2.9],
        ].map(([x, z, ph], i) => {
          const [cx, cy] = proj(x + Math.sin(t * 0.6 + ph) * 0.2, 1.1, z);
          const gap = 9 / z;
          return (
            <g key={i}>
              <circle cx={cx - gap} cy={cy} r={Math.max(1.6, 16 / z)} fill="url(#rd-red)" />
              <circle cx={cx + gap} cy={cy} r={Math.max(1.6, 16 / z)} fill="url(#rd-red)" />
            </g>
          );
        })}
        {/* A green road sign now and then */}
        {(() => {
          const z = cycle(14, 60);
          const [x, y] = proj(7, -3.5, z);
          const s = Math.min(3, 10 / z);
          return <rect x={x} y={y} width={10 * s} height={5 * s} fill="#1d6b45" stroke="#d9e6dc" strokeWidth={0.4 * s} />;
        })()}
      </g>

      {/* The car around you: roof, pillars, mirror */}
      <path d="M0 0 H360 V40 Q190 22 30 40 L0 120 Z" fill="#0a0908" />
      <path d="M360 0 V120 L338 36 Z" fill="#0a0908" />
      <path d="M30 40 L58 140 L40 150 L10 50 Z" fill="#121010" />
      <path d="M330 40 L322 140 L340 150 L352 50 Z" fill="#121010" />
      <rect x="160" y="40" width="64" height="16" rx="6" fill="#141212" stroke="#211d1c" />
      <g fill="#ff3b30" opacity="0.8">
        <circle cx="178" cy="34" r="1.2" />
        <circle cx="206" cy="34" r="1.2" />
      </g>

      {/* Dashboard with red lights */}
      <path d="M0 150 Q190 128 360 150 V230 H0 Z" fill="#0c0a0a" />
      <g className="radio-gauges">
        <circle cx="96" cy="166" r="14" fill="#140c0c" stroke="#ff3b30" strokeWidth="0.8" opacity="0.9" />
        <circle cx="124" cy="166" r="11" fill="#140c0c" stroke="#ff3b30" strokeWidth="0.8" opacity="0.9" />
        <line x1="96" y1="166" x2={96 + Math.cos(2.2 + Math.sin(t) * 0.04) * 10} y2={166 - Math.sin(2.2) * 10} stroke="#ff5a4a" strokeWidth="1.4" />
        <line x1="124" y1="166" x2="131" y2="161" stroke="#ff5a4a" strokeWidth="1.2" />
        {Array.from({ length: 9 }, (_, i) => {
          const a = Math.PI * (0.8 + i * 0.175);
          return <line key={i} x1={96 + Math.cos(a) * 12} y1={166 + Math.sin(a) * 12} x2={96 + Math.cos(a) * 14} y2={166 + Math.sin(a) * 14} stroke="#ff3b30" strokeWidth="0.8" />;
        })}
      </g>
      {/* Steering wheel (driver's side) */}
      <path d="M62 230 Q66 156 110 150 Q154 156 158 230" fill="none" stroke="#050404" strokeWidth="11" />
      {/* Centre console: the radio screen glowing red */}
      <rect x="167" y="160" width="52" height="70" rx="4" fill="#0e0909" />
      <rect x="171" y="166" width="44" height="16" rx="2" fill={on ? '#2a0707' : '#120606'} stroke={on ? '#ff3b30' : '#3a1212'} strokeWidth="0.8" />
      <DashText text={on ? (display.length > 14 ? fmt(freq) : display || fmt(freq)) : ''} dim={!on} />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={179 + i * 9.5} cy="190" r="1.6" fill="#ff3b30" opacity={on ? 0.85 : 0.3} />
      ))}
      <circle cx="193" cy="205" r="6" fill="#140b0b" stroke="#ff3b30" strokeWidth="0.6" opacity="0.8" />

      {/* Driver and passenger, seen from behind */}
      <g fill="#060505" stroke="#2a1c19" strokeWidth="1.2">
        <ellipse cx="78" cy="118" rx="34" ry="40" />
        <path d="M20 230 Q24 150 78 150 Q132 150 136 230 Z" />
        <path d="M268 96 Q300 80 326 108 Q344 150 336 230 H236 Q228 150 246 120 Q252 100 268 96 Z" />
      </g>
      <path d="M300 104 Q330 140 326 200" stroke="#1a1513" strokeWidth="3" fill="none" opacity="0.7" />
      <path d="M146 196 q10 -14 22 -8" stroke="#1a1412" strokeWidth="7" strokeLinecap="round" fill="none" />
    </svg>
  );
}
