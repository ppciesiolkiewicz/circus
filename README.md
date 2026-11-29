# Paradise Circus

Character book, MC script and songs for the fire show at Paradise Circus, Pai.

| Page | What it holds |
| --- | --- |
| [`index.html`](index.html) | **The menu.** Landing page. Public. The book isn't in the list — a small 🎪 in the top-right corner logs in to it. |
| [`disguise.html`](disguise.html) | **Disguise** — the looping song, with chords over the words and an auto-scroll for playing it live. Public. |
| [`creature/`](creature/index.html) | **Creature** — top-down finale blocking (run-in, freezes, bow line) synced to `audio/dope-show.mp3`, plus the running order. Split into `index.html` (markup), `data.js` (sections, cast, running order), `app.js`, `style.css`. Public. |
| [`book.html`](book.html) | **Circus ideas.** Characters and acts, the full MC script, and tonight's running order. **Password protected.** |

## The password

`book.html` sits behind HTTP basic auth, enforced by [`middleware.js`](middleware.js).

**Default: `pio` / `coconut`.** A speed bump, not a secret — it stops anyone
who stumbles on the link from reading the book, and that's all it's for. The
default is in this repo, so treat it as public.

To use something only you know, set these in Vercel under **Project Settings →
Environment Variables**, then redeploy:

| Variable | |
| --- | --- |
| `BOOK_PASSWORD` | overrides `coconut` |
| `BOOK_USER` | overrides `pio` |

Both are single self-contained HTML files. No build, no install — open one in a
browser, or push to `main` and Vercel serves it.

## The Big Top game

The party game lives at `/play` (flow and host kit at `/dev/`). It keeps its state in MongoDB; without a database it falls back to server memory, which only works in `npm run dev`. Set these in Vercel under Project Settings -> Environment Variables (see `.env.example`):

| Variable | What it is |
| --- | --- |
| `MONGODB_URI` | connection string, e.g. a free MongoDB Atlas M0 cluster |
| `MONGODB_DB` | database name, default `circus` |
| `PUBLIC_URL` | base URL the poster and station QR codes point at |

On Atlas, allow access from anywhere (0.0.0.0/0) under Network Access, since Vercel has no fixed IPs.

## Using it on stage

- Every act in the book has an **Open** button that gives it a full screen of
  its own, with auto-scroll and a text-size control.
- Deep links work: `index.html#act=the-box` goes straight to that act.
- There's a search across all three pages, and a light/dark toggle.
- The song page has a setup checklist that remembers what you've ticked.

## Editing

See [`CLAUDE.md`](CLAUDE.md) — it covers the colour conventions (white is
Pio's, gold is proposed, red is a stage cue) and the rules the song follows.
