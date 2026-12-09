"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Check } from "lucide-react";
import type { PeopleAction, PeopleResult } from "@gtmsync/core/http/people";
import type { MoveChoice } from "@/lib/moves";
import { cn } from "@/lib/utils";
import { buttonVariants } from "../ui/button";

type Act = (a: PeopleAction) => Promise<PeopleResult>;
const WHERE: [string, string][] = [["email", "Email"], ["call", "Call"], ["linkedin", "LinkedIn"], ["whatsapp", "WhatsApp"], ["meeting", "In a meeting"]];

/** MOVE TO A STAGE: the stage, where it happened, one line each, dated now and signed by the member. */
export function MoveForm({ who, moves, to, busy, onMove }: { who: string; moves: MoveChoice[]; /** The stage picked first. */ to?: string; busy: boolean; onMove: (to: string, channel: string) => void }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onMove(String(f.get("to")), String(f.get("channel"))); }}>
      <p className="bulk-title">Move {who} to</p>
      <div className="bulk-choices" role="radiogroup" aria-label="Stage">
        {moves.map((m, i) => (
          <label key={m.id}><input type="radio" name="to" value={m.id} defaultChecked={to ? m.id === to : i === 0} required /><span><b>{m.title}</b><i>{m.says}</i></span></label>
        ))}
      </div>
      <label className="bulk-field">Where it happened<select name="channel" defaultValue="email">{WHERE.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <p className="bulk-fine">A stage follows from what happened: each move is one line, dated now and signed by you.</p>
      <button className="bulk-go" disabled={busy} autoFocus>{busy ? "Writing\u2026" : "Move"}</button>
    </form>
  );
}

/** Esc and a press outside close what `open` holds; the keyboard's place goes back to `back` once it is gone. */
function useDismiss(open: boolean, close: () => void, back: () => HTMLElement | null | undefined) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    // A pointer, not a mouse: the mouse events a phone makes up after a long press would close what it opened.
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); close(); } };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", key, true);
      requestAnimationFrame(() => { if (document.activeElement === document.body) back()?.focus(); });
    };
  }, [open, close, back]);
  return box;
}

/** M, typed outside a field and with no modifier: the key that opens Move. */
const isMoveKey = (e: KeyboardEvent) => e.key === "m" && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable));

/** What a move answered, for a few seconds. */
function Said({ said }: { said: PeopleResult }) {
  return <p role="status" className="bulk-said" data-bad={said.ok ? undefined : ""}>{said.ok && <Check aria-hidden="true" />}{said.ok ? said.said : said.message}</p>;
}

/** The panel's Move: one press, the next stage already picked. */
export function MovePerson({ act, k, first, moves, to }: { act: Act; k: string; /** Their first name. */ first: string; moves: MoveChoice[]; to?: string }) {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState<PeopleResult | null>(null);
  const [busy, start] = useTransition();
  const button = useRef<HTMLButtonElement>(null);
  const box = useDismiss(open, () => setOpen(false), () => button.current);
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(null), 5000); return () => window.clearTimeout(t); }, [said]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (isMoveKey(e)) { e.preventDefault(); setSaid(null); setOpen(true); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const run = (stage: string, channel: string) => start(async () => { const res = await act({ do: "move", keys: [k], to: stage, channel }); setSaid(res); if (res.ok) setOpen(false); });
  return (
    // The popover hangs from the panel's top bar, its right edge on the panel's, whatever the width.
    <div ref={box}>
      <button ref={button} type="button" data-move-person="" aria-keyshortcuts="M" aria-haspopup="dialog" aria-expanded={open} onClick={() => { setSaid(null); setOpen(!open); }} className={cn(buttonVariants({ variant: "ghost", size: "md" }), "text-ink-2")}>
        <ArrowRight aria-hidden="true" />Move
      </button>
      {open && <div role="dialog" aria-label={`Move ${first}`} className="bulk-pop animate-rise absolute top-11 right-3 z-30"><MoveForm who={first} moves={moves} to={to} busy={busy} onMove={run} /></div>}
      {said && <div className="absolute top-11 right-3 z-30 w-max max-w-[min(340px,calc(100vw-24px))]"><Said said={said} /></div>}
    </div>
  );
}

/**
 * A CARD DROPPED ON A STAGE, OR HELD: the list's own move. On the board a mouse drags a card onto a stage (one only
 * the book places somebody in, New or a trial, takes no drop); a finger held on a card or a row, or M on the one
 * focused, opens the same form with the stage after its own picked (`data-next`).
 */
export function QuickMove({ act, moves, root }: { act: Act; moves: MoveChoice[]; /** The list it reads: `.board`, `.ppl`. */ root: string }) {
  const [drop, setDrop] = useState<{ k: string; name: string; to: string } | null>(null);
  const [said, setSaid] = useState<PeopleResult | null>(null);
  const [busy, start] = useTransition();
  // The card or row it was asked from, for the keyboard to come back to.
  const opener = useRef<HTMLAnchorElement | null>(null);
  const box = useDismiss(Boolean(drop), () => setDrop(null), () => opener.current);
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(null), 5000); return () => window.clearTimeout(t); }, [said]);
  useEffect(() => {
    const board = document.querySelector<HTMLElement>(root);
    if (!board) return;
    // The person a card or a row opens (its `?p=`), their name, and the stage after theirs.
    const personOf = (el: EventTarget | null) => {
      const row = (el as Element | null)?.closest?.(".deal, .end-row, .lane-row, .ppl-item");
      const a = row instanceof HTMLAnchorElement ? row : row?.querySelector<HTMLAnchorElement>("a.ppl-row");
      const k = a ? new URL(a.href).searchParams.get("p") : null;
      if (!row || !a || !k) return null;
      const name = (a.matches(".ppl-row") ? a : a.querySelector(".deal-name, b, .truncate"))?.textContent ?? "this person";
      return { a: row, link: a, k, name, next: row.closest<HTMLElement>("[data-next]")?.dataset.next ?? "" };
    };
    const ask = (p: NonNullable<ReturnType<typeof personOf>>) => { opener.current = p.link; setSaid(null); setDrop({ k: p.k, name: p.name, to: p.next }); };
    let dragged: { k: string; name: string; from: Element | null } | null = null;
    let over: Element | null = null;
    const lit = (el: Element | null) => { over?.classList.remove("is-drop"); over = el; el?.classList.add("is-drop"); };
    const target = (e: DragEvent) => {
      const stage = (e.target as Element).closest?.("[data-move]");
      return dragged && stage && stage !== dragged.from ? stage : null;
    };
    const onStart = (e: DragEvent) => {
      const p = personOf(e.target);
      if (!p) return;
      dragged = { k: p.k, name: p.name, from: p.a.closest("[data-move], .stage") };
      e.dataTransfer?.setData("text/plain", p.k);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
      board.classList.add("is-dragging");
    };
    const onOver = (e: DragEvent) => { const t = target(e); if (t) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "move"; } lit(t); };
    const onDrop = (e: DragEvent) => {
      const t = target(e);
      if (!t || !dragged) return;
      e.preventDefault();
      setSaid(null);
      setDrop({ k: dragged.k, name: dragged.name, to: (t as HTMLElement).dataset.move! });
    };
    const onEnd = () => { dragged = null; lit(null); board.classList.remove("is-dragging"); };
    // A finger held still on a card for half a second; a scroll or a lift before that is a scroll or a tap.
    let hold = 0;
    let from: { x: number; y: number } | null = null;
    let held = false;
    const onDown = (e: PointerEvent) => {
      // A box or a button under the finger is pressed, not held.
      const p = e.pointerType === "touch" && !(e.target as Element).closest?.("input, label, button") ? personOf(e.target) : null;
      if (!p) return;
      from = { x: e.clientX, y: e.clientY };
      hold = window.setTimeout(() => {
        held = true;
        navigator.vibrate?.(10);
        ask(p);
      }, 500);
    };
    const onLift = () => { window.clearTimeout(hold); from = null; };
    const onSlide = (e: PointerEvent) => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) onLift(); };
    // The press that opened the form opens nobody, and no menu of the link's.
    const onClick = (e: Event) => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } };
    const onMenu = (e: Event) => { if (from || held) e.preventDefault(); };
    // M on a focused card or row; with a person open, their panel's Move takes it.
    const onKey = (e: KeyboardEvent) => {
      const p = isMoveKey(e) && !document.querySelector("[data-move-person]") ? personOf(document.activeElement) : null;
      if (p && board.contains(p.a)) { e.preventDefault(); ask(p); }
    };
    window.addEventListener("keydown", onKey);
    const on: [string, EventListener, boolean?][] = [["dragstart", onStart as EventListener], ["dragover", onOver as EventListener], ["drop", onDrop as EventListener], ["dragend", onEnd], ["pointerdown", onDown as EventListener], ["pointermove", onSlide as EventListener], ["pointerup", onLift], ["pointercancel", onLift], ["click", onClick, true], ["contextmenu", onMenu]];
    for (const [type, f, capture] of on) board.addEventListener(type, f, capture);
    return () => { window.clearTimeout(hold); window.removeEventListener("keydown", onKey); for (const [type, f, capture] of on) board.removeEventListener(type, f, capture); };
  }, [root]);
  const run = (to: string, channel: string) => start(async () => { const res = await act({ do: "move", keys: [drop!.k], to, channel }); setSaid(res); if (res.ok) setDrop(null); });
  if (!drop && !said) return null;
  return (
    <div className="bulk" role="region" aria-label="Move">
      {drop && <div ref={box} role="dialog" aria-label={`Move ${drop.name}`} className="bulk-pop animate-rise"><MoveForm who={drop.name.split(" ")[0]!} moves={moves} to={drop.to || undefined} busy={busy} onMove={run} /></div>}
      {said && <Said said={said} />}
    </div>
  );
}
