"use client";
import { useEffect, useState } from "react";
import { act, usePoll } from "@/lib/client";
import { DEFAULT_ITEMS, ITEM_KINDS, MAX_ITEMS, PICKUPS, PICKUP_IDS, TEAM_NEEDS, type ItemKind, type PickupId } from "@/lib/rules";
import type { hostView } from "@/lib/game";

type V = ReturnType<typeof hostView>;
type Draft = { id: string; name: string; emoji: string; stock: number; at: PickupId; kind: ItemKind };

const KIND_IDS = Object.keys(ITEM_KINDS) as ItemKind[];
const toDraft = (items: V["items"]): Draft[] => items.map(({ id, name, emoji, stock, at, kind }) => ({ id, name, emoji, stock, at, kind }));

// The Items tab of /admin: what each pickup spot still hands out, and the item list itself.
export default function ItemsView() {
  const { data: v, error, refresh } = usePoll<V>("view=host", 3000);
  const [draft, setDraft] = useState<Draft[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Follow the saved list until the ringmaster starts editing.
  useEffect(() => {
    if (v && !dirty) setDraft(toDraft(v.items));
  }, [v, dirty]);

  if (!v || !draft) return <p className="dim">{error ?? "Loading…"}</p>;

  const edit = (next: Draft[]) => { setDraft(next); setDirty(true); setSaved(false); };
  const change = (i: number, patch: Partial<Draft>) => edit(draft.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const takenOf = (id: string) => v.items.find((i) => i.id === id)?.taken ?? 0;
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      await act({ action: "items", items: draft });
      setDirty(false); setSaved(true);
      refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const total = draft.reduce((n, d) => n + d.stock, 0);
  const needs = TEAM_NEEDS.map((n) => ({ ...n, count: draft.filter((d) => d.kind === n.kind).reduce((s, d) => s + d.stock, 0) }));

  return (
    <>
      <h1>Items</h1>
      {(err || error) && <div className="err">{err ?? error}</div>}

      <h2>To hand out</h2>
      <p className="dim">Per pickup spot: who still waits for their item, and what is left. Players tick their own item when they pick it up.</p>
      <div className="grid">
        {PICKUP_IDS.map((pid) => {
          const waiting = v.roster.filter((p) => p.item && !p.itemGiven && v.items.find((i) => i.id === p.item)?.at === pid);
          return (
            <div key={pid} className="card" style={{ margin: 0 }}>
              <p style={{ marginTop: 0 }}><b>{PICKUPS[pid].name}</b> · {waiting.length} to hand out</p>
              {waiting.map((p) => <div key={p.id} className="dim">{v.items.find((i) => i.id === p.item)?.emoji} {p.name} <span className="mono">{p.code}</span></div>)}
              <p className="dim" style={{ marginBottom: 0 }}>Left: {v.items.filter((i) => i.at === pid).map((i) => `${i.emoji} ${i.left}`).join(" · ") || "nothing here"}</p>
            </div>
          );
        })}
      </div>

      <h2 style={{ marginTop: 28 }}>The list</h2>
      <p className="dim">
        What players pick from. {draft.length} items, {total} in all.{" "}
        {needs.map((n) => (
          <span key={n.kind}>
            {n.count
              ? <>{n.count} {ITEM_KINDS[n.kind].toLowerCase()}, so at most {n.count} teams can finish on their own (every team needs {n.label}).</>
              : <b style={{ color: "var(--bad)" }}>No {ITEM_KINDS[n.kind].toLowerCase()}: no team can finish until you press Fill teams.</b>}{" "}
          </span>
        ))}
      </p>
      <div className="items-edit">
        <div className="items-head dim"><span>Emoji</span><span>Name</span><span>Kind</span><span>Waits at</span><span>How many</span><span /></div>
        {draft.map((d, i) => {
          const held = takenOf(d.id);
          return (
            <div key={i} className="items-row">
              <input type="text" aria-label="Emoji" value={d.emoji} onChange={(e) => change(i, { emoji: e.target.value })} className="emoji" />
              <input type="text" aria-label="Name" value={d.name} maxLength={30} onChange={(e) => change(i, { name: e.target.value })} />
              <select aria-label="Kind" value={d.kind} onChange={(e) => change(i, { kind: e.target.value as ItemKind })}>
                {KIND_IDS.map((k) => <option key={k} value={k}>{ITEM_KINDS[k]}</option>)}
              </select>
              <select aria-label="Waits at" value={d.at} onChange={(e) => change(i, { at: e.target.value as PickupId })}>
                {PICKUP_IDS.map((p) => <option key={p} value={p}>{PICKUPS[p].name}</option>)}
              </select>
              <input type="number" aria-label="How many" min={0} max={99} value={d.stock} onChange={(e) => change(i, { stock: Math.max(0, Math.min(99, Math.floor(Number(e.target.value) || 0))) })} />
              <button className="btn small ghost" disabled={held > 0} title={held ? `${held} taken: lower how many to 0 instead` : undefined}
                onClick={() => edit(draft.filter((_, k) => k !== i))}>Remove</button>
              {held > 0 && <span className="dim held">{held} taken</span>}
            </div>
          );
        })}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn small ghost" disabled={draft.length >= MAX_ITEMS}
          onClick={() => edit([...draft, { id: "", name: "", emoji: "🎁", stock: 1, at: "bar", kind: "thing" }])}>Add item</button>
        <button className="btn small ghost" onClick={() => confirm("Replace the list with the 24 starting items, one of each?") && edit(DEFAULT_ITEMS.map((i) => ({ ...i })))}>Back to the 24 starting items</button>
      </div>
      <div className="row" style={{ marginTop: 6 }}>
        <button className="btn small" disabled={busy || !dirty} onClick={save}>{busy ? "Saving…" : "Save the list"}</button>
        {dirty && <button className="btn small ghost" disabled={busy} onClick={() => { setDirty(false); setErr(null); }}>Undo changes</button>}
        {saved && !dirty && <span className="dim">Saved. Phones show the new list now.</span>}
      </div>
    </>
  );
}
