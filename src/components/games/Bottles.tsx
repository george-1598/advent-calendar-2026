import { useEffect, useMemo, useRef, useState } from 'react';
import { BOTTLES_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import QuestImage from './QuestImage';
import { playChime, playClick, playSnap } from '../../lib/sound';

export interface BottleItem {
  /** Photo (storage path). */
  image?: string;
  /** true = mineral (sparkling), false = still. */
  sparkling: boolean;
  /** Optional name shown after the reveal, e.g. "Borsec". */
  label?: string;
}

/**
 * Mineral or still? One bottle photo at a time: guess whether the water is sparkling
 * or still. Bubbles fizz up (or the water ripples) on the reveal. Get through them all
 * with no more than the allowed mistakes.
 */
export default function Bottles({ day, content, solved }: GameProps) {
  const cfg = content.bottles ?? {};
  const items: BottleItem[] = useMemo(() => (cfg.items ?? []).filter((b) => b.image), [cfg.items]);
  const allowed = Math.max(0, Math.min(3, cfg.mistakes ?? 1));
  const { busy, error, run } = useGameSubmit(day);
  const runRef = useRef(run);
  runRef.current = run;

  const [order, setOrder] = useState<number[]>([]);
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<null | boolean>(null);
  const [wrong, setWrong] = useState(0);
  const [state, setState] = useState<'playing' | 'won' | 'lost'>(solved ? 'won' : 'playing');

  const shuffle = () => {
    const idx = items.map((_, i) => i).sort(() => Math.random() - 0.5);
    setOrder(idx);
    setPos(0);
    setPicked(null);
    setWrong(0);
    setState('playing');
  };
  useEffect(() => {
    if (!solved) shuffle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  if (items.length < 2) return <p className="game-help">This game isn’t set up yet.</p>;
  const item = items[order[pos] ?? 0];

  const guess = (sparkling: boolean) => {
    if (state !== 'playing' || picked !== null || !item) return;
    const ok = sparkling === item.sparkling;
    setPicked(sparkling);
    ok ? playClick() : playSnap();
    const misses = wrong + (ok ? 0 : 1);
    if (!ok) setWrong(misses);
    window.setTimeout(() => {
      if (misses > allowed) {
        setState('lost');
        void runRef.current('wrong bottle'); // counts as a wrong try
        return;
      }
      if (pos + 1 >= items.length) {
        setState('won');
        playChime();
        void runRef.current(BOTTLES_DONE);
        return;
      }
      setPos(pos + 1);
      setPicked(null);
    }, 1600);
  };

  const revealed = picked !== null;
  const right = revealed && picked === item?.sparkling;
  return (
    <div className="game bottles">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {state === 'won'
          ? `All ${items.length} bottles sorted! 💧🫧`
          : state === 'lost'
            ? `Too many mix-ups (${wrong}). Try again!`
            : `Bottle ${pos + 1} of ${items.length} · mineral or still?${allowed ? ` · ${allowed - wrong} mistake${allowed - wrong === 1 ? '' : 's'} left` : ''}`}
      </p>

      {state === 'won' ? (
        <div className="bottles-shelf">
          {items.map((b, i) => (
            <figure key={i} className="bottles-thumb">
              <QuestImage path={b.image} className="bottles-thumb-img" />
              <figcaption>{b.sparkling ? '🫧' : '💧'} {b.label ?? ''}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <>
          <div className={['bottles-card', revealed ? (item.sparkling ? 'is-fizzy' : 'is-still') : '', revealed ? (right ? 'is-right' : 'is-wrong') : ''].join(' ')} key={pos}>
            <QuestImage path={item.image} className="bottles-photo" />
            {revealed && (
              <div className="bottles-reveal" aria-live="polite">
                {item.sparkling ? (
                  <div className="bottles-bubbles" aria-hidden="true">
                    {Array.from({ length: 22 }, (_, i) => (
                      <span key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 7) * 0.12}s`, width: 6 + (i % 4) * 3, height: 6 + (i % 4) * 3 }} />
                    ))}
                  </div>
                ) : (
                  <div className="bottles-ripple" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                )}
                <strong>
                  {right ? '✓ ' : '✗ '}
                  {item.sparkling ? 'Mineral 🫧' : 'Still 💧'}
                  {item.label ? ` · ${item.label}` : ''}
                </strong>
              </div>
            )}
          </div>
          {state === 'playing' ? (
            <div className="game-row">
              <button type="button" className="bottles-btn is-mineral" onClick={() => guess(true)} disabled={revealed || busy}>
                🫧 Mineral
              </button>
              <button type="button" className="bottles-btn is-still" onClick={() => guess(false)} disabled={revealed || busy}>
                💧 Still
              </button>
            </div>
          ) : (
            <button type="button" className="game-primary" onClick={shuffle} disabled={busy}>
              Shuffle the bottles and try again
            </button>
          )}
          <div className="hl-progress" aria-hidden="true">
            {items.map((_, i) => (
              <span key={i} className={i < pos ? 'is-done' : ''} />
            ))}
          </div>
        </>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
