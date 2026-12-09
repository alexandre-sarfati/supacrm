import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { bookHref } from "@gtmsync/core/view/book";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { People as List } from "@/components/book/people";
import { BesideSheet, BookKeys, OpenProvider } from "@/components/book/open";
import { PersonSheet } from "@/components/book/person";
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
  const { book, person, p, me } = s;
  const now = new Date(book.at);
  const order = book.rows.map((r) => r.key);
  const to = (key: string | null) => bookHref(book.query, { p: key });
  return (
    <AppShell tab="people">
      <OpenProvider>
        <BesideSheet open={Boolean(p)} room={besideSheet}>
          <BookKeys open={Boolean(p)} />
          <PageHead title="People">
            {book.total > 0 && <span>{book.total === 1 ? "1 person. Your AI knows them." : `${n(book.total)} people. Your AI knows all of them.`}</span>}
          </PageHead>
          <List book={book} me={me} setup={book.total === 0 ? await setupLineHere() : ""} c={{ now, tz: book.timezone, cur: p, open: (key) => to(key) }} />
        </BesideSheet>
        <PersonSheet p={p} person={person} order={order} to={to} me={me} />
      </OpenProvider>
    </AppShell>
  );
}
