import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/*
 * Open download links: no sign-in, no streaming through the function. The
 * browser is sent straight to the build in storage. The storage URLs stay in
 * env (SHOW_MUSIC_MAC_URL, SHOW_MUSIC_WIN_URL) so they can change without
 * touching links people already have.
 */
const PLATFORMS = { mac: "SHOW_MUSIC_MAC_URL", win: "SHOW_MUSIC_WIN_URL" } as const;

export async function GET(_req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  if (platform !== "mac" && platform !== "win") return new NextResponse("Not found", { status: 404 });
  const url = process.env[PLATFORMS[platform]];
  if (!url) return new NextResponse("Not available yet", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new NextResponse(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
}
