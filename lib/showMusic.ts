import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/*
 * Show Music download page. One shared password, hardcoded here (server-only,
 * never sent to the browser). The cookie holds sha256(password) as hex.
 *
 * The password guards the page only; the download links are open redirects.
 *
 * Builds live in Google Drive (folder "paradise-circus-downloads", shared as
 * anyone with the link). Each platform downloads its file directly once its
 * Drive file id is set below; until then the button opens the folder. Env
 * SHOW_MUSIC_<MAC|MAC_INTEL|WIN>_URL overrides either. SHOW_MUSIC_VERSION is
 * shown under the button.
 */

export const SM_DRIVE_FOLDER = "https://drive.google.com/drive/folders/1sAxHDGYxae3FDqWHAymmCbHmqxko_hqT";

/** Drive file ids (the part after /file/d/ in a file's share link). */
export const SM_BUILDS = {
  mac: { env: "SHOW_MUSIC_MAC_URL", driveId: "1eWgGemdX7KJnoj72BFbBB4tVFH-V5azL" }, // paradise-circus-show-music-0.3.0-arm64.dmg
  "mac-intel": { env: "SHOW_MUSIC_MAC_INTEL_URL", driveId: "1SMcJeBYxpqWSILNWlhtOyilg4FedP8DX" }, // paradise-circus-show-music-0.3.0-x64.dmg
  win: { env: "SHOW_MUSIC_WIN_URL", driveId: "1P36GGPVEUj8hcBShP_HV8BL-EEKk-1cI" }, // paradise-circus-show-music-0.3.0-x64.exe
} as const;

export type SmPlatform = keyof typeof SM_BUILDS;

/** Where a platform's download goes: env, else the Drive file (skips the virus-scan page), else the folder. */
export function smDownloadUrl(platform: SmPlatform): string {
  const b = SM_BUILDS[platform];
  const env = process.env[b.env];
  if (env) return env;
  if (b.driveId) return `https://drive.usercontent.google.com/download?id=${b.driveId}&export=download&confirm=t`;
  return SM_DRIVE_FOLDER;
}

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
