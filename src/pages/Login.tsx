import { useEffect, useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import GoogleContinueButton from "../components/GoogleContinueButton";
import { useAuth } from "../context/AuthContext";
import { messageOf } from "../lib/api";

type RolePick = "CUSTOMER" | "OWNER";

const googleEnabled = Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim());

export default function Login() {
  const { login, loginWithGoogle, verifyEmail, resendVerification } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const explicitFrom = (location.state as { from?: string } | null)?.from;

  const roleLabelId = useId();
  const emailId = useId();
  const passwordId = useId();
  const otpId = useId();

  const [role, setRole] = useState<RolePick>("CUSTOMER");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpPhase, setOtpPhase] = useState(false);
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

  const finishAuth = (signedInRole: string) => {
    const target =
      explicitFrom ??
      (signedInRole === "OWNER" || signedInRole === "ADMIN" ? "/owner" : "/");
    navigate(target, { replace: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const signedIn = await login(email.trim(), password);
      finishAuth(signedIn.role);
    } catch (err) {
      const msg = messageOf(err) ?? "Sign in failed. Check your credentials.";
      if (msg.includes("EMAIL_NOT_VERIFIED")) {
        setOtpPhase(true);
        setNotice("Your email is not verified yet. Enter your 6-digit code or request a new one.");
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const signedIn = await verifyEmail(email.trim(), otpCode.trim());
      finishAuth(signedIn.role);
    } catch (err) {
      setError(messageOf(err) ?? "Verification failed. Check your code.");
    } finally {
      setBusy(false);
    }
  };

  const resendOtp = async () => {
    if (busy || cooldown > 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await resendVerification(email.trim());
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
      title={otpPhase ? "Verify your email" : "Welcome"}
      subtitle={otpPhase ? `Enter the 6-digit code sent to ${email.trim()}.` : undefined}
      footer={
        <span>
          New to QwikTicket?{" "}
          <Link to="/register" className="auth-link">
            Create an account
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

      {otpPhase ? (
        <form onSubmit={(e) => void submitOtp(e)}>
          <div className="field">
            <label className="label" htmlFor={otpId}>
              6-digit verification code
            </label>
            <input
              id={otpId}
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
          <button type="submit" className="btn auth-submit-btn btn-block" disabled={busy || otpCode.length !== 6}>
            {busy ? "Verifying…" : "Verify & Sign in"}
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
                setOtpPhase(false);
                setError(null);
                setNotice(null);
              }}
            >
              Back to sign in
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
                <span className="role-seg-sub">Manage theatre</span>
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
                    .then((signedIn) => finishAuth(signedIn.role))
                    .catch((err) => setError(messageOf(err) ?? "Google sign-in failed."))
                    .finally(() => setBusy(false));
                }}
              />
              <div className="auth-divider">
                <span>or sign in with email</span>
              </div>
            </>
          )}

          <form onSubmit={(e) => void submit(e)}>
            <div className="field">
              <label className="label" htmlFor={emailId}>
                Email address
              </label>
              <input
                id={emailId}
                className="input auth-input"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
              />
            </div>

            <div className="field">
              <label className="label" htmlFor={passwordId}>
                Password
              </label>
              <input
                id={passwordId}
                className="input auth-input"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <button type="submit" className="btn auth-submit-btn btn-block" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
