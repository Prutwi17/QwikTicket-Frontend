import type { ReactNode } from "react";
import type { TaxLine } from "../types/api";
import { formatINR } from "../lib/format";

export interface SeatLine {
  label: string;
  sub?: string;
  amount: string;
}

interface Props {
  heading?: string;
  /** Per-seat lines, shown only when there is more than one seat. */
  seatLines?: SeatLine[];
  /**
   * Explicit ticket count for callers that don't have per-seat lines (checkout
   * only holds seat ids). Falls back to `seatLines.length`, then 1.
   */
  ticketCount?: number;
  ticketSubtotal: string;
  convenienceFee: string;
  convenienceFeeNote?: string;
  taxes: TaxLine[];
  taxTotal?: string;
  total: string;
  footer?: ReactNode;
  notes?: ReactNode;
  /**
   * The panel sticks to the top of the viewport — perfect as a checkout sidebar,
   * but on a single-column page it would paint over anything rendered after it
   * (the cancel confirmation). Pass {@code false} while such content is open.
   */
  sticky?: boolean;
}

/**
 * The itemised price breakdown: ticket value, convenience fee and each statutory
 * tax half on its own line, then the total. Deliberately identical wording on the
 * quote, the checkout and the booking receipt so the numbers never appear to change.
 */
export default function PriceBreakdown({
  heading = "Price details",
  seatLines,
  ticketCount,
  ticketSubtotal,
  convenienceFee,
  convenienceFeeNote,
  taxes,
  taxTotal,
  total,
  footer,
  notes,
  sticky = true,
}: Props) {
  return (
    <div className="price-panel" style={sticky ? undefined : { position: "static" }}>
      <div className="price-head">
        <strong>{heading}</strong>
      </div>
      <div className="price-body">
        {seatLines && seatLines.length > 1 && (
          <div style={{ marginBottom: "0.6rem" }}>
            {seatLines.map((line) => (
              <div className="seat-pill" key={line.label}>
                <span className="pill-label">
                  <strong>{line.label}</strong>
                  {line.sub ? <span className="faint small">{line.sub}</span> : null}
                </span>
                <span className="mono">{formatINR(line.amount)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="price-line sub">
          <span>Tickets ({ticketCount ?? seatLines?.length ?? 1})</span>
          <span className="val">{formatINR(ticketSubtotal)}</span>
        </div>

        <div className="price-line sub">
          <span>
            Convenience fee
            {convenienceFeeNote ? <div className="note">{convenienceFeeNote}</div> : null}
          </span>
          <span className="val">{formatINR(convenienceFee)}</span>
        </div>

        {taxes.map((tax) => (
          <div className="price-line" key={tax.label}>
            <span>{tax.label}</span>
            <span className="val">{formatINR(tax.amount)}</span>
          </div>
        ))}

        {taxTotal !== undefined && (
          <div className="price-line">
            <span>Total tax</span>
            <span className="val">{formatINR(taxTotal)}</span>
          </div>
        )}

        <div className="price-line total">
          <span>Total payable</span>
          <span className="val">{formatINR(total)}</span>
        </div>

        {notes}
        {footer ? <div style={{ marginTop: "1rem" }}>{footer}</div> : null}
      </div>
    </div>
  );
}
