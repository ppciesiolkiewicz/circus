import { redirect } from "next/navigation";

type Params = Promise<Record<string, string | string[] | undefined>>;

/**
 * The game moved from /play, /host, … to /the-big-top/play, … The old pages
 * stay as redirects so posters and station QR codes already printed still work.
 */
export async function moved(path: string, searchParams: Params): Promise<never> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) {
    for (const one of Array.isArray(v) ? v : v === undefined ? [] : [v]) q.append(k, one);
  }
  const qs = q.toString();
  redirect(`/the-big-top/${path}${qs ? `?${qs}` : ""}`);
}
