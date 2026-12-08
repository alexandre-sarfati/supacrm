import Link from "next/link";
import { cookies } from "next/headers";
import { Activity, Eye, KanbanSquare, LifeBuoy, Settings, Users, Waypoints } from "lucide-react";
import { embeddedSession, readOnlySession } from "@gtmsync/core/http/settings";
import { Badge } from "./ui/badge";
import { Logo } from "./ui/logo";
import { Ask, Live, ThemeToggle } from "./command";

const TABS = [
  { id: "pipeline", title: "Pipeline", icon: KanbanSquare, keys: "G then P" },
  { id: "people", title: "People", icon: Users, keys: "G then E" },
  { id: "activity", title: "Activity", icon: Activity, keys: "G then A" },
  { id: "support", title: "Support", icon: LifeBuoy, keys: "G then S" },
  { id: "channels", title: "Channels", icon: Waypoints, keys: "G then C" },
] as const;

/**
 * The shell: one bar on top (the tabs, the box that asks, settings), so a board has the whole width; on a phone the
 * tabs are a bar at the foot, under the thumb.
 */
export async function AppShell({ tab, children }: { tab: (typeof TABS)[number]["id"] | "settings"; children: React.ReactNode }) {
  const here = tab === "settings";
  const cookie = (await cookies()).toString();
  const readOnly = readOnlySession(cookie) && (
    <Badge tone="neutral" title="You are looking with a read key. Sign in as yourself to change anything.">
      <Eye aria-hidden="true" /> <span className="max-sm:sr-only">Read-only</span>
    </Badge>
  );
  return (
    <div className="app">
      <a href="#page" className="skip">Skip to the page</a>
      <header className="topbar">
        {!embeddedSession(cookie) && <Link href="/pipeline" aria-label="Home" className="topbar-logo"><Logo /></Link>}
        <nav aria-label="Tabs" className="topnav">
          {TABS.map((t) => (
            <Link key={t.id} href={`/${t.id}`} aria-current={t.id === tab ? "page" : undefined} title={t.keys}>
              <t.icon aria-hidden="true" /> {t.title}
            </Link>
          ))}
        </nav>
        <Ask />
        {readOnly}
        <Live />
        <ThemeToggle />
        <Link href="/settings" aria-label="Settings" title="Settings (G then T)" aria-current={here ? "page" : undefined} className="topbar-icon"><Settings aria-hidden="true" /></Link>
      </header>
      <div id="page" className="page">{children}</div>
      <nav aria-label="Tabs" className="tabbar">
        {TABS.map((t) => (
          <Link key={t.id} href={`/${t.id}`} aria-current={t.id === tab ? "page" : undefined}>
            <t.icon aria-hidden="true" /> {t.title}
          </Link>
        ))}
      </nav>
    </div>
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

/** Nothing to show: an icon in a soft circle and a sentence. */
export function Empty({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-[var(--page-x)] py-[var(--s-8)] text-center">
      <span aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-wash text-ink-2"><Icon className="size-4.5" /></span>
      <p className="mt-[var(--s-4)] text-[16px] leading-6 font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 max-w-md text-[14px] leading-[21px] text-ink-2">{children}</p>}
    </div>
  );
}
