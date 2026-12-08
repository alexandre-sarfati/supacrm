"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Bell, Bookmark, Check, Download, UserRound, X } from "lucide-react";
import type { PeopleAction, PeopleResult } from "@gtmsync/core/http/people";

type Picked = { on: ReadonlySet<string>; keys: readonly string[]; toggle: (key: string, range: boolean) => void; all: (on: boolean) => void };
const Selection = createContext<Picked>({ on: new Set(), keys: [], toggle: () => {}, all: () => {} });

/** WHO IS SELECTED on the list: kept while the page reads itself again, dropped for whoever left the list. */
export function SelectProvider({ keys, children }: { keys: readonly string[]; children: ReactNode }) {
  const [on, setOn] = useState<ReadonlySet<string>>(new Set());
  const last = useRef<string | null>(null);
  const shown = useMemo(() => new Set(keys), [keys]);
  const kept = useMemo(() => new Set([...on].filter((k) => shown.has(k))), [on, shown]);
  const toggle = useCallback((key: string, range: boolean) => {
    setOn((was) => {
      const next = new Set(was);
      const [a, b] = [last.current ? keys.indexOf(last.current) : -1, keys.indexOf(key)];
      // Shift: everybody between the last one pressed and this one, as this one becomes.
      if (range && a >= 0 && b >= 0) for (const k of keys.slice(Math.min(a, b), Math.max(a, b) + 1)) was.has(key) ? next.delete(k) : next.add(k);
      else if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    last.current = key;
  }, [keys]);
  const all = useCallback((yes: boolean) => setOn(yes ? new Set(keys) : new Set()), [keys]);
  return <Selection.Provider value={{ on: kept, keys, toggle, all }}>{children}</Selection.Provider>;
}

/** A row's box. Shift and a press selects everybody down to it. */
export function RowCheck({ k, name }: { k: string; name: string }) {
  const { on, toggle } = useContext(Selection);
  return <input type="checkbox" className="check" checked={on.has(k)} aria-label={`Select ${name}`} onChange={() => {}} onClick={(e) => toggle(k, e.shiftKey)} />;
}

/** The head's box: everybody shown, or nobody. */
export function AllCheck() {
  const { on, keys, all } = useContext(Selection);
  const box = useRef<HTMLInputElement>(null);
  const some = on.size > 0 && on.size < keys.length;
  useEffect(() => { if (box.current) box.current.indeterminate = some; }, [some]);
  return <input ref={box} type="checkbox" className="check" checked={keys.length > 0 && on.size === keys.length} aria-label="Select everybody shown" onChange={(e) => all(e.target.checked)} />;
}

const day = (plus: number) => { const d = new Date(); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const HOW: [string, string][] = [["email", "Email"], ["call", "Call"], ["linkedin", "LinkedIn"], ["whatsapp", "WhatsApp"]];

type Member = { key: string; name: string };
type Move = { id: string; title: string; says: string };

/**
 * WHAT TO DO WITH THE PEOPLE SELECTED: a bar at the foot of the window. Move them to a stage (one dated line each),
 * set the same reminder on all, hand their reminders to a member, or take them out as a file. A read key's browser
 * selects and exports, and is told why it changes nothing.
 */
export function BulkBar({ act, members, moves, me, csv }: { act: (a: PeopleAction) => Promise<PeopleResult>; members: Member[]; moves: Move[]; /** The member looking; null on a read key. */ me: string | null; /** The file's address for this list; the selection is added to it. */ csv: string }) {
  const { on, all } = useContext(Selection);
  const [open, setOpen] = useState<"move" | "remind" | "assign" | null>(null);
  const [said, setSaid] = useState<PeopleResult | null>(null);
  const [busy, start] = useTransition();
  const keys = [...on];
  const count = keys.length;
  useEffect(() => { if (!count) setOpen(null); }, [count]);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(null), 7000);
    return () => window.clearTimeout(t);
  }, [said]);
  useEffect(() => {
    if (!count && !open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); if (open) setOpen(null); else all(false); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [count, open, all]);
  const run = (a: PeopleAction) => start(async () => {
    const res = await act(a);
    setSaid(res);
    if (res.ok) { setOpen(null); all(false); }
  });
  if (!count && !said) return null;
  const locked = !me;
  const tab = (id: NonNullable<typeof open>, Icon: typeof Bell, label: string) => (
    <button type="button" aria-expanded={open === id} disabled={locked} title={locked ? "You\u2019re on a read key. Sign in as yourself to change anything." : undefined} onClick={() => { setSaid(null); setOpen(open === id ? null : id); }}><Icon aria-hidden="true" />{label}</button>
  );
  return (
    <div className="bulk" role="region" aria-label="Selected people">
      {open && count > 0 && (
        <div className="bulk-pop animate-rise">
          {open === "move" && (
            <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run({ do: "move", keys, to: String(f.get("to")), channel: String(f.get("channel")) }); }}>
              <p className="bulk-title">Move {count === 1 ? "1 person" : `${count} people`} to</p>
              <div className="bulk-choices" role="radiogroup" aria-label="Stage">
                {moves.map((m, i) => (
                  <label key={m.id}><input type="radio" name="to" value={m.id} defaultChecked={i === 0} required /><span><b>{m.title}</b><i>{m.says}</i></span></label>
                ))}
              </div>
              <label className="bulk-field">Where it happened<select name="channel" defaultValue="email">{[...HOW, ["meeting", "In a meeting"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
              <p className="bulk-fine">A stage follows from what happened: this writes one line on each person, dated now and signed by you.</p>
              <button className="bulk-go" disabled={busy}>{busy ? "Writing\u2026" : "Move"}</button>
            </form>
          )}
          {open === "remind" && (
            <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run({ do: "remind", keys, channel: String(f.get("channel")), due: String(f.get("due")), what: String(f.get("what")), owner: String(f.get("owner") ?? "") || null }); }}>
              <p className="bulk-title">Remind me about {count === 1 ? "1 person" : `${count} people`}</p>
              <label className="bulk-field">What to do<input name="what" required maxLength={300} autoFocus autoComplete="off" placeholder="Follow up on the pilot plan" /></label>
              <div className="bulk-two">
                <label className="bulk-field">Due<input name="due" type="date" required defaultValue={day(1)} min={day(0)} /></label>
                <label className="bulk-field">How<select name="channel" defaultValue="email">{HOW.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
              </div>
              {members.length > 1 && <label className="bulk-field">Whose<select name="owner" defaultValue={me ?? ""}>{members.map((m) => <option key={m.key} value={m.key}>{m.key === me ? `Me (${m.name})` : m.name}</option>)}</select></label>}
              <p className="bulk-fine">It replaces the reminder each of them has.</p>
              <button className="bulk-go" disabled={busy}>{busy ? "Writing\u2026" : "Set the reminder"}</button>
            </form>
          )}
          {open === "assign" && (
            <div>
              <p className="bulk-title">Hand {count === 1 ? "1 person" : `${count} people`} to</p>
              <div className="bulk-list">
                {members.map((m) => <button key={m.key} type="button" disabled={busy} onClick={() => run({ do: "assign", keys, owner: m.key })}><UserRound aria-hidden="true" />{m.key === me ? `Me (${m.name})` : m.name}</button>)}
              </div>
              <p className="bulk-fine">Their reminders become that member&rsquo;s. Somebody with no reminder is left as is.</p>
            </div>
          )}
        </div>
      )}
      {said && <p role="status" className="bulk-said" data-bad={said.ok ? undefined : ""}>{said.ok ? <Check aria-hidden="true" /> : null}{said.ok ? said.said : said.message}</p>}
      {count > 0 && (
        <div className="bulk-bar">
          <span className="bulk-count"><b>{count}</b> selected</span>
          {tab("move", ArrowRight, "Move stage")}
          {tab("remind", Bell, "Set reminder")}
          {tab("assign", UserRound, "Assign")}
          <a href={`${csv}${csv.includes("?") ? "&" : "?"}keys=${encodeURIComponent(keys.join(","))}`} download><Download aria-hidden="true" />Export</a>
          <button type="button" className="bulk-x" onClick={() => all(false)} aria-label="Clear the selection"><X aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}

type View = { name: string; href: string };
const KEPT = "people-views";

/** FILTERS KEPT UNDER A NAME, in this browser: the list's address (its filters and its order), one press away. */
export function SavedViews({ here, filtered }: { /** This list's address, the open person left out. */ here: string; /** Something narrows or orders the list: there is a view to save. */ filtered: boolean }) {
  const [views, setViews] = useState<View[]>([]);
  const [naming, setNaming] = useState(false);
  useEffect(() => { try { setViews(JSON.parse(localStorage.getItem(KEPT) ?? "[]") as View[]); } catch { /* a private window keeps none */ } }, []);
  const keep = (next: View[]) => { setViews(next); try { localStorage.setItem(KEPT, JSON.stringify(next)); } catch { /* kept for this page only */ } };
  const saved = views.some((v) => v.href === here);
  if (!views.length && !filtered) return null;
  return (
    <div className="views" aria-label="Saved filters">
      {views.map((v) => (
        <span key={v.href} className="view" data-on={v.href === here ? "" : undefined}>
          <Link href={v.href} scroll={false}><Bookmark aria-hidden="true" />{v.name}</Link>
          <button type="button" aria-label={`Forget the filter ${v.name}`} onClick={() => keep(views.filter((x) => x.href !== v.href))}><X aria-hidden="true" /></button>
        </span>
      ))}
      {filtered && !saved && (naming ? (
        <form className="view-new" onSubmit={(e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("name") ?? "").trim(); if (name) keep([...views.filter((v) => v.name !== name), { name, href: here }]); setNaming(false); }}>
          <input name="name" required maxLength={30} autoFocus autoComplete="off" placeholder="Name this filter" aria-label="Name this filter" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setNaming(false); } }} />
          <button>Save</button>
        </form>
      ) : (
        <button type="button" className="view-add" onClick={() => setNaming(true)}><Bookmark aria-hidden="true" />Save this filter</button>
      ))}
    </div>
  );
}

/** TWO ROWS WITH ONE NAME, settled in one press: the same person (the rows are joined), or two people (never asked again). */
export function SamePerson({ act, k, other, locked }: { act: (a: PeopleAction) => Promise<PeopleResult>; k: string; other: string; /** A read key's browser changes nothing. */ locked: boolean }) {
  const [busy, start] = useTransition();
  const [said, setSaid] = useState<PeopleResult | null>(null);
  const run = (apart: boolean) => start(async () => setSaid(await act({ do: "same", key: k, other, apart })));
  if (said) return <span role="status" className="same-said" data-bad={said.ok ? undefined : ""}>{said.ok ? said.said : said.message}</span>;
  return (
    <span className="same">
      <button type="button" disabled={busy || locked} title={locked ? "You\u2019re on a read key. Sign in as yourself to change anything." : "Join the two rows: everything the second holds moves to this one"} onClick={() => run(false)}>Same person</button>
      <button type="button" disabled={busy || locked} data-quiet="" title={locked ? undefined : "They are two people: the book never asks about this pair again"} onClick={() => run(true)}>Two people</button>
    </span>
  );
}
