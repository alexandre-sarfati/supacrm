import { createHash } from "node:crypto";
import { z } from "zod";
import type { Config } from "../config.ts";
import type { Refusal } from "@gtmsync/rules/fence";
import { PRODUCT } from "@gtmsync/rules/product";
import { BRIEF_BLOCK_HOLDS, BRIEF_BLOCK_IDS, BRIEF_BLOCK_MAX, BRIEF_BLOCK_TITLES, BRIEF_REQUIRED, CHANNELS, KINDS, NEEDS_HUMAN, OUTCOMES, PROPOSAL_PERS, SEVERITIES, SUPPORT_PLAY, VERDICTS, channelsRead, closesRequest, customerProofOf, dayFromWords, dayIn, daysBetween, decisionNote, named, nextActionOf, openRequestOf, proposalNote, proposesMoney, rank, registerPartsMissing, settledNote, supportNote, weekdayOf } from "@gtmsync/rules";
import type { BriefBlock, BriefBlockId, Touch } from "@gtmsync/rules";
import { nameKey } from "@gtmsync/rules/twin";
import { namesake, NAMESAKES_SHOWN, nobodyFix, whoOut } from "./ask.ts";
import { COLLECTOR, IDENTITY_FIELDS, KEPT_FIELD, leadFor, leadsOf, loadPeople, recordId, personalCovers, readBook, touchOf, whollyPersonal } from "./people.ts";
import { CONFIDENCES, CONTACT_KINDS, contactValue } from "./contacts.ts";
import { rulebookFor } from "../config.ts";
import { factsOfFeed } from "@gtmsync/rules/feed";
import type { FeedPerson } from "@gtmsync/rules/feed";
import { APART_FIELD, linkedinSlug, MERGE_PLAY, PERSONAL_ALL, PERSONAL_FIELD, Store } from "@gtmsync/db";
import type { ContactInput, HistoryInput, TouchRow } from "@gtmsync/db";
import { logSource } from "./any.ts";
import { PERSONA_ID, PERSONAS_MAX, personaData } from "./persona.ts";
import { strict } from "./strict.ts";
import { day, dealFacts, deciderShape, offerFault, offerShape, quoteShape, STANCES } from "./deal.ts";

/** The channels a next action is planned on, and the outcomes a thing done has (`planned` is the next action's own; `resolved` closes a support request; `let_be` closes one without calling it resolved, or drops a next action resting on old history). */
const NEXT_CHANNELS = ["call", "email", "linkedin", "whatsapp"] as const;
const DONE_OUTCOME = z.enum(OUTCOMES).exclude(["planned", "decided"]);
/** Things done one call may carry: a deal's whole story found in a mailbox. */
const DONE_MAX = 20;
/** The play of a touch logged for somebody the rules give none. */
const NO_PLAY = "none";
/** The source of a founder's own conversation: a lead it brings needs no id. */
export const BY_HAND = "founder";

const text = z.string().trim().min(1);
// A moment, checked as zod checks it, listed with its `format` only (like `day`): zod would also list its own
// 200-character pattern beside each, a sixth of the tool's whole schema, and it tells an assistant nothing more.
const moment = z.iso.datetime({ offset: true }).meta({ pattern: undefined });
/** A day or a moment, as one string type: a union of the two would publish `anyOf`, which a strict tool-schema compiler counts against the whole session. */
const when = z.string().refine((v) => day.safeParse(v).success || moment.safeParse(v).success, "a day (`YYYY-MM-DD`) or a moment with its offset (`2026-12-09T14:00:00+01:00`)");
/** A list of lines, published as one type (a list): a single line given bare is still taken, as a list of one. */
function oneOrMany<T extends z.ZodRawShape>(shape: T, instead?: Record<string, string>) {
  type Line = z.output<z.ZodObject<T>>;
  return z.preprocess((v) => (v === undefined || Array.isArray(v) ? v : [v]), z.array(strict(shape, instead)).min(1).max(DONE_MAX)) as unknown as z.ZodType<Line[], z.input<z.ZodObject<T>> | z.input<z.ZodObject<T>>[]>;
}
/** How many people one call may add. */
export const PEOPLE_MAX = 500;
/** A person's photo is a small copy: 128 px a side is a few kB. */
const PHOTO_MAX = 48_000;
/** The image a `data:` address holds, when it is a jpeg, a png or a webp by its own first bytes and small enough; else null. */
function photoOf(address: string): { type: string; bytes: Buffer } | null {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(address);
  if (!m) return null;
  const bytes = Buffer.from(m[2]!, "base64");
  const head = bytes.subarray(0, 12).toString("latin1");
  const itIs = m[1] === "image/jpeg" ? head.startsWith("\xff\xd8\xff") : m[1] === "image/png" ? head.startsWith("\x89PNG") : head.startsWith("RIFF") && head.slice(8) === "WEBP";
  return itIs && bytes.length <= PHOTO_MAX ? { type: m[1]!, bytes } : null;
}

const who = {
  name: text.optional(),
  email: text.optional(),
  linkedinUrl: text.optional(),
  phone: z.string().regex(/^\+\d{8,15}$/, "not E.164: `+` and digits, no space").optional().describe("E.164: `+` and digits, no space. Like an email or a LinkedIn address, whoever else holds it is the same person."),
  role: text.optional(),
  company: text.optional(),
  companySite: text.optional(),
  country: text.optional().describe("ISO 3166-1 alpha-2."),
  city: text.optional(),
  language: text.optional().describe("ISO 639-1."),
  persona: text.optional().describe("The persona's id."),
};
/** The words reached for in a new person's block, in a thing done, in a reminder and at the top of the call, and the argument each one means. */
const WHO_INSTEAD = { fullName: "name", full_name: "name", linkedin: "linkedinUrl", title: "role", website: "companySite", note: "done.note", notes: "done.note" };
const DONE_INSTEAD = { notes: "note", text: "note", summary: "note", message: "note", description: "note", date: "at", when: "at", time: "at", type: "channel", result: "outcome", status: "outcome" };
const NEXT_INSTEAD = { date: "due", at: "due", when: "due", day: "due", action: "what", note: "what", text: "what", title: "what", type: "channel" };
const LOG_INSTEAD = {
  who: "person", email: "person", key: "person", id: "person", contact_name: "person",
  note: "done.note", notes: "done.note", text: "done.note", summary: "done.note", outcome: "done.outcome", channel: "done.channel", at: "done.at", date: "done.at", when: "done.at",
  reminder: "next", follow_up: "next", followup: "next", followUp: "next",
};
const { email: _email, ...correctable } = who;
/** Required blocks whose absence `log` refuses itself, with a code and what to read, in place of a schema error. */
const REFUSED_BY_NAME = ["register", "read"] as const satisfies readonly BriefBlockId[];
type RefusedByName = (typeof REFUSED_BY_NAME)[number];
const briefShape = Object.fromEntries(
  BRIEF_BLOCK_IDS.map((id) => {
    const block = text.max(BRIEF_BLOCK_MAX[id]).describe(`${BRIEF_BLOCK_HOLDS[id]} At most ${BRIEF_BLOCK_MAX[id]} characters.`);
    return [id, (BRIEF_REQUIRED as readonly BriefBlockId[]).includes(id) && !(REFUSED_BY_NAME as readonly BriefBlockId[]).includes(id) ? block : block.optional()];
  }),
) as Record<Exclude<(typeof BRIEF_REQUIRED)[number], RefusedByName>, typeof text> & Record<Exclude<BriefBlockId, (typeof BRIEF_REQUIRED)[number]> | RefusedByName, z.ZodOptional<typeof text>>;
const owner = text.optional().describe("The owner whose it is (their key), when not the one holding the connection.");
const correctShape = {
  line: text.describe(`The line's id, as \`${PRODUCT.tool.ask}\` gives it at the end of the line.`),
  note: text.optional().describe("What the line says from now on."),
  remove: z.literal(true).optional().describe("Take the line out: logged twice, or it never happened."),
  collected: z.literal(true).optional().describe("The line was read on a channel by the collector, not logged by whoever did it: it stays, and no longer closes the reminder."),
  externalId: text.optional().describe("For a line written without one: the outside event it records (`whatsapp:<message id>`), so the same message read again is this line."),
};
const doneShape = {
  channel: z.enum(CHANNELS),
  outcome: DONE_OUTCOME,
  note: text.optional().describe("What was said or what came back, in a line or two, the thing that matters first: the board shows its first sentence. For a message written (`sent`, `replied`): its subject or its first words, as they were written. Not for `proposed`: its line is written from `proposal`."),
  at: when.optional().describe("When it happened: a moment, or the day alone; now when left out."),
  owner,
  settled: z.literal(true).optional().describe("With outcome `resolved`, when the request carried a debt (`support.owed`): the refund is paid or the promise kept, or the user told them it will not be."),
  externalId: text.optional().describe("The outside event this was read from (`gmail:<message id>`, `calcom:<booking uid>`): logged again with the same id, it changes nothing."),
  collected: z.literal(true).optional().describe("Only for a script that reads the channels (the collector): a message seen, written as a fact. It leaves the reminder as it is; without it, a thing done closes the reminder."),
  proposal: strict({
      reference: z.string().trim().regex(/^\S+$/).optional().describe("The document's own reference, without spaces."),
      amount: z.number().positive(),
      currency: z.string().regex(/^[A-Z]{3}$/).describe("ISO 4217, the currency it was quoted in."),
      per: z.enum(PROPOSAL_PERS).describe("What the amount buys: `once`, each `month`, or the `first_month` of something that goes on."),
      scope: text.max(400).describe("What it covers, one or two lines."),
    })
    .optional()
    .describe("With outcome `proposed`, and only then: the proposal that was sent."),
};

/** One row of `people`, as the tool publishes it. */
const personRow = strict({
  id: text.optional(),
  ...who,
  facts: z.record(z.string(), z.unknown()).optional().describe("Anything else known about them, kept as given. On a `list`, the keys the list page reads are said in the resource how-to."),
  data: z.record(z.string(), z.unknown()).optional().describe("With `list` only: keys of their row, as in `facts`. An explicit `null` removes that key; a key left out stays as it is."),
  state: z.enum(["ready", "skipped"]).optional().describe("With `list` only: `skipped` sets them aside (say why in `facts.aside`), `ready` puts them back. Never changes somebody already written to."),
});
type PersonRow = z.input<typeof personRow>;
const { $schema: _schema, ...publishedRow } = z.toJSONSchema(personRow, { io: "input" });

const NEXT_REASONS = ["sales", "support"] as const;

export const logInput = {
  person: z.string().trim().optional().describe("Somebody in the book, as the user named them: a name, a company or both, an email address, a LinkedIn profile address, or their key. Several people under those words: refused with the list."),
  lead: strict({
      id: text.optional().describe("Their stable id in the source of the signal: logging it again updates the same lead. Required, except for the user's own lead: there it defaults to the email address in lower case, else to the name and the company."),
      ...who,
      facts: z.record(z.string(), z.unknown()).optional().describe("Anything else the source says about them, kept as given."),
    }, WHO_INSTEAD)
    .optional()
    .describe("Somebody new, instead of `person`. Alone it adds them to the book; it may come with the `signal` that brought them, a `support` request they made themselves, or `done`, `next` or `brief` for the user's own conversation (somebody the user met, called or wrote to)."),
  // Each row is checked on its own by `logPeople` and `logList` (`personRows`): one bad row never refuses the others.
  people: z
    .array(z.unknown().meta(publishedRow) as unknown as z.ZodType<PersonRow, PersonRow>)
    .max(PEOPLE_MAX)
    .optional()
    .describe(`A LIST TO ADD AT ONCE, instead of \`person\` or \`lead\`: up to ${PEOPLE_MAX} people a call (an attendee list, a CSV's rows), each with a name and an email, a LinkedIn address or a company. Somebody the book already holds by that email or address is left as they are and counted. One \`signal\` given with it is written on every one of them; nothing else comes with it, but a \`list\`.`),
  list: strict({ name: text.describe("The list's name, as the user says it: the same name again adds to it. The name of a campaign the book reads: what is said of its people (their `persona`) is kept on them, by email, and nobody is added."), persona: text.optional().describe("The persona's id, for every row that gives none.") })
    .optional()
    .describe("With `people` only: the people go on this LIST, beside the book, waiting to be written to (a prospect list, up to tens of thousands over several calls). They are on no board and no short list until they answer, sign up or something is planned with them. The answer counts those already written to and those already in the book."),
  personas: z
    .array(
      strict({
        id: z.string().regex(PERSONA_ID).describe("The id rows carry in `persona`, such as `solo_expert`."),
        name: text.max(80),
        data: z.record(z.string(), z.unknown()).describe("The card, every key optional: line, who, situation (strings); day (a string, or hour by hour [{at, what}]); verdict (write | test | avoid: whether to write to this kind of person now), verdict_why; mindset, wants, fears, triggers, tried, never, wrong_if (lists of strings); words [{quote, who, day, link}]; objections [{says, answer}]; numbers [{label, value, note}]; angle, first_line, countries, sources, site_counts (strings), site_learned (what their websites showed, one finding a line); order (number); buying, words_use, words_avoid (lists of strings: how they decide to pay, words to say and not to); money (string or list: what a client is worth to them, their budget); channels [{channel, note}]; sequence [{day, channel, text}]; proof [{claim, n, of, source}] (n out of of; a source like \"all kinds: 7%\" compares the claim on the Personas page, and a claim starting \"Said yes\" is shown as the yes rate)."),
      }),
    )
    .min(1)
    .max(PERSONAS_MAX)
    .optional()
    .describe(`PERSONA CARDS, alone in their call: up to ${PERSONAS_MAX}. A card given again replaces the whole card (nothing is merged).`),
  signal: strict({
      source: text.optional().describe(`Where it was seen: a connector's name. Left out, it is \`${BY_HAND}\`: the user's own word or conversation.`),
      kind: text.regex(/^[a-z][a-z0-9_]{1,39}$/).describe("What they did, in snake_case. Any kind is kept: `payment` (with `amount` and `currency`), `github_star`, `webinar_attended`, `ticket_opened`, or a kind the workspace's own rules name. `wrote_to_us`: they wrote or spoke to the user directly. `we_reached_out`: the user wrote, called or met them and waits for an answer. `bigger_deal_asked`: they asked, in their own words, for more than the self-serve offer (a quote, several seats, the work done for them); quote them in `detail`."),
      at: when.optional().describe("When they did it: a day or a moment; now when left out."),
      detail: text.optional().describe("One short line: what it was about."),
      amount: z.number().nonnegative().optional().describe("The money that came with it, in the currency's main unit (490 for 490.00). For a `payment`."),
      currency: z.string().regex(/^[A-Za-z]{3}$/).optional().describe("ISO 4217, with `amount`."),
      externalId: text.optional().describe("The source's own id of the event; left out, it is who, what and when."),
    })
    .optional(),
  next: strict({
      channel: z.enum(NEXT_CHANNELS).describe("A visit or a meeting to come is `call`; `what` says it."),
      due: text.describe("The day it is due: `YYYY-MM-DD`, or the user's own words in English, read in the workspace's time zone (`tomorrow`, `friday`, `next tuesday`, `in 2 weeks`, `end of month`, `15 december`). The answer's `due` says the day it fell on."),
      what: text.describe("One plain sentence a person would say: the channel, a verb, the thing. No label of a sequence before it (\"Touch 2:\", \"Step 3 (value):\"): the user reads this line as it is. The story and the proofs live in `done` lines and in `brief`: the board shows this line's first sentence."),
      reason: z.enum(NEXT_REASONS).optional().describe("Required for a verified customer (paying, by billing and by the product). `support`: answering, fixing or booking again something they asked; they move to the Support tab and off the sales board. `sales`: selling them something (an upgrade, a renewal, a referral)."),
      owner,
    }, NEXT_INSTEAD)
    .optional(),
  done: oneOrMany(doneShape, DONE_INSTEAD).optional().describe("A list of the things done: one, or several in one call."),
  correct: oneOrMany(correctShape).optional().describe("A list of the past lines put right: one, or several."),
  support: strict({
      asked: text.regex(/^[^\n]+$/).max(300).describe("What they asked, in one line."),
      channel: z.enum(CHANNELS).describe("Where they asked, or where we answered."),
      since: when.optional().describe("Since when it stands so: when they asked, or when we answered. A day or a moment; now when left out."),
      waitingOn: z.enum(["us", "them"]).describe("`us`: they wait for our answer. `them`: we answered and wait for theirs."),
      severity: z.enum(SEVERITIES).describe("`blocked`: they cannot work. `degraded`: something works badly. `question`: a question or a how-to."),
      kind: z.enum(KINDS).optional().describe(`What the request is. Answered like any request: ${KINDS.filter((k) => !(NEEDS_HUMAN as readonly string[]).includes(k)).map((k) => `\`${k}\``).join(", ")}. A CASE a member decides before anybody acts: ${NEEDS_HUMAN.map((k) => `\`${k}\``).join(", ")} (\`money\`: THEY ask for a refund, a credit, a free month, a gesture as compensation, a payout, a chargeback or a dispute, an invoice contested, a pro-rata, a price they say we promised; a cancel is \`cancel\`, never \`money\`). Left out, the kind already said stands.`),
      owed: z.boolean().optional().describe("True when we owe them something: a refund, or a promise we made. The request then closes only with `done` `resolved` and `settled: true`."),
      askedBy: z.literal("customer").optional().describe("Required to open a request: the customer asked it themselves. What we noticed (an unused account, a promise found in a note) is never a request. Money we might owe (a double charge, a refund, a credit) is neither looked for nor recorded: only the customer's own explicit ask opens it."),
      proof: strict({ at: when.describe("When they wrote or said it."), channel: z.enum(CHANNELS).describe("Where.") })
        .optional()
        .describe("Required to open a request: the customer's own message that asks it. A closed request is opened again only by a message of theirs written after it was closed."),
    })
    .optional()
    .describe("A request for help from this person, and where it stands. Never a sales line."),
  decision: strict({
      verdict: z.enum(VERDICTS),
      what: text.regex(/^[^\n]+$/).max(300).describe("What was decided, exactly: \"refund 118.80 EUR by 10 Dec\", \"no refund; a neutral acknowledgement may be sent\"."),
      decidedBy: text.describe("The member who decided (their key)."),
    })
    .optional()
    .describe("A member's decision on their open case of a kind a member decides (`support.kind`). Only with `by: \"human\"`: the member said it."),
  brief: strict(briefShape).optional(),
  facts: strict({
      ...correctable,
      stance: z.enum(STANCES).optional().describe("How they stand to the purchase: `decides`, `uses` it, `champion` (uses it and carries it to the one who decides), or `unknown`."),
      decider: deciderShape.optional(),
      source: text.optional().describe("Where it was read: a page, a message, a study, or `brief hypothesis, to confirm`. Never shown in a brief."),
      avatar: z
        .string()
        .max(PHOTO_MAX * 1.4)
        .optional()
        .describe("Their photo, shown on the board: a small image (128 px a side; jpeg, png or webp; 48 kB at most) written as a `data:image/…;base64,…` address, kept as a file of the workspace; or `none` when their profile shows no photo, so nobody looks again. Never the address of an image on another site: it expires."),
    })
    .optional(),
  quote: quoteShape.optional(),
  offer: offerShape.optional(),
  contact: z
    .array(
      strict({
        kind: z.enum(CONTACT_KINDS),
        value: text.describe("A phone in E.164 (`+` and digits), an email address, a LinkedIn profile address, a company site, or (`whatsapp`) WhatsApp's internal id of their account (the digits of a LID)."),
        source: text.describe("Where it was seen: `whatsapp`, `gmail`, a connector's name, or `founder` for the user's own word."),
        seenAt: moment.describe("When the source showed it: the message's or the event's moment."),
        externalId: text.optional().describe("The message or event it was read in (`whatsapp:<chat>`, `gmail:<message id>`): read again, it is one row."),
        confidence: z.enum(CONFIDENCES).describe("`sure`: the source holds it under this person's own identity (a mail from their address, their own chat, a call to that number). `likely`: read from strong context (their mail's signature). `suggested`: a match only the user may confirm (a name alike, a group member): never used until he says yes. `wrong`: the user's no."),
        detail: text.max(300).optional().describe("Why, in a few words: what makes it a match (shown to the user with a suggestion)."),
      }),
    )
    .min(1)
    .max(100)
    .optional()
    .describe("Ways to reach them that a source saw, with where and when. Never merges two people: a point somebody else holds is shown, and the user decides. Never from a paid lookup."),
  history: z
    .array(
      strict({
        channel: text.describe("The workspace's channel it was read in (`channels` in the person's answer): `whatsapp`, `gmail`."),
        account: text.describe("The account of the channel it was read in, as `<channel>:<our address or number>` (`gmail:founder@company.com`, `whatsapp:+33612345678`): a channel may hold several."),
        checkpoint: text.describe("The id of the last message read (`whatsapp:<message id>`, `gmail:<message id>`): the same checkpoint again writes nothing."),
        through: moment.describe("When the last message read was sent."),
        since: moment.optional().describe("When the first message read was sent."),
        messages: z.number().int().positive().describe("How many messages were read."),
      }),
    )
    .min(1)
    .max(10)
    .optional()
    .describe("How far one channel with somebody already in the book was read: its checkpoint. Read again with no new message, it changes nothing."),
  merge: strict({
      from: text.describe("The other row of the same human: its key, email address or LinkedIn profile address. Everything it holds moves to `person`, whose own values stand where the two differ."),
      because: text.regex(/^[^\n]+$/).max(300).describe("The exact evidence that the two are one human, in one line: the same name and company, or the conversation that names both addresses. With `apart`: what says they are two."),
      apart: z.literal(true).optional().describe("The two rows carry one name and are two people: nothing moves, and the book never asks about this pair again."),
    })
    .optional()
    .describe("Two rows of the book are one human: `from` becomes `person`. Or, with `apart`, they are two people for good. Alone in its call."),
  personal: strict({
      channel: z.enum([PERSONAL_ALL, ...CHANNELS]).describe("`all`: the whole person is personal (a friend, family). Or the one channel that is (`whatsapp`), when business is done with them on another."),
      off: z.literal(true).optional().describe("The user takes it back: the channel is read again from now on. What was taken out stays out."),
      because: text.regex(/^[^\n]+$/).max(300).optional().describe("The user's own reason, in a few words (\"a friend\")."),
    })
    .optional()
    .describe("The user says somebody, or one channel with them, is personal and not business. Only with `by: \"human\"`; with `person`, alone in its call."),
  forget: z.literal(true).optional().describe("Erase `person` from the book for good: who they are, everything said and done with them, their reminder, every email, number and profile. Only on the user's own explicit request to delete or forget that person, with `by: \"human\"`; alone in its call. It cannot be undone."),
  source: strict({
      channel: text.describe("The channel's name, lower case with dashes (`typeform`, `crisp`): its address is `/in/<workspace>/any/<channel>`."),
      preset: text.optional().describe(`A ready mapping by its name, as \`${PRODUCT.tool.ask} {lane: "channels"}\` lists them.`),
      mapping: z.record(z.string(), z.unknown()).optional().describe("Paths into the tool's payload, written as the payload is (`data.customer.email`, `answers[type=email].email`): `email`, `phone`, `linkedin`, `handle`, `name`, `at`, `kind`, `text`, `subject`, `externalId`; `each` and `lines` as the `channels` lane says. Read a waiting sample there first."),
      handle: text.optional().describe("With `person`: the tool's own id of that person (a Slack user id, a chat session), theirs from now on."),
    })
    .optional()
    .describe("A channel any tool pushes to. Without `person`: the channel is made, or its mapping saved (what waited is then read with it). With `person` and `handle`: that tool's id is this person's. Alone in its call."),
  by: z.enum(["agent", "human"]).optional().describe("Who decided this write: `human` when the user dictated it, `agent` (the default) when you did."),
};
/** The whole call, as the server takes it: a word it does not know is refused, never dropped. */
export const logArgs = strict(logInput, LOG_INSTEAD);
/** What a caller gives: a line bare or a list of them (`done`, `correct`); the server hands over what it parsed, always a list. */
export type LogArgs = z.input<z.ZodObject<typeof logInput>>;
/** The fields `facts` keeps; `source` says where they were read. */
const FACT_FIELDS = Object.keys(logInput.facts.unwrap().shape).filter((f) => f !== "source");

const PARTS = ["signal", "facts", "brief", "correct", "support", "decision", "done", "next", "contact", "history", "merge", "quote", "offer", "forget", "personal"] as const;
export const refuse = (error: string, message: string, fix?: unknown): Refusal => ({ ok: false, error, message, ...(fix === undefined ? {} : { fix }) });
/** A moment or a day; a day alone is its noon UTC. */
const askedMoment = (s: string) => new Date(s.length === 10 ? `${s}T12:00:00Z` : s).getTime();
/** When a signal happened: the moment or the day given, now when neither. */
const signalMoment = (signal: { at?: string }, now: Date): string => new Date(signal.at === undefined ? now.getTime() : askedMoment(signal.at)).toISOString();
/** A reminder in one line, as a merge or a personal mark says what still stands. */
const reminderLine = (t: Touch) => `${t.channel}, due ${t.at.toISOString().slice(0, 10)}: ${t.note ?? ""}`;

/** The words a reminder's day is read from, as a refusal shows them. */
const DUE_WORDS = ["today", "tomorrow", "friday", "next tuesday", "in 3 days", "in 2 weeks", "next week", "end of week", "end of month", "next month", "the 15th", "15 december", "mid january"];

/** The day a reminder fell on, said so nobody has to work it out: its weekday and how far it is; a day already past says so. */
function dueOut(due: string, today: string) {
  const inDays = daysBetween(today, due);
  return { day: due, weekday: weekdayOf(due), inDays, ...(inDays < 0 ? { past: `This day is ${-inDays} day${inDays === -1 ? "" : "s"} before today (${today}): the reminder reads overdue at once. If another day was meant, log \`next\` again with it.` } : {}) };
}

/** The id of a founder's own lead given without one: the email in lower case, else the name and the company as a slug. */
function ownLeadId(lead: { email?: string; name?: string; company?: string }): string | null {
  if (lead.email) return lead.email.toLowerCase();
  const words = [lead.name, lead.company].filter(Boolean).join(" ").normalize("NFKD").toLowerCase();
  return words.replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || null;
}

/** A person's standing lines as the rules read them, sales and support apart, with the rows they came from. */
async function lanesOf(store: Store, person: string) {
  const rows = (await store.ledger(person)).filter((t) => t.play !== MERGE_PLAY);
  const lines = rows.map(touchOf);
  return { rows: new Map(rows.map((t) => [String(t.seq), t])), sales: lines.filter((t) => t.playId !== SUPPORT_PLAY), support: lines.filter((t) => t.playId === SUPPORT_PLAY) };
}

/**
 * TWO ROWS, ONE HUMAN: everything `from` holds becomes `into`'s (records, so both product accounts; signals, lines,
 * briefs, facts, contact points, summaries) and `from`'s keys answer as `into` from now on. Where the two say
 * something different of who this is, `into`'s stands (`Store.merge` for what was written by hand; here for what a
 * lead gave, which would otherwise be read from whichever lead was written last; an account's values win as always).
 * One person has one next action: `into`'s stands, `from`'s only when `into` had none; the other is removed like any
 * plan replaced. The merge is a line of its own on `into`, and it says what no longer shows: the other row's values
 * and reminder. Asked again, it finds one person and writes nothing.
 */
async function merge(store: Store, into: string, from: string, because: string, actor: string, by: string, now: Date) {
  const nowIso = now.toISOString();
  return store.tx(async () => {
    const [mine, theirs] = [await lanesOf(store, into), await lanesOf(store, from)];
    // The plans move whoever asks; the reply says the words of those this member may read.
    const read = new Set([...(await store.touches(into)), ...(await store.touches(from))].map((t) => String(t.seq)));
    const said = (t: Touch) => reminderLine(read.has(t.id ?? "") ? t : { ...t, note: null });
    const identityOf = async (key: string) => (await loadPeople(store, now, key)).facts[0]?.identity;
    const [kept, other] = [await identityOf(into), await identityOf(from)];
    const [myFacts, theirFacts] = [await store.facts(into), await store.facts(from)];
    const byHand = new Set([...myFacts, ...theirFacts].map((f) => f.field));
    const myLeads = leadsOf(await store.records(into));
    const theirAccounts = (await store.records(from)).filter((r) => r.kind === "account").map((r) => factsOfFeed(JSON.parse(r.data) as FeedPerson).identity);
    await store.merge(from, into);
    let after = await identityOf(into);
    if (kept) {
      const lost = IDENTITY_FIELDS.filter((f) => !byHand.has(f) && kept[f] !== null && (after?.[f] !== kept[f] || theirFacts.some((x) => x.field === `${KEPT_FIELD}${f}`)) && !theirAccounts.some((a) => a[f] !== null));
      // Not written as a value: that would read as typed by hand and hold back every later read. The record the value
      // came from is named, and read first for this field from now on (`loadPeople`).
      for (const field of lost) {
        const lead = leadFor(myLeads, field, myFacts.find((x) => x.field === `${KEPT_FIELD}${field}`)?.value);
        if (lead) await store.appendFact({ person: into, field: `${KEPT_FIELD}${field}`, value: recordId(lead.row), source: "merge: the row that stayed", actor, by, at: nowIso });
      }
      if (lost.length) after = await identityOf(into);
    }
    const otherSaid = Object.fromEntries(IDENTITY_FIELDS.flatMap((f) => (other?.[f] && other[f] !== after?.[f] ? [[f, other[f]]] : [])));
    const nexts: Record<string, string> = {};
    const dropped: Record<string, string> = {};
    const lost: string[] = [];
    for (const lane of ["sales", "support"] as const) {
      const wanted = nextActionOf(mine[lane]) ?? nextActionOf(theirs[lane]);
      if (!wanted) continue;
      const rowOf = (id: string | undefined): TouchRow => (mine.rows.get(id ?? "") ?? theirs.rows.get(id ?? ""))!;
      // The other row's plan goes, and any older one of its own that would stand once it is gone.
      const drop = async (id: string | undefined) => {
        const row = rowOf(id);
        await store.appendTouch({ ...row, person: into, key: `${row.key}#removed:${nowIso}`, actor, by, supersedes: row.seq, removed: true }, nowIso);
      };
      let rest = wanted === nextActionOf(mine[lane]) ? theirs[lane] : mine[lane];
      for (let stood = nextActionOf(rest); stood && stood !== wanted; stood = nextActionOf(rest)) {
        if (!dropped[lane]) lost.push(reminderLine(stood));
        dropped[lane] ??= said(stood);
        await drop(stood.id);
        rest = rest.filter((t) => t !== stood);
      }
      const lines = wanted === nextActionOf(mine[lane]) ? [...mine[lane], ...rest] : [...rest, ...theirs[lane]];
      // Something the other row did after the plan was written would close it: the plan is written again, as it was.
      if (!nextActionOf(lines)) {
        const row = rowOf(wanted.id);
        await store.appendTouch({ ...row, person: into, key: `${row.key}#merged:${nowIso}`, written_at: new Date(now.getTime() + 1).toISOString(), supersedes: row.seq, removed: false }, nowIso);
      }
      nexts[lane] = said(wanted);
    }
    const gone = [...Object.entries(otherSaid).map(([f, v]) => `${f} ${v}`), ...lost.map((d) => `reminder (${d})`)];
    const note = `${from} is this person: ${because}${gone.length ? `. Not kept from the other row: ${gone.join("; ")}` : ""}`;
    await store.appendTouch({ key: `${into}:${MERGE_PLAY}:${from}`, person: into, play: MERGE_PLAY, channel: "book", outcome: "merged", note, owner: actor, actor, by, at: nowIso, written_at: nowIso, external_id: null }, nowIso);
    return { ok: true, person: into, merged: from, alias: `\`${from}\` and every key it answered to now give this person.`, next: Object.keys(nexts).length ? nexts : "none", ...(Object.keys(dropped).length ? { dropped } : {}), ...(Object.keys(otherSaid).length ? { otherSaid } : {}) };
  });
}

// The rows the sources show to be one are merged as a person's `merge` is: nothing leaves without a line saying so.
Store.joiner = (store, into, from, because, now) => merge(store, into, from, because, "book", COLLECTOR, now);

/**
 * PERSONAL, ON A MEMBER'S WORD: the channel (or the whole person) is marked by a signed fact, and every line of the
 * story that came from it is taken out the ledger's way (superseded, never deleted), the reminder planned on it with
 * them. Support lines stay: a request is never hidden. Taken back (`off`), the mark goes; what was taken out stays out.
 *
 * Each member holds their own mark, and what stands is all of them. `off` takes back the caller's own, and that of
 * somebody who left the workspace; it never touches what another current member holds.
 */
async function markPersonal(store: Store, cfg: Config, key: string, mark: NonNullable<LogArgs["personal"]>, actor: string, now: Date) {
  const nowIso = now.toISOString();
  return store.tx(async () => {
    const holds = new Map((await store.facts(key)).filter((f) => f.field === PERSONAL_FIELD).map((f) => [f.actor, f.value?.split(" ").filter(Boolean) ?? []]));
    const union = () => {
      const words = [...new Set([...holds.values()].flat())];
      return words.includes(PERSONAL_ALL) ? [PERSONAL_ALL] : words;
    };
    const stood = union();
    const covers = (held: string[]) => held.includes(PERSONAL_ALL) || held.includes(mark.channel);
    const current = (who: string) => cfg.owners.some((o) => o.key === who);
    // Whose word this call may change: the caller's, and that of whoever has left.
    const mine = [...holds].filter(([who]) => who === actor || !current(who));
    const written: [string, string[]][] = [];
    if (mark.off) {
      if (mark.channel !== PERSONAL_ALL && mine.some(([, held]) => held.includes(PERSONAL_ALL)))
        return refuse("personal", "The whole person is personal: take that back with `channel: \"all\"`, then say the one channel that is personal. Nothing was written.");
      for (const [who, held] of mine) {
        const left = mark.channel === PERSONAL_ALL ? [] : held.filter((c) => c !== mark.channel);
        if (left.length !== held.length) written.push([who, left]);
      }
      // Refused when what is asked back is another's alone: the whole person they marked, or a channel the caller holds nothing on.
      const theirs = [...holds].filter(([who, held]) => who !== actor && current(who) && held.length > 0);
      const other = theirs.find(([, held]) => covers(held) && !mine.some(([, own]) => covers(own))) ?? (written.length ? undefined : theirs[0]);
      if (other) return refuse("personal", `${cfg.owners.find((o) => o.key === other[0])!.name} said it is personal: only they take it back. Nothing was written.`);
    } else if (![...holds].some(([who, held]) => current(who) && covers(held))) {
      const own = holds.get(actor) ?? [];
      written.push([actor, mark.channel === PERSONAL_ALL ? [PERSONAL_ALL] : [...own, mark.channel]]);
    }
    if (!written.length) return { ok: true, person: key, personal: stood.length ? stood : "none", unchanged: "It already stood so: nothing was written." };
    for (const [who, channels] of written) {
      await store.appendFact({ person: key, field: PERSONAL_FIELD, value: channels.join(" "), source: who === actor ? (mark.because ?? null) : `taken back by ${actor}`, actor: who, by: "human", at: nowIso });
      holds.set(who, channels);
    }
    const channels = union();
    let removed = 0;
    if (!mark.off)
      for (const row of await store.ledger(key)) {
        if (row.play === MERGE_PLAY || row.play === SUPPORT_PLAY || !(mark.channel === PERSONAL_ALL || row.channel === mark.channel)) continue;
        if (await store.appendTouch({ ...row, key: `${row.key}#personal:${nowIso}`, actor, by: "human", supersedes: row.seq, removed: true }, nowIso)) removed++;
      }
    const next = nextActionOf(((await loadPeople(store, now, key)).facts[0]?.touches ?? []));
    return {
      ok: true,
      person: key,
      personal: channels.length ? channels : "none",
      ...(mark.off
        ? { lifted: (mark.channel === PERSONAL_ALL ? channels.length : covers(channels)) ? "Yours is taken back. What another member said is personal still stands: only they take it back." : "Read again from now on. The lines taken out when it was said personal stay out." }
        : { linesTakenOut: removed, kept: "In the ledger, superseded: nothing was deleted. Nothing is read or written from it again; take it back with the same call and `off: true`." }),
      next: next ? reminderLine(next) : "none",
    };
  });
}

/** A row of `people` as taken, with its place in the list given (counted from 1); or why it was left out. */
type Taken = PersonRow & { row: number };
type Skipped = { row: number; who?: string; why: string };
/** The rows of `people` that can be written, and the others, each named with why. A field sent blank is a field left out. */
function personRows(people: readonly unknown[]): { rows: Taken[]; skipped: Skipped[] } {
  const rows: Taken[] = [];
  const skipped: Skipped[] = [];
  for (const [i, given] of people.entries()) {
    const row = i + 1;
    if (typeof given !== "object" || given === null || Array.isArray(given)) {
      skipped.push({ row, why: "Not a row: a row is an object with a `name`, an `email`, a `linkedinUrl` or a `company`." });
      continue;
    }
    const filled = Object.fromEntries(Object.entries(given).filter(([, v]) => v !== null && !(typeof v === "string" && !v.trim())));
    const read = personRow.safeParse(filled);
    if (read.success) rows.push({ ...read.data, row });
    else {
      const who = [filled.name, filled.email].find((v) => typeof v === "string") as string | undefined;
      skipped.push({ row, ...(who ? { who } : {}), why: read.error.issues.map((x) => (x.path.length ? `\`${x.path.join(".")}\`: ${x.message}` : x.message.replace(" Nothing was done.", ""))).join("; ") });
    }
  }
  return { rows, skipped };
}
/** `skipped` as an answer says it; nothing when every row was written. */
const skippedOut = (skipped: Skipped[]) => (skipped.length ? { skipped: skipped.sort((a, b) => a.row - b.row) } : {});

/**
 * A LIST ADDED AT ONCE (an attendee list, a CSV): each row enters as the user's own lead, in one transaction. Somebody
 * the book already holds by their email or LinkedIn address is left as they are; a row it cannot take, or that names
 * nobody, is skipped and said back with why.
 */
async function logPeople(store: Store, people: Taken[], skipped: Skipped[], signal: LogArgs["signal"], actor: string, now: Date): Promise<unknown> {
  const nowIso = now.toISOString();
  const source = signal?.source ?? BY_HAND;
  return store.tx(async () => {
    let added = 0;
    let alreadyInBook = 0;
    const given = people.length + skipped.length;
    for (const { id, state: _state, row, ...lead } of people) {
      const sourceId = id ?? ownLeadId(lead);
      let key = (lead.email && (await store.findPerson(lead.email))) || (lead.linkedinUrl && (await store.findPerson(lead.linkedinUrl))) || null;
      if (key) alreadyInBook++;
      else if (!sourceId) {
        skipped.push({ row, why: "No email, name or company: nobody to add." });
        continue;
      } else {
        let made = false;
        key = await store.saveLead({ source, sourceId, ...lead }, nowIso, undefined, () => (made = true));
        if (made) added++;
        else alreadyInBook++;
      }
      if (signal) {
        const moment = signalMoment(signal, now);
        await store.saveSignal({ person: key, kind: signal.kind, source, at: moment, detail: signal.detail, amount: signal.amount, currency: signal.currency?.toUpperCase(), externalId: `${signal.externalId ?? ""}${sourceId ?? key}:${signal.kind}:${moment}` }, actor, nowIso);
      }
    }
    return { ok: true, given, added, alreadyInBook, ...(signal ? { signal: `\`${signal.kind}\` written on ${added + alreadyInBook}` } : {}), ...skippedOut(skipped) };
  });
}

/**
 * PEOPLE PUT ON A LIST (`list`, `list_row`): beside the book, to be written to later. Nobody enters the book by it. The
 * answer says who is already in a campaign or in the book, so a list is never written to twice.
 */
async function logList(store: Store, list: NonNullable<LogArgs["list"]>, people: Taken[], skipped: Skipped[], now: Date): Promise<unknown> {
  const nowIso = now.toISOString();
  const name = list.name.trim();
  // The name of a list or a campaign already held is that one: a campaign takes what is said of its people, and nobody new.
  const known = (await store.lists()).find((l) => l.name.toLowerCase() === name.toLowerCase());
  const campaign = known !== undefined && known.steps !== null;
  const id = known?.id ?? ownLeadId({ name });
  if (!id) return refuse("list_name", `"${name}" has no letter or digit to name a list by. Nothing was written.`);
  const given = people.length + skipped.length;
  if (campaign && people.some((p) => p.state)) return refuse("list_state", "`state` is for a list of yours: where somebody is in a campaign is the campaign tool's to say. Nothing was written.");
  const theirs = campaign ? await store.listIds(id, people.flatMap((p) => p.email ?? [])) : null;
  const rowNumbers = new Map<string, number>();
  const rows = people.flatMap(({ row, id: theirId, email, linkedinUrl, name, role, company, country, persona, state, facts, data: keys, ...rest }) => {
    const key = theirs ? theirs.get(email?.toLowerCase() ?? "") : theirId ?? linkedinSlug(linkedinUrl) ?? ownLeadId({ email, name, company });
    if (!key) skipped.push({ row, why: campaign ? "Not in this campaign by that email: the campaign tool adds people to it, never this book." : "No email, LinkedIn address, name or company: nobody to add." });
    else if (state) rowNumbers.set(key, row);
    const data: Record<string, unknown> = { ...rest, ...facts, ...keys };
    // A draft given with no answer day is dated by when it was given, so that only what goes out after it takes it away.
    if (data.draft) data.draft_at = data.answer_day ? "" : nowIso;
    return key ? [{ list: id, id: key, email, linkedinUrl, name, role, company, country, persona: persona ?? list.persona, state, data }] : [];
  });
  return store.tx(async () => {
    if (!known) await store.saveList({ id, name, source: BY_HAND }, nowIso);
    const written = rowNumbers.size ? await store.listWritten(id, [...rowNumbers.keys()]) : new Set<string>();
    await store.saveListRows(rows, nowIso, true);
    await store.settleLists(nowIso);
    const states: Record<string, number> = {};
    for (const c of await store.listCounts()) if (c.list === id) states[c.state] = (states[c.state] ?? 0) + c.n;
    return { ok: true, list: { id, name, people: Object.values(states).reduce((a, b) => a + b, 0), states, inBook: await store.listInBook(id) }, given, ...(written.size ? { stateKept: { rows: [...written].map((k) => rowNumbers.get(k)!).sort((a, b) => a - b), why: "Already written to: their state is not changed. Rows are counted from 1." } } : {}), ...skippedOut(skipped), means: "`ready`: never written to by a campaign this book reads. `known`: not written to either, but already a person of the book, so not a stranger. `skipped`: set aside, not to write to. Any other state is where their campaign has them: do not write to them again. `inBook`: already a person of the book." };
  });
}

/** Which tool numbered an event (`gmail:…`, `calcom:…`, `call:…`); null without a number of the tool's own. */
const numberedBy = (id: string | null | undefined): string | null => (id && id.includes(":") && !id.includes(":h:") ? id.slice(0, id.indexOf(":")) : null);

/**
 * WRITES ABOUT ONE PERSON. Everything is checked before anything is written, and what is written is one
 * transaction: a refused call leaves the book as it was. Nothing is ever updated or deleted (but a person forgotten whole, `forget`): a next action is
 * replaced by planning another, a line is corrected by a line that supersedes it.
 */
export async function log(store: Store, cfg: Config, args: LogArgs, actor: string, now: Date): Promise<unknown> {
  const nowIso = now.toISOString();
  const by = args.by ?? "agent";
  // A client that sends every field fills the ones it leaves out with blanks: a blank names nobody.
  if (args.person === "") args = { ...args, person: undefined };
  const given = PARTS.filter((k) => args[k] !== undefined);
  const today = dayIn(now, cfg.timezone);
  if (args.next) {
    const due = dayFromWords(args.next.due, now, cfg.timezone);
    if (!due) return refuse("due", `\`next.due\` "${args.next.due}" is not a day this book reads: nothing was written. Today is ${weekdayOf(today)} ${today} (${cfg.timezone}). Give the day as \`YYYY-MM-DD\`, or in words as \`fix.words\` shows.`, { today, words: DUE_WORDS });
    args = { ...args, next: { ...args.next, due } };
  }
  if (args.signal && (args.signal.amount === undefined) !== (args.signal.currency === undefined)) return refuse("money", "`amount` and `currency` come together. Nothing was written.");
  if (args.source) {
    if (given.length || args.lead) return refuse("source", "`source` comes alone, or with `person` to say whose a tool's `handle` is. Nothing was written.");
    return logSource(store, cfg, args.source, args.person, actor, now);
  }
  if (args.personas) {
    if (args.person !== undefined || args.lead || args.people || args.list || given.length) return refuse("personas", "`personas` comes alone. Nothing was written.");
    const cards = args.personas.map((c) => ({ id: c.id, name: c.name, data: personaData.safeParse(c.data) }));
    const bad = cards.flatMap((c) => (c.data.success ? [] : c.data.error.issues.map((i) => `${c.id}: ${i.path.join(".") || "data"}: ${i.message}`)));
    if (bad.length) return refuse("persona_data", "A card has a key or a value the book does not read. Nothing was written.", { faults: bad.slice(0, 20) });
    const changed = await store.savePersonas(cards.map((c) => ({ id: c.id, name: c.name, data: c.data.data })), actor, nowIso);
    return { ok: true, personas: cards.map((c) => c.id), changed, means: "Each card was replaced whole; `changed` counts those that differ from what was held." };
  }
  if (args.people) {
    if (args.person !== undefined || args.lead || given.some((g) => g !== "signal")) return refuse("people", "`people` comes alone or with one `signal` written on every one of them. Nothing was written.");
    if (!args.people.length) return refuse("people_empty", "`people` is an empty list: there is nobody to add, and nothing was written. Send it again with at least one row, each with a `name`, an `email`, a `linkedinUrl` or a `company`.");
    const { rows, skipped } = personRows(args.people);
    if (!rows.length) return refuse("people_rows", "No row of `people` can be written: nothing was. `fix.skipped` says why, row by row (counted from 1).", skippedOut(skipped));
    if (!args.list && rows.some((p) => p.state)) return refuse("list_state", "`state` comes with `list`: nobody in the book is set aside. Nothing was written.");
    if (args.list && args.signal) return refuse("list", "`list` and `signal` do not come together: nobody enters the book by a list. Nothing was written.");
    if (args.list) return logList(store, args.list, rows, skipped, now);
    return logPeople(store, rows, skipped, args.signal, actor, now);
  }
  if (args.list) return refuse("list", "`list` comes with `people`: who goes on it. Nothing was written.");
  if ((args.person === undefined) === (args.lead === undefined)) return refuse("who", "Say who this is about: exactly one of `person` or `lead`.");
  // A channel's past is written to somebody the book already holds: who a stranger is stays the founder's call.
  if (args.history && !args.person) return refuse("history_needs_person", "`history` is written to somebody already in the book: give `person`. Nothing was written.");
  // A lead alone is somebody added to the book: a name on a list is worth keeping before anything happened with them.
  if (given.length === 0 && !args.lead) return refuse("nothing", `Nothing to write about them: give at least one of ${PARTS.map((p) => `\`${p}\``).join(", ")}. To read them instead: \`${PRODUCT.tool.ask}\` with the same \`person\`.`);
  if (args.offer?.approvedBy !== undefined)
    return refuse("human_only", "`approvedBy` is the owner's alone: he approves an offer himself on the board, signed in with Google (`/approve?person=<key>`). Log the offer without it, as he said it; until he approves it, no brief says its amount. Nothing was written.");
  const offerWrong = args.offer ? offerFault(args.offer) : null;
  if (offerWrong) return refuse("offer", `${offerWrong} Nothing was written.`);
  if (args.facts?.decider && !["uses", "champion"].includes(args.facts.stance ?? "")) return refuse("decider", "`decider` goes with `stance` `uses` or `champion`, in the same call: somebody who decides is their own decider. Nothing was written.");
  const { source: factsSource, ...factFields } = args.facts ?? {};
  const photo = factFields.avatar === undefined || factFields.avatar === "none" ? undefined : photoOf(factFields.avatar);
  if (photo === null) return refuse("avatar", "`facts.avatar` is a small image written as a `data:image/jpeg;base64,…` address (jpeg, png or webp, 48 kB at most, the bytes being that image), or `none`. Nothing was written.");
  if (args.brief) {
    // A brief says how the person is written to and which channels were read for it: the message is checked against both.
    const { register, read } = args.brief;
    const listed = cfg.channels ?? [];
    if (!register) return refuse("no_register", "A brief says how this person is written to: `register`, five lines (`language:`, `address:` tu or vous and first name or surname, `greeting:`, `they write:`, `we wrote:`), each read in what was exchanged with them and ending with the channel and the day, or `unknown: never talked` and the default taken. Nothing was written.");
    const parts = registerPartsMissing(register);
    if (parts.length) return refuse("register_parts", `\`register\` has no line starting with: ${parts.map((p) => `\`${p}:\``).join(", ")}. Nothing was written.`, { missing: parts });
    if (!read) return refuse("no_channels_read", "A brief names every channel read for it: `read`, one line a channel, `<channel> <YYYY-MM-DD>: <what it holds>` or `<channel>: not read, <why>`. Nothing was written.", listed.length ? { channels: listed } : undefined);
    const { lines, unreadable } = channelsRead(read);
    if (unreadable.length) return refuse("channels_read", "These lines of `read` are neither `<channel> <YYYY-MM-DD>: <what it holds>` nor `<channel>: not read, <why>`. Nothing was written.", { unreadable });
    const missing = listed.filter((c) => !lines.some((l) => l.channel === c.id));
    if (missing.length) return refuse("channel_missing", `\`read\` leaves out ${missing.map((c) => `\`${c.id}\``).join(", ")}: read each, or say \`<channel>: not read, <why>\`. Nothing was written.`, { missing });
  }
  if (args.history) {
    const listed = cfg.channels ?? [];
    const unknown = args.history.filter((h) => listed.length && !listed.some((c) => c.id === h.channel)).map((h) => h.channel);
    if (unknown.length) return refuse("unknown_channel", `No channel ${unknown.map((c) => `\`${c}\``).join(", ")} in this workspace. Nothing was written.`, { channels: listed.map((c) => c.id) });
  }
  if (args.facts && Object.keys(factFields).length === 0) return refuse("nothing", "`facts` holds no field the book keeps: a field outside the list in `fix` is left out. Nothing was written.", { facts: FACT_FIELDS });
  const points = (args.contact ?? []).map((c) => ({ ...c, value: contactValue(c.kind, c.value, args.facts?.country ?? args.lead?.country) }));
  const unread = points.filter((c) => c.value === null).map((c) => `${c.kind} from ${c.source}`);
  if (unread.length) return refuse("contact", `Not a valid point: ${unread.join(", ")}. A phone is E.164 (\`+\` and digits), an email an address, a LinkedIn point a profile address (\`/in/<name>\`), a site an address. Nothing was written.`);
  const book = rulebookFor(cfg);
  const ownerKeys = new Set(cfg.owners.map((o) => o.key));
  const doneGiven = args.done === undefined ? [] : Array.isArray(args.done) ? args.done : [args.done];
  const corrections = args.correct === undefined ? [] : Array.isArray(args.correct) ? args.correct : [args.correct];
  for (const named of [args.next?.owner, ...doneGiven.map((d) => d.owner)]) if (named && !ownerKeys.has(named)) return refuse("unknown_owner", `No owner \`${named}\` in this book: nothing was written.`, { owners: [...ownerKeys] });
  for (const d of doneGiven) {
    if ((d.outcome === "proposed") !== (d.proposal !== undefined)) return refuse("proposal", "Outcome `proposed` comes with `proposal`, and `proposal` with no other outcome.");
    if (d.proposal && d.note) return refuse("proposal", "A `proposed` line is written from `proposal`: leave `note` out and say the rest in `proposal.scope`.");
  }
  for (const c of corrections) if ([c.note, c.remove, c.collected, c.externalId].filter((v) => v !== undefined).length !== 1) return refuse("correction", "A correction rewrites the line's `note`, removes the line, marks it `collected` or gives it its `externalId`: give exactly one of the four.");

  let known: string | null = null;
  let alreadyIn = false;
  const filled: string[] = [];
  const keptAsItWas: Record<string, string> = {};
  if (args.person) {
    const holders = await store.whoHolds(args.person);
    known = holders.length === 1 ? holders[0]! : null;
    if (!known) {
      // Not a key or an address the book holds: the words a founder says, as the read tool takes them. One person
      // carries them, or nothing is written.
      const rows = (await readBook(store, cfg, now)).pipeline.rows;
      let said = holders.length ? rows.filter((r) => holders.includes(r.key)) : args.person.trim().startsWith("@") ? [] : named(args.person, rows);
      if (!holders.length && !said.length) {
        const users = await store.whoUses(args.person);
        said = rows.filter((r) => users.includes(r.key));
      }
      if (said.length > 1) return refuse("several", `${said.length} people match "${args.person}": nothing was written. Log again with the key of the one meant.`, { people: said.slice(0, NAMESAKES_SHOWN).map((r) => namesake(r, cfg)) });
      if (!said.length) {
        const fix = nobodyFix(args.person, rows, cfg);
        return refuse("nobody", `Nobody in the book matches "${args.person}" (a key, an email, a LinkedIn address, a name or a company): nothing was written. ${fix.closest ? "If one of `fix.closest` is who the user meant, log again with their key. Else somebody" : "Somebody"} new enters as a \`lead\`: the same call with \`lead\` (their name, and their email or company when known) instead of \`person\`.`, fix);
      }
      known = said[0]!.key;
    }
  }
  if (args.forget) {
    if (!known || given.length > 1) return refuse("forget_alone", "`forget` comes with `person` (somebody already in the book) and nothing else. Nothing was written.");
    if (by !== "human") return refuse("human_only", "A person is forgotten only on the user's own explicit request: ask them, then call again with `by: \"human\"`. Nothing was written.");
    if (cfg.owners.find((o) => o.key === actor)?.role !== "owner") return refuse("owner_only", "Only the workspace's owner forgets a person: ask them to do it, from their assistant or from the person's panel. Nothing was written.");
    const row = (await readBook(store, cfg, now)).pipeline.rows.find((r) => r.key === known);
    const who = row ? whoOut(row) : known;
    const gone = await store.forget(known, actor, nowIso);
    if (!gone) return refuse("nobody", "Nobody in the book under this key any more. Nothing was written.");
    return { ok: true, forgotten: who, rows: gone.rows, kept: "One line with no personal data: when, and which member asked.", ...(gone.sources.filter((s) => s !== BY_HAND).length ? { stillAt: { sources: gone.sources.filter((s) => s !== BY_HAND), why: "These connected sources held them: read again, a source brings back what it still holds. Remove them there too." } } : {}) };
  }
  if (args.personal) {
    if (!known || given.length > 1) return refuse("personal_alone", "`personal` comes with `person` (somebody already in the book) and nothing else. Nothing was written.");
    if (by !== "human") return refuse("human_only", "Whether a conversation is personal is the user's call, never a guess: ask them, then call again with `by: \"human\"`. Nothing was written.");
    return markPersonal(store, cfg, known, args.personal, actor, now);
  }
  if (args.merge) {
    if (!known || given.length > 1) return refuse("merge_alone", "`merge` comes with `person` (the row that stays) and nothing else. Nothing was written.");
    const from = await store.findPerson(args.merge.from);
    if (!from) return refuse("nobody", "Nobody in the book matches `merge.from`. Nothing was written.");
    if (from === known) return { ok: true, person: known, alreadyMerged: "The two are one person already: nothing was written." };
    if (args.merge.apart) {
      // Said on both rows, each keeping who it was already told apart from.
      for (const [me, other] of [[known, from], [from, known]] as const) {
        const held = (await store.facts(me)).find((f) => f.field === APART_FIELD)?.value?.split(" ").filter(Boolean) ?? [];
        if (!held.includes(other)) await store.appendFact({ person: me, field: APART_FIELD, value: [...held, other].join(" "), source: args.merge.because, actor, by, at: now.toISOString() });
      }
      return { ok: true, person: known, apart: from, kept: "Two people: the book will not ask about this pair again." };
    }
    return merge(store, known, from, args.merge.because, actor, by, now);
  }
  const source = args.signal?.source ?? BY_HAND;
  const { id: leadId, ...lead } = args.lead ?? {};
  if (args.lead) {
    if (source === BY_HAND) {
      // One person, one row across sources: a founder's conversation with somebody the book holds is that person's.
      known = (lead.email && (await store.findPerson(lead.email))) || (lead.linkedinUrl && (await store.findPerson(lead.linkedinUrl))) || null;
      // A full name with nothing that could tell two people apart, and a row that carries it: the caller says which. Never
      // written to that row on the name alone, never a silent second one.
      const full = lead.email || lead.linkedinUrl || lead.phone || lead.company || lead.role || leadId ? null : nameKey(lead.name);
      if (full) {
        const same = (await readBook(store, cfg, now)).pipeline.rows.filter((r) => nameKey(r.name) === full);
        if (same.length) return refuse("several", `${same.length === 1 ? "Somebody is" : `${same.length} people are`} already named "${lead.name}": nothing was written. The same person: log again with \`person\`, their key. Somebody else: add to \`lead\` what tells them apart (an email, a company, a role).`, { people: same.slice(0, NAMESAKES_SHOWN).map((r) => namesake(r, cfg)) });
      }
      alreadyIn = known !== null;
      if (!known && !(leadId ?? ownLeadId(lead))) return refuse("lead_id", "Nobody to let in: give the lead's `email`, or their `name` or `company`.");
    } else if (!leadId) return refuse("lead_id", "`lead.id` is missing: their stable id in the source of the signal.");
  }
  // A support line is corrected like any line done; it is never one of the sales lines (`people.ts`).
  const one = known ? await loadPeople(store, now, known) : null;
  // What a member said is personal with them: nothing a reader collected there is written, no checkpoint moves, and
  // nothing is planned or briefed on it by an assistant's own idea.
  const personal = (known && one?.extra.get(known)?.personal) || null;
  const done = doneGiven.filter((d) => !(d.collected && personalCovers(personal, d.channel)));
  const history = (args.history ?? []).filter((h) => !personalCovers(personal, h.channel));
  const leftPersonal = doneGiven.length - done.length + (args.history?.length ?? 0) - history.length;
  const decidedSo = personal ? `${personal.by} said so on ${personal.at.slice(0, 10)}` : "";
  if (personal && by !== "human" && args.next && personalCovers(personal, args.next.channel))
    return refuse("personal", `${whollyPersonal(personal) ? "This person" : `Their ${args.next.channel}`} is personal, not business (${decidedSo}): nothing is planned there. Plan on a channel that is not, or leave them be. Nothing was written.`);
  if (whollyPersonal(personal) && by !== "human" && args.brief) return refuse("personal", `This person is personal, not business (${decidedSo}): no brief is written. Nothing was written.`);
  const requests = (known && one?.support.get(known)) || [];
  const before = [...(one?.facts[0]?.touches ?? []), ...requests];
  // A verified customer is sold to or helped, never both at once: the next action says which, the rules do not guess.
  const customer = one?.facts[0] ? customerProofOf(one.facts[0], now) : null;
  if (args.next && customer?.verified && !args.next.reason)
    return refuse("reason", "This person is a verified customer (paying, by billing and by the product): say `next.reason`. `support`: answering, fixing or booking again something they asked (they go to the Support tab, off the sales board). `sales`: selling them something. Nothing was written.");
  // Their open request, as it stood before this call: what we do meanwhile is part of it.
  const helping = customer?.verified === true && (openRequestOf(requests) !== null || args.support !== undefined || args.next?.reason === "support");
  if (done.some((d) => d.outcome === "resolved") && !args.support && !openRequestOf(requests)) return refuse("no_request", "Outcome `resolved` closes a support request, and this person has none open: nothing was written. Log the request first with `support`.");
  // A request is only what the customer asked, proved by their own message; a closed one opens again only by a message of theirs after the close.
  const openBefore = openRequestOf(requests);
  if (args.next?.reason === "support" && customer?.verified && !openBefore && !args.support)
    return refuse("not_asked", "This person has no request open: an answer is owed only to something they asked. Log it in the same call with `support` (what they asked, `askedBy: \"customer\"`, `proof`: when and where they wrote it). What we noticed ourselves is not a request; money we might owe is neither looked for nor recorded unless they ask. Nothing was written.");
  if (args.support && !openBefore) {
    const { askedBy, proof } = args.support;
    if (askedBy !== "customer" || !proof)
      return refuse("not_asked", "A support request is only what the customer asked: say `askedBy: \"customer\"` and `proof` (when and on which channel they wrote or said it). An unused account, a promise found in a note: observations, never a request; a double charge or a refund we might owe is neither looked for nor recorded unless they ask. Nothing was written.");
    const asked = askedMoment(proof.at);
    if (asked > now.getTime()) return refuse("not_asked", "`proof.at` is in the future: give the moment of their message. Nothing was written.");
    const closedAt = Math.max(0, ...requests.filter(closesRequest).map((t) => t.at.getTime()));
    if (asked <= closedAt)
      return refuse("closed", `Their last request was closed on ${new Date(closedAt).toISOString().slice(0, 10)}, and this message is older: a closed request is opened again only by a message of theirs written after the close. Nothing was written.`);
  }
  // A case a member decides: nothing is planned for that person before their decision, and money is THEIRS to raise.
  const kind = args.support?.kind ?? openBefore?.kind ?? null;
  const decided = args.decision !== undefined || (openBefore?.decision ?? null) !== null;
  // A case a member decides is a rule of a workspace that ranks its people; elsewhere a request is answered like any other.
  const asksHuman = cfg.ranks && kind !== null && (NEEDS_HUMAN as readonly string[]).includes(kind);
  if (args.decision) {
    if (by !== "human") return refuse("decision", "A decision is a member's: log it with `by: \"human\"`, in the words they said it. Nothing was written.");
    if (!ownerKeys.has(args.decision.decidedBy)) return refuse("unknown_owner", `No member \`${args.decision.decidedBy}\` in this book: nothing was written.`, { owners: [...ownerKeys] });
    if (!asksHuman || (!openBefore && !args.support)) return refuse("no_case", `A decision answers an open case of a kind a member decides (${NEEDS_HUMAN.join(", ")}), and this person has none: nothing was written.`);
  }
  if (args.next && asksHuman && !decided)
    return refuse("needs_decision", `Their open request is a ${kind} case: a member decides before anything is planned or answered. Ask the owner, then log \`decision\` (verdict, what, decidedBy) with \`by: "human"\`; a neutral acknowledgement too is sent only when the decision says so. Nothing was written.`);
  if (cfg.ranks && args.next && proposesMoney(args.next.what) && !(kind === "money" && decided))
    return refuse("money_not_asked", "This next action proposes or decides money (a refund, a credit, a free month, a gesture, a payout, a dispute, a pro-rata). Money is never raised by us: only a money claim of theirs, logged as `support` `kind: \"money\"` with their words as proof, and a member's `decision` on it, allow it. The standing ways to pay less (pay as you go, half price on the first months) are a sales offer and stay allowed. Nothing was written.");
  // The live next actions: the sales one, and the answer planned on an open request. A planned line nobody acts on any more can be removed.
  const live = new Set([nextActionOf(one?.facts[0]?.touches ?? []), openRequestOf(requests) ? nextActionOf(requests) : null].map((t) => t?.id));
  for (const c of corrections) {
    const line = before.find((t) => t.id !== undefined && (store.lineOf(t.id) === c.line || t.id === c.line));
    if (!line) return refuse("no_line", `No line ${c.line} in what was done with this person. Read them with \`${PRODUCT.tool.ask}\`: each line of \`done\` ends with its id.`);
    if (line.outcome === "planned" && (c.note !== undefined || live.has(line.id))) return refuse("correction", "The next action is not corrected: plan a new `next`, it replaces the one before. A planned line that is no longer the next action can be removed.");
    if (c.note !== undefined && line.outcome === "proposed") return refuse("correction", "A proposal's line is written from its facts: remove it, and log the proposal again with `done`.");
    if (c.externalId !== undefined && line.externalId) return refuse("correction", `Line ${c.line} already records \`${line.externalId}\`: its outside event is not changed.`);
  }

  let contactsNew = 0;
  let historyNew = 0;
  return store.tx(async () => {
    let person = known;
    let added = false;
    if (args.lead && !alreadyIn) person = await store.saveLead({ source, sourceId: leadId ?? ownLeadId(lead)!, ...lead }, nowIso, undefined, () => (added = true));
    let key = person!;
    if (args.signal) {
      const { kind, at, detail, externalId, amount, currency } = args.signal;
      const moment = signalMoment(args.signal, now);
      // The same act logged twice is one signal: the key is who, what and when in that source. With no moment given,
      // "when" is the day (and the amount), so a retry of the same sentence is still one signal.
      const when = at === undefined ? `${moment.slice(0, 10)}${amount === undefined ? "" : `:${amount}`}` : moment;
      await store.saveSignal({ person: key, kind, source, at: moment, detail, amount, currency: currency?.toUpperCase(), externalId: externalId ?? `${leadId ?? key}:${kind}:${when}` }, actor, nowIso);
    }
    // A phone number is a way to know somebody: whoever else holds it becomes this person (`Store.setPhone`).
    if (typeof factFields.phone === "string") key = (await store.setPhone(key, factFields.phone)) ?? key;
    // Somebody already in the book: what the `lead` block knows fills what is empty, never over what is held.
    if (alreadyIn) {
      const identity: Record<string, unknown> = one?.facts[0]?.identity ?? {};
      const held = factFields as Record<string, unknown>;
      for (const [field, value] of Object.entries(lead)) {
        if (typeof value !== "string" || !value) continue;
        const now_ = identity[field];
        if (now_) {
          if (String(now_).toLowerCase() !== value.toLowerCase()) keptAsItWas[field] = String(now_);
        } else {
          // A way to reach them is not in the identity when a record or a contact point holds it: ask the book, so that the
          // same sentence twice writes once.
          const kind = field === "linkedinUrl" ? "linkedin" : field;
          if (kind !== "email" && kind !== "phone" && kind !== "linkedin") {
            if (!FACT_FIELDS.includes(field) || held[field] !== undefined) continue;
            held[field] = value;
            filled.push(field);
          } else if (held[field] === undefined && contactValue(kind, value, args.facts?.country ?? lead.country) && (await store.findPerson(value)) !== key) {
            points.push({ kind, value: contactValue(kind, value, args.facts?.country ?? lead.country), source: "founder", confidence: "sure", seenAt: now.toISOString() } as (typeof points)[number]);
            filled.push(field);
          }
        }
      }
    }
    if (points.length) {
      const rows: ContactInput[] = points.map((c) => ({ person: key, kind: c.kind, value: c.value!, source: c.source, externalId: c.externalId ?? `${c.source}:${new Date(c.seenAt).toISOString()}`, confidence: c.confidence, detail: c.detail ?? null, seenAt: new Date(c.seenAt).toISOString() }));
      contactsNew = await store.saveContacts(rows, actor, by, nowIso);
    }
    for (const h of history) {
      const row: HistoryInput = { person: key, channel: h.channel, account: h.account, checkpoint: h.checkpoint, through: new Date(h.through).toISOString(), since: h.since ? new Date(h.since).toISOString() : null, messages: h.messages, actor, by };
      if (await store.saveHistory(row, nowIso)) historyNew++;
    }
    if (factFields.avatar !== undefined) factFields.avatar = (await store.savePhoto(key, photo ?? null)) ?? "none";
    for (const [field, value] of Object.entries(factFields)) await store.appendFact({ person: key, field, value: typeof value === "string" ? value : JSON.stringify(value), source: factsSource ?? null, actor, by, at: nowIso });
    for (const f of dealFacts(args.quote, args.offer)) await store.appendFact({ person: key, ...f, actor, by, at: nowIso });
    if (args.brief) {
      const brief = args.brief;
      const blocks: BriefBlock[] = BRIEF_BLOCK_IDS.flatMap((id) => (brief[id] ? [{ id, title: BRIEF_BLOCK_TITLES[id], input: "assistant" as const, text: brief[id]! }] : []));
      await store.appendBrief({ person: key, blocks: JSON.stringify(blocks), actor, by, model: null, at: nowIso });
    }
    const facts = (await loadPeople(store, now, key)).facts[0];
    const play = (facts ? rank(book, facts, now).playId : null) ?? NO_PLAY;
    const rows = new Map((await store.touches(key)).map((t) => [String(t.seq), t]));
    const removed = new Set<string>();
    // A corrected line is a new row, with its own id: the answer names it, so a second correction needs no new read.
    const corrected: Record<string, string> = {};
    for (const c of corrections) {
      // A line is named by the id the read tool gives; the stored row number still names it for what was read before.
      const old = rows.get(c.line) ?? [...rows.values()].find((t) => store.lineOf(t.seq) === c.line)!;
      // The line keeps its day, its channel, its owner and the moment it was first written: only the note changes, or the line goes.
      const seq = await store.appendTouch({ ...old, key: `${old.key}#${c.remove ? "removed" : "corrected"}:${nowIso}`, note: c.note ?? old.note, external_id: c.externalId ?? old.external_id, actor, by: c.collected || old.by === COLLECTOR ? COLLECTOR : by, supersedes: old.seq, removed: c.remove === true }, nowIso);
      if (c.remove) removed.add(String(old.seq));
      else if (seq !== null) corrected[c.line] = store.lineOf(seq);
    }
    const kept = [...rows.values()].filter((t) => !removed.has(String(t.seq)));
    // A day alone is its noon UTC, never later than now.
    const moment = (d: (typeof done)[number]) => (d.at ? (d.at.length === 10 ? Math.min(askedMoment(d.at), now.getTime()) : new Date(d.at).getTime()) : now.getTime());
    let skipped = 0;
    let doneSkipped = 0;
    // Whether this call wrote something a member did: after it, the plan that stood no longer stands (`nextActionOf`).
    let acted = corrections.length > 0;
    let nextSkipped = false;
    if (args.support) {
      const { asked, channel, since, waitingOn, severity, kind, owed, proof } = args.support;
      // A day alone is its noon UTC, never later than now: an answer logged the same morning still comes after it.
      const at = new Date(since ? Math.min(askedMoment(since), now.getTime()) : now.getTime()).toISOString();
      const outcome = waitingOn === "us" ? "replied" : "sent";
      // The same line at the same dated moment is one line; with no date, a request that already stands so is left as it is.
      const twice = since ? kept.some((t) => t.play === SUPPORT_PLAY && t.outcome === outcome && t.at === at) : openRequestOf(kept.map(touchOf))?.waitingOn === waitingOn;
      // The line that opens a request carries its proof: the customer's message, its channel and its moment.
      const asker = !openBefore && proof ? `customer:${proof.channel}:${new Date(askedMoment(proof.at)).toISOString()}` : null;
      const line = twice ? null : await store.appendTouch({ key: `${key}:${SUPPORT_PLAY}:${outcome}:${at}`, person: key, play: SUPPORT_PLAY, channel, outcome, note: supportNote(severity, kind ?? openBefore?.kind ?? null, asked, owed ?? false), owner: actor, actor, by, at, written_at: nowIso, external_id: asker }, nowIso);
      if (line === null) skipped++;
      else acted = true;
    }
    if (args.decision) {
      const { verdict, what, decidedBy } = args.decision;
      await store.appendTouch({ key: `${key}:${SUPPORT_PLAY}:decided:${nowIso}`, person: key, play: SUPPORT_PLAY, channel: args.support?.channel ?? openBefore!.channel, outcome: "decided", note: decisionNote(verdict, decidedBy, what), owner: decidedBy, actor, by, at: nowIso, written_at: nowIso, external_id: null }, nowIso);
      acted = true;
    }
    for (const d of [...done].sort((a, b) => moment(a) - moment(b))) {
      const at = new Date(moment(d)).toISOString();
      const said = d.proposal ? proposalNote({ ...d.proposal, reference: d.proposal.reference ?? null }) : (d.note ?? null);
      const note = d.outcome === "resolved" && d.settled ? settledNote(said) : said;
      // A sweep reads the same mailbox again: the same outside event, or the same thing at the same dated moment (said alike,
      // or saying nothing new), is one line. Two different things at one moment (two messages stamped alike) are two lines,
      // and so are two that one tool numbered differently, however alike (an `h:` number is ours, made of the payload: no proof).
      // The same outside event read again with its words, while its line holds none (logged at the send, before anybody read the message): the line takes them, as a correction.
      const blank = note && d.externalId ? kept.find((t) => t.external_id === d.externalId && !t.note) : undefined;
      if (blank) {
        await store.appendTouch({ ...blank, key: `${blank.key}#corrected:${nowIso}`, note, actor, supersedes: blank.seq, removed: false }, nowIso);
        blank.note = note;
      }
      const from = numberedBy(d.externalId);
      const another = (id: string | null) => from !== null && id !== d.externalId && numberedBy(id) === from;
      const sameMoment = d.at ? kept.filter((t) => t.channel === d.channel && t.outcome === d.outcome && t.at === at && !another(t.external_id)) : [];
      const twice = (d.externalId && kept.some((t) => t.external_id === d.externalId)) || sameMoment.some((t) => !note || (t.note ?? "") === note);
      const lineKey = d.externalId ? `${key}:ext:${d.externalId}` : `${key}:${d.channel}:${d.outcome}:${at}${sameMoment.length ? `:${createHash("sha256").update(note ?? "").digest("hex").slice(0, 12)}` : ""}`;
      // `resolved` closes the support request, and so does `let_be` when one is open (else it drops a sales next action); what is done for a verified customer while theirs is open is part of it: support lines. Every other line is a sales line, of the play the rules give now.
      const closing = d.outcome === "resolved" || (d.outcome === "let_be" && openBefore !== null);
      const line = twice ? null : await store.appendTouch({ key: lineKey, person: key, play: closing || helping ? SUPPORT_PLAY : play, channel: d.channel, outcome: d.outcome, note, owner: d.owner ?? actor, actor, by: d.collected ? COLLECTOR : by, at, written_at: nowIso, external_id: d.externalId ?? null }, nowIso);
      if (line === null) (skipped++, doneSkipped++);
      else if (!d.collected) acted = true;
    }
    // An answer owed to a verified customer is a support line, however long they have waited; a request left as it is leaves nothing to do either.
    // Either way the sales actions that stood, if any, go (one person, one place), every one of them: an older plan would stand again once the newest is gone.
    const support = args.next?.reason === "support" && customer?.verified === true;
    const letBe = openBefore !== null && done.some((d) => d.outcome === "let_be");
    let left = support || letBe ? (one?.facts[0]?.touches ?? []).filter((t) => !removed.has(t.id ?? "")) : [];
    for (let stood = nextActionOf(left); stood; left = left.filter((t) => t !== stood), stood = nextActionOf(left)) {
      const row = rows.get(stood.id ?? "");
      if (row) {
        await store.appendTouch({ ...row, key: `${row.key}#removed:${nowIso}`, actor, by, supersedes: row.seq, removed: true }, nowIso);
        acted = true;
      }
    }
    if (args.next) {
      const { channel, due, what, owner: whose } = args.next;
      const at = `${due}T12:00:00.000Z`;
      // The same plan logged again (a run done twice, an answer sent again) is one line: when the next action that stands
      // already says it, and nothing was done in this call, nothing is written.
      const stood = acted ? null : support ? (openBefore ? nextActionOf(requests) : null) : nextActionOf(one?.facts[0]?.touches ?? []);
      const same = stood !== null && stood.channel === channel && stood.note === what && stood.by === (whose ?? actor) && stood.at.toISOString() === at;
      // Noon UTC: the same calendar day from the Americas to Asia. Written after the things done, so it stands (`nextActionOf`).
      const written = new Date(now.getTime() + 1).toISOString();
      if (same) {
        skipped++;
        nextSkipped = true;
      } else await store.appendTouch({ key: `${key}:planned:${written}`, person: key, play: support ? SUPPORT_PLAY : play, channel, outcome: "planned", note: what, owner: whose ?? actor, actor, by, at, written_at: written, external_id: null }, nowIso);
    }
    const reloaded = await loadPeople(store, now, key);
    const after = reloaded.facts[0];
    // The reminder that stood before this call, and what became of it: never closed without the answer saying so.
    const stood = nextActionOf(one?.facts[0]?.touches ?? []) ?? nextActionOf(requests);
    const stands = nextActionOf(after?.touches ?? []) ?? nextActionOf(reloaded.support.get(key) ?? []);
    const reminder = !stood || !(args.done || args.next) ? null : stands?.id === stood.id ? "still set" : args.next ? `replaced by the one for ${args.next.due}` : "closed";
    const proof = args.support && after ? customerProofOf(after, now) : null;
    const { email: _e, emailKind: _k, ...id } = after?.identity ?? { email: null, emailKind: null };
    return {
      ok: true,
      person: key,
      who: after ? whoOut(after.identity) : "unknown",
      // A `done` whose every line was already there, or a `next` that already stood, saved nothing: never said saved beside `alreadyLogged`.
      saved: given.filter((g) => !(g === "done" && doneGiven.length && doneSkipped === done.length) && !(g === "next" && nextSkipped)),
      ...(points.length ? { contact: { given: points.length, new: contactsNew } } : {}),
      ...(args.history ? { history: { given: args.history.length, new: historyNew } } : {}),
      ...(leftPersonal ? { personal: { leftOut: leftPersonal, why: `Personal, not business (${decidedSo}): what was read there is not written.` } } : {}),
      ...(added ? { added: true } : {}),
      ...(Object.keys(corrected).length ? { lines: corrected } : {}),
      ...(skipped ? { alreadyLogged: skipped } : {}),
      ...(alreadyIn
        ? {
            alreadyInBook: "Somebody in the book already has this email or LinkedIn address: written to that person, no second row. Only what was empty was filled; to change what was kept, use `facts`.",
            ...(filled.length ? { filled } : {}),
            ...(Object.keys(keptAsItWas).length ? { kept: keptAsItWas } : {}),
          }
        : {}),
      ...(args.next
        ? { next: args.next, due: dueOut(args.next.due, today) }
        : args.done
          ? { next: stands ? { channel: stands.channel, due: stands.at.toISOString().slice(0, 10), what: stands.note } : "none" }
          : {}),
      ...(reminder ? { reminder: `reminder of ${stood!.at.toISOString().slice(0, 10)} ${reminder}` } : {}),
      ...(args.brief ? { briefBlocksLeftOut: BRIEF_BLOCK_IDS.filter((b) => !args.brief![b]) } : {}),
      // Who they are, after this write: what a brief's reading should have filled and did not.
      ...(args.facts || args.brief ? { stillUnknown: Object.entries(id).flatMap(([k, v]) => (v ? [] : [k])) } : {}),
      ...(args.next?.reason === "support" && !args.support && cfg.ranks
        ? { support: customer?.verified ? { lane: "A verified customer owed an answer: in the Support tab, with no card on the sales board while it is open, however long it waits. Close it with `done` outcome `resolved`." } : { flag: "customer unverified", missing: customer?.missing ?? [], lane: "Not a verified customer: this next action stays a sales line, on the board. If they asked for help, log the request with `support`: it then stands in the Support tab under \"customer unverified\"." } }
        : {}),
      ...(proof && !cfg.ranks ? { support: { lane: "In the Support tab, off the short list while the request is open. Close it with `done` outcome `resolved`." } } : {}),
      ...(proof && cfg.ranks
        ? {
            support: proof.verified
              ? { proof, lane: "A verified customer: in the Support tab, with no card on the sales board while the request is open, however long it waits. Close it with `done` outcome `resolved`." }
              : { proof, flag: "customer unverified", missing: proof.missing, lane: "Not a verified customer: the request stands in the Support tab under \"customer unverified\", and they have no card on the sales board while it is open." },
          }
        : {}),
    };
  });
}

export const LOG_DESCRIPTION = [
  // What an assistant reads first: when to call, and the everyday writes with their exact call.
  "Writes to the user's CRM (the book) about ONE person, signed with the user's name. Call it when the user says something happened with somebody (\"I talked to X\", \"X replied\", \"log that…\", \"note that…\") or sets a reminder about them. It contacts nobody: the call, the email or the message itself is made elsewhere, then logged here.",
  `"Log that I talked to X: <what was said>": \`{"person": "X", "done": {"channel": "call", "outcome": "talked", "note": "<what was said, a line or two>"}, "by": "human"}\`. \`person\` is what the user said: a name, a company, or both; an email address, a LinkedIn profile address or a key work too. No need to read them first: one person under that name is written to, and the answer's \`who\` says who it was; several, and the call is refused with the list to choose from.`,
  "`channel` is where it happened (`call`, `meeting`, `email`, `whatsapp`, `linkedin`, `chat`); `outcome` what came of it: `talked` (a call or a meeting held), `sent` (we wrote, no answer yet), `replied` (they wrote), `no_answer`, `booked` (a meeting is set), `declined` (they said no), `accepted` (they said yes: won). Give `at` when it was not just now. Add `next` (`channel`, `due`, `what`) in the same call when the user sets a reminder (\"…and I send her the price on Friday\") or says something is expected by a time (they want it next week, call back in a month): pick the day and say which you picked. When the user does not say where it happened, take the channel of their last line, else the likeliest: never hold the write back to ask.",
  `Somebody just met ("I met Jane Doe from Example Ltd", a first call), or not in the book: \`lead\` instead of \`person\`, with their \`name\` and whatever is known (\`email\`, \`company\`, \`linkedinUrl\`), and the same \`done\` or \`next\`. No need to check first: when only a name is known and somebody already carries it, the answer asks which one, and nothing is written.`,
  "THE REST IS REFERENCE. One call may carry several of the parts below. A refused call writes nothing and says why (`error`), with the next valid call when there is one (`fix`).",
  "Persona cards (the Personas page): `personas` `[{id, name, data}]`, alone in its call; each card given replaces the whole card.",
  "Who: `person`, somebody already in the book, or `lead`, somebody new, alone (they are added) or with the `signal` that brought them or a `support` request they made themselves. A whole list at once: `people`, up to 500 a call, alone or with one `signal` for all of them. A row that cannot be written (a phone that is not E.164, a field the book does not know, nobody named) is left out and said in `skipped` with why; the others are written. A lead not in the book yet is added; one whose email or LinkedIn address the book already holds is that person. Logging the same lead or signal again changes nothing.",
  `The user's own conversation (a mail thread, a call, a meeting: signal source \`${BY_HAND}\`, or no signal at all) may enter as a \`lead\` with \`done\`, \`next\` or \`brief\` alone and without \`lead.id\`.`,
  "`next`: the reminder to take with them: the channel, the day it falls on and one line saying what and why. A person has one reminder: a new one replaces it.",
  "`done`: what was done with them and what came back. Log it only once it happened, never before and never on a guess. It closes their reminder only when it fulfils it: on the reminder's channel, on its day or later, or `let_be`, `skipped`, `declined`, `resolved`; the answer says `reminder`: closed or still set. Give the following `next` in the same call when there is one. One thing, or a list of them: a story found whole (their reply, the meeting, the recap, the proposal, each follow-up) is logged as one dated line per event, never as one summary line. Give `externalId` when the event has one in its source: the same event read twice is then one line.",
  "A meeting held is `done` with channel `meeting` and outcome `talked`; its note says what they told us. A commercial proposal sent is `done` with outcome `proposed` and `proposal` (reference, amount, currency, what the amount buys, scope): it moves the person to the board's proposal column, puts the amount on their row and keeps them on the list until they answer. Never attach or paste the proposal's document: only those facts.",
  `\`correct\`: a past line of \`done\` put right, named by the id it ends with in \`${PRODUCT.tool.ask}\` (\`[line <id>]\`): \`note\` rewrites what the line says, \`remove\` takes out a line logged twice or that never happened, or a planned line that is no longer the reminder, \`externalId\` gives a line written without one the outside event it records. The old line stays in the ledger, superseded. Only to make the story true; never to hide something that happened.`,
  "`owner` (on `next`, and on each `done`): the owner whose it is, by key, when it is not the one holding the connection. Left out, it is the one holding the connection.",
  "`brief`: the one screen the user reads in the minute before contacting them. It starts from what was already exchanged with them: `read` names every channel of the workspace (`channels` in the person's answer) with the day it was read or `not read` and why, and `register` says how they are written to (language, tu or vous, greeting, how they write, how the user last wrote); a brief without them, or leaving a channel out, is refused (`no_register`, `register_parts`, `no_channels_read`, `channels_read`, `channel_missing`). It holds what they cannot see on the board, never a copy of the facts: the board shows those beside it. `open` lists what was asked or promised and is still unanswered, each with its message. The words (`opener`, `message`, `ask`) are optional: they are written when the user decides to act, in the person's language and `register`; the other blocks are in English. Each block has a maximum length; a block you have no ground for is left out, never filled with a guess. A new brief replaces the one before.",
  "`facts`: who they are, where a field was unknown or wrong, read from a page you can name (`source`): name, role, company, its site, country, city, language, persona (a persona id of the workspace), LinkedIn address. `avatar` is their photo for the board: a small copy you made, never a link, or `none` when their profile shows none. `stance` says how they stand to the purchase (`decides`, `uses`, `champion`, `unknown`) and `decider` who decides when it is not them (name, role; only with `uses` or `champion`). A study or a guess fills them only with its `source` (`brief hypothesis, to confirm`); the source never reaches a brief. Only the fields you give change. The answer lists under `stillUnknown` what the book still does not hold about them.",
  "`quote`: the deal's quote as it was sent: reference, currency, each priced part (`amounts`), the `options` after it, `validUntil` and where it was read (`source`). A new one replaces it. A call brief says no amount absent from it or from an approved offer.",
  "`offer`: a smaller step the owner said may be offered (name, amount, currency, `floor`, `validUntil`, `forObjections`), or `name: \"none\"` when he allows time with him only. Logged here it is a draft: the owner approves it himself on the board (`/approve?person=<key>`, signed in with Google) and only then may a brief say it. `approvedBy` is refused here, whoever calls (`human_only`). Never log an amount he did not say.",
  "`history`: how far one channel with somebody already in the book (a WhatsApp chat, a mailbox) was read, written by the kit's readers: the channel and its account (`<channel>:<our address or number>`), the last message read (`checkpoint`, its moment `through`), how many messages. What was said is never stored here: the brief reads the raw messages at use. The same checkpoint again writes nothing; a newer one stands in the person's answer under `channels`.",
  "`forget`: the user asks, in so many words, to delete or forget somebody (their right to be erased, a test row, a wrong person): `{\"person\": \"X\", \"forget\": true, \"by\": \"human\"}`. The person and everything the book holds about them is erased for good; one line with no personal data stays (when, which member). Only the workspace's owner; alone in its call. Never to tidy the story (`correct` does that) and never on a guess: several people under the name, and it is refused with the list.",
  "`personal`: the user says somebody is a friend or family, not business (\"X is personal\", \"my WhatsApp with X is personal\"): `{\"person\": \"X\", \"personal\": {\"channel\": \"all\"}, \"by\": \"human\"}`, or the one channel that is personal (`whatsapp`, `email`) when business is done with them on another. From then on nothing read there is written, no checkpoint moves, nothing is planned there, and every line that came from it leaves their story (superseded in the ledger, nothing deleted); somebody wholly personal is on no short list and no board. The person's answer says it under `personal`, with who said so and when. Only the user decides it, in so many words: never on a guess from how a conversation reads (refused `human_only`). Taken back with `off: true`. Alone in its call.",
  "`merge`: the book holds one human twice (two addresses, two accounts of the product). With `person`, the row that stays, `from` names the other and `because` the exact evidence (the same name and company, or a conversation that names both addresses; a name alike is not one). Everything `from` holds moves to `person`, its keys keep answering as `person`, and two product accounts stay two accounts on one person. `person`'s reminder stands; `from`'s only when `person` had none. Alone in its call; asked again, it changes nothing. With `apart: true` the two rows that carry one name are two people: nothing moves, and what needs a hand never lists the pair again.",
  "`signal`: what they did outside the product, with its date. It may be given with `person` as well as with `lead`. Any `kind` is kept. A payment is `kind: \"payment\"` with `amount` and `currency`: it is what \"who paid\" reads.",
  "`contact`: ways to reach them a source saw (a phone, an email, a LinkedIn profile, a site), each with its source, its moment, the message it was read in and how sure the match is. A point read under their own identity is `sure`, from strong context `likely`; a match only by a name or a group is `suggested`, and waits for the user (he answers with the same point as `sure`, or `wrong`, and `by: \"human\"`). A point never merges two people; one somebody else holds is shown to the user. Never from a paid lookup.",
  "SUPPORT IS NOT SALES. `support`: somebody asks for help (a question, a bug, a how-to, a cancel or a refund): what they asked in one line, the channel, `since`, who waits (`waitingOn`: `us` or `them`), the severity, its `kind`, and `owed` when we owe them a refund or a promise. To open a request: `askedBy: \"customer\"` and `proof`, their own message (when, which channel); what we noticed ourselves is never a request (refused `not_asked`), and a closed request opens again only by a message of theirs written after the close (refused `closed`). It is one line of its own, never a sales line. Log it again with the other `waitingOn` when we answer or they come back: the request moves, at `since`, or now when `since` is left out (with no `since`, a request that already waits on the same side is left as it is). It is accepted for anybody and never refused by the holdout. They leave the short list and the board for the Support tab while the request is open, however long it waits.",
  "A workspace with rules of its own (cases a member decides, money only they may raise, the reason of a reminder for a customer) may refuse a call under them: the refusal says why (`error`) and the valid call (`fix`); the resource `how-to` explains each.",
  "A `done` with outcome `resolved` closes their open request and brings them back to sales (as a churn risk when a signal remains); it is refused with `no_request` when they have none. When the request carried a debt (`owed`), say `settled: true` on it once the refund is paid or the promise kept; a `resolved` without it is listed as broken (`debt_unsettled`). While a verified customer's request is open, what is done for them is a line of that request (we wrote: we wait on them; they replied: they wait on us). Any other `done` is a sales line. What you write to a customer in support is an answer to what they asked, never a pitch.",
  "A `done` with outcome `let_be` is left as it is: nothing is sent, and nothing more is done by our choice. On an open request it closes it WITHOUT calling it resolved (never late, never a debt, no churn-risk mark from it) and drops every reminder, sales or support; with no request open it drops the reminder that stood. For a paying customer who has not written for about two weeks, about an old question or an old promise of ours: a quiet payer is left alone. Their next message reopens it (a request opens again only on a message of theirs written after the close).",
  `\`source\`: a channel any tool pushes to, alone in its call and about no one person: \`{channel, preset}\` or \`{channel, mapping}\` makes the channel or saves how its payloads are read (paths to who, when and what; \`${PRODUCT.tool.ask} {lane: "channels"}\` shows the samples that wait and the ready presets), and what waited is read with it. With \`person\`, \`{channel, handle}\` says that tool's own id is this person's. A pushed event only ever lands on somebody the book already holds by that exact email, phone, LinkedIn address or handle; the others wait under \`toConfirm\`.`,
].join("\n");
