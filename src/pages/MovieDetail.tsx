import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCity } from "../context/CityContext";
import { api, statusOf } from "../lib/api";
import { formatDuration, formatTime, nextDays, splitList, toDateKey } from "../lib/format";
import type { MovieDto, ShowDto } from "../types/api";

interface TheatreGroup {
  theatreId: number;
  theatreName: string;
  city: string;
  shows: ShowDto[];
}

/** Groups a flat show list by theatre, preserving server order. */
function groupByTheatre(shows: ShowDto[]): TheatreGroup[] {
  const map = new Map<number, TheatreGroup>();
  for (const show of shows) {
    let group = map.get(show.theatreId);
    if (!group) {
      group = {
        theatreId: show.theatreId,
        theatreName: show.theatreName,
        city: show.city,
        shows: [],
      };
      map.set(show.theatreId, group);
    }
    group.shows.push(show);
  }
  return [...map.values()];
}

export default function MovieDetail() {
  const { id } = useParams();
  const movieId = Number(id);
  const validMovieId = Number.isInteger(movieId) && movieId > 0;

  const days = useMemo(() => nextDays(7), []);
  const [date, setDate] = useState(() => toDateKey(days[0]!));

  const { city } = useCity();
  const [showAllCities, setShowAllCities] = useState(false);

  const [movie, setMovie] = useState<MovieDto | null>(null);
  const [shows, setShows] = useState<ShowDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setShowAllCities(false);
  }, [city]);

  useEffect(() => {
    if (!validMovieId) {
      setNotFound(true);
      return;
    }
    let cancelled = false;
    setError(null);
    api
      .get<MovieDto>(`/api/movies/${movieId}`)
      .then(({ data }) => {
        if (!cancelled) setMovie(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Only a real 404 is "not found" — a network blip or 5xx must stay retryable.
        if (statusOf(err) === 404 || statusOf(err) === 400) setNotFound(true);
        else setError("Could not load this movie.");
      });
    return () => {
      cancelled = true;
    };
  }, [movieId, validMovieId, retry]);

  useEffect(() => {
    if (!validMovieId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .get<ShowDto[]>(`/api/movies/${movieId}/shows`, { params: { date } })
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
  }, [movieId, validMovieId, date]);

  if (notFound) {
    return (
      <div className="container page">
        <div className="empty">
          <h3>Movie not found</h3>
          <Link className="btn btn-ghost" to="/">
            Back to movies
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
          <button className="btn btn-ghost btn-sm" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const visibleShows = useMemo(() => {
    if (!city || showAllCities) return shows;
    return shows.filter((s) => s.city.toLowerCase() === city.toLowerCase());
  }, [shows, city, showAllCities]);

  const groups = groupByTheatre(visibleShows);

  return (
    <div className="container page">
      <section className="hero" style={{ minHeight: 260, marginBottom: "1.75rem" }}>
        {(movie?.backdropUrl || movie?.posterUrl) && (
          <img
            className="hero-img"
            src={movie?.backdropUrl ?? movie?.posterUrl}
            alt=""
            aria-hidden="true"
          />
        )}
        <div className="hero-body">
          <div className="hero-kicker">{movie?.phase === "COMING_SOON" ? "Coming soon" : "Book tickets"}</div>
          <h1>{movie?.title ?? "…"}</h1>
          <p className="muted">
            {movie ? formatDuration(movie.durationMinutes) : ""}
            {splitList(movie?.genres).length > 0 ? ` · ${splitList(movie?.genres).join(" · ")}` : ""}
            {movie?.certificate ? ` · ${movie.certificate}` : ""}
            {splitList(movie?.languages).length > 0
              ? ` · ${splitList(movie?.languages).join(", ")}`
              : ""}
          </p>
          {movie?.description && <p className="small faint">{movie.description}</p>}
        </div>
      </section>

      <div className="section-title">
        <h2>Showtimes</h2>
        <div className="row" style={{ gap: "0.5rem" }}>
          <span className="small faint">
            {city && !showAllCities ? `Showing ${city} cinemas` : "Pick a date, then a time"}
          </span>
          {city && shows.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAllCities((v) => !v)}
            >
              {showAllCities ? `Filter to ${city}` : "Show all cities"}
            </button>
          )}
        </div>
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
          Loading showtimes…
        </div>
      ) : groups.length === 0 ? (
        <div className="empty">
          <h3>
            {city && !showAllCities && shows.length > 0
              ? `No shows in ${city} on this date`
              : "No shows on this date"}
          </h3>
          <p className="muted">
            {city && !showAllCities && shows.length > 0
              ? `This film has ${shows.length} ${shows.length === 1 ? "show" : "shows"} in other cities.`
              : "Try another day — or check back soon."}
          </p>
          {city && !showAllCities && shows.length > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setShowAllCities(true)}>
              Show all cities
            </button>
          )}
        </div>
      ) : (
        groups.map((group) => (
          <div className="theatre-block" key={group.theatreId}>
            <div className="theatre-head">
              <Link to={`/theatres/${group.theatreId}`} className="theatre-head-link">
                <strong>{group.theatreName}</strong>
              </Link>
              <span className="small faint">{group.city}</span>
              <span className="spacer" />
              <span className="small faint">
                {group.shows[0]?.availableSeats ?? 0}+ seats open
              </span>
            </div>
            <div className="showtime-grid">
              {group.shows.map((show) => (
                <Link
                  key={show.id}
                  to={`/shows/${show.id}/seats`}
                  className="showtime"
                  title={`${show.screenName} · from ₹${show.minPrice ?? show.basePrice}`}
                >
                  <div className="st-time">{formatTime(show.startTime)}</div>
                  <div className="st-sub">
                    {show.screenName} · ₹{show.minPrice ?? show.basePrice}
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
