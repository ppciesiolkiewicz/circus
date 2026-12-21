import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { NotAdmin } from "./NotAdmin";
import { SignOut } from "./SignOut";

export type Tab = "game" | "items" | "users";

const TABS: { id: Tab; href: string; name: string }[] = [
  { id: "game", href: "/admin", name: "Game" },
  { id: "items", href: "/admin/items", name: "Items" },
  { id: "users", href: "/admin/users", name: "Sign-ins" },
];

const PAGES: { href: string; name: string }[] = [
  { href: "/the-big-top/screen", name: "Screen" },
  { href: "/the-big-top/play", name: "Play" },
  { href: "/the-big-top/poster", name: "Poster" },
  { href: "/the-big-top/stations", name: "Station signs" },
  { href: "/book", name: "Ideas book" },
  { href: "/social.html", name: "Instagram notes" },
  { href: "/dev", name: "Flow" },
  { href: "/", name: "All pages" },
];

/**
 * Each admin page checks the session itself (a layout doesn't re-check on
 * navigation, see the Next.js auth guide). Signed out → /login, back here after.
 */
export async function AdminPage({ tab, children }: { tab: Tab; children: (email: string) => React.ReactNode }) {
  const path = TABS.find((t) => t.id === tab)!.href;
  const s = await getSession();
  if (!s) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!s.admin) return <NotAdmin email={s.email} />;
  return (
    <main className="wrap" style={{ maxWidth: 760 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <p className="dim mono" style={{ margin: 0 }}>RINGMASTER · {s.email}</p>
        <SignOut />
      </div>
      <nav className="tabs">
        {TABS.map((t) => (
          <Link key={t.id} href={t.href} className={t.id === tab ? "on" : ""} aria-current={t.id === tab ? "page" : undefined}>{t.name}</Link>
        ))}
      </nav>
      {children(s.email)}
      <footer className="dim" style={{ marginTop: 32, fontSize: ".9rem" }}>
        Open:{" "}
        {PAGES.map((p, i) => (
          <span key={p.href}>
            <a href={p.href} target="_blank" rel="noreferrer">{p.name}</a>
            {i < PAGES.length - 1 ? " · " : ""}
          </span>
        ))}
      </footer>
    </main>
  );
}
