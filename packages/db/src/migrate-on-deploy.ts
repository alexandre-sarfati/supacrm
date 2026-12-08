// THE SCHEMA BEFORE THE CODE: the hosted app's build runs this first (`apps/app/package.json`, "build"), so a
// production deploy applies its own steps before a line of the new code serves. Idempotent and locked (`migrate`).
// Only a production build on the host migrates: a preview shares the database and must never change it, and a laptop
// runs `pnpm cli migrate` itself. While the build runs, the code already live reads the new schema: a step must
// leave it working (CONTRIBUTING.md, "Schema steps": expand first, contract a deploy later).
//
// A tree OLDER than what is live is refused: the database ran more steps than this code knows, so the build stops
// and the live deployment stays as it is.
import { closeDb, migrate, openDb, stepsRan } from "./pool.ts";
import { STEPS } from "./schema.ts";

export async function migrateOnDeploy(url: string, steps: readonly string[] = STEPS): Promise<{ ran: number; steps: number }> {
  const d = openDb(url, 1);
  try {
    const before = await stepsRan(d);
    if (before !== null && before > steps.length)
      throw new Error(`the database ran ${before} schema steps, this code knows ${steps.length}: this tree is older than what is live. Deploy origin/main.`);
    return { ran: await migrate(d, steps), steps: steps.length };
  } finally {
    await closeDb(d);
  }
}

if (import.meta.main) {
  if (process.env.VERCEL_ENV !== "production") console.log("schema: not a production build, nothing migrated");
  else {
    // The direct address: a pooled one may not hold a session lock.
    const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
    if (!url) throw new Error("schema: DATABASE_URL is not set for this build");
    const { ran, steps } = await migrateOnDeploy(url);
    console.log(`schema: ${ran} new step${ran === 1 ? "" : "s"} applied, ${steps} in all`);
  }
}
