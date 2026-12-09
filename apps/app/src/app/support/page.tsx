import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { BesideSheet, OpenProvider } from "@/components/book/open";
import { PersonSheet } from "@/components/book/person";
import { AppShell, PageHead } from "@/components/shell";
import { Support } from "@/components/support";
import { besideSheet } from "@/components/ui/sheet";
import { paramsOf } from "@/lib/params";
import { setupLineHere } from "@/lib/setup";

export const dynamic = "force-dynamic";
export const metadata = { title: `Support · ${PRODUCT.title}` };

export default async function SupportTab({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await screen("support", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "support") return null;
  const { support, person, p, me } = s;
  const open = [...support.decide, ...support.list, ...support.unverified];
  const onUs = open.filter((l) => l.waitingOn === "us").length;
  const to = (key: string | null) => (key ? `/support?p=${encodeURIComponent(key)}` : "/support");
  return (
    <AppShell tab="support">
      <OpenProvider>
        <BesideSheet open={Boolean(p)} room={besideSheet}>
          <PageHead title="Support">
            {open.length > 0 && (
              <>
                <span className={onUs ? "font-medium text-ink" : undefined}>{n(onUs)} waiting on us</span>
                <span aria-hidden="true">·</span>
                <span>{n(open.length - onUs)} waiting on them</span>
              </>
            )}
          </PageHead>
          <Support support={support} cur={p} open={(key) => to(key)} setup={support.nobody ? await setupLineHere() : ""} />
        </BesideSheet>
        <PersonSheet p={p} person={person} order={open.map((l) => l.key)} to={to} me={me} />
      </OpenProvider>
    </AppShell>
  );
}
