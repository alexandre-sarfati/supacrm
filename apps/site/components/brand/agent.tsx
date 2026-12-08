import { Ring } from "@/components/brand/ring";
import type { ReactNode } from "react";
import "./agent.css";

// THE AGENT: the reader's own AI assistant, the second actor of the ring (components/brand/ring.tsx). An ink disc with a
// spark, wearing a ring too: the ring of the person it is reading. Without supacrm it reads nobody, so its ring is a
// grey dashed circle and the disc is dim (`blind`); with supacrm its ring lights up in that person's channels. The same
// drawing at every size. Decoration beside words that say the same, so hidden from a screen reader.
const SPARK = "M12 3.2c.7 4.6 3.6 7.5 8.8 8.8-5.2 1.3-8.1 4.2-8.8 8.8-.7-4.6-3.6-7.5-8.8-8.8 5.2-1.3 8.1-4.2 8.8-8.8z";

export function Agent({ size, reads, className = "" }: { size: number; reads?: readonly string[]; className?: string }) {
  const blind = !reads?.length;
  const sw = Math.max(2.5, size * 0.065);
  const core = Math.round(size * 0.76);
  return (
    <span className={`agent ${className}`} data-blind={blind ? "" : undefined} style={{ width: size, height: size }} aria-hidden="true">
      {blind ? (
        <svg className="rg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none">
          <circle cx={size / 2} cy={size / 2} r={size / 2 - sw / 2} stroke="currentColor" strokeWidth={sw * 0.5} strokeDasharray={`${sw * 0.9} ${sw * 1.1}`} />
        </svg>
      ) : (
        <Ring channels={reads} size={size} />
      )}
      <svg className="agent-core" width={core} height={core} viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="12" />
        <path d={SPARK} />
      </svg>
    </span>
  );
}

/** What the agent answers: the agent in its ring, and its words. */
export function AgentSays({ reads, children, className = "" }: { reads?: readonly string[]; children: ReactNode; className?: string }) {
  return (
    <div className={`agent-says ${className}`} data-blind={reads?.length ? undefined : ""}>
      <Agent size={44} reads={reads} />
      <p>
        <b>Your AI</b>
        {children}
      </p>
    </div>
  );
}
