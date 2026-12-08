"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Radio } from "lucide-react";
import { CopyLine } from "./settings/copy-line";
import { Button } from "./ui/button";

/** How long a press listens, and how often it looks. */
const LISTEN_MS = 180_000;
const LOOK_MS = 2_000;

type Newest = { id: string; status: string; who: string | null; line: string | null };

/**
 * A CHANNEL, TRIED: press Listen, send a test from the tool (or the line below from a terminal), and the event is
 * shown the moment it arrives, with what became of it. The page reads the book again every two seconds while it
 * listens; nothing is sent from here.
 */
export function DoorTest({ vendor, command, newest }: { vendor: string; /** The line that sends the tool's documented sample; null when the address is hidden or the tool signs its calls. */ command: string | null; /** The door's newest event, as the page last read it. */ newest: Newest | null }) {
  const router = useRouter();
  const [since, setSince] = useState<{ id: string | null; at: number } | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const arrived = since !== null && (newest?.id ?? null) !== since.id ? newest : null;
  const listening = since !== null && !arrived && !timedOut;
  const tick = useRef<number>(undefined);
  useEffect(() => {
    if (!listening) return;
    tick.current = window.setInterval(() => {
      if (Date.now() - since!.at > LISTEN_MS) setTimedOut(true);
      else router.refresh();
    }, LOOK_MS);
    return () => window.clearInterval(tick.current);
  }, [listening, since, router]);
  return (
    <div className="door-test">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button variant="outline" size="md" onClick={() => { setTimedOut(false); setSince(listening ? null : { id: newest?.id ?? null, at: Date.now() }); }} aria-pressed={listening}>
          <Radio aria-hidden="true" />{listening ? "Stop listening" : arrived ? "Listen again" : "Listen for a test"}
        </Button>
        <p role="status" className="min-w-0 text-[13px] leading-[19px] text-ink-2">
          {listening ? <span className="door-live"><i aria-hidden="true" />Listening. Send a test event from {vendor} now.</span>
            : arrived ? null
            : timedOut ? "Nothing came in three minutes. Check the address in the tool, then listen again."
            : `Press, then send a test event from ${vendor}: it shows up here as it arrives.`}
        </p>
      </div>
      {arrived && (
        <p role="status" className="door-arrived animate-rise">
          <Check aria-hidden="true" />
          <span><b>It arrived.</b> {arrived.status}{arrived.who ? `: ${arrived.who}` : ""}{arrived.line ? ` · ${arrived.line}` : ""}</span>
        </p>
      )}
      {command && (
        <details className="mt-2.5">
          <summary className="cursor-pointer text-[13px] text-ink-2 hover:text-ink">No test button in the tool? Send its documented sample from a terminal</summary>
          <CopyLine text={command} label="the test line" className="mt-1.5" />
          <p className="mt-1 text-[12.5px] leading-[18px] text-ink-3">The sample names an invented person.</p>
        </details>
      )}
    </div>
  );
}
