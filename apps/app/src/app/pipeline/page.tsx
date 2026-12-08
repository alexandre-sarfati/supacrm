import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { boardOrder, href } from "@gtmsync/core/web/page";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { Board } from "@/components/board";
import { BesideSheet, BookKeys, OpenProvider } from "@/components/open";
import { PersonSheet } from "@/components/person";
import { AppShell, PageHead } from "@/components/shell";
import { besideSheet } from "@/components/ui/sheet";
import { paramsOf } from "@/lib/params";
import { setupLineHere } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: `Pipeline · ${PRODUCT.title}` };

type Params = Promise<Record<string, string | string[] | undefined>>;

/** THE HOME: the pipeline, everyone in play by stage. The list of everyone is `/people`. */
export default async function Pipeline({ searchParams }: { searchParams: Params }) {
  const s = await screen("pipeline", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "pipeline") return null;
  const { board, rows, q, person, me } = s;
  const now = new Date(board.at);
  const order = boardOrder(board);
  const to = (key: string | null) => href(q, { p: key });
  const k = board.counts;
  return (
    <AppShell tab="pipeline">
      <OpenProvider>
        <BesideSheet open={Boolean(q.p)} room={besideSheet} className="fill">
          <BookKeys open={Boolean(q.p)} />
          <PageHead title="Pipeline">
            {k.everybody > 0 && (
              <>
                <span>{k.everybody === 1 ? "1 person" : `${n(k.everybody)} people`}</span>
                <span aria-hidden="true">·</span>
                <span className={k.dueToday ? "inline-flex items-center gap-1.5 font-medium text-rule-ink" : undefined}>{k.dueToday > 0 && <span aria-hidden="true" className="size-1.5 rounded-full bg-rule" />}{n(k.dueToday)} {k.dueToday === 1 ? "reminder" : "reminders"} today</span>
                {k.overdue > 0 && <><span aria-hidden="true">·</span><span className="font-medium text-rule-ink">{n(k.overdue)} late</span></>}
              </>
            )}
          </PageHead>
          <Board board={board} q={q} me={me} setup={k.everybody === 0 ? await setupLineHere() : ""} c={{ now, tz: board.timezone, cur: q.p, open: (key) => to(key), rows, product: board.product, first: board.columns[0]?.title ?? "" }} />
        </BesideSheet>
        <PersonSheet p={q.p} person={person} order={order} to={to} />
      </OpenProvider>
    </AppShell>
  );
}
