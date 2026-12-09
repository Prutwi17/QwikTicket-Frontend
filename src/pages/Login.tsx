import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { messageOf } from "../lib/api";

const ACCOUNTS = [
  { label: "Customer", email: "user@qwikticket.dev", password: "user1234" },
  { label: "Cinema owner", email: "owner@qwikticket.dev", password: "owner1234" },
  // No admin quick-fill: the admin account has no default password (it is
  // created from ADMIN_PASSWORD on first boot), so a prefilled button would
  // advertise a credential that should not exist.
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(messageOf(err) ?? "Sign in failed. Check your credentials.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-card">
      <h1>Welcome back</h1>
      <p className="muted">Sign in to book tickets.</p>

      {error && <div className="error-banner" style={{ marginBottom: "1rem" }}>{error}</div>}

      <form onSubmit={(e) => void submit(e)}>
        <div className="field">
          <label className="label" htmlFor="email">Email</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>
        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="small muted center" style={{ marginTop: "1rem" }}>
        No account? <Link to="/register">Create one</Link>
      </p>

      <div className="info-box">
        <strong>Quick sign-in</strong> — click to fill:
        <div className="row" style={{ flexWrap: "wrap", gap: "0.4rem", marginTop: "0.4rem" }}>
          {ACCOUNTS.map((d) => (
            <button
              key={d.email}
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setEmail(d.email);
                setPassword(d.password);
              }}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
