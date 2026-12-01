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

/** QwikTicket mark: a ticket stub with a lightning-bolt cut-out. */
function BrandMark() {
  return (
    <svg className="brand-icon" viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M5 10.5h22a2 2 0 0 1 2 2v1.6a2.4 2.4 0 0 0 0 4.8v1.6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.6a2.4 2.4 0 0 0 0-4.8v-1.6a2 2 0 0 1 2-2z"
        fill="currentColor"
      />
      <path d="M17.6 12.4 11 18.4h3.6l-1.2 4.4 6.8-6.6h-3.8z" fill="var(--bg, #0d0e11)" />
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
