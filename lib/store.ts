import "server-only";
import { MongoClient, type Db } from "mongodb";
import { freshGame, game, setGame, type Game } from "./game";

/*
 * Where the game is kept between requests.
 *
 * With MONGODB_URI set, the whole game is one document in the `games`
 * collection, and each photo is its own document in `photos` (so the game
 * document that every phone polls stays small). Without it, the game lives in
 * this server's memory, which is fine for `npm run dev` and nothing else.
 *
 * Env:
 *   MONGODB_URI  mongodb+srv://user:pass@cluster.mongodb.net  (Atlas free M0 is enough)
 *   MONGODB_DB   database name, default "circus"
 *
 * The engine in lib/game.ts is synchronous and works on one Game object. A
 * write loads the document, runs the action, and saves it only if nobody else
 * saved in between (the `v` counter); otherwise it loads again and retries.
 * Swapping databases means rewriting this file and nothing else.
 */

const GAME_ID = "current";
const READ_CACHE_MS = 1000;

type GameDoc = { _id: string; v: number; state: Game };
type PhotoDoc = { _id: string; dataUrl: string };

const g = globalThis as unknown as { __circusMongo?: Promise<MongoClient> };

export const usingDatabase = () => !!process.env.MONGODB_URI;

/** The database, or null when MONGODB_URI is unset (dev: server memory). */
export async function db(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  g.__circusMongo ??= MongoClient.connect(uri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 10 }).catch((e) => {
    g.__circusMongo = undefined; // try again on the next request
    throw e;
  });
  return (await g.__circusMongo).db(process.env.MONGODB_DB || "circus");
}

async function load(d: Db): Promise<{ v: number; state: Game }> {
  const doc = await d.collection<GameDoc>("games").findOne({ _id: GAME_ID });
  return doc ? { v: doc.v, state: doc.state } : { v: 0, state: freshGame() };
}

// Phones poll every 2-3 s; one instance answers them from a copy at most 1 s old.
let cache: { at: number; state: Game } | null = null;

/** Run a view (no changes) against the current game. */
export async function read<T>(view: () => T): Promise<T> {
  const d = await db();
  if (!d) return view();
  if (!cache || Date.now() - cache.at > READ_CACHE_MS) cache = { at: Date.now(), ...(await load(d)) };
  setGame(cache.state);
  return view();
}

/** Run an action that changes the game, and save it. A GameError from the action saves nothing. */
export async function write<T>(action: () => T): Promise<T> {
  const d = await db();
  if (!d) return action();
  const games = d.collection<GameDoc>("games");
  for (let attempt = 0; attempt < 10; attempt++) {
    const { v, state } = await load(d);
    setGame(state);
    const out = action();
    const s = game(); // resetGame() swaps the object

    // New photos go to their own collection before the game points at them.
    const fresh = Object.values(s.photos).filter((p) => p.dataUrl);
    if (fresh.length) {
      await d.collection<PhotoDoc>("photos").insertMany(fresh.map((p) => ({ _id: p.id, dataUrl: p.dataUrl })));
      for (const p of fresh) p.dataUrl = "";
    }

    let saved: boolean;
    if (v === 0) {
      saved = await games.insertOne({ _id: GAME_ID, v: 1, state: s }).then(
        () => true,
        (e) => (e?.code === 11000 ? false : Promise.reject(e)), // someone else created it first
      );
    } else {
      saved = (await games.updateOne({ _id: GAME_ID, v }, { $set: { v: v + 1, state: s } })).matchedCount === 1;
    }
    if (saved) {
      cache = { at: Date.now(), state: s };
      return out;
    }
    await new Promise((r) => setTimeout(r, 15 + Math.random() * 60 * (attempt + 1)));
  }
  throw new Error("Too many players saving at once.");
}

/** Clear stored photos (after a reset). */
export async function clearPhotos() {
  const d = await db();
  if (d) await d.collection<PhotoDoc>("photos").deleteMany({});
}

/** A photo's data URL, or null. */
export async function photoDataUrl(id: string): Promise<string | null> {
  const d = await db();
  if (!d) return game().photos[id]?.dataUrl ?? null;
  const doc = await d.collection<PhotoDoc>("photos").findOne({ _id: id });
  return doc?.dataUrl ?? null;
}
