"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { PlansNote } from "@/components/pages/plans-note";
import { ASSISTANTS, pasteSteps, SETUP_LINE, type Assistant } from "@/lib/install";
import { track } from "@/lib/track";

// THE SETUP, ONE CASE: every way in (the panel's Copy, the bar's button, the close's button, anything marked
// `data-setup`) copies the setup line at the press, then opens the setup window where the reader is. A copy of the line
// by hand (selected and copied) opens it too, every time. The window asks which assistant they use (one tap, kept on
// this browser, never asked again), then shows the black line panel alone, in the name of their assistant: the line,
// Copy, three steps, and the exact line to add it by hand. Without script, the bar's button is a link to the panel.

const KEY = "supacrm-assistant";
// The keys to paste with, said in a step: only a keyboard reads them (app/globals.css `.sq-kbd`).
const KEYS = /( \([^)]*\+[^)]*\))/;

const remembered = (): Assistant | null => {
  try {
    return ASSISTANTS.find((a) => a.id === localStorage.getItem(KEY)) ?? null;
  } catch {
    return null;
  }
};

/** The setup line as shown: on a phone the address loses its scheme so the line stays whole (the copy keeps it). */
function Line() {
  const at = SETUP_LINE.indexOf("http");
  const host = SETUP_LINE.indexOf("//") + 2;
  return (
    <>
      {SETUP_LINE.slice(0, at)}
      <span>
        <span className="lp-scheme">{SETUP_LINE.slice(at, host)}</span>
        {SETUP_LINE.slice(host)}
      </span>
    </>
  );
}

/** Copies the line; a copy that went through is counted with the assistant this browser named, if any (docs/analytics.md). */
const copyLine = (from: string): Promise<boolean> =>
  (navigator.clipboard ? navigator.clipboard.writeText(SETUP_LINE).then(() => true, () => false) : Promise.resolve(false)).then((ok) => {
    if (ok) track("setup_copied", { from, assistant: remembered()?.id ?? "not_chosen" });
    return ok;
  });

/** Mounted once on the page: listens for every way in and draws the window. */
export function SetupDoor() {
  const [open, setOpen] = useState<{ copied: boolean } | null>(null);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const door = (e.target as Element | null)?.closest?.("[data-setup]");
      if (!door) return;
      e.preventDefault();
      // The press is the gesture the clipboard asks for: copy first, then open, already copied.
      void copyLine("door").then((copied) => setOpen({ copied }));
    };
    const onCopy = () => {
      // The window is in English: a French page keeps its own line and its own steps.
      if (document.documentElement.lang === "fr" || !document.getSelection()?.toString().includes(SETUP_LINE)) return;
      track("setup_copied", { from: "selection", assistant: remembered()?.id ?? "not_chosen" });
      setOpen({ copied: true });
    };
    document.addEventListener("click", onClick);
    document.addEventListener("copy", onCopy);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("copy", onCopy);
    };
  }, []);
  return open ? <SetupWindow copied={open.copied} onClose={() => setOpen(null)} /> : null;
}

function Mark({ a, size }: { a: Assistant | null; size: number }) {
  if (!a) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="opacity-70">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z" />
      </svg>
    );
  }
  // A brand mark, nothing to optimise; asked for after the hero's fonts (lazy, so never preloaded).
  // eslint-disable-next-line @next/next/no-img-element -- a brand mark, nothing to optimise
  return <img src={a.logo} alt="" width={size} height={size} className="block" loading="lazy" decoding="async" />;
}

function SetupWindow({ copied: copiedAtOpen, onClose }: { copied: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const head = useRef<HTMLParagraphElement>(null);
  const [copied, setCopied] = useState(copiedAtOpen);
  const [picked, setPicked] = useState<Assistant | null | undefined>(() => remembered() ?? undefined);
  // The question only once the line is on the clipboard; a copy the browser refused goes straight to the panel's Copy.
  const asking = copied && picked === undefined;
  const ai = picked ?? null;
  const last = pasteSteps(ai);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    // The phone's Back closes the window: the window is one step of the history, taken back when it closes another way.
    history.pushState({ ...(history.state as object | null), sq: true }, "");
    const onPop = () => d.close();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const close = () => {
    if ((history.state as { sq?: boolean } | null)?.sq) history.back();
    onClose();
  };
  // THE SHEET'S HANDLE (a phone): pull it down and the sheet follows the finger; past a third, or flicked, it closes.
  const drag = useRef<{ y: number; t: number } | null>(null);
  const onGrab = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { y: e.clientY, t: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
    ref.current?.setAttribute("data-drag", "");
  };
  const onPull = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !ref.current) return;
    ref.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current.y)}px)`;
  };
  const onDrop = (e: PointerEvent<HTMLDivElement>) => {
    const d = ref.current;
    const from = drag.current;
    drag.current = null;
    if (!d || !from) return;
    d.removeAttribute("data-drag");
    const dy = Math.max(0, e.clientY - from.y);
    const fast = dy > 24 && dy / Math.max(1, e.timeStamp - from.t) > 0.6;
    if (e.type !== "pointercancel" && (dy > d.offsetHeight / 3 || fast)) {
      d.style.transform = "translateY(100%)";
      window.setTimeout(() => d.close(), 180);
    } else {
      d.style.transform = "";
    }
  };
  useEffect(() => {
    head.current?.focus();
  }, [asking]);

  const pick = (a: Assistant | null) => {
    try {
      if (a) localStorage.setItem(KEY, a.id);
    } catch {
      // Refused storage: the question may come back, nothing else changes.
    }
    track("assistant_chosen", { assistant: a?.id ?? "other" });
    setPicked(a);
  };
  const copy = () => void copyLine("panel").then((ok) => ok && setCopied(true));

  return (
    <dialog
      ref={ref}
      className={`sq ${asking ? "" : "sq-solo"}`}
      aria-label={asking ? "Which assistant do you use?" : last.title}
      onClose={close}
      onClick={(e) => {
        // A press on the veil around the window closes it.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      {/* The cross is the window's child, not the card's: the card scrolls, so it would cut a cross that stands on its corner. */}
      <button type="button" className="sq-close" aria-label="Close" onClick={() => ref.current?.close()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <div className="sq-card">
        <div className="sq-grab" aria-hidden="true" onPointerDown={onGrab} onPointerMove={onPull} onPointerUp={onDrop} onPointerCancel={onDrop} />
        {asking ? (
          <>
            <p className="sq-bar">
              <i aria-hidden="true">✓</i>
              <b>Line copied</b>
              <code><Line /></code>
            </p>
            <p className="sq-title" ref={head} tabIndex={-1}>Which assistant do you use?</p>
            <div className="sq-list">
              {ASSISTANTS.map((a) => (
                <button key={a.id} type="button" className="sq-row" onClick={() => pick(a)}>
                  <Mark a={a} size={22} />
                  <span>{a.name}</span>
                </button>
              ))}
              <button type="button" className="sq-row" onClick={() => pick(null)}>
                <Mark a={null} size={22} />
                <span>Another assistant</span>
              </button>
            </div>
          </>
        ) : (
          <div className="sq-ink">
            <p className="sq-ink-title" ref={head} tabIndex={-1}>
              {ai ? <Mark a={ai} size={26} /> : null}
              {last.title}
            </p>
            <div className="sq-ink-line">
              <code><Line /></code>
              <button type="button" className="sq-copy" data-copied={copied ? "" : undefined} onClick={copy}>
                <span aria-live="polite">{copied ? "✓ Copied" : "Copy"}</span>
              </button>
            </div>
            <ol className="sq-how">
              {last.steps.map((s, i) => (
                <li key={s}>
                  <i aria-hidden="true">{i + 1}</i> <span>{s.split(KEYS).map((part, k) => (k % 2 ? <span key={part} className="sq-kbd">{part}</span> : part))}</span>
                </li>
              ))}
            </ol>
            {ai?.note ? <div className="sq-note sq-plans"><PlansNote /></div> : null}
            {ai ? (
              <details className="sq-hand">
                <summary>Or add it by hand</summary>
                <code>{ai.line}</code>
                <p>{ai.steps}</p>
              </details>
            ) : null}
            <p className="sq-note">
              {ai ? <button type="button" className="sq-switch" onClick={() => setPicked(undefined)}>Not {ai.name}?</button> : null} You can close this window.
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}

/** THE BLACK LINE PANEL on the page (the hero, the close): its words, the assistants' marks, the line and Copy. */
export function SetupPanel({ title = "Give this to your assistant" }: { title?: string }) {
  return (
    <div className="lp-panel">
      <p className="lp-head">
        <span>{title}</span>
        <span className="lp-marks" aria-hidden="true">
          {ASSISTANTS.slice(0, 5).map((a) => (
            // eslint-disable-next-line @next/next/no-img-element -- a brand mark
            <img key={a.id} src={a.logo} alt="" width={22} height={22} loading="lazy" decoding="async" />
          ))}
        </span>
      </p>
      <div className="lp-line">
        <code><Line /></code>
        <button type="button" data-setup="" className="lp-copy">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></svg>
          Copy
        </button>
      </div>
    </div>
  );
}
