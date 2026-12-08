"use client";

import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "./ui/button";

/** Copies a ready message; its label swaps without moving what is beside it. */
export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy(event: React.MouseEvent) {
    event.preventDefault();
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1500);
  }
  return (
    <Button variant="ghost" size="xs" onClick={copy} className="text-ink-2">
      <Copy aria-hidden="true" />
      <span className="swap">
        <span aria-hidden={copied}>Copy</span>
        <span aria-hidden={!copied}>Copied</span>
      </span>
    </Button>
  );
}
