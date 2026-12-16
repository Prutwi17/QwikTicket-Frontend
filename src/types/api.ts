/* QwikTicket API contract types — mirrors API.md v1 */

export type Role = "ADMIN" | "OWNER" | "CUSTOMER";

export interface UserDto {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  role: Role;
  emailVerified?: boolean;
  authProvider?: string;
  avatarUrl?: string;
}

export interface RegisterResponse {
  pendingVerification: boolean;
  email: string;
  message: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserDto;
}

export interface ApiErrorBody {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
}

export type MoviePhase = "NOW_SHOWING" | "COMING_SOON" | "ALL";

export interface MovieDto {
  id: number;
  title: string;
  description?: string;
  durationMinutes: number;
  /** Comma-separated from the API ("Action, Sci-Fi"). */
  genres?: string;
  languages?: string;
  certificate?: string;
  rating?: number;
  posterUrl?: string;
  backdropUrl?: string;
  /** Muted video loop for the homepage spotlight hero (optional). */
  trailerUrl?: string;
  releaseDate?: string;
  phase?: MoviePhase;
}

export type ShowStatus = "SCHEDULED" | "CANCELLED" | "COMPLETED";

export interface ShowDto {
  id: number;
  movieId: number;
  movieTitle: string;
  moviePosterUrl?: string;
  movieDurationMinutes: number;
  screenId: number;
  screenName: string;
  theatreId: number;
  theatreName: string;
  city: string;
  startTime: string;
  endTime: string;
  basePrice: number;
  status: ShowStatus;
  totalSeats: number;
  availableSeats: number;
  minPrice?: number;
  maxPrice?: number;
}

export interface TheatreDto {
  id: number;
  name: string;
  description?: string;
  city: string;
  address: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  status: string;
  ownerName?: string;
  screenCount: number;
  convenienceFeePerTicket: number;
  convenienceFeePct: number;
  taxPct: number;
  cancellationCutoffMinutes: number;
  cancellationFeePct: number;
}

export interface ScreenDto {
  id: number;
  name: string;
  rowLabels: string[];
  rowTypes: string[];
  seatsPerRow: number;
  aisleAfterSeat?: number | null;
  seatCount: number;
}

export type SeatStatus = "AVAILABLE" | "LOCKED" | "BOOKED" | "BLOCKED";
export type SeatType = "STANDARD" | "PREMIUM" | "RECLINER";

export interface SeatMapSeat {
  showSeatId: number;
  seatId: number;
  label: string;
  rowLabel: string;
  seatNumber: number;
  seatType: SeatType;
  price: string;
  status: SeatStatus;
  secondsUntilFree: number | null;
}

export interface SeatMapRow {
  rowLabel: string;
  seats: SeatMapSeat[];
}

export interface SeatMapResponse {
  showId: number;
  movieId: number;
  movieTitle: string;
  moviePosterUrl?: string;
  startTime: string;
  endTime: string;
  screenId: number;
  screenName: string;
  theatreId: number;
  theatreName: string;
  city: string;
  address: string;
  aisleAfterSeat?: number | null;
  rows: SeatMapRow[];
  totalSeats: number;
  availableSeats: number;
  lockedSeats: number;
  bookedSeats: number;
  minPrice?: number;
  maxPrice?: number;
  serverTime: string;
}

export type LockRejectReason = "Already booked" | "Not available" | "Held by another user";

export interface LockRejection {
  seatId: number;
  label: string;
  reason: LockRejectReason;
}

export interface LockResponse {
  lockToken: string;
  expiresAt: string;
  secondsRemaining: number;
  seats: SeatMapSeat[];
  rejected: LockRejection[];
}

export interface LockStatusResponse {
  lockToken: string;
  showId: number;
  expiresAt: string;
  secondsRemaining: number;
}

export interface QuoteSeat {
  seatId: number;
  label: string;
  seatType: SeatType;
  price: string;
}

export interface TaxLine {
  label: string;
  amount: string;
}

export interface QuoteResponse {
  showId: number;
  theatreId: number;
  theatreName: string;
  currency: "INR";
  seatCount: number;
  seats: QuoteSeat[];
  ticketSubtotal: string;
  convenienceFeeNote: string;
  convenienceFee: string;
  taxes: TaxLine[];
  taxTotal: string;
  total: string;
  cancellationNote: string;
}

export type BookingStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "CANCELLED"
  | "EXPIRED"
  | "PAYMENT_FAILED";

export interface TicketDto {
  ticketCode: string;
  seatLabel: string;
  seatType: SeatType;
  price: string;
  status: string;
  qrDataUrl?: string;
}

export interface RefundDto {
  amount: number;
  feeDeducted: number;
  taxRefunded: number;
  status: string;
  reason?: string;
  createdAt: string;
  processedAt?: string;
}

export interface BookingDetailDto {
  id: number;
  bookingRef: string;
  status: BookingStatus;
  showId: number;
  showStartTime: string;
  showEndTime: string;
  movieTitle: string;
  moviePosterUrl?: string;
  theatreId: number;
  theatreName: string;
  city: string;
  address: string;
  screenName: string;
  seatsCount: number;
  seats: QuoteSeat[];
  ticketSubtotal: string;
  convenienceFee: string;
  taxAmount: string;
  taxBreakdown: TaxLine[];
  totalAmount: string;
  refundAmount: string;
  holdExpiresAt: string;
  secondsUntilHoldExpires: number;
  createdAt: string;
  confirmedAt?: string;
  cancelledAt?: string;
  tickets: TicketDto[];
  refund?: RefundDto;
}

export interface CancellationQuoteDto {
  eligible: boolean;
  reason?: string;
  bookingRef: string;
  status: BookingStatus;
  showStartTime: string;
  minutesUntilShow: number;
  cutoffMinutes: number;
  paidAmount: string;
  cancellationCharge: string;
  taxRefunded: string;
  refundAmount: string;
  taxBreakdown: TaxLine[];
  policyNote: string;
}

export interface CancelResponse {
  booking: BookingDetailDto;
  refund: RefundDto;
  message: string;
}

export type PaymentMethod = "CARD" | "UPI" | "WALLET" | "RAZORPAY";
export type PaymentOutcome = "SUCCESS" | "FAILURE";

/* ---- Razorpay ---- */

/** GET /api/payments/config — decides Razorpay vs the built-in gateway. */
export interface PaymentConfigDto {
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
}

/** POST /api/bookings/{ref}/razorpay-order — server-priced order for Checkout. */
export interface RazorpayOrderDto {
  orderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
}

/** The fields checkout.razorpay.com hands back to the handler. */
export interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/* ---- WebSocket seat events ---- */

export type SeatEventType = "SEAT_UPDATE" | "AVAILABILITY_COUNT";
export type SeatEventAction = "LOCK" | "UNLOCK" | "BOOK" | "CANCEL" | "EXPIRED" | "UPDATE";

export interface SeatEventSeat {
  showSeatId: number;
  seatId: number;
  label: string;
  status: SeatStatus;
  price: string;
}

export interface SeatEvent {
  type: SeatEventType;
  action?: SeatEventAction;
  showId: number;
  seats?: SeatEventSeat[];
  available?: number;
  at: string;
}
