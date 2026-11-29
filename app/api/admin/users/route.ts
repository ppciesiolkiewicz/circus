import { getSession } from "@/lib/auth";
import { deleteUsers, listUsers } from "@/lib/users";

export const dynamic = "force-dynamic";

async function guard(): Promise<Response | null> {
  const s = await getSession();
  if (!s) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!s.admin) return Response.json({ error: "Only the ringmaster can do this." }, { status: 403 });
  return null;
}

export async function GET() {
  try {
    return (await guard()) ?? Response.json({ users: await listUsers() });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Can't load the users. Try again." }, { status: 500 });
  }
}

/** DELETE ?email=x removes one user; DELETE ?all=1 removes everyone. */
export async function DELETE(req: Request) {
  try {
    const denied = await guard();
    if (denied) return denied;
    const url = new URL(req.url);
    const email = url.searchParams.get("email");
    if (!email && url.searchParams.get("all") !== "1") return Response.json({ error: "Say who to remove." }, { status: 400 });
    return Response.json({ ok: true, removed: await deleteUsers(email ? email.toLowerCase() : null) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Couldn't remove them. Try again." }, { status: 500 });
  }
}
