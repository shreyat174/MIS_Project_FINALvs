import { useState } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router";
import { Button, Input } from "../../components/ui";
import { useApp } from "../../app/store";

export default function LoginPage() {
  const { user, login, demoMode } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  if (user) return <Navigate to={user.role === "client" ? "/client/home" : "/internal/dashboard"} replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError("Enter a valid email address.");
    setLoading(true);
    try {
      const account = await login(form.email, form.password);
      navigate(account.role === "client" ? "/client/home" : "/internal/dashboard");
    } catch (exception) {
      setError(exception.message);
    } finally {
      setLoading(false);
    }
  }

  return <main className="login-page">
    <section className="login-story" aria-labelledby="brand-heading">
      <div className="login-brand"><span>MIS</span><strong>MIS Group</strong></div>
      <div><p className="eyebrow eyebrow--light">Business operations, connected</p><h1 id="brand-heading">A clearer way to manage every dealer relationship.</h1><p>Products, requests, orders, shipments, meetings, and warranty cases in one dependable workspace.</p></div>
      <ul><li>From enquiry to confirmed order</li><li>Clear shipment and payment status</li><li>Secure workspaces for every role</li></ul>
    </section>
    <section className="login-panel" aria-labelledby="login-heading">
      <div className="login-form-wrap">
        <span className="login-icon"><LockKeyhole size={24} /></span>
        <h2 id="login-heading">Welcome back</h2>
        <p>Sign in to your secure workspace.</p>
        <form onSubmit={submit} noValidate>
          <Input id="email" label="Email address" type="email" autoComplete="username" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
          <div className="password-wrap">
            <Input id="password" label="Password" type={show ? "text" : "password"} autoComplete="current-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required />
            <button type="button" className="password-toggle" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          {!demoMode && <div className="login-form-actions"><Link to="/reset-password?mode=request">Forgot password?</Link></div>}
          {error && <div className="form-alert" role="alert">{error}</div>}
          <Button type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in securely"}</Button>
        </form>
        {demoMode && <div className="demo-accounts"><strong>Demo accounts</strong><p>Use password <code>demo123</code></p>
          <button type="button" onClick={() => setForm({ email: "dealer@mis.demo", password: "demo123" })}>Dealer</button>
          <button type="button" onClick={() => setForm({ email: "ops@mis.demo", password: "demo123" })}>Employee</button>
          <button type="button" onClick={() => setForm({ email: "admin@mis.demo", password: "demo123" })}>Admin</button>
        </div>}
        <small className="security-note">Your access role is read from your MIS profile after sign-in.</small>
      </div>
    </section>
  </main>;
}
