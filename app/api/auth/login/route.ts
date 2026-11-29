import { isDev, loginToken, normEmail, safeNext, sendLoginLink } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** POST { email, next } → emails a sign-in link. */
export async function POST(req: Request) {
  let b: { email?: unknown; next?: unknown };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  const email = normEmail(typeof b.email === "string" ? b.email : "");
  if (!email) return Response.json({ error: "That doesn't look like an email address. Check it and try again." }, { status: 400 });

  // The link must open on the host the person typed (the cookie belongs to it).
  // req.url can't be trusted for that: under `next dev -H 0.0.0.0` it says 0.0.0.0.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  // In production never trust the header (a forged Host would send the token
  // elsewhere): PUBLIC_URL, else Vercel's production domain.
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const fromHeader = host ? `${proto}://${host}` : new URL(req.url).origin;
  const origin = (process.env.PUBLIC_URL || (!isDev() && vercel ? `https://${vercel}` : fromHeader)).replace(/\/$/, "");
  const next = safeNext(typeof b.next === "string" ? b.next : null);
  const link = `${origin}/api/auth/verify?t=${encodeURIComponent(loginToken(email))}&next=${encodeURIComponent(next)}`;

  try {
    const { devLink } = await sendLoginLink(email, link);
    return Response.json({ ok: true, devLink });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "We couldn't send the email. Try again in a minute." }, { status: 500 });
  }
}
