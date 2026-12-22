import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/*
 * Show Music download page. One shared password, hardcoded here (server-only,
 * never sent to the browser). The cookie holds sha256(password) as hex.
 *
 * The password guards the page only; the download links are open redirects.
 * Env: SHOW_MUSIC_MAC_URL, SHOW_MUSIC_WIN_URL, SHOW_MUSIC_VERSION.
 */

const SM_PASSWORD = "firecircus";

export const SM_COOKIE = "sm_auth";
export const SM_DAYS = 30;

export const smHash = (password: string) => createHash("sha256").update(password).digest("hex");

/** Equal-length buffers or false; never throws. */
function sameHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

export function smPasswordOk(password: unknown): boolean {
  const want = SM_PASSWORD;
  if (!want || typeof password !== "string") return false;
  return sameHex(smHash(password), smHash(want));
}

export function smCookieOk(value: string | undefined): boolean {
  const want = SM_PASSWORD;
  if (!want || !value) return false;
  return sameHex(value, smHash(want));
}
