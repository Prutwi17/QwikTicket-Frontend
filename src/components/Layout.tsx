import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/** QwikTicket mark: a cinema ticket torn along a lightning bolt. */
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
      <path
        fill="url(#qt-gold)"
        fillRule="evenodd"
        transform="rotate(-10 32 32)"
        d="M14 17H50A5 5 0 0 1 55 22V42A5 5 0 0 1 50 47H14A5 5 0 0 1 9 42V22A5 5 0 0 1 14 17Z M9 26A6 6 0 0 1 9 38Z M55 26A6 6 0 0 0 55 38Z M33.15 20.5L21.65 34.3H32L30.85 43.5L42.35 29.7H32Z"
      />
    </svg>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `nav-link${isActive ? " active" : ""}`;

  const signOut = () => {
    logout();
    navigate("/");
  };

  return (
    <>
      <header className="app-header">
        <div className="container">
          <Link to="/" className="brand" aria-label="QwikTicket home">
            <BrandMark />
            Qwik<span>Ticket</span>
          </Link>

          <nav className="nav">
            <NavLink to="/" end className={linkClass}>
              Movies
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

      <main>
        <Outlet />
      </main>

      <footer className="app-footer">
        <div className="container row-between" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
          <span>
            QwikTicket — real-time seat booking, 5-minute holds, transparent pricing.
          </span>
          <span className="faint">Demo build · prices in INR · GST itemised</span>
        </div>
      </footer>
    </>
  );
}
