"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}

const TIMEOUT_MS = 15_000;

function Login() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/the-big-top/play";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const send = async () => {
    setBusy(true); setErr(null);
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, next }),
        signal: ctl.signal,
      });
      const data = await res.json().catch(() => ({ error: "Something went wrong. Try again." }));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
      location.href = data.next;
    } catch (e) {
      setErr((e as Error).name === "AbortError" ? "Can't reach the site. Check your wifi and try again." : (e as Error).message);
      setBusy(false);
    } finally {
      clearTimeout(t);
    }
  };

  return (
    <div className="wrap">
      <p className="dim mono">PARADISE CIRCUS</p>
      <h1>Sign in</h1>
      <p>Only for the ringmaster. Type your email and password.</p>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus autoComplete="email" inputMode="email" />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <button className="btn" disabled={busy || !email.trim() || !password}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      {err && <div className="err">{err}</div>}
    </div>
  );
}
