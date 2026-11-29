import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import HostView from "./HostView";
import { NotAdmin } from "@/app/admin/NotAdmin";

export const dynamic = "force-dynamic";

export default async function HostPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/the-big-top/host");
  if (!s.admin) return <NotAdmin email={s.email} />;
  return <HostView email={s.email} />;
}
