import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { Lists } from "@/components/book/list-strip";
import { WithPerson } from "@/components/book/person";
import { AppShell, PageHead } from "@/components/shell";
import { Today } from "@/components/today";
import { Segment, Segments } from "@/components/ui/segment";
import { paramsOf } from "@/lib/params";
import { setupLineHere } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: `Today · ${PRODUCT.title}` };

export default async function TodayTab({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await screen("today", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "today") return null;
  const { today, lists, person, p, me, owner } = s;
  const to = (key: string | null) => {
    const q = new URLSearchParams();
    if (owner) q.set("owner", owner);
    if (key) q.set("p", key);
    return `/today${q.size ? `?${q}` : ""}`;
  };
  // One figure up top: each group says its own.
  const all = today.groups.reduce((sum, g) => sum + (g.id === "spam" ? 0 : g.count), 0);
  const order = today.groups.flatMap((g) => g.items.filter((x) => !x.href).map((x) => x.key));
  return (
    <AppShell tab="today">
      <WithPerson p={p} person={person} order={order} to={to} me={me}>
        <PageHead title="Today">
          {all > 0 && <span>{all === 1 ? "1 person needs you" : `${n(all)} people need you`}</span>}
        </PageHead>
        {me && today.team && !today.nobody && (
          <div className="flex px-(--page-x) pb-3">
            <Segments label="Whose">
              <Segment href="/today" on={!owner}>All</Segment>
              <Segment href={`/today?owner=${encodeURIComponent(me)}`} on={owner === me}>Me</Segment>
            </Segments>
          </div>
        )}
        <Lists lists={lists} />
        <Today today={today} cur={p} open={(key) => to(key)} setup={today.nobody ? await setupLineHere() : ""} />
      </WithPerson>
    </AppShell>
  );
}
