import { listUsers } from "@/lib/users";
import { AdminPage } from "../AdminShell";
import { UsersView } from "./UsersView";

export const dynamic = "force-dynamic";

async function load() {
  try {
    return { users: await listUsers() };
  } catch (e) {
    console.error(e);
    return { users: [], error: "Can't reach the database, so the list is empty. Try Refresh in a minute." };
  }
}

export default async function AdminUsers() {
  const { users, error } = await load();
  return <AdminPage tab="users">{(me) => <UsersView me={me} initial={users} loadError={error} />}</AdminPage>;
}
