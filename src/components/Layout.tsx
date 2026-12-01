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
            <span className="brand-mark">Q</span>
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
