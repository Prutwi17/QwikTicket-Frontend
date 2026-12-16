import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import SeatGrid from "../components/SeatGrid";
import PriceBreakdown, { type SeatLine } from "../components/PriceBreakdown";
import { useAuth } from "../context/AuthContext";
import { useSeatLock } from "../context/SeatLockContext";
import { api, statusOf } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { subscribeSeats } from "../lib/realtime";
import { toast } from "../lib/toastBus";
import type { QuoteResponse, SeatEvent, SeatMapResponse, SeatMapSeat, SeatStatus } from "../types/api";

const POLL_MS = 5000;

/** Applies a WebSocket seat event onto the local map (pure). */
function applyEvent(prev: SeatMapResponse, ev: SeatEvent): SeatMapResponse {
  if (ev.type === "AVAILABILITY_COUNT" && typeof ev.available === "number") {
    return { ...prev, availableSeats: ev.available };
  }
  if (!ev.seats || ev.seats.length === 0) return prev;

  const patch = new Map(ev.seats.map((s) => [s.seatId, s]));
  const rows = prev.rows.map((row) => ({
    ...row,
    seats: row.seats.map((seat): SeatMapSeat => {
      const hit = patch.get(seat.seatId);
      if (!hit || hit.status === seat.status) return seat;
      return {
        ...seat,
        status: hit.status,
        price: hit.price || seat.price,
        secondsUntilFree: hit.status === "LOCKED" ? seat.secondsUntilFree : null,
      };
    }),
  }));

  const available = rows
    .flatMap((r) => r.seats)
    .filter((s) => s.status === "AVAILABLE").length;

  return { ...prev, rows, availableSeats: available };
}

export default function SeatMapPage() {
  const { showId: showIdParam } = useParams();
  const showId = Number(showIdParam);
  const validShowId = Number.isInteger(showId) && showId > 0;
  const navigate = useNavigate();
  const { user } = useAuth();
  const lock = useSeatLock();

  const [map, setMap] = useState<SeatMapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set()); // physical seatIds
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [live, setLive] = useState(false);

  /** True once the user has intentionally moved on (checkout) — the hold survives. */
  const keepHoldRef = useRef(false);
  const hold = lock.hold;
  const holdRef = useRef(hold);
  holdRef.current = hold;

  /* ---------------- seat map loading + refresh ---------------- */

  const loadMap = useCallback(() => {
    if (!validShowId) {
      setError("This show no longer exists.");
      return Promise.resolve(null);
    }
    return api
      .get<SeatMapResponse>(`/api/shows/${showId}/seats`, { skipErrorToast: true })
      .then(({ data }) => {
        setMap(data);
        setError(null);
        return data;
      })
      .catch((err: unknown) => {
        if (statusOf(err) === 404 || statusOf(err) === 400) setError("This show no longer exists.");
        else setError("Could not load the seat map. Retrying…");
        return null;
      });
  }, [showId, validShowId]);

  useEffect(() => {
    setMap(null);
    setSelected(new Set());
    setQuote(null);
    void loadMap();
  }, [loadMap]);

  /* ---------------- real-time: WS first, polling as fallback ---------------- */

  useEffect(() => {
    if (!validShowId) return;
    const handle = subscribeSeats(
      showId,
      (ev) => setMap((prev) => (prev ? applyEvent(prev, ev) : prev)),
      (connected) => setLive(connected),
    );
    return () => handle.close();
  }, [showId, validShowId]);

  useEffect(() => {
    if (live || !validShowId) return; // socket is delivering; polling would just add noise
    const timer = window.setInterval(() => void loadMap(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [live, loadMap, validShowId]);

  /* ---------------- restore an existing hold for this show ---------------- */

  useEffect(() => {
    if (!map) return;
    const current = holdRef.current;
    if (!current || current.showId !== showId) return;
    const availableIds = new Set(map.rows.flatMap((r) => r.seats.map((s) => s.seatId)));
    const restore = current.seatIds.filter((id) => availableIds.has(id));
    setSelected((prev) => (prev.size > 0 ? prev : new Set(restore)));
    // Only on first map load for this show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map === null, showId]);

  /* ---------------- selection → server hold ---------------- */

  const syncErrorRef = useRef(false);

  const toggleSeat = async (seat: SeatMapSeat) => {
    const next = new Set(selected);
    if (next.has(seat.seatId)) next.delete(seat.seatId);
    else next.add(seat.seatId);
    setSelected(next);
    setQuote(null);

    if (next.size === 0) {
      await lock.clear();
      return;
    }

    try {
      const result = await lock.sync(showId, [...next]);
      if (result.rejected.length > 0) {
        const lost = new Set(result.rejected.map((r) => r.seatId));
        setSelected((prev) => {
          const p = new Set(prev);
          lost.forEach((id) => p.delete(id));
          return p;
        });
        toast.error(
          result.rejected.map((r) => `${r.label} — ${r.reason}`).join(", "),
          "Some seats went fast",
        );
      }
      syncErrorRef.current = false;
    } catch {
      const current = holdRef.current;
      if (current && current.showId === showId) {
        setSelected(new Set(current.seatIds));
      } else {
        setSelected(new Set());
      }
      await loadMap();
    }
  };

  const clearSelection = async () => {
    setSelected(new Set());
    setQuote(null);
    await lock.clear();
    void loadMap();
  };

  /* ---------------- pricing quote ---------------- */

  const seatIdKey = useMemo(() => [...selected].sort((a, b) => a - b).join(","), [selected]);

  /** Bumped per quote request so a slow older response can't overwrite a newer one. */
  const quoteReqRef = useRef(0);

  useEffect(() => {
    const reqId = (quoteReqRef.current += 1);
    if (!seatIdKey) {
      setQuote(null);
      return;
    }
    setQuote(null);
    const seatIds = seatIdKey.split(",").map(Number);
    const timer = window.setTimeout(() => {
      api
        .post<QuoteResponse>("/api/pricing/quote", { showId, seatIds })
        .then(({ data }) => {
          if (reqId === quoteReqRef.current) setQuote(data);
        })
        .catch(() => {
          if (reqId === quoteReqRef.current) setQuote(null);
        });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [seatIdKey, showId]);

  /* ---------------- seat statuses for pruning lost selections ---------------- */

  const seatStatus = useMemo(() => {
    const m = new Map<number, SeatStatus>();
    map?.rows.forEach((r) => r.seats.forEach((s) => m.set(s.seatId, s.status)));
    return m;
  }, [map]);

  // A seat someone else booked (or blocked) can no longer be ours.
  useEffect(() => {
    if (selected.size === 0) return;
    setSelected((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const id of prev) {
        const st = seatStatus.get(id);
        if (st === "BOOKED" || st === "BLOCKED") {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [seatStatus, selected.size]);

  // Hold expired with nothing in flight → the optimistic selection must go too.
  useEffect(() => {
    if (!hold && !lock.busy && selected.size > 0) {
      setSelected(new Set());
    }
  }, [hold, lock.busy, selected.size]);

  /* ---------------- unmount: give the hold back unless heading to checkout ---------------- */

  useEffect(() => {
    return () => {
      if (!keepHoldRef.current) void lock.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- derived ---------------- */

  const seatLines = useMemo<SeatLine[]>(() => {
    if (!map) return [];
    const byId = new Map<number, SeatMapSeat>();
    map.rows.forEach((r) => r.seats.forEach((s) => byId.set(s.seatId, s)));
    return [...selected]
      .map((id) => byId.get(id))
      .filter((s): s is SeatMapSeat => s !== undefined)
      .map((s) => ({ label: s.label, sub: s.seatType, amount: s.price }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [selected, map]);

  const goToCheckout = () => {
    keepHoldRef.current = true;
    navigate(`/shows/${showId}/checkout`);
  };

  if (error && !map) {
    return (
      <div className="container page">
        <div className="error-banner">{error}</div>
        <div className="row" style={{ marginTop: "1rem" }}>
          <button type="button" className="btn btn-ghost" onClick={() => void loadMap()}>
            Retry
          </button>
          <Link className="btn btn-ghost" to="/">
            Back to movies
          </Link>
        </div>
      </div>
    );
  }

  if (!map) {
    return (
      <div className="loading-block">
        <span className="spinner" />
        Loading seat map…
      </div>
    );
  }

  const holdActive = hold?.showId === showId && lock.secondsLeft > 0;

  return (
    <div className="container page">
      <div className="row-between" style={{ marginBottom: "1.25rem", flexWrap: "wrap" }}>
        <div>
          <div className="small faint">{map.theatreName} · {map.city}</div>
          <h1 style={{ marginBottom: 0 }}>{map.movieTitle}</h1>
          <div className="small muted">
            {formatDateTime(map.startTime)} · {map.screenName}
          </div>
        </div>
        <div className="row">
          <span className={`badge ${live ? "badge-success" : "badge-info"}`}>
            {live ? "● Live" : "● Polling"}
          </span>
          <span className="chip">{map.availableSeats} of {map.totalSeats} available</span>
        </div>
      </div>

      {error && <div className="error-banner" style={{ marginBottom: "1rem" }}>{error}</div>}

      <div className="seat-layout">
        <div className="seat-stage">
          <SeatGrid
            rows={map.rows}
            aisleAfterSeat={map.aisleAfterSeat ?? null}
            syncedAt={map.serverTime}
            selectedIds={selected}
            onToggle={(seat) => void toggleSeat(seat)}
            busy={lock.busy}
          />
        </div>

        <aside className="stack">

          {seatLines.length > 0 ? (
            <PriceBreakdown
              heading="Your selection"
              seatLines={seatLines}
              ticketSubtotal={quote?.ticketSubtotal ?? "0"}
              convenienceFee={quote?.convenienceFee ?? "0"}
              convenienceFeeNote={quote?.convenienceFeeNote}
              taxes={quote?.taxes ?? []}
              taxTotal={quote?.taxTotal}
              total={quote?.total ?? "0"}
              notes={
                <>
                  {quote?.cancellationNote && (
                    <div className="note">{quote.cancellationNote}</div>
                  )}
                  {!quote && <div className="note">Calculating the exact price…</div>}
                </>
              }
              footer={
                <div className="stack" style={{ gap: "0.6rem" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg btn-block"
                    disabled={!quote || selected.size === 0 || !holdActive}
                    onClick={goToCheckout}
                  >
                    {user ? "Proceed to pay" : "Sign in to book"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-block"
                    onClick={() => void clearSelection()}
                    disabled={selected.size === 0}
                  >
                    Clear selection
                  </button>
                  {!holdActive && selected.size > 0 && (
                    <div className="note center">Your selection timed out — tap the seats again.</div>
                  )}
                </div>
              }
            />
          ) : (
            <div className="card">
              <strong>Pick your seats</strong>
              <p className="small muted" style={{ marginBottom: 0, marginTop: "0.4rem" }}>
                Tap any available seat — prices are shown in full, including convenience fee
                and GST, before you commit.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
