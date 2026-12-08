import { track as vercelTrack } from "@vercel/analytics";

// ONE WAY TO COUNT A STEP ON THE SITE: Vercel Web Analytics counts it, and the session recording (Clarity) marks it, so
// a recording can be found by the step. Each does nothing when it is not loaded (a self-hosted copy loads neither,
// `components/landing/analytics.tsx`). Never a person in it: a step's name and a word or two (which assistant, which
// page). The vocabulary is docs/analytics.md.
type Props = Record<string, string>;
declare global {
  interface Window {
    /** The recording's queue, set by the loader in components/landing/analytics.tsx. */
    clarity?: (...args: unknown[]) => void;
  }
}

export function track(name: string, props?: Props) {
  if (process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1") {
    // A step said while a page mounts comes before Vercel's own queue exists, and would be dropped: the same queue, made here.
    window.va ??= (...args) => void (window.vaq ??= []).push(args as [string, unknown?]);
    vercelTrack(name, props);
  }
  const clarity = window.clarity;
  if (!clarity) return;
  clarity("event", name);
  for (const [k, v] of Object.entries(props ?? {})) clarity("set", k, v);
}
