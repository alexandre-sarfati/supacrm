import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { settingsScreen } from "@gtmsync/core/http/settings";
import { n } from "@gtmsync/core/view/words";
import Link from "next/link";
import { FAIR_USE } from "@gtmsync/core/http/login";
import { PRODUCT } from "@gtmsync/rules/product";
import { setupLine } from "@/lib/setup";
import { cn } from "@/lib/utils";
import { AppShell, PageHead } from "@/components/shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { fine, list, Part, Section, StatePill, when } from "@/components/settings/bits";
import { CopyLine } from "@/components/settings/copy-line";
import { Keys } from "@/components/settings/keys";
import { Team } from "@/components/settings/team";
import { WorkspaceForm } from "@/components/settings/workspace-form";
import { DeleteWorkspace, ShortName, YourName } from "@/components/settings/workspace-admin";

export const dynamic = "force-dynamic";
export const metadata = { title: `Settings · ${PRODUCT.title}` };

const row = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2.5";

const SECTIONS = [["setup", "Connect your AI"], ["team", "Team"], ["workspace", "Workspace"], ["delete", "Delete workspace"], ["account", "Account"]] as const;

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

  return (
    <AppShell tab="settings">
      <PageHead title="Settings"><span>{v.workspace.name}</span></PageHead>
      <div className="prefs">
        <nav aria-label="Sections" className="prefs-nav">
          {SECTIONS.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}
        </nav>
        <div className="prefs-body">
        <p className="prefs-lead">Connect your assistant, bring your team, and name your workspace. What fills your CRM is in <Link href="/channels" className="link">Channels</Link>.</p>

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
              <li>Open <a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">Customize → Connectors</a>, press <b className="font-medium text-ink">Add</b>, then <b className="font-medium text-ink">Add custom connector</b>.</li>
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
                    <span className="min-w-0 text-[13.5px] font-medium text-ink [overflow-wrap:anywhere]">{x.name}</span>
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
                    <Avatar name={m.name} src={m.avatar} size={24} />
                    <span className="truncate text-[13.5px] font-medium text-ink">{m.name}</span>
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

        <Section id="workspace" title="Workspace" about={`Its name, and the time zone that decides when "today" starts.`}>
          <WorkspaceForm name={v.workspace.name} timezone={v.workspace.timezone} owner={v.me.owner} />
          <ShortName slug={v.workspace.slug} owner={v.me.owner} />
          <YourName name={v.me.name ?? ""} />
          <Part title="Notifications">
            <ul className={list}>
              <li className={cn(row, "items-center")}>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium text-ink">Team channel</span>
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

        <section id="account" aria-label="Account" className="prefs-section">
          <form method="post" action="/sign-out" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <input type="hidden" name="next" value="/pipeline" />
            <p className="min-w-0 text-[13px] text-ink-2 [overflow-wrap:anywhere]">
              Signed in as <span className="font-medium text-ink">{v.me.name ?? "the workspace's read key"}</span> · {v.workspace.name}
            </p>
            <Button type="submit" variant="outline" size="md">Sign out</Button>
          </form>
          <p className="mt-4 text-[13px] text-ink-3">{FAIR_USE} <Link href="/welcome" className="underline">Setup guide</Link></p>
        </section>
        </div>
      </div>
    </AppShell>
  );
}
