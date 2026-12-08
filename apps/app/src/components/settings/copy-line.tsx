"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";

/** A line to paste somewhere else (an address, a command, a new key), and its Copy button. */
export function CopyLine({ text, label, className, ink = false }: { text: string; label: string; className?: string; /** The site's black line: the one line a page is about. */ ink?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const line = useRef<HTMLElement>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setManual(false);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard is refused here: the line is selected, to copy with the keyboard.
      const range = document.createRange();
      if (line.current) range.selectNodeContents(line.current);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      setManual(true);
    }
  }
  return (
    <div className={className}>
      <div className={ink ? "ink-line" : "flex flex-wrap items-center gap-2 rounded-lg border border-row bg-surface py-1.5 pr-1.5 pl-3.5"}>
        <code ref={line} className={cn("select-all", !ink && "min-w-0 flex-[1_1_14rem] font-mono text-[13px] leading-[19px] text-ink [overflow-wrap:anywhere]")}>{text}</code>
        <Button variant="outline" size={ink ? "default" : "md"} onClick={copy} aria-label={`Copy ${label}`} className={cn("ml-auto", ink && "border-transparent hover:bg-rule-soft max-sm:w-full")}>
          {copied ? <Check aria-hidden="true" className="size-4 text-ink" /> : <Copy aria-hidden="true" className="size-4" />}
          <span className="swap">
            <span aria-hidden={copied}>Copy</span>
            <span aria-hidden={!copied}>Copied</span>
          </span>
        </Button>
      </div>
      <p role="status" className={cn("mt-1.5 text-[13px] text-ink-2", !manual && "sr-only")}>{manual ? "Copying is blocked here. The line is selected: copy it with your keyboard." : copied ? `${label} copied` : ""}</p>
    </div>
  );
}
