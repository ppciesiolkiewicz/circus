import { baseUrl, qrSvg } from "@/lib/qr";
import { QUESTS, QUEST_IDS } from "@/lib/rules";

export const dynamic = "force-dynamic";

// One printable sign per station. Each QR opens /the-big-top/play?station=<id>.
// Scanning only opens the task; the points need other people.
export default async function Stations() {
  const base = await baseUrl();
  const signs = await Promise.all(
    QUEST_IDS.map(async (q) => ({ q, url: `${base}/the-big-top/play?station=${q}`, svg: await qrSvg(`${base}/the-big-top/play?station=${q}`) })),
  );
  return (
    <main className="wrap" style={{ maxWidth: 900 }}>
      <style>{`
        .signs { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
        .sign { background: #f6eadb; color: #14100c; border-radius: 14px; padding: 20px; text-align: center; border: 4px solid #14100c; break-inside: avoid; }
        .sign svg { width: 70%; height: auto; }
        .sign h2 { margin-top: .3em; }
        @media print { .no-print { display: none; } body { background: #fff; } .sign { page-break-after: always; } }
      `}</style>
      <div className="no-print">
        <h1>Station signs</h1>
        <p className="dim">Print one per page and hide them around the venue.</p>
      </div>
      <div className="signs">
        {signs.map(({ q, url, svg }) => (
          <div key={q} className="sign">
            <div className="mono" style={{ fontSize: ".8rem", letterSpacing: ".25em" }}>BIG TOP STATION</div>
            <h2>{QUESTS[q].title}</h2>
            <div dangerouslySetInnerHTML={{ __html: svg }} />
            <p style={{ margin: "8px 0 0", fontWeight: 600 }}>Scan with your phone camera</p>
            <p className="mono" style={{ fontSize: ".65rem", opacity: 0.6, wordBreak: "break-all", margin: 0 }}>{url}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
