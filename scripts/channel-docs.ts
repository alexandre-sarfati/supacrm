// Writes docs/channels/<preset>.md from the presets (packages/core/src/connectors/presets.ts): `node scripts/channel-docs.ts`.
import { mkdirSync, writeFileSync } from "node:fs";
import { PRESETS, presetDoc } from "../packages/core/src/connectors/presets.ts";

const dir = new URL("../docs/channels/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const p of PRESETS) writeFileSync(new URL(`${p.slug}.md`, dir), presetDoc(p));
console.log(`${PRESETS.length} pages written`);
