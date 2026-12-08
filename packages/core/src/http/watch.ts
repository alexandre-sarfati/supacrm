/**
 * THE OPERATOR'S EYES, three of them, none paid:
 * - `up` (`GET /health`, no key): whether this deployment can serve. The database answers, it ran every schema step
 *   this code knows (a deploy ahead of its schema is down, and says so), Redis answers when there is one, the mail has
 *   its settings. Down is a 503. An outside clock reads it every five minutes (the connector's worker, `apps/mcp`).
 * - `watch` (`GET /jobs/watch`, the host's cron): this app reads the addresses in `WATCH_URLS` (the connector, which
 *   the app's own health cannot see) and mails `ALERT_EMAIL` when one stays down for two reads, once an hour while it
 *   lasts, and once when it is back.
 * - `digest` (`GET /jobs/digest`, each morning): yesterday's errors (`errors.ts`) by count, in one letter. No error,
 *   no letter.
 * Without `ALERT_EMAIL` nothing is mailed (a laptop, a self-hosted copy that watches itself another way).
 */
import { setTimeout as sleep } from "node:timers/promises";
import { stepsRan } from "@gtmsync/db";
import { STEPS } from "@gtmsync/db/schema";
import type { Db } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";
import { errorsKey } from "./errors.ts";
import { mailOn, sendMail } from "./mail.ts";
import { redis, redisOn } from "./redis.ts";

const within = <T>(ms: number, p: Promise<T>, late: T): Promise<T> => Promise.race([p, sleep(ms, late, { ref: false })]);

export async function up(d: Db, now: Date) {
  const [ran, pong] = await Promise.all([within(4000, stepsRan(d), null), redisOn() ? redis<string>("PING") : null]);
  // `redis` and `mail` are null where the deployment has none: not a fault. A schema AHEAD of this code is fine too
  // (the next deploy's build ran its steps; a step never breaks the code before it).
  const checks = { db: ran !== null, schema: ran !== null && ran >= STEPS.length, redis: redisOn() ? pong === "PONG" : null, mail: mailOn() || null };
  const ok = checks.db && checks.schema && checks.redis !== false;
  return { status: ok ? ("up" as const) : ("down" as const), version: PRODUCT.version, commit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.DEPLOY_SHA || null, at: now.toISOString(), checks };
}

const to = () => process.env.ALERT_EMAIL;
const letter = (subject: string, text: string) => (to() ? sendMail({ to: to()!, subject: `${PRODUCT.title}: ${subject}`, text }) : Promise.resolve(false));

/** Null when the address answers well, else what it said. */
async function reach(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { "cache-control": "no-cache" } });
    return res.ok ? null : `${url} answered ${res.status}`;
  } catch (err) {
    return `${url} did not answer (${(err as Error).message})`;
  }
}

export async function watch(urls = (process.env.WATCH_URLS ?? "").split(",").map((u) => u.trim()).filter(Boolean)) {
  const read = async () => (await Promise.all(urls.map(reach))).filter((r) => r !== null);
  let down = await read();
  // One lost request is not an outage: asked again before anybody is woken.
  if (down.length) {
    await sleep(10_000);
    down = await read();
  }
  if (!down.length) {
    const was = await redis<number>("DEL", "watch:down");
    return { ok: true, watched: urls.length, ...(was ? { mailed: await letter("back up", `Everything this app watches answers again.\n\n${urls.join("\n")}`) } : {}) };
  }
  // Said once an hour while it lasts; without Redis, at the top of each hour.
  const first = await redis<string>("SET", "watch:down", "1", "NX", "EX", 3600);
  const say = redisOn() ? first === "OK" : new Date().getUTCMinutes() < 5;
  return { ok: false, down, ...(say ? { mailed: await letter("down", `${down.join("\n")}\n\nRunbook: docs/runbook.md. Said again in an hour if it lasts.`) } : {}) };
}

export async function digest(now = new Date()) {
  const day = new Date(now.getTime() - 86_400_000);
  // Redis answers a hash as a flat list: field, count, field, count.
  const flat = (await redis<string[]>("HGETALL", errorsKey(day))) ?? [];
  const lines = flat.flatMap((f, i) => (i % 2 === 0 ? [{ what: f, n: Number(flat[i + 1]) }] : [])).sort((a, b) => b.n - a.n);
  const total = lines.reduce((n, l) => n + l.n, 0);
  if (!total) return { day: errorsKey(day).slice(7), errors: 0 };
  const text = `${lines.slice(0, 50).map((l) => `${l.n} × ${l.what}`).join("\n")}\n\nEach is a JSON line with its stack in the host's log (level "error").`;
  return { day: errorsKey(day).slice(7), errors: total, mailed: await letter(`${total} error${total === 1 ? "" : "s"} on ${errorsKey(day).slice(7)}`, text) };
}
