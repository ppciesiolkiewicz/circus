"use client";
import { useEffect, useState } from "react";
import type { User } from "@/lib/users";
import { SignOut } from "./SignOut";

const when = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

async function call(url: string, init?: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new Error("Can't reach the site. Check your wifi and try again.");
  }
  const data = await res.json().catch(() => ({ error: "Something went wrong. Try again." }));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data;
}

export function UsersView({ me, initial }: { me: string; initial: User[] }) {
  const [users, setUsers] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Dates use this phone's timezone, which the server doesn't know: format after hydration.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const at = (t: number) => (mounted ? when(t) : "…");

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr(null);
    try {
      await fn();
      setUsers((await call("/api/admin/users")).users);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = (email: string) => {
    const self = email === me ? " You will be signed out too." : "";
    if (confirm(`Remove ${email}?${self}`)) run(() => call(`/api/admin/users?email=${encodeURIComponent(email)}`, { method: "DELETE" }));
  };
  const removeAll = () => {
    if (confirm(`Remove all ${users.length} users? Everyone is signed out, you too.`)) {
      run(async () => { await call("/api/admin/users?all=1", { method: "DELETE" }); location.href = "/login?next=/admin"; });
    }
  };

  return (
    <main className="wrap" style={{ maxWidth: 720 }}>
      <p className="dim mono">RINGMASTER · {me} · <a href="/the-big-top/host">game</a></p>
      <h1>Users</h1>
      <p className="dim">Everyone who has signed in with their email. Removing someone signs them out. They can sign in again.</p>
      {err && <div className="err">{err}</div>}
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn small ghost" disabled={busy} onClick={() => run(async () => {})}>Refresh</button>
        <button className="btn small ghost" disabled={busy || !users.length} onClick={removeAll}>Remove everyone</button>
        <SignOut />
      </div>
      {users.length ? (
        <table>
          <thead><tr><th>Email</th><th>First sign-in</th><th>Last sign-in</th><th>Sign-ins</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.email}>
                <td>{u.email}{u.email === me && <span className="dim"> (you)</span>}</td>
                <td>{at(u.createdAt)}</td>
                <td>{at(u.lastLoginAt)}</td>
                <td className="mono">{u.logins}</td>
                <td><button className="btn small ghost" disabled={busy} onClick={() => remove(u.email)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="dim">No one has signed in yet.</p>
      )}
    </main>
  );
}
