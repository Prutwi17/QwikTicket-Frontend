import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, statusOf } from "../lib/api";
import { formatDuration, formatTime, nextDays, toDateKey } from "../lib/format";
import type { ScreenDto, ShowDto, TheatreDto } from "../types/api";

interface MovieGroup {
  movieId: number;
  movieTitle: string;
  moviePosterUrl?: string;
  durationMinutes: number;
  shows: ShowDto[];
}

function groupByMovie(shows: ShowDto[]): MovieGroup[] {
  const map = new Map<number, MovieGroup>();
  for (const show of shows) {
    let group = map.get(show.movieId);
    if (!group) {
      group = {
        movieId: show.movieId,
        movieTitle: show.movieTitle,
        moviePosterUrl: show.moviePosterUrl,
        durationMinutes: show.movieDurationMinutes,
        shows: [],
      };
      map.set(show.movieId, group);
    }
    group.shows.push(show);
  }
  return [...map.values()];
}

export default function TheatreDetail() {
  const { id } = useParams();
  const theatreId = Number(id);
  const validId = Number.isInteger(theatreId) && theatreId > 0;

  const days = useMemo(() => nextDays(7), []);
  const [date, setDate] = useState(() => toDateKey(days[0]!));

  const [theatre, setTheatre] = useState<TheatreDto | null>(null);
  const [screens, setScreens] = useState<ScreenDto[]>([]);
  const [shows, setShows] = useState<ShowDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!validId) {
      setNotFound(true);
      return;
    }
    let cancelled = false;
    setError(null);
    Promise.all([
      api.get<TheatreDto>(`/api/theatres/${theatreId}`),
      api.get<ScreenDto[]>(`/api/theatres/${theatreId}/screens`),
    ])
      .then(([tRes, sRes]) => {
        if (cancelled) return;
        setTheatre(tRes.data);
        setScreens(sRes.data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (statusOf(err) === 404 || statusOf(err) === 400) setNotFound(true);
        else setError("Could not load this cinema.");
      });
    return () => {
      cancelled = true;
    };
  }, [theatreId, validId, retry]);

  useEffect(() => {
    if (!validId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .get<ShowDto[]>(`/api/theatres/${theatreId}/shows`, { params: { date } })
      .then(({ data }) => {
        if (!cancelled) setShows(data.filter((s) => s.status === "SCHEDULED"));
      })
      .catch(() => {
        if (!cancelled) setShows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [theatreId, validId, date]);

  if (notFound) {
    return (
      <div className="container page">
        <div className="empty">
          <h3>Cinema not found</h3>
          <Link className="btn btn-ghost" to="/theatres">
            Back to cinemas
          </Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container page">
        <div className="error-banner">
          {error}{" "}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const groups = groupByMovie(shows);

  return (
    <div className="container page">
      <nav aria-label="Breadcrumb" className="breadcrumb small muted" style={{ marginBottom: "1rem" }}>
        <Link to="/theatres">Cinemas</Link>
        <span aria-hidden="true">/</span>
        <span>{theatre?.name ?? "…"}</span>
      </nav>

      <section className="card theatre-banner">
        <div className="row-between" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
          <div>
            {theatre && (
              <span className="badge badge-accent" style={{ marginBottom: "0.5rem" }}>
                {theatre.city}
              </span>
            )}
            <h1>{theatre?.name ?? "…"}</h1>
            {theatre && (
              <p className="muted" style={{ marginBottom: "0.5rem" }}>
                {theatre.address}
                {theatre.phone ? ` · ${theatre.phone}` : ""}
              </p>
            )}
            {theatre?.description && (
              <p className="small faint" style={{ marginBottom: "0.75rem" }}>
                {theatre.description}
              </p>
            )}
          </div>
          {theatre && (
            <div className="theatre-policy-chips">
              <span className="chip">
                {theatre.screenCount} {theatre.screenCount === 1 ? "screen" : "screens"}
              </span>
              <span className="chip">GST {theatre.taxPct}%</span>
              <span className="chip">
                Cancel up to {theatre.cancellationCutoffMinutes}m before ({100 - theatre.cancellationFeePct}% refund)
              </span>
            </div>
          )}
        </div>

        {screens.length > 0 && (
          <div className="theatre-screens-strip">
            {screens.map((sc) => {
              const tiers = [...new Set(sc.rowTypes)].join(" / ");
              return (
                <div key={sc.id} className="chip">
                  <strong>{sc.name}</strong>
                  <span className="faint">
                    · {sc.seatCount} seats ({tiers})
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="section-title">
        <h2>Now playing schedule</h2>
        <span className="small faint">Pick a date, then choose a movie &amp; showtime</span>
      </div>

      <div className="date-strip" style={{ marginBottom: "1.25rem" }}>
        {days.map((d, i) => {
          const key = toDateKey(d);
          const active = key === date;
          return (
            <button
              key={key}
              type="button"
              className={`date-chip${active ? " active" : ""}`}
              onClick={() => setDate(key)}
            >
              <div className="dow">
                {i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" })}
              </div>
              <div className="dnum">{d.getDate()}</div>
              <div className="dow">{d.toLocaleDateString("en-IN", { month: "short" })}</div>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="loading-block">
          <span className="spinner" />
          Loading schedule…
        </div>
      ) : groups.length === 0 ? (
        <div className="empty">
          <h3>No scheduled shows on this date</h3>
          <p className="muted">Try another day on the strip above, or check another cinema.</p>
          <Link className="btn btn-ghost" to="/theatres">
            Browse other cinemas
          </Link>
        </div>
      ) : (
        groups.map((group) => (
          <div className="theatre-block" key={group.movieId}>
            <div className="theatre-head">
              <Link to={`/movies/${group.movieId}`} className="theatre-movie-head">
                {group.moviePosterUrl ? (
                  <img
                    className="theatre-movie-thumb"
                    src={group.moviePosterUrl}
                    alt=""
                    aria-hidden="true"
                  />
                ) : (
                  <span className="theatre-movie-thumb poster-fallback" aria-hidden="true">
                    {group.movieTitle.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span>
                  <strong style={{ display: "block" }}>{group.movieTitle}</strong>
                  <span className="small faint">{formatDuration(group.durationMinutes)}</span>
                </span>
              </Link>
              <span className="spacer" />
              <span className="small faint">
                {group.shows.length} {group.shows.length === 1 ? "show" : "shows"}
              </span>
            </div>
            <div className="showtime-grid">
              {group.shows.map((show) => (
                <Link
                  key={show.id}
                  to={`/shows/${show.id}/seats`}
                  className="showtime"
                  title={`${show.screenName} · from ₹${show.minPrice ?? show.basePrice} · ${show.availableSeats} seats free`}
                >
                  <div className="st-time">{formatTime(show.startTime)}</div>
                  <div className="st-sub">
                    {show.screenName} · ₹{show.minPrice ?? show.basePrice} · {show.availableSeats} open
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
