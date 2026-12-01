import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { formatDateTime, formatINR } from "../lib/format";
import type { BookingDetailDto } from "../types/api";

const STATUS_BADGE: Record<string, string> = {
  CONFIRMED: "badge-success",
  PENDING_PAYMENT: "badge-accent",
  CANCELLED: "badge-danger",
  EXPIRED: "badge-danger",
  PAYMENT_FAILED: "badge-danger",
};

export default function MyBookings() {
  const [bookings, setBookings] = useState<BookingDetailDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<BookingDetailDto[]>("/api/bookings")
      .then(({ data }) => {
        if (!cancelled) setBookings(data);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load your bookings.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page-narrow">
      <h1>My bookings</h1>

      {loading ? (
        <div className="loading-block">
          <span className="spinner" />
          Loading bookings…
        </div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : bookings.length === 0 ? (
        <div className="empty">
          <h3>No bookings yet</h3>
          <p className="muted">Seats you book will show up here with their QR tickets.</p>
          <Link className="btn btn-primary" to="/">
            Browse movies
          </Link>
        </div>
      ) : (
        <div className="stack">
          {bookings.map((b) => (
            <Link key={b.id} to={`/bookings/${b.bookingRef}`} className="panel" style={{ display: "block" }}>
              <div className="panel-body row-between" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <div className="row" style={{ gap: "0.5rem" }}>
                    <strong>{b.movieTitle}</strong>
                    <span className={`badge ${STATUS_BADGE[b.status] ?? ""}`}>
                      {b.status.replace(/_/g, " ").toLowerCase()}
                    </span>
                  </div>
                  <div className="small muted">
                    {b.theatreName} · {b.city} · {b.screenName}
                  </div>
                  <div className="small faint">
                    {formatDateTime(b.showStartTime)} · {b.seatsCount} seat
                    {b.seatsCount > 1 ? "s" : ""} (
                    {b.seats.map((s) => s.label).join(", ")})
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="mono" style={{ fontWeight: 700 }}>
                    {formatINR(b.totalAmount)}
                  </div>
                  <div className="small faint mono">#{b.bookingRef}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
