# Paradise Circus — working notes

Pio's character book, MC script and songs for Paradise Circus in Pai, Thailand.
He performs fire, plays the looping song, and MCs the whole night.

## Files

| File | What it is |
| --- | --- |
The site is a Next.js app. The old pages are plain files in `public/`, served as they are; the Big Top game is React under `app/`.

| File | What it is |
| --- | --- |
| `public/index.html` | The menu. A small landing page. Public. The book isn't in the list; a small 🎪 top-right (`.login`) leads to it, and signed-out visitors go to `/login`. |
| `public/book.html` | The book. Three pages in one file: **Characters**, **MC script**, **Tonight**. Admins only, signed in (`proxy.js`). |
| `public/social.html` | Instagram notes for @pio.flow: research on fire and flow reels, posting checklist, caption drafts (gold = proposed). Admins only (`LOCKED` in `proxy.js`). Numbers are from 21 Dec 2026. Its *Clips* section shows the performance videos grouped by performance (`PERFORMANCES` in the page script), as square previews that play inline, with ✕ to mark clips to delete. The videos are in `sober-performance-vid/` (5 GB, gitignored, never pushed), laid out as `clips/` (the originals), `data/` (`clips.json`, `previews/`), `edits/exports/` (one folder per crop-tool export) and `edits/other/` (hand-made covers, graded video); `public/sober-performance-vid` is a gitignored symlink to it, so `npm run dev` plays them; on the live site the page says they are on the laptop only. After adding or deleting clips run `python3 scripts/clip_previews.py` (makes `data/previews/` and `data/clips.json`); new clips show under "Not sorted" until added to a performance. In the big view, **edit** opens the editor: picture, transport and trim bar on the left, every setting in one panel on the right. It puts a 4:5 / 3:4 / 1:1 / 9:16 frame over the clip (drag, zoom; saved per clip in `localStorage` `pc-social-crops`); **Export** calls `app/api/clip-crop` (dev only, 404 elsewhere), which runs ffmpeg and writes a new folder per export, `sober-performance-vid/edits/exports/<clip>-<ratio>[-fx][-2…]/`, with the `.mp4` and its `-cover.jpg` inside, 1080 wide; iPhone HDR stays HDR (HEVC 10-bit). The same view also has **full** (no crop), a trim bar (drag the orange ends; `,` `.` step a frame), and the look: a **style** row (cover, film, poster, fire, still, marker, outline; **underline** adds a marker stroke under line 1, on in marker, `ul`: `TSTYLES` in the page script, the same looks as the cover images from `scripts/cover_styles.py`; line 2 of the hook text is the small line), hook text (per clip; drag it on the picture to place it, snaps to the middle) plus font, size, colour, glow/shadow/box, how long the text stays, how it comes in and goes out (fade, rise, pop, blur, type on, fire flicker; in and out each have their own speed: instant/fast/mid/slow, `adin`, `adout`), and the frame: on/off and how long it stays (with the text, 2/3/5 s, whole cut; fades) in the panel, **style …** opens the frame designer over the panel (16 styles as a live gallery, incl. **square + caption**: ticks square with words in the bottom line, `ftext`, default "First time · two props"; fit square/whole picture, size, thickness, length, opacity, colour, glow; **copy config** puts the frame settings on the clipboard as JSON), one look for all clips in `localStorage` `pc-social-look`. Text and frame are drawn on a canvas at the export size and sent as PNGs (the text as in frames, one still, out frames, at 30 fps); ffmpeg strings them together and burns them in (file name ends `-fx`). **Open in Photos** (panel foot, and a link after Export) calls `app/api/clip-open` (dev only), which runs `open -a Photos` on the clip or the export. **Cover**: **select frame** sets the cover frame (`cover` in the clip's settings, seconds; a gold dot on the trim bar) without touching the cut; Export also writes `<name>-cover.jpg`, that frame in SDR with the overlays at full brightness. Paused on the cover frame, the preview shows the overlays as the JPG has them; dragging the text there moves it on the cover only (`cty`, `ctx` in the clip's settings; unset = where it is in the video). By default the video opens with text and frame already on (no in animation); a dashed line shows the 3:4 the profile grid keeps, with a warning when the text leaves it (`copen`, `cgrid` in `pc-social-look`); on 9:16 a dotted line shows the Reels safe zone (clear of the top 14%, bottom 35%, 6% sides: Instagram's name, caption and buttons), with its own warning. Hook text sits at one height from those guidelines, not by where the performer is: every demo has `ty` 0.32; the *still* style puts its subtitle above the window. **Demos**: `public/social/demos.json` holds ready-made editor settings (clip, crop, start, text, look; `tstyle` picks a text style, `base` goes under all). Every `img.cover` on the page becomes a card (3 per row) with its title, ↗ (opens the image in a new tab), and **edit**, which opens its demo in the editor, paused on the first frame of the cut (the editor always opens there; ⏮ in the transport jumps back to it and keeps playing if playing). Every demo dims the picture behind the text (`attn: dim` in `base`). The editor's **Demo** menu lists the demos for the open clip. Hovering a cover card plays the clip from the start of the cut, muted, with its demo’s text, frame and focus as exported (`hoverPlay` in the page script; dev only). Under each card: the WCAG contrast of the letters against what is behind them in the text box on the clip’s first frame (`FIRST` in the page script, e.g. `public/social/post1-first.jpg`, SDR frame at 0 s), avg and worst (brightest 10% behind); green 4.5+, gold 3–4.5, red under 3 (`contrastOf` in the page script). Text and frame “on for” are sliders (0.1 s steps). **focus** (`attn`: dim, spot, flash, sweep; `attd` = how long it takes) is a whole-picture move at the start that pulls the eye to the text; it goes out with the text and is exported as its own overlay. To make demos Pio asks for, add entries there; picking one replaces that clip's settings and the look. The preview plays the same timing; a gold strip under the trim bar shows when the text is on. Fonts: `public/social/fonts/` (Google Fonts, OFL). |
| `public/jingle-box.html` | The Jingle Box Christmas act: script (copied from the book, a separate copy; change both) and play/stop buttons for `audio/santa-gift.mp3` and `audio/fire-tune.mp3`. Public. |
| `public/disguise.html` | Standalone page for the song *Disguise* — chords, roster, setup checklist, auto-scroll. Public. |
| `public/safety.html` | Standalone page for the *Safety song* — chords over words, auto-scroll (same deck as Disguise, `sf-*` keys). Also in the book after Disguise; separate copies, change both. Public. |
| `public/creature/` | *Scientist & Creature – The Dope Show* finale blocking, served at `/creature/`. `index.html` markup, `data.js` sections/cast/running order (edit here), `app.js` animation, `style.css`. Song: `audio/dope-show.mp3`, auto-loaded. Animated stage plot, beat sheet, running order. Song lyrics are never written into it: the act script may cue a moment by the first few words of a lyric line, never whole lines. Public. |
| `public/looper/` | *Hand Looper*, served at `/looper/`. Camera hand tracking (ml5 `handPose`, from unpkg) plays a sound drone and records loops from the mic on exact bar lines. `data.js` gestures, finger effects, defaults (edit here); `hands.js` pure hand maths (fingers up, shapes, closest fingertips, two-hand commands); `audio.js` bar clock, click, drone, AudioWorklet looper; `app.js` camera, drawing, controls. Settings persist in `localStorage` `pc-looper`. Needs internet for ml5 and its model. Public. |
| `public/fingerville/` | *Fingerville*. `index.html` the Fingerville menu (script, soundboard, outfits), `script.html` the script (public: script only), `ideas.html` the ideas, earlier drafts and line bank (admins only, `LOCKED` in `proxy.js`; its link on the script shows only to a signed-in admin), `soundboard.html` the soundboard: tap a pad to play, tap again to stop. Sounds listed in `SOUNDS` in its script, files in `public/fingerville/sounds/`. Paper outfit cut-out sheets in `public/fingerville/outfits/`: `outfits-a3.html` / `outfits-a4.html` to view on a phone (the menu links these; Android Chrome won’t show a PDF inline) and the PDFs (A4, A3) for printing, built by `python3 scripts/fingerville_outfits.py` (needs `google-chrome`); edit pieces there and rebuild, never the PDFs. Public. |
| `public/links.html` | Pio's private linktree at `/links`: Book, Social, Experiments (= LED staff). Public page, noindex, not linked from the menu; every door needs sign-in. |
| `public/led-staff/` | *LED staff* build notes, served at `/led-staff/`: how POV drawing works, inside layout, wiring (inline SVG diagrams) and the AliExpress parts list with links. One self-contained `index.html`. Admins only (`LOCKED` in `proxy.js`), not on the menu; reached from `/links`. |
| `app/show-music/`, `lib/showMusic.ts` | The *Show Music* download page at `/show-music`: shared password (`SM_PASSWORD` in `lib/showMusic.ts`, hardcoded, server-only, separate from the admin sign-in) unlocks the page (cookie `sm_auth`, sha256 of the password). It guesses the OS from the user agent and puts that download first (other OS as a small link; phones and unknown get both, plus a note). Builds live in Google Drive (folder `paradise-circus-downloads`, `SM_DRIVE_FOLDER` in `lib/showMusic.ts`): Mac = Apple-chip `.dmg`, plus a small Intel link (`mac-intel`), Windows `.exe`. `SM_BUILDS` holds each file's Drive id; set, the download goes straight to the file (skipping Drive's virus-scan page), empty, it opens the folder. Env `SHOW_MUSIC_<MAC|MAC_INTEL|WIN>_URL` overrides. `app/api/show-music/download/[platform]` is open (no sign-in) and just 302s there. `SHOW_MUSIC_VERSION` is shown under the button. Login at `app/api/show-music/login`. Noindex. Windows first-launch wording on the page is unconfirmed. |
| `public/dev/` | Flow of the Big Top game, with the poster and links to the host kit. Public. |
| `app/`, `lib/` | The Big Top game (Next.js) under `/the-big-top/`: `play`, `screen`, `poster`, `stations`; API at `/api/game`. Old paths (`/play`, …) redirect (`lib/moved.ts`); printed QR codes point at `/the-big-top/play` and `/the-big-top/play?station=<id>`, so those URLs must never change. Rules in `lib/rules.ts`, engine in `lib/game.ts`, MongoDB in `lib/store.ts`. Everything for the ringmaster is under `/admin`, one page per tab (`AdminPage` in `app/admin/AdminShell.tsx` checks sign-in on each): Game (`/admin`, host controls; `/the-big-top/host` redirects here), Items (`/admin/items`: what each pickup spot hands out, and the item list, saved with the game and kept on reset; a new game starts with `DEFAULT_ITEMS`, 24 different things, one each), Sign-ins (`/admin/users`). Players pick their item from a ring on `/the-big-top/play`. Email + password sign-in in `lib/auth.ts` and `lib/users.ts`, page `/login`. Only one admin signs in (`ADMIN_EMAILS`, default Pio's email), password hardcoded in `lib/auth.ts`. |
| `next.config.ts` | Rewrites so a folder URL (`/creature/`) serves its `index.html`. A new folder page goes in `STATIC_FOLDERS` here and in `FOLDERS` in `proxy.js`. |
| `proxy.js` | Next.js proxy (formerly middleware). Locks the book: same email sign-in as `/admin`, admins only. Skipped in development (`next dev`). Also adds the trailing slash to folder pages. |
| Local | `npm install`, then `npm run dev` → http://localhost:3000. |

All three pages share the same three faces (Newsreader, Archivo, DM Mono) so
they read as one site, but each has its own accent: ember on the menu, ember
on the book, moss green on the song.

No build step. No dependencies. Open either file in a browser and it works.
Fonts come from Google Fonts; everything else is inline.

## The colour code — this matters more than anything else here

| Colour | Class | Means |
| --- | --- | --- |
| **White / default** | — | **Pio's own words.** Do not touch without being asked. |
| **Gold** | `.add`, `.new-inline`, `.script.add` | Proposed by Claude. Pio accepts, rewrites or deletes it. |
| **Red** | `.cue` | A stage cue — a physical action, not something said aloud. |

When you write a new line, a new joke, a new stanza: **make it gold.** Never
promote your own writing into white. Pio decides what becomes his.

## How to work with Pio

- **He writes in fragments and his English is not native.** "Logan is tall and
  play sickest tunes" is what he wants, not a typo to fix. Transcribe him
  verbatim. If something looks like a slip, put the line in and mention it in
  one line afterwards — never silently correct it.
- **He sends corrections in bursts**, often mid-task, often repeating himself.
  If a message repeats something already done, say it's done; don't redo it.
- **Offer alternates.** After writing a line, give one or two other versions.
  He picks fast and this saves a round trip.
- **Don't add content he didn't ask for.** He has said this explicitly. Small
  fixes and a line of direction are welcome; paragraphs of invented material
  are not.
- Keep replies short. He is usually on a phone, often shortly before a show.

## Editing the HTML

Edit by exact-string replacement and assert the match count first, so a silent
near-miss can't corrupt the file:

```python
s = open(p, encoding='utf-8').read()
assert s.count(old) == 1, s.count(old)
open(p, 'w', encoding='utf-8').write(s.replace(old, new))
```

Watch for these:

- `&rsquo;` is used for apostrophes throughout. Match it, don't type `'`.
- Several lines appear in more than one place. Scope the search to the right
  region before replacing (slice the string, then replace inside the slice).
- Never use `sed` on these files — it has mangled entities here before.

After any edit to a `<script>` block, extract and syntax-check it:

```bash
python3 -c "
import re; s=open('book.html',encoding='utf-8').read()
open('/tmp/chk.js','w').write('\n;\n'.join(re.findall(r'<script>(.*?)</script>', s, re.S)))"
node --check /tmp/chk.js
```

## book.html — structure

Three pages, switched by the `.pager` buttons; each is a `.page[data-page]`.

- `characters` — `#cast` (the acts that exist, grouped Movement & fire / Voice /
  Music), then `#fire`, `#voice`, `#voiceover`, `#music`, `#puppets`,
  `#interactive`, `#bank`, `#staging` (proposed acts).
- `mc` — `#prep`, `#open`, `#between` (grouped Crowd control games / Stories /
  Tricks / Competitive games / Other), `#close`, `#gaps`.
- `tonight` — `#t-before`, `#t-open`, `#t-first`, `#t-second`, `#t-close`.

Each act is a `<details class="char">`. The JS gives every one an **Open**
button in its `<summary>` that opens a full-screen perform view at
`#act=<slug>` with auto-scroll, speed and text size. That view strips notes,
descriptions and spec lists — it shows the script only.

State (current page, open sections, scroll, theme, speed, size) persists in
`localStorage` under `pc-*` keys.

## Disguise — the song

Lives in both files. **They are separate copies; a change to one does not
follow to the other.** Change both, every time.

Rules Pio has set:

- The loop is **D A G G**, 56 bpm. Chords sit above the word they land on
  (`<span class="cw"><span class="ch">D</span><span class="w">word</span></span>`),
  in normal flow — never absolutely positioned.
- **"This is the circus and show must go on" is always the last line.**
- **PiJoe's line is always the last shoutout line**, closing the final
  shoutout stanza.
- Shoutout stanzas run 1–9 and are a living section — people arrive and leave.
  Each person gets **one** line. Two people can share a line
  ("Keto and Kim", "Cassie flies on a pole, while Ben fixes it all").
- Above the lyrics is a roster of everyone named, each chip tagged with its
  shoutout stanza number. **If you move someone between stanzas, renumber the
  chip.** The count in the heading must match.
- "Still to include" lists people with no line yet.

## Deploy

Pushing to `main` deploys. Vercel builds the Next.js app; the pages in
`public/` are served as they are, and `proxy.js` guards the book.

Both the book and the song carry `noindex`: the deploy URL is reachable by
anyone holding it, and the book names 40 real performers.
