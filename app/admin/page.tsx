import { AdminPage } from "./AdminShell";
import GameView from "./GameView";

export const dynamic = "force-dynamic";

export default function Admin() {
  return <AdminPage tab="game">{() => <GameView />}</AdminPage>;
}
