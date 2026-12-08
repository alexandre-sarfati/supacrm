# <Company>: the instance

Copy to `~/.gtmsync/instances/<workspace>.md` (and `example.json` to `<workspace>.json` beside it), fill, keep both out of git. Everything true of your company only lives here; the kit's other files name no company and send the assistant to "the instance file" for it. Every value below is an illustration.

## Founders

| Founder | Owner key | Mailbox | Booking link |
|---|---|---|---|
| Ada Founder | `ada` (a key of the book's `owners`) | ada@acme.example | `cal.com/ada/intro` |

Inside mail (never a sales conversation): `@acme.example`. Each member's own numbers (`members.<member>.phones` in `instance.json`): a chat with a teammate is never read. Time zone: Europe/London. Where the team is told what matters (the book's notifier): Slack #sales.

## Signatures

One row a signature of `instance.json`: when it is used, and what it reads. Its optional `spoken` (`{"fr": …, "en": …}`) is where the founder is from in a few words a voice can say ("acme.example, the invoicing tool for agencies"): a call brief introduces the voice with his full name (`founder`) and the `spoken` of the signature the person's lines show (`seen`), else the product's name.

## Offers and rules of this company

- Offers: only what a person's `offers` rows say, or the standing ones you list here with their end date.
- Channels: every place the team talks to or about a person lives in ONE list, the workspace's config (`channels`: an id and how to read it), served with each person by `ask`. A new tool is one line there; say here only which local tool opens each one.
- Voice: the path of each founder's voice file (how he writes, with real messages he sent per channel), loaded before any message is written (`followup.md`, How it is written). What the product is: the address of its live home page, read when a person asks; no pitch is written in this file.
- The quiet before a first charge: who decided it, and what the product itself sends before a charge.
- What is never said (a competitor's name, a claim legal refused), countries not sold to, the only sender allowed.
- Paid reads, if any: which tool, how many credits each `briefDepth` allows.
- Claims a person decides (`human-decisions.md`): who decides each kind, whether a neutral acknowledgement may be drafted before the decision (default: no), and what your product's own assistant does with these claims today.

## Fact check: what your product's own fields may be quoted for

What the feed serves under `fromTheProduct` for one person, what each count really counts, and the artefacts already met (a timestamp that means something else, a monthly figure that hides a yearly plan).

`kit/brief.md` names seven parts of one person's answer by role. Give each its field, or write "none" (example: Acme, an invoicing tool):

| Role in `brief.md` | Field under `fromTheProduct` | What it counts |
|---|---|---|
| results | `invoicesPaid` | invoices their customers paid through Acme, by state now |
| who answered | `payers` | the customers who paid or wrote back: name, company |
| refusals | `blockedAtLimit` | actions refused for lack of a plan, one row a day, with what asked |
| searches | `lookedUp` | what they looked for, in their own words, with the day |
| lists | `folders` | the groups they made, by the name they gave each |
| saved people | `clients` | the customers they added, newest first |
| own profile | `connectedAccount` | the account they connected, with its name |


All seven are read to decide (whom, when, which angle, which question, which help) and written in the brief's English blocks with their use. None is recited in `opener`, `message` or a draft, and no name from *who answered*, *lists* or *saved people* is (`kit/followup.md`). The two exceptions are a notice and our own fault said at the grain of a kind.

## Cold sources

- Campaign tool: which campaigns are yours, whether the key reads reply texts.
- Market map: its id, the account that holds it, the persona and fit labels.
- The subject a public act must be about to count.

## Calls

Which contacts are tests (the book keeps only calls with somebody it holds). Which call tool: `callTool` in the local file (`~/.gtmsync/instance.json`), never here.

## Playbook numbers

What `playbook.md`'s words mean for your product ("the first setup step", "real use", "heavy"), the plays your catalogue adds, and what you measured.

## The ICP

The company (a membership test knowable before contact, countries included), then one card a persona: an id (what `lead.persona` takes), found by, why now, what they say, not this card.

The cards a script reads (the call brief, `kit/call.cjs`) are also in the instance's JSON, under `cards`: `{id, offer, name, label, stance, objections}`. A card a call brief uses holds 3 to 7 `objections`, each `{id, heard, acknowledge, question, proofKinds, smallerStepKind}`, the words in each language the founder calls in (`{"fr": …, "en": …}`); `question` empty and `instead` for an objection answered without one. An optional `bridge` is the short sentence said before its proof ("To compare, a benchmark."). `proofKinds` picks the proofs logged with the deal's quote (`quote.proofs[].kind`); `smallerStepKind` is one of `approved_offer` (the owner's approved offer for that objection, else time with him and no amount), `date`, `one_sentence`, `half_page`, `quote_option`, `written_then_call`, `owner_callback`. No card id, name or label ever reaches a call.
