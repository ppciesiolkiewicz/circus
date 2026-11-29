import "server-only";
import { db } from "./store";

/*
 * People who have signed in by email. One document per email in the `users`
 * collection; without MONGODB_URI they live in server memory (dev only).
 */

export type User = { email: string; createdAt: number; lastLoginAt: number; logins: number };
type UserDoc = User & { _id: string };

const mem = globalThis as unknown as { __circusUsers?: Map<string, User> };
const memory = () => (mem.__circusUsers ??= new Map());

const strip = ({ _id, ...u }: UserDoc): User => (void _id, u);

export async function findUser(email: string): Promise<User | null> {
  const d = await db();
  if (!d) return memory().get(email) ?? null;
  const doc = await d.collection<UserDoc>("users").findOne({ _id: email });
  return doc && strip(doc);
}

/** Record a sign-in: create the user the first time, count the rest. */
export async function touchUser(email: string): Promise<void> {
  const now = Date.now();
  const d = await db();
  if (!d) {
    const u = memory().get(email);
    memory().set(email, u ? { ...u, lastLoginAt: now, logins: u.logins + 1 } : { email, createdAt: now, lastLoginAt: now, logins: 1 });
    return;
  }
  await d.collection<UserDoc>("users").updateOne(
    { _id: email },
    { $set: { lastLoginAt: now }, $inc: { logins: 1 }, $setOnInsert: { email, createdAt: now } },
    { upsert: true },
  );
}

export async function listUsers(): Promise<User[]> {
  const d = await db();
  const all = d ? (await d.collection<UserDoc>("users").find().toArray()).map(strip) : [...memory().values()];
  return all.sort((a, b) => b.lastLoginAt - a.lastLoginAt);
}

/** Delete one user, or everyone when `email` is null. Their sessions stop working. */
export async function deleteUsers(email: string | null): Promise<number> {
  const d = await db();
  if (!d) {
    if (email === null) { const n = memory().size; memory().clear(); return n; }
    return memory().delete(email) ? 1 : 0;
  }
  const r = await d.collection<UserDoc>("users").deleteMany(email === null ? {} : { _id: email });
  return r.deletedCount;
}
