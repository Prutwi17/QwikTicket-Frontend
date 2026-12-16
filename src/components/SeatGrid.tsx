import { useEffect, useMemo, useRef, useState } from "react";
import type { SeatMapRow, SeatMapSeat } from "../types/api";
import { formatCountdown } from "../lib/format";

interface Props {
  rows: SeatMapRow[];
  aisleAfterSeat?: number | null;
  syncedAt?: string;
  selectedIds: Set<number>;
  onToggle: (seat: SeatMapSeat) => void;
  /** True while a lock request is in flight — stops double-clicks. */
  busy?: boolean;
}

function seatClass(seat: SeatMapSeat, selected: boolean, aisle: boolean): string {
  const base = `seat${aisle ? " aisle-start" : ""}`;
  if (selected) return `${base} selected`;
  if (seat.status === "LOCKED") return `${base} locked`;
  if (seat.status === "BOOKED") return `${base} booked`;
  if (seat.status === "BLOCKED") return `${base} blocked`;
  return base;
}

/**
 * The interactive auditorium grid. Row labels sit on both edges, the aisle gap is
 * honoured via `aisleAfterSeat`, and someone else's hold shows a live countdown.
 */
export default function SeatGrid({ rows, aisleAfterSeat, syncedAt, selectedIds, onToggle, busy }: Props) {
  /* The WS feed carries no timer, so a foreign hold's countdown is ticked
     locally. Each locked seat's value is anchored to an absolute expiry the
     first time it is seen (or whenever the payload supplies a fresh
     secondsUntilFree), then counted down once a second. */
  const [, setTick] = useState(0);
  const expiriesRef = useRef(new Map<number, { src: number; at: number }>());

  const hasForeignHold = useMemo(
    () =>
      rows.some((row) =>
        row.seats.some(
          (s) => s.status === "LOCKED" && s.secondsUntilFree != null && !selectedIds.has(s.seatId),
        ),
      ),
    [rows, selectedIds],
  );

  useEffect(() => {
    if (!hasForeignHold) return;
    const timer = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [hasForeignHold]);

  // Refresh local countdown anchors whenever a fresh server snapshot (`syncedAt`)
  // arrives, or clear seats that are no longer locked.
  useEffect(() => {
    const now = Date.now();
    rows.forEach((row) =>
      row.seats.forEach((s) => {
        if (s.status !== "LOCKED" || s.secondsUntilFree == null) {
          expiriesRef.current.delete(s.seatId);
        } else {
          expiriesRef.current.set(s.seatId, {
            src: s.secondsUntilFree,
            at: now + s.secondsUntilFree * 1000,
          });
        }
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncedAt]);

  useEffect(() => {
    rows.forEach((row) =>
      row.seats.forEach((s) => {
        if (s.status !== "LOCKED" || s.secondsUntilFree == null) {
          expiriesRef.current.delete(s.seatId);
        }
      }),
    );
  }, [rows]);

  const secondsLeft = (seat: SeatMapSeat): number => {
    const now = Date.now();
    const rec = expiriesRef.current.get(seat.seatId);
    if (!rec) {
      return seat.secondsUntilFree ?? 0;
    }
    return Math.max(0, Math.round((rec.at - now) / 1000));
  };

  const click = (seat: SeatMapSeat, selected: boolean) => {
    if (busy) return;
    if (!selected && seat.status !== "AVAILABLE") return;
    onToggle(seat);
  };

  return (
    <div>
      <div className="screen-bar">
        <div className="bar" />
        <div className="cap">Screen this way</div>
      </div>

      <div className="seat-grid" role="group" aria-label="Seat map">
        {rows.map((row) => (
          <div className="seat-row" key={row.rowLabel}>
            <span className="row-label">{row.rowLabel}</span>
            {row.seats.map((seat) => {
              const selected = selectedIds.has(seat.seatId);
              const aisle =
                aisleAfterSeat != null && seat.seatNumber === aisleAfterSeat + 1;
              const disabled = !selected && seat.status !== "AVAILABLE";
              return (
                <button
                  key={seat.showSeatId}
                  type="button"
                  className={seatClass(seat, selected, aisle)}
                  disabled={disabled || busy}
                  aria-pressed={selected}
                  aria-label={`${seat.label}, ${selected ? "selected" : seat.status.toLowerCase()}, ₹${seat.price}`}
                  title={`${seat.label} · ₹${seat.price} · ${selected ? "your selection" : seat.status === "LOCKED" ? "held by another" : seat.status === "BOOKED" ? "booked" : seat.status === "BLOCKED" ? "not available" : "available"}`}
                  onClick={() => click(seat, selected)}
                >
                  {seat.seatNumber}
                  {seat.status === "LOCKED" && !selected && seat.secondsUntilFree != null && (
                    <span className="seat-timer">{formatCountdown(secondsLeft(seat))}</span>
                  )}
                </button>
              );
            })}
            <span className="row-label">{row.rowLabel}</span>
          </div>
        ))}
      </div>

      <div className="legend">
        <span className="legend-item">
          <span className="legend-swatch" /> Available
        </span>
        <span className="legend-item">
          <span className="legend-swatch selected" /> Your selection
        </span>
        <span className="legend-item">
          <span className="legend-swatch locked" /> Held by someone
        </span>
        <span className="legend-item">
          <span className="legend-swatch booked" /> Booked
        </span>
      </div>
    </div>
  );
}
