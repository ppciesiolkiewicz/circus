import { moved } from "@/lib/moved";

// Old URL: see lib/moved.ts.
export default function Moved({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return moved("stations", searchParams);
}
