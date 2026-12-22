import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { SM_COOKIE, smCookieOk } from "@/lib/showMusic";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Show Music",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

type Os = "mac" | "win" | "phone" | "other";

/** Best guess from the user agent. iPads that ask for the desktop site look like a Mac; that's fine. */
function guessOs(ua: string): Os {
  if (/iPhone|iPod|Android|Mobile/i.test(ua)) return "phone";
  if (/Windows/i.test(ua)) return "win";
  if (/Macintosh|Mac OS X/i.test(ua)) return "mac";
  return "other";
}

const OS = {
  mac: { name: "Mac", file: ".dmg", href: "/api/show-music/download/mac" },
  win: { name: "Windows", file: ".exe", href: "/api/show-music/download/win" },
} as const;

/** The main Mac button is the Apple-chip build; this is for older Intel Macs. */
const INTEL = "/api/show-music/download/mac-intel";

function IntelLink() {
  return (
    <p className="dim" style={{ fontSize: ".85rem", textAlign: "center" }}>
      Older Mac with an Intel chip? <a href={INTEL} style={{ color: "var(--ember)" }}>Intel version</a>
    </p>
  );
}

function FirstOpen({ os }: { os: "mac" | "win" }) {
  return os === "mac" ? (
    <ol>
      <li>Open the <b>.dmg</b> and drag Show Music into <b>Applications</b>.</li>
      <li>The first time, <b>right-click</b> the app and choose <b>Open</b>.</li>
      <li>Still blocked? Go to System Settings → Privacy &amp; Security and click <b>Open Anyway</b>.</li>
    </ol>
  ) : (
    // TODO(owner): Windows wording not yet seen on a real machine; confirm the SmartScreen steps.
    <ol>
      <li>Run the <b>.exe</b> you downloaded.</li>
      <li>If Windows shows a blue warning, click <b>More info</b>, then <b>Run anyway</b>.</li>
    </ol>
  );
}

export default async function ShowMusicPage() {
  const jar = await cookies();
  const unlocked = smCookieOk(jar.get(SM_COOKIE)?.value);
  const version = process.env.SHOW_MUSIC_VERSION;
  const os = guessOs((await headers()).get("user-agent") ?? "");
  const main = os === "win" ? "win" : os === "mac" ? "mac" : null;
  const other = main === "mac" ? "win" : "mac";

  return (
    <div className="wrap">
      <p className="dim mono">PARADISE CIRCUS</p>
      <h1>Show Music</h1>
      {!unlocked ? (
        <>
          <p className="dim">Enter the crew password to get the app.</p>
          <LoginForm />
        </>
      ) : (
        <>
          {main ? (
            <>
              <p className="dim">This looks like a {OS[main].name}, so here&rsquo;s the {OS[main].name} version.</p>
              <a className="btn" style={{ textDecoration: "none" }} href={OS[main].href} download>
                Download for {OS[main].name}
              </a>
              <p className="dim mono" style={{ fontSize: ".8rem", textAlign: "center" }}>
                {OS[main].file.toUpperCase().slice(1)}{version ? ` · VERSION ${version}` : ""}
              </p>
              {main === "mac" && <IntelLink />}
              <p className="dim" style={{ textAlign: "center" }}>
                Need it for {OS[other].name}? <a href={OS[other].href} download style={{ color: "var(--ember)" }}>Download for {OS[other].name}</a>
              </p>
              <div className="card">
                <h2>First time you open it</h2>
                <p className="dim">The app isn&rsquo;t signed by {main === "mac" ? "Apple" : "Microsoft"} yet, so your computer warns you once. That&rsquo;s expected.</p>
                <FirstOpen os={main} />
              </div>
            </>
          ) : (
            <>
              <p className="dim">
                {os === "phone"
                  ? "Show Music runs on a laptop. Open this page on your Mac or Windows computer, or pick one below."
                  : "Show Music runs on Mac and Windows. Pick yours."}
              </p>
              <a className="btn" style={{ textDecoration: "none" }} href={OS.mac.href} download>Download for Mac</a>
              <a className="btn ghost" style={{ textDecoration: "none" }} href={OS.win.href} download>Download for Windows</a>
              <IntelLink />
              {version && <p className="dim mono" style={{ fontSize: ".8rem", textAlign: "center" }}>VERSION {version}</p>}
              <div className="card">
                <h2>First time you open it</h2>
                <p className="dim">The app isn&rsquo;t signed yet, so your computer warns you once. That&rsquo;s expected.</p>
                <p><b>Mac</b></p>
                <FirstOpen os="mac" />
                <p><b>Windows</b></p>
                <FirstOpen os="win" />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
