import { CHATGPT_PLANS, CHATGPT_PLANS_SOURCES } from "@/lib/install";

/** Who can add it in ChatGPT, beside the steps, with the two pages it was read on. */
export function PlansNote({ className }: { className?: string }) {
  return (
    <p className={className}>
      {CHATGPT_PLANS} {CHATGPT_PLANS_SOURCES.map((s, i) => <span key={s.href}>{i ? ", " : "Sources: "}<a href={s.href} className="pg-a">{s.label}</a></span>)}.
    </p>
  );
}
