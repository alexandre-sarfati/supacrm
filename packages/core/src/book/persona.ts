/**
 * A PERSONA CARD: who a list is written to, read before writing to one of them. Written whole by `supacrm_log`
 * (`personas`), read by the Personas page and by `supacrm_ask` `sql` over `persona`. Every key is optional.
 */
import { z } from "zod";

const line = z.string().trim();
const lines = z.array(line);
const count = z.number().int().min(0);

export const personaData = z.strictObject({
  line: line.optional(),
  who: line.optional(),
  situation: line.optional(),
  /** A day of theirs: one line, or hour by hour. */
  day: z.union([line, z.array(z.strictObject({ at: line, what: line }))]).optional(),
  /** Whether to write to this kind of person now, and why; `priority` 1 is written to first. */
  verdict: z.enum(["write", "test", "avoid"]).optional(),
  verdict_why: line.optional(),
  priority: z.number().int().min(1).optional(),
  /** How they decide to pay. */
  buying: lines.optional(),
  /** What a client is worth to them, their budget. */
  money: z.union([line, lines]).optional(),
  words_use: lines.optional(),
  words_avoid: lines.optional(),
  channels: z.array(z.strictObject({ channel: line, note: line.optional() })).optional(),
  sequence: z.array(z.strictObject({ day: z.union([line, z.number()]), channel: line, text: line })).optional(),
  /** What we know of them, each claim over how many. */
  proof: z.array(z.strictObject({ claim: line, n: count, of: count, source: line.optional() })).optional(),
  mindset: lines.optional(),
  wants: lines.optional(),
  fears: lines.optional(),
  triggers: lines.optional(),
  tried: lines.optional(),
  words: z.array(z.strictObject({ quote: line, who: line.optional(), day: line.optional(), link: line.optional() })).optional(),
  objections: z.array(z.strictObject({ says: line, answer: line.optional() })).optional(),
  never: lines.optional(),
  angle: line.optional(),
  first_line: line.optional(),
  wrong_if: lines.optional(),
  numbers: z.array(z.strictObject({ label: line, value: z.union([line, z.number()]), note: line.optional() })).optional(),
  countries: line.optional(),
  order: z.number().optional(),
  sources: line.optional(),
  /** What reading their websites showed: one finding a line, and the counts behind them. */
  site_learned: line.optional(),
  site_counts: line.optional(),
});
export type PersonaData = z.infer<typeof personaData>;

/** Cards one call may write. */
export const PERSONAS_MAX = 20;
export const PERSONA_ID = /^[a-z][a-z0-9_-]{0,59}$/;

/** The words for a persona id with no card: `solo_expert` reads "Solo expert". */
export const personaWords = (id: string) => id.replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
