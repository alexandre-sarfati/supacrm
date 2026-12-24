import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { welcomeScreen } from "@gtmsync/core/http/welcome";
import { FILE_ROWS_MAX } from "@gtmsync/core/http/sheet";
import { FAIR_USE } from "@gtmsync/core/http/login";
import { PRODUCT } from "@gtmsync/rules/product";
import { AppShell } from "@/components/shell";
import { Connect } from "@/components/connect";
import { CopyLine } from "@/components/settings/copy-line";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Submit } from "@/components/ui/submit";
import { paramsOf } from "@/lib/params";
import { importedOf } from "@/lib/import-said";
import { ImportResult } from "@/components/import-result";
import { here, setupLine } from "@/lib/setup";
import { WaitForAssistant } from "./wait";
import { addPerson, importCsv } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: `Welcome · ${PRODUCT.title}` };

const input = "block h-11 w-full rounded-md border border-input bg-surface px-3.5 text-base text-ink placeholder:text-ink-3 sm:h-9";
const label = "grid min-w-0 gap-1.5 text-sm font-medium text-ink";
const fold = "flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm font-medium text-ink";
const plus = <span aria-hidden="true" className="font-mono text-base leading-none text-ink-3 transition-transform group-open:rotate-45">+</span>;
const REPO = "https://github.com/alexandre-sarfati/supacrm";

/** A step of the page: its number in a disc (a check once the book says it is done), its title, one sentence. */
function Step({ id, n, done, state, title, about, children }: { id: string; n: number; done: boolean; state: string; title: string; about: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-8 sm:grid sm:grid-cols-[32px_minmax(0,1fr)] sm:gap-x-4">
      <span aria-hidden="true" className={cn("mb-3 grid size-7 place-items-center rounded-full font-mono text-xs", done ? "bg-wash text-ink" : "bg-action text-action-content")}>
        {done ? <Check className="size-3.5" /> : n}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id={`${id}-title`} className="text-lg font-semibold text-ink">{title}</h2>
          <span className={cn("text-xs", done ? "text-ink" : "text-ink-3")}>{state}</span>
        </div>
        <p className="mt-1 max-w-[60ch] text-base text-ink-2">{about}</p>
        <div className="mt-5 space-y-5">{children}</div>
      </div>
    </section>
  );
}

/**
 * THE FIRST RUN: connect the assistant, bring a first person, see them. The page watches for the assistant's first
 * call by itself, and the way to the pipeline sits in the first screen the moment there is anything to see.
 */
export default async function Welcome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await welcomeScreen((await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  const v = s.welcome;
  const q = paramsOf(await searchParams);
  const said = q.get("said");
  // What the last import did: its headline, then a line for each thing that happened to the rest.
  const imported = importedOf(q);
  const { origin, mcp } = await here();
  const first = v.me.name.split(/\s+/)[0];
  const connected = Boolean(v.mcpAt);
  const ready = connected || v.people > 0;
  // Somebody just added by hand, before any assistant was connected: the examples are about them.
  const added = q.get("added")?.slice(0, 120);
  const who = added?.split(/\s+/)[0] || "Jane";
  return (
    <AppShell tab={null}>
      <div className="mx-auto max-w-[720px] px-[var(--page-x)] pt-[var(--s-7)] pb-[var(--s-9)]">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-8">
          <div className="min-w-0">
            <p className="text-xs text-ink-3">{v.workspace.name}</p>
            <h1 className="mt-1 text-xl font-semibold tracking-[-0.01em] text-ink">{first}, give your assistant a memory for people.</h1>
            <p className="mt-2 max-w-[56ch] text-base text-ink-2">Add it once. From then on it knows everyone you talk to: who they are, what they said, what you promised.</p>
          </div>
          {ready && <Link href="/pipeline" className={buttonVariants({ size: "sm" })}>Open your pipeline <ArrowRight aria-hidden="true" /></Link>}
        </header>

        <Step id="connect" n={1} done={connected} state={connected ? "Connected" : "Waiting for your assistant"} title="Connect your assistant" about={connected ? "It answers from your book now. Tell it about somebody you talked to today." : `Pick the assistant you use and follow its few steps, then press Allow. This page sees it by itself.`}>
          {added && !connected && (
            <p role="status" className="rounded-md bg-wash px-4 py-3 text-sm text-ink">
              {added} is in. <Link href={`/pipeline?p=${encodeURIComponent(q.get("p") ?? "")}`} className="link">See them</Link>. One step left: connect your assistant, then ask it about {who}.
            </p>
          )}
          {connected ? (
            <details className="group">
              <summary className={fold}>Connect another assistant{plus}</summary>
              <Connect line={setupLine(origin, mcp)} mcp={mcp} />
            </details>
          ) : (
            <>
              <Connect line={setupLine(origin, mcp)} mcp={mcp} />
              <WaitForAssistant />
            </>
          )}
          <div>
            <p className="text-xs text-ink-3">Then just ask</p>
            <ul className="mt-2 space-y-1.5 text-base text-ink">
              <li>“Brief me on {who} before my 3pm.”</li>
              <li>“I just talked to {added ?? "Jane Doe"}: a price by Friday.”</li>
              <li>“What did I promise {who}?”</li>
            </ul>
          </div>
        </Step>

        <Step id="add" n={2} done={v.people > 0} state={v.people === 1 ? "1 person" : `${v.people} people`} title="Bring your people" about="Your assistant adds whoever you mention. Or add one here, or drop your LinkedIn connections, your contacts or another CRM’s export. Nobody gets a message.">
          {said && <p role="status" className="rounded-md bg-wash px-4 py-3 text-sm text-ink">{said}</p>}
          {imported && <ImportResult r={imported} connected={connected} />}
          <form action={addPerson} className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-3 sm:p-5">
            <label className={label}>Name<input name="name" required maxLength={120} autoComplete="off" className={input} placeholder="Jane Doe" /></label>
            <label className={label}>Email or LinkedIn<input name="contact" required maxLength={300} autoComplete="off" className={input} placeholder="jane@example.com" /></label>
            <label className={label}>Company<input name="company" maxLength={120} autoComplete="off" className={input} placeholder="Example Ltd" /></label>
            <p className="sm:col-span-3"><Submit size="sm">Add this person</Submit></p>
          </form>
          <details className="group" open={Boolean(imported || said?.includes("file"))}>
            <summary className={fold}>Import a whole list{plus}</summary>
            <form action={importCsv} className="space-y-3 pt-1">
              <p className="text-sm text-ink-2">Drop the file as it comes: your LinkedIn connections (Connections.csv), Google or Apple contacts (CSV or .vcf), an export from HubSpot, Pipedrive, Salesforce, Attio or Apollo, or any sheet with an email or a LinkedIn column. Nothing to match by hand. Somebody you already have stays as they are. Up to {FILE_ROWS_MAX.toLocaleString("en-US")} rows.</p>
              <input type="file" name="file" accept=".csv,.tsv,.txt,.vcf,text/csv,text/vcard,text/x-vcard,text/plain" aria-label="The file" className="block w-full text-sm text-ink-2 file:mr-3 file:h-9 pointer-coarse:file:h-11 file:cursor-pointer file:rounded-md file:border file:border-solid file:border-input file:bg-surface file:px-3.5 file:text-sm file:font-semibold file:text-ink" />
              <textarea name="csv" rows={3} aria-label="Or paste the rows" className="block w-full rounded-md border border-input bg-surface px-3.5 py-2.5 font-mono text-xs leading-5 text-ink placeholder:text-ink-3" placeholder={"Or paste rows, or one email per line\nname,email,company\nJane Doe,jane@example.com,Example Ltd"} />
              <p><Submit size="md">Import my list</Submit></p>
            </form>
          </details>
        </Step>

        <div className="space-y-1 border-t border-line pt-4">
          {v.me.owner && v.members === 1 && <p className="text-sm text-ink-2">Working with others? <Link href="/settings#team" className="link">Invite a teammate</Link> with one link.</p>}
          <details id="kit" className="group scroll-mt-20">
            <summary className={fold}>Let it fill itself from your Mac (optional){plus}</summary>
            <div className="space-y-3 pb-2 text-sm text-ink-2">
              <p>A helper on your Mac reads your Gmail, WhatsApp, calendar and call notes there, and logs what matters on the right person. It needs Node 24, pnpm and Python 3, keeps its key in the Keychain, and runs nothing until you turn it on.</p>
              <CopyLine text={`git clone ${REPO} ~/.${PRODUCT.name}-kit && ~/.${PRODUCT.name}-kit/kit/install.sh ${v.workspace.slug} ${v.me.key} --book ${origin}`} label="The install command" />
            </div>
          </details>
          <p className="pt-3 text-xs text-ink-3">{FAIR_USE}</p>
        </div>
      </div>
    </AppShell>
  );
}
