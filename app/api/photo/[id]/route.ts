import { photoDataUrl } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const dataUrl = await photoDataUrl(id).catch((e) => (console.error(e), null));
  if (!dataUrl) return new Response("Not found", { status: 404 });
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!m) return new Response("Bad photo", { status: 500 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=3600, immutable" },
  });
}
