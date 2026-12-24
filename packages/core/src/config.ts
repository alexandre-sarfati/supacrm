import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, relative, resolve } from "node:path";
import type { SourceConfig } from "./connectors/types.ts";
import type { Member, Workspace } from "@gtmsync/db";
import { rulebookOf } from "@gtmsync/rules";
import type { Catalogue } from "@gtmsync/rules";

export type { SourceConfig };

/**
 * The addresses this deployment answers on (`PUBLIC_URL`: one origin, or several separated by commas while a new
 * address is added beside an old one, docs/rename.md): the first is the one a link is written with.
 */
export const publicOrigins = (): string[] => (process.env.PUBLIC_URL ?? "").split(",").map((u) => u.trim().replace(/\/$/, "")).filter(Boolean);
/** A file of the workspace (`/static/<slug>/…`) as an address any page loads: given whole (`PUBLIC_URL` first) when the deployment knows its address, so a customer's admin on another origin loads it too. */
export const fileUrl = (path: string): string => (path.startsWith("/") ? `${publicOrigins()[0] ?? ""}${path}` : path);

/** Somebody who works the book: lines are signed with their key, and the board shows them. */
export type Owner = { key: string; name: string; emails: string[]; /** Their photo on the board: an address the page can load. A file of the workspace is `/static/<slug>/…`, given whole (`PUBLIC_URL` first) when the deployment knows its address, so a customer's admin on another origin loads it too. */ avatar?: string; /** `owner`: runs the workspace (its team, its settings, and who is forgotten). */ role?: "owner" | "member" };

/** What a workspace is run with: its members (`owners`) and what its `workspace.config` holds (docs/architecture.md, "A workspace"). */
export interface Config {
  /** Who a line no member wrote is signed with (a connector's): an owner's key. A request is signed by its caller. */
  actor: string;
  /** In the order the board lists them: its owner filter reads left to right as written here. */
  owners: Owner[];
  /** Members removed from the workspace: what they wrote stays in the book under their name. */
  former?: Owner[];
  /** The team's days: "due today" and "overdue" are counted in it. */
  timezone: string;
  /** Where the board is served: every link in a notification starts with it. */
  boardUrl: string;
  /** The product's catalogue: the workspace's one rulebook (`instances/<slug>/rulebook.json`). */
  catalogue: Catalogue;
  sources: SourceConfig[];
  /** How many people each member works in a day, by member key: the to-do shows that many as due, the rest as "later". Nobody capped when left out. */
  dailyCap?: Record<string, number>;
  /**
   * The members the team only FOLLOWS, by key, each with their name ("Ben"): they do not work the book. No cap, no
   * question, no next action of theirs on anybody's to-do; their people are on no to-do and under no invariant. None
   * when left out.
   */
  follow?: Record<string, string>;
  staleAfterMinutes: number;
  /**
   * THE ONE LIST of the places where the team talks to or about a person (a mailbox, a messenger, the product, a
   * campaign tool, a calendar, call and meeting transcripts...), each with how an assistant reads it. A brief names
   * every one in `read` or is refused; `ask` with a person gives the list with the day each was last read. A new
   * tool is one line here. None: a brief's `read` is only checked for its shape.
   */
  channels?: { id: string; how: string }[];
  /**
   * The team's channel (a Discord or Slack webhook, by the name of the variable that holds it), the incidents' one, and
   * the two daily hours in `timezone` (8 and 18). `language`: the words of the posts, one of `NOTIFY_WORDS` (`en`,
   * `fr`); English when left out.
   * `enabled: false`: nothing is posted, whatever the environment holds (a book running beside the system it
   * replaces, which still posts). The first pass after it is turned on tells nothing older than itself.
   */
  notify?: { enabled?: boolean; webhookEnv: string; alertsWebhookEnv?: string; morningHour?: number; eveningHour?: number; language?: string };
  /**
   * THE WORKSPACE HAS A RANKING VOCABULARY OF ITS OWN (its catalogue: stages, fit, plays, who is a customer): the two
   * tools' answers then carry it (`standing`, `play`, the reasons, the customer's proofs) and enforce its rules. A
   * workspace without one gets plain answers: who, what was said, the reminder. Read from the catalogue: one that
   * defines anything ranks.
   */
  ranks: boolean;
  /**
   * "Add new people automatically": a channel's event that names somebody the book does not hold, by a real identity
   * (an email address, a phone number, a profile address) and not from a sender no person reads, adds them
   * (`book/any.ts`). Off when left out: a workspace made before the setting keeps its strangers under To confirm.
   */
  autoAdd: boolean;
}

/** Whether this instance posts to its team at all. */
export const notifyOn = (cfg: Pick<Config, "notify">): boolean => Boolean(cfg.notify) && cfg.notify!.enabled !== false;

const expand = (p: string) => (p.startsWith("~/") ? join(homedir(), p.slice(2)) : p);

/** What `workspace.config` holds: a `Config` without its owners (they are the workspace's members). */
type WorkspaceConfig = Partial<Omit<Config, "owners" | "former">>;

export function configOf(w: Pick<Workspace, "config" | "members" | "former">): Config {
  const c = w.config as WorkspaceConfig;
  return {
    // The member lines are filed under when nobody is named: the configured one while they are still here.
    actor: (w.former?.some((m) => m.key === c.actor) ? undefined : c.actor) ?? w.members[0]?.key ?? "me",
    ...(w.former?.length ? { former: w.former.map((m) => ({ key: m.key, name: m.name, emails: [] })) } : {}),
    owners: w.members.map((m) => ({ key: m.key, name: m.name, emails: m.emails, ...(m.role === "owner" ? { role: "owner" as const } : {}), ...(m.avatar ? { avatar: fileUrl(m.avatar) } : {}) })),
    timezone: c.timezone ?? "UTC",
    // A workspace made by a sign-up names no address of its own: its links open this site, never a laptop (found live, 8 Dec).
    boardUrl: c.boardUrl ?? publicOrigins()[0] ?? "http://localhost:3000",
    catalogue: c.catalogue ?? {},
    sources: (c.sources ?? []).map((s) => ({ ...s, location: s.location && !s.location.startsWith("http") ? expand(s.location) : s.location })),
    ...(c.dailyCap ? { dailyCap: c.dailyCap } : {}),
    ...(c.follow ? { follow: c.follow } : {}),
    staleAfterMinutes: c.staleAfterMinutes ?? 60,
    ...(c.channels ? { channels: c.channels } : {}),
    notify: c.notify,
    ranks: Object.keys(c.catalogue ?? {}).length > 0,
    autoAdd: c.autoAdd === true,
  };
}

const ASSET_TYPES: Record<string, string> = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif" };
const filesUnder = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? filesUnder(join(dir, name)) : [join(dir, name)]));

/**
 * AN INSTANCE FOLDER (`instances/<slug>/`): what a workspace is made from, kept as files so it is reviewed like code.
 * `config.json` (owners in the board's order, timezone, notifier…), with `catalogue` and `sources` written in it or
 * the path of a file beside it, and `static`, a folder of small images served as `/static/<slug>/<path>`.
 */
export function loadInstance(dir: string, slug: string): { slug: string; name: string; config: WorkspaceConfig; members: Member[]; assets: { path: string; type: string; bytes: Buffer }[] } {
  const file = join(resolve(expand(dir)), "config.json");
  if (!existsSync(file)) throw new Error(`no config.json in ${dir}`);
  const raw = JSON.parse(readFileSync(file, "utf8")) as Omit<WorkspaceConfig, "catalogue" | "sources"> & { name?: string; owners?: Owner[]; catalogue?: string | Catalogue; sources?: string | SourceConfig[]; static?: string };
  const beside = (p: string) => resolve(file, "..", expand(p));
  const fileOr = <T>(v: string | T | undefined, none: T): T => (typeof v === "string" ? (JSON.parse(readFileSync(beside(v), "utf8")) as T) : (v ?? none));
  const sources = fileOr<SourceConfig[] | { sources: SourceConfig[] }>(raw.sources, []);
  const { owners = [], static: assetsDir, name, ...rest } = raw;
  const root = assetsDir ? beside(assetsDir) : null;
  return {
    slug,
    name: name ?? slug,
    config: { ...rest, catalogue: fileOr<Catalogue>(raw.catalogue, {}), sources: Array.isArray(sources) ? sources : sources.sources },
    // A photo written `/static/<path>` is the workspace's own file.
    members: owners.map((o) => ({ key: o.key, name: o.name, emails: o.emails, avatar: o.avatar?.startsWith("/static/") ? `/static/${slug}/${o.avatar.slice("/static/".length)}` : (o.avatar ?? null) })),
    assets: root && existsSync(root) ? filesUnder(root).flatMap((f) => (ASSET_TYPES[extname(f).toLowerCase()] ? [{ path: relative(root, f).split("\\").join("/"), type: ASSET_TYPES[extname(f).toLowerCase()]!, bytes: readFileSync(f) }] : [])) : [],
  };
}

/** The rulebook in force: the workspace's catalogue over the core. */
export const rulebookFor = (cfg: Config) => rulebookOf(cfg.catalogue);
