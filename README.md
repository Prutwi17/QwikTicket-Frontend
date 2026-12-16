# QwikTicket — Frontend

React 18 + TypeScript + Vite client for [QwikTicket](https://github.com/Prutwi17/QwikTicket-Backend),
the real-time movie seat booking platform.

## Highlights

- **Live seat map** — STOMP/SockJS WebSocket (`/topic/shows/{id}/seats`) patches seats the
  moment another customer locks or books one; a 5-second REST poll takes over automatically
  if the socket drops (the header badge shows `LIVE` vs `POLLING`).
- **5-minute seat holds** — selecting a seat acquires a server-side lock with a visible
  countdown, auto-renews every 60 s while you shop, and is released when you leave.
- **Transparent pricing** — ticket value, convenience fee (`₹25 x 2 tickets`), CGST and SGST
  each on their own line, then the total. The same breakdown appears on the seat map, the
  checkout and the receipt, so the number you agree to is the number you pay.
- **Full booking journey** — quote → `Idempotency-Key` booking → mock payment
  (card/UPI/wallet, with a "simulate declined payment" switch) → QR tickets → cancellation
  with an itemised refund quote and live refund status.
- **Cinema desk** — owners register their own theatre, declare screens (rows + types + aisle),
  set per-theatre fee/tax/cancellation policy, schedule and cancel shows, and watch sales.
  New cinemas wait in a pending queue until an admin approves them.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

The backend must be running on `http://localhost:8080` (see the backend repo's README).

| Script            | What it does                          |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Vite dev server on port 5173          |
| `npm run build`   | Type-check (`tsc`) + production build |
| `npm run preview` | Serve the production build            |

### Environment

The API defaults to **same-origin**: with `VITE_API_URL` unset (or empty),
requests go to `/api/...` and the socket to `/ws` — the Vite dev server proxies
both to `http://localhost:8080`, and a production deployment should proxy
`/api` + `/ws` to the backend the same way (nginx, platform router, …).

Copy `.env.example` to `.env.local` only when the API is on a **different
origin**, e.g.:

```
VITE_API_URL=http://localhost:8081
```

Alternatively set `VITE_API_URL` at build time. Never ship a build with
`VITE_API_URL` pointing at `http://localhost:...` — every visitor's browser
would try to reach their own machine.

### Accounts

| Role   | Email                 | Password    |
| ------ | --------------------- | ----------- |
| Customer | `user@qwikticket.dev` | `user1234`  |
| Owner    | `owner@qwikticket.dev`| `owner1234` |
| Admin    | `ADMIN_EMAIL` (default `admin@qwikticket.dev`) | set via `ADMIN_PASSWORD` on first boot — no default |

The sign-in page has one-click buttons that fill these in.

## Project layout

```
src/
  components/     Layout, RequireAuth, SeatGrid, PriceBreakdown
  context/        AuthContext (JWT session), SeatLockContext (hold + countdown),
                  ToastContext
  lib/            api (axios + silent token refresh), realtime (STOMP),
                  session, format (INR/time helpers), toastBus
  pages/          Home, MovieDetail, SeatMapPage, Checkout, BookingConfirmation,
                  MyBookings, Login, Register, OwnerDashboard, NotFound
  types/api.ts    Types mirroring API.md v1
```

## Booking flow implemented

1. `GET /api/shows/{id}/seats` → render map
2. pick seats → `POST /api/locks` (renew every 60 s, `DELETE` on leave)
3. `POST /api/pricing/quote` → itemised breakdown
4. sign in / register (the seat hold survives the redirect)
5. `POST /api/bookings` with `Idempotency-Key` → `PENDING_PAYMENT`
6. `POST /api/bookings/{ref}/pay` → `CONFIRMED` + QR tickets
7. cancel → `GET .../cancellation-quote` → `POST .../cancel` → refund status

## Design

Plain CSS design system in `src/index.css` — dark charcoal + amber, no component library.
Tokens (colours, radii, seat sizing) live in `:root`; every component draws from them.
