import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/*
 * Sign-in with email and password. Low stakes, so both are hardcoded:
 * only the admin emails can sign in, all with PASSWORD below.
 *
 * 1. /login posts email + password to /api/auth/login.
 * 2. Right pair: a signed session cookie (30 days). The users list on /admin
 *    is a log of sign-ins; it doesn't gate anything, so MongoDB being down
 *    never locks you out.
 *
 * Env (both optional):
 *   AUTH_SECRET   overrides the built-in signing secret.
 *   ADMIN_EMAILS  comma-separated emails that can sign in. Default: Pio's email below.
 */

const PASSWORD = "coconut";

export const SESSION_COOKIE = "circus_session";
export const SESSION_DAYS = 30;

export const isDev = () => process.env.NODE_ENV === "development";

function secret(): string {
  return process.env.AUTH_SECRET || "paradise-circus-big-top";
}

type Token = { e: string; k: "session"; exp: number };

function sign(t: Token): string {
  const body = Buffer.from(JSON.stringify(t)).toString("base64url");
  const mac = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function verify(token: string | undefined, kind: Token["k"]): string | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const want = createHmac("sha256", secret()).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const t = JSON.parse(Buffer.from(body, "base64url").toString()) as Token;
    if (t.k !== kind || t.exp < Date.now()) return null;
    return t.e;
  } catch {
    return null;
  }
}

export function normEmail(raw: string): string | null {
  const e = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200 ? e : null;
}

export const sessionToken = (email: string) =>
  sign({ e: email, k: "session", exp: Date.now() + SESSION_DAYS * 86_400_000 });

/** Only same-site paths, so the link can't bounce someone to another site. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/the-big-top/play";
}

const DEFAULT_ADMINS = ["ppciesiolkiewicz@gmail.com"];

function admins(): string[] {
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.length ? list : DEFAULT_ADMINS;
}

export function isAdmin(email: string): boolean {
  return admins().includes(email);
}

export type Session = { email: string; admin: boolean };

/** The user a session cookie value belongs to, or null. proxy.js uses this for the book. */
export async function sessionFromCookie(value: string | undefined): Promise<Session | null> {
  const email = verify(value, "session");
  if (!email || !isAdmin(email)) return null;
  return { email, admin: true };
}

/** The signed-in user, or null. */
export async function getSession(): Promise<Session | null> {
  return sessionFromCookie((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Only admin emails sign in, with the one password. Case and spaces don't matter. */
export function checkPassword(email: string, password: string): boolean {
  return isAdmin(email) && password.trim().toLowerCase() === PASSWORD;
}
