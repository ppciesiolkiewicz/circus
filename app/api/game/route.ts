import * as G from "@/lib/game";
import { clearPhotos, read, write } from "@/lib/store";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Ringmaster actions and the host view need an admin signed in (see lib/auth.ts).
const HOST_ACTIONS = new Set(["fill", "timer", "finale", "message", "hide", "given", "remove", "bots", "botsPlay", "reset", "items"]);

async function adminDenied(): Promise<Response | null> {
  const s = await getSession();
  if (!s) return Response.json({ error: "Sign in as the ringmaster first." }, { status: 401 });
  if (!s.admin) return Response.json({ error: "Only the ringmaster can do this." }, { status: 403 });
  return null;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const view = url.searchParams.get("view");
  try {
    if (view === "screen") return Response.json(await read(G.screenView));
    if (view === "host") return (await adminDenied()) ?? Response.json(await read(G.hostView));
    const id = url.searchParams.get("id");
    return Response.json(await read(() => G.playerView(id)));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Can't reach the game. Try again.", cause: whyDown(e) }, { status: 500 });
  }
}

/** Why the database failed, without the URI or anything secret. Shows up in the 500's JSON. */
function whyDown(e: unknown): string {
  const err = e as { name?: string; code?: unknown; codeName?: string; message?: string };
  const msg = err.message ?? "";
  if (err.name === "MongoParseError" || /Invalid scheme|URI/i.test(msg)) return "MONGODB_URI looks wrong. Check it in Vercel's environment variables.";
  if (/bad auth|Authentication failed/i.test(msg)) return "MongoDB refused the user name or password in MONGODB_URI.";
  if (err.name === "MongoServerSelectionError") return "Can't connect to MongoDB. In Atlas, Network Access needs 0.0.0.0/0.";
  return [err.name, err.codeName ?? err.code].filter(Boolean).join(" ") || "unknown";
}

type Body = { action: string; [k: string]: unknown };
const s = (v: unknown) => (typeof v === "string" ? v : "");

// Each action runs against the saved game; returns what the phone gets back.
function run(b: Body): object {
  const id = s(b.playerId);
  switch (b.action) {
    // players
    case "join": return { id: G.join(s(b.name)).id };
    case "quiz": G.answerQuiz(id, (b.answers as number[]) ?? []); break;
    case "link": G.link(id, s(b.code)); break;
    case "item": G.pickItem(id, s(b.item)); break;
    case "noItem": G.skipItem(id); break;
    case "gotItem": G.gotItem(id); break;
    case "name": G.pickName(id, s(b.name)); break;
    case "flag": G.uploadFlag(id, s(b.dataUrl)); break;
    case "quest":
      G.doQuest(id, s(b.quest) as G.QuestId, { code: s(b.code), word: s(b.word), dataUrl: s(b.dataUrl) });
      break;
    // host (admins only: checked in POST)
    case "fill": G.fillTeams(); break;
    case "timer": G.game().formingEndsAt = b.minutes ? Date.now() + Number(b.minutes) * 60_000 : null; break;
    case "finale": G.finale(); break;
    case "message": G.setMessage(s(b.text)); break;
    case "hide": G.hidePhoto(s(b.photoId)); break;
    case "given": G.toggleGiven(s(b.target)); break;
    case "remove": G.removePlayer(s(b.target)); break;
    case "bots": G.addBots(Math.min(Number(b.n) || 4, 40)); break;
    case "botsPlay": G.botsPlay(); break;
    case "reset": G.resetGame(); break;
    case "items": G.setItems(b.items); break;
    default: throw new G.GameError("Unknown action.");
  }
  return { ok: true };
}

export async function POST(req: Request) {
  let b: Body;
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  try {
    if (HOST_ACTIONS.has(b.action)) {
      const denied = await adminDenied();
      if (denied) return denied;
    }
    const out = await write(() => run(b));
    if (b.action === "reset") await clearPhotos();
    return Response.json(out);
  } catch (e) {
    if (e instanceof G.GameError) return Response.json({ error: e.message }, { status: 400 });
    console.error(e);
    return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
  }
}
