import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { listsHref } from "@gtmsync/core/view/lists";
import { PRODUCT } from "@gtmsync/rules/product";
import { ContactSheet } from "@/components/book/contact";
import { ListOpen, ListsTable, PeopleTabs } from "@/components/book/lists";
import { WithPerson } from "@/components/book/person";
import { AppShell, PageHead } from "@/components/shell";
import { paramsOf } from "@/lib/params";

export const dynamic = "force-dynamic";
export const metadata = { title: `Lists · ${PRODUCT.title}` };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function Lists({ searchParams }: { searchParams: Params }) {
  const s = await screen("people/lists", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "people/lists") return null;
  const { lists: v, person, p, me } = s;
  const to = (key: string | null) => listsHref(v.query, { p: key });
  const open = v.open;
  const order = open?.rows.flatMap((r) => r.person ?? []) ?? [];
  return (
    <AppShell tab="people">
      <WithPerson p={p} person={person} order={order} to={to} me={me} sheet={!v.query.work && open?.sheet && <ContactSheet q={v.query} open={open} sheet={open.sheet} now={new Date(v.at)} timezone={v.timezone} />}>
        {open ? <ListOpen v={v} open={open} busy={Boolean(p)} /> : (
          <>
            <PageHead title="Lists"><span>Who you write to, and what came of it. They join your people when they answer.</span></PageHead>
            <PeopleTabs on="lists" />
            <ListsTable v={v} />
          </>
        )}
      </WithPerson>
    </AppShell>
  );
}
