import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { BrandLockup, BrandMark } from "./BrandLogo";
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
            <BrandLockup layout="horizontal" markHeight={32} />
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
          <Link to="/" className="footer-brand" aria-label="QwikTicket home">
            <BrandMark height={22} />
            <span>QwikTicket — real-time seat booking, transparent pricing.</span>
          </Link>
          <span className="faint">© 2026 QwikTicket. All rights reserved.</span>
        </div>
      </footer>
    </>
  );
}
