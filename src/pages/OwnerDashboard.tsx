import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { formatDateTime, formatINR, toDateKey, nextDays } from "../lib/format";
import { toast } from "../lib/toastBus";
import type { BookingDetailDto, MovieDto, ScreenDto, ShowDto, TheatreDto } from "../types/api";

type Tab = "theatres" | "shows" | "sales" | "admin";

const STATUS_BADGE: Record<string, string> = {
  APPROVED: "badge-success",
  PENDING: "badge-accent",
  REJECTED: "badge-danger",
  SCHEDULED: "badge-info",
  CANCELLED: "badge-danger",
  COMPLETED: "badge",
};

function statusBadge(status: string): string {
  return STATUS_BADGE[status] ?? "badge";
}

/* ------------------------------------------------------------------ */
/* Theatres tab                                                        */
/* ------------------------------------------------------------------ */

function TheatreForm({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ name: "", city: "", address: "", phone: "", description: "" });
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/api/owner/theatres", {
        ...form,
        phone: form.phone || undefined,
        description: form.description || undefined,
      });
      toast.success("Theatre submitted for approval.", "Registered");
      onDone();
    } catch {
      /* axios toasted */
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={(e) => void submit(e)} style={{ marginBottom: "1rem" }}>
      <h3>Register a new cinema</h3>
      <div className="form-grid">
        <div className="field">
          <label className="label">Name</label>
          <input className="input" required value={form.name} onChange={set("name")} placeholder="Aurora Screens" />
        </div>
        <div className="field">
          <label className="label">City</label>
          <input className="input" required value={form.city} onChange={set("city")} placeholder="Bengaluru" />
        </div>
        <div className="field">
          <label className="label">Phone</label>
          <input className="input" value={form.phone} onChange={set("phone")} placeholder="+91 …" />
        </div>
      </div>
      <div className="field">
        <label className="label">Address</label>
        <input className="input" required value={form.address} onChange={set("address")} placeholder="Street, area, pincode" />
      </div>
      <div className="field">
        <label className="label">Description (optional)</label>
        <input className="input" value={form.description} onChange={set("description")} placeholder="2 screens, recliners, parking" />
      </div>
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Submitting…" : "Submit for approval"}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function PolicyForm({ theatre, onSaved }: { theatre: TheatreDto; onSaved: () => void }) {
  const [policy, setPolicy] = useState({
    convenienceFeePerTicket: String(theatre.convenienceFeePerTicket ?? 0),
    convenienceFeePct: String(theatre.convenienceFeePct ?? 0),
    taxPct: String(theatre.taxPct ?? 18),
    cancellationCutoffMinutes: String(theatre.cancellationCutoffMinutes ?? 60),
    cancellationFeePct: String(theatre.cancellationFeePct ?? 0),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = Object.values(policy).some(
      (v) => v.trim() === "" || !Number.isFinite(Number(v)) || Number(v) < 0,
    );
    if (bad) {
      setError("Every field needs a non-negative number — nothing was saved.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await api.put(`/api/owner/theatres/${theatre.id}/policy`, {
        convenienceFeePerTicket: Number(policy.convenienceFeePerTicket),
        convenienceFeePct: Number(policy.convenienceFeePct),
        taxPct: Number(policy.taxPct),
        cancellationCutoffMinutes: Number(policy.cancellationCutoffMinutes),
        cancellationFeePct: Number(policy.cancellationFeePct),
      });
      toast.success("Pricing policy saved.", theatre.name);
      onSaved();
    } catch {
      /* toasted */
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof typeof policy, label: string, step = "0.01") => (
    <div className="field" key={key}>
      <label className="label">{label}</label>
      <input
        className="input"
        type="number"
        min={0}
        step={step}
        value={policy[key]}
        onChange={(e) => {
          setError(null);
          setPolicy((prev) => ({ ...prev, [key]: e.target.value }));
        }}
      />
    </div>
  );

  return (
    <form className="card" onSubmit={(e) => void submit(e)} style={{ marginTop: "0.9rem" }}>
      <h3>Pricing & cancellation policy</h3>
      <p className="note">Every quote is computed from these numbers — customers see the breakdown.</p>
      <div className="form-grid">
        {field("convenienceFeePerTicket", "Convenience fee ₹ / ticket")}
        {field("convenienceFeePct", "Convenience fee %")}
        {field("taxPct", "GST % (split CGST/SGST)")}
        {field("cancellationCutoffMinutes", "Cancellation cutoff (min before show)", "1")}
        {field("cancellationFeePct", "Cancellation fee %")}
      </div>
      {error && <div className="error-banner" style={{ marginBottom: "0.75rem" }}>{error}</div>}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save policy"}
      </button>
    </form>
  );
}

function ScreenForm({ theatreId, onDone }: { theatreId: number; onDone: () => void }) {
  const [form, setForm] = useState({
    name: "",
    rowLabels: "A,B,C,D,E",
    rowTypes: "RECLINER,PREMIUM,STANDARD,STANDARD,STANDARD",
    seatsPerRow: "12",
    aisleAfterSeat: "6",
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const rowLabels = form.rowLabels.split(",").map((s) => s.trim()).filter(Boolean);
      const rowTypes = form.rowTypes.split(",").map((s) => s.trim()).filter(Boolean);
      await api.post(`/api/owner/theatres/${theatreId}/screens`, {
        name: form.name,
        rowLabels,
        rowTypes,
        seatsPerRow: Number(form.seatsPerRow),
        aisleAfterSeat: form.aisleAfterSeat ? Number(form.aisleAfterSeat) : undefined,
      });
      toast.success("Screen added — seats generated.", form.name);
      onDone();
    } catch {
      /* toasted */
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={(e) => void submit(e)} style={{ marginTop: "0.9rem" }}>
      <h3>Add a screen</h3>
      <p className="note">
        Rows and seat counts generate every seat automatically. Row types: one value applies to
        all rows, or list one per row (RECLINER, PREMIUM, STANDARD).
      </p>
      <div className="form-grid">
        <div className="field">
          <label className="label">Screen name</label>
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Screen 1" />
        </div>
        <div className="field">
          <label className="label">Seats per row</label>
          <input className="input" type="number" min={1} max={60} required value={form.seatsPerRow} onChange={(e) => setForm({ ...form, seatsPerRow: e.target.value })} />
        </div>
        <div className="field">
          <label className="label">Aisle after seat #</label>
          <input className="input" type="number" min={0} value={form.aisleAfterSeat} onChange={(e) => setForm({ ...form, aisleAfterSeat: e.target.value })} />
        </div>
        <div className="field">
          <label className="label">Row labels (comma separated)</label>
          <input className="input" required value={form.rowLabels} onChange={(e) => setForm({ ...form, rowLabels: e.target.value })} />
        </div>
        <div className="field">
          <label className="label">Row types</label>
          <input className="input" required value={form.rowTypes} onChange={(e) => setForm({ ...form, rowTypes: e.target.value })} />
        </div>
      </div>
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create screen"}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function TheatresTab({ refreshKey, onChanged }: { refreshKey: number; onChanged: () => void }) {
  const [theatres, setTheatres] = useState<TheatreDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [screens, setScreens] = useState<Record<number, ScreenDto[]>>({});
  const [addingScreenFor, setAddingScreenFor] = useState<number | null>(null);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<TheatreDto[]>("/api/owner/theatres")
      .then(({ data }) => {
        if (!cancelled) {
          setTheatres(data);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load your cinemas.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => load(), [load, refreshKey]);

  const fetchScreens = async (theatreId: number) => {
    try {
      const { data } = await api.get<ScreenDto[]>(`/api/owner/theatres/${theatreId}/screens`);
      setScreens((prev) => ({ ...prev, [theatreId]: data }));
    } catch {
      /* toasted */
    }
  };

  const toggleScreens = async (theatreId: number) => {
    if (screens[theatreId]) {
      setScreens((prev) => {
        const next = { ...prev };
        delete next[theatreId];
        return next;
      });
      return;
    }
    await fetchScreens(theatreId);
  };

  if (loading && theatres.length === 0) {
    return (
      <div className="loading-block">
        <span className="spinner" /> Loading your cinemas…
      </div>
    );
  }

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <h2 style={{ margin: 0 }}>Your cinemas</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setAdding((v) => !v)}>
          {adding ? "Close" : "+ Register cinema"}
        </button>
      </div>

      {adding && <TheatreForm onDone={() => { setAdding(false); load(); onChanged(); }} />}

      {error ? (
        <div className="error-banner">{error}</div>
      ) : theatres.length === 0 && !adding ? (
        <div className="empty">
          <h3>No cinemas yet</h3>
          <p className="muted">Register your theatre — once approved you can add screens and publish shows.</p>
        </div>
      ) : (
        theatres.map((t) => (
          <div className="theatre-block" key={t.id}>
            <div className="theatre-head">
              <strong>{t.name}</strong>
              <span className="small faint">{t.city} · {t.address}</span>
              <span className={`badge ${statusBadge(t.status)}`}>{t.status}</span>
              <span className="spacer" />
              <button className="btn btn-ghost btn-sm" onClick={() => void toggleScreens(t.id)}>
                {screens[t.id] ? "Hide screens" : `Screens (${t.screenCount})`}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingId(editingId === t.id ? null : t.id)}
              >
                {editingId === t.id ? "Close" : "Policy"}
              </button>
            </div>

            <div className="panel-body small muted">
              Fees ₹{t.convenienceFeePerTicket}/ticket + {t.convenienceFeePct}% · GST {t.taxPct}% ·
              cancel up to {t.cancellationCutoffMinutes} min before ({t.cancellationFeePct}% fee)
            </div>

            {editingId === t.id && (
              <div style={{ padding: "0 1.1rem 1.1rem" }}>
                <PolicyForm theatre={t} onSaved={() => { setEditingId(null); load(); onChanged(); }} />
              </div>
            )}

            {screens[t.id] && (
              <div style={{ padding: "0 1.1rem 1.1rem" }}>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Screen</th>
                        <th>Rows</th>
                        <th>Seats/row</th>
                        <th>Total seats</th>
                        <th>Aisle after</th>
                      </tr>
                    </thead>
                    <tbody>
                      {screens[t.id].map((s) => (
                        <tr key={s.id}>
                          <td>{s.name}</td>
                          <td>{s.rowLabels.join(", ")}</td>
                          <td>{s.seatsPerRow}</td>
                          <td>{s.seatCount}</td>
                          <td>{s.aisleAfterSeat ?? "—"}</td>
                        </tr>
                      ))}
                      {screens[t.id].length === 0 && (
                        <tr><td colSpan={5} className="faint">No screens yet — add one below.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {addingScreenFor === t.id ? (
                  <ScreenForm theatreId={t.id} onDone={() => {
                    setAddingScreenFor(null);
                    void fetchScreens(t.id);
                    load();
                    onChanged();
                  }} />
                ) : (
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: "0.75rem" }} onClick={() => setAddingScreenFor(t.id)}>
                    + Add screen
                  </button>
                )}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shows tab                                                           */
/* ------------------------------------------------------------------ */

function ShowsTab({ theatres }: { theatres: TheatreDto[] }) {
  const [theatreId, setTheatreId] = useState<number | null>(theatres[0]?.id ?? null);
  const days = useMemo(() => nextDays(7), []);
  const [date, setDate] = useState(() => toDateKey(days[0]!));
  const [shows, setShows] = useState<ShowDto[]>([]);
  const [movies, setMovies] = useState<MovieDto[]>([]);
  const [screens, setScreens] = useState<ScreenDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({ movieId: "", screenId: "", startTime: "", basePrice: "200" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (theatres.length > 0 && theatreId === null) setTheatreId(theatres[0]!.id);
  }, [theatres, theatreId]);

  useEffect(() => {
    let cancelled = false;
    api.get<MovieDto[]>("/api/movies", { params: { phase: "ALL" } })
      .then(({ data }) => { if (!cancelled) setMovies(data); })
      .catch(() => { if (!cancelled) setMovies([]); });
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(() => {
    if (theatreId === null) return;
    let cancelled = false;
    setLoading(true);
    api
      .get<ShowDto[]>("/api/owner/shows", { params: { theatreId, date } })
      .then(({ data }) => {
        if (!cancelled) {
          setShows(data);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load shows.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [theatreId, date]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    if (theatreId === null) return;
    let cancelled = false;
    setForm((f) => ({ ...f, screenId: "" }));
    api
      .get<ScreenDto[]>(`/api/owner/theatres/${theatreId}/screens`)
      .then(({ data }) => { if (!cancelled) setScreens(data); })
      .catch(() => { if (!cancelled) setScreens([]); });
    return () => {
      cancelled = true;
    };
  }, [theatreId]);

  const createShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api.post("/api/owner/shows", {
        movieId: Number(form.movieId),
        screenId: Number(form.screenId),
        /* datetime-local gives wall-clock time; the API field is a zone-less
           LocalDateTime, so send it as-is — toISOString() would shift it by the
           browser's UTC offset and the show would appear hours off. */
        startTime: form.startTime,
        basePrice: Number(form.basePrice),
      });
      toast.success("Show scheduled.", "Published");
      setForm((f) => ({ ...f, startTime: "" }));
      load();
    } catch {
      /* toasted */
    } finally {
      setBusy(false);
    }
  };

  const cancelShow = async (id: number) => {
    try {
      await api.post(`/api/owner/shows/${id}/cancel`);
      toast.success("Show cancelled — confirmed bookings have been refunded.", "Cancelled");
      load();
    } catch {
      /* toasted */
    }
  };

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem", flexWrap: "wrap", gap: "0.75rem" }}>
        <h2 style={{ margin: 0 }}>Shows</h2>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <select className="select" style={{ width: "auto" }} value={theatreId ?? ""} onChange={(e) => setTheatreId(Number(e.target.value))}>
            {theatres.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select className="select" style={{ width: "auto" }} value={date} onChange={(e) => setDate(e.target.value)}>
            {days.map((d) => {
              const key = toDateKey(d);
              return (
                <option key={key} value={key}>
                  {d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <form className="card" onSubmit={(e) => void createShow(e)} style={{ marginBottom: "1.25rem" }}>
        <h3>Schedule a show</h3>
        <div className="form-grid">
          <div className="field">
            <label className="label">Movie</label>
            <select className="select" required value={form.movieId} onChange={(e) => setForm({ ...form, movieId: e.target.value })}>
              <option value="">Choose…</option>
              {movies.map((m) => (
                <option key={m.id} value={m.id}>{m.title}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label">Screen</label>
            <select className="select" required value={form.screenId} onChange={(e) => setForm({ ...form, screenId: e.target.value })}>
              <option value="">Choose…</option>
              {screens.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.seatCount} seats)</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label">Start time</label>
            <input className="input" type="datetime-local" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          </div>
          <div className="field">
            <label className="label">Base price ₹</label>
            <input className="input" type="number" min={1} required value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} />
          </div>
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy || screens.length === 0}>
          {busy ? "Scheduling…" : "Schedule show"}
        </button>
        {screens.length === 0 && <span className="small faint" style={{ marginLeft: "0.75rem" }}>Add a screen first.</span>}
      </form>

      {loading ? (
        <div className="loading-block"><span className="spinner" /> Loading shows…</div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : shows.length === 0 ? (
        <div className="empty"><h3>No shows on this date</h3></div>
      ) : (
        <div className="table-wrap panel">
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Movie</th>
                <th>Screen</th>
                <th>Price</th>
                <th>Seats</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shows.map((s) => (
                <tr key={s.id}>
                  <td>{formatDateTime(s.startTime)}</td>
                  <td>{s.movieTitle}</td>
                  <td>{s.screenName}</td>
                  <td>₹{s.basePrice}</td>
                  <td>{s.totalSeats - s.availableSeats}/{s.totalSeats} sold</td>
                  <td><span className={`badge ${statusBadge(s.status)}`}>{s.status}</span></td>
                  <td style={{ textAlign: "right" }}>
                    {s.status === "SCHEDULED" && (
                      <button className="btn btn-danger btn-sm" onClick={() => void cancelShow(s.id)}>
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sales tab                                                           */
/* ------------------------------------------------------------------ */

function SalesTab({ theatres }: { theatres: TheatreDto[] }) {
  const [theatreId, setTheatreId] = useState<number | null>(theatres[0]?.id ?? null);
  const [bookings, setBookings] = useState<BookingDetailDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (theatres.length > 0 && theatreId === null) setTheatreId(theatres[0]!.id);
  }, [theatres, theatreId]);

  useEffect(() => {
    if (theatreId === null) return;
    let cancelled = false;
    setLoading(true);
    api
      .get<BookingDetailDto[]>(`/api/owner/theatres/${theatreId}/bookings`)
      .then(({ data }) => {
        if (!cancelled) {
          setBookings(data);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load sales.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [theatreId]);

  const confirmed = bookings.filter((b) => b.status === "CONFIRMED");
  const revenue = confirmed.reduce((sum, b) => sum + Number(b.totalAmount), 0);

  return (
    <div>
      <div className="row-between" style={{ marginBottom: "1rem", flexWrap: "wrap", gap: "0.75rem" }}>
        <h2 style={{ margin: 0 }}>Sales</h2>
        <select className="select" style={{ width: "auto" }} value={theatreId ?? ""} onChange={(e) => setTheatreId(Number(e.target.value))}>
          {theatres.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      <div className="row" style={{ marginBottom: "1rem", gap: "1rem", flexWrap: "wrap" }}>
        <div className="card" style={{ flex: 1, minWidth: 160 }}>
          <div className="small faint">Confirmed bookings</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>{confirmed.length}</div>
        </div>
        <div className="card" style={{ flex: 1, minWidth: 160 }}>
          <div className="small faint">Collected</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "var(--accent)" }}>
            {formatINR(revenue)}
          </div>
        </div>
        <div className="card" style={{ flex: 1, minWidth: 160 }}>
          <div className="small faint">Tickets issued</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>
            {confirmed.reduce((sum, b) => sum + b.seatsCount, 0)}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading-block"><span className="spinner" /> Loading sales…</div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : bookings.length === 0 ? (
        <div className="empty"><h3>No bookings yet</h3><p className="muted">Sold tickets appear here in real time.</p></div>
      ) : (
        <div className="table-wrap panel">
          <table className="table">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Movie</th>
                <th>Show</th>
                <th>Seats</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="mono">{b.bookingRef}</td>
                  <td>{b.movieTitle}</td>
                  <td>{formatDateTime(b.showStartTime)}</td>
                  <td>{b.seats.map((s) => s.label).join(", ")}</td>
                  <td>{formatINR(b.totalAmount)}</td>
                  <td><span className={`badge ${statusBadge(b.status)}`}>{b.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admin tab                                                           */
/* ------------------------------------------------------------------ */

function AdminTab({ onChanged }: { onChanged: () => void }) {
  const [pending, setPending] = useState<TheatreDto[]>([]);
  const [pendingError, setPendingError] = useState<string | null>(null);
  const [movie, setMovie] = useState({
    title: "",
    durationMinutes: "",
    genres: "",
    languages: "",
    certificate: "",
    rating: "",
    posterUrl: "",
    backdropUrl: "",
    trailerUrl: "",
    releaseDate: "",
    description: "",
  });
  const [busy, setBusy] = useState(false);

  const loadPending = useCallback(() => {
    api.get<TheatreDto[]>("/api/admin/theatres/pending")
      .then(({ data }) => {
        setPending(data);
        setPendingError(null);
      })
      .catch(() => setPendingError("Could not load pending approvals."));
  }, []);

  useEffect(() => loadPending(), [loadPending]);

  const decide = async (id: number, approve: boolean) => {
    try {
      await api.post(`/api/admin/theatres/${id}/${approve ? "approve" : "reject"}`);
      toast.success(approve ? "Cinema approved." : "Cinema rejected.", "Done");
      loadPending();
      onChanged();
    } catch {
      /* toasted */
    }
  };

  const createMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api.post("/api/admin/movies", {
        title: movie.title,
        description: movie.description || undefined,
        durationMinutes: Number(movie.durationMinutes),
        genres: movie.genres || undefined,
        languages: movie.languages || undefined,
        certificate: movie.certificate || undefined,
        rating: movie.rating ? Number(movie.rating) : undefined,
        posterUrl: movie.posterUrl || undefined,
        backdropUrl: movie.backdropUrl || undefined,
        trailerUrl: movie.trailerUrl || undefined,
        releaseDate: movie.releaseDate || undefined,
        active: true,
      });
      toast.success("Movie added to the catalogue.", movie.title);
      setMovie({
        title: "",
        durationMinutes: "",
        genres: "",
        languages: "",
        certificate: "",
        rating: "",
        posterUrl: "",
        backdropUrl: "",
        trailerUrl: "",
        releaseDate: "",
        description: "",
      });
    } catch {
      /* toasted */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2>Pending cinema approvals</h2>
      {pendingError ? (
        <div className="error-banner">{pendingError}</div>
      ) : pending.length === 0 ? (
        <div className="empty"><h3>Nothing to review</h3><p className="muted">New cinema registrations land here.</p></div>
      ) : (
        pending.map((t) => (
          <div className="theatre-block" key={t.id}>
            <div className="theatre-head">
              <strong>{t.name}</strong>
              <span className="small faint">{t.city} · {t.address}</span>
              <span className="small faint">owner: {t.ownerName ?? "—"}</span>
              <span className="spacer" />
              <button className="btn btn-primary btn-sm" onClick={() => void decide(t.id, true)}>Approve</button>
              <button className="btn btn-danger btn-sm" onClick={() => void decide(t.id, false)}>Reject</button>
            </div>
          </div>
        ))
      )}

      <div className="section-title"><h2>Add a movie</h2></div>
      <form className="card" onSubmit={(e) => void createMovie(e)}>
        <div className="form-grid">
          <div className="field">
            <label className="label">Title</label>
            <input className="input" required value={movie.title} onChange={(e) => setMovie({ ...movie, title: e.target.value })} />
          </div>
          <div className="field">
            <label className="label">Duration (min)</label>
            <input className="input" type="number" min={1} required value={movie.durationMinutes} onChange={(e) => setMovie({ ...movie, durationMinutes: e.target.value })} />
          </div>
          <div className="field">
            <label className="label">Genres (comma separated)</label>
            <input className="input" value={movie.genres} onChange={(e) => setMovie({ ...movie, genres: e.target.value })} placeholder="Action, Sci-Fi" />
          </div>
          <div className="field">
            <label className="label">Languages</label>
            <input className="input" value={movie.languages} onChange={(e) => setMovie({ ...movie, languages: e.target.value })} placeholder="English, Hindi" />
          </div>
          <div className="field">
            <label className="label">Certificate</label>
            <input className="input" value={movie.certificate} onChange={(e) => setMovie({ ...movie, certificate: e.target.value })} placeholder="UA16+" />
          </div>
          <div className="field">
            <label className="label">Rating (0–10)</label>
            <input className="input" type="number" min={0} max={10} step={0.1} value={movie.rating} onChange={(e) => setMovie({ ...movie, rating: e.target.value })} />
          </div>
          <div className="field">
            <label className="label">Poster URL</label>
            <input className="input" value={movie.posterUrl} onChange={(e) => setMovie({ ...movie, posterUrl: e.target.value })} />
          </div>
          <div className="field">
            <label className="label">Backdrop URL</label>
            <input className="input" value={movie.backdropUrl} onChange={(e) => setMovie({ ...movie, backdropUrl: e.target.value })} />
          </div>
          <div className="field">
            <label className="label">Trailer URL</label>
            <input className="input" value={movie.trailerUrl} onChange={(e) => setMovie({ ...movie, trailerUrl: e.target.value })} />
          </div>
          <div className="field">
            <label className="label">Release date</label>
            <input className="input" type="date" value={movie.releaseDate} onChange={(e) => setMovie({ ...movie, releaseDate: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label className="label">Description</label>
          <textarea className="textarea" rows={3} value={movie.description} onChange={(e) => setMovie({ ...movie, description: e.target.value })} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Adding…" : "Add movie"}
        </button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function OwnerDashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [tab, setTab] = useState<Tab>("theatres");
  const [theatres, setTheatres] = useState<TheatreDto[]>([]);
  const [theatresError, setTheatresError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api.get<TheatreDto[]>("/api/owner/theatres")
      .then(({ data }) => {
        setTheatres(data);
        setTheatresError(null);
      })
      .catch(() => setTheatresError("Could not load your cinemas."));
  }, [refreshKey]);

  const tabs: { key: Tab; label: string }[] = [
    { key: "theatres", label: "Cinemas" },
    { key: "shows", label: "Shows" },
    { key: "sales", label: "Sales" },
    ...(isAdmin ? [{ key: "admin" as Tab, label: "Admin" }] : []),
  ];

  return (
    <div className="container page">
      <div className="row-between" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <div className="hero-kicker">Cinema desk</div>
          <h1 style={{ marginBottom: 0 }}>Hello, {user?.fullName.split(" ")[0]}</h1>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setRefreshKey((n) => n + 1)}>
          Refresh
        </button>
      </div>

      {theatresError && tab !== "theatres" && (
        <div className="error-banner" style={{ marginTop: "1rem" }}>{theatresError}</div>
      )}

      <div className="tabs" style={{ marginTop: "1.25rem" }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tab${tab === t.key ? " active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "theatres" && <TheatresTab refreshKey={refreshKey} onChanged={() => setRefreshKey((n) => n + 1)} />}
      {tab === "shows" && <ShowsTab theatres={theatres} />}
      {tab === "sales" && <SalesTab theatres={theatres} />}
      {tab === "admin" && isAdmin && <AdminTab onChanged={() => setRefreshKey((n) => n + 1)} />}
    </div>
  );
}
