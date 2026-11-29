import { redirect } from "next/navigation";

// The host controls moved to /admin.
export default function HostPage() {
  redirect("/admin");
}
