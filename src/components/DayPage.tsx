import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import Game from './games/Game';
import { GAME_KINDS, type GameContent } from './games/types';
import { supabase } from '../lib/supabase';
import { useProgress } from '../lib/progress';
import { calendarLabel, useCalendars } from '../lib/calendars';
import { useNow } from '../lib/useNow';
import { TOTAL_DAYS, YEAR, formatCountdown, isUnlocked, unlockAt } from '../lib/time';
import { dayColor, leaveDay, openAdmin, openDayPage, openMine, openedFromEditor } from '../lib/route';
import { StarIcon, LockIcon } from './icons';
import { DayHints, ThanksBox } from './DayNotes';
import DayHelp from './DayHelp';
import { badgeIcon } from '../lib/badgeIcons';
import ErrorBoundary from './ErrorBoundary';
import { MemoryBox } from './Memories';
import DoorOpening, { doorSeen } from './DoorOpening';
import DayRecap from './DayRecap';
import { useViewAs } from '../lib/viewAs';
import { PracticeProvider, clearPracticeBoards, practiceStart, usePracticeAvailable } from '../lib/practice';
import { useAuth } from '../lib/auth';
import type { DayProgress } from '../lib/progress';

interface Quest {
  day: number;
  title: string;
  kind: string;
  content: GameContent;
}

const FALLBACK_COLOR = '#7A231C';

/** A full page for one day: hero header, the day's quest/game, and the gift once solved. */
export default function DayPage({ day, code }: { day: number; code?: string }) {
  const now = useNow();
  const { current: calendar, currentId: calendarId, canEdit, canPeek } = useCalendars();
  const { viewAs } = useViewAs();
  const viewAsId = viewAs?.id;
  const { byDay } = useProgress();
  const progress = byDay[day];
  const solved = Boolean(progress?.solved_at);
  const canOpen = isUnlocked(day, now) || canPeek;
  const color = dayColor() ?? FALLBACK_COLOR;
  const date = new Date(Date.UTC(YEAR, 11, day)).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

  const [quest, setQuest] = useState<Quest | null | undefined>(undefined);
  // First visit to an unsolved day on this device: play the door animation (not with reduced motion).
  const [door, setDoor] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setDoor(Boolean(quest) && !solved && !reduced && !doorSeen(calendarId, day));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest, calendarId, day]);
  const closeDoor = useCallback(() => setDoor(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement)) leaveDay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setQuest(undefined);
    if (!canOpen) return;
    let cancelled = false;
    // The server returns this player's own version of the quest (or the default).
    // Previewing as a player: their version instead.
    const request = viewAsId
      ? supabase.rpc('admin_view_as_quest', { p_user: viewAsId, p_day: day, p_calendar: calendarId })
      : supabase.rpc('get_quest', { p_day: day, p_calendar: calendarId });
    request.then(({ data }) => {
      if (!cancelled) setQuest((data as Quest | null) ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [day, canOpen, calendarId, viewAsId]);

  // Admin preview mode (opened with "Preview (as you)"): play any step, nothing is saved.
  const { profile } = useAuth();
  const practiceOk = usePracticeAvailable(openedFromEditor());
  const [practiceOn, setPracticeOn] = useState(true);
  const practicing = practiceOk && practiceOn;
  const [practice, setPractice] = useState<DayProgress>(() => practiceStart(day));
  const [practiceRun, setPracticeRun] = useState(0);
  const restartPractice = useCallback(
    (step = 0) => {
      clearPracticeBoards(profile?.id);
      setPractice(practiceStart(day, step));
      setPracticeRun((n) => n + 1);
    },
    [day, profile?.id],
  );
  useEffect(() => restartPractice(0), [restartPractice]);

  const prev = day > 1 && (isUnlocked(day - 1, now) || canPeek) ? day - 1 : null;
  const next = day < TOTAL_DAYS && (isUnlocked(day + 1, now) || canPeek) ? day + 1 : null;

  return (
    <article className="day-page" style={{ '--day': color } as CSSProperties}>
      {door && <DoorOpening calendarId={calendarId} day={day} color={color} onDone={closeDoor} />}
      <header className="day-hero">
        <button className="day-back" onClick={leaveDay}>
          {openedFromEditor() ? '← Back to the editor' : '← Back to the calendar'}
        </button>
        {!calendar.is_main && <span className="day-hero-calendar">{calendarLabel(calendar)}</span>}
        <span className="day-hero-kicker">December</span>
        <span className="day-hero-num">{day}</span>
        <span className="day-hero-date">{date}</span>
        {canOpen && quest && <h1 className="day-hero-title">{quest.title}</h1>}
        {solved && (
          <span className="day-hero-solved">
            <StarIcon className="day-hero-star" /> {progress?.gave_up ? 'Revealed' : 'Solved'}
          </span>
        )}
      </header>

      <section className="day-body">
        {!canOpen && (
          <div className="day-card day-locked">
            <LockIcon className="day-locked-icon" />
            <h2>Not yet!</h2>
            <p>This door opens in {formatCountdown(unlockAt(day) - now)}.</p>
          </div>
        )}

        {canOpen && quest === undefined && <p className="day-loading">Opening the door…</p>}

        {canOpen && quest === null && (
          <div className="day-card day-pending">
            <span className="day-pending-icon">{calendar.is_main ? '🛠️' : '🎁'}</span>
            {canEdit ? (
              <>
                <h2>You haven’t filled in this day yet</h2>
                <p>Players see “work in progress” here until you add a quest.</p>
                <button className="game-primary" onClick={() => (calendar.is_main ? openAdmin('quests') : openMine('quests'))}>
                  Fill in December {day}
                </button>
              </>
            ) : calendar.is_main ? (
              <>
                <h2>Work in progress</h2>
                <p>The elves are still preparing December {day}. Check back soon!</p>
              </>
            ) : (
              <>
                <h2>{calendar.owner_name ?? 'Your friend'} is still preparing this one</h2>
                <p>December {day} isn’t ready yet. Check back soon!</p>
              </>
            )}
          </div>
        )}

        {canOpen && quest && practiceOk && !practiceOn && (
          <p className="practice-off">
            Showing your real progress.{' '}
            <button type="button" className="admin-link" onClick={() => setPracticeOn(true)}>
              Back to preview mode
            </button>
          </p>
        )}

        {canOpen && quest && practicing && (
          <div className="day-card">
            <PracticeBar
              steps={quest.kind === 'chain' ? (quest.content.parts ?? []).map((p) => p.kind) : null}
              step={practice.chain_step ?? 0}
              solved={Boolean(practice.solved_at)}
              onStep={restartPractice}
              onExit={() => setPracticeOn(false)}
            />
            <PracticeProvider day={day} progress={practice} onProgress={setPractice}>
              <ErrorBoundary key={`practice-${day}-${practiceRun}`} fallback={<p className="game-crash">🛠️ This game hit a snag. Try “Start over”.</p>}>
                <Game
                  key={`practice-${calendarId}-${day}-${quest.kind}-${practiceRun}`}
                  kind={quest.kind}
                  day={day}
                  content={quest.content ?? {}}
                  solved={Boolean(practice.solved_at)}
                  code={code}
                />
              </ErrorBoundary>
            </PracticeProvider>
            {practice.solved_at ? (
              <div className="day-reward">
                <div className="day-reward-badge">
                  <span className="day-reward-icon" aria-label="Today’s badge">
                    {badgeIcon(day)}
                  </span>
                </div>
                <span className="day-reward-kicker">Solved (preview, not saved). The surprise players get:</span>
                <p className="day-reward-text">{practice.reward}</p>
              </div>
            ) : (
              practice.attempts > 0 && <p className="practice-tries">Wrong tries in this preview: {practice.attempts}</p>
            )}
          </div>
        )}

        {canOpen && quest && !practicing && (
          <div className="day-card">
            {!solved && <DayHints day={day} />}
            <ErrorBoundary
              key={`${calendarId}-${day}`}
              fallback={
                <p className="game-crash">
                  🛠️ This game hit a snag on our side. It’s been reported, so try again a bit later (or reload the page).
                </p>
              }
            >
              <Game key={`${calendarId}-${day}-${quest.kind}`} kind={quest.kind} day={day} content={quest.content ?? {}} solved={solved} code={code} />
            </ErrorBoundary>
            {solved ? (
              <div className={progress?.gave_up ? 'day-reward is-revealed' : 'day-reward'}>
                {progress?.gave_up && progress.answer && quest.kind !== 'wavelength' && (
                  <p className="day-revealed">
                    The answer was{' '}
                    <strong>
                      {quest.kind === 'suspects'
                        ? (quest.content.suspects?.[Number(progress.answer)]?.name ?? progress.answer)
                        : quest.kind === 'einstein'
                          ? (quest.content.einstein?.people[Number(progress.answer)] ?? progress.answer)
                          : progress.answer}
                    </strong>
                  </p>
                )}
                <div className="day-reward-badge">
                  <span className="day-reward-icon" aria-label="Today’s badge">
                    {badgeIcon(day)}
                  </span>
                </div>
                <span className="day-reward-kicker">{progress?.gave_up ? 'Your surprise' : 'Solved! Your surprise'}</span>
                <p className="day-reward-text">{progress?.reward}</p>
                <ThanksBox day={day} />
                <MemoryBox day={day} />
                <DayRecap day={day} solvedAt={progress?.solved_at} />
              </div>
            ) : (
              <DayHelp day={day} progress={progress} />
            )}
          </div>
        )}
      </section>

      <nav className="day-pager" aria-label="Other days">
        {prev ? (
          <button onClick={() => openDayPage(prev)}>← Day {prev}</button>
        ) : (
          <span />
        )}
        {next ? <button onClick={() => openDayPage(next)}>Day {next} →</button> : <span />}
      </nav>
    </article>
  );
}

/** The admin preview bar: jump to any step of a chain, start over, or leave preview mode. */
function PracticeBar({
  steps,
  step,
  solved,
  onStep,
  onExit,
}: {
  steps: string[] | null;
  step: number;
  solved: boolean;
  onStep: (step: number) => void;
  onExit: () => void;
}) {
  const label = (k: string) => GAME_KINDS.find((g) => g.id === k)?.label.split(' (')[0] ?? k;
  return (
    <div className="practice-bar">
      <p className="practice-head">
        <strong>🛠️ Preview mode</strong> · nothing you do here is saved
      </p>
      {steps && steps.length > 0 && (
        <div className="practice-steps" role="group" aria-label="Jump to a step">
          {steps.map((k, i) => (
            <button key={i} type="button" className={i === step && !solved ? 'is-on' : ''} onClick={() => onStep(i)}>
              {i + 1}. {label(k)}
            </button>
          ))}
        </div>
      )}
      <div className="practice-actions">
        <button type="button" className="admin-link" onClick={() => onStep(0)}>
          ↺ Start over
        </button>
        <button type="button" className="admin-link" onClick={onExit}>
          Show my real progress
        </button>
      </div>
    </div>
  );
}
