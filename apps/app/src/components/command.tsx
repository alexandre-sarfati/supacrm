"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Activity, Bell, Copy, KanbanSquare, LifeBuoy, Moon, MoveRight, Settings, Sparkles, Sun, Users, Waypoints, Wrench, type LucideIcon } from "lucide-react";
import type { BookRow, BookView } from "@gtmsync/core/view/book";
import { Ringed } from "./ring";

/** Where a letter after G goes. */
const GO: Record<string, string> = { p: "/pipeline", e: "/people", a: "/activity", s: "/support", c: "/channels", t: "/settings" };
const PAGES: { title: string; href: string; icon: LucideIcon; keys?: string }[] = [
  { title: "Pipeline", href: "/pipeline", icon: KanbanSquare, keys: "G P" },
  { title: "People", href: "/people", icon: Users, keys: "G E" },
  { title: "Activity", href: "/activity", icon: Activity, keys: "G A" },
  { title: "Support", href: "/support", icon: LifeBuoy, keys: "G S" },
  { title: "Channels", href: "/channels", icon: Waypoints, keys: "G C" },
  { title: "Settings", href: "/settings", icon: Settings, keys: "G T" },
  { title: "Reminders missing", href: "/pipeline?next=missing", icon: Bell },
  { title: "Moved this week", href: "/pipeline?moved=1", icon: MoveRight },
  { title: "To repair", href: "/pipeline?repair=1", icon: Wrench },
  { title: "What they said, newest first", href: "/activity?theirs=1", icon: Activity },
];
const KEYS: [string, string][] = [
  ["⌘ K", "Ask about anyone, find a name, go anywhere"],
  ["/", "Search this page"],
  ["J  K", "Next and previous person"],
  ["H  L", "Previous and next stage on the board"],
  ["Enter", "Open the person"],
  ["←  →", "Previous and next person, in the panel"],
  ["Esc", "Close the panel or this box"],
  ["G then P E A S C T", "Pipeline, People, Activity, Support, Channels, Settings"],
  ["?", "These keys"],
];
/** The tabs a person opens beside: anywhere else, they open on the list of everyone. */
const BESIDE = ["/pipeline", "/people", "/activity", "/support"];

const typing = (target: EventTarget | null) => target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);

type Item = { id: string; group: string; run: () => void; draw: React.ReactNode; keys?: string };

/**
 * THE BOX THAT ASKS (⌘K). A name finds a person; a question is the sentence to give your AI, copied in one press
 * (the product's promise: you don't open a CRM, you ask); a page's name goes there. Also the keys nobody has to learn:
 * G then a letter, and ? for the list.
 */
export function Ask() {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [book, setBook] = useState<BookRow[] | null>(null);
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const show = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setQ("");
    setAt(0);
    setCopied(false);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    setHelp(false);
    opener.current?.focus?.();
  }, []);

  // The people, read once the box first opens: a name is matched here, with no wait per letter.
  useEffect(() => {
    if (!open || book) return;
    let live = true;
    fetch("/view/people", { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? (r.json() as Promise<BookView>) : null))
      .then((v) => live && setBook(v?.rows ?? []))
      .catch(() => live && setBook([]));
    return () => { live = false; };
  }, [open, book]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  useEffect(() => {
    let g = 0;
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) close(); else show();
        return;
      }
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing(event.target) || open) return;
      if (help) { if (event.key === "Escape" || event.key === "?") { event.preventDefault(); setHelp(false); } return; }
      if (event.key === "?") { event.preventDefault(); setHelp(true); return; }
      const now = Date.now();
      if (event.key === "g") { g = now; return; }
      const to = now - g < 1200 ? GO[event.key] : undefined;
      g = 0;
      if (to) { event.preventDefault(); event.stopImmediatePropagation(); router.push(to); }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, help, close, show, router]);

  const items = useMemo((): Item[] => {
    const words = q.trim().toLowerCase();
    const beside = BESIDE.includes(path) ? path : "/people";
    const go = (href: string) => () => { close(); router.push(href); };
    const people = (book ?? []).filter((r) => !words || `${r.name} ${r.sub ?? ""}`.toLowerCase().includes(words) || words.split(/\s+/).some((w) => w.length > 2 && r.name.toLowerCase().split(/\s+/).some((part) => part.startsWith(w)))).slice(0, words ? 6 : 5);
    const first = people[0]?.name.split(" ")[0];
    // A question (several words, or a question mark) is asked as typed; a name alone asks for that person's brief.
    const question = words && (/\?$/.test(words) || words.split(/\s+/).length > 2) ? q.trim() : first && words ? `Brief me on ${people[0]!.name}: what did ${first} say last, and what is my reminder?` : "Who is waiting on me today?";
    const out: Item[] = people.map((r) => ({
      id: `p:${r.key}`,
      group: "People",
      run: go(`${beside}?p=${encodeURIComponent(r.key)}`),
      draw: <><Ringed name={r.name} ways={r.ways} size={22} src={r.avatar} /><b>{r.name}</b><span className="truncate text-ink-3">{r.sub}</span>{r.last && <span className="ml-auto hidden max-w-[40%] truncate text-ink-3 sm:block">{r.last.quoted ? r.last.quote : r.last.act}</span>}</>,
    }));
    out.push({
      id: "ask",
      group: "Ask your AI",
      run: () => { void navigator.clipboard.writeText(question).then(() => setCopied(true)); },
      draw: <><Copy aria-hidden="true" /><span className="min-w-0 flex-1 truncate">&ldquo;{question}&rdquo;</span><span className="text-ink-3">{copied ? "Copied: paste it to your AI" : "Copy"}</span></>,
    });
    for (const p of PAGES.filter((p) => !words || p.title.toLowerCase().includes(words))) out.push({ id: p.href, group: "Go to", run: go(p.href), keys: p.keys, draw: <><p.icon aria-hidden="true" /><span>{p.title}</span></> });
    return out;
  }, [q, book, path, router, close, copied]);
  const on = Math.min(at, items.length - 1);

  function onInputKey(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setAt((on + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      items[on]?.run();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  return (
    <>
      <button type="button" className="ask" onClick={show} aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K">
        <Sparkles aria-hidden="true" />
        <span>Ask about anyone, or find a name</span>
        <kbd aria-hidden="true">⌘K</kbd>
      </button>
      {open && (
        <div className="pal-back" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div role="dialog" aria-modal="true" aria-label="Ask about anyone" className="pal">
            <div className="pal-in">
              <Sparkles aria-hidden="true" />
              <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); setCopied(false); }} onKeyDown={onInputKey} placeholder="A name, a page, or a question for your AI" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-activedescendant={items[on] ? `pal-${on}` : undefined} aria-label="Ask about anyone, or find a name" autoComplete="off" spellCheck={false} />
              <kbd>Esc</kbd>
            </div>
            <ul id="pal-list" role="listbox" aria-label="Results" className="pal-list thin-scroll">
              {items.map((it, i) => (
                <li key={it.id} role="presentation">
                  {(i === 0 || items[i - 1]!.group !== it.group) && <p className="pal-group">{it.group}{it.group === "People" && !book ? " · reading…" : ""}</p>}
                  <div id={`pal-${i}`} role="option" aria-selected={i === on} className="pal-row" onMouseMove={() => i !== on && setAt(i)} onClick={it.run}>
                    {it.draw}
                    {it.keys && <kbd className="ml-auto">{it.keys}</kbd>}
                  </div>
                </li>
              ))}
            </ul>
            <p className="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span className="ml-auto max-sm:hidden"><kbd>?</kbd> every key</span></p>
          </div>
        </div>
      )}
      {help && (
        <div className="pal-back" onMouseDown={(e) => e.target === e.currentTarget && setHelp(false)}>
          <div role="dialog" aria-modal="true" aria-label="Keys" className="pal">
            <p className="pal-in font-semibold">Keys<button type="button" className="ml-auto" onClick={() => setHelp(false)} autoFocus><kbd>Esc</kbd><span className="sr-only">Close</span></button></p>
            <dl className="pal-keys">
              {KEYS.map(([k, what]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{what}</dd></div>)}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}

/** Light or dark: the reader's choice, kept in this browser; before any choice, their system's. */
export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  function flip() {
    const next = !(document.documentElement.dataset.theme === "dark");
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* a private window keeps it for this page only */ }
    setDark(next);
  }
  return (
    <button type="button" className="topbar-icon" onClick={flip} aria-label={dark ? "Switch to light" : "Switch to dark"} title={dark ? "Light" : "Dark"}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
  );
}

/** How often an open page reads the book again. */
const LIVE_MS = 30_000;

/** The page stays true while it is open: it is read again every half minute a reader is looking at it, and on their return. */
export function Live() {
  const router = useRouter();
  useEffect(() => {
    const read = () => { if (document.visibilityState === "visible" && !typing(document.activeElement)) router.refresh(); };
    const timer = window.setInterval(read, LIVE_MS);
    document.addEventListener("visibilitychange", read);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [router]);
  return <span className="live" title="This page reads your book again every 30 seconds"><i aria-hidden="true" />Live</span>;
}
