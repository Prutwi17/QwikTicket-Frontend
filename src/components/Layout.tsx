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

/** QwikTicket mark: geometric Q+T monogram with a spark. */
function BrandMark() {
  return (
    <svg className="brand-icon" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="qt-grad" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="30" y2="30">
          <stop offset="0" stopColor="#ffd75e" />
          <stop offset="0.55" stopColor="#f5b301" />
          <stop offset="1" stopColor="#ff8a00" />
        </linearGradient>
      </defs>
      <circle cx="10.5" cy="15.5" r="5.5" fill="none" stroke="url(#qt-grad)" strokeWidth="3" />
      <path
        d="M14.3 19.3 17.6 22.6"
        fill="none"
        stroke="url(#qt-grad)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M18.8 9.5H27.7" fill="none" stroke="url(#qt-grad)" strokeWidth="3" strokeLinecap="round" />
      <path d="M23.25 9.9V20.5" fill="none" stroke="url(#qt-grad)" strokeWidth="3" strokeLinecap="round" />
      <path d="M5.6 24.2 7.7 21.9l-0.7 2.2 2-0.35-2.2 2.5 0.7-2.3z" fill="#ffd75e" />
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
