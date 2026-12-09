// A laptop keeps its settings in the repo's one `.env` (README, "Self-host"): the CLI and the demo read it here, as
// the app does in `apps/app/next.config.ts`. A variable already set wins; no file (a container, a host that sets its
// own variables) is not worth a word. Imported first, for its effect.
import { existsSync } from "node:fs";

const file = new URL("../../../.env", import.meta.url);
if (existsSync(file)) process.loadEnvFile(file);
