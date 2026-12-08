import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { settingsScreen } from "@gtmsync/core/http/settings";
import { n } from "@gtmsync/core/view/words";
import Link from "next/link";
import { FAIR_USE } from "@gtmsync/core/http/login";
import { PRODUCT } from "@gtmsync/rules/product";
import { setupLine } from "@/lib/setup";
import { cn } from "@/lib/utils";
import { AppShell } from "@/components/shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { fine, list, Part, Section, StatePill, when } from "@/components/settings/bits";
import { CopyLine } from "@/components/settings/copy-line";
import { Keys } from "@/components/settings/keys";
import { Team } from "@/components/settings/team";
import { WorkspaceForm } from "@/components/settings/workspace-form";
import { AutoAdd, DeleteWorkspace, ShortName, YourName } from "@/components/settings/workspace-admin";

export const dynamic = "force-dynamic";
export const metadata = { title: `Settings · ${PRODUCT.title}` };

/** What a pass reads, by connector type; a type not named here is shown as written. */
const SOURCE_WORDS: Record<string, string> = { feed: "Product facts feed", instantly: "Instantly campaigns", calls: "Call recordings" };
/** What the assistants log by themselves, by channel. */
const CHANNEL_WORDS: Record<string, string> = { email: "Mailboxes", whatsapp: "WhatsApp bridge", call: "Calls", linkedin: "LinkedIn", meeting: "Meetings" };

const row = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 py-3";

export default async function Settings() {
  const s = await settingsScreen((await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  const v = s.settings;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const origin = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const mcpUrl = process.env.MCP_URL || `${origin}/mcp`;
  const now = new Date(v.at);
  const at = (iso: string | null) => when(iso, v.workspace.timezone, now);
  const me = v.members.find((m) => m.key === v.me.key);
  const broken = v.sources.filter((x) => x.stale).length;

  return (
    <AppShell tab="settings">
      <div className="mx-auto max-w-[1040px] px-[var(--page-x)] pt-[var(--s-5)] pb-[var(--s-8)]">
        <header className="pb-[var(--s-4)]">
          <h1 className="text-[20px] leading-7 font-semibold tracking-[-0.01em] text-ink">Settings</h1>
          <p className="mt-1.5 max-w-[72ch] text-[14px] leading-[21px] text-ink-2">Connect your assistant, bring your team, and see everything that fills your CRM.</p>
          <nav aria-label="Sections" className="mt-3 flex flex-wrap gap-1 lg:hidden">
            {[["setup", "Connect your AI"], ["team", "Team"], ["sources", "Sources"], ["workspace", "Workspace"]].map(([id, title]) => (
              <a key={id} href={`#${id}`} className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-[14px] text-ink-2 transition-colors hover:border-ink hover:text-ink pointer-coarse:py-2.5">{title}</a>
            ))}
          </nav>
        </header>

        <Section
          id="setup"
          title="Connect your AI"
          about="You don't open a CRM. You ask. Paste this line in a new chat and your assistant does the rest: it signs in as you."
          state={<StatePill on={Boolean(me?.mcpAt)}>{me?.mcpAt ? `Your AI last asked ${at(me.mcpAt)}` : "Not connected yet"}</StatePill>}
        >
          <Part title="The setup line">
            <CopyLine ink text={setupLine(origin, mcpUrl)} label="The setup line" />
          </Part>
          <Part title="Or add it by hand" about="One address for every assistant. The first call opens a sign-in page here, and you press Allow.">
            <CopyLine text={mcpUrl} label="The address" />
          </Part>
          <Part title="Claude (claude.ai and the desktop app)">
            <ol className={cn(fine, "list-decimal space-y-0.5 pl-5")}>
              <li>Open <a href="https://claude.ai/settings/connectors" target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">Settings → Connectors</a> and press <b className="font-medium text-ink">Add custom connector</b>.</li>
              <li>Name it {PRODUCT.title}, paste the address above, press <b className="font-medium text-ink">Add</b>.</li>
              <li>Press <b className="font-medium text-ink">Connect</b>, sign in with Google, then <b className="font-medium text-ink">Allow</b>.</li>
            </ol>
          </Part>
          <Part title="Claude Code" about="Run once in a terminal; the first call opens the sign-in.">
            <CopyLine text={`claude mcp add --transport http ${PRODUCT.title} ${mcpUrl}`} label="The command" />
          </Part>
          <Part title="ChatGPT and other assistants" about={<>The same address. An assistant that cannot sign in by itself sends one of your personal keys below, as <code className="font-mono text-[13px] text-ink">Authorization: Bearer bk_…</code></>}>
            {v.assistants.length > 0 && (
              <ul aria-label="Assistants you connected" className={list}>
                {v.assistants.map((x) => (
                  <li key={x.name} className={row}>
                    <span className="min-w-0 text-[15px] font-medium text-ink [overflow-wrap:anywhere]">{x.name}</span>
                    <span className="text-[13px] text-ink-2">Signed in {at(x.lastAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Part>
          {v.me.key && (
            <Part title="Your personal keys" about="For an assistant or a script that can't sign in by itself. A key acts as you, so revoke any you no longer use.">
              <Keys keys={v.keys.map((k) => ({ id: k.id, label: k.label, hint: k.hint, created: at(k.createdAt), used: at(k.usedAt) }))} />
            </Part>
          )}
          <Part title="Who is connected" about="When each teammate's assistant last asked or logged something.">
            <ul aria-label="Last call by member" className={list}>
              {v.members.map((m) => (
                <li key={m.key} className={cn(row, "items-center")}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={m.name} src={m.avatar} className="size-6" />
                    <span className="truncate text-[15px] font-medium text-ink">{m.name}</span>
                  </span>
                  <span className={cn("text-[13px]", m.mcpAt ? "text-ink-2" : "text-ink-3")}>{m.mcpAt ? `Last active ${at(m.mcpAt)}` : "Not connected yet"}</span>
                </li>
              ))}
            </ul>
          </Part>
        </Section>

        <Section
          id="team"
          title="Team"
          about="Who is in, the emails each one signs in with, and how many people each one handles a day. Anyone above that number waits."
          state={<StatePill on>{n(v.members.length)} {v.members.length === 1 ? "member" : "members"}</StatePill>}
        >
          <Team me={v.me.key} owner={v.me.owner} inviteUntil={v.inviteUntil} origin={origin} members={v.members.map((m) => ({ key: m.key, name: m.name, emails: m.emails, avatar: m.avatar, owner: m.role === "owner", cap: m.cap }))} />
          {!v.me.owner && <p className="text-[13px] text-ink-3">Only the owner can change the team.</p>}
        </Section>

        <Section
          id="sources"
          title="Sources"
          about="What fills your CRM. Each source is read every 15 minutes, and your assistants log the rest as they work."
          state={<StatePill on={broken === 0}>{broken === 0 ? "All read" : `${broken} late`}</StatePill>}
        >
          <Part title="Read every 15 minutes">
            {v.sources.length ? (
              <ul aria-label="Sources read by each pass" className={list}>
                {v.sources.map((x) => (
                  <li key={x.name} className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="min-w-0 text-[15px] font-medium text-ink">
                        {SOURCE_WORDS[x.type] ?? x.type}
                        {x.name !== x.type && <span className="ml-1.5 font-normal text-ink-3">{x.name}</span>}
                      </span>
                      <StatePill on={!x.stale}>{!x.lastSuccessAt ? "Never read" : x.stale ? `Late · read ${at(x.lastSuccessAt)}` : `Read ${at(x.lastSuccessAt)}`}</StatePill>
                    </div>
                    {x.location && <p className="mt-1 font-mono text-[13px] text-ink-2 [overflow-wrap:anywhere]">{x.location}</p>}
                    {x.lastError && x.lastAt !== x.lastSuccessAt && <p className="mt-1 line-clamp-2 text-[13px] text-destructive" title={x.lastError}>Last pass {at(x.lastAt)}: {x.lastError}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={fine}>No source yet.</p>
            )}
          </Part>
          <Part title="Logged by your assistants" about="What each teammate's assistant read in their own mailbox, WhatsApp and calls, then logged here.">
            {v.channels.length ? (
              <ul aria-label="Lines logged by channel" className={list}>
                {v.channels.map((c) => (
                  <li key={c.channel} className={row}>
                    <span className="text-[15px] font-medium text-ink">{CHANNEL_WORDS[c.channel] ?? c.channel} <span className="ml-1 font-normal text-ink-3">{n(c.lines)} {c.lines === 1 ? "line" : "lines"}</span></span>
                    <span className="text-[13px] text-ink-2">Last logged {at(c.lastAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={fine}>Nothing logged yet. It starts with your first conversation.</p>
            )}
          </Part>
        </Section>

        <Section id="workspace" title="Workspace" about={`Its name, and the time zone that decides when "today" starts.`}>
          <WorkspaceForm name={v.workspace.name} timezone={v.workspace.timezone} owner={v.me.owner} />
          <ShortName slug={v.workspace.slug} owner={v.me.owner} />
          <YourName name={v.me.name ?? ""} />
          <AutoAdd on={v.workspace.autoAdd} owner={v.me.owner} />
          <Part title="Notifications">
            <ul className={list}>
              <li className={cn(row, "items-center")}>
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-ink">Team channel</span>
                  <span className="block text-[13px] text-ink-2">
                    {v.notify.webhook ? <>New signals, done lines, the morning and evening posts, to the webhook in <code className="font-mono">{v.notify.webhook}</code>{v.notify.webhookSet ? "" : " (not set)"}.</> : "No webhook configured."}
                  </span>
                </span>
                <StatePill on={v.notify.on}>{v.notify.on ? "On" : "Off"}</StatePill>
              </li>
            </ul>
          </Part>
        </Section>

        <Section id="delete" title="Delete workspace" about="For the owner only.">
          <DeleteWorkspace slug={v.workspace.slug} owner={v.me.owner} />
        </Section>

        <section aria-label="Account" className="border-t border-line py-7">
          <form method="post" action="/sign-out" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <input type="hidden" name="next" value="/pipeline" />
            <p className="min-w-0 text-[13px] text-ink-2 [overflow-wrap:anywhere]">
              Signed in as <span className="font-medium text-ink">{v.me.name ?? "the workspace's read key"}</span> · {v.workspace.name}
            </p>
            <Button type="submit" variant="outline" size="sm" className="px-3.5 text-[13px]">Sign out</Button>
          </form>
          <p className="mt-4 text-[13px] text-ink-3">{FAIR_USE} <Link href="/welcome" className="underline">Setup guide</Link></p>
        </section>
      </div>
    </AppShell>
  );
}
