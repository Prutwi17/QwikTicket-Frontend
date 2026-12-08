import type { SeatMapRow, SeatMapSeat } from "../types/api";
import { formatCountdown } from "../lib/format";

interface Props {
  rows: SeatMapRow[];
  aisleAfterSeat?: number | null;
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
export default function SeatGrid({ rows, aisleAfterSeat, selectedIds, onToggle, busy }: Props) {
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
                  title={`${seat.label} · ₹${seat.price} · ${selected ? "your selection" : seat.status === "LOCKED" ? "held by another" : seat.status === "BOOKED" ? "booked" : "available"}`}
                  onClick={() => click(seat, selected)}
                >
                  {seat.seatNumber}
                  {seat.status === "LOCKED" && !selected && seat.secondsUntilFree != null && (
                    <span className="seat-timer">{formatCountdown(seat.secondsUntilFree)}</span>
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
