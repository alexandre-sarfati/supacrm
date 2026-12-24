"use client";

import { useState } from "react";
import { track } from "@/lib/track";

// A BLOCK OF CODE WITH ITS COPY (the docs, a channel's steps): the ink panel of the setup line, a head naming what it is,
// Copy saying Copied for a moment without moving anything (app/globals.css `.swap`).
export function CodeBlock({ code, label, words = { copy: "Copy", copied: "Copied" }, setupFrom }: {
  code: string;
  label: string;
  words?: { copy: string; copied: string };
  /** the block holds the setup line: a copy is counted as one, from this place (docs/analytics.md) */
  setupFrom?: string;
}) {
  const [done, setDone] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(code).then(() => {
      if (setupFrom) track("setup_copied", { from: setupFrom, assistant: "not_chosen" });
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    }, () => {});
  return (
    <figure className="pg-code">
      <figcaption className="pg-code-head">
        <span>{label}</span>
        <button type="button" onClick={copy} className="pg-code-copy swap" data-done={done ? "" : undefined} aria-label={`${words.copy}: ${label}`}>
          <span aria-hidden={done}>{words.copy}</span>
          <span aria-hidden={!done}>{words.copied}</span>
        </button>
      </figcaption>
      <pre><code>{code}</code></pre>
    </figure>
  );
}
