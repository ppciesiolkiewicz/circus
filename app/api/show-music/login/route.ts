import { NextResponse } from "next/server";
import { SM_COOKIE, SM_DAYS, smHash, smPasswordOk } from "@/lib/showMusic";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const password = body?.password;
  if (typeof password !== "string" || !smPasswordOk(password)) {
    return NextResponse.json({ error: "Wrong password." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const res = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  res.cookies.set(SM_COOKIE, smHash(password), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SM_DAYS * 86_400,
  });
  return res;
}
