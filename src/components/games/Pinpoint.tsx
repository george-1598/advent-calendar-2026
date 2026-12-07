import { useState } from 'react';
import { useProgress } from '../../lib/progress';
import type { GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import TextAnswer from './TextAnswer';

/**
 * Common thread: guess what links the words. The first clue word is shown; every wrong
 * guess turns over the next one. Fewer clues used, more bragging rights.
 */
export default function Pinpoint({ day, content, solved, step }: GameProps) {
  const words = (content.pinpoint?.words ?? []).map((w) => w.trim()).filter(Boolean).slice(0, 5);
  const { byDay } = useProgress();
  const { busy, error, run } = useGameSubmit(day);
  const [wrong, setWrong] = useState<string[]>([]);
  const [won, setWon] = useState<{ text: string; clues: number } | null>(null);
  // In a chain the day's wrong tries belong to other steps too, so count this game's own.
  const earlier = step == null ? (byDay[day]?.attempts ?? 0) : 0;
  const shown = solved || won ? words.length : Math.min(words.length, 1 + Math.max(earlier, wrong.length));

  if (words.length < 2) return <p className="game-help">This game isn’t set up yet.</p>;

  return (
    <div className="game pinpoint">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <p className="game-help">
        {solved || won
          ? won
            ? `“${won.text}”, that’s it! Solved with ${won.clues} clue${won.clues === 1 ? '' : 's'} 🎯`
            : 'Solved! 🎯'
          : shown < words.length
            ? 'What do these words have in common? Each wrong guess turns over another clue.'
            : 'All the clues are out. What links them?'}
      </p>
      <ol className="pin-stack">
        {words.map((w, i) => {
          const open = i < shown;
          return (
            <li key={i} className={open ? 'pin-card is-open' : 'pin-card'} style={{ animationDelay: `${i * 0.05}s` }}>
              <span className="pin-num">{i + 1}</span>
              <span className="pin-word">{open ? w : ''}</span>
            </li>
          );
        })}
      </ol>
      {(solved || won) && content.pinpoint?.why?.trim() && (
        <p className="pin-why">
          <span aria-hidden="true">💡</span> {content.pinpoint.why.trim()}
        </p>
      )}
      {wrong.length > 0 && !(solved || won) && (
        <ul className="pin-guesses" aria-label="Wrong guesses">
          {wrong.map((g, i) => (
            <li key={i}>✗ {g}</li>
          ))}
        </ul>
      )}
      {!(solved || won) && (
        <TextAnswer
          busy={busy}
          placeholder="What links them?"
          onSubmit={async (a) => {
            const r = await run(a);
            if (r?.correct) {
              setWon({ text: a.trim(), clues: shown });
              return true;
            }
            if (r) setWrong((w) => [...w, a.trim()]);
            return false;
          }}
        />
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
