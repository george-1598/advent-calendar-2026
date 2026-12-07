import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { MAIN_CALENDAR, useCalendars } from './calendars';
import { useViewAs } from './viewAs';

export interface DayProgress {
  day: number;
  attempts: number;
  solved_at: string | null;
  reward: string | null;
  hint: string | null;
  badge_letter: string | null;
  /** Multi-step chains: the step the player is on (0-based). */
  chain_step?: number;
  /** The player gave up: the day counts as done, with a grey badge. */
  gave_up?: boolean;
  /** How many hints the day has (they unlock every 3 wrong tries). */
  hint_count?: number;
  /** After giving up: the answer (word games only). */
  answer?: string | null;
}

/** Giving up becomes possible after this many wrong tries. */
export const GIVE_UP_AFTER = 10;

export interface SubmitResult extends Omit<DayProgress, 'day'> {
  correct: boolean;
  /** Wordle: one letter per tile — g (right place), y (wrong place), b (not in word). */
  pattern?: string;
  /** Map pin: how far the guess was from the spot. */
  distance_m?: number;
  /** Quiz / timeline: how many were right. */
  right?: number;
  total?: number;
  /** Chains: "correct" is about this step; "solved" is about the whole day. */
  solved?: boolean;
}

/** A hint sent to the player, or a thank-you the player sent. */
export interface Note {
  id: number;
  day: number;
  kind: 'hint' | 'thanks';
  emoji: string | null;
  body: string | null;
  from_name: string | null;
  created_at: string;
  read_at: string | null;
}

interface ProgressState {
  byDay: Record<number, DayProgress>;
  solvedCount: number;
  submit: (day: number, answer: string) => Promise<SubmitResult>;
  giveUp: (day: number) => Promise<void>;
  /** Open days that already have a quest (null until loaded). Others are "work in progress". */
  ready: Set<number> | null;
  notes: Note[];
  refreshNotes: () => void;
}

export const ProgressContext = createContext<ProgressState | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { currentId: calendarId } = useCalendars();
  // An admin previewing a player: load that player's data, and keep answers in memory only.
  const { viewAs, freshRev } = useViewAs();
  const viewAsId = viewAs?.id;
  const [byDay, setByDay] = useState<Record<number, DayProgress>>({});
  const [ready, setReady] = useState<Set<number> | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  // Reload just the notes (after sending a thank-you or reading a hint).
  const refreshNotes = useCallback(() => {
    if (viewAsId) return;
    supabase.rpc('my_notes', { p_calendar: calendarId }).then(({ data, error }) => {
      if (!error && Array.isArray(data)) setNotes(data as Note[]);
    });
  }, [calendarId, viewAsId]);

  // Which open days are filled in: on load, when coming back to the app, and every few minutes,
  // so a day the creator adds later shows up without a reload.
  useEffect(() => {
    setReady(null);
    setNotes([]);
    // Local development only (?nologin): load without a session so the calendar can be previewed.
    const devPreview = import.meta.env.DEV && new URLSearchParams(window.location.search).has('nologin');
    if (!userId && !devPreview) return;
    let cancelled = false;
    const load = () => {
      const readyDays = viewAsId
        ? supabase.rpc('admin_view_as_ready', { p_user: viewAsId, p_calendar: calendarId })
        : supabase.rpc('ready_days', { p_calendar: calendarId });
      readyDays.then(({ data, error }) => {
        if (!cancelled && !error && Array.isArray(data)) setReady(new Set(data as number[]));
      });
      // Notes (hints sent, thank-yous) aren't part of the preview: reading them would mark them read.
      if (viewAsId) return;
      supabase.rpc('my_notes', { p_calendar: calendarId }).then(({ data, error }) => {
        if (!cancelled && !error && Array.isArray(data)) setNotes(data as Note[]);
      });
    };
    load();
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    const id = window.setInterval(load, 3 * 60 * 1000);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(id);
    };
  }, [userId, calendarId, viewAsId]);

  useEffect(() => {
    setByDay({});
    if (!userId) return;
    // "Start fresh" in a preview: play the player's days as if none were done yet.
    if (viewAsId && freshRev > 0) return;
    let cancelled = false;
    const request = viewAsId
      ? supabase.rpc('admin_view_as_progress', { p_user: viewAsId, p_calendar: calendarId })
      : supabase.rpc('get_my_progress', { p_calendar: calendarId });
    // Days the organiser reset for this player: forget boards this device saved for them.
    if (!viewAsId) {
      supabase.rpc('my_day_resets', { p_calendar: calendarId }).then(({ data, error }) => {
        if (!error && Array.isArray(data)) forgetResetDays(calendarId, data as { day: number; reset_at: string }[]);
      });
    }
    request.then(({ data, error }) => {
      if (cancelled || error || !data) return;
      const rows = data as DayProgress[];
      setByDay(Object.fromEntries(rows.map((row) => [row.day, row])));
    });
    return () => {
      cancelled = true;
    };
  }, [userId, calendarId, viewAsId, freshRev]);

  const store = (day: number, result: SubmitResult) =>
    setByDay((prev) => ({
      ...prev,
      [day]: {
        day,
        attempts: result.attempts,
        solved_at: result.solved_at,
        reward: result.reward,
        hint: result.hint,
        badge_letter: result.badge_letter,
        chain_step: result.chain_step,
        gave_up: result.gave_up,
        hint_count: result.hint_count,
        answer: result.answer,
      },
    }));

  const submit = useCallback(async (day: number, answer: string) => {
    const now = byDay[day];
    const { data, error } = viewAsId
      ? await supabase.rpc('admin_view_as_check', {
          p_user: viewAsId,
          p_day: day,
          p_answer: answer,
          p_step: now?.chain_step ?? 0,
          p_attempts: now?.attempts ?? 0,
          p_calendar: calendarId,
        })
      : await supabase.rpc('submit_answer', { p_day: day, p_answer: answer, p_calendar: calendarId });
    if (error) throw new Error(error.message);
    const result = data as SubmitResult;
    store(day, result);
    return result;
  }, [calendarId, viewAsId, byDay]);

  const giveUp = useCallback(async (day: number) => {
    const { data, error } = viewAsId
      ? await supabase.rpc('admin_view_as_give_up', { p_user: viewAsId, p_day: day, p_attempts: byDay[day]?.attempts ?? 0, p_calendar: calendarId })
      : await supabase.rpc('give_up', { p_day: day, p_calendar: calendarId });
    if (error) throw new Error(error.message);
    store(day, data as SubmitResult);
  }, [calendarId, viewAsId, byDay]);

  const solvedCount = Object.values(byDay).filter((p) => p.solved_at).length;

  return (
    <ProgressContext.Provider value={{ byDay, solvedCount, submit, giveUp, ready, notes, refreshNotes }}>{children}</ProgressContext.Provider>
  );
}

export function useProgress(): ProgressState {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}

/**
 * After an organiser resets a day, clear what this device saved for it (half-played
 * Wordle rows, hangman letters, Einstein notes, the door animation), once per reset.
 */
function forgetResetDays(calendarId: string, resets: { day: number; reset_at: string }[]) {
  try {
    const cal = calendarId === MAIN_CALENDAR ? '' : `${calendarId}-`;
    for (const r of resets) {
      const seenKey = `advent-reset-${calendarId}-${r.day}`;
      if (localStorage.getItem(seenKey) === r.reset_at) continue;
      const prefixes = ['wordle', 'hangman', 'einstein'].map((g) => `advent-${g}-${cal}${r.day}-`);
      Object.keys(localStorage)
        .filter((k) => prefixes.some((p) => k.startsWith(p)) || k === `advent-door-${calendarId}-${r.day}`)
        .forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(seenKey, r.reset_at);
    }
  } catch {
    // storage unavailable: nothing saved to forget
  }
}
