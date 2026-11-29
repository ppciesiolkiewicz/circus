import { baseUrl, qrSvg } from "@/lib/qr";
import { CLASSES, CLASS_IDS } from "@/lib/rules";

export const dynamic = "force-dynamic";

// Concept poster. Print it (A3 or A4, portrait). The QR opens /the-big-top/play.
export default async function Poster() {
  const url = `${await baseUrl()}/the-big-top/play`;
  const svg = await qrSvg(url);
  return (
    <main className="poster">
      <style>{`
        .poster { min-height: 100dvh; display: grid; place-items: center; padding: 24px 16px; }
        .sheet { width: min(560px, 100%); aspect-ratio: 1 / 1.414; background: #f6eadb; color: #14100c; border-radius: 6px;
          padding: 7%; display: flex; flex-direction: column; text-align: center;
          background-image: repeating-conic-gradient(from 0deg at 50% -20%, #e0433a 0 6deg, #f6eadb 6deg 12deg); }
        .inner { background: #f6eadb; border-radius: 18px; padding: 8% 7%; width: 100%; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: space-between; box-shadow: 0 0 0 4px #14100c; }
        .kicker { font: 500 .85rem var(--mono); letter-spacing: .25em; }
        .title { font: 500 clamp(2.4rem, 9vw, 3.6rem)/0.95 var(--serif); margin: .2em 0; }
        .qr { width: 66%; } .qr svg { width: 100%; height: auto; display: block; }
        .classes { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; font-weight: 800; }
        .classes span { padding: 4px 10px; border-radius: 99px; border: 2px solid #14100c; font-size: .85rem; }
        .url { font: .75rem var(--mono); opacity: .6; word-break: break-all; }
        @media print { body { background: #fff; } .poster { padding: 0; } .sheet { width: 100%; border-radius: 0; } .hint { display: none; } }
      `}</style>
      <div className="sheet">
        <div className="inner">
          <div>
            <div className="kicker">PARADISE CIRCUS PRESENTS</div>
            <h1 className="title">The Big Top</h1>
            <p>Find out who you are in the circus.<br />Then find your team.</p>
          </div>
          <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />
          <div>
            <p style={{ fontWeight: 800, fontSize: "1.2rem", margin: "0 0 .5em" }}>Scan to join the game</p>
            <div className="classes">
              {CLASS_IDS.map((c) => <span key={c} style={{ background: CLASSES[c].color }}>{CLASSES[c].symbol} {CLASSES[c].name}</span>)}
            </div>
            <p className="url" style={{ marginTop: 10 }}>{url}</p>
          </div>
        </div>
      </div>
      <p className="hint dim" style={{ marginTop: 16 }}>Concept poster. Print from the browser. Set <span className="mono">PUBLIC_URL</span> to point the QR at the live site.</p>
    </main>
  );
}
