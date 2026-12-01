import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PriceBreakdown from "../components/PriceBreakdown";
import { useSeatLock } from "../context/SeatLockContext";
import { api, statusOf } from "../lib/api";
import { formatCountdown, formatINR, uuid } from "../lib/format";
import { toast } from "../lib/toastBus";
import type {
  BookingDetailDto,
  PaymentMethod,
  QuoteResponse,
} from "../types/api";

const METHODS: { key: PaymentMethod; label: string; hint: string }[] = [
  { key: "CARD", label: "Card", hint: "Credit / debit card" },
  { key: "UPI", label: "UPI", hint: "Any UPI app" },
  { key: "WALLET", label: "Wallet", hint: "QwikTicket balance" },
];

export default function Checkout() {
  const { showId: showIdParam } = useParams();
  const showId = Number(showIdParam);
  const navigate = useNavigate();
  const lock = useSeatLock();

  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [quoting, setQuoting] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [paying, setPaying] = useState(false);

  const hold = lock.hold;
  const seatIds = useMemo(() => hold?.seatIds ?? [], [hold]);
  const seatIdKey = seatIds.join(",");

  /** One key per checkout attempt: retries must not create a second booking. */
  const idempotencyKey = useRef(uuid());
  /** Set when the hold is intentionally handed to the booking (or abandoned). */
  const doneRef = useRef(false);

  /* No hold (expired, or navigated here directly) → back to the seat map.
     Skipped once the flow has already resolved (paid or hold surrendered). */
  useEffect(() => {
    if (doneRef.current) return;
    if (!hold || hold.showId !== showId) {
      navigate(`/shows/${showId}/seats`, { replace: true });
    }
  }, [hold, showId, navigate]);

  /* Exact price for the held seats. */
  useEffect(() => {
    if (seatIds.length === 0) return;
    let cancelled = false;
    setQuoting(true);
    api
      .post<QuoteResponse>("/api/pricing/quote", { showId, seatIds })
      .then(({ data }) => {
        if (!cancelled) setQuote(data);
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      })
      .finally(() => {
        if (!cancelled) setQuoting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showId, seatIdKey, seatIds]);

  /* Abandoning checkout (without paying) releases the hold. */
  useEffect(() => {
    return () => {
      if (!doneRef.current) void lock.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pay = async () => {
    if (!hold || seatIds.length === 0 || paying) return;
    setPaying(true);
    try {
      const { data: booking } = await api.post<BookingDetailDto>(
        "/api/bookings",
        { showId, seatIds, lockToken: hold.lockToken },
        { headers: { "Idempotency-Key": idempotencyKey.current } },
      );

      const { data: confirmed } = await api.post<BookingDetailDto>(
        `/api/bookings/${booking.bookingRef}/pay`,
        { method, outcome: simulateFailure ? "FAILURE" : "SUCCESS" },
      );

      if (confirmed.status === "CONFIRMED") {
        doneRef.current = true;
        await lock.clear(); // tickets are issued; the seat hold is no longer needed
        toast.success(`Booking ${confirmed.bookingRef} confirmed.`, "You're in!");
        navigate(`/bookings/${confirmed.bookingRef}`, { replace: true });
        return;
      }

      // Payment deliberately failed — the booking stays PENDING_PAYMENT and the
      // hold is still live, so the user can just try another method.
      toast.error("Payment was declined. Try again or pick another method.", "Payment failed");
      setSimulateFailure(false);
    } catch (err) {
      const status = statusOf(err);
      if (status === 409) {
        // Seat contention or an expired hold: the seat map has the truth.
        toast.error("Your hold is no longer valid — seats may have changed.", "Hold lost");
        doneRef.current = true;
        await lock.clear();
        navigate(`/shows/${showId}/seats`, { replace: true });
        return;
      }
      if (status !== 401) {
        /* the axios layer already toasted the server's message */
      }
    } finally {
      setPaying(false);
    }
  };

  if (!hold || hold.showId !== showId) {
    return null; // redirecting
  }

  return (
    <div className="page-narrow">
      <Link className="small faint" to={`/shows/${showId}/seats`}>
        ← Back to seat map
      </Link>
      <h1 style={{ marginTop: "0.6rem" }}>Checkout</h1>

      <div className="hold-banner" style={{ marginBottom: "1.25rem" }}>
        <span>Seats held for {formatCountdown(lock.secondsLeft)}</span>
        <span className="small">{seatIds.length} seat(s) reserved for you</span>
      </div>

      <div className="stack" style={{ gap: "1.25rem" }}>
        <div className="panel">
          <div className="panel-head">
            <strong>Payment method</strong>
            <span className="small faint">Mock gateway — no real money moves</span>
          </div>
          <div className="panel-body">
            <div className="row" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
              {METHODS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={`date-chip${method === m.key ? " active" : ""}`}
                  style={{ minWidth: 120 }}
                  onClick={() => setMethod(m.key)}
                >
                  <div className="dnum" style={{ fontSize: "1rem" }}>{m.label}</div>
                  <div className="dow">{m.hint}</div>
                </button>
              ))}
            </div>

            <label className="checkbox" style={{ marginTop: "1rem" }}>
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
              />
              Simulate a declined payment (to test the failure path)
            </label>
          </div>
        </div>

        <PriceBreakdown
          heading="Order summary"
          ticketSubtotal={quote?.ticketSubtotal ?? "0"}
          convenienceFee={quote?.convenienceFee ?? "0"}
          convenienceFeeNote={quote?.convenienceFeeNote}
          taxes={quote?.taxes ?? []}
          taxTotal={quote?.taxTotal}
          total={quote?.total ?? "0"}
          notes={
            <>
              {quoting && <div className="note">Checking the latest price…</div>}
              {quote?.holdNote && <div className="note">{quote.holdNote}</div>}
              {quote?.cancellationNote && (
                <div className="note">{quote.cancellationNote}</div>
              )}
            </>
          }
          footer={
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              disabled={!quote || paying || lock.secondsLeft === 0}
              onClick={() => void pay()}
            >
              {paying ? "Processing…" : `Pay ${formatINR(quote?.total)}`}
            </button>
          }
        />
      </div>
    </div>
  );
}
