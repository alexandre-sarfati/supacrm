import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { ACTIVITY_PAGE } from "@gtmsync/core/view/activity";
import type { ActivityQuery } from "@gtmsync/core/view/activity";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { ActivityList } from "@/components/activity";
import { BesideSheet, BookKeys, OpenProvider } from "@/components/book/open";
import { PersonSheet } from "@/components/book/person";
import { AppShell, PageHead } from "@/components/shell";
import { besideSheet } from "@/components/ui/sheet";
import { paramsOf } from "@/lib/params";
import { setupLineHere } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: `Activity · ${PRODUCT.title}` };

/** The page's address with this change, the open person kept unless said; a new filter draws the first lines again. */
function at(q: ActivityQuery, p: string | null, patch: Partial<ActivityQuery> & { p?: string | null } = {}): string {
  const v = { ...q, p, ...(Object.keys(patch).every((k) => k === "p" || k === "shown") ? {} : { shown: ACTIVITY_PAGE }), ...patch };
  const out = new URLSearchParams();
  if (v.way) out.set("way", v.way);
  if (v.by) out.set("by", v.by);
  if (v.theirs) out.set("theirs", "1");
  if (v.q) out.set("q", v.q);
  if (v.shown > ACTIVITY_PAGE) out.set("shown", String(v.shown));
  if (v.p) out.set("p", v.p);
  const text = out.toString();
  return text ? `/activity?${text}` : "/activity";
}

/** EVERYTHING THAT LANDED, newest first: the board says where people are, this page what happened. */
export default async function ActivityTab({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await screen("activity", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "activity") return null;
  const { activity: a, person, p, me } = s;
  const to = (key: string | null) => at(a.q, key);
  return (
    <AppShell tab="activity">
      <OpenProvider>
        <BesideSheet open={Boolean(p)} room={besideSheet}>
          <BookKeys open={Boolean(p)} />
          <PageHead title="Activity">
            {a.total > 0 && <span>{a.total === 1 ? "1 line" : `${n(a.total)} lines`}, newest first</span>}
            {a.found !== a.total && <><span aria-hidden="true">·</span><span>{n(a.found)} match</span></>}
          </PageHead>
          <ActivityList a={a} cur={p} open={(key) => to(key)} filter={(patch) => at(a.q, null, patch)} setup={a.total ? "" : await setupLineHere()} />
        </BesideSheet>
        <PersonSheet p={p} person={person} order={[...new Set(a.lines.map((l) => l.key))]} to={to} me={me} />
      </OpenProvider>
    </AppShell>
  );
}
