/** WORKING THROUGH A LIST: one person at a time, the whole page theirs, in the order and under the filters of the list. */
import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { draftToCopy, emailGate, listsHref } from "@gtmsync/core/view/lists";
import type { ListsQuery, OpenList } from "@gtmsync/core/view/lists";
import { n } from "@gtmsync/core/view/words";
import { CopyButton } from "../copy";
import { buttonVariants } from "../ui/button";
import { Contact } from "./contact";
import { OpenLink, PanelKeys, TopOn } from "./open";

export function Work({ q, open, chosen, busy, now, timezone }: { q: ListsQuery; open: OpenList; /** The tab and filters worked through, in words. */ chosen: string[]; /** A panel is open over the page: it has the keys. */ busy: boolean; now: Date; timezone: string }) {
  const sheet = open.sheet;
  const m = sheet?.member;
  const reply = draftToCopy(m?.data.draft, m?.data.hold);
  // Their written email, only when the address is proven theirs.
  const email = m && emailGate(m.data) === "safe" ? m.data : null;
  const position = sheet?.position;
  const back = listsHref(q, { work: false, row: null, page: position ? q.page : 1 });
  const prev = position?.prev ? listsHref(q, position.prev) : null;
  const next = position?.next ? listsHref(q, position.next) : null;
  const step = (href: string | null, label: string, children: React.ReactNode, variant: "outline" | "default") =>
    href
      ? <OpenLink href={href} className={buttonVariants({ variant, size: "sm" })} label={label}>{children}</OpenLink>
      : <span aria-hidden="true" className={`${buttonVariants({ variant, size: "sm" })} opacity-40`}>{children}</span>;
  return (
    <div className="wk">
      {!busy && <PanelKeys close={back} prev={prev} next={next} />}
      <div className="wk-top">
        <header className="wk-head">
          <Link href={back} className="wk-back" aria-label="Close, back to the list (Esc)"><X aria-hidden="true" /><span>Close</span></Link>
          <p>
            <b>{position ? `${n(position.at)} of ${n(position.total)}` : `${n(open.found)} to go through`}</b>
            <span>{[open.line.name, ...chosen].join(" · ")}</span>
          </p>
          <nav aria-label="Move between people">
            {step(prev, "Previous (← or k)", <><ChevronLeft aria-hidden="true" /><span>Previous</span></>, "outline")}
            {step(next, "Next (→ or j)", <><span>Next</span><ChevronRight aria-hidden="true" /></>, "default")}
          </nav>
        </header>
        {m && (email || reply || m.data.opening || m.data.li_note || m.linkedin) && (
          <div className="wk-actions" key={m.id}>
            {email?.email_subject && <CopyButton text={String(email.email_subject)} label="Copy subject" variant="outline" size="sm" />}
            {email && <CopyButton text={String(email.email_text)} label="Copy email" variant="outline" size="sm" />}
            {reply && <CopyButton text={reply} label="Copy reply" variant="outline" size="sm" />}
            {m.data.opening && <CopyButton text={String(m.data.opening)} label="Copy first line" variant="outline" size="sm" />}
            {m.data.li_note && <CopyButton text={String(m.data.li_note)} label="Copy invitation note" variant="outline" size="sm" />}
            {m.linkedin && <a className={buttonVariants({ variant: "outline", size: "sm" })} href={`https://www.linkedin.com/in/${m.linkedin}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />Open LinkedIn</a>}
          </div>
        )}
      </div>
      {sheet && m ? (
        <>
          <TopOn id={m.id} />
          <Contact q={q} open={open} sheet={sheet} now={now} timezone={timezone} />
          <p className="wk-keys"><span className="ct-keys"><kbd>j</kbd><kbd>k</kbd> next and previous, <kbd>Esc</kbd> to close</span></p>
        </>
      ) : <p className="wk-empty">Nobody to go through under these filters.</p>}
    </div>
  );
}
