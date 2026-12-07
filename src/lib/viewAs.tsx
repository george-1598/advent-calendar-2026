import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import type { ThemeId } from './theme';

/** The player an admin is previewing the calendar as. */
export interface ViewAsPlayer {
  id: string;
  name: string;
  calendarId: string;
  theme: ThemeId | null;
}

interface ViewAsState {
  /** Set while an admin previews a player's calendar (read-only: nothing is saved). */
  viewAs: ViewAsPlayer | null;
  start: (player: ViewAsPlayer) => void;
  stop: () => void;
  /** Bumped by "Start fresh" so the preview drops the player's real progress. */
  freshRev: number;
  startFresh: () => void;
}

const STORE_KEY = 'advent-view-as';
export const ViewAsContext = createContext<ViewAsState>({ viewAs: null, start: () => {}, stop: () => {}, freshRev: 0, startFresh: () => {} });

function load(): ViewAsPlayer | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as ViewAsPlayer) : null;
  } catch {
    return null;
  }
}

function save(player: ViewAsPlayer | null) {
  try {
    if (player) sessionStorage.setItem(STORE_KEY, JSON.stringify(player));
    else sessionStorage.removeItem(STORE_KEY);
  } catch {
    // ignore: the preview just won't survive a reload
  }
}

/** Kept per tab (sessionStorage), so closing the tab always ends the preview. */
export function ViewAsProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [stored, setStored] = useState<ViewAsPlayer | null>(load);
  const [freshRev, setFreshRev] = useState(0);
  const start = useCallback((player: ViewAsPlayer) => {
    save(player);
    setStored(player);
    setFreshRev(0);
  }, []);
  const stop = useCallback(() => {
    save(null);
    setStored(null);
  }, []);
  const startFresh = useCallback(() => {
    // Also forget half-played games (Wordle rows, hangman letters…) saved for this preview.
    if (stored) {
      try {
        Object.keys(localStorage)
          .filter((k) => k.includes(`-as-${stored.id}-`))
          .forEach((k) => localStorage.removeItem(k));
      } catch {
        // ignore
      }
    }
    setFreshRev((n) => n + 1);
  }, [stored]);
  // Only admins can preview (the server checks too).
  const viewAs = profile?.is_admin ? stored : null;
  const value = useMemo(() => ({ viewAs, start, stop, freshRev, startFresh }), [viewAs, start, stop, freshRev, startFresh]);
  return <ViewAsContext.Provider value={value}>{children}</ViewAsContext.Provider>;
}

export const useViewAs = () => useContext(ViewAsContext);
