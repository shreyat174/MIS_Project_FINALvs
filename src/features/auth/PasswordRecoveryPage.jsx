import { useEffect, useState } from "react";
import { KeyRound, LockKeyhole } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Button, Input } from "../../components/ui";
import { requestPasswordReset, updateMISPassword } from "../../lib/misRepository";
import { supabase } from "../../lib/supabase";

const demoMode = import.meta.env.VITE_MIS_DEMO_MODE === "true";

export default function PasswordRecoveryPage() {
  const [searchParams] = useSearchParams();
  const [requestMode, setRequestMode] = useState(searchParams.get("mode") === "request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (demoMode || !supabase) {
      setChecking(false);
      return undefined;
    }

    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    const recoveryMarker = url.searchParams.get("type") === "recovery"
      || hashParams.get("type") === "recovery"
      || url.searchParams.has("code");
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) setRecoveryAvailable(true);
    });

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      if (recoveryMarker && data?.session) setRecoveryAvailable(true);
      setChecking(false);
    }).catch((sessionError) => {
      setError(sessionError.message || "Could not verify this password reset link.");
      setChecking(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function sendReset(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await requestPasswordReset(email, `${window.location.origin}/reset-password`);
      setSent(true);
    } catch (exception) {
      setError(exception.message || "Could not send the reset email. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function savePassword(event) {
    event.preventDefault();
    setError("");
    if (password.length < 12) return setError("Use at least 12 characters for your new password.");
    if (password !== confirmation) return setError("The passwords do not match.");
    setLoading(true);
    try {
      await updateMISPassword(password);
      setUpdated(true);
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) setNotice("Your password changed. Your reset session could not close automatically; sign out after continuing.");
    } catch (exception) {
      setError(exception.message || "Could not update your password. Request a fresh reset link and try again.");
    } finally {
      setLoading(false);
    }
  }

  let heading = "Reset your password";
  let description = "We’ll email you a secure link to choose a new password.";
  if (!requestMode && checking) {
    heading = "Checking your reset link";
    description = "Please wait while we verify the secure link.";
  } else if (!requestMode && updated) {
    heading = "Password updated";
    description = "Your MIS password has been changed successfully.";
  } else if (!requestMode && recoveryAvailable) {
    heading = "Choose a new password";
    description = "Use at least 12 characters, then sign in with the new password.";
  } else if (!requestMode && !checking) {
    heading = "This reset link is not active";
    description = "The link may have expired or already been used. Request a fresh email to continue.";
  }

  return <main className="login-page">
    <section className="login-story" aria-labelledby="recovery-brand-heading">
      <div className="login-brand"><span>MIS</span><strong>MIS Group</strong></div>
      <div><p className="eyebrow eyebrow--light">Secure account access</p><h1 id="recovery-brand-heading">Get back to your MIS workspace.</h1><p>Reset your password securely, then return to your dealer or operations workspace.</p></div>
      <ul><li>Private account recovery</li><li>Role-based access remains protected</li><li>One password for your MIS account</li></ul>
    </section>
    <section className="login-panel" aria-labelledby="recovery-heading">
      <div className="login-form-wrap">
        <span className="login-icon"><KeyRound size={24} /></span>
        <h2 id="recovery-heading">{heading}</h2>
        <p>{demoMode ? "Password reset is available for Supabase accounts. Demo accounts continue to use the demo password." : description}</p>

        {demoMode && <div className="form-alert" role="status">Demo mode is enabled, so no reset email can be sent from this app.</div>}

        {!demoMode && requestMode && (sent ? <div className="form-success" role="status">If an account matches that email, a password reset link has been sent. Check your inbox and spam folder.</div> : <form onSubmit={sendReset}>
          <Input id="recovery-email" label="Email address" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          {error && <div className="form-alert" role="alert">{error}</div>}
          <Button type="submit" disabled={loading}>{loading ? "Sending link…" : "Email me a reset link"}</Button>
        </form>)}

        {!demoMode && !requestMode && checking && <p role="status">Verifying your secure link…</p>}
        {!demoMode && !requestMode && recoveryAvailable && !updated && <form onSubmit={savePassword}>
          <Input id="new-password" label="New password" type="password" autoComplete="new-password" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <Input id="confirm-password" label="Confirm new password" type="password" autoComplete="new-password" minLength={12} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
          {error && <div className="form-alert" role="alert">{error}</div>}
          <Button type="submit" disabled={loading}>{loading ? "Updating password…" : "Save new password"}</Button>
        </form>}
        {!demoMode && !requestMode && !checking && !recoveryAvailable && !updated && <>
          {error && <div className="form-alert" role="alert">{error}</div>}
          <Link className="button button--primary recovery-action" to="/reset-password?mode=request">Request a fresh reset link</Link>
        </>}
        {updated && <>
          {notice && <div className="form-alert" role="status">{notice}</div>}
          <Link className="button button--primary recovery-action" to="/login">Return to sign in</Link>
        </>}
        <div className="recovery-footer"><LockKeyhole size={15} /><Link to="/login">Back to sign in</Link></div>
      </div>
    </section>
  </main>;
}
