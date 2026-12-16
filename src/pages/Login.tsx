import { useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BrandLockup } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";
import { messageOf } from "../lib/api";

type RolePick = "CUSTOMER" | "OWNER";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const explicitFrom = (location.state as { from?: string } | null)?.from;

  const roleLabelId = useId();
  const emailId = useId();
  const passwordId = useId();

  const [role, setRole] = useState<RolePick>("CUSTOMER");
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
      const signedIn = await login(email.trim(), password);
      const target =
        explicitFrom ??
        (signedIn.role === "OWNER" || signedIn.role === "ADMIN" ? "/owner" : "/");
      navigate(target, { replace: true });
    } catch (err) {
      setError(messageOf(err) ?? "Sign in failed. Check your credentials.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-card">
      <div className="auth-brand">
        <BrandLockup layout="stacked" markHeight={52} />
      </div>
      <h1>Welcome back</h1>
      <p className="muted">
        {role === "OWNER"
          ? "Sign in to manage theatres, screens, and shows."
          : "Sign in to book tickets."}
      </p>

      {error && (
        <div className="error-banner" style={{ marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <form onSubmit={(e) => void submit(e)}>
        <div className="field">
          <span className="label" id={roleLabelId}>
            I am a…
          </span>
          <div className="row" role="group" aria-labelledby={roleLabelId} style={{ gap: "0.5rem" }}>
            <button
              type="button"
              className={`date-chip${role === "CUSTOMER" ? " active" : ""}`}
              style={{ flex: 1 }}
              aria-pressed={role === "CUSTOMER"}
              onClick={() => setRole("CUSTOMER")}
            >
              <div className="dnum" style={{ fontSize: "1rem" }}>
                Moviegoer
              </div>
              <div className="dow">Book tickets</div>
            </button>
            <button
              type="button"
              className={`date-chip${role === "OWNER" ? " active" : ""}`}
              style={{ flex: 1 }}
              aria-pressed={role === "OWNER"}
              onClick={() => setRole("OWNER")}
            >
              <div className="dnum" style={{ fontSize: "1rem" }}>
                Cinema owner
              </div>
              <div className="dow">Manage my theatre</div>
            </button>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor={emailId}>
            Email
          </label>
          <input
            id={emailId}
            className="input"
            type="email"
            autoComplete="username"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <div className="field">
          <label className="label" htmlFor={passwordId}>
            Password
          </label>
          <input
            id={passwordId}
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
    </div>
  );
}
