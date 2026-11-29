import * as G from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const view = url.searchParams.get("view");
  if (view === "screen") return Response.json(G.screenView());
  if (view === "host") return Response.json(G.hostView());
  return Response.json(G.playerView(url.searchParams.get("id")));
}

type Body = { action: string; [k: string]: unknown };
const s = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(req: Request) {
  let b: Body;
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  try {
    const id = s(b.playerId);
    switch (b.action) {
      // players
      case "join": return Response.json({ id: G.join(s(b.name)).id });
      case "quiz": G.answerQuiz(id, (b.answers as number[]) ?? []); break;
      case "link": G.link(id, s(b.code)); break;
      case "name": G.pickName(id, s(b.name)); break;
      case "flag": G.uploadFlag(id, s(b.dataUrl)); break;
      case "quest":
        G.doQuest(id, s(b.quest) as G.QuestId, { code: s(b.code), word: s(b.word), dataUrl: s(b.dataUrl) });
        break;
      // host (no login in the prototype)
      case "fill": G.fillTeams(); break;
      case "timer": G.game().formingEndsAt = b.minutes ? Date.now() + Number(b.minutes) * 60_000 : null; break;
      case "finale": G.finale(); break;
      case "message": G.setMessage(s(b.text)); break;
      case "hide": G.hidePhoto(s(b.photoId)); break;
      case "remove": G.removePlayer(s(b.target)); break;
      case "bots": G.addBots(Math.min(Number(b.n) || 4, 40)); break;
      case "botsPlay": G.botsPlay(); break;
      case "reset": G.resetGame(); break;
      default: return Response.json({ error: "Unknown action." }, { status: 400 });
    }
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof G.GameError) return Response.json({ error: e.message }, { status: 400 });
    console.error(e);
    return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
  }
}
