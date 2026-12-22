import Link from "next/link";
import { cookies } from "next/headers";
import { Activity, Eye, KanbanSquare, LifeBuoy, Settings, Sunrise, Users, Waypoints } from "lucide-react";
import { count } from "@gtmsync/core/view/words";
import { embeddedSession, readOnlySession } from "@gtmsync/core/http/settings";
import { Badge } from "./ui/badge";
import { Logo } from "./ui/logo";
import { Ask, Live, ThemeToggle } from "./command";
import { CopyLine } from "./settings/copy-line";

const TABS = [
  { id: "today", title: "Today", icon: Sunrise, keys: "G then D" },
  { id: "pipeline", title: "Pipeline", icon: KanbanSquare, keys: "G then P" },
  { id: "people", title: "People", icon: Users, keys: "G then E" },
  { id: "activity", title: "Activity", icon: Activity, keys: "G then A" },
  { id: "support", title: "Support", icon: LifeBuoy, keys: "G then S" },
  { id: "channels", title: "Channels", icon: Waypoints, keys: "G then C" },
] as const;

/**
 * The shell: one bar on top (the tabs, the box that asks, settings), so a board has the whole width. The tabs are one
 * nav: named in the bar from 900px, icons alone from 640px, a bar at the foot under the thumb on a phone (globals.css).
 * Keyboard order: skip link, home, tabs, ask, theme, settings, then the page.
 * `tab` is the page's own tab, lit in the bar; null for a page outside them (the welcome).
 */
export async function AppShell({ tab, children }: { tab: (typeof TABS)[number]["id"] | "settings" | null; children: React.ReactNode }) {
  const here = tab === "settings";
  const cookie = (await cookies()).toString();
  const readOnly = readOnlySession(cookie) && (
    <Badge tone="neutral" title="You are looking with a read key. Sign in as yourself to change anything.">
      <Eye aria-hidden="true" /> <span className="max-sm:sr-only">Read-only</span>
    </Badge>
  );
  return (
    <>
      <a href="#page" className="skip">Skip to the page</a>
      <header className="topbar">
        {!embeddedSession(cookie) && <Link href="/today" aria-label="Home" className="topbar-logo"><Logo /></Link>}
        <nav aria-label="Tabs" className="topnav">
          {TABS.map((t) => (
            <Link key={t.id} href={`/${t.id}`} aria-current={t.id === tab ? "page" : undefined} title={`${t.title} (${t.keys})`}>
              <t.icon aria-hidden="true" /><span>{t.title}</span>
            </Link>
          ))}
        </nav>
        <Ask />
        {readOnly}
        <Live />
        <ThemeToggle />
        <Link href="/settings" aria-label="Settings" title="Settings (G then T)" aria-current={here ? "page" : undefined} className="topbar-icon"><Settings aria-hidden="true" /></Link>
      </header>
      <main id="page" tabIndex={-1} className="page">{children}</main>
    </>
  );
}

/** A page's title: one line in the interface's own face, the count and the facts beside it. A product page, not a landing. */
export function PageHead({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="pagehead">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

/**
 * NOTHING TO SHOW, the one empty state of every page: an icon in a soft circle, what the page will hold or why it is
 * empty, and at most one thing to do under it (`action`).
 */
export function Empty({ icon: Icon, title, children, action }: { icon: React.ComponentType<{ className?: string }>; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <span aria-hidden="true"><Icon /></span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action && <div className="empty-do">{action}</div>}
    </div>
  );
}

/**
 * A FIRST RUN: the page of a workspace with nobody in it yet. The same empty state; its one thing to do is the line
 * to paste in your assistant, or another CRM's file.
 */
export function FirstRun({ icon, title, setup, held = 0, children }: { icon: React.ComponentType<{ className?: string }>; title: string; /** The line to paste. */ setup: string; /** People already in the book (a list imported, nothing said yet): the page says where they are instead of offering the import again. */ held?: number; children: React.ReactNode }) {
  return (
    <Empty icon={icon} title={title} action={
      <>
        <CopyLine ink text={setup} label="The setup line" />
        <p>Start here: paste it in Claude, ChatGPT or the assistant you use, and press Allow. Then tell it who you talked to today. {held > 0 ? <>Your {count(held, "person is", "people are")} in <Link className="link" href="/people">People</Link>, waiting for a first line.</> : <>Have a list already? <Link className="link" href="/channels#import">Import it</Link>: LinkedIn connections, your contacts, or another CRM’s export.</>}</p>
      </>
    }>{children}</Empty>
  );
}
