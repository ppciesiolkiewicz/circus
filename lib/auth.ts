import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { findUser } from "./users";

/*
 * Email sign-in, no passwords.
 *
 * 1. /login posts an email. We email a link holding a signed token (15 min).
 * 2. The link hits /api/auth/verify, which saves the user and sets a signed
 *    session cookie (30 days).
 * 3. A session counts only while its user is still in the users list, so
 *    deleting a user (or "Remove everyone" on /admin) signs them out.
 *
 * Env:
 *   AUTH_SECRET     random string that signs tokens. Required in production.
 *   ADMIN_EMAILS    comma-separated admin emails (/admin, /the-big-top/host, /book). Default:
 *                   Pio's email below. Anyone can sign in; only these are admins.
 *   RESEND_API_KEY  sends the email through Resend. Unset in development: the
 *                   link is shown on the login page instead.
 *   EMAIL_FROM      sender, e.g. "Paradise Circus <hello@yourdomain.com>".
 */

export const SESSION_COOKIE = "circus_session";
export const SESSION_DAYS = 30;
const LOGIN_MINUTES = 15;

export const isDev = () => process.env.NODE_ENV === "development";

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s) return s;
  if (isDev()) return "circus-dev-secret";
  throw new Error("AUTH_SECRET is not set.");
}

type Token = { e: string; k: "login" | "session"; exp: number };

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

export const loginToken = (email: string) =>
  sign({ e: email, k: "login", exp: Date.now() + LOGIN_MINUTES * 60_000 });
export const sessionToken = (email: string) =>
  sign({ e: email, k: "session", exp: Date.now() + SESSION_DAYS * 86_400_000 });
export const emailFromLoginToken = (t: string | null) => verify(t ?? undefined, "login");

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
  if (!email || !(await findUser(email))) return null;
  return { email, admin: isAdmin(email) };
}

/** The signed-in user, or null. */
export async function getSession(): Promise<Session | null> {
  return sessionFromCookie((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Send the sign-in link. Returns the link itself only in development without an email service. */
export async function sendLoginLink(email: string, link: string): Promise<{ devLink?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (isDev()) {
      console.log(`[auth] sign-in link for ${email}: ${link}`);
      return { devLink: link };
    }
    throw new Error("RESEND_API_KEY is not set.");
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: ctl.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Paradise Circus <onboarding@resend.dev>",
        to: email,
        subject: "Your sign-in link for Paradise Circus",
        text: `Open this link to sign in. It works for ${LOGIN_MINUTES} minutes.\n\n${link}\n\nIf you didn't ask for it, ignore this email.`,
        html: `<p>Open this link to sign in. It works for ${LOGIN_MINUTES} minutes.</p><p><a href="${link}">Sign in to Paradise Circus</a></p><p>If you didn't ask for it, ignore this email.</p>`,
      }),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}: ${await res.text()}`);
    return {};
  } finally {
    clearTimeout(timer);
  }
}
