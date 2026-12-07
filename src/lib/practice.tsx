import { useCallback, useContext, useMemo, type ReactNode } from 'react';
import { supabase } from './supabase';
import { ProgressContext, useProgress, type DayProgress, type SubmitResult } from './progress';
import { ViewAsContext, useViewAs } from './viewAs';
import { useAuth } from './auth';
import { useCalendars } from './calendars';

/** A fresh, unsolved day (optionally starting at a chain step). */
export const practiceStart = (day: number, step = 0): DayProgress => ({
  day,
  attempts: 0,
  solved_at: null,
  reward: null,
  hint: null,
  badge_letter: null,
  chain_step: step,
  gave_up: false,
});

/**
 * The admin's preview of a day: the games run as for a player who hasn't started, but
 * answers are checked on the server without saving anything (the same no-save checks as
 * "View as"). Your real progress is untouched.
 */
export function PracticeProvider({
  day,
  progress,
  onProgress,
  children,
}: {
  day: number;
  progress: DayProgress;
  onProgress: (p: DayProgress) => void;
  children: ReactNode;
}) {
  const parent = useProgress();
  const viewAsParent = useContext(ViewAsContext);
  const { profile } = useAuth();
  const { currentId: calendarId } = useCalendars();
  const me = profile?.id ?? '';

  const submit = useCallback(
    async (d: number, answer: string): Promise<SubmitResult> => {
      const { data, error } = await supabase.rpc('admin_view_as_check', {
        p_user: me,
        p_day: d,
        p_answer: answer,
        p_step: progress.chain_step ?? 0,
        p_attempts: progress.attempts,
        p_calendar: calendarId,
      });
      if (error) throw new Error(error.message);
      const r = data as SubmitResult;
      onProgress({ ...progress, ...r, day: d });
      return r;
    },
    [me, progress, calendarId, onProgress],
  );
  const giveUp = useCallback(async () => {
    onProgress({ ...progress, solved_at: new Date().toISOString(), gave_up: true });
  }, [progress, onProgress]);

  const value = useMemo(
    () => ({ ...parent, byDay: { ...parent.byDay, [day]: progress }, submit, giveUp }),
    [parent, day, progress, submit, giveUp],
  );
  // Games that talk to the server themselves (hot & cold, hangman) use the no-save
  // "view as" calls when a player is being previewed: here, that player is you.
  const viewAs = useMemo(
    () => ({ ...viewAsParent, viewAs: { id: me, name: profile?.display_name ?? 'You', calendarId, theme: null } }),
    [viewAsParent, me, profile?.display_name, calendarId],
  );
  return (
    <ProgressContext.Provider value={value}>
      <ViewAsContext.Provider value={viewAs}>{children}</ViewAsContext.Provider>
    </ProgressContext.Provider>
  );
}

/** Admins get the preview mode on a day opened from the editor (not while viewing as a player). */
export function usePracticeAvailable(fromEditor: boolean) {
  const { profile } = useAuth();
  const { viewAs } = useViewAs();
  return fromEditor && Boolean(profile?.is_admin) && !viewAs;
}

/** Forget half-played preview boards (Wordle rows, hangman letters…) so a preview starts fresh. */
export function clearPracticeBoards(userId: string | undefined) {
  if (!userId) return;
  try {
    Object.keys(localStorage)
      .filter((k) => k.includes(`-as-${userId}-`))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}
