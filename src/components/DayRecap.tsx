import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useCalendars } from '../lib/calendars';
import { useViewAs } from '../lib/viewAs';
import { GAME_KINDS, type GameKind } from './games/types';

interface Recap {
  kind: GameKind;
  steps: GameKind[];
  unlock_at: string;
  solved_at: string;
  attempts: number;
  gave_up: boolean;
  hints_used: number;
  hint_count: number;
  rank: number;
  solvers: number;
  avg_wrong: number;
  guesses: { guess: string; correct: boolean; at: string }[];
}

const ICONS: Partial<Record<GameKind, string>> = {
  riddle: '❓', wordle: '🟩', song: '🎵', map: '📍', quiz: '📝', timeline: '📅', anagram: '🔤', treasure: '🗺️',
  morse: '💡', zoom: '🔍', memory: '🃏', emoji: '😀', hangman: '⛄', cipher: '🔐', hotcold: '🔥', truths: '🤥',
  chain: '🔗', suspects: '🔎', einstein: '🗝️', wavelength: '🎚️', unwrap: '🍫', postcard: '✉️', paintdoor: '🎨',
  doormemory: '🚪', wreath: '🎄', plate: '🚗', frost: '❄️', jigsaw: '🧩', spotdiff: '🔎', rebus: '🧩',
  higherlower: '📈', lights: '💡', thennow: '📷',
};
const gameName = (k: GameKind) => GAME_KINDS.find((g) => g.id === k)?.label.split(' (')[0] ?? k;

/** Games where what the player typed is worth showing back to them. */
const TYPED = new Set<GameKind>(['riddle', 'wordle', 'song', 'anagram', 'treasure', 'morse', 'zoom', 'emoji', 'hangman', 'cipher', 'frost', 'rebus', 'plate', 'thennow']);

function since(fromIso: string, toIso: string): string {
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime();
  if (ms < 0) return 'before the door opened';
  const min = Math.round(ms / 60000);
  if (min < 1) return 'within a minute';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ${min % 60} min`;
  return `${Math.floor(h / 24)} days`;
}
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** A snapshot of how a finished day went: the game(s), the guesses, the time, and how everyone did. */
export default function DayRecap({ day, solvedAt }: { day: number; solvedAt: string | null | undefined }) {
  const { currentId: calendarId } = useCalendars();
  const { viewAs } = useViewAs();
  const [recap, setRecap] = useState<Recap | null>(null);

  useEffect(() => {
    setRecap(null);
    if (!solvedAt) return;
    let cancelled = false;
    const request = viewAs
      ? supabase.rpc('admin_view_as_recap', { p_user: viewAs.id, p_day: day, p_calendar: calendarId })
      : supabase.rpc('my_day_recap', { p_day: day, p_calendar: calendarId });
    request.then(({ data, error }) => {
      if (!cancelled && !error && data) setRecap(data as Recap);
    });
    return () => {
      cancelled = true;
    };
  }, [day, calendarId, solvedAt, viewAs]);

  if (!recap) return null;

  const isChain = recap.kind === 'chain' && recap.steps.length > 0;
  // Chain guesses are logged as "[step 2] answer".
  const guesses = recap.guesses
    .filter((g) => g.guess !== '[gave up]')
    .map((g) => {
      const m = g.guess.match(/^\[step (\d+)\] ?(.*)$/s);
      return { ...g, step: m ? Number(m[1]) - 1 : 0, text: m ? m[2] : g.guess };
    });
  const firstTry = guesses[0]?.at;
  const wrongIn = (step: number) => guesses.filter((g) => g.step === step && !g.correct).length;
  const typedKind = (step: number) => (isChain ? recap.steps[step] : recap.kind);
  const shownGuesses = guesses.filter((g) => TYPED.has(typedKind(g.step)) && g.text.trim());

  return (
    <section className="recap" aria-label={`Your December ${day}`}>
      <h3 className="recap-title">Your December {day}</h3>

      {isChain ? (
        <ol className="recap-steps">
          {recap.steps.map((k, i) => (
            <li key={i}>
              <span className="recap-icon">{ICONS[k] ?? '🎲'}</span>
              <span className="recap-step-name">
                <small>Step {i + 1}</small>
                {gameName(k)}
              </span>
              <span className={wrongIn(i) ? 'recap-step-tries' : 'recap-step-tries is-clean'}>
                {wrongIn(i) ? `${wrongIn(i)} ✗` : 'first try ✓'}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="recap-game">
          <span className="recap-icon">{ICONS[recap.kind] ?? '🎲'}</span> {gameName(recap.kind)}
        </p>
      )}

      <div className="recap-stats" style={{ gridTemplateColumns: `repeat(${recap.hint_count > 0 ? 4 : 3}, 1fr)` }}>
        <div>
          <strong>{recap.gave_up ? '🏳️' : since(recap.unlock_at, recap.solved_at)}</strong>
          <small>{recap.gave_up ? 'you gave up (that’s OK!)' : 'after the door opened'}</small>
        </div>
        <div>
          <strong>{recap.attempts}</strong>
          <small>
            wrong {recap.attempts === 1 ? 'try' : 'tries'}
            {recap.solvers > 1 && ` · avg ${recap.avg_wrong}`}
          </small>
        </div>
        {recap.hint_count > 0 && (
          <div>
            <strong>
              {recap.hints_used}/{recap.hint_count}
            </strong>
            <small>hints used</small>
          </div>
        )}
        <div>
          <strong>{recap.rank === 1 ? '🥇' : ordinal(recap.rank)}</strong>
          <small>
            {recap.solvers === 1 ? 'the first to finish!' : `of ${recap.solvers} to finish`}
          </small>
        </div>
      </div>

      {firstTry && !recap.gave_up && (
        <p className="recap-note">From your first try to the answer: {since(firstTry, recap.solved_at)}.</p>
      )}

      {shownGuesses.length > 0 && (
        <div className="recap-guesses">
          <span className="recap-label">Your guesses</span>
          <div>
            {shownGuesses.map((g, i) => (
              <span key={i} className={g.correct ? 'recap-guess is-right' : 'recap-guess'}>
                {g.correct ? '✓' : '✗'} {g.text}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
