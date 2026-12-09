import type { ReactNode } from "react";

/**
 * THE STORY: three steps beside the picture that shows them all at once (from 900px; on a phone the picture stands
 * above them). Nothing moves: the picture is the whole story, the steps read it.
 */
export function Story({ steps, children }: { steps: readonly { title: string; line: string }[]; children: ReactNode }) {
  return (
    <div className="story">
      <div className="story-stage">{children}</div>
      <ol className="story-steps">
        {steps.map((s, i) => (
          <li key={s.title}>
            <span aria-hidden className="story-n">{i + 1}</span>
            <h3 className="headline m-0 story-t">{s.title}</h3>
            <p className="m-0 mt-2 max-w-[26rem] t-lead text-ink-2">{s.line}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
