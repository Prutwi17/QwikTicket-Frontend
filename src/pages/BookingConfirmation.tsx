import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BrandMark } from "../components/BrandLogo";
import PriceBreakdown from "../components/PriceBreakdown";
import { api, messageOf, statusOf } from "../lib/api";
import { formatCountdown, formatDateTime, formatINR } from "../lib/format";
import { fetchPaymentConfig, openRazorpayCheckout } from "../lib/razorpay";
import { toast } from "../lib/toastBus";
import type {
  BookingDetailDto,
  CancellationQuoteDto,
  CancelResponse,
  PaymentMethod,
  RazorpayOrderDto,
} from "../types/api";

const STATUS_BADGE: Record<string, string> = {
  CONFIRMED: "badge-success",
  PENDING_PAYMENT: "badge-accent",
  CANCELLED: "badge-danger",
  EXPIRED: "badge-danger",
  PAYMENT_FAILED: "badge-danger",
};

function statusLabel(status: string): string {
  return status.replace(/_/g, " ").toLowerCase();
}

export default function BookingConfirmation() {
  const { ref } = useParams();
  const bookingRef = ref ?? "";

  const [booking, setBooking] = useState<BookingDetailDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  /** Last good payload — a failed refresh must not blank an already-loaded page. */
  const loadedRef = useRef<BookingDetailDto | null>(null);

  const [quote, setQuote] = useState<CancellationQuoteDto | null>(null);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState(0);
  const cancelCardRef = useRef<HTMLDivElement>(null);

  /* Bring the confirmation card into view when it opens — it renders below the
   * price panel, and the sticky header must not clip it. */
  useEffect(() => {
    if (showCancel) {
      cancelCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [showCancel]);

  const load = useCallback(() => {
    return api
      .get<BookingDetailDto>(`/api/bookings/${bookingRef}`)
      .then(({ data }) => {
        loadedRef.current = data;
        setBooking(data);
        setError(null);
        return data;
      })
      .catch((err: unknown) => {
        // Only the first load (nothing on screen yet) may replace the page —
        // a transient hiccup in the 15 s poll keeps the last good booking.
        if (!loadedRef.current) {
          if (statusOf(err) === 404) setError("Booking not found.");
          else setError("Could not load this booking.");
        }
        return null;
      });
  }, [bookingRef]);

  useEffect(() => {
    void load();
  }, [load]);

  /* Pending bookings: tick the countdown locally and refresh from server every 15s. */
  useEffect(() => {
    if (booking?.status !== "PENDING_PAYMENT") {
      setHoldSecondsLeft(0);
      return;
    }
    setHoldSecondsLeft(booking.secondsUntilHoldExpires);
    const tick = window.setInterval(() => {
      setHoldSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    const poll = window.setInterval(() => void load(), 15000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, [booking?.status, booking?.secondsUntilHoldExpires, load]);

  const payNow = async (method: PaymentMethod = "UPI") => {
    if (!booking || paying) return;
    setPaying(true);
    try {
      /* Prefer the live gateway unless the server explicitly says its keys are
         absent — an unreachable config probe must never fall through to a fake
         `outcome: "SUCCESS"` payment. */
      const config = await fetchPaymentConfig().catch(() => null);
      let payload: Record<string, unknown>;
      if (config && config.razorpayConfigured === false) {
        /* Built-in gateway — only reachable on an explicit `false`. */
        payload = { method, outcome: "SUCCESS" };
      } else {
        const { data: order } = await api.post<RazorpayOrderDto>(
          `/api/bookings/${booking.bookingRef}/razorpay-order`,
        );
        const handler = await openRazorpayCheckout({
          keyId: order.keyId,
          orderId: order.orderId,
          amountPaise: order.amountPaise,
          currency: order.currency,
          name: "QwikTicket",
          description: `${booking.seatsCount} seat(s) · ${booking.movieTitle}`,
        });
        if (!handler) {
          toast.info("Payment cancelled. Your seats are still reserved.", "Checkout");
          return;
        }
        payload = {
          method: "RAZORPAY",
          razorpayOrderId: handler.razorpay_order_id,
          razorpayPaymentId: handler.razorpay_payment_id,
          razorpaySignature: handler.razorpay_signature,
        };
      }

      const { data } = await api.post<BookingDetailDto>(
        `/api/bookings/${booking.bookingRef}/pay`,
        payload,
      );
      setBooking(data);
      if (data.status === "CONFIRMED") {
        toast.success("Payment captured. Your tickets are ready.", "Confirmed");
      }
    } catch (err) {
      // Axios errors were already toasted by the interceptor; a plain Error
      // (e.g. checkout.js failed to load) never was — surface it here.
      if (!axios.isAxiosError(err)) {
        toast.error(messageOf(err) ?? "Payment could not be opened.", "Payment failed");
      }
    } finally {
      setPaying(false);
    }
  };

  const openCancel = async () => {
    if (!booking) return;
    try {
      const { data } = await api.get<CancellationQuoteDto>(
        `/api/bookings/${booking.bookingRef}/cancellation-quote`,
      );
      setQuote(data);
      setShowCancel(true);
    } catch {
      /* toasted */
    }
  };

  const confirmCancel = async () => {
    if (!booking || cancelling) return;
    setCancelling(true);
    try {
      const { data } = await api.post<CancelResponse>(
        `/api/bookings/${booking.bookingRef}/cancel`,
        { reason: "Cancelled by customer" },
      );
      setBooking(data.booking);
      setShowCancel(false);
      toast.success(data.message, "Cancelled");
    } catch (err) {
      if (statusOf(err) === 409) {
        setShowCancel(false);
        void load();
      }
    } finally {
      setCancelling(false);
    }
  };

  if (error) {
    return (
      <div className="page-narrow">
        <div className="error-banner">{error}</div>
        <Link className="btn btn-ghost" to="/bookings" style={{ marginTop: "1rem" }}>
          My bookings
        </Link>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="loading-block">
        <span className="spinner" />
        Loading booking…
      </div>
    );
  }

  const isConfirmed = booking.status === "CONFIRMED";
  const isPending = booking.status === "PENDING_PAYMENT";
  const isCancelled = booking.status === "CANCELLED";

  return (
    <div className="page-narrow">
      <Link className="small faint" to="/bookings">
        ← My bookings
      </Link>

      <div className="row-between" style={{ marginTop: "0.6rem", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ marginBottom: "0.2rem" }}>{booking.movieTitle}</h1>
          <div className="small muted">
            {booking.theatreName} · {booking.city} · {booking.screenName}
          </div>
          <div className="small muted">{formatDateTime(booking.showStartTime)}</div>
        </div>
        <div className="row">
          <span className={`badge ${STATUS_BADGE[booking.status] ?? ""}`}>
            {statusLabel(booking.status)}
          </span>
          <span className="chip mono">#{booking.bookingRef}</span>
        </div>
      </div>

      {isPending && (
        <div
          className={`hold-banner${holdSecondsLeft > 0 && holdSecondsLeft <= 60 ? " urgent" : ""}`}
          style={{ marginTop: "1.25rem" }}
        >
          <span>
            {holdSecondsLeft > 0
              ? `Seats reserved · pay within ${formatCountdown(holdSecondsLeft)}`
              : "Reservation hold expired — refresh or pick seats again"}
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={paying || holdSecondsLeft === 0}
            onClick={() => void payNow()}
          >
            {paying ? "Paying…" : `Pay ${formatINR(booking.totalAmount)}`}
          </button>
        </div>
      )}

      {isConfirmed && booking.tickets.length > 0 && (
        <>
          <div className="section-title">
            <h2>Your tickets</h2>
            <span className="small faint">Show this QR at the gate</span>
          </div>
          <p className="note" style={{ marginBottom: "1rem" }}>
            Each seat gets its own QR code — it's your e-ticket. The cinema staff
            scan it at entry to verify the booking and the seat; the alphanumeric
            code below is the same ticket's human-readable fallback if the scanner
            is unavailable. No printing needed.
          </p>
          <div className="ticket-grid">
            {booking.tickets.map((ticket) => (
              <div className="ticket" key={ticket.ticketCode}>
                <div className="ticket-top">
                  <div>
                    <strong>{ticket.seatLabel}</strong>
                    <div className="small faint">{ticket.seatType}</div>
                  </div>
                  <div className="row" style={{ gap: "0.55rem" }}>
                    <span className="ticket-brand" aria-hidden="true">
                      <BrandMark height={15} />
                    </span>
                    <div className="small muted mono">{formatINR(ticket.price)}</div>
                  </div>
                </div>
                <div className="ticket-qr">
                  {ticket.qrDataUrl ? (
                    <img src={ticket.qrDataUrl} alt={`QR code for seat ${ticket.seatLabel}`} />
                  ) : (
                    <div className="qr-missing">QR generating…</div>
                  )}
                  <div className="small faint mono" style={{ wordBreak: "break-all", textAlign: "center" }}>
                    {ticket.ticketCode}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-title">
        <h2>Payment summary</h2>
      </div>

      <PriceBreakdown
        heading="Paid"
        /* The confirmation card renders directly below — a sticky panel here
           would paint over it and block the page from scrolling to it. */
        sticky={!showCancel}
        seatLines={booking.seats.map((s) => ({
          label: s.label,
          sub: s.seatType,
          amount: s.price,
        }))}
        ticketSubtotal={booking.ticketSubtotal}
        convenienceFee={booking.convenienceFee}
        taxes={booking.taxBreakdown}
        taxTotal={booking.taxAmount}
        total={booking.totalAmount}
        notes={
          booking.refund ? (
            <div className="note" style={{ marginTop: "0.75rem" }}>
              <strong style={{ color: "var(--danger)" }}>
                Refund {formatINR(booking.refund.amount)} · {booking.refund.status}
              </strong>
              <br />
              Cancellation charge {formatINR(booking.refund.feeDeducted)}, tax refunded{" "}
              {formatINR(booking.refund.taxRefunded)}.
              <br />
              {booking.refund.reason ?? "Refund is tracked and shown here until it settles."}
            </div>
          ) : undefined
        }
        footer={
          isConfirmed ? (
            <button type="button" className="btn btn-danger btn-block" onClick={() => void openCancel()}>
              Cancel booking
            </button>
          ) : isPending ? null : isCancelled ? (
            <div className="note center">
              Refund status: <strong>{booking.refund?.status ?? "PROCESSED"}</strong> — this page
              shows the final amount.
            </div>
          ) : null
        }
      />

      {showCancel && quote && (
        <div
          ref={cancelCardRef}
          className="card"
          style={{
            marginTop: "1.25rem",
            borderColor: "var(--border-strong)",
            scrollMarginTop: "calc(var(--header-h) + 1rem)",
          }}
        >
          <h3>Cancel this booking?</h3>
          {quote.eligible ? (
            <>
              <div className="price-line sub">
                <span>Paid</span>
                <span className="val">{formatINR(quote.paidAmount)}</span>
              </div>
              <div className="price-line sub">
                <span>Cancellation charge</span>
                <span className="val">− {formatINR(quote.cancellationCharge)}</span>
              </div>
              <div className="price-line sub">
                <span>Tax refunded</span>
                <span className="val">{formatINR(quote.taxRefunded)}</span>
              </div>
              <div className="price-line total">
                <span>You get back</span>
                <span className="val">{formatINR(quote.refundAmount)}</span>
              </div>
              <div className="note">{quote.policyNote}</div>
              <div className="row" style={{ marginTop: "1rem" }}>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={cancelling}
                  onClick={() => void confirmCancel()}
                >
                  {cancelling ? "Cancelling…" : "Yes, cancel and refund"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowCancel(false)}
                  disabled={cancelling}
                >
                  Keep my tickets
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="error-banner">{quote.reason ?? "This booking can't be cancelled."}</div>
              <div className="note" style={{ marginTop: "0.75rem" }}>
                {quote.policyNote}
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ marginTop: "1rem" }}
                onClick={() => setShowCancel(false)}
              >
                Close
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
