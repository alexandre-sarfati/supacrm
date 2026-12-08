# The cold entrance: who is worth logging, and when a cold lead leaves

A cold lead is somebody who never signed up and did something public or answered a cold email. This file says what to read, who goes into the book, how not to log anybody twice, and when a cold lead leaves. Who is a buyer, which campaigns and which market map are this company's: the instance file (The ICP, Cold sources). How to write the brief: `brief.md`. One `log` a person: `lead` (`id` = their stable id in the source, and everything the source says: name, email, linkedinUrl, role, company, country, persona; the rest under `facts`), `signal` (`source`, `kind`, `at` with its time zone, `detail` in one line), and `next` when the action is clear. The same lead or signal logged again changes nothing; for somebody already in the book give `person` with the `signal`.

## The hour, in order

1. `ask` with no argument. The short list keeps 5 of the day's 15 new places for cold leads, by score.
2. **A campaign tool: read nothing yourself.** The book's connector reads it and writes the leads and signals itself. Your part is the rows it produced: a reply (`cold_email_replied`) or a "marked interested" (`cold_interested`) ranks P1 and reaches the to-do within the hour; write its brief and next action the same hour, a reply answered the next day is half lost.
3. **A market map: read nothing yourself.** `map.cjs` reads it in the day's first run, no model (`run.sh`; the map changes only when a read of it is paid, about weekly), keeps who passes the rule below and logs each (`lead` + `signal`); its last pass is `map-last.json` in the state folder, with what it left out and why. A new map lead reaches the to-do like any cold lead. In a session the founder attends, `node kit/map.cjs --dry` says what the next pass would log; read the map by hand (below) only to look at somebody the script left out.
4. For each cold lead on the to-do with no brief: read them as `brief.md`, The ladder, says, write the brief, plan the next action (the play's channel, carrying the first line). At most 5 new cold briefs a day: a founder edits 10 to 15 messages a day in all, and signups come first.
5. Nothing new in either source is a normal hour: write nothing.

## What the campaign connector does (so you can explain a row)

- Reads only this company's campaigns (the instance file, Cold sources, says how they are told apart from others sharing the workspace).
- Stores a person only when they clicked, replied or were marked interested, meeting booked, meeting completed or won since the last pass. An open stores nothing (mail clients open mail). Not interested, wrong person, lost, unsubscribed, bounced: nothing. An out-of-office reply is not a reply.
- The lead's facts hold the campaign's name, the step they answered, and the counts of opens, clicks and replies. The reply's text is not read unless the tool's key allows it (the instance file says): read it in the tool's inbox before writing the brief, and quote it.
- The campaign tool is never written to. Answering, pausing, tagging a lead there is a founder's act.

## A market map: what `map.cjs` reads

The market's id: the instance file's `map` (in `instances/<name>.json`) and Cold sources. The account that holds the market gives the script a key of its own (`MARKET_MAP_API_KEY` in the Keychain, service = the kit's name), so the unattended run reads it with no session and no OAuth. The script reads through the map's free SQL tool, small reads, never one big join (the `post` view is slow); by hand, the same:

```sql
-- 1. who is a buyer, with the card (label study_persona, probability 0.7 or more, not none)
select l.person, l.answer as persona, l.probability, p.name, p.headline, p.title, p.company, p.url, p.country, p.city, p.language, p.followers
from label l join person p on p.id = l.person
where l.label = 'study_persona' and l.answer <> 'none' and l.probability >= 0.7;

-- 2. what those people wrote since the last pass (give the time of your last pass)
select person, post, at, text, url from comment where at > '<ISO time>' and person in (...ids of read 1...);

-- 3. the posts those comments sit under, 80 ids at a time
select id, author, url, date, left(text, 400) as text from post where id in (...);
```

A person's own posts on our subject: read 3 with `author = <their id>` and a date in the last 14 days.

## Worth logging: all five, or do not log

1. **A card**: the map's persona label is one of the instance file's card ids at 0.7 or more, and its fit label is not a vendor, a mere user or "other". Read the headline yourself: a "Head of" on a payroll is not a buyer whatever the label says.
2. **A country the company sells to** (the instance file, The ICP).
3. **An act on our subject, 7 days old at most** when you log it: a post of theirs, a comment of ten words or more, or the keyword asked under a resource on the subject. A keyword under an offer on another subject is logged only when nothing better exists that day. A weak signal ranks P2 for 14 days: logged at day 10 it gives a founder four days.
4. **Their words, whole**: the comment as written, or the first 260 characters of the post, with the post's address and date. No words, no lead: the brief has nothing to open on.
5. **Not already ours, not excluded**: see No duplicates. Never log: the post's author for a comment under his own post, a praise-only or emoji comment, the same sentence posted by two accounts, a seller of a rival tool, somebody who sells to consumers.

At most 10 new map leads a day. More than a founder can write to is a list, not a pipeline.

## The call

```json
{
  "lead": {
    "id": "person:<their slug in the source>",
    "name": "…", "linkedinUrl": "…", "role": "…", "company": "…", "country": "fr", "city": "…", "language": "fr",
    "persona": "<a card id of the instance file>",
    "facts": { "headline": "…", "signal": "wrote_post | asked_resource | commented", "voice": "whose post it was",
               "postUrl": "…", "postDate": "2026-11-30", "postAbout": "six words on the post's subject",
               "theirWords": "their words, whole", "commentAt": "…", "market": "<the map's id>", "personaProbability": 0.93 }
  },
  "signal": { "source": "<the map's source name>", "kind": "public_post | public_comment", "at": "the exact time of the post or comment",
              "detail": "Under <author>'s post on <subject>: \"<their words, cut at 200 characters>\"" }
}
```

`detail` is the line the board shows as the reason: it must be readable alone, and it must not start with the date (the board adds it).

## No duplicates

- **Ask by name first.** One person can sit on two rows (a campaign lead by email and a map lead by LinkedIn address; a signup and a lead): before logging a new person or writing a cold brief, `ask` with their name, then with their LinkedIn address. Found as a signup: do not log a lead; log the `signal` on that `person`. Found as a lead: use the same `lead.id`. A reply to our cold email found on the other row changes the channel and the opener. [field 2026-12-03: 1 of 7]
- `lead.id` is the person's id in the source. The same id logged again updates the same lead.
- A signal is one act: same lead, same kind, same `at`. Give the comment's exact time, never "now", or each pass writes it again.
- The book merges two records that share an email or a LinkedIn address by itself. A map gives no email, so the check by name is yours. When you still see two rows, work the one with the reply and log `done` `skipped` on the other with a note naming the first.

## When a cold lead leaves

| What happened | What you log | What the pipeline does |
|---|---|---|
| They signed up | `done`, outcome `skipped`, note "signed up as <email>", on the lead; work the signup from then on | the signup is ranked on what they do in the product |
| They said no, or asked not to be contacted | `done`, outcome `declined`, their words in the note | parked for 90 days, off every list |
| Invitation not accepted in 14 days, or one message without an answer (the play's stop) | `done`, outcome `no_answer`, no `next` | off the to-do; a new signal brings them back |
| Reading their page shows they are not a buyer | `done`, outcome `skipped`, note saying what you read; correct `facts.persona` to `none` | fit C, leaves the list |
| Nobody contacted them and the signal is 14 days old | nothing | falls to P3 by itself and waits for a new signal |
| They answered | `done` `replied` with their words and the following `next` | stays on the list as an open conversation for 30 days |

Log `done` only for what happened. A cold lead is never deleted: the history is what stops a founder writing to them twice.

## The loop

Every Friday, read `ask` for the cold leads worked that week and count, per card and per kind of signal: contacted, accepted, answered, said no. At 30 contacted in one cell, change the order of the signals in the instance file and the rule above, with the date. Until then the order is a definition, not a result. [method, T3: Aaron Ross, *Predictable Revenue*: inbound and outbound get separate places in the day; a small daily number written by hand beats a long list]
