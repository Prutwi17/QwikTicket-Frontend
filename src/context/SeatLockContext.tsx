import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, statusOf } from "../lib/api";
import type { LockRejection, LockResponse, LockStatusResponse, SeatMapSeat } from "../types/api";

/** The seat hold currently owned by this browser, if any. Survives navigation. */
export interface Hold {
  showId: number;
  lockToken: string;
  seatIds: number[];
  expiresAtMs: number;
  /** Server-minus-client clock skew (ms) from the last lock response; absent = unknown. */
  clockOffsetMs?: number;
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
    // Skew-aware: a client clock ahead of the server must not drop a live hold.
    if (parsed.expiresAtMs <= serverNow(parsed)) return null; // already lapsed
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

/**
 * Server clock minus client clock (ms). `expiresAt - secondsRemaining` is the
 * server's "now" when it replied, so a skewed client clock can't make the
 * countdown start at zero. Undefined when the response has no usable numbers.
 */
function serverClockOffset(expiresAt: string, secondsRemaining: number | undefined): number | undefined {
  const expires = Date.parse(expiresAt);
  if (Number.isNaN(expires) || typeof secondsRemaining !== "number") return undefined;
  return expires - secondsRemaining * 1000 - Date.now();
}

/** Now on the hold's clock (skew-corrected; plain client time when unknown). */
function serverNow(hold: Hold): number {
  return Date.now() + (hold.clockOffsetMs ?? 0);
}

export function SeatLockProvider({ children }: { children: ReactNode }) {
  const [hold, setHold] = useState<Hold | null>(() => loadHold());
  const [, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  const holdRef = useRef<Hold | null>(hold);
  holdRef.current = hold;

  /** Serialises every mutation so rapid clicks cannot interleave requests. */
  const chainRef = useRef<Promise<unknown>>(Promise.resolve());
  /** Ops queued or running — `busy` only clears once the chain fully settles. */
  const pendingOpsRef = useRef(0);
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
      pendingOpsRef.current += 1;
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
          // Seed the skew so the countdown is measured on the server's clock.
          clockOffsetMs: serverClockOffset(data.expiresAt, data.secondsRemaining),
        });
        return { accepted: data.seats, rejected: data.rejected };
      });

      // Only the last queued op may clear `busy` — an earlier one finishing
      // must not un-disable the grid while a second request is still in flight.
      return work.finally(() => {
        pendingOpsRef.current -= 1;
        if (pendingOpsRef.current === 0) setBusy(false);
      });
    },
    [commit, runExclusive],
  );

  const renew = useCallback(() => {
    return runExclusive(async () => {
      const current = holdRef.current;
      if (!current || current.seatIds.length === 0) return;
      try {
        const { data } = await api.post<LockResponse>(
          "/api/locks",
          {
            showId: current.showId,
            seatIds: current.seatIds,
            lockToken: current.lockToken,
          },
          { skipErrorToast: true },
        );
        commit({
          showId: current.showId,
          lockToken: data.lockToken,
          seatIds: data.seats.map((s) => s.seatId),
          expiresAtMs: Date.parse(data.expiresAt),
          clockOffsetMs: serverClockOffset(data.expiresAt, data.secondsRemaining) ?? current.clockOffsetMs,
        });
      } catch (err) {
        const status = statusOf(err);
        // Only definitive 4xx (expired / gone) drops the local hold; transient
        // network blips or 5xx keep the hold alive so checkout isn't aborted mid-flow.
        if (status !== undefined && status >= 400 && status < 500) {
          commit(null);
        }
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

  /* A hold restored from localStorage must still exist server-side. Revalidate
     it once at start-up: active → refresh the countdown from the server's own
     numbers; 404/expired → drop it. Queued behind `runExclusive` so it cannot
     race the user's first interaction, and re-checked by token in case a
     sync/clear already replaced the hold while the request was in flight. */
  const revalidatedRef = useRef(false);
  useEffect(() => {
    if (revalidatedRef.current) return;
    revalidatedRef.current = true;
    const stored = holdRef.current;
    if (!stored) return;
    void runExclusive(async () => {
      if (holdRef.current?.lockToken !== stored.lockToken) return;
      try {
        const { data } = await api.get<LockStatusResponse>(`/api/locks/${stored.lockToken}`, {
          skipErrorToast: true,
        });
        if (holdRef.current?.lockToken !== stored.lockToken) return;
        const expires = Date.parse(data.expiresAt);
        commit({
          ...stored,
          showId: data.showId,
          expiresAtMs: Number.isNaN(expires) ? stored.expiresAtMs : expires,
          clockOffsetMs: serverClockOffset(data.expiresAt, data.secondsRemaining) ?? stored.clockOffsetMs,
        });
      } catch (err) {
        const status = statusOf(err);
        // 404 (never existed) / other 4xx (expired) → the hold is gone.
        // Network failures and 5xx leave the local hold alone; the countdown
        // and the periodic renew still govern it.
        if (
          status !== undefined &&
          status >= 400 &&
          status < 500 &&
          holdRef.current?.lockToken === stored.lockToken
        ) {
          commit(null);
        }
      }
    });
  }, [commit, runExclusive]);

  // Another tab releasing (or replacing) the hold must be mirrored here —
  // tab B's unmount `clear()` would otherwise leave this tab paying with a
  // seat hold that no longer exists. Mirror-only: adopt what storage says.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== STORAGE_KEY) return;
      const incoming = loadHold(); // storage already holds the other tab's write
      const current = holdRef.current;
      if (
        incoming?.lockToken !== current?.lockToken ||
        incoming?.expiresAtMs !== current?.expiresAtMs
      ) {
        commit(incoming);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [commit]);

  // Countdown tick, and a periodic renewal while the tab is open.
  useEffect(() => {
    if (!hold) return;
    const timer = window.setInterval(() => {
      // The tick only bumps state, so the lapsed-hold effect below (keyed on
      // `hold`) never re-runs when the countdown crosses zero — check here.
      const current = holdRef.current;
      if (current && current.expiresAtMs <= serverNow(current)) commit(null);
      setTick((n) => n + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hold, commit]);

  useEffect(() => {
    if (!hold) return;
    const timer = window.setInterval(() => void renew(), RENEW_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hold?.lockToken, renew]);

  // Lapsed hold: forget it locally; the server sweeps the row on its own schedule.
  useEffect(() => {
    if (hold && hold.expiresAtMs <= serverNow(hold)) commit(null);
  }, [hold, commit]);

  const secondsLeft = hold ? Math.max(0, Math.round((hold.expiresAtMs - serverNow(hold)) / 1000)) : 0;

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
