import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { welcomeScreen, IMPORT_MAX } from "@gtmsync/core/http/welcome";
import { FAIR_USE } from "@gtmsync/core/http/login";
import { PRODUCT } from "@gtmsync/rules/product";
import { AppShell } from "@/components/shell";
import { fine } from "@/components/settings/bits";
import { CopyLine } from "@/components/settings/copy-line";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Submit } from "@/components/ui/submit";
import { paramsOf } from "@/lib/params";
import { setupLine } from "@/lib/setup";
import { addPerson, importCsv } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: `Welcome · ${PRODUCT.title}` };

const input = "block h-11 w-full rounded-lg border border-input bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-3";
const label = "grid min-w-0 gap-1.5 text-[14px] font-medium text-ink";
const go = buttonVariants({ size: "default" });
const REPO = "https://github.com/alexandre-sarfati/supacrm";

/** A step of the page: its number in a disc (a check once the book says it is done), its title, one sentence. */
function Step({ id, n, done, state, title, about, children }: { id: string; n: number; done: boolean; state: string; title: React.ReactNode; about: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-10 sm:grid sm:grid-cols-[44px_minmax(0,1fr)] sm:gap-x-5">
      <span aria-hidden="true" className={cn("mb-3 grid size-9 place-items-center rounded-full font-mono text-[14px]", done ? "bg-ink-3 text-paper" : "bg-action text-action-content")}>
        {done ? <Check className="size-4" /> : n}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id={`${id}-title`} className="text-[20px] leading-7 font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          <span className={cn("label-mono", done && "text-ink")}>{state}</span>
        </div>
        <p className="mt-2 max-w-[60ch] text-[16px] leading-6 text-ink-2">{about}</p>
        <div className="mt-6 space-y-6">{children}</div>
      </div>
    </section>
  );
}

/** One assistant's own way in, folded: its name, then where the line goes. */
function Way({ name, how, children }: { name: string; how: React.ReactNode; children?: React.ReactNode }) {
  return (
    <details className="group border-t border-row">
      <summary className="flex min-h-12 items-center justify-between gap-3 px-4 text-[15px] font-medium text-ink hover:text-rule-ink">
        {name}
        <span aria-hidden="true" className="font-mono text-[18px] leading-none text-ink-3 transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="space-y-2.5 px-4 pb-4">
        <p className={fine}>{how}</p>
        {children}
      </div>
    </details>
  );
}

export default async function Welcome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await welcomeScreen((await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  const v = s.welcome;
  const said = paramsOf(await searchParams).get("said");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const origin = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  // The hosted connector's own address when there is one (`MCP_URL`, `apps/mcp`), else this app's `/mcp`.
  const mcp = process.env.MCP_URL || `${origin}/mcp`;
  // The name an assistant files the server under is the person's to read: the public one. Whatever it is called there,
  // the address is the same server (docs/rename.md).
  const server = PRODUCT.title;
  const json = (entry: object) => JSON.stringify({ mcpServers: { [server]: entry } });
  const code = "rounded-sm bg-wash px-1.5 py-0.5 font-mono text-[13px] text-ink";
  const first = v.me.name.split(/\s+/)[0];
  return (
    <AppShell tab={null}>
      <main className="mx-auto max-w-[860px] px-[var(--page-x)] pt-[var(--s-7)] pb-[var(--s-9)]">
        <header className="pb-10">
          <p className="label-mono">{v.workspace.name} · ready</p>
          <h1 className="mt-3 text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-ink sm:text-[34px] sm:leading-[40px]">{first}, give your assistant a memory for people.</h1>
          <p className="mt-4 max-w-[52ch] text-[17px] leading-[26px] text-ink-2 sm:text-[19px] sm:leading-7">Paste one line. From then on it knows everyone you talk to: who they are, what they said, what you promised.</p>
        </header>

        <Step id="connect" n={1} done={Boolean(v.mcpAt)} state={v.mcpAt ? "Connected" : "Waiting for your assistant"} title="Paste one line" about={`In a new chat with Claude, ChatGPT or the assistant you use. It adds ${PRODUCT.title}, you press Allow, done. No key, no config file.`}>
          <CopyLine ink text={setupLine(origin, mcp)} label="The setup line" />
          <div>
            <p className="label-mono">Then just ask</p>
            <ul className="mt-3 space-y-2 text-[16px] leading-6 text-ink">
              <li>“I just talked to Jane Doe. She wants a price by Friday.”</li>
              <li>“Brief me on Jane before my 3pm.”</li>
              <li>“What did I promise Jane?”</li>
            </ul>
          </div>
          <details className="group overflow-hidden rounded-lg border border-row bg-surface">
            <summary className="flex min-h-12 items-center justify-between gap-3 px-4 text-[15px] font-medium text-ink hover:text-rule-ink">
              Prefer to add it by hand?
              <span aria-hidden="true" className="font-mono text-[18px] leading-none text-ink-3 transition-transform group-open:rotate-45">+</span>
            </summary>
            <div className="border-t border-row px-4 py-4">
              <p className={fine}>One address for every assistant. The first call opens a sign-in page here, and you press Allow.</p>
              <CopyLine text={mcp} label="The address" className="mt-2.5" />
            </div>
            <Way name="Claude" how="At claude.ai/customize/connectors, press Add, then Add custom connector. Paste the address, press Add, then Connect and Allow." />
            <Way name="ChatGPT" how="At chatgpt.com/plugins, press +, then Add custom MCP server. Paste the address, pick OAuth, tick the warning, press Create as a plugin, then sign in." />
            <Way name="Claude Code" how="Run it in a terminal. Then type /mcp in Claude Code and pick Authenticate.">
              <CopyLine text={`claude mcp add --transport http ${server} ${mcp}`} label="The Claude Code command" />
            </Way>
            <Way name="Cursor" how="Paste it in ~/.cursor/mcp.json, or in Settings, then MCP, then Add. Cursor asks you to sign in.">
              <CopyLine text={json({ url: mcp })} label="The Cursor entry" />
            </Way>
            <Way name="Codex" how={`Run it in a terminal, then run codex mcp login ${server} and sign in.`}>
              <CopyLine text={`codex mcp add ${server} --url ${mcp}`} label="The Codex command" />
            </Way>
            <Way name="VS Code" how="Run it in a terminal. VS Code asks you to sign in the first time Copilot uses it.">
              <CopyLine text={`code --add-mcp '${JSON.stringify({ name: server, type: "http", url: mcp })}'`} label="The VS Code command" />
            </Way>
            <Way name="omp, or an assistant that cannot sign in" how={<>In <code className={code}>~/.omp/agent/mcp.json</code>. An assistant that cannot open a sign-in page sends a personal key instead (<Link href="/settings#setup" className="link">Settings</Link>, shown once): add <code className={code}>{`"headers": {"Authorization": "Bearer bk_…"}`}</code>.</>}>
              <CopyLine text={json({ type: "http", url: mcp })} label="The omp entry" />
            </Way>
          </details>
        </Step>

        <Step id="add" n={2} done={v.people > 0} state={v.people === 1 ? "1 person" : `${v.people} people`} title="Bring your people" about="Tell your assistant who you met and it adds them. Or do it here: one person, or your whole list from another CRM. Nobody gets a message.">
          {said && <p role="status" className="rounded-lg bg-rule-soft px-4 py-3 text-[15px] text-rule-ink">{said}</p>}
          <form action={addPerson} className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2">
            <label className={label}>Name<input name="name" required maxLength={120} className={input} placeholder="Jane Doe" /></label>
            <label className={label}>Company<input name="company" maxLength={120} className={input} placeholder="Example Ltd" /></label>
            <label className={label}>Email<input name="email" type="email" className={input} placeholder="jane@example.com" /></label>
            <label className={label}>Or LinkedIn profile<input name="linkedin" type="url" className={input} placeholder="https://www.linkedin.com/in/…" /></label>
            <label className={cn(label, "sm:col-span-2")}>A reminder about them (optional)<input name="next" maxLength={300} className={input} placeholder="Send her the deck on Friday." /></label>
            <p className="sm:col-span-2"><Submit>Add this person</Submit></p>
          </form>
          <details className="group rounded-xl border border-line bg-surface">
            <summary className="flex min-h-12 items-center justify-between gap-3 px-5 text-[15px] font-medium text-ink hover:text-rule-ink">
              Import a whole list
              <span aria-hidden="true" className="font-mono text-[18px] leading-none text-ink-3 transition-transform group-open:rotate-45">+</span>
            </summary>
            <form action={importCsv} className="space-y-4 px-5 pb-5">
              <p className={fine}>An export from HubSpot, Pipedrive, Salesforce, Attio or Apollo works as it comes. In your own CSV, the first line names the columns: email or linkedin, then name, company, role, phone. Up to {IMPORT_MAX.toLocaleString("en-US")} rows.</p>
              <input type="file" name="file" accept=".csv,text/csv" aria-label="A CSV file" className="block w-full text-[14px] text-ink-2 file:mr-3 file:h-9 pointer-coarse:file:h-11 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-input file:bg-surface file:px-3.5 file:text-[14px] file:font-semibold file:text-ink" />
              <textarea name="csv" rows={4} aria-label="Or paste the rows" className="block w-full rounded-lg border border-input bg-surface px-3.5 py-3 font-mono text-[13px] leading-5 text-ink placeholder:text-ink-3" placeholder={"name,email,company\nJane Doe,jane@example.com,Example Ltd"} />
              <p><Submit>Import my list</Submit></p>
            </form>
          </details>
        </Step>

        <Step id="next" n={3} done={false} state={v.members === 1 ? "Just you so far" : `${v.members} members`} title="See everyone, one row each" about={v.me.owner ? "Your pipeline sorts them by where the conversation stands. Bring your team in with one link." : "Your pipeline sorts them by where the conversation stands."}>
          <p className="flex flex-wrap gap-2.5">
            <Link href="/pipeline" className={go}>See everyone <ArrowRight aria-hidden="true" /></Link>
            {v.me.owner && <Link href="/settings#team" className={buttonVariants({ variant: "outline" })}>Invite a teammate</Link>}
          </p>
        </Step>

        <details id="kit" className="group scroll-mt-20 border-t border-line py-6">
          <summary className="flex items-center justify-between gap-3 text-[15px] text-ink-2 hover:text-ink">
            <span><b className="font-semibold text-ink">Optional: let it fill itself.</b> A helper on your Mac reads your Gmail, WhatsApp, calendar and call notes.</span>
            <span aria-hidden="true" className="font-mono text-[18px] leading-none text-ink-3 transition-transform group-open:rotate-45">+</span>
          </summary>
          <div className="mt-4 space-y-3">
            <p className={fine}>It runs on your Mac, reads those channels there, and logs what matters on the right person. It needs access to the code repository, Node 24, pnpm and Python 3. It asks for a personal key (Settings), keeps it in the Keychain, and runs nothing in the background until you turn it on. Everything else works without it.</p>
            <CopyLine text={`git clone ${REPO} ~/.${PRODUCT.name}-kit && ~/.${PRODUCT.name}-kit/kit/install.sh ${v.workspace.slug} ${v.me.key} --book ${origin}`} label="The install command" />
          </div>
        </details>

        <p className={cn(fine, "border-t border-line pt-6")}>{FAIR_USE}</p>
      </main>
    </AppShell>
  );
}
