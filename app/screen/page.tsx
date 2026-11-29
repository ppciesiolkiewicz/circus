import { baseUrl, qrSvg } from "@/lib/qr";
import ScreenView from "./ScreenView";

export const dynamic = "force-dynamic";

export default async function Screen() {
  const url = `${await baseUrl()}/play`;
  return <ScreenView joinQr={await qrSvg(url, "#14100c", "#f6eadb")} joinUrl={url} />;
}
