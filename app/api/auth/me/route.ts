import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Who is signed in: { email, admin } or { email: null }. */
export async function GET() {
  try {
    return Response.json((await getSession()) ?? { email: null, admin: false });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Can't check your sign-in. Try again." }, { status: 500 });
  }
}
