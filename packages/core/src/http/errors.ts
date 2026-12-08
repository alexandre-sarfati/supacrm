/**
 * WHAT BROKE, kept without a paid service: every failure is one JSON line on the host's log (`level: "error"`, where,
 * the message, the stack) and one count in Redis for its UTC day (`errors:<day>`, a hash of "where: message" to how
 * many times, kept three days). `watch.ts` mails the day's counts each morning. Without Redis, the log line alone.
 * `where` is a method and a path, or a job's name: never an address with its query (a key may ride there).
 */
import { redis } from "./redis.ts";

export const errorsKey = (now: Date) => `errors:${now.toISOString().slice(0, 10)}`;

export async function failed(where: string, err: unknown, now = new Date()): Promise<void> {
  const message = String(err instanceof Error ? err.message : err).slice(0, 300);
  console.error(JSON.stringify({ level: "error", at: now.toISOString(), where, message, ...(err instanceof Error && err.stack ? { stack: err.stack } : {}) }));
  const key = errorsKey(now);
  if ((await redis<number>("HINCRBY", key, `${where}: ${message}`, 1)) === 1) await redis("EXPIRE", key, 3 * 86_400);
}
