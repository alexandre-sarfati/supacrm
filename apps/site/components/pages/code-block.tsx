"use client";

import { useState } from "react";

// A BLOCK OF CODE WITH ITS COPY (the docs, a channel's steps): the ink panel of the setup line, a head naming what it is,
// Copy saying Copied for a moment without moving anything (app/globals.css `.swap`).
export function CodeBlock({ code, label }: { code: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = () => navigator.clipboard.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); }, () => {});
  return (
    <figure className="pg-code">
      <figcaption className="pg-code-head">
        <span>{label}</span>
        <button type="button" onClick={copy} className="pg-code-copy swap" data-done={done ? "" : undefined} aria-label={`Copy: ${label}`}>
          <span aria-hidden={done}>Copy</span>
          <span aria-hidden={!done}>Copied</span>
        </button>
      </figcaption>
      <pre tabIndex={0}><code>{code}</code></pre>
    </figure>
  );
}
