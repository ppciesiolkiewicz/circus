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
  return <UsersView me={s.email} initial={await listUsers()} />;
}
