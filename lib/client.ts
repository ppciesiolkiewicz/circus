"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const TIMEOUT_MS = 10_000;

async function withTimeout(input: string, init?: RequestInit) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: ctl.signal, cache: "no-store" });
  } catch {
    throw new Error("Can't reach the game. Check your wifi and try again.");
  } finally {
    clearTimeout(t);
  }
}

/** POST an action. Throws an Error with a message fit to show the player. */
export async function act<T = { ok: true }>(body: Record<string, unknown>): Promise<T> {
  const res = await withTimeout("/api/game", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: "The game sent back something odd. Try again." }));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data;
}

/** Poll a view every `ms`. Returns data, the last error, and a refresh function. */
export function usePoll<T>(query: string | null, ms = 2000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = useRef(query);
  q.current = query;
  const refresh = useCallback(async () => {
    if (q.current === null) return;
    try {
      const res = await withTimeout(`/api/game?${q.current}`);
      if (!res.ok) throw new Error("The game isn't answering. Retrying…");
      setData(await res.json());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (query === null) return;
    refresh();
    const t = setInterval(refresh, ms);
    return () => clearInterval(t);
  }, [query, ms, refresh]);
  return { data, error, refresh };
}

/** Shrink a camera photo to a JPEG data URL, longest side `max` px. */
export async function compressImage(file: File, max = 900): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error("That file isn't a photo we can read."));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function countdown(endsAt: number | null, now: number) {
  if (!endsAt) return null;
  const s = Math.max(0, Math.round((endsAt - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
