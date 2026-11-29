"use client";
import { useState } from "react";
import { act, countdown, useNow, usePoll } from "@/lib/client";
import { CLASSES } from "@/lib/rules";
import type { hostView } from "@/lib/game";

type V = ReturnType<typeof hostView>;

// The ringmaster's phone. No login in the prototype.
export default function Host() {
  const { data: v, error, refresh } = usePoll<V>("view=host", 2000);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const now = useNow();
  const run = async (body: Record<string, unknown>) => {
    setErr(null);
    try { await act(body); refresh(); } catch (e) { setErr((e as Error).message); }
  };
  if (!v) return <p className="wrap dim">{error ?? "Loading…"}</p>;
  const left = countdown(v.formingEndsAt, now);
  return (
    <main className="wrap" style={{ maxWidth: 720 }}>
      <p className="dim mono">RINGMASTER</p>
      <h1>Host controls</h1>
      {(err || error) && <div className="err">{err ?? error}</div>}
      <div className="card">
        <p>{v.players} players · {v.teams.length} teams · {v.loose} not in a team · phase <b>{v.phase}</b>{left && <> · teams close in <span className="mono">{left}</span></>}</p>
        <div className="row">
          <button className="btn small" onClick={() => run({ action: "timer", minutes: 8 })}>Start 8 min team timer</button>
          <button className="btn small ghost" onClick={() => run({ action: "timer", minutes: 0 })}>Clear timer</button>
          <button className="btn small" onClick={() => run({ action: "fill" })}>Fill teams</button>
          <button className="btn small" onClick={() => confirm("End the game for everyone?") && run({ action: "finale" })}>End game</button>
        </div>
      </div>
      <div className="card">
        <form className="row" onSubmit={(e) => { e.preventDefault(); run({ action: "message", text: msg }); }}>
          <input type="text" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Message to every phone" style={{ flex: 1 }} />
          <button className="btn small">Send</button>
          <button type="button" className="btn small ghost" onClick={() => { setMsg(""); run({ action: "message", text: "" }); }}>Clear</button>
        </form>
      </div>
      <div className="card">
        <p className="dim" style={{ marginBottom: 6 }}>Testing</p>
        <div className="row">
          <button className="btn small ghost" onClick={() => run({ action: "bots", n: 7 })}>Add 7 bots</button>
          <button className="btn small ghost" onClick={() => run({ action: "botsPlay" })}>Bots make teams and flags</button>
          <button className="btn small ghost" onClick={() => confirm("Wipe the whole game?") && run({ action: "reset" })}>Reset game</button>
        </div>
        <p className="dim" style={{ marginTop: 8, marginBottom: 0 }}>Links: <a href="/screen">screen</a> · <a href="/poster">poster</a> · <a href="/stations">stations</a> · <a href="/play">play</a> · <a href="/dev">flow</a></p>
      </div>
      <h2>Players</h2>
      <table>
        <thead><tr><th>Name</th><th>Code</th><th>Class</th><th>Team</th><th /></tr></thead>
        <tbody>
          {v.roster.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td className="mono">{p.code}</td>
              <td>{p.cls ? <span style={{ color: CLASSES[p.cls].color }}>{CLASSES[p.cls].symbol} {CLASSES[p.cls].name}</span> : <span className="dim">quiz</span>}</td>
              <td>{p.team ?? <span className="dim">—</span>}</td>
              <td><button className="btn small ghost" onClick={() => confirm(`Remove ${p.name}?`) && run({ action: "remove", target: p.id })}>Remove</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 style={{ marginTop: 24 }}>Photos</h2>
      <div className="grid">
        {v.allPhotos.map((p) => (
          <div key={p.id} style={{ opacity: p.hidden ? 0.35 : 1 }}>
            <img src={`/api/photo/${p.id}`} alt="" />
            <button className="btn small ghost" onClick={() => run({ action: "hide", photoId: p.id })}>{p.hidden ? "Show" : "Hide"}</button>
          </div>
        ))}
      </div>
    </main>
  );
}
