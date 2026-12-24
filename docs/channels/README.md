# Channels

Anything that can send a webhook plugs in and writes in the book. One address per tool, one mapping that says where the person is in what the tool sends, and the book's own exact keys decide the rest.

```
POST https://<your app>/in/<workspace>/any/<channel>?key=<the channel's key>
```

- `<channel>` is a name you choose: `typeform`, `support-inbox`, `my-backend`. Lower case letters, digits and dashes.
- The body is any JSON (or a form). A request that carries several events is read event by event (`each`).
- The key is the channel's own, made from one secret of the workspace. Copy the whole address from the **Channels** page of the app. A tool that cannot put a key in the address can send it as a bearer token, as the password of basic auth, in an `X-Channel-Key` header, or sign the body with it (`X-Signature-256`, HMAC SHA-256 in hex).

## What happens to an event

1. **Mapped.** The channel's mapping reads the person's keys (email, phone, LinkedIn address, the tool's own id), when it happened, what kind of event it is, and the first words of what they wrote.
2. **Matched on exact keys only.** An email, a phone number, a LinkedIn address or a tool's id the book already holds for exactly one person. Never a name, never a guess.
3. **Landed.** One line in that person's timeline, written once however many times the tool sends it. The keys the event carried that the book did not have yet are kept on the person.
4. **Or kept to confirm.** Somebody the book does not hold, or a key two people hold, is not written anywhere in the book and creates nobody. They wait under **To confirm**, on the Channels page and for your assistant (`supacrm_ask {lane: "channels"}`). Add them, or say whose key it is, and what waited lands by itself. With the local kit, `kit/reconcile.cjs` reads the same list through the book and settles it with the strangers of the other channels: one to-confirm path.

What they wrote does not go in the book: a line keeps its first twelve words. The last five payloads of each channel are kept beside the mapping, so that it can be written and fixed; older ones are dropped. An event the tool marks `private` (a team note) keeps none.

## Ready mappings

| Tool | What lands | Keys read |
| --- | --- | --- |
| [Calendly](calendly.md) | A meeting booked or cancelled | email, phone when text reminders are on |
| [Typeform](typeform.md) | A form filled | email and phone, from the form's email and phone questions |
| [Tally](tally.md) | A form filled | email and phone, from the form's email and phone fields |
| [Stripe (customer)](stripe-customer.md) | A customer created in Stripe | email, phone |
| [Stripe (checkout)](stripe-checkout.md) | A checkout completed | email, phone when the checkout asks it |
| [Intercom](intercom.md) | A conversation started or answered by them | email, Intercom's contact id |
| [Crisp](crisp.md) | A chat message from a visitor | Crisp's session id; the email or phone once the visitor gives it |
| [Chatwoot](chatwoot.md) | A chat message from a contact, and your team's answer | email, phone, Chatwoot's contact id |
| [Zendesk](zendesk.md) | A ticket opened | email, phone |
| [HubSpot](hubspot.md) | A contact enrolled in a HubSpot workflow | email, phone |
| [Pipedrive](pipedrive.md) | A person created in Pipedrive | email, phone |
| [lemlist](lemlist.md) | A reply or an interest in a lemlist campaign | email, phone, LinkedIn profile |
| [Smartlead](smartlead.md) | A reply to a Smartlead campaign | email |
| [Aircall](aircall.md) | A call, with its length | phone, the email of a saved contact |
| [Ringover](ringover.md) | A call, with its length | phone |
| [Slack](slack.md) | A message in a shared channel | Slack's user id |
| [Telegram](telegram.md) | A message to your bot | Telegram's user id; the phone when they share their contact |
| [Zoom](zoom.md) | Somebody joined a Zoom meeting | email, when Zoom shows it |
| [Google Forms](google-forms.md) | A form filled | email |

Connect one on the Channels page, or ask your assistant: "connect the calendly channel". A channel named like a ready mapping starts with it.

Apollo sends no webhook with a fixed shape: bring its people in with a file (below).

## Any other tool

1. Create the channel (Channels page, or `supacrm_log {source: {channel: "my-tool"}}`) and point the tool's webhook at its address.
2. Let it send one event. With no mapping yet, it waits in the channel's inbox.
3. Ask your assistant to map it: it reads the waiting payload (`supacrm_ask {lane: "channels"}`), proposes a mapping and saves it (`supacrm_log {source: {channel, mapping}}`). What waited is read at once. You can also write the mapping yourself on the Channels page.

## A mapping

A mapping is JSON: each field is a path in the payload.

```json
{
  "email": "data.customer.email | data.email",
  "phone": "data.customer.phone",
  "name": "data.customer.first_name + data.customer.last_name",
  "at": "created_at",
  "kind": "type",
  "text": "data.message",
  "subject": "data.form.title",
  "externalId": "id",
  "lines": {
    "form.submitted": { "channel": "event", "outcome": "replied", "says": "Filled the contact form" },
    "*": null
  }
}
```

| Field | What it holds |
| --- | --- |
| `email`, `phone`, `linkedin` | The person's keys. At least one of these or `handle`. |
| `handle` | The tool's own id of the person (a Slack user id, a Stripe customer id). A key once somebody said whose it is. |
| `name` | Shown under To confirm. Never used to match. |
| `at` | When it happened: an ISO date, or a unix time in seconds or milliseconds. |
| `kind` | The event's type, to choose the line. |
| `text` | What they wrote. Only its first twelve words are kept. |
| `subject` | What it is about (a form's title, a meeting's name). |
| `externalId` | The event's id: the same id twice is one line. |
| `each` | The list of events, when one request carries several. |
| `account`, `owners` | When the tool serves several accounts of yours (two LinkedIn accounts, two mailboxes): `account` is the path to the one the event came through, and `owners` says whose each one is, its value then the member's key (`{ "acc_1": "marie" }`). The event is then that member's line; an account not named is the workspace's own. |
| `lines` | Per `kind`, the line to write: `channel` (`email`, `linkedin`, `call`, `meeting`, `whatsapp`, `chat`, `event`), `outcome` (`replied`, `sent`, `booked`, `talked`, `no_answer`), `says` (the line's words), and optionally `signal` (a signal of your rulebook). `*` is every other kind; `null` leaves a kind out. `from` (`them` or `us`) says whose act a call or a meeting was, shown on the person's page: put the payload's direction in `kind` (`"kind": "event + data.direction"`) and give each direction its line. Without it a `replied` or `booked` line is theirs and the others are ours. |

Paths:

- `a.b.c` and `a.list[0].c`: as the payload is written.
- `fields[type=email].value`: the first item of a list whose `type` is `email`. On an object it is a condition: `data[direction=inbound].from_number`.
- `items[].email`: the first item that has one.
- In a condition, `null` fits a value that is empty or absent (`data[answered_at=null].status`), and `@path` is the value found at that path of the event: `message.contact[user_id=@message.from.id].phone_number` is the number only when the contact shared is the sender's own.
- `a | b`: `a`, or `b` when `a` is empty.
- `a + b`: both, joined by a space. `"words"` is written as it is.

## When a ready mapping changes

A channel keeps following its ready mapping as long as nobody edited it, including a channel connected before the change. Settings added beside it (`owners`, a kind of event of your own) are kept on top of the new one. A mapping where something was changed or taken out is read exactly as saved; the channel then says, on the Channels page and to your assistant, which settings of the ready mapping changed since. One exception: kinds of your own are not moved onto a new mapping that reads `kind` differently, and the channel says so the same way.

What is already in the book stays as it was written. Where a new mapping reads an event your tool was not told to send (Ringover `call.missed`, Stripe `checkout.session.async_payment_succeeded`, BeReach `message.received`), the channel says which to add.

## Calls from two tools

[Two call tools, one person](two-call-tools.md): a phone tool and an AI caller send their calls, both land on the same
person. Two requests to copy, and what comes back.

## Files

The Channels page also takes a file: a CSV of your own, or the people export of HubSpot, Pipedrive, Salesforce, Attio or Apollo, with the column names those tools write. A row needs an email or a LinkedIn address. Somebody the book already holds is left as they are.
