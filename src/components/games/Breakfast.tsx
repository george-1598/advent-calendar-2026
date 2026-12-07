import { useEffect, useMemo, useRef, useState } from 'react';
import BreakfastTable from './breakfastArt';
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
      <BreakfastTable won={won} emojis={topics.map((t) => t.emoji || '💬')} />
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
                {on && <span className="breakfast-dauber" aria-hidden="true" />}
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

