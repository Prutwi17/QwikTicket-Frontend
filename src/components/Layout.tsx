import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCity } from "../context/CityContext";
import { api } from "../lib/api";
import type { MovieDto, TheatreDto } from "../types/api";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/** QwikTicket mark: a film-reel ring forming a Q, stub tail with a ticket punch hole. */
function BrandMark() {
  return (
    <svg className="brand-icon" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="qt-gold" gradientUnits="userSpaceOnUse" x1="8" y1="8" x2="56" y2="56">
          <stop offset="0" stopColor="#ffd75e" />
          <stop offset="0.55" stopColor="#f5b301" />
          <stop offset="1" stopColor="#ff8a00" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#0d0e11" />
      <path fill="url(#qt-gold)" fillRule="nonzero" d="M 55.00 32.00 L 54.97 33.13 L 54.89 34.25 L 54.75 35.37 L 54.56 36.49 L 54.31 37.59 L 54.01 38.68 L 53.66 39.75 L 53.25 40.80 L 52.79 41.83 L 52.28 42.84 L 51.73 43.82 L 51.12 44.78 L 50.47 45.70 L 49.78 46.59 L 49.04 47.45 L 48.26 48.26 L 47.45 49.04 L 46.59 49.78 L 45.70 50.47 L 44.78 51.12 L 43.82 51.73 L 42.84 52.28 L 41.83 52.79 L 40.80 53.25 L 39.75 53.66 L 38.68 54.01 L 37.59 54.31 L 36.49 54.56 L 35.37 54.75 L 34.25 54.89 L 33.13 54.97 L 32.00 55.00 L 30.87 54.97 L 29.75 54.89 L 28.63 54.75 L 27.51 54.56 L 26.41 54.31 L 25.32 54.01 L 24.25 53.66 L 23.20 53.25 L 22.17 52.79 L 21.16 52.28 L 20.18 51.73 L 19.22 51.12 L 18.30 50.47 L 17.41 49.78 L 16.55 49.04 L 15.74 48.26 L 14.96 47.45 L 14.22 46.59 L 13.53 45.70 L 12.88 44.78 L 12.27 43.82 L 11.72 42.84 L 11.21 41.83 L 10.75 40.80 L 10.34 39.75 L 9.99 38.68 L 9.69 37.59 L 9.44 36.49 L 9.25 35.37 L 9.11 34.25 L 9.03 33.13 L 9.00 32.00 L 9.03 30.87 L 9.11 29.75 L 9.25 28.63 L 9.44 27.51 L 9.69 26.41 L 9.99 25.32 L 10.34 24.25 L 10.75 23.20 L 11.21 22.17 L 11.72 21.16 L 12.27 20.18 L 12.88 19.22 L 13.53 18.30 L 14.22 17.41 L 14.96 16.55 L 15.74 15.74 L 16.55 14.96 L 17.41 14.22 L 18.30 13.53 L 19.22 12.88 L 20.18 12.27 L 21.16 11.72 L 22.17 11.21 L 23.20 10.75 L 24.25 10.34 L 25.32 9.99 L 26.41 9.69 L 27.51 9.44 L 28.63 9.25 L 29.75 9.11 L 30.87 9.03 L 32.00 9.00 L 33.13 9.03 L 34.25 9.11 L 35.37 9.25 L 36.49 9.44 L 37.59 9.69 L 38.68 9.99 L 39.75 10.34 L 40.80 10.75 L 41.83 11.21 L 42.84 11.72 L 43.82 12.27 L 44.78 12.88 L 45.70 13.53 L 46.59 14.22 L 47.45 14.96 L 48.26 15.74 L 49.04 16.55 L 49.78 17.41 L 50.47 18.30 L 51.12 19.22 L 51.73 20.18 L 52.28 21.16 L 52.79 22.17 L 53.25 23.20 L 53.66 24.25 L 54.01 25.32 L 54.31 26.41 L 54.56 27.51 L 54.75 28.63 L 54.89 29.75 L 54.97 30.87 Z M 45.00 32.00 L 44.97 31.15 L 44.89 30.30 L 44.75 29.46 L 44.56 28.64 L 44.31 27.82 L 44.01 27.03 L 43.66 26.25 L 43.26 25.50 L 42.81 24.78 L 42.31 24.09 L 41.77 23.43 L 41.19 22.81 L 40.57 22.23 L 39.91 21.69 L 39.22 21.19 L 38.50 20.74 L 37.75 20.34 L 36.97 19.99 L 36.18 19.69 L 35.36 19.44 L 34.54 19.25 L 33.70 19.11 L 32.85 19.03 L 32.00 19.00 L 31.15 19.03 L 30.30 19.11 L 29.46 19.25 L 28.64 19.44 L 27.82 19.69 L 27.03 19.99 L 26.25 20.34 L 25.50 20.74 L 24.78 21.19 L 24.09 21.69 L 23.43 22.23 L 22.81 22.81 L 22.23 23.43 L 21.69 24.09 L 21.19 24.78 L 20.74 25.50 L 20.34 26.25 L 19.99 27.03 L 19.69 27.82 L 19.44 28.64 L 19.25 29.46 L 19.11 30.30 L 19.03 31.15 L 19.00 32.00 L 19.03 32.85 L 19.11 33.70 L 19.25 34.54 L 19.44 35.36 L 19.69 36.18 L 19.99 36.97 L 20.34 37.75 L 20.74 38.50 L 21.19 39.22 L 21.69 39.91 L 22.23 40.57 L 22.81 41.19 L 23.43 41.77 L 24.09 42.31 L 24.78 42.81 L 25.50 43.26 L 26.25 43.66 L 27.03 44.01 L 27.82 44.31 L 28.64 44.56 L 29.46 44.75 L 30.30 44.89 L 31.15 44.97 L 32.00 45.00 L 32.85 44.97 L 33.70 44.89 L 34.54 44.75 L 35.36 44.56 L 36.18 44.31 L 36.97 44.01 L 37.75 43.66 L 38.50 43.26 L 39.22 42.81 L 39.91 42.31 L 40.57 41.77 L 41.19 41.19 L 41.77 40.57 L 42.31 39.91 L 42.81 39.22 L 43.26 38.50 L 43.66 37.75 L 44.01 36.97 L 44.31 36.18 L 44.56 35.36 L 44.75 34.54 L 44.89 33.70 L 44.97 32.85 Z M 38.24 45.30 L 38.03 45.04 L 37.84 44.78 L 37.67 44.50 L 37.52 44.21 L 37.38 43.91 L 37.27 43.61 L 37.17 43.29 L 37.10 42.98 L 37.04 42.65 L 37.01 42.33 L 37.00 42.00 L 37.01 41.67 L 37.04 41.35 L 37.10 41.02 L 37.17 40.71 L 37.27 40.39 L 37.38 40.09 L 37.52 39.79 L 37.67 39.50 L 37.84 39.22 L 38.03 38.96 L 38.24 38.70 L 38.46 38.46 L 38.70 38.24 L 38.96 38.03 L 39.22 37.84 L 39.50 37.67 L 39.79 37.52 L 40.09 37.38 L 40.39 37.27 L 40.71 37.17 L 41.02 37.10 L 41.35 37.04 L 41.67 37.01 L 42.00 37.00 L 42.33 37.01 L 42.65 37.04 L 42.98 37.10 L 43.29 37.17 L 43.61 37.27 L 43.91 37.38 L 44.21 37.52 L 44.50 37.67 L 44.78 37.84 L 45.04 38.03 L 45.30 38.24 L 45.54 38.46 L 56.54 49.46 L 56.76 49.70 L 56.97 49.96 L 57.16 50.22 L 57.33 50.50 L 57.48 50.79 L 57.62 51.09 L 57.73 51.39 L 57.83 51.71 L 57.90 52.02 L 57.96 52.35 L 57.99 52.67 L 58.00 53.00 L 57.99 53.33 L 57.96 53.65 L 57.90 53.98 L 57.83 54.29 L 57.73 54.61 L 57.62 54.91 L 57.48 55.21 L 57.33 55.50 L 57.16 55.78 L 56.97 56.04 L 56.76 56.30 L 56.54 56.54 L 56.30 56.76 L 56.04 56.97 L 55.78 57.16 L 55.50 57.33 L 55.21 57.48 L 54.91 57.62 L 54.61 57.73 L 54.29 57.83 L 53.98 57.90 L 53.65 57.96 L 53.33 57.99 L 53.00 58.00 L 52.67 57.99 L 52.35 57.96 L 52.02 57.90 L 51.71 57.83 L 51.39 57.73 L 51.09 57.62 L 50.79 57.48 L 50.50 57.33 L 50.22 57.16 L 49.96 56.97 L 49.70 56.76 L 49.46 56.54 L 38.46 45.54 Z M 54.55 52.15 L 54.53 51.84 L 54.47 51.53 L 54.37 51.23 L 54.23 50.95 L 54.06 50.69 L 53.85 50.46 L 53.61 50.25 L 53.35 50.07 L 53.07 49.94 L 52.77 49.83 L 52.47 49.77 L 52.15 49.75 L 51.84 49.77 L 51.53 49.83 L 51.23 49.94 L 50.95 50.07 L 50.69 50.25 L 50.46 50.46 L 50.25 50.69 L 50.07 50.95 L 49.94 51.23 L 49.83 51.53 L 49.77 51.84 L 49.75 52.15 L 49.77 52.47 L 49.83 52.77 L 49.94 53.07 L 50.07 53.35 L 50.25 53.61 L 50.46 53.85 L 50.69 54.06 L 50.95 54.23 L 51.23 54.37 L 51.53 54.47 L 51.84 54.53 L 52.15 54.55 L 52.47 54.53 L 52.77 54.47 L 53.07 54.37 L 53.35 54.23 L 53.61 54.06 L 53.85 53.85 L 54.06 53.61 L 54.23 53.35 L 54.37 53.07 L 54.47 52.77 L 54.53 52.47 Z M 47.13 19.27 L 47.08 18.80 L 46.95 18.35 L 46.72 17.94 L 46.42 17.58 L 46.06 17.28 L 45.65 17.05 L 45.20 16.92 L 44.73 16.87 L 44.26 16.92 L 43.81 17.05 L 43.39 17.28 L 43.03 17.58 L 42.73 17.94 L 42.51 18.35 L 42.37 18.80 L 42.33 19.27 L 42.37 19.74 L 42.51 20.19 L 42.73 20.61 L 43.03 20.97 L 43.39 21.27 L 43.81 21.49 L 44.26 21.63 L 44.73 21.67 L 45.20 21.63 L 45.65 21.49 L 46.06 21.27 L 46.42 20.97 L 46.72 20.61 L 46.95 20.19 L 47.08 19.74 Z M 21.67 19.27 L 21.63 18.80 L 21.49 18.35 L 21.27 17.94 L 20.97 17.58 L 20.61 17.28 L 20.19 17.05 L 19.74 16.92 L 19.27 16.87 L 18.80 16.92 L 18.35 17.05 L 17.94 17.28 L 17.58 17.58 L 17.28 17.94 L 17.05 18.35 L 16.92 18.80 L 16.87 19.27 L 16.92 19.74 L 17.05 20.19 L 17.28 20.61 L 17.58 20.97 L 17.94 21.27 L 18.35 21.49 L 18.80 21.63 L 19.27 21.67 L 19.74 21.63 L 20.19 21.49 L 20.61 21.27 L 20.97 20.97 L 21.27 20.61 L 21.49 20.19 L 21.63 19.74 Z M 21.67 44.73 L 21.63 44.26 L 21.49 43.81 L 21.27 43.39 L 20.97 43.03 L 20.61 42.73 L 20.19 42.51 L 19.74 42.37 L 19.27 42.33 L 18.80 42.37 L 18.35 42.51 L 17.94 42.73 L 17.58 43.03 L 17.28 43.39 L 17.05 43.81 L 16.92 44.26 L 16.87 44.73 L 16.92 45.20 L 17.05 45.65 L 17.28 46.06 L 17.58 46.42 L 17.94 46.72 L 18.35 46.95 L 18.80 47.08 L 19.27 47.13 L 19.74 47.08 L 20.19 46.95 L 20.61 46.72 L 20.97 46.42 L 21.27 46.06 L 21.49 45.65 L 21.63 45.20 Z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M16.5 16.5L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
      <path
        d="M12 21s-6-5.7-6-10.5a6 6 0 1 1 12 0C18 15.3 12 21 12 21z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10.5" r="2" fill="currentColor" />
    </svg>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { city, setCity, cities, searchQuery, setSearchQuery } = useCity();
  const navigate = useNavigate();
  const location = useLocation();
  const searchId = useId();
  const cityId = useId();
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const [openResults, setOpenResults] = useState(false);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [allMovies, setAllMovies] = useState<MovieDto[]>([]);
  const [allTheatres, setAllTheatres] = useState<TheatreDto[]>([]);

  const ensureCatalog = () => {
    if (catalogLoaded) return;
    setCatalogLoaded(true);
    Promise.all([
      api.get<MovieDto[]>("/api/movies", { params: { phase: "ALL" } }),
      api.get<TheatreDto[]>("/api/theatres"),
    ])
      .then(([mRes, tRes]) => {
        setAllMovies(mRes.data);
        setAllTheatres(tRes.data);
      })
      .catch(() => {
        setCatalogLoaded(false);
      });
  };

  useEffect(() => {
    setOpenResults(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!openResults) return;
    const onDown = (e: MouseEvent) => {
      if (!searchWrapRef.current?.contains(e.target as Node)) {
        setOpenResults(false);
      }
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpenResults(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openResults]);

  const trimmed = searchQuery.trim().toLowerCase();

  const matchingMovies = useMemo(() => {
    if (!trimmed) return [];
    return allMovies
      .filter(
        (m) =>
          m.title.toLowerCase().includes(trimmed) ||
          (m.genres ?? "").toLowerCase().includes(trimmed) ||
          (m.languages ?? "").toLowerCase().includes(trimmed),
      )
      .slice(0, 4);
  }, [allMovies, trimmed]);

  const matchingTheatres = useMemo(() => {
    if (!trimmed) return [];
    return allTheatres
      .filter((t) => {
        if (city && t.city.toLowerCase() !== city.toLowerCase()) return false;
        return (
          t.name.toLowerCase().includes(trimmed) ||
          t.city.toLowerCase().includes(trimmed) ||
          t.address.toLowerCase().includes(trimmed)
        );
      })
      .slice(0, 3);
  }, [allTheatres, city, trimmed]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `nav-link${isActive ? " active" : ""}`;

  const signOut = () => {
    logout();
    navigate("/");
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    setOpenResults(false);
    if (location.pathname !== "/" && !location.pathname.startsWith("/theatres")) {
      navigate("/?phase=ALL#movies-catalog");
      return;
    }
    if (location.pathname === "/") {
      const target = document.getElementById("movies-catalog");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
  };

  const showPopover = openResults && trimmed.length > 0;

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="app-header">
        <div className="container">
          <Link to="/" className="brand" aria-label="QwikTicket home">
            <BrandMark />
            Qwik<span>Ticket</span>
          </Link>

          <nav className="nav" aria-label="Primary">
            <NavLink to="/" end className={linkClass}>
              Movies
            </NavLink>
            <NavLink to="/theatres" className={linkClass}>
              Cinemas
            </NavLink>
            {user && (
              <NavLink to="/bookings" className={linkClass}>
                My bookings
              </NavLink>
            )}
            {user && (user.role === "OWNER" || user.role === "ADMIN") && (
              <NavLink to="/owner" className={linkClass}>
                Cinema desk
              </NavLink>
            )}
          </nav>

          <div className="header-tools" ref={searchWrapRef}>
            <search className="header-search-wrap">
              <form
                role="search"
                className="header-search-form"
                action="/"
                method="GET"
                onSubmit={submitSearch}
              >
                <label htmlFor={searchId} className="visually-hidden">
                  Search movies or cinemas
                </label>
                <span className="header-search-icon" aria-hidden="true">
                  <SearchIcon />
                </span>
                <input
                  id={searchId}
                  name="q"
                  type="search"
                  className="header-search-input"
                  value={searchQuery}
                  onFocus={() => {
                    ensureCatalog();
                    setOpenResults(true);
                  }}
                  onChange={(e) => {
                    ensureCatalog();
                    setSearchQuery(e.target.value);
                    setOpenResults(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search movies, genres, cinemas…"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="header-search-clear"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                  >
                    ×
                  </button>
                )}
              </form>

              {showPopover && (
                <div className="search-popover" role="region" aria-label="Quick search results">
                  {matchingMovies.length === 0 && matchingTheatres.length === 0 ? (
                    <div className="search-popover-empty small muted">
                      No movies or cinemas match &ldquo;{searchQuery.trim()}&rdquo;.
                    </div>
                  ) : (
                    <>
                      {matchingMovies.length > 0 && (
                        <div className="search-popover-group">
                          <div className="search-popover-heading">Movies</div>
                          <ul className="search-popover-list">
                            {matchingMovies.map((m) => (
                              <li key={m.id}>
                                <Link
                                  to={`/movies/${m.id}`}
                                  className="search-popover-item"
                                  onClick={() => setOpenResults(false)}
                                >
                                  {m.posterUrl ? (
                                    <img src={m.posterUrl} alt="" aria-hidden="true" />
                                  ) : (
                                    <span className="search-thumb-fallback" aria-hidden="true">
                                      {m.title.slice(0, 2).toUpperCase()}
                                    </span>
                                  )}
                                  <span className="search-popover-meta">
                                    <strong>{m.title}</strong>
                                    <span className="small faint">
                                      {m.genres ?? "Film"}
                                      {m.languages ? ` · ${m.languages}` : ""}
                                    </span>
                                  </span>
                                  <span className="badge">
                                    {m.phase === "COMING_SOON" ? "Soon" : "Movie"}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {matchingTheatres.length > 0 && (
                        <div className="search-popover-group">
                          <div className="search-popover-heading">Cinemas</div>
                          <ul className="search-popover-list">
                            {matchingTheatres.map((t) => (
                              <li key={t.id}>
                                <Link
                                  to={`/theatres/${t.id}`}
                                  className="search-popover-item"
                                  onClick={() => setOpenResults(false)}
                                >
                                  <span className="search-thumb-icon" aria-hidden="true">
                                    <PinIcon />
                                  </span>
                                  <span className="search-popover-meta">
                                    <strong>{t.name}</strong>
                                    <span className="small faint">
                                      {t.city} · {t.address}
                                    </span>
                                  </span>
                                  <span className="badge badge-accent">Cinema</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </search>

            <div className="city-picker-wrap">
              <label htmlFor={cityId} className="visually-hidden">
                Select city
              </label>
              <span className="city-picker-icon" aria-hidden="true">
                <PinIcon />
              </span>
              <select
                id={cityId}
                name="city"
                className="city-select"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                <option value="">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="spacer" />

          {user ? (
            <div className="row">
              <span className="user-chip" title={user.email}>
                <span className="avatar">{initials(user.fullName)}</span>
                <span className="small hide-sm">{user.fullName.split(" ")[0]}</span>
              </span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={signOut}>
                Sign out
              </button>
            </div>
          ) : (
            <div className="row">
              <Link className="btn btn-ghost btn-sm" to="/login">
                Sign in
              </Link>
              <Link className="btn btn-primary btn-sm" to="/register">
                Sign up
              </Link>
            </div>
          )}
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="app-footer">
        <div className="container row-between" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
          <span>QwikTicket — real-time seat booking, transparent pricing.</span>
          <span className="faint">Prices in INR · GST itemised</span>
        </div>
      </footer>
    </>
  );
}
