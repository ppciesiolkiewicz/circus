"use client";
import { useState } from "react";
import { act, countdown, useNow, usePoll } from "@/lib/client";
import { CLASSES, ITEM_BY_ID, PICKUPS, PICKUP_IDS } from "@/lib/rules";
import type { hostView } from "@/lib/game";

type V = ReturnType<typeof hostView>;

// The ringmaster's phone. page.tsx lets only admins in.
export default function HostView({ email }: { email: string }) {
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
      <p className="dim mono">RINGMASTER · {email} · <a href="/admin">users</a></p>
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
        <p className="dim" style={{ marginTop: 8, marginBottom: 0 }}>Links: <a href="/the-big-top/screen">screen</a> · <a href="/the-big-top/poster">poster</a> · <a href="/the-big-top/stations">stations</a> · <a href="/the-big-top/play">play</a> · <a href="/dev">flow</a></p>
        <p className="dim" style={{ marginTop: 4, marginBottom: 0 }}>Play as several people in one browser, one tab each: {[1, 2, 3, 4].map((n) => <span key={n}><a href={`/the-big-top/play?p=${n}`} target="_blank" rel="noreferrer">player {n}</a>{n < 4 ? " · " : ""}</span>)}</p>
      </div>
      <h2>Players</h2>
      <table>
        <thead><tr><th>Name</th><th>Code</th><th>Class</th><th>Item</th><th>Team</th><th /></tr></thead>
        <tbody>
          {v.roster.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td className="mono">{p.code}</td>
              <td>{p.cls ? <span style={{ color: CLASSES[p.cls].color }}>{CLASSES[p.cls].symbol} {CLASSES[p.cls].name}</span> : <span className="dim">quiz</span>}</td>
              <td>
                {p.item ? (
                  <label style={{ whiteSpace: "nowrap" }}>
                    <input type="checkbox" checked={p.itemGiven} onChange={() => run({ action: "given", target: p.id })} /> {ITEM_BY_ID[p.item]?.emoji} {ITEM_BY_ID[p.item]?.name ?? p.item}
                  </label>
                ) : <span className="dim">—</span>}
              </td>
              <td>{p.team ?? <span className="dim">—</span>}</td>
              <td><button className="btn small ghost" onClick={() => confirm(`Remove ${p.name}?`) && run({ action: "remove", target: p.id })}>Remove</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 style={{ marginTop: 24 }}>Items</h2>
      <p className="dim">Tick an item in the players list when it is handed over. Per pickup spot: still to hand out, and what is left.</p>
      <div className="grid">
        {PICKUP_IDS.map((pid) => {
          const waiting = v.roster.filter((p) => p.item && !p.itemGiven && ITEM_BY_ID[p.item]?.at === pid);
          return (
            <div key={pid} className="card">
              <p style={{ marginTop: 0 }}><b>{PICKUPS[pid].name}</b> · {waiting.length} to hand out</p>
              {waiting.map((p) => <div key={p.id} className="dim">{ITEM_BY_ID[p.item!]?.emoji} {p.name} <span className="mono">{p.code}</span></div>)}
              <p className="dim" style={{ marginBottom: 0 }}>Left: {v.items.filter((i) => i.at === pid).map((i) => `${i.emoji} ${i.left}`).join(" · ")}</p>
            </div>
          );
        })}
      </div>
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
