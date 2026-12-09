import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { channelsScreen } from "@gtmsync/core/http/channels";
import { FILE_ROWS_MAX } from "@gtmsync/core/http/sheet";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { AppShell, PageHead } from "@/components/shell";
import { DoorTest } from "@/components/door-test";
import { Tile } from "@/components/marks";
import { fine, list, Part, Section, StatePill, when } from "@/components/settings/bits";
import { CopyLine } from "@/components/settings/copy-line";
import { AutoAdd } from "@/components/settings/workspace-admin";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Submit } from "@/components/ui/submit";
import { welcomeScreen } from "@gtmsync/core/http/welcome";
import { importedOf } from "@/lib/import-said";
import { ImportResult } from "@/components/import-result";
import { paramsOf } from "@/lib/params";
import { connect, importFile, saveMapping, saveVendorSecret } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: `Channels · ${PRODUCT.title}` };

const input = "block h-9 w-full rounded-md border border-input bg-surface px-2.5 text-sm text-ink pointer-coarse:h-11";
const label = "grid min-w-0 gap-1.5 text-xs font-medium text-ink-2";
const small = buttonVariants({ variant: "outline", size: "md" });
const mono = "font-mono text-sm leading-relaxed text-ink [overflow-wrap:anywhere]";
/** A source of the workspace's setup, by its kind; and what a member's assistant collects, by channel. */
const SOURCE_WORDS: Record<string, string> = { feed: "Product facts", instantly: "Instantly", calcom: "Cal.com", calls: "Calls", linkedin: "LinkedIn" };
const SOURCE_MARK: Record<string, string> = { feed: "product", instantly: "instantly", calcom: "calcom", calls: "call", linkedin: "linkedin" };
const COLLECTED_WORDS: Record<string, string> = { email: "Mailbox", whatsapp: "WhatsApp", call: "Calls", linkedin: "LinkedIn", meeting: "Meetings", chat: "Chats", event: "Events" };
const REPO = "https://github.com/alexandre-sarfati/supacrm";

/** What became of an event, as the page says it. */
const STATUS: Record<string, string> = { landed: "Landed", stranger: "To confirm", unmapped: "Waits for a mapping", skipped: "Left out" };
const EXAMPLE = `{
  "email": "data.customer.email",
  "name": "data.customer.first_name + data.customer.last_name",
  "at": "created_at",
  "kind": "type",
  "text": "data.message",
  "externalId": "id",
  "lines": { "*": { "channel": "chat", "outcome": "replied", "says": "Wrote in" } }
}`;

export default async function Channels({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await channelsScreen((await cookies()).toString());
  if ("redirect" in s) redirect(s.redirect);
  const v = s.channels;
  const q = paramsOf(await searchParams);
  const said = q.get("said");
  // What the last import did, and whether this member's assistant already calls the book (for its next step).
  const imported = importedOf(q);
  const mine = imported ? await welcomeScreen((await cookies()).toString()) : null;
  const connected = Boolean(mine && "welcome" in mine && mine.welcome.mcpAt);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const origin = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const now = new Date(v.at);
  const at = (iso: string | null) => when(iso, v.workspace.timezone, now);
  const address = (door: string, key: string | null) => `${origin}/in/${v.workspace.slug}/any/${door}${key ? `?key=${key}` : ""}`;
  // The header says what the rows say: the newest event any channel brought, whichever way it came.
  const lastEvent = [...v.sources.map((x) => x.lastEventAt), ...v.collected.map((x) => x.lastAt), ...v.doors.map((d) => d.lastAt)].reduce<string | null>((a, b) => (b && (!a || b > a) ? b : a), null);
  const live = v.sources.length + v.collected.length + v.doors.length;
  const late = v.sources.filter((x) => x.stale).length;

  return (
    <AppShell tab="channels">
      <PageHead title="Channels"><span>{live ? `${n(live)} connected` : "Nothing connected yet"}</span>{late > 0 && <><span aria-hidden="true">·</span><span className="text-rule-ink">{n(late)} late</span></>}</PageHead>
      <div className="prefs">
        <nav aria-label="Sections" className="prefs-nav">
          {[["connected", "Connected"], ["add", "Add a channel"], ["confirm", "New people"], ["import", "Import a file"]].map(([id, title]) => <a key={id} href={`#${id}`}>{title}{id === "confirm" && v.toConfirm.length > 0 && <i>{n(v.toConfirm.length)}</i>}</a>)}
        </nav>
        <div className="prefs-body">
        {said && <p role="status" className="prefs-said">{said}</p>}

        <Section
          id="connected"
          title="Connected"
          about="Each tool gets one address. Every reply, booking and call then lands on the right person, matched on an exact email, number or profile, never on a name alone."
          state={<StatePill on={live > 0 && late === 0}>{live ? `${n(live)} ${live === 1 ? "channel" : "channels"}${late ? ` · ${n(late)} late` : ""}${lastEvent ? ` · last event ${at(lastEvent)}` : ""}` : "None yet"}</StatePill>}
        >
          {live === 0 && <p className={fine}>Nothing plugged in yet. <a href="#add" className="link">Pick a tool below</a>: each takes one paste. Your assistant logs what you tell it without any: <Link href="/settings#setup" className="link">connect it</Link>.</p>}
          {v.sources.length + v.collected.length > 0 && (
            <ul aria-label="Live sources" className={list}>
              {v.sources.map((x) => (
                <li key={x.name} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3.5 py-2.5">
                  <span className="flex min-w-0 items-center gap-3">
                    <Tile way={SOURCE_MARK[x.type] ?? x.type} size={22} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">{SOURCE_WORDS[x.type] ?? x.type}{x.name !== x.type && <span className="ml-1.5 font-normal text-ink-3">{x.name}</span>}</span>
                      <span className="block text-sm leading-5 text-ink-2">{x.how === "pushed" ? "Calls us at each event" : x.how === "both" ? "Calls us at each event, and read every 15 minutes" : "Read every 15 minutes"}{x.owner ? ` · ${x.owner}’s` : ""}{x.how !== "pushed" && x.readAt ? ` · read ${at(x.readAt)}` : ""}</span>
                      {x.error && <span className="mt-0.5 block line-clamp-2 text-sm leading-5 text-destructive" title={x.error}>Last read failed: {x.error}</span>}
                    </span>
                  </span>
                  <StatePill on={!x.stale}>{x.lastEventAt ? `Last event ${at(x.lastEventAt)}` : x.stale ? "Late" : "No event yet"}</StatePill>
                </li>
              ))}
              {v.collected.map((x) => (
                <li key={`collected-${x.channel}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3.5 py-2.5">
                  <span className="flex min-w-0 items-center gap-3">
                    <Tile way={x.channel} size={22} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">{COLLECTED_WORDS[x.channel] ?? x.channel}</span>
                      <span className="block text-sm leading-5 text-ink-2">Collected by your assistant · {n(x.lines)} {x.lines === 1 ? "line" : "lines"}</span>
                    </span>
                  </span>
                  <StatePill on>{`Last event ${at(x.lastAt)}`}</StatePill>
                </li>
              ))}
            </ul>
          )}
          {v.doors.map((d) => (
            <article key={d.name} id={d.name} aria-labelledby={`${d.name}-title`} className="scroll-mt-20 rounded-lg border border-line bg-surface p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <h3 id={`${d.name}-title`} className="flex items-center gap-3 text-sm font-medium text-ink">
                  <Tile way={d.preset ?? d.name} size={22} />
                  {d.vendor ?? d.name}
                  {d.vendor && d.vendor.toLowerCase() !== d.name && <span className="ml-1.5 font-normal text-ink-3">{d.name}</span>}
                </h3>
                <StatePill on={Boolean(d.lastAt)}>{d.lastAt ? `Last event ${at(d.lastAt)}` : d.mapping ? "Waiting for a first event" : "No mapping yet"}</StatePill>
              </div>
              <p className="mt-2 text-sm text-ink-2">
                {(["landed", "stranger", "unmapped", "skipped"] as const).filter((k) => d.counts[k]).map((k) => `${n(d.counts[k]!)} ${STATUS[k]!.toLowerCase()}`).join(" · ") || "Nothing received yet."}
              </p>

              <div className="mt-3.5 space-y-4">
                <Part title="Address" about={v.member ? "Treat it like a password: whoever has this address can push to this channel, and only this one." : "Sign in as yourself to see the full address."}>
                  <CopyLine text={address(d.name, d.key)} label={`${d.name}'s address`} />
                  {d.setup.length > 0 && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm text-ink-2 hover:text-ink">How to point {d.vendor} at it</summary>
                      <ol className={cn(fine, "mt-1.5 list-decimal space-y-0.5 pl-5")}>{d.setup.map((step) => <li key={step}>{step}</li>)}</ol>
                      {d.docs && <p className={cn(fine, "mt-1.5")}><a href={`${REPO}/blob/main/docs/channels/${d.docs}.md`} target="_blank" rel="noreferrer" className="underline">The whole page for {d.vendor}</a></p>}
                    </details>
                  )}
                </Part>

                <Part title="Try it">
                  <DoorTest
                    vendor={d.vendor ?? d.name}
                    command={d.key && d.sample && !d.signature && !d.handshake ? `curl -X POST '${address(d.name, d.key)}' -H 'content-type: application/json' -d '${d.sample.replaceAll("'", "'\\''")}'` : null}
                    newest={d.last[0] ? { id: d.last[0].externalId, status: STATUS[d.last[0].status] ?? d.last[0].status, who: d.last[0].read?.name ?? d.last[0].read?.email ?? d.last[0].read?.phone ?? d.last[0].read?.handle ?? null, line: d.last[0].read?.line?.note ?? null } : null}
                  />
                </Part>

                {(d.handshake === "zoom" || d.signature === "standard-webhooks") && v.member && (
                  <Part title="The tool's own secret" about={d.handshake === "zoom" ? "Zoom checks the address before it sends anything, with the Secret Token of your Zoom app. Paste it here; it is kept encrypted and never shown again." : `${d.vendor} signs every event with its own signing secret (it starts with whsec_). Paste it here: from then on an event it did not sign is refused. It is kept encrypted and never shown again.`}>
                    <form action={saveVendorSecret} className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <input type="hidden" name="name" value={d.name} />
                      <label className={label}><span className="sr-only">{d.handshake === "zoom" ? "Secret token" : "Signing secret"}</span><input name="value" type="password" required minLength={8} maxLength={200} autoComplete="off" className={input} placeholder={d.vendorSecretSet ? "Saved. Paste a new one to replace it." : d.handshake === "zoom" ? "Secret Token" : "whsec_…"} /></label>
                      <button className={small}>Save</button>
                    </form>
                  </Part>
                )}

                <details open className="group rounded-lg border border-line">
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 text-sm font-medium text-ink-2 hover:text-ink">What came in{v.member ? ", and the mapping" : ""}<span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span></summary>
                  <div className="space-y-4 border-t border-line p-4">
                <Part title={`Last ${d.last.length || ""} received`.replace("  ", " ")} about={d.last.length ? "What the mapping read in each, and what became of it." : undefined}>
                  {d.last.length ? (
                    <ul aria-label={`Last events of ${d.name}`} className={list}>
                      {d.last.map((e) => (
                        <li key={e.externalId} className="px-3.5 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <span className="min-w-0 text-sm text-ink">
                              <span className="font-medium">{STATUS[e.status] ?? e.status}</span>
                              {e.person && <> on <Link href={`/pipeline?p=${encodeURIComponent(e.person)}`} className="underline decoration-line underline-offset-2 hover:decoration-ink">{e.read?.name ?? e.read?.email ?? e.person}</Link></>}
                              {!e.person && e.read && (e.read.name ?? e.read.email ?? e.read.phone ?? e.read.handle) && <span className="text-ink-2"> · {e.read.name ?? e.read.email ?? e.read.phone ?? e.read.handle}</span>}
                            </span>
                            <span className="text-sm text-ink-2">{at(e.at)}</span>
                          </div>
                          {e.read?.line && <p className="mt-0.5 text-sm text-ink-2">{e.read.line.channel} · {e.read.line.note}</p>}
                          {e.why && <p className="mt-0.5 text-sm text-ink-3">{e.why}</p>}
                          {e.read && (
                            <p className="mt-1 text-sm text-ink-3">
                              {[["email", e.read.email], ["phone", e.read.phone], ["linkedin", e.read.linkedin], ["handle", e.read.handle], ["kind", e.read.kind], ["at", e.read.at]].filter(([, val]) => val).map(([k, val]) => `${k}: ${val}`).join(" · ")}
                            </p>
                          )}
                          {e.body && (
                            <details className="mt-1.5">
                              <summary className="cursor-pointer text-sm text-ink-2 hover:text-ink">The payload as it came</summary>
                              <pre className={cn(mono, "mt-1.5 max-h-72 overflow-auto rounded-lg bg-wash p-3 whitespace-pre-wrap")}>{pretty(e.body)}</pre>
                            </details>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={fine}>Nothing yet. Send a test event from the tool: it shows up here in seconds.</p>
                  )}
                </Part>

                {v.member && (
                  <Part title="Mapping" about={<>Where the payload says who, when and what. Don&apos;t write it by hand: once an event is in, ask your assistant to &ldquo;map the {d.name} channel&rdquo;. <a href={`${REPO}/blob/main/docs/channels/README.md#a-mapping`} target="_blank" rel="noreferrer" className="underline">How a mapping is written</a></>}>
                    <form action={saveMapping} className="space-y-2.5">
                      <input type="hidden" name="name" value={d.name} />
                      <label className="block">
                        <span className="sr-only">Mapping of {d.name}, as JSON</span>
                        <textarea name="mapping" rows={d.mapping ? Math.min(18, JSON.stringify(d.mapping, null, 2).split("\n").length + 1) : 10} spellCheck={false} required defaultValue={d.mapping ? JSON.stringify(d.mapping, null, 2) : EXAMPLE} className="block w-full rounded-lg border border-input bg-surface px-3 py-2.5 font-mono text-sm leading-relaxed text-ink" />
                      </label>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><button className={small}>Save mapping</button>{!d.mapping && <span className="text-sm text-ink-3">An example: replace the paths with your payload&apos;s.</span>}</p>
                    </form>
                  </Part>
                )}
                  </div>
                </details>
              </div>
            </article>
          ))}
        </Section>

        <Section id="add" title="Add a channel" about="These tools work out of the box. Any other tool with a webhook works too: name it, send one event, and let your assistant map it.">
          {v.member ? (
            <>
              <Part title="Ready-made">
                <ul aria-label="Ready-made channels" className="grid gap-2 sm:grid-cols-2">
                  {v.presets.map((p) => (
                    <li key={p.slug} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2.5 transition-[border-color,box-shadow] hover:border-ink/25 hover:shadow-[0_10px_30px_-22px_rgb(20_19_17/50%)]">
                      <Tile way={p.slug} size={22} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink">{p.vendor}</span>
                        <span className="block text-sm leading-5 text-ink-2">{p.lands}</span>
                      </span>
                      <form action={connect} className="shrink-0">
                        <input type="hidden" name="name" value={p.slug} />
                        <input type="hidden" name="preset" value={p.slug} />
                        <button className={small} aria-label={`Connect ${p.vendor}`}>Connect</button>
                      </form>
                    </li>
                  ))}
                </ul>
                {v.presets.length === 0 && <p className={fine}>You plugged in every ready-made tool.</p>}
              </Part>
              <Part title="Any other tool" about="Zapier, Make, n8n, your own backend, a tool with a webhook setting: anything that can POST JSON.">
                <form action={connect} className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <label className={label}>Name<input name="name" required maxLength={40} pattern="[a-z0-9][a-z0-9\-]*" className={input} placeholder="my-backend" autoComplete="off" /></label>
                  <Submit size="sm">Create the channel</Submit>
                </form>
              </Part>
            </>
          ) : (
            <p className={fine}>Sign in as yourself to add a channel.</p>
          )}
        </Section>

        <Section
          id="confirm"
          title="New people"
          about="Somebody a channel has never seen, or an email or number two people share. Nothing is guessed: ask your assistant to settle each one (somebody you know, somebody new, or nobody), or add new faces by themselves."
          state={<StatePill on={v.toConfirm.length === 0}>{v.toConfirm.length ? `${n(v.toConfirm.length)} to confirm` : "Nobody to confirm"}</StatePill>}
        >
          <AutoAdd on={v.workspace.autoAdd} owner={v.owner} />
          {v.toConfirm.length > 0 && (
            <ul aria-label="People to confirm" className={list}>
              {v.toConfirm.map((t) => (
                <li key={`${t.channel}:${t.email ?? t.linkedin ?? t.phone ?? t.handle}`} className="px-3.5 py-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <span className="min-w-0 text-sm font-medium text-ink [overflow-wrap:anywhere]">{t.name ?? t.email ?? t.phone ?? t.linkedin ?? t.handle}</span>
                    <span className="text-sm text-ink-2">{t.channel} · {n(t.events)} {t.events === 1 ? "event" : "events"} · last {at(t.last)}</span>
                  </div>
                  <p className="mt-0.5 text-sm text-ink-2 [overflow-wrap:anywhere]">{[t.email, t.phone, t.linkedin, t.handle && `handle ${t.handle}`].filter(Boolean).join(" · ")} · {t.why}</p>
                  {t.lastLine && <p className="mt-0.5 text-sm text-ink-3">{t.lastLine}</p>}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="import" title="Import a file" about="Drop a file as it comes: your LinkedIn connections, Google or Apple contacts (CSV or .vcf), an export from HubSpot, Pipedrive, Salesforce, Attio or Apollo, or any sheet. Somebody you already have stays untouched, and nobody gets a message.">
          {imported && <ImportResult r={imported} connected={connected} />}
          {v.member ? (
            <form action={importFile} className="space-y-3">
              <input type="file" name="file" accept=".csv,.tsv,.txt,.vcf,text/csv,text/vcard,text/x-vcard,text/plain" aria-label="The file" className="block w-full text-sm text-ink-2 file:mr-3 file:h-9 pointer-coarse:file:h-11 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-input file:bg-surface file:px-3.5 file:text-sm file:font-semibold file:text-ink" />
              <label className="block">
                <span className="sr-only">Or paste the rows</span>
                <textarea name="csv" rows={4} className="block w-full rounded-lg border border-input bg-surface px-3 py-2.5 font-mono text-sm text-ink" placeholder={"name,email,company\nJane Doe,jane@example.com,Example Ltd"} />
              </label>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><Submit size="md">Import my list</Submit><span className="text-sm text-ink-3">Up to {n(FILE_ROWS_MAX)} rows a file. A row needs an email or a LinkedIn profile.</span></p>
            </form>
          ) : (
            <p className={fine}>Sign in as yourself to import.</p>
          )}
        </Section>
        </div>
      </div>
    </AppShell>
  );
}

/** A payload shown indented when it is JSON, as it came otherwise. */
function pretty(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}
