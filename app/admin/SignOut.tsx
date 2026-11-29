"use client";
import { useState } from "react";

export function SignOut() {
  const [err, setErr] = useState<string | null>(null);
  const out = async () => {
    setErr(null);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST", signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error();
      location.href = "/login";
    } catch {
      setErr("Couldn't sign you out. Try again.");
    }
  };
  return (
    <>
      <button className="btn small ghost" onClick={out}>Sign out</button>
      {err && <div className="err">{err}</div>}
    </>
  );
}
