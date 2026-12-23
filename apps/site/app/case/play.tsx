"use client";

import { useRef, useState } from "react";
import { track } from "@/lib/track";

type Suspect = { name: string; role: string; company: string; lines: string[] };
type Answer = { solved?: boolean; verdict?: string; error?: string };

// "2026-11-14T09:02Z whatsapp replied: words" as its parts.
const LINE = /^2026-(\d\d)-(\d\d)T(\d\d:\d\d)Z (\w+) (\w+): (.*)$/s;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HOW: Record<string, string> = { replied: "from them", sent: "from us", talked: "spoken", missed: "missed" };

function Line({ text }: { text: string }) {
  const m = LINE.exec(text);
  if (!m) return <li>{text}</li>;
  return (
    <li>
      <span className="case-when">{Number(m[2])} {MONTHS[Number(m[1]) - 1]}, {m[3]} · {m[4]} · {HOW[m[5]!] ?? m[5]}</span>
      {m[6]}
    </li>
  );
}

/** The case read by eye, for who has no assistant at hand: the eight people, each with the CRM's lines, and the accusation. */
export function Play({ suspects }: { suspects: Suspect[] }) {
  const [open, setOpen] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set([0]));
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLElement>(null);
  const person = suspects[open]!;
  const show = (i: number) => {
    setOpen(i);
    setSeen(new Set([...seen, i]));
    // On a phone the file is under the list: bring it up. Beside the list, it is already in view.
    if (window.matchMedia("(max-width: 899px)").matches) file.current?.scrollIntoView();
  };
  const accuse = async (form: FormData) => {
    setBusy(true);
    try {
      const res = await fetch("/case/accuse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ who: form.get("who"), proof: form.get("proof") }) });
      const said = (await res.json()) as Answer;
      setAnswer(said);
      track("case_accused", { solved: said.solved ? "yes" : "no", where: "page" });
    } catch {
      setAnswer({ error: "The accusation did not arrive. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="case">
      <ul className="case-people" aria-label="People in the CRM">
        {suspects.map((s, i) => (
          <li key={s.name}>
            <button type="button" aria-pressed={i === open} data-seen={seen.has(i) ? "" : undefined} onClick={() => show(i)}>
              <b>{s.name}</b>
              <span>{s.role}{s.company ? `, ${s.company}` : ""}</span>
            </button>
          </li>
        ))}
      </ul>
      <section ref={file} className="case-file" aria-live="polite" aria-label={person.name}>
        <h3>{person.name}</h3>
        <ol>{person.lines.map((l) => <Line key={l} text={l} />)}</ol>
      </section>
      <form className="case-accuse" onSubmit={(e) => { e.preventDefault(); void accuse(new FormData(e.currentTarget)); }}>
        <h3>Who told Norrgate?</h3>
        <label>I accuse
          <select name="who" required defaultValue="">
            <option value="" disabled>Choose one person</option>
            {suspects.map((s) => <option key={s.name}>{s.name}</option>)}
          </select>
        </label>
        <label>My proof
          <textarea name="proof" required maxLength={2000} rows={3} placeholder="The one thing only they could know" />
        </label>
        <button type="submit" className="cta case-go" disabled={busy}>{busy ? "Asking Tess…" : "Accuse"}</button>
        {answer ? (
          <div role="status" className="case-verdict" data-solved={answer.solved ? "" : undefined}>
            {(answer.verdict ?? answer.error ?? "").split("\n\n").map((p) => <p key={p}>{p}</p>)}
          </div>
        ) : null}
      </form>
    </div>
  );
}
