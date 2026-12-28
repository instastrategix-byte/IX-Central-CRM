"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to sign in.");
      router.replace("/dashboard"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to sign in."); }
    finally { setLoading(false); }
  }

  return (
    <div className="login-page">
      <section className="login-left">
        <div className="brand" style={{ padding: 0, border: 0 }}><div className="brand-mark">IX</div><div><div className="brand-name">Unified CMS</div><div className="brand-sub">Instastrategix systems</div></div></div>
        <div>
          <div className="eyebrow" style={{ color: "#abc18b" }}>One console. Three brands.</div>
          <h1>Everything your websites need, in one place.</h1>
          <p>Manage content, enquiries, affiliate products and meetings across iBool Technologies, Instastrategix and ELVORA — all from one secure workspace.</p>
        </div>
        <div className="login-stat-row"><div className="login-stat"><strong>03</strong><span>Connected websites</span></div><div className="login-stat"><strong>01</strong><span>Admin workspace</span></div><div className="login-stat"><strong>24/7</strong><span>Central visibility</span></div></div>
      </section>
      <section className="login-right">
        <div className="login-card">
          <div className="eyebrow">Administrator access</div>
          <h2>Welcome back</h2>
          <p>Sign in to access your central website management console.</p>
          <form onSubmit={submit}>
            <div className="login-field"><label className="field-label" htmlFor="email">Email address</label><div style={{ position: "relative" }}><Mail size={15} style={{ position: "absolute", left: 12, top: 12, color: "#91a0a9" }} /><input id="email" className="field-input" style={{ paddingLeft: 36 }} type="email" placeholder="admin@yourdomain.com" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div></div>
            <div className="login-field"><label className="field-label" htmlFor="password">Password</label><div style={{ position: "relative" }}><LockKeyhole size={15} style={{ position: "absolute", left: 12, top: 12, color: "#91a0a9" }} /><input id="password" className="field-input" style={{ paddingLeft: 36, paddingRight: 40 }} type={showPassword ? "text" : "password"} placeholder="Enter your password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" aria-label="Toggle password" onClick={() => setShowPassword((value) => !value)} style={{ position: "absolute", right: 11, top: 10, border: 0, background: "transparent", color: "#91a0a9" }}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></div>
            {error && <div style={{ color: "#b94e4e", background: "#fff1f0", borderRadius: 7, padding: "9px 11px", fontSize: 11, marginBottom: 14 }}>{error}</div>}
            <button className="btn btn-primary" disabled={loading} type="submit" style={{ width: "100%", height: 43, marginTop: 5 }}>{loading ? "Signing in…" : "Sign in to console"}<ArrowRight size={15} /></button>
          </form>
          <div className="login-footer">Protected administrator access · Use your configured CMS login</div>
        </div>
      </section>
    </div>
  );
}
