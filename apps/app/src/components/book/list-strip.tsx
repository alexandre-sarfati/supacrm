import Link from "next/link";
import { ListChecks } from "lucide-react";
import type { ListStrip } from "@gtmsync/core/view/lists";
import { count, n } from "@gtmsync/core/view/words";

/** Every list to write from, one click to open: how many are ready and how many have their email written. */
export function Lists({ lists }: { lists: ListStrip }) {
  if (!lists.length) return null;
  return (
    <nav className="strip" aria-label="Your lists">
      {lists.map((l) => (
        <Link key={l.id} href={`/people/lists?list=${encodeURIComponent(l.id)}&show=${l.ready ? "ready" : "all"}`}>
          <b><ListChecks aria-hidden="true" />{l.name}</b>
          <span>{n(l.ready)} ready · {count(l.written, "email written", "emails written")}</span>
        </Link>
      ))}
    </nav>
  );
}
