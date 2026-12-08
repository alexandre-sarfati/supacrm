---
name: crm-listen
description: "Use when the book must catch up with what happened: new mail, WhatsApp, LinkedIn, bookings or campaign replies not yet in the CRM, a stranger to attach or discard (to-confirm list), the market map's new buyers, or the collector looks stale (collect.cjs, reconcile.cjs, map.cjs). Not for briefing a person (crm-brief) or deciding what to do with them (crm-next-action)"
---

# Listen: what happened reaches the book

Use this skill when the book may be behind the channels. It writes facts only: who wrote, when, on which channel. It never decides a next action and never writes to a person.

Run every command from this skill's folder; `kit/` there is the shared kit (one copy for the three skills). The shared rules are `kit/SKILL.md`, Hard limits: read them before the first write of a session.

## The one command

```bash
node kit/collect.cjs --dry    # read every channel since its checkpoint and say what is new; writes nothing
node kit/collect.cjs          # the same, then one line per message in the book; a second run writes 0
```

It runs by itself every 5 minutes once the founder turned it on (`kit/run.sh enable`); `kit/run.sh status` says how old its last pass is. Run it by hand only when that pass is old or he asks.

Two commands follow it, both `--dry` first:

| When | Command |
|---|---|
| the to-confirm list holds strangers (`collect` says how many) | `node kit/reconcile.cjs`, then `--write` once he read the decisions; what it could not settle is a question in his `today.md` (`kit/next.cjs --due`), "same person" or "not them", answered in chat: `node kit/next.cjs --answer "<handle> A|B"` |
| the market map was read again (about weekly) | `node kit/map.cjs --dry`, then without: its buyers' public acts as cold leads and signals (`kit/cold.md`) |

## Reads and writes

| | |
|---|---|
| Reads | Gmail (his mailbox), WhatsApp (the bridge's store on this Mac), cal.com, LinkedIn and campaigns when this member holds them, the market map. Free reads only |
| Writes to the book | one `collected` line per message (channel, moment, a 12-word gist, its id), contact points, cold leads with their signal |
| Writes on this Mac | the state folder's `history/` (checkpoints, `to-confirm.json`, `reconcile.json`), `collected.jsonl`, `map.json` |

## Guard rules

- It contacts nobody, ever: no command here sends, books or calls.
- A friend's or a relative's conversation is not business, and only the founder says which: "X is personal" is one `log` (`{"person": "X", "personal": {"channel": "all"}, "by": "human"}`, `kit/human-decisions.md`), after which no reader opens it. A teammate's own numbers are listed in the instance file (`members.<member>.phones`) and never read.
- No paid lookup: never find a phone number or an email, never pay for a read of the market map. A channel without its key is said `not read`, and stays so.
- `not read` is not "nothing new": tell the founder which channel, with the doctor's fix (`kit/run.sh doctor`).
- Attach a conversation to a person only when `reconcile.cjs` does: a wrong attach mixes two people's past. Unsure is a question in his `today.md`, answered in chat (`next.cjs --answer "<handle> A|B"`).
- A line never closes or changes a next action.
- Never turn the collector or the schedule on or off: `run.sh enable` and `disable` are the founder's.

## Check

`kit/run.sh status`: "collector, last pass" under 20 minutes, no `not read`. Then, for one person: `node kit/fresh.cjs <person> --dry` shows each channel read.

Related: `crm-brief` (what was exchanged with one person), `crm-next-action` (what to do next).
