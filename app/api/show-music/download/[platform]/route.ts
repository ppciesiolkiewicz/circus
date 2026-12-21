import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SM_COOKIE, smCookieOk } from "@/lib/showMusic";

export const dynamic = "force-dynamic";

const PLATFORMS = {
  mac: { env: "SHOW_MUSIC_MAC_URL", ext: "dmg", type: "application/x-apple-diskimage" },
  win: { env: "SHOW_MUSIC_WIN_URL", ext: "exe", type: "application/vnd.microsoft.portable-executable" },
} as const;

export async function GET(_req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  if (platform !== "mac" && platform !== "win") return new NextResponse("Not found", { status: 404 });
  const p = PLATFORMS[platform];

  const jar = await cookies();
  if (!smCookieOk(jar.get(SM_COOKIE)?.value)) {
    return new NextResponse("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const url = process.env[p.env];
  if (!url) return new NextResponse("Not available", { status: 404, headers: { "Cache-Control": "no-store" } });

  // Big files: send the browser to storage instead of streaming through the function.
  if (process.env.SHOW_MUSIC_REDIRECT === "1") {
    return new NextResponse(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
  }

  const upstream = await fetch(url, { cache: "no-store" }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body) {
    return new NextResponse("Download unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }

  const version = (process.env.SHOW_MUSIC_VERSION ?? "").replace(/[^\w.-]/g, "");
  const filename = `paradise-circus-show-music${version ? `-${version}` : ""}.${p.ext}`;
  const headers: Record<string, string> = {
    "Content-Type": p.type,
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store, no-transform",
  };
  const len = upstream.headers.get("content-length");
  if (len) headers["Content-Length"] = len;
  return new NextResponse(upstream.body, { status: 200, headers });
}
