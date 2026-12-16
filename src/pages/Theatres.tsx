import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useCity } from "../context/CityContext";
import { api, messageOf } from "../lib/api";
import type { TheatreDto } from "../types/api";

export default function Theatres() {
  const { city, setCity, cities, searchQuery, setSearchQuery } = useCity();

  const [theatres, setTheatres] = useState<TheatreDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<TheatreDto[]>("/api/theatres", { params: { city: city || undefined } })
      .then(({ data }) => {
        if (!cancelled) setTheatres(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(messageOf(err) ?? "Could not load cinemas.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [city, retry]);

  const visibleTheatres = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return theatres;
    return theatres.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.address.toLowerCase().includes(q),
    );
  }, [theatres, searchQuery]);

  const hasFilter = Boolean(city || searchQuery.trim());

  return (
    <div className="container page">
      <div className="section-title" style={{ marginTop: 0 }}>
        <div>
          <h1>Cinemas</h1>
          <p className="muted" style={{ margin: 0 }}>
            {city
              ? `Approved cinemas in ${city} — pick a venue to browse today’s schedule.`
              : "Browse approved cinemas by city and pick showtimes directly."}
          </p>
        </div>
        <span className="small muted" role="status">
          {loading
            ? "Loading cinemas…"
            : `${visibleTheatres.length} ${visibleTheatres.length === 1 ? "cinema" : "cinemas"}`}
        </span>
      </div>

      {cities.length > 0 && (
        <div className="genre-strip" role="group" aria-label="Filter cinemas by city" style={{ marginBottom: "1.25rem" }}>
          <button
            type="button"
            className={`filter-pill${city === "" ? " active" : ""}`}
            aria-pressed={city === ""}
            onClick={() => setCity("")}
          >
            All cities
          </button>
          {cities.map((c) => {
            const active = city.toLowerCase() === c.toLowerCase();
            return (
              <button
                key={c}
                type="button"
                className={`filter-pill${active ? " active" : ""}`}
                aria-pressed={active}
                onClick={() => setCity(active ? "" : c)}
              >
                {c}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid-theatres">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 190 }} />
          ))}
        </div>
      ) : error ? (
        <div className="error-banner">
          {error}{" "}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      ) : visibleTheatres.length === 0 ? (
        <div className="empty">
          <h3>No cinemas match your filter</h3>
          <p className="muted">Try switching city or clearing the search box.</p>
          {hasFilter && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setCity("");
                setSearchQuery("");
              }}
            >
              Show all cinemas
            </button>
          )}
        </div>
      ) : (
        <div className="grid-theatres">
          {visibleTheatres.map((t) => (
            <article key={t.id} className="theatre-card">
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div>
                  <span className="badge badge-accent" style={{ marginBottom: "0.45rem" }}>
                    {t.city}
                  </span>
                  <h2 style={{ fontSize: "1.15rem", margin: 0 }}>
                    <Link to={`/theatres/${t.id}`} className="theatre-title-link">
                      {t.name}
                    </Link>
                  </h2>
                </div>
                <span className="badge">
                  {t.screenCount} {t.screenCount === 1 ? "screen" : "screens"}
                </span>
              </div>

              <p className="small muted" style={{ margin: "0.55rem 0 0" }}>
                {t.address}
              </p>
              {t.description && (
                <p className="small faint" style={{ margin: "0.4rem 0 0" }}>
                  {t.description}
                </p>
              )}

              <div className="theatre-card-chips">
                <span className="chip">GST {t.taxPct}%</span>
                <span className="chip">
                  Cancel ≤ {t.cancellationCutoffMinutes}m ({100 - t.cancellationFeePct}% refund)
                </span>
              </div>

              <div className="theatre-card-foot">
                <span className="small faint">{t.phone ?? "Box office schedule"}</span>
                <Link to={`/theatres/${t.id}`} className="btn btn-primary btn-sm">
                  View schedule →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
