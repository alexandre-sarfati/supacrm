import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { settingsScreen } from "@gtmsync/core/http/settings";
import { momentWords, n } from "@gtmsync/core/view/words";
import Link from "next/link";
import { FAIR_USE } from "@gtmsync/core/http/login";
import { PRODUCT } from "@gtmsync/rules/product";
import { here, setupLine } from "@/lib/setup";
import { cn } from "@/lib/utils";
import { AppShell, PageHead } from "@/components/shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { list, Part, Section, StatePill } from "@/components/settings/bits";
import { Connect } from "@/components/connect";
import { Keys } from "@/components/settings/keys";
import { Team } from "@/components/settings/team";
import { WorkspaceForm } from "@/components/settings/workspace-form";
import { DeleteWorkspace, ShortName, YourName } from "@/components/settings/workspace-admin";

export const dynamic = "force-dynamic";
export const metadata = { title: `Settings · ${PRODUCT.title}` };

const row = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2.5";

const SECTIONS = [["setup", "Connect your AI"], ["team", "Team"], ["workspace", "Workspace"], ["account", "Account"]] as const;

export default async function Settings() {
  const s = await settingsScreen((await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  const v = s.settings;
  const { origin, mcp } = await here();
  const now = new Date(v.at);
  const at = (iso: string | null) => momentWords(iso, v.workspace.timezone, now);
  const me = v.members.find((m) => m.key === v.me.key);
  // The pill says what "Who is connected" says: yours when you are a member, else the team's last call (a read-only or embedded view).
  const lastAsked = me ?? v.members.reduce<(typeof v.members)[number] | undefined>((a, m) => (m.mcpAt && (!a?.mcpAt || m.mcpAt > a.mcpAt) ? m : a), undefined);

  return (
    <AppShell tab="settings">
      <PageHead title="Settings"><span>{v.workspace.name}</span></PageHead>
      <div className="prefs">
        <nav aria-label="Sections" className="prefs-nav">
          {SECTIONS.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}
        </nav>
        <div className="prefs-body">
        <Section
          id="setup"
          title="Connect your AI"
          about="You don’t open a CRM. You ask. Paste this line in a new chat and your assistant does the rest: it signs in as you."
          state={<StatePill on={Boolean(lastAsked?.mcpAt)}>{lastAsked?.mcpAt ? `${lastAsked === me ? "Your AI" : `${lastAsked.name.split(/\s+/)[0]}'s AI`} last asked ${at(lastAsked.mcpAt)}` : me ? "Your AI is not connected yet" : "Not connected yet"}</StatePill>}
        >
          <Connect line={setupLine(origin, mcp)} mcp={mcp} />
          {v.assistants.length > 0 && (
            <Part title="Assistants you connected">
              <ul aria-label="Assistants you connected" className={list}>
                {v.assistants.map((x) => (
                  <li key={x.name} className={row}>
                    <span className="min-w-0 text-sm font-medium text-ink [overflow-wrap:anywhere]">{x.name}</span>
                    <span className="text-sm text-ink-2">Signed in {at(x.lastAt)}</span>
                  </li>
                ))}
              </ul>
            </Part>
          )}
          {v.me.key && (
            <div id="keys" className="scroll-mt-20"><Part title="Your personal keys" about="For an assistant or a script that can’t sign in by itself. A key acts as you, so revoke any you no longer use.">
              <Keys keys={v.keys.map((k) => ({ id: k.id, label: k.label, hint: k.hint, created: at(k.createdAt), used: at(k.usedAt) }))} />
            </Part></div>
          )}
          {v.readKeys && (
            <div id="read-keys" className="scroll-mt-20"><Part title="Read keys" about="For a server or a page of yours that shows the board. A read key reads it and changes nothing.">
              <Keys read keys={v.readKeys.map((k) => ({ id: k.id, label: k.label, hint: k.hint, created: at(k.createdAt), used: at(k.usedAt) }))} />
            </Part></div>
          )}
          {v.members.length > 1 && <Part title="Who is connected" about="When each teammate’s assistant last asked or logged something.">
            <ul aria-label="Last call by member" className={list}>
              {v.members.map((m) => (
                <li key={m.key} className={cn(row, "items-center")}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={m.name} src={m.avatar} size={24} />
                    <span className="truncate text-sm font-medium text-ink">{m.name}</span>
                  </span>
                  <span className={cn("text-sm", m.mcpAt ? "text-ink-2" : "text-ink-3")}>{m.mcpAt ? `Last active ${at(m.mcpAt)}` : "Not connected yet"}</span>
                </li>
              ))}
            </ul>
          </Part>}
        </Section>

        <Section
          id="team"
          title="Team"
          about="Who is in, the emails each one signs in with, and how many people each one handles a day. Anyone above that number waits."
          state={<StatePill on>{n(v.members.length)} {v.members.length === 1 ? "member" : "members"}</StatePill>}
        >
          <Team me={v.me.key} owner={v.me.owner} inviteUntil={v.inviteUntil} shared={v.shared} origin={origin} members={v.members.map((m) => ({ key: m.key, name: m.name, emails: m.emails, avatar: m.avatar, owner: m.role === "owner", cap: m.cap }))} />
          {!v.me.owner && <p className="text-sm text-ink-3">Only the owner can change the team.</p>}
        </Section>

        <Section id="workspace" title="Workspace" about={`Its name, and the time zone that decides when "today" starts.`}>
          <WorkspaceForm name={v.workspace.name} timezone={v.workspace.timezone} owner={v.me.owner} />
          <ShortName slug={v.workspace.slug} owner={v.me.owner} />
          <YourName name={v.me.name ?? ""} />
          <Part title="Team chat">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-ink-2">
              <span className="min-w-0">{v.notify.on ? "New replies, what got done, and a morning and an evening summary are posted to your team chat." : "No team chat is set up for this workspace."}</span>
              <StatePill on={v.notify.on}>{v.notify.on ? "On" : "Off"}</StatePill>
            </p>
          </Part>
          <Part title="Delete workspace"><DeleteWorkspace slug={v.workspace.slug} owner={v.me.owner} /></Part>
        </Section>

        <section id="account" aria-label="Account" className="prefs-section">
          <form method="post" action="/sign-out" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <input type="hidden" name="next" value="/pipeline" />
            <p className="min-w-0 text-sm text-ink-2 [overflow-wrap:anywhere]">
              Signed in as <span className="font-medium text-ink">{v.me.name ?? "the workspace’s read key"}</span> · {v.workspace.name}
            </p>
            <Button type="submit" variant="outline" size="md">Sign out</Button>
          </form>
          <p className="mt-4 text-sm text-ink-3">{FAIR_USE} <Link href="/welcome" className="underline">Setup guide</Link></p>
        </section>
        </div>
      </div>
    </AppShell>
  );
}
