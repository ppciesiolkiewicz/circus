import { NextResponse } from "next/server";
import { SM_BUILDS, smDownloadUrl, type SmPlatform } from "@/lib/showMusic";

export const dynamic = "force-dynamic";

/*
 * Open download links: no sign-in, no streaming through the function. The
 * browser is sent straight to the build in Google Drive (see lib/showMusic.ts),
 * so the files can move without touching links people already have.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  if (!Object.hasOwn(SM_BUILDS, platform)) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(null, {
    status: 302,
    headers: { Location: smDownloadUrl(platform as SmPlatform), "Cache-Control": "no-store" },
  });
}
