import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { BesideSheet, OpenProvider } from "@/components/open";
import { PersonSheet } from "@/components/person";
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
  const { support, person, p } = s;
  const to = (key: string | null) => (key ? `/support?p=${encodeURIComponent(key)}` : "/support");
  return (
    <AppShell tab="support">
      <OpenProvider>
        <BesideSheet open={Boolean(p)} room={besideSheet}>
          <PageHead title="Support">
            {support.waitingOnUs + support.waitingOnThem > 0 && (
              <>
                <span className={support.waitingOnUs ? "font-medium text-ink" : undefined}>{n(support.waitingOnUs)} waiting on us</span>
                <span aria-hidden="true">·</span>
                <span>{n(support.waitingOnThem)} waiting on them</span>
              </>
            )}
          </PageHead>
          <Support support={support} cur={p} open={(key) => to(key)} setup={support.nobody ? await setupLineHere() : ""} />
        </BesideSheet>
        <PersonSheet p={p} person={person} order={[...support.list, ...support.unverified].map((l) => l.key)} to={to} />
      </OpenProvider>
    </AppShell>
  );
}
