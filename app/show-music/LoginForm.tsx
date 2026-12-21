"use client";
import { useState } from "react";

export default function LoginForm() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const send = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/show-music/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.status === 204) { location.reload(); return; }
      setErr(res.status === 401 ? "Wrong password." : "Something went wrong. Try again.");
    } catch {
      setErr("Can't reach the site. Check your wifi and try again.");
    }
    setBusy(false);
  };

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus autoComplete="current-password" />
        <button className="btn" disabled={busy || !password}>Unlock downloads</button>
      </form>
      {err && <div className="err">{err}</div>}
    </>
  );
}
