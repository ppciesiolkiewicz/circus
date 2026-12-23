import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Open a performance clip (or an export) in macOS Photos (social.html, Clips → editor).
 * Laptop only: runs `open -a Photos <file>`, which starts Photos' import for it.
 * Body: { folder } opens a folder inside sober-performance-vid/ in Finder (e.g. "edits/exports/IMG_1-4x5").
 * Body: { file } — a path inside sober-performance-vid/ (e.g. "clips/IMG_1.mov" or "edits/exports/IMG_1-4x5/IMG_1-4x5.mp4").
 * Outside `npm run dev` this route is a 404.
 */

export const dynamic = "force-dynamic";

const DIR = path.join(process.cwd(), "sober-performance-vid");

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  const b = await req.json().catch(() => null);
  const folder = typeof b?.folder === "string";
  if (!b || typeof (folder ? b.folder : b.file) !== "string") return Response.json({ error: "Bad request" }, { status: 400 });
  const full = path.resolve(DIR, folder ? b.folder : b.file);
  if (!full.startsWith(DIR + path.sep) || (!folder && !/\.(mp4|mov|m4v)$/i.test(full)) || !existsSync(full))
    return Response.json({ error: folder ? "No such folder" : "No such clip" }, { status: 400 });
  const err = await new Promise<string>((resolve) => {
    const p = spawn("open", folder ? [full] : ["-a", "Photos", full]);
    let e = "";
    p.stderr.on("data", (d) => (e += d));
    p.on("error", (x) => resolve(String(x)));
    p.on("close", (code) => resolve(code === 0 ? "" : e.trim() || `open exited ${code}`));
  });
  return err ? Response.json({ error: err }, { status: 500 }) : Response.json({ ok: true });
}
