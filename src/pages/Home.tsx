import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { formatDuration, splitList } from "../lib/format";
import type { MovieDto, MoviePhase } from "../types/api";

/** Spotlight auto-advance cadence — also drives the thumb progress bar. */
const SLIDE_MS = 8000;

/** Tabbed Movies grid filters (driven by ?phase= in the URL). */
const PHASES: { key: MoviePhase; label: string }[] = [
  { key: "NOW_SHOWING", label: "Now showing" },
  { key: "COMING_SOON", label: "Coming soon" },
  { key: "ALL", label: "All movies" },
];

/* ------------------------------------------------------------------ icons */

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      style={dir === "left" ? { transform: "rotate(180deg)" } : undefined}
    >
      <path
        d="M9 5l7 7-7 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
      {muted ? (
        <path
          d="M16.5 8.5l5 5m0-5l-5 5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <>
          <path
            d="M16 9c1.2 1 2 2.4 2 3s-.8 2-2 3"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M18.5 6.5c2 1.7 3 3.9 3 5.5s-1 3.8-3 5.5"
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

/* ------------------------------------------------------ movie grid card */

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

/* ------------------------------------------------------- spotlight hero */

function Spotlight({ slides }: { slides: MovieDto[] }) {
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [watchlist, setWatchlist] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem("qt-watchlist");
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === "number") : [];
    } catch {
      return [];
    }
  });

  const elapsed = useRef(0);
  const touchX = useRef<number | null>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);

  const movie = slides[active] ?? slides[0];
  const hasVideo = slides.some((m) => Boolean(m.trailerUrl));

  const select = useCallback(
    (index: number) => {
      elapsed.current = 0;
      setProgress(0);
      setActive(() => {
        const n = slides.length;
        return ((index % n) + n) % n;
      });
    },
    [slides.length],
  );

  /* Auto-advance. The rAF loop only exists while unpaused, so interaction
     freezes the timer and the progress bar at the exact same instant. */
  useEffect(() => {
    if (paused || slides.length < 2) return;
    let raf = 0;
    let last = performance.now();
    let shown = progress; // resume point — read once when the effect starts
    const tick = (now: number) => {
      elapsed.current += now - last;
      last = now;
      const pct = Math.min(100, (elapsed.current / SLIDE_MS) * 100);
      const rounded = Math.round(pct);
      if (rounded !== shown) {
        shown = rounded;
        setProgress(rounded);
      }
      if (pct >= 100) {
        elapsed.current = 0;
        shown = 0;
        setProgress(0);
        setActive((current) => (current + 1) % slides.length);
      } else {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, active, slides.length]);

  /* Play only the active slide's trailer; keep the others parked on their
     first frame so the crossfade never pops back to the still image. */
  useEffect(() => {
    slides.forEach((_m, i) => {
      const v = videos.current[i];
      if (!v) return;
      if (i === active) void v.play().catch(() => undefined);
      else v.pause();
    });
  }, [active, slides]);

  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchX.current;
    touchX.current = null;
    if (start == null) return;
    const dx = (e.changedTouches[0]?.clientX ?? start) - start;
    if (Math.abs(dx) > 48) select(active + (dx < 0 ? 1 : -1));
  };

  const toggleWatch = (id: number) => {
    setWatchlist((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("qt-watchlist", JSON.stringify(next));
      } catch {
        /* private mode — keep it in memory only */
      }
      return next;
    });
  };

  if (!movie) return null;

  const year = movie.releaseDate?.slice(0, 4);
  const metaBits = [
    year,
    movie.certificate,
    formatDuration(movie.durationMinutes),
    movie.languages,
  ].filter((bit): bit is string => Boolean(bit));
  const genres = splitList(movie.genres).slice(0, 3);
  const saved = watchlist.includes(movie.id);

  return (
    <section
      className="spot"
      aria-label="Featured movies"
      aria-roledescription="carousel"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="spot-media">
        {slides.map((m, i) => (
          <div
            key={m.id}
            className={`spot-slide${i === active ? " active" : ""}`}
            aria-hidden={i !== active}
          >
            {m.backdropUrl && <img className="spot-img" src={m.backdropUrl} alt="" />}
            {m.trailerUrl && (
              <video
                className="spot-video"
                src={m.trailerUrl}
                ref={(el) => {
                  videos.current[i] = el;
                }}
                autoPlay
                loop
                muted={muted}
                playsInline
                preload="auto"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>

      {/* two scrims: left->right behind the copy, bottom->top into the page */}
      <div className="spot-scrim spot-scrim-left" aria-hidden="true" />
      <div className="spot-scrim spot-scrim-bottom" aria-hidden="true" />

      <div key={movie.id} className="spot-content">
        <span className="badge badge-accent spot-tag">
          {movie.phase === "COMING_SOON" ? "Coming soon" : "Now showing"}
        </span>
        <h1 className="spot-title">{movie.title}</h1>
        <p className="spot-meta">
          {metaBits.map((bit, i) => (
            <span key={`${bit}-${i}`}>
              {i > 0 && <b aria-hidden="true"> • </b>}
              {bit}
            </span>
          ))}
        </p>
        {movie.description && <p className="spot-synopsis">{movie.description}</p>}
        {genres.length > 0 && (
          <div className="spot-genres">
            {genres.map((g) => (
              <span key={g} className="chip">
                {g}
              </span>
            ))}
          </div>
        )}
        <div className="spot-cta">
          <Link className="btn btn-primary btn-lg" to={`/movies/${movie.id}`}>
            Book Tickets
          </Link>
          <button
            type="button"
            className={`spot-watch${saved ? " saved" : ""}`}
            onClick={() => toggleWatch(movie.id)}
            aria-pressed={saved}
          >
            <span className="spot-watch-icon" aria-hidden="true">
              {saved ? "✓" : "+"}
            </span>
            {saved ? "In watchlist" : "Watchlist"}
          </button>
        </div>
      </div>

      {hasVideo && (
        <button
          type="button"
          className="spot-mute"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? "Unmute trailers" : "Mute trailers"}
          title={muted ? "Unmute trailers" : "Mute trailers"}
        >
          <SoundIcon muted={muted} />
        </button>
      )}

      {slides.length > 1 && (
        <div
          className="spot-strip"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <button
            type="button"
            className="spot-chevron"
            aria-label="Previous feature"
            onClick={() => select(active - 1)}
          >
            <Chevron dir="left" />
          </button>
          <div className="spot-thumbs">
            {slides.map((m, i) => (
              <button
                key={m.id}
                type="button"
                className={`spot-thumb${i === active ? " active" : ""}`}
                onMouseEnter={() => select(i)}
                onClick={() => select(i)}
                aria-label={`Feature ${m.title}`}
                aria-current={i === active || undefined}
              >
                <img src={m.backdropUrl} alt="" aria-hidden="true" />
                {i === active && (
                  <span
                    className="spot-thumb-progress"
                    style={{ transform: `scaleX(${progress / 100})` }}
                  />
                )}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="spot-chevron"
            aria-label="Next feature"
            onClick={() => select(active + 1)}
          >
            <Chevron dir="right" />
          </button>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------ swimlane */

function Swimlane({ title, note, movies }: { title: string; note: string; movies: MovieDto[] }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    setEdge({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    measure();
    const el = rowRef.current;
    if (!el) return;
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure, movies.length]);

  /** One press = one screenful = 4 movies (3 on tablets). */
  const page = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  };

  if (movies.length === 0) return null;

  return (
    <section className="lane">
      <div className="section-title lane-head">
        <h2>{title}</h2>
        <span className="small faint">{note}</span>
      </div>
      <div className="lane-frame">
        <button
          type="button"
          className={`lane-arrow left${edge.start ? " hidden" : ""}`}
          onClick={() => page(-1)}
          aria-label={`Scroll ${title} left`}
          tabIndex={edge.start ? -1 : 0}
        >
          <Chevron dir="left" />
        </button>

        <div className="lane-row" ref={rowRef} tabIndex={0} aria-label={title}>
          {movies.map((m) => (
            <Link key={m.id} className="lane-card" to={`/movies/${m.id}`}>
              <div className="lane-media">
                {m.posterUrl ? (
                  <img src={m.posterUrl} alt={`${m.title} poster`} loading="lazy" />
                ) : (
                  <div className="poster-fallback">{m.title.slice(0, 2).toUpperCase()}</div>
                )}
                {typeof m.rating === "number" && m.rating > 0 && (
                  <span className="lane-rating">★ {m.rating.toFixed(1)}</span>
                )}
                <span className="lane-booknow">Book Now</span>
              </div>
              <div className="lane-meta">
                <span className="lane-title">{m.title}</span>
                <span className="small faint">
                  {formatDuration(m.durationMinutes)}
                  {m.certificate ? ` · ${m.certificate}` : ""}
                </span>
              </div>
            </Link>
          ))}
        </div>

        <button
          type="button"
          className={`lane-arrow right${edge.end ? " hidden" : ""}`}
          onClick={() => page(1)}
          aria-label={`Scroll ${title} right`}
          tabIndex={edge.end ? -1 : 0}
        >
          <Chevron dir="right" />
        </button>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- loading */

function HomeSkeleton() {
  return (
    <div className="home">
      <div className="spot spot-skeleton" aria-hidden="true">
        <div className="skeleton" style={{ width: "min(420px, 70%)", height: 140, borderRadius: 20 }} />
      </div>
      <div className="home-lanes container">
        {[0, 1].map((i) => (
          <div key={i} className="lane">
            <div className="skeleton" style={{ width: 210, height: 26, margin: "1rem 0 1.4rem" }} />
            <div className="lane-row" style={{ pointerEvents: "none" }}>
              {Array.from({ length: 6 }).map((_, j) => (
                <div key={j} className="skeleton" style={{ aspectRatio: "2 / 3" }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- page */

export default function Home() {
  const [params, setParams] = useSearchParams();
  const phase = (params.get("phase") as MoviePhase) || "NOW_SHOWING";

  const [nowShowing, setNowShowing] = useState<MovieDto[]>([]);
  const [upcoming, setUpcoming] = useState<MovieDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* Tabbed Movies grid below the swimlanes (previous homepage section). */
  const [movies, setMovies] = useState<MovieDto[]>([]);
  const [gridLoading, setGridLoading] = useState(true);
  const [gridError, setGridError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get<MovieDto[]>("/api/movies", { params: { phase: "NOW_SHOWING" } }),
      api.get<MovieDto[]>("/api/movies", { params: { phase: "COMING_SOON" } }),
    ])
      .then(([shows, soon]) => {
        if (cancelled) return;
        setNowShowing(shows.data);
        setUpcoming(soon.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load movies.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Re-fetch the grid whenever a tab changes (?phase=...). */
  useEffect(() => {
    let cancelled = false;
    setGridLoading(true);
    setGridError(null);
    api
      .get<MovieDto[]>("/api/movies", { params: { phase } })
      .then(({ data }) => {
        if (!cancelled) setMovies(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setGridError(err instanceof Error ? err.message : "Failed to load movies.");
        }
      })
      .finally(() => {
        if (!cancelled) setGridLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [phase]);

  /* Newest first in "Now Showing"; rating order drives the spotlight + trending. */
  const newestFirst = useMemo(
    () =>
      [...nowShowing].sort(
        (a, b) =>
          (b.releaseDate ?? "").localeCompare(a.releaseDate ?? "") || a.title.localeCompare(b.title),
      ),
    [nowShowing],
  );
  const trending = useMemo(
    () =>
      [...nowShowing].sort(
        (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title),
      ),
    [nowShowing],
  );
  const slides = useMemo(
    () => trending.filter((m) => m.backdropUrl).slice(0, 5),
    [trending],
  );

  if (loading) return <HomeSkeleton />;
  if (error) {
    return (
      <div className="container page">
        <div className="error-banner">{error}</div>
      </div>
    );
  }

  return (
    <div className="home">
      {slides.length > 0 && <Spotlight slides={slides} />}
      <div className="home-lanes container">
        <Swimlane title="Now Showing" note="Fresh shows near you" movies={newestFirst} />
        <Swimlane title="Trending Movies" note="Highest rated this week" movies={trending} />
        <Swimlane title="Upcoming Releases" note="Booking opens soon" movies={upcoming} />
      </div>

      {/* previous tabbed Movies grid — Now showing / Coming soon / All movies */}
      <div className="container page">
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

        {gridLoading ? (
          <div className="grid-movies">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ aspectRatio: "2 / 3" }} />
            ))}
          </div>
        ) : gridError ? (
          <div className="error-banner">{gridError}</div>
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
    </div>
  );
}
