# Paradise Circus

Character book, MC script and songs for the fire show at Paradise Circus, Pai.

| Page | What it holds |
| --- | --- |
| [`index.html`](index.html) | **The menu.** Landing page. Public. The book isn't in the list — a small 🎪 in the top-right corner logs in to it. |
| [`disguise.html`](public/disguise.html) | **Disguise** — the looping song, with chords over the words and an auto-scroll for playing it live. Public. |
| [`creature/`](public/creature/index.html) | **Creature** — top-down finale blocking (run-in, freezes, bow line) synced to `audio/dope-show.mp3`, plus the running order. Split into `index.html` (markup), `data.js` (sections, cast, running order), `app.js`, `style.css`. Public. |
| [`social.html`](public/social.html) | **Instagram notes** for @pio.flow: what works for other fire and flow accounts, how to post a show clip, caption drafts. **Sign-in only.** |
| [`book.html`](public/book.html) | **Circus ideas.** Characters and acts, the full MC script, and tonight's running order. **Sign-in only, for the ringmaster.** |

## Who can read the book

`/book` uses the same email sign-in as the game's admin pages (see "Sign-in and admin" below), enforced by [`proxy.js`](proxy.js). Signed out, it sends you to `/login` and back. Only admins can read it; anyone else signed in gets "Only the ringmaster can read the book."

No sign-in in development (`npm run dev`).

The pages are self-contained HTML files in `public/`. The site itself is a
Next.js app: `npm install`, then `npm run dev`; push to `main` and Vercel builds it.

## The Big Top game

The party game lives under `/the-big-top/`: players at `/the-big-top/play`, the ringmaster at `/the-big-top/host`, plus `/the-big-top/screen`, `/the-big-top/poster` and `/the-big-top/stations` (flow and host kit at `/dev/`). The old paths (`/play`, `/host`, …) redirect there, so printed QR codes keep working. It keeps its state in MongoDB; without a database it falls back to server memory, which only works in `npm run dev`. Set these in Vercel under Project Settings -> Environment Variables (see `.env.example`):

| Variable | What it is |
| --- | --- |
| `MONGODB_URI` | connection string, e.g. a free MongoDB Atlas M0 cluster |
| `MONGODB_DB` | database name, default `circus` |
| `PUBLIC_URL` | base URL the poster and station QR codes point at |

On Atlas, allow access from anywhere (0.0.0.0/0) under Network Access, since Vercel has no fixed IPs.

### Items

After the quiz each player picks one item (pen, guitar pick, water, chips, snacks…), first come, first served. A team is complete only with all four colours **and** a pack of chips, so someone in it has to pick chips; the pick is final: no swapping and no giving it back. Each item waits at one of four pickup spots, so people spread out instead of queueing. It's a closed event, so there's no code check at the pickup spot: players take their item and tap "I've got it". The list, how many of each, the spots and what a team needs are all in `lib/rules.ts` (`ITEMS`, `PICKUPS`, `TEAM_NEEDS`). On `/admin/items` each pickup spot has its own list of who still waits; on `/admin` the players list shows who has picked theirs up. "Fill teams" ignores the chips rule, as it does the colours.

### Sign-in and admin

Only admins sign in, at `/login`, with their email and the password hardcoded in `lib/auth.ts` (`PASSWORD`). By default that is one email, ppciesiolkiewicz@gmail.com; `ADMIN_EMAILS` replaces the list. Signed in, you open `/admin`, `/the-big-top/host` and `/book`. `/admin` lists sign-ins (Remove clears the log; it doesn't sign anyone out). Players join `/the-big-top/play` with just a name, no sign-in.

| Variable | What it is |
| --- | --- |
| `ADMIN_EMAILS` | comma-separated emails that can sign in. Unset: ppciesiolkiewicz@gmail.com only. |
| `AUTH_SECRET` | optional; overrides the built-in secret that signs sessions. |

### Testing several players locally

- `/the-big-top/play?p=1`, `/the-big-top/play?p=2`, … each keep their own player, so one tab per player works in one browser. `/the-big-top/host` links to four.
- Locally, keep `MONGODB_URI` empty (game in memory) or set `MONGODB_DB=circus-dev`, so tests don't touch the live game.

## Using it on stage

- Every act in the book has an **Open** button that gives it a full screen of
  its own, with auto-scroll and a text-size control.
- Deep links work: `index.html#act=the-box` goes straight to that act.
- There's a search across all three pages, and a light/dark toggle.
- The song page has a setup checklist that remembers what you've ticked.

## Editing

See [`CLAUDE.md`](CLAUDE.md) — it covers the colour conventions (white is
Pio's, gold is proposed, red is a stage cue) and the rules the song follows.
