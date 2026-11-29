"use client";
import { countdown, useNow, usePoll } from "@/lib/client";
import { CLASSES, CLASS_IDS } from "@/lib/rules";
import type { screenView } from "@/lib/game";

type V = ReturnType<typeof screenView>;

// The big screen on the wall. Shows how to join, the flag wall and the feed;
// at the finale, every rivalry and the top three.
export default function ScreenView({ joinQr, joinUrl }: { joinQr: string; joinUrl: string }) {
  const { data: v, error } = usePoll<V>("view=screen", 3000);
  const now = useNow();
  if (!v) return <p className="wrap dim">{error ?? "Loading…"}</p>;
  const byId = Object.fromEntries(v.teams.map((t) => [t.id, t]));
  const left = countdown(v.formingEndsAt, now);

  if (v.phase === "finale") {
    const pairs = v.teams.filter((t) => t.enemyId && t.id < t.enemyId! && byId[t.enemyId!]);
    return (
      <main style={{ padding: "3vw" }}>
        <h1 style={{ fontSize: "4vw" }}>The show is over</h1>
        <div className="row" style={{ gap: "2vw", alignItems: "stretch" }}>
          {v.teams.slice(0, 3).map((t, i) => (
            <div key={t.id} className="card" style={{ flex: 1, textAlign: "center" }}>
              <div style={{ fontSize: "3vw" }}>{["🥇", "🥈", "🥉"][i]}</div>
              {t.flagPhotoId && <img src={`/api/photo/${t.flagPhotoId}`} alt="" style={{ width: "100%", borderRadius: 10 }} />}
              <h2 style={{ fontSize: "2.2vw" }}>{t.name}</h2>
              <p className="mono">{t.score} pts</p>
            </div>
          ))}
        </div>
        <h2 style={{ marginTop: "2vw" }}>Rivalries</h2>
        <div className="grid">
          {pairs.map((a) => {
            const b = byId[a.enemyId!];
            const w = a.score === b.score ? null : a.score > b.score ? a : b;
            return <div key={a.id} className="card">{a.name} <span className="dim">vs</span> {b.name}<br /><b>{w ? `${w.name} win` : "A draw"}</b></div>;
          })}
        </div>
      </main>
    );
  }

  const flags = v.teams.filter((t) => t.flagPhotoId);
  return (
    <main style={{ display: "grid", gridTemplateColumns: "minmax(260px, 28vw) 1fr", minHeight: "100dvh" }}>
      <aside style={{ background: "#f6eadb", color: "#14100c", padding: "2vw", display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="mono" style={{ letterSpacing: ".25em" }}>PARADISE CIRCUS</div>
        <h1 style={{ fontSize: "3vw" }}>The Big Top</h1>
        <div dangerouslySetInnerHTML={{ __html: joinQr }} style={{ width: "100%" }} />
        <p className="mono" style={{ fontSize: ".8rem", wordBreak: "break-all" }}>{joinUrl}</p>
        {v.message && <div style={{ background: "var(--ember)", padding: 12, borderRadius: 10, fontWeight: 600 }}>{v.message}</div>}
        {left && <div style={{ fontSize: "2.4vw", fontWeight: 800 }}>Teams close in <span className="mono">{left}</span></div>}
        <div>
          {CLASS_IDS.map((c) => (
            <div key={c} className="row" style={{ justifyContent: "space-between", fontSize: "1.3vw", fontWeight: 600 }}>
              <span><span style={{ color: CLASSES[c].color }}>{CLASSES[c].symbol}</span> {CLASSES[c].name}s</span>
              <span className="mono">{v.counts[c]}</span>
            </div>
          ))}
          <p style={{ marginTop: 8 }}>{v.players} players · {v.teams.length} teams · {v.loose} still looking</p>
        </div>
      </aside>
      <section style={{ padding: "2vw" }}>
        {error && <div className="err">{error}</div>}
        <h2>Flag wall</h2>
        {flags.length === 0 && <p className="dim">No flags yet. The first team to raise one appears here.</p>}
        <div className="grid">
          {flags.map((t) => (
            <figure key={t.id} style={{ margin: 0 }}>
              <img src={`/api/photo/${t.flagPhotoId}`} alt={`${t.name} flag`} />
              <figcaption style={{ marginTop: 4 }}>{t.name} <span className="dim mono">· {t.score}</span></figcaption>
            </figure>
          ))}
        </div>
        <h2 style={{ marginTop: "2vw" }}>Latest</h2>
        {v.feed.map((f) => <p key={f.at + f.text} style={{ margin: "0 0 6px" }}>{f.text}</p>)}
      </section>
    </main>
  );
}
