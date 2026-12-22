import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { screen } from "@gtmsync/core/http/app";
import { PRODUCT } from "@gtmsync/rules/product";
import { PeopleTabs } from "@/components/book/lists";
import { PersonaGrid, PersonaPage } from "@/components/book/personas";
import { AppShell, PageHead } from "@/components/shell";
import { paramsOf } from "@/lib/params";

export const dynamic = "force-dynamic";
export const metadata = { title: `Personas · ${PRODUCT.title}` };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function Personas({ searchParams }: { searchParams: Params }) {
  const s = await screen("people/personas", paramsOf(await searchParams), (await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  if (s.tab !== "people/personas") return null;
  const { open, asked } = s.personas;
  return (
    <AppShell tab="people">
      {open ? <PersonaPage card={open} now={new Date()} timezone={s.personas.timezone} /> : (
        <>
          <PageHead title="Personas">
            <span>{asked ? "No persona has this address." : "Who your lists are written to. Read the card before you write."}</span>
          </PageHead>
          <PeopleTabs on="personas" />
          <PersonaGrid v={s.personas} />
        </>
      )}
    </AppShell>
  );
}
