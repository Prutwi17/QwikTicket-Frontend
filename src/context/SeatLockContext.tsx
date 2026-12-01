import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "../lib/api";
import type { LockRejection, LockResponse, SeatMapSeat } from "../types/api";

/** The seat hold currently owned by this browser, if any. Survives navigation. */
export interface Hold {
  showId: number;
  lockToken: string;
  seatIds: number[];
  expiresAtMs: number;
}

export interface SyncResult {
  accepted: SeatMapSeat[];
  rejected: LockRejection[];
}

interface SeatLockContextValue {
  hold: Hold | null;
  /** Seconds until the hold lapses; 0 when there is no hold. */
  secondsLeft: number;
  busy: boolean;
  /**
   * Makes the hold match `nextIds` for `showId`: acquires new seats, renews the
   * countdown, and releases anything deselected. Returns exactly what the server
   * granted so the caller can drop contested seats from its own selection.
   */
  sync(showId: number, nextIds: number[]): Promise<SyncResult>;
  /** Pushes the countdown forward without changing the selection. */
  renew(): Promise<void>;
  /** Gives every held seat back. */
  clear(): Promise<void>;
}

const STORAGE_KEY = "qwikticket.hold";
const RENEW_INTERVAL_MS = 60_000;

const SeatLockContext = createContext<SeatLockContextValue | null>(null);

function loadHold(): Hold | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Hold;
    if (!parsed?.lockToken || !Array.isArray(parsed.seatIds)) return null;
    if (parsed.expiresAtMs <= Date.now()) return null; // already lapsed
    return parsed;
  } catch {
    return null;
  }
}

function persist(hold: Hold | null): void {
  try {
    if (hold) localStorage.setItem(STORAGE_KEY, JSON.stringify(hold));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable — the hold simply won't survive a reload */
  }
}

export function SeatLockProvider({ children }: { children: ReactNode }) {
  const [hold, setHold] = useState<Hold | null>(() => loadHold());
  const [, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  const holdRef = useRef<Hold | null>(hold);
  holdRef.current = hold;

  /** Serialises every mutation so rapid clicks cannot interleave requests. */
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());
  const runExclusive = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const next = chainRef.current.then(fn, fn);
    chainRef.current = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }, []);

  const commit = useCallback((next: Hold | null) => {
    holdRef.current = next;
    persist(next);
    setHold(next);
  }, []);

  const sync = useCallback(
    (showId: number, nextIds: number[]): Promise<SyncResult> => {
      setBusy(true);
      const work = runExclusive(async (): Promise<SyncResult> => {
        const current = holdRef.current;
        const sameShow = current?.showId === showId;
        const dropped = sameShow && current ? current.seatIds.filter((id) => !nextIds.includes(id)) : [];

        // The lock endpoint only ever adds/renews — deselection must release first.
        const canReuseToken = sameShow && current !== null && dropped.length === 0;
        const token = canReuseToken && current ? current.lockToken : null;

        if (current && (!sameShow || nextIds.length === 0 || dropped.length > 0)) {
          await api.delete(`/api/locks/${current.lockToken}`);
          commit(null);
        }

        if (nextIds.length === 0) return { accepted: [], rejected: [] };

        const { data } = await api.post<LockResponse>("/api/locks", {
          showId,
          seatIds: nextIds,
          lockToken: token,
        });

        commit({
          showId,
          lockToken: data.lockToken,
          seatIds: data.seats.map((s) => s.seatId),
          expiresAtMs: Date.parse(data.expiresAt),
        });
        return { accepted: data.seats, rejected: data.rejected };
      });

      return work.finally(() => setBusy(false));
    },
    [commit, runExclusive],
  );

  const renew = useCallback(() => {
    return runExclusive(async () => {
      const current = holdRef.current;
      if (!current || current.seatIds.length === 0) return;
      try {
        const { data } = await api.post<LockResponse>("/api/locks", {
          showId: current.showId,
          seatIds: current.seatIds,
          lockToken: current.lockToken,
        });
        commit({
          showId: current.showId,
          lockToken: data.lockToken,
          seatIds: data.seats.map((s) => s.seatId),
          expiresAtMs: Date.parse(data.expiresAt),
        });
      } catch {
        // The hold is gone server-side (expired or swept) — stop pretending otherwise.
        commit(null);
      }
    });
  }, [commit, runExclusive]);

  const clear = useCallback(() => {
    return runExclusive(async () => {
      const current = holdRef.current;
      commit(null);
      if (current) {
        try {
          await api.delete(`/api/locks/${current.lockToken}`);
        } catch {
          /* already gone — nothing to release */
        }
      }
    });
  }, [commit, runExclusive]);

  // Countdown tick, and a periodic renewal while the tab is open.
  useEffect(() => {
    if (!hold) return;
    const timer = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [hold]);

  useEffect(() => {
    if (!hold) return;
    const timer = window.setInterval(() => void renew(), RENEW_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hold?.lockToken, renew]);

  // Lapsed hold: forget it locally; the server sweeps the row on its own schedule.
  useEffect(() => {
    if (hold && hold.expiresAtMs <= Date.now()) commit(null);
  }, [hold, commit]);

  const secondsLeft = hold ? Math.max(0, Math.round((hold.expiresAtMs - Date.now()) / 1000)) : 0;

  return (
    <SeatLockContext.Provider value={{ hold, secondsLeft, busy, sync, renew, clear }}>
      {children}
    </SeatLockContext.Provider>
  );
}

export function useSeatLock(): SeatLockContextValue {
  const ctx = useContext(SeatLockContext);
  if (!ctx) throw new Error("useSeatLock must be used inside <SeatLockProvider>");
  return ctx;
}
