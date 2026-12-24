// A laptop keeps its settings in the repo's one `.env` (README, "Self-host"): the CLI and the demo read it here, as
// the app does in `apps/app/next.config.ts`. A variable already set wins; no file (a container, a host that sets its
// own variables) is not worth a word. Imported first, for its effect.
import { existsSync, readFileSync } from "node:fs";
import { PUBLIC_KEYS } from "@gtmsync/db";

const file = new URL("../../../.env", import.meta.url);
if (existsSync(file)) process.loadEnvFile(file);

// The image makes its own key when it is given none (`cli secrets-key`): a command run in its container reads it there.
const made = process.env.SECRETS_KEY_FILE;
if (made && existsSync(made) && (!process.env.SECRETS_KEY || PUBLIC_KEYS.includes(process.env.SECRETS_KEY))) process.env.SECRETS_KEY = readFileSync(made, "utf8").trim();
