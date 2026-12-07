import { useEffect, useMemo, useRef, useState } from 'react';
import { BREAKFAST_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import { playChime, playClick, playSnap } from '../../lib/sound';

export interface BreakfastTopic {
  text: string;
  emoji?: string;
  /** Was it talked about at the table? */
  discussed: boolean;
}

/**
 * Breakfast topics: a bingo card of things a family talks about over breakfast. Tick the
 * ones that really came up at the table this morning, then check the card.
 */
export default function Breakfast({ day, content, solved }: GameProps) {
  const cfg = content.breakfast ?? {};
  const topics: BreakfastTopic[] = useMemo(() => (cfg.topics ?? []).filter((t) => t.text?.trim()), [cfg.topics]);
  const allowed = Math.max(0, Math.min(2, cfg.mistakes ?? 0));
  const showCount = cfg.showCount !== false;
  const target = topics.filter((t) => t.discussed).length;
  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;

  const [order, setOrder] = useState<number[]>(() => topics.map((_, i) => i));
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [state, setState] = useState<'playing' | 'won'>(solved ? 'won' : 'playing');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    setOrder(topics.map((_, i) => i).sort(() => Math.random() - 0.5));
    setPicked(new Set());
  }, [topics]);

  if (topics.length < 3 || target < 1) return <p className="game-help">This game isn’t set up yet.</p>;

  const toggle = (i: number) => {
    if (state !== 'playing' || busy) return;
    playClick();
    setFeedback(null);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const check = async () => {
    if (state !== 'playing' || picked.size === 0) return;
    const wrongPicks = [...picked].filter((i) => !topics[i].discussed).length;
    const missed = topics.filter((t, i) => t.discussed && !picked.has(i)).length;
    const misses = wrongPicks + missed;
    if (misses <= allowed) {
      setState('won');
      playChime();
      await runRef.current(BREAKFAST_DONE);
      return;
    }
    playSnap();
    setShake((s) => s + 1);
    const right = topics.length - misses;
    setFeedback(
      `${right} of ${topics.length} right — ${misses} ${misses === 1 ? 'topic is' : 'topics are'} off.` +
        (wrongPicks && !missed ? ' Something you ticked never came up…' : missed && !wrongPicks ? ' You forgot something!' : ''),
    );
    await runRef.current(`breakfast ${[...picked].sort().join(',')}`); // counts as a wrong try
  };

  const won = state === 'won';
  return (
    <div className="game breakfast">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <BreakfastTable won={won} />
      <p className="game-help">
        {won
          ? 'BINGO! You were really listening ☕🥐'
          : `Tick what came up at the table${showCount ? ` (${target} topic${target === 1 ? '' : 's'})` : ''}.${allowed ? ` You may be off by ${allowed}.` : ''}`}
      </p>

      <div className="breakfast-card" key={shake} data-shake={shake > 0 || undefined}>
        <div className="breakfast-card-head" aria-hidden="true">
          {'BINGO'.split('').map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </div>
        <div className="breakfast-grid">
          {order.map((i) => {
            const t = topics[i];
            const on = won ? t.discussed : picked.has(i);
            const cls = ['breakfast-cell', on ? 'is-on' : '', won && !t.discussed ? 'is-off' : ''].join(' ');
            return (
              <button key={i} type="button" className={cls} onClick={() => toggle(i)} aria-pressed={on} disabled={won}>
                {t.emoji && <span className="breakfast-emoji" aria-hidden="true">{t.emoji}</span>}
                <span className="breakfast-text">{t.text}</span>
                {on && <span className="breakfast-stamp" aria-hidden="true">☕</span>}
              </button>
            );
          })}
        </div>
      </div>

      {!won && (
        <button type="button" className="game-primary" onClick={check} disabled={busy || picked.size === 0}>
          {busy ? 'Checking…' : `Check my card (${picked.size} ticked)`}
        </button>
      )}
      {feedback && <p className="form-error">{feedback}</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** A little breakfast table: checked cloth, mugs with steam, eggs, bread and a jar of jam. */
function BreakfastTable({ won }: { won: boolean }) {
  return (
    <svg viewBox="0 0 360 96" className="breakfast-table" aria-hidden="true">
      <defs>
        <pattern id="bf-cloth" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#fff8ef" />
          <rect width="8" height="8" fill="#e8584f" opacity="0.55" />
          <rect x="8" y="8" width="8" height="8" fill="#e8584f" opacity="0.55" />
          <rect x="8" width="8" height="8" fill="#e8584f" opacity="0.22" />
          <rect y="8" width="8" height="8" fill="#e8584f" opacity="0.22" />
        </pattern>
      </defs>
      <path d="M0 40 L360 40 L360 96 L0 96 Z" fill="url(#bf-cloth)" />
      <path d="M0 40 L360 40" stroke="#c9443a" strokeWidth="1" opacity="0.4" />
      {/* Plate with fried eggs */}
      <ellipse cx="72" cy="66" rx="34" ry="13" fill="#fff" stroke="#d9d1c4" />
      <ellipse cx="64" cy="64" rx="11" ry="5" fill="#fffdf5" />
      <circle cx="64" cy="63" r="3.6" fill="#f6b400" />
      <ellipse cx="82" cy="68" rx="10" ry="4.5" fill="#fffdf5" />
      <circle cx="82" cy="67" r="3.4" fill="#f6b400" />
      {/* Bread board */}
      <rect x="128" y="56" width="58" height="20" rx="5" fill="#b98352" />
      <path d="M136 64 Q150 48 172 58 L174 68 L136 70 Z" fill="#d79b52" />
      <path d="M146 58 l4 6 M156 55 l4 7 M166 56 l3 6" stroke="#a5662c" strokeWidth="1.4" strokeLinecap="round" />
      {/* Jam jar */}
      <rect x="204" y="44" width="22" height="28" rx="5" fill="#a3203a" opacity="0.9" />
      <rect x="202" y="40" width="26" height="7" rx="2" fill="#f2f2f2" stroke="#c84" strokeDasharray="2 2" />
      {/* Mugs with steam */}
      {[
        { x: 262, c: '#3d6fa8' },
        { x: 316, c: '#e0a133' },
      ].map((m, i) => (
        <g key={i}>
          <rect x={m.x - 13} y="46" width="26" height="26" rx="5" fill={m.c} />
          <path d={`M${m.x + 13} 52 q9 0 9 8 t-9 8`} fill="none" stroke={m.c} strokeWidth="3.5" />
          <ellipse cx={m.x} cy="47" rx="12" ry="3" fill="#5b3a22" />
          <g className="breakfast-steam" style={{ animationDelay: `${i * 0.7}s` }}>
            <path d={`M${m.x - 4} 40 q-4 -6 0 -12 t0 -12`} fill="none" stroke="#bbb" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            <path d={`M${m.x + 4} 38 q4 -6 0 -12 t0 -12`} fill="none" stroke="#bbb" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          </g>
        </g>
      ))}
      {/* Speech bubbles over the table */}
      <g className={won ? 'breakfast-bubbles is-won' : 'breakfast-bubbles'}>
        <g>
          <path d="M20 4 h64 a8 8 0 0 1 8 8 v10 a8 8 0 0 1 -8 8 h-46 l-8 7 v-7 h-10 a8 8 0 0 1 -8 -8 v-10 a8 8 0 0 1 8 -8 z" fill="#fff" stroke="#d9d1c4" />
          <text x="52" y="21" textAnchor="middle" className="breakfast-bubble-text">{won ? 'Bravo! 👏' : 'Mai ia una! 🥚'}</text>
        </g>
        <g>
          <path d="M258 2 h80 a8 8 0 0 1 8 8 v10 a8 8 0 0 1 -8 8 h-10 v7 l-8 -7 h-62 a8 8 0 0 1 -8 -8 v-10 a8 8 0 0 1 8 -8 z" fill="#fff" stroke="#d9d1c4" />
          <text x="298" y="19" textAnchor="middle" className="breakfast-bubble-text">{won ? 'BINGO! 🎉' : 'Ce mai faceți? ☕'}</text>
        </g>
      </g>
    </svg>
  );
}
