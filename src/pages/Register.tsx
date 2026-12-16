import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrandLockup } from "../components/BrandLogo";
import { useAuth } from "../context/AuthContext";
import { messageOf } from "../lib/api";

type RolePick = "CUSTOMER" | "OWNER";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RolePick>("CUSTOMER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        role,
      });
      navigate(role === "OWNER" ? "/owner" : "/", { replace: true });
    } catch (err) {
      setError(messageOf(err) ?? "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-card">
      <div className="auth-brand">
        <BrandLockup layout="stacked" markHeight={52} />
      </div>
      <h1>Create your account</h1>
      <p className="muted">
        Book tickets in seconds — or register your own cinema to list shows.
      </p>

      {error && <div className="error-banner" style={{ marginBottom: "1rem" }}>{error}</div>}

      <form onSubmit={(e) => void submit(e)}>
        <div className="field">
          <span className="label">I am a…</span>
          <div className="row" style={{ gap: "0.5rem" }}>
            <button
              type="button"
              className={`date-chip${role === "CUSTOMER" ? " active" : ""}`}
              style={{ flex: 1 }}
              onClick={() => setRole("CUSTOMER")}
            >
              <div className="dnum" style={{ fontSize: "1rem" }}>Moviegoer</div>
              <div className="dow">Book tickets</div>
            </button>
            <button
              type="button"
              className={`date-chip${role === "OWNER" ? " active" : ""}`}
              style={{ flex: 1 }}
              onClick={() => setRole("OWNER")}
            >
              <div className="dnum" style={{ fontSize: "1rem" }}>Cinema owner</div>
              <div className="dow">List my theatre</div>
            </button>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="fullName">Full name</label>
          <input
            id="fullName"
            className="input"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ada Sharma"
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="regEmail">Email</label>
          <input
            id="regEmail"
            className="input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="phone">Phone (optional)</label>
            <input
              id="phone"
              className="input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="regPassword">Password</label>
            <input
              id="regPassword"
              className="input"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
          </div>
        </div>

        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="small muted center" style={{ marginTop: "1rem" }}>
        Already registered? <Link to="/login">Sign in</Link>
      </p>

      {role === "OWNER" && (
        <div className="info-box">
          Cinema accounts are independent: your theatre appears as <em>pending</em> until an
          admin approves it — then you can add screens, set pricing policy and publish shows.
        </div>
      )}
    </div>
  );
}
