import type { Metadata } from "next";

export const metadata: Metadata = { title: "The Big Top" };

type Page = { href: string; name: string; what: string; lock?: boolean };

const GROUPS: { title: string; pages: Page[] }[] = [
  {
    title: "Game",
    pages: [
      { href: "/the-big-top/play", name: "Play", what: "The game on each player's phone. Players scan the QR on the poster or the screen to get here." },
      { href: "/the-big-top/screen", name: "Screen", what: "For the big screen: the QR to join and the teams as they form." },
      { href: "/the-big-top/poster", name: "Poster", what: "The poster with the QR to join. A3 or A4, portrait. To print." },
      { href: "/the-big-top/stations", name: "Station signs", what: "One sign per page, to hide around the venue. To print." },
      { href: "/dev/", name: "How it plays", what: "The game step by step, with every page and who it is for." },
    ],
  },
  {
    title: "Admin",
    pages: [
      { href: "/admin", name: "Game controls", what: "Run the game: timer, fill teams, end game, messages, players, photos.", lock: true },
      { href: "/admin/items", name: "Items", what: "What each pickup spot hands out, and the item list.", lock: true },
      { href: "/admin/users", name: "Sign-ins", what: "Who has signed in.", lock: true },
      { href: "/login", name: "Sign in", what: "For the pages marked ringmaster." },
    ],
  },
  {
    title: "More",
    pages: [
      { href: "/", name: "All Paradise Circus pages", what: "The menu with the other games and pages." },
    ],
  },
];

export default function BigTop() {
  return (
    <main className="wrap">
      <p className="dim mono">PARADISE CIRCUS</p>
      <h1>The Big Top</h1>
      <p className="dim">The party game and everything around it.</p>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 style={{ marginTop: 28 }}>{g.title}</h2>
          {g.pages.map((p) => (
            <a key={p.href} href={p.href} className="card" style={{ display: "block", color: "inherit", textDecoration: "none" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong style={{ color: "var(--ember)" }}>{p.name}</strong>
                {p.lock && <span className="dim mono" style={{ fontSize: ".75rem" }}>RINGMASTER</span>}
              </div>
              <p className="dim" style={{ margin: "6px 0 0" }}>{p.what}</p>
            </a>
          ))}
        </section>
      ))}
    </main>
  );
}
