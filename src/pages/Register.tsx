import { useEffect, useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import GoogleContinueButton from "../components/GoogleContinueButton";
import { useAuth } from "../context/AuthContext";
import { messageOf } from "../lib/api";

type RolePick = "CUSTOMER" | "OWNER";

const googleEnabled = Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim());

export default function Register() {
  const { register, verifyEmail, resendVerification, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const roleLabelId = useId();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RolePick>("CUSTOMER");

  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        role,
      });
      setPendingEmail(res.email);
      setNotice(res.message);
      setCooldown(60);
    } catch (err) {
      setError(messageOf(err) ?? "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEmail || busy) return;
    setBusy(true);
    setError(null);
    try {
      const signedIn = await verifyEmail(pendingEmail, otpCode.trim());
      navigate(signedIn.role === "OWNER" ? "/owner" : "/", { replace: true });
    } catch (err) {
      setError(messageOf(err) ?? "Incorrect verification code.");
    } finally {
      setBusy(false);
    }
  };

  const resendOtp = async () => {
    if (!pendingEmail || busy || cooldown > 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await resendVerification(pendingEmail);
      setNotice(res.message);
      setCooldown(60);
    } catch (err) {
      setError(messageOf(err) ?? "Could not resend verification code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={pendingEmail ? "Verify your email" : "Create your account"}
      subtitle={pendingEmail ? `Enter the 6-digit code sent to ${pendingEmail}.` : undefined}
      footer={
        <span>
          Already have an account?{" "}
          <Link to="/login" className="auth-link">
            Sign in
          </Link>
        </span>
      }
    >
      {error && (
        <div className="error-banner" style={{ marginBottom: "1rem" }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="auth-notice-banner" style={{ marginBottom: "1rem" }}>
          {notice}
        </div>
      )}

      {pendingEmail ? (
        <form onSubmit={(e) => void submitOtp(e)}>
          <div className="field">
            <label className="label" htmlFor="verifyOtp">
              6-digit verification code
            </label>
            <input
              id="verifyOtp"
              className="input otp-input"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
            />
          </div>
          <button
            type="submit"
            className="btn auth-submit-btn btn-block"
            disabled={busy || otpCode.length !== 6}
          >
            {busy ? "Verifying…" : "Verify & Create Account"}
          </button>
          <div className="row-between" style={{ marginTop: "0.9rem" }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy || cooldown > 0}
              onClick={() => void resendOtp()}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setPendingEmail(null);
                setOtpCode("");
                setError(null);
                setNotice(null);
              }}
            >
              Change email
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="field">
            <span className="label" id={roleLabelId}>
              Account type
            </span>
            <div className="role-segment" role="group" aria-labelledby={roleLabelId}>
              <button
                type="button"
                className={`role-seg-btn${role === "CUSTOMER" ? " active" : ""}`}
                aria-pressed={role === "CUSTOMER"}
                onClick={() => setRole("CUSTOMER")}
              >
                <span className="role-seg-title">Moviegoer</span>
                <span className="role-seg-sub">Book tickets</span>
              </button>
              <button
                type="button"
                className={`role-seg-btn${role === "OWNER" ? " active" : ""}`}
                aria-pressed={role === "OWNER"}
                onClick={() => setRole("OWNER")}
              >
                <span className="role-seg-title">Cinema owner</span>
                <span className="role-seg-sub">List my theatre</span>
              </button>
            </div>
          </div>

          {googleEnabled && (
            <>
              <GoogleContinueButton
                disabled={busy}
                label="Continue with Google"
                onError={(msg) => setError(msg)}
                onAccessToken={(accessToken) => {
                  setBusy(true);
                  setError(null);
                  void loginWithGoogle({ accessToken, role })
                    .then((signedIn) =>
                      navigate(signedIn.role === "OWNER" ? "/owner" : "/", { replace: true }),
                    )
                    .catch((err) => setError(messageOf(err) ?? "Google signup failed."))
                    .finally(() => setBusy(false));
                }}
              />
              <div className="auth-divider">
                <span>or sign up with email</span>
              </div>
            </>
          )}

          <form onSubmit={(e) => void submit(e)}>
            <div className="field">
              <label className="label" htmlFor="fullName">
                Full name
              </label>
              <input
                id="fullName"
                className="input auth-input"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="regEmail">
                Email address
              </label>
              <input
                id="regEmail"
                className="input auth-input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="phone">
                  Phone (optional)
                </label>
                <input
                  id="phone"
                  className="input auth-input"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="regPassword">
                  Password
                </label>
                <input
                  id="regPassword"
                  className="input auth-input"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars"
                />
              </div>
            </div>

            <button type="submit" className="btn auth-submit-btn btn-block" disabled={busy}>
              {busy ? "Sending verification…" : "Continue with Email"}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
