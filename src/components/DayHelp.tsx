import type { DayProgress } from '../lib/progress';

/** Unlocked hints (one per 3 wrong tries) and when the next one comes. There's no giving up. */
export default function DayHelp({ progress }: { day: number; progress?: DayProgress }) {
  if (!progress || progress.solved_at) return null;
  const attempts = progress.attempts ?? 0;
  const hints = (progress.hint ?? '').split('\n').filter((h) => h.trim());
  const total = progress.hint_count ?? hints.length;
  const nextIn = hints.length < total ? (hints.length + 1) * 3 - attempts : null;

  if (!hints.length && (nextIn === null || attempts === 0)) return null;
  return (
    <div className="day-help">
      {hints.map((h, i) => (
        <p key={i} className="day-hint">
          <strong>{total > 1 ? `Hint ${i + 1}:` : 'Hint:'}</strong> {h}
        </p>
      ))}
      {nextIn !== null && nextIn > 0 && attempts > 0 && (
        <p className="day-help-next">
          {hints.length ? 'Another hint' : 'A hint'} unlocks after {nextIn} more wrong {nextIn === 1 ? 'try' : 'tries'}.
        </p>
      )}
    </div>
  );
}
