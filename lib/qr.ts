import "server-only";
import os from "node:os";
import { headers } from "next/headers";
import QRCode from "qrcode";

/**
 * The address phones should open. PUBLIC_URL wins. Otherwise use the request's
 * host, but swap localhost for this machine's LAN IP so a phone on the same
 * wifi can reach the dev server.
 */
export async function baseUrl(): Promise<string> {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const [name, port] = host.split(":");
  if (name === "localhost" || name === "127.0.0.1") {
    const lan = Object.values(os.networkInterfaces()).flat()
      .find((i) => i && i.family === "IPv4" && !i.internal)?.address;
    if (lan) return `${proto}://${lan}${port ? `:${port}` : ""}`;
  }
  return `${proto}://${host}`;
}

/**
 * Where players open the game, with an optional "?station=…" query.
 * PLAYER_URL (a domain that serves only the game, see proxy.js) wins.
 */
export async function playUrl(query = ""): Promise<string> {
  const player = process.env.PLAYER_URL?.replace(/\/$/, "");
  return player ? `${player}/${query}` : `${await baseUrl()}/the-big-top/play${query}`;
}

export function qrSvg(url: string, dark = "#14100c", light = "#ffffff") {
  return QRCode.toString(url, { type: "svg", margin: 1, color: { dark, light }, errorCorrectionLevel: "M" });
}
