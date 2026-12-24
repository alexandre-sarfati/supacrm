# Merging two records of one person

Sometimes one human has two rows. You merge them with one call:

```json
{ "person": "omar.haddad@fernhill.example",
  "merge": { "from": "omar@home.example", "because": "Same name; the call named both addresses" },
  "by": "human" }
```

`person` is the row that stays. `from` moves into it. This is the merge a person asks for. Rows also
[merge by themselves](#rows-that-merge-by-themselves) when they share an email or a phone number.

## What is kept

Everything moves to `person`: accounts and leads, payments and other signals, the lines of what was said and done,
briefs, facts, emails, phone numbers, profiles, reading checkpoints and list rows. The old key, emails and profile
address now find `person`. A payment or a line that arrives later on the old address lands there too.

## Before and after, from a real run

Two sample rows, merged on Postgres:

| Field | Row that stays | Other row | After |
|---|---|---|---|
| name | Omar Haddad | Omar H | Omar Haddad |
| email shown | omar.haddad@fernhill.example | omar@home.example | omar.haddad@fernhill.example |
| emails kept | 1 | 1 | both |
| phone | none | +33600000001 | +33600000001 |
| LinkedIn profiles | omar-haddad-sample | omarh-sample | both, the first row's shown |
| role | VP Sales | Co-founder | VP Sales |
| company | Fernhill | Fernhill Studio | Fernhill |
| country, city | none | FR, Lyon | FR, Lyon |
| payments | 49 EUR | 20 EUR | 69 EUR, two payments |
| said and done | 1 call | 1 call | both calls |
| brief shown | written first | written last | the other row's; both are kept |
| reminder | email, 10 Dec | email, 5 Dec | email, 10 Dec |
| personal channels | linkedin | whatsapp | linkedin and whatsapp |
| told apart from | one namesake | another namesake | both namesakes |

The answer of the call says what no longer shows:

```json
"next": { "sales": "email, due 2026-12-10: Send the recap of record A" },
"dropped": { "sales": "email, due 2026-12-05: Send the recap of record B" },
"otherSaid": { "name": "Omar H", "email": "omar@home.example",
  "linkedinUrl": "https://www.linkedin.com/in/omarh-sample",
  "role": "Co-founder", "company": "Fernhill Studio" }
```

The same is written in the line the merge leaves on the person, so you can read it later.

## Which side wins

- **Who they are** (name, email shown, profile, role, company, place): the row that stays. An empty field is filled
  from the other row. A value written by hand beats one a source gave.
- **Accounts of your product** are different: an account's own values beat a lead's. With two accounts, both stay,
  and the rules read one of them: the paying one, else the one in trial, else one that paid, else the last used.
- **Other facts** (stance, decider, quote, offer, photo): the row that stays. A photo beats no photo.
- **Personal channels** and **people told apart**: added up. A merge never lifts a mark, and each member's mark stays
  theirs: only they take it back (or, once they are removed, whoever is in). Lines already written stay.
- **Brief**: the last one written shows. Both are kept.

A value a source gave stays that source's after a merge: a later read of the source updates it. What somebody wrote
by hand stays as written. Rows merged before 7 Dec 2026 may still hold a source's value saved as written by hand:
change it with `facts`.

## The reminder

One person has one next action. The reminder of `person` stays. The other row's reminder is used only when `person`
had none. A dropped reminder is named in `dropped`. Its line stays in the database, marked as removed. Sales and
support reminders are handled apart.

## Rows that merge by themselves

Two rows become one without anybody asking when a source gives one of them the other's email or LinkedIn
address, or when somebody gives one of them the other's phone number. Everything in the table above holds: what is
kept, which side wins, the reminder, the marks. What differs:

- **Which row stays.** The one with an account in your product. Between two leads: for an email or a LinkedIn
  address, the row that already held it; for a phone number, the person you gave it to.
- **Two accounts** of one product are never merged this way.
- **No answer to read.** The line the merge leaves on the person says why (`both hold the same phone number`) and
  what was not kept, the other row's values and reminder. It is signed `book`.
- **Told apart** stops it: two rows said to be two people are never merged by themselves, whatever they come to
  share. Only `merge`, asked for, joins them.

## Asked again

Merging the same two rows again, in either direction, or a row into itself, writes nothing. The answer is
`alreadyMerged`.

## Can it be undone?

**No.** There is no unmerge. The rows are moved to `person`, and the book does not record which row each one came
from. To go back you need a database backup from before the merge. If you are not sure, do not merge: use
`"apart": true` to say they are two people, or leave them as they are.
