"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { act, compressImage, countdown, useNow, usePoll } from "@/lib/client";
import { CLASSES, CLASS_IDS, PICKUPS, QUESTS, QUIZ, TEAM_NEEDS, type ClassId, type QuestId } from "@/lib/rules";
import type { playerView } from "@/lib/game";

type View = ReturnType<typeof playerView>;
type TeamV = NonNullable<View["enemy"]>;
// One browser, many players: /the-big-top/play?p=2 keeps its own player, so several tabs
// can play against each other when testing. No ?p is the normal player.
function playerKey(slot: string | null) {
  return slot ? `bigtop-player-${slot}` : "bigtop-player";
}

function readId(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export default function PlayPage() {
  return <Suspense><Play /></Suspense>;
}

function Play() {
  const params = useSearchParams();
  const key = playerKey(params.get("p"));
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => setId(readId(key)), [key]);
  const { data, error, refresh } = usePoll<View>(id === undefined ? null : `id=${id ?? ""}`);
  const station = params.get("station") as QuestId | null;

  if (id === undefined || !data) return <div className="wrap"><p className="dim">Loading…</p>{error && <div className="err">{error}</div>}</div>;

  const onJoined = (newId: string) => {
    try { localStorage.setItem(key, newId); } catch { /* private mode: lives in memory only */ }
    setId(newId);
  };

  let body: React.ReactNode;
  if (!data.me) body = <Join onJoined={onJoined} lost={!!id} />;
  else if (data.phase === "finale") body = <Finale v={data} />;
  else if (!data.me.cls) body = <Quiz playerId={data.me.id} done={refresh} />;
  else if (!data.me.item && !data.me.noItem) body = <PickItem v={data} done={refresh} />;
  else if (!data.team?.complete) body = <Forming v={data} done={refresh} />;
  else if (!data.team.named) body = <PickName v={data} done={refresh} />;
  else if (!data.team.flagPhotoId) body = <Flag v={data} done={refresh} />;
  else if (station && QUESTS[station]) body = <Station v={data} q={station} done={refresh} />;
  else body = <Hub v={data} />;

  return (
    <>
      {data.message && <div className="banner">{data.message}</div>}
      {error && <div className="err" style={{ margin: 0, borderRadius: 0 }}>{error}</div>}
      {body}
    </>
  );
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr(null);
    try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, err, run, Err: () => (err ? <div className="err">{err}</div> : null) };
}

function Join({ onJoined, lost }: { onJoined: (id: string) => void; lost: boolean }) {
  const [name, setName] = useState("");
  const a = useAction();
  return (
    <div className="wrap">
      <p className="dim mono">PARADISE CIRCUS</p>
      <h1>Welcome to the Big Top</h1>
      {lost && <p className="dim">The game was restarted, so join again.</p>}
      <p>Answer three questions to find out who you are in the circus. Then find the people you need to make your team.</p>
      <form onSubmit={(e) => { e.preventDefault(); a.run(async () => onJoined((await act<{ id: string }>({ action: "join", name })).id)); }}>
        <input type="text" placeholder="Your first name" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={24} />
        <button className="btn" disabled={a.busy || !name.trim()}>Start</button>
      </form>
      <a.Err />
    </div>
  );
}

function Quiz({ playerId, done }: { playerId: string; done: () => void }) {
  const [answers, setAnswers] = useState<number[]>([]);
  const a = useAction();
  const i = answers.length;
  const submit = (all: number[]) => a.run(async () => { await act({ action: "quiz", playerId, answers: all }); done(); });
  if (i >= QUIZ.length) {
    return <div className="wrap"><p className="dim">Finding your place in the circus…</p><a.Err />{a.err && <button className="btn" onClick={() => submit(answers)}>Try again</button>}</div>;
  }
  return (
    <div className="wrap">
      <p className="dim mono">QUESTION {i + 1} OF {QUIZ.length}</p>
      <h1>{QUIZ[i].q}</h1>
      {QUIZ[i].answers.map((ans, k) => (
        <button key={k} className="btn ghost" onClick={() => { const next = [...answers, k]; setAnswers(next); if (next.length === QUIZ.length) submit(next); }}>
          {ans.text}
        </button>
      ))}
    </div>
  );
}

function Forming({ v, done }: { v: View; done: () => void }) {
  const me = v.me!;
  const cls = CLASSES[me.cls as ClassId];
  const mine = v.items.find((i) => i.id === me.item);
  const members = v.team?.members ?? [{ id: me.id, name: me.name, cls: me.cls, itemEmoji: mine?.emoji ?? null, itemName: mine?.name ?? null }];
  const have = new Set(members.map((m) => m.cls));
  const missing = CLASS_IDS.filter((c) => !have.has(c));
  const [code, setCode] = useState("");
  const [changing, setChanging] = useState(false);
  const a = useAction();
  const now = useNow();
  const left = countdown(v.formingEndsAt, now);
  if (changing) return <PickItem v={v} done={() => { setChanging(false); done(); }} onCancel={() => setChanging(false)} />;
  const allColours = missing.length === 0;
  return (
    <div style={{ background: cls.color, color: "#140c05", minHeight: "100dvh" }}>
      <div className="wrap" style={{ textAlign: "center" }}>
        <div className="symbol">{cls.symbol}</div>
        <h1 style={{ fontSize: "2.6rem" }}>{cls.name}</h1>
        {members.length === 1 && me.reason && <p>{me.reason}</p>}
        {!allColours && <p style={{ fontWeight: 600 }}>Hold up your phone. Find one of each colour you don&rsquo;t have:</p>}
        <div className="row" style={{ justifyContent: "center", fontSize: "1.2rem" }}>
          {missing.map((c) => (
            <span key={c} className="pill" style={{ background: CLASSES[c].color, color: "#140c05", border: "2px solid #140c05" }}>
              {CLASSES[c].symbol} {CLASSES[c].name}
            </span>
          ))}
        </div>
        {v.needs.length > 0 && (
          <p style={{ fontWeight: 600 }}>
            {allColours
              ? <>You have every colour. Your team still needs {v.needs.join(" and ")}. One of you can change their item.</>
              : <>Your team also needs {v.needs.join(" and ")}.</>}
          </p>
        )}
        {left && <p className="mono" style={{ marginTop: 10 }}>Teams close in {left}</p>}
        <div className="card" style={{ background: "#140c05e6", color: "var(--ink)", textAlign: "left" }}>
          <p className="dim" style={{ marginBottom: 4 }}>Your code</p>
          <div className="mono" style={{ fontSize: "3rem", letterSpacing: ".3em" }}>{me.code}</div>
          <p className="dim">Show it to the people you meet. When you find someone you need, type their code here:</p>
          <form onSubmit={(e) => { e.preventDefault(); a.run(async () => { await act({ action: "link", playerId: me.id, code }); setCode(""); done(); }); }}>
            <input type="text" className="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={3} placeholder="ABC" autoCapitalize="characters" />
            <button className="btn" disabled={a.busy || code.length !== 3}>Add to my team</button>
          </form>
          <a.Err />
          <p className="dim" style={{ marginTop: 12, marginBottom: 4 }}>Your team so far</p>
          <div className="row">{members.map((m) => <Member key={m.id} m={m} />)}</div>
          <MyItem v={v} done={done} />
          {!me.itemGiven && <button className="btn small ghost" style={{ marginTop: 8 }} onClick={() => setChanging(true)}>{me.item ? "Change my item" : "Look for an item"}</button>}
        </div>
      </div>
    </div>
  );
}

function Member({ m }: { m: { name: string; cls: ClassId | null; itemEmoji?: string | null; itemName?: string | null } }) {
  const c = m.cls ? CLASSES[m.cls] : null;
  return <span className="pill"><span style={{ color: c?.color }}>{c?.symbol}</span> {m.name}{m.itemEmoji && <span title={m.itemName ?? undefined}> {m.itemEmoji}</span>}</span>;
}

/** Which item I picked and where to collect it. */
function MyItem({ v, done }: { v: View; done?: () => void }) {
  const a = useAction();
  const it = v.items.find((i) => i.id === v.me?.item);
  if (!it) return v.me?.noItem ? <p style={{ marginTop: 12, marginBottom: 0 }}>No item for you this time.</p> : null;
  const at = PICKUPS[it.at];
  // Closed event: no code check at the pickup spot. The player says they took it.
  const got = () => a.run(async () => { await act({ action: "gotItem", playerId: v.me!.id }); done?.(); });
  return (
    <>
      <p style={{ marginTop: 12, marginBottom: 0 }}>
        Your item: <b>{it.emoji} {it.name}</b>.{" "}
        {v.me!.itemGiven ? "You have it." : <>Pick it up at <b>{at.name}</b>. {at.where}</>}
      </p>
      {!v.me!.itemGiven && <button className="btn small" style={{ marginTop: 8 }} disabled={a.busy} onClick={got}>I&apos;ve got it</button>}
      <a.Err />
    </>
  );
}

const NEEDED_KINDS = new Set<string>(TEAM_NEEDS.map((n) => n.kind));

/** Items on a ring. Tap one to see it in the middle, then take it. */
function PickItem({ v, done, onCancel }: { v: View; done: () => void; onCancel?: () => void }) {
  const a = useAction();
  const mine = v.me!.item;
  const [sel, setSel] = useState<string | null>(mine);
  const pick = (item: string) => a.run(async () => { await act({ action: "item", playerId: v.me!.id, item }); done(); });
  const skip = () => a.run(async () => { await act({ action: "noItem", playerId: v.me!.id }); done(); });
  const isGone = (i: View["items"][number]) => i.left === 0 && i.id !== mine;
  const allGone = v.items.every(isGone);
  const n = v.items.length;
  // Ring radius 41% of the box; each item gets nearly all of its share of the circle, capped.
  const size = Math.min(17, (0.95 * 2 * Math.PI * 41) / Math.max(n, 1));
  const s = v.items.find((i) => i.id === sel);
  const needs = TEAM_NEEDS.map((x) => x.label).join(" and ");
  return (
    <div className="wrap">
      <p className="dim mono">YOUR ITEM</p>
      <h1>Pick one thing</h1>
      <p>Only one of each, and not enough for everyone. First come, first served. Every team needs {needs}. Those have an orange ring.</p>
      {allGone && <div className="card"><p style={{ margin: 0 }}>Everything is gone. Go on without an item. If someone gives theirs back, it shows up here.</p></div>}
      <a.Err />
      <div className="ring" style={{ containerType: "inline-size" }}>
        {v.items.map((i, k) => {
          const ang = (-90 + (k * 360) / n) * (Math.PI / 180);
          const gone = isGone(i);
          const cls = ["ring-item", NEEDED_KINDS.has(i.kind) && "need", i.id === sel && "on", i.id === mine && "mine"].filter(Boolean).join(" ");
          return (
            <button key={i.id} className={cls} disabled={a.busy || gone} aria-label={`${i.name}${gone ? ", gone" : ""}`} aria-pressed={i.id === sel}
              style={{ left: `${50 + 41 * Math.cos(ang)}%`, top: `${50 + 41 * Math.sin(ang)}%`, width: `${size}%`, height: `${size}%`, fontSize: `${size * 0.55}cqw` }}
              onClick={() => setSel(i.id)}>
              {i.emoji}
            </button>
          );
        })}
        <div className="ring-center">
          {s ? (
            <>
              <div className="big">{s.emoji}</div>
              <b>{s.name}</b>
              <span className="dim" style={{ fontSize: ".85rem" }}>
                {NEEDED_KINDS.has(s.kind) ? "Your team needs one · " : ""}{PICKUPS[s.at].name}
              </span>
              {s.id === mine
                ? <span className="dim" style={{ marginTop: 8 }}>This one is yours.</span>
                : isGone(s)
                  ? <span className="dim" style={{ marginTop: 8 }}>Gone</span>
                  : <button className="btn" disabled={a.busy} onClick={() => pick(s.id)}>{mine ? "Swap for this" : "Take it"}</button>}
            </>
          ) : (
            <span className="dim">Tap an item</span>
          )}
        </div>
      </div>
      <p className="dim" style={{ textAlign: "center", fontSize: ".9rem" }}>{v.items.filter((i) => !isGone(i)).length} of {n} still here</p>
      {onCancel && <button className="btn ghost" onClick={onCancel}>{mine ? "Keep my item" : "Back"}</button>}
      {!onCancel && <button className="btn ghost" disabled={a.busy} onClick={skip}>Go on without an item</button>}
      {onCancel && mine && <button className="btn ghost" disabled={a.busy} onClick={() => { if (confirm("Give your item back for someone else?")) skip(); }}>Give my item back</button>}
    </div>
  );
}

function TeamHeader({ v }: { v: View }) {
  return (
    <div className="card">
      <p className="dim mono" style={{ marginBottom: 4 }}>{v.team!.name ?? "YOUR TEAM"} · {v.team!.score} pts</p>
      <div className="row">{v.team!.members.map((m) => <Member key={m.id} m={m} />)}</div>
    </div>
  );
}

function PickName({ v, done }: { v: View; done: () => void }) {
  const a = useAction();
  return (
    <div className="wrap">
      <h1>You&rsquo;re a team!</h1>
      <TeamHeader v={v} />
      <p>Say hello to each other. Then choose your team name together. One person taps it.</p>
      {v.team!.nameOptions.map((n) => (
        <button key={n} className="btn ghost" disabled={a.busy} onClick={() => a.run(async () => { await act({ action: "name", playerId: v.me!.id, name: n }); done(); })}>{n}</button>
      ))}
      <a.Err />
    </div>
  );
}

function PhotoButton({ label, onPhoto, busy }: { label: string; onPhoto: (dataUrl: string) => Promise<void>; busy: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <label className="btn" style={{ opacity: busy ? 0.5 : 1 }}>
        {busy ? "Uploading…" : label}
        <input type="file" accept="image/*" capture="environment" hidden disabled={busy}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setErr(null);
            try { await onPhoto(await compressImage(f)); } catch (x) { setErr((x as Error).message); }
          }} />
      </label>
      {err && <div className="err">{err}</div>}
    </>
  );
}

function Flag({ v, done }: { v: View; done: () => void }) {
  const a = useAction();
  return (
    <div className="wrap">
      <p className="dim mono">FIRST TASK</p>
      <h1>Make a flag for {v.team!.name}</h1>
      <TeamHeader v={v} />
      <p>Go to the craft table. Make your team&rsquo;s flag with paper, pens and tape. Then take a photo of all of you holding it.</p>
      <PhotoButton label="Take the flag photo" busy={a.busy} onPhoto={(dataUrl) => a.run(async () => { await act({ action: "flag", playerId: v.me!.id, dataUrl }); done(); })} />
      <a.Err />
    </div>
  );
}

function TeamCard({ t, title }: { t: TeamV; title: string }) {
  return (
    <div className="card">
      <p className="dim mono" style={{ marginBottom: 6 }}>{title}</p>
      {t.flagPhotoId && <img src={`/api/photo/${t.flagPhotoId}`} alt={`${t.name} flag`} style={{ width: "100%", borderRadius: 10, marginBottom: 8 }} />}
      <h2>{t.name}</h2>
      <div className="row">{t.members.map((m) => <Member key={m.id} m={m} />)}</div>
    </div>
  );
}

function Hub({ v }: { v: View }) {
  const enemyKey = `bigtop-seen-${v.enemy?.id}`;
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    try { setSeen(!v.enemy || localStorage.getItem(enemyKey) === "1"); } catch { setSeen(true); }
  }, [v.enemy, enemyKey]);
  if (v.enemy && !seen) {
    return (
      <div className="wrap" style={{ textAlign: "center" }}>
        <p className="dim mono">YOUR ENEMY</p>
        <h1 style={{ fontSize: "2.6rem" }}>{v.enemy.name}</h1>
        <TeamCard t={v.enemy} title="THEY ARE OUT THERE" />
        <p>Find them and say hello. Beat their score by the end of the night.</p>
        <button className="btn" onClick={() => { try { localStorage.setItem(enemyKey, "1"); } catch {} setSeen(true); }}>Got it</button>
      </div>
    );
  }
  const done = v.team!.done;
  return (
    <div className="wrap">
      <TeamHeader v={v} />
      <div className="card"><MyItem v={v} /></div>
      {v.enemy ? <TeamCard t={v.enemy} title="YOUR ENEMY" /> : <div className="card"><p className="dim" style={{ margin: 0 }}>Your enemy is on the way. You&rsquo;ll meet them when the next team raises its flag.</p></div>}
      <h2>Stations</h2>
      <p className="dim">Station signs with QR codes are hidden around the venue. Scan one with your phone camera to open it.</p>
      {(Object.keys(QUESTS) as QuestId[]).map((q) => (
        <div key={q} className="card row" style={{ justifyContent: "space-between" }}>
          <span>{QUESTS[q].title}</span>
          <span className="mono">{done[q] ? "✓ done" : `${QUESTS[q].points} pts`}</span>
        </div>
      ))}
    </div>
  );
}

function Station({ v, q, done }: { v: View; q: QuestId; done: () => void }) {
  const router = useRouter();
  const slot = useSearchParams().get("p");
  const a = useAction();
  const [code, setCode] = useState("");
  const [word, setWord] = useState("");
  const t = v.team!;
  const quest = QUESTS[q];
  const back = () => router.replace(slot ? `/the-big-top/play?p=${encodeURIComponent(slot)}` : "/the-big-top/play");
  const finish = (extra: Record<string, unknown>) =>
    a.run(async () => { await act({ action: "quest", playerId: v.me!.id, quest: q, ...extra }); done(); });
  const clsName = CLASSES[t.talentClass].name;
  const text = quest.text.replace("{cls}", (/^[AEIOU]/.test(clsName) ? "an " : "a ") + clsName);
  return (
    <div className="wrap">
      <p className="dim mono">STATION · {quest.points} PTS</p>
      <h1>{quest.title}</h1>
      <p>{text}</p>
      {t.done[q] ? (
        <div className="card"><p style={{ margin: 0 }}>✓ Your team has done this one.</p></div>
      ) : q === "truce" ? (
        v.enemy ? <PhotoButton label="Take the selfie" busy={a.busy} onPhoto={(dataUrl) => finish({ dataUrl })} />
          : <div className="card"><p className="dim" style={{ margin: 0 }}>You don&rsquo;t have an enemy team yet. Come back when you do.</p></div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); finish({ code, word }); }}>
          <input type="text" className="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={3} placeholder="ABC" autoCapitalize="characters" />
          {q === "fact" && <input type="text" style={{ marginTop: 8 }} value={word} onChange={(e) => setWord(e.target.value)} placeholder="One word about them" maxLength={20} />}
          <button className="btn" disabled={a.busy || code.length !== 3 || (q === "fact" && !word.trim())}>Done</button>
        </form>
      )}
      <a.Err />
      <button className="btn ghost" onClick={back}>Back to my team</button>
    </div>
  );
}

function Finale({ v }: { v: View }) {
  const rank = v.ranking ?? [];
  const pos = v.team ? rank.findIndex((t) => t.id === v.team!.id) + 1 : 0;
  const enemy = v.enemy && rank.find((t) => t.id === v.enemy!.id);
  const mine = v.team && rank.find((t) => t.id === v.team!.id);
  return (
    <div className="wrap" style={{ textAlign: "center" }}>
      <p className="dim mono">THE SHOW IS OVER</p>
      <h1>Come to the main screen</h1>
      {mine && (
        <div className="card">
          <h2>{mine.name}</h2>
          <p className="mono">{mine.score} pts · place {pos} of {rank.length}</p>
          {enemy && <p>{mine.score > enemy.score ? `You beat ${enemy.name}.` : mine.score === enemy.score ? `A draw with ${enemy.name}.` : `${enemy.name} beat you this time.`}</p>}
          <div className="row" style={{ justifyContent: "center" }}>{mine.members.map((m) => <Member key={m.id} m={m} />)}</div>
        </div>
      )}
    </div>
  );
}
