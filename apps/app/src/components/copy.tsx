"use client";

import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "./ui/button";

/** Writes to the clipboard and says "copied" for a moment; it throws where the clipboard is refused. */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1500);
  }
  return [copied, copy] as const;
}

/** Copies a ready message; its label swaps without moving what is beside it. */
export function CopyButton({ text, label = "Copy", variant = "ghost", size = "xs" }: { text: string; label?: string; variant?: "ghost" | "outline" | "default"; size?: "xs" | "sm" }) {
  const [copied, copy] = useCopy();
  return (
    <Button variant={variant} size={size} onClick={(e) => { e.preventDefault(); void copy(text); }} className={variant === "ghost" ? "text-ink-2" : undefined}>
      <Copy aria-hidden="true" />
      <span className="swap">
        <span aria-hidden={copied}>{label}</span>
        <span aria-hidden={!copied}>Copied</span>
      </span>
    </Button>
  );
}
