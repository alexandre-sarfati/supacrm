import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { bookHref } from "@gtmsync/core/view/book";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { PeopleTabs } from "@/components/book/lists";
import { Lists } from "@/components/book/list-strip";
import { People as List } from "@/components/book/people";
import { WithPerson } from "@/components/book/person";
import { AppShell, PageHead } from "@/components/shell";
import { paramsOf } from "@/lib/params";
import { setupLineHere } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: `People · ${PRODUCT.title}` };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function People({ searchParams }: { searchParams: Params }) {
  const s = await screen("people", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "people") return null;
  const { book, lists, strip, onLists, person, p, me } = s;
  const now = new Date(book.at);
  const order = book.rows.map((r) => r.key);
  const to = (key: string | null) => bookHref(book.query, { p: key });
  return (
    <AppShell tab="people">
      <WithPerson p={p} person={person} order={order} to={to} me={me}>
        <PageHead title="People">
          {book.total > 0 && <span>{book.total === 1 ? "1 person. Your AI knows them." : `${n(book.total)} people. Your AI knows all of them.`}</span>}
        </PageHead>
        {strip.length > 0 && <p className="on-lists mt-0!">People on your lists are not in this book until they answer. <Link className="link" href="/people/lists">Open your lists</Link>.</p>}
        <Lists lists={strip} />
        {lists && <PeopleTabs on="people" />}
        <List book={book} me={me} setup={book.total === 0 ? await setupLineHere() : ""} c={{ now, tz: book.timezone, cur: p, open: to }} />
        {onLists.length > 0 && (
          <section className="on-lists" aria-label="On your lists">
            <h2>On your lists, not in the book</h2>
            <ul>
              {onLists.map((r) => (
                <li key={`${r.list}:${r.id}`}>
                  <Link className="link" href={`/people/lists?list=${encodeURIComponent(r.list)}&show=all&r=${encodeURIComponent(r.id)}`}>{r.name ?? r.email}</Link>
                  <span>{[r.company ?? r.role, strip.find((l) => l.id === r.list)?.name ?? r.list].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </WithPerson>
    </AppShell>
  );
}
