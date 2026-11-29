import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, checkPassword, isDev, normEmail, safeNext, sessionToken } from "@/lib/auth";
import { touchUser } from "@/lib/users";

export const dynamic = "force-dynamic";

/** POST { email, password, next } → signs in, answers { ok, next }. */
export async function POST(req: Request) {
  let b: { email?: unknown; password?: unknown; next?: unknown };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  const email = normEmail(typeof b.email === "string" ? b.email : "");
  if (!email) return Response.json({ error: "That doesn't look like an email address. Check it and try again." }, { status: 400 });
  const password = typeof b.password === "string" ? b.password : "";
  if (!checkPassword(email, password)) {
    return Response.json({ error: "Wrong email or password. Check them and try again." }, { status: 401 });
  }

  // Only a log for /admin: a database hiccup mustn't block signing in.
  await touchUser(email).catch((e) => console.error(e));
  try {
    (await cookies()).set(SESSION_COOKIE, sessionToken(email), {
      httpOnly: true,
      sameSite: "lax",
      secure: !isDev(),
      path: "/",
      maxAge: SESSION_DAYS * 86_400,
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "We couldn't sign you in. Try again in a minute." }, { status: 500 });
  }
  return Response.json({ ok: true, next: safeNext(typeof b.next === "string" ? b.next : null) });
}
