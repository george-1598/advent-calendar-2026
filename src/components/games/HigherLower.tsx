import { useEffect, useMemo, useRef, useState } from 'react';
import { HL_DONE, type GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import QuestImage from './QuestImage';
import { playChime, playClick } from '../../lib/sound';

export interface HLItem {
  label: string;
  value: number;
  /** Shown after the number, e.g. "km", "years old". */
  unit?: string;
  /** Optional photo (storage path). */
  image?: string;
  /** Optional big emoji when there's no photo. */
  emoji?: string;
}

const fmt = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

/** Count up to a number when it's revealed. */
function CountUp({ to, run }: { to: number; run: boolean }) {
  const [v, setV] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run) return setV(to);
    const start = Date.now();
    const id = window.setInterval(() => {
      const p = Math.max(0, Math.min(1, (Date.now() - start) / 700));
      const eased = 1 - Math.pow(1 - p, 3);
      setV(Number.isInteger(to) ? Math.round(to * eased) : to * eased);
      if (p >= 1) window.clearInterval(id);
    }, 30);
    return () => window.clearInterval(id);
  }, [to, run]);
  return <>{fmt(v)}</>;
}

/**
 * Higher or lower: one card shows its number; guess whether the next card's number is
 * higher or lower. Get through the whole row without a mistake to solve the day.
 */
export default function HigherLower({ day, content, solved }: GameProps) {
  const cfg = content.hl ?? {};
  const items: HLItem[] = useMemo(() => (cfg.items ?? []).filter((i) => i.label?.trim() && Number.isFinite(i.value)), [cfg.items]);
  const up = cfg.up?.trim() || 'Higher';
  const down = cfg.down?.trim() || 'Lower';

  const { busy, error, run } = useGameSubmit(day);
  const [order, setOrder] = useState<number[]>(() => items.map((_, i) => i));
  const [pos, setPos] = useState(0); // index (in order) of the card that's showing its number
  const [reveal, setReveal] = useState<'none' | 'right' | 'wrong'>('none');
  const [state, setState] = useState<'playing' | 'won' | 'lost'>(solved ? 'won' : 'playing');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const restart = () => {
    const idx = items.map((_, i) => i);
    // Keep the creator's order, or shuffle it each game.
    if (cfg.shuffle) idx.sort(() => Math.random() - 0.5);
    setOrder(idx);
    setPos(0);
    setReveal('none');
    setState('playing');
  };
  useEffect(restart, [items.length, cfg.shuffle]); // eslint-disable-line react-hooks/exhaustive-deps

  if (items.length < 2) return <p className="game-help">This game isn’t set up yet.</p>;
  const a = items[order[pos]] ?? items[0];
  const b = items[order[pos + 1]];
  const total = items.length - 1;

  const guess = (higher: boolean) => {
    if (state !== 'playing' || reveal !== 'none' || !b) return;
    playClick();
    // A tie counts as right either way.
    const ok = b.value === a.value || (higher ? b.value > a.value : b.value < a.value);
    setReveal(ok ? 'right' : 'wrong');
    timer.current = window.setTimeout(() => {
      if (!ok) {
        setState('lost');
        void run('wrong guess'); // counts as a wrong try
        return;
      }
      if (pos + 1 >= total) {
        setState('won');
        playChime();
        void run(HL_DONE);
        return;
      }
      setPos(pos + 1);
      setReveal('none');
    }, 1500);
  };

  const card = (item: HLItem, showValue: boolean, counting: boolean, extra = '') => (
    <div className={`hl-card ${extra}`}>
      <div className="hl-media">
        {item.image ? <QuestImage path={item.image} className="hl-photo" /> : <span className="hl-emoji">{item.emoji || '❓'}</span>}
      </div>
      <strong className="hl-label">{item.label}</strong>
      <span className="hl-value">
        {showValue ? (
          <>
            <CountUp to={item.value} run={counting} />
            {item.unit && <small> {item.unit}</small>}
          </>
        ) : (
          <span className="hl-hidden">?</span>
        )}
      </span>
    </div>
  );

  return (
    <div className="game hl">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {state === 'won'
          ? `All ${total} right! 🎉`
          : state === 'lost'
            ? `Not quite! You got ${pos} of ${total} in a row.`
            : `${cfg.question?.trim() || `${up} or ${down}?`} · ${pos}/${total}`}
      </p>
      {state === 'won' ? (
        <div className="hl-done">
          {items.map((it, i) => (
            <span key={i} className="hl-chip">
              {it.emoji ?? ''} {it.label}: <strong>{fmt(it.value)}</strong>
              {it.unit ? ` ${it.unit}` : ''}
            </span>
          ))}
        </div>
      ) : (
        <>
          <div className="hl-pair" key={pos}>
            {card(a, true, false)}
            <span className="hl-vs">vs</span>
            {b && card(b, reveal !== 'none', reveal !== 'none', reveal === 'right' ? 'is-right' : reveal === 'wrong' ? 'is-wrong' : '')}
          </div>
          {state === 'playing' ? (
            <div className="game-row">
              <button type="button" className="hl-btn is-up" onClick={() => guess(true)} disabled={reveal !== 'none' || busy}>
                ▲ {up}
              </button>
              <button type="button" className="hl-btn is-down" onClick={() => guess(false)} disabled={reveal !== 'none' || busy}>
                ▼ {down}
              </button>
            </div>
          ) : (
            <button type="button" className="game-primary" onClick={restart} disabled={busy}>
              Start again
            </button>
          )}
          <div className="hl-progress" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={i < pos ? 'is-done' : i === pos && reveal === 'wrong' ? 'is-wrong' : ''} />
            ))}
          </div>
        </>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
