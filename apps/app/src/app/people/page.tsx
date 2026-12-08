import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { href } from "@gtmsync/core/web/page";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { Book } from "@/components/book";
import { BesideSheet, BookKeys, OpenProvider } from "@/components/open";
import { PersonSheet } from "@/components/person";
import { AppShell, PageHead } from "@/components/shell";
import { besideSheet } from "@/components/ui/sheet";
import { paramsOf } from "@/lib/params";
import { setupLineHere } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: `People · ${PRODUCT.title}` };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function People({ searchParams }: { searchParams: Params }) {
  const s = await screen("people", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "people") return null;
  const { book, q, person } = s;
  const now = new Date(book.at);
  const order = book.rows.map((r) => r.key);
  const to = (key: string | null) => href(q, { p: key }, "/people");
  return (
    <AppShell tab="people">
      <OpenProvider>
        <BesideSheet open={Boolean(q.p)} room={besideSheet}>
          <BookKeys open={Boolean(q.p)} />
          <PageHead title="People">
            {book.total > 0 && <span>{book.total === 1 ? "1 person. Your AI knows them." : `${n(book.total)} people. Your AI knows all of them.`}</span>}
          </PageHead>
          <Book book={book} q={q} setup={book.total === 0 ? await setupLineHere() : ""} c={{ now, tz: book.timezone, cur: q.p, open: (key) => to(key) }} />
        </BesideSheet>
        <PersonSheet p={q.p} person={person} order={order} to={to} />
      </OpenProvider>
    </AppShell>
  );
}
