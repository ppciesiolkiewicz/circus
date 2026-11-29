import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { listUsers } from "@/lib/users";
import { NotAdmin } from "./NotAdmin";
import { UsersView } from "./UsersView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/admin");
  if (!s.admin) return <NotAdmin email={s.email} />;
  try {
    return <UsersView me={s.email} initial={await listUsers()} />;
  } catch (e) {
    console.error(e);
    return <UsersView me={s.email} initial={[]} loadError="Can't reach the database, so the list is empty. Try Refresh in a minute." />;
  }
}
