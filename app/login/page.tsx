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
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<{ to: string; devLink?: string } | null>(null);

  const send = async () => {
    setBusy(true); setErr(null);
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next }),
        signal: ctl.signal,
      });
      const data = await res.json().catch(() => ({ error: "Something went wrong. Try again." }));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
      setSent({ to: email.trim(), devLink: data.devLink });
    } catch (e) {
      setErr((e as Error).name === "AbortError" ? "Can't reach the site. Check your wifi and try again." : (e as Error).message);
    } finally {
      clearTimeout(t);
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="wrap">
        <p className="dim mono">PARADISE CIRCUS</p>
        <h1>Check your email</h1>
        <p>We sent a sign-in link to <b>{sent.to}</b>. Open it on this phone. It works for 15 minutes.</p>
        {sent.devLink && (
          <div className="card">
            <p className="dim" style={{ marginBottom: 6 }}>Development: no email is sent. Use this link.</p>
            <a className="btn" href={sent.devLink}>Sign in as {sent.to}</a>
          </div>
        )}
        <button className="btn ghost" onClick={() => setSent(null)}>Use a different email</button>
      </div>
    );
  }

  return (
    <div className="wrap">
      <p className="dim mono">PARADISE CIRCUS</p>
      <h1>Sign in</h1>
      {params.get("expired") && <div className="err">That link has expired or was already changed. Ask for a new one.</div>}
      {params.get("failed") && <div className="err">We couldn&rsquo;t sign you in. Try again.</div>}
      <p>Type your email. We&rsquo;ll send you a link to sign in. No password.</p>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus autoComplete="email" inputMode="email" />
        <button className="btn" disabled={busy || !email.trim()}>{busy ? "Sending…" : "Send me a link"}</button>
      </form>
      {err && <div className="err">{err}</div>}
    </div>
  );
}
