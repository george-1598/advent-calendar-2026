import { useProgress } from '../../lib/progress';
import type { GameProps } from './types';
import { useGameSubmit } from './useSubmit';
import TextAnswer from './TextAnswer';

export type RebusToken =
  | { type: 'pic'; text: string }
  | { type: 'word'; text: string }
  | { type: 'minus'; text: string }
  | { type: 'op'; text: string };

/**
 * Read a rebus line: "🐝 + LIEVE", "☃️ - ⛄ + MAN", "🎄 + -TREE + MAS".
 * Spaces separate pieces; "+" and "=" are signs; "-ABC" (minus touching letters) means
 * "take away these letters"; letters are shown as tiles; anything else is a picture.
 */
export function parseRebus(line: string): RebusToken[] {
  return line
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t): RebusToken => {
      if (t === '+' || t === '=' || t === '-' || t === '−') return { type: 'op', text: t === '-' ? '−' : t };
      if (/^[-−]\p{L}+$/u.test(t)) return { type: 'minus', text: t.slice(1).toUpperCase() };
      if (/^[\p{L}\p{N}'’]+$/u.test(t)) return { type: 'word', text: t.toUpperCase() };
      return { type: 'pic', text: t };
    });
}

/** The rebus itself: big pictures, letter tiles and signs (also used as the editor preview). */
export function RebusLine({ line }: { line: string }) {
  const tokens = parseRebus(line);
  return (
    <div className="rebus-line" aria-label={`Rebus: ${line}`}>
      {tokens.map((t, i) =>
        t.type === 'op' ? (
          <span key={i} className="rebus-op">{t.text}</span>
        ) : t.type === 'pic' ? (
          <span key={i} className="rebus-pic" style={{ animationDelay: `${i * 0.08}s` }}>{t.text}</span>
        ) : (
          <span key={i} className={t.type === 'minus' ? 'rebus-word is-minus' : 'rebus-word'} style={{ animationDelay: `${i * 0.08}s` }}>
            {[...t.text].map((ch, k) => (
              <span key={k} className="rebus-tile">{ch}</span>
            ))}
          </span>
        ),
      )}
    </div>
  );
}

/** Rebus: work out the word or phrase from pictures, letters and signs. Extra clues unlock after wrong guesses. */
export default function Rebus({ day, content, solved }: GameProps) {
  const { byDay } = useProgress();
  const { busy, error, run } = useGameSubmit(day);
  const lines = (content.rebus ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const hints = content.emojiHints ?? [];
  const shown = solved ? hints.length : Math.min(hints.length, Math.floor((byDay[day]?.attempts ?? 0) / 2));
  return (
    <div className="game rebus">
      {content.prompt && <p className="day-prompt">{content.prompt}</p>}
      <div className="rebus-board">
        {lines.map((l, i) => (
          <RebusLine key={i} line={l} />
        ))}
      </div>
      {hints.length > 0 && (
        <div className="emoji-hints">
          {hints.slice(0, shown).map((h, i) => (
            <span key={i} className="emoji-hint">{h}</span>
          ))}
          {shown < hints.length && !solved && (
            <span className="emoji-more">A clue unlocks every 2 wrong guesses</span>
          )}
        </div>
      )}
      {!solved && <TextAnswer busy={busy} placeholder="What does it say?" onSubmit={async (a) => Boolean((await run(a))?.correct)} />}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}
