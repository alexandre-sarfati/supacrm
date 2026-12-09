import Link from "next/link";
import type { Imported } from "@/lib/import-said";

/**
 * WHAT AN IMPORT DID, the one panel of every page that takes a file: the headline, a line for each thing that happened
 * to the rest and why, then the next step once somebody of the file is in the book.
 */
export function ImportResult({ r, connected }: { r: Imported; /** Whether this member's assistant already calls the book. */ connected: boolean }) {
  return (
    <div id="import-result" role="status" className="scroll-mt-20 rounded-md bg-wash px-4 py-3 text-sm text-ink">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold">{r.title}.</span>
        {r.held > 0 && <Link href="/people" className="link">See them in People</Link>}
      </p>
      {r.lines.length > 0 && <ul className="mt-1.5 space-y-1 text-ink-2">{r.lines.map((w) => <li key={w}>{w}</li>)}</ul>}
      {r.held > 0 && (
        <p className="mt-2.5 border-t border-line pt-2.5 text-ink">
          <span className="font-semibold">Next: </span>
          {connected ? <>ask your assistant “Who needs me today?”, or tell it about somebody on this list you just talked to.</> : <><Link href="/welcome#connect" className="link">connect your assistant</Link>, then ask it “Who needs me today?”</>}
        </p>
      )}
    </div>
  );
}
