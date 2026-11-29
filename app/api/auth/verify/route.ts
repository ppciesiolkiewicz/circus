import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, emailFromLoginToken, isDev, safeNext, sessionToken } from "@/lib/auth";
import { touchUser } from "@/lib/users";

export const dynamic = "force-dynamic";

// Relative Location: the browser resolves it against the host it is on.
const go = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

/** The link in the email lands here: sign in, then go where the person was heading. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  const email = emailFromLoginToken(url.searchParams.get("t"));
  if (!email) {
    return go(`/login?expired=1&next=${encodeURIComponent(next)}`);
  }
  try {
    await touchUser(email);
  } catch (e) {
    console.error(e);
    return go(`/login?failed=1&next=${encodeURIComponent(next)}`);
  }
  (await cookies()).set(SESSION_COOKIE, sessionToken(email), {
    httpOnly: true,
    sameSite: "lax",
    secure: !isDev(),
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return go(next);
}
