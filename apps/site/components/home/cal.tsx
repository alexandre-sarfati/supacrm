"use client";

import Cal, { getCalApi } from "@calcom/embed-react";
import { useEffect, useRef, useState } from "react";
import { BOOK_CALL_URL } from "@/lib/site";
import { track } from "@/lib/track";

// THE FOUNDER'S CALENDAR AT THE END OF THE PAGE, through cal.com's own React embed. Nothing of cal.com loads with the
// page. From 1024px the calendar mounts when its box scrolls near the screen: the box has the calendar's own height
// and shows a still month until cal.com's frame is ready (it keeps the frame `visibility: hidden` until then), so
// nothing around it moves when it arrives. Under 1024px cal.com lists the day's times under the month, as tall as the
// day is busy, so no box can hold its height in advance: there the calendar mounts on a press of its button, and the
// page never grows by itself. Without script the button is a plain link to the booking page.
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
    if (!el || !window.matchMedia("(min-width: 1024px)").matches) return;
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
    <div ref={box} className="cal-box" data-open={near ? "" : undefined}>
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
        {near ? null : (
          <a href={BOOK_CALL_URL} className="cal-link link" onClick={(e) => { e.preventDefault(); setNear(true); }}>
            Book a call
          </a>
        )}
        {near ? <Cal namespace={NAMESPACE} calLink={BOOK} config={CONFIG} style={{ width: "100%", minHeight: 600 }} /> : null}
      </div>
    </div>
  );
}
