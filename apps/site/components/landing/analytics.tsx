import Script from "next/script";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { PageSteps } from "./page-steps";

// ANALYTICS, BOTH OFF UNLESS THE HOST TURNS THEM ON (docs/analytics.md): a self-hosted copy sets nothing and loads
// nothing. NEXT_PUBLIC_VERCEL_ANALYTICS=1 counts pages and the steps of lib/track.ts in Vercel Web Analytics (no
// cookie). NEXT_PUBLIC_CLARITY_ID records sessions in Microsoft Clarity, without cookies (`consentv2` denied, the
// project's cookies off) and only after the visitor's first move, so the page loads exactly as it would without it.
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID;
const VERCEL = process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1";

/** Clarity's queue now, its script at the first pointer, key, scroll or touch: never on a page nobody moves on. */
export const clarityLoader = (id: string) =>
  `(function(w,d,id){if(navigator.globalPrivacyControl||navigator.doNotTrack==="1")return;w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};w.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:"denied"});var on=["pointermove","pointerdown","keydown","scroll","touchstart"],go=function(){on.forEach(function(e){removeEventListener(e,go)});var s=d.createElement("script");s.async=1;s.src="https://www.clarity.ms/tag/"+id;d.head.appendChild(s)};on.forEach(function(e){addEventListener(e,go,{passive:true})})})(window,document,${JSON.stringify(id)})`;

export function Analytics() {
  if (!CLARITY_ID && !VERCEL) return null;
  // The script's id is never "clarity": an element's id is also a global, and the loader would find it there.
  return (
    <>
      {CLARITY_ID ? <Script id="session-recording" strategy="afterInteractive">{clarityLoader(CLARITY_ID)}</Script> : null}
      {VERCEL ? <VercelAnalytics /> : null}
      <PageSteps />
    </>
  );
}
