import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { formatDuration, splitList } from "../lib/format";
import type { MovieDto, MoviePhase } from "../types/api";

const PHASES: { key: MoviePhase; label: string }[] = [
  { key: "NOW_SHOWING", label: "Now showing" },
  { key: "COMING_SOON", label: "Coming soon" },
  { key: "ALL", label: "All movies" },
];

function MovieCard({ movie }: { movie: MovieDto }) {
  return (
    <Link to={`/movies/${movie.id}`} className="movie-card">
      <div className="poster-wrap">
        {movie.posterUrl ? (
          <img src={movie.posterUrl} alt={`${movie.title} poster`} loading="lazy" />
        ) : (
          <div className="poster-fallback">{movie.title.slice(0, 2).toUpperCase()}</div>
        )}
        {typeof movie.rating === "number" && movie.rating > 0 && (
          <span className="poster-rating">★ {movie.rating.toFixed(1)}</span>
        )}
      </div>
      <div className="movie-meta">
        <span className="movie-title">{movie.title}</span>
        <span className="small muted">
          {formatDuration(movie.durationMinutes)}
          {splitList(movie.genres).length > 0
            ? ` · ${splitList(movie.genres).slice(0, 2).join(", ")}`
            : ""}
        </span>
        {movie.certificate && <span className="small faint">{movie.certificate}</span>}
      </div>
    </Link>
  );
}

export default function Home() {
  const [params, setParams] = useSearchParams();
  const phase = (params.get("phase") as MoviePhase) || "NOW_SHOWING";

  const [movies, setMovies] = useState<MovieDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<MovieDto[]>("/api/movies", { params: { phase } })
      .then(({ data }) => {
        if (!cancelled) setMovies(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load movies.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [phase]);

  const hero = movies.find((m) => m.backdropUrl || m.posterUrl) ?? movies[0];

  return (
    <div className="container page">
      {hero && phase === "NOW_SHOWING" && (
        <section className="hero" style={{ marginBottom: "2rem" }}>
          {(hero.backdropUrl || hero.posterUrl) && (
            <img
              className="hero-img"
              src={hero.backdropUrl ?? hero.posterUrl}
              alt=""
              aria-hidden="true"
            />
          )}
          <div className="hero-body">
            <div className="hero-kicker">Now showing</div>
            <h1>{hero.title}</h1>
            <p className="muted">
              {formatDuration(hero.durationMinutes)}
              {splitList(hero.genres).length > 0 ? ` · ${splitList(hero.genres).join(" · ")}` : ""}
              {hero.certificate ? ` · ${hero.certificate}` : ""}
            </p>
            <p className="small faint">{hero.description}</p>
            <div className="row" style={{ marginTop: "1rem" }}>
              <Link className="btn btn-primary" to={`/movies/${hero.id}`}>
                Book tickets
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="section-title">
        <h2>Movies</h2>
        <div className="tabs" style={{ margin: 0, borderBottom: "none" }}>
          {PHASES.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`tab${phase === p.key ? " active" : ""}`}
              onClick={() => setParams({ phase: p.key })}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid-movies">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ aspectRatio: "2 / 3" }} />
          ))}
        </div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : movies.length === 0 ? (
        <div className="empty">
          <h3>No movies found</h3>
          <p>Nothing is listed for this filter right now.</p>
        </div>
      ) : (
        <div className="grid-movies">
          {movies.map((m) => (
            <MovieCard key={m.id} movie={m} />
          ))}
        </div>
      )}
    </div>
  );
}
