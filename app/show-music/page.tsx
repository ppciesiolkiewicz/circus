import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SM_COOKIE, smCookieOk } from "@/lib/showMusic";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Show Music",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ShowMusicPage() {
  const jar = await cookies();
  const unlocked = smCookieOk(jar.get(SM_COOKIE)?.value);
  const version = process.env.SHOW_MUSIC_VERSION;

  return (
    <div className="wrap">
      <p className="dim mono">PARADISE CIRCUS</p>
      <h1>Show Music</h1>
      {!unlocked ? (
        <LoginForm />
      ) : (
        <>
          {version && <p className="dim mono">VERSION {version}</p>}
          <a className="btn" style={{ textDecoration: "none" }} href="/api/show-music/download/mac">Download for Mac</a>
          <a className="btn ghost" href="/api/show-music/download/win" style={{ textDecoration: "none" }}>Download for Windows</a>
          <div className="card">
            <h2>First time you open it</h2>
            <p>The app is not signed by Apple or Microsoft, so your computer warns you once.</p>
            <p><b>Mac:</b> right-click the app → Open, or System Settings → Privacy &amp; Security → Open Anyway.</p>
            {/* TODO(owner): Windows wording not yet seen on a real machine; confirm the SmartScreen steps. */}
            <p><b>Windows:</b> in the SmartScreen warning, click More info → Run anyway.</p>
          </div>
        </>
      )}
    </div>
  );
}
