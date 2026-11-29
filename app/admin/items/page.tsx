import { AdminPage } from "../AdminShell";
import ItemsView from "./ItemsView";

export const dynamic = "force-dynamic";

export default function AdminItems() {
  return <AdminPage tab="items">{() => <ItemsView />}</AdminPage>;
}
