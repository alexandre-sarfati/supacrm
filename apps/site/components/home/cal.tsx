"use client";

import Cal, { getCalApi } from "@calcom/embed-react";
import { useEffect, useRef, useState } from "react";
import { BOOK_CALL_URL } from "@/lib/site";
import { track } from "@/lib/track";

// THE FOUNDER'S CALENDAR AT THE END OF THE PAGE, through cal.com's own React embed. Nothing of cal.com loads with the
// page: the calendar mounts only when its box scrolls near the screen. Until then, and without script, the box holds a
// plain link to the booking page. The box has the calendar's own height and shows a still month until cal.com's frame
// is ready (it keeps the frame `visibility: hidden` until then), so nothing around it moves when it arrives.
const BOOK = new URL(BOOK_CALL_URL).pathname.slice(1);
const NAMESPACE = BOOK.split("/").pop()!;
const CONFIG = { layout: "month_view" as const };
// The section's own heading already shows the founder (app/page.tsx #call), so cal.com's column with his photo, name
// and the event's title is hidden: he appears once.
const UI = { theme: "light" as const, layout: CONFIG.layout, hideEventTypeDetails: true, cssVarsPerTheme: { light: { "cal-brand": "#141311" }, dark: { "cal-brand": "#fbfaf7" } } };

export function CalFrame() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "500px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!near || !el) return;
    void getCalApi({ namespace: NAMESPACE }).then((cal) => {
      cal("ui", UI);
      // A call booked in the frame: the step and nothing of the booking (docs/analytics.md).
      cal("on", { action: "bookingSuccessfulV2", callback: () => track("cal_booked") });
    });
    const seen = new MutationObserver(() => {
      const frame = el.querySelector("iframe");
      if (!frame || frame.style.visibility === "hidden") return;
      el.setAttribute("data-cal-ready", "");
      seen.disconnect();
    });
    seen.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
    return () => seen.disconnect();
  }, [near]);
  return (
    <div ref={box} className="cal-box">
      <div aria-hidden className="cal-skeleton">
        <div className="cal-month">
          {Array.from({ length: 35 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="cal-slots">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      </div>
      <div className="cal-live">
        {near ? null : <a href={BOOK_CALL_URL} className="cal-link link">Book a call on cal.com</a>}
        {near ? <Cal namespace={NAMESPACE} calLink={BOOK} config={CONFIG} style={{ width: "100%", minHeight: 600 }} /> : null}
      </div>
    </div>
  );
}
