# Calls from two tools on one person

Your phone tool and your AI caller both send their calls to supacrm. Both end up on the same person. This page is the
whole thing, on the invented demo people: Chloé Martin, whose number is `+33199001142`.

The two tools here are [Ringover](ringover.md), which has a ready mapping, and an AI caller of your own, which can be
any tool that posts JSON.

## 1. Start supacrm

```bash
git clone https://github.com/alexandre-sarfati/supacrm && cd supacrm
docker compose up -d --wait
docker compose exec supacrm pnpm -s cli key demo alexandre   # your key, shown once
```

Or [from source](../self-host.md#self-host-in-a-minute).

## 2. Open one door per tool

```bash
KEY=bk_…                      # your key
APP=http://localhost:3405
call() { curl -s $APP/mcp -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":$1}"; echo; }

call '{"name":"supacrm_log","arguments":{"source":{"channel":"ringover"}}}'

call '{"name":"supacrm_log","arguments":{"source":{"channel":"ai-caller","mapping":{
  "phone":"call.to", "at":"call.started_at", "kind":"event", "text":"call.summary", "externalId":"call.id",
  "lines":{"call_ended":{"channel":"call","outcome":"talked","says":"AI caller spoke with them","from":"us"},"*":null}}}}}'
```

You can also just ask your assistant: "connect the ringover channel". The `ai-caller` mapping names where your tool's
JSON holds the number, the summary and the call's id. Change the paths to match what yours sends
([how a mapping is written](README.md#a-mapping)).

Now open `http://localhost:3405/channels`, sign in with your key, and copy the two addresses:

```bash
RINGOVER='http://localhost:3405/in/demo/any/ringover?key=ck_…'
AICALLER='http://localhost:3405/in/demo/any/ai-caller?key=ck_…'
```

## 3. Send one call from each

The first is what Ringover sends when a call ends, cut to the fields supacrm reads. With no `start_time`, the call is
dated when it arrives.

```bash
curl -s "$RINGOVER" -H 'content-type: application/json' -d '{
  "event": "hangup",
  "data": { "call_id": 7001, "direction": "inbound", "from_number": "33199001142", "duration_in_seconds": 184 }
}'; echo

curl -s "$AICALLER" -H 'content-type: application/json' -d '{
  "event": "call_ended",
  "call": { "id": "ai-001", "to": "+33 1 99 00 11 42", "summary": "She confirmed Monday for the rollout and asked for the price of support" }
}'; echo
```

The answers. A sender is told only that its event arrived, never about whom; the Channels page says what became of each:

```json
{"ok":true,"events":[{"externalId":"7001","status":"received"}]}
{"ok":true,"events":[{"externalId":"ai-001","status":"received"}]}
```

## 4. Read Chloé back

```bash
call '{"name":"supacrm_ask","arguments":{"person":"chloe@atelier-onze.example"}}'
```

Or, in a terminal: `docker compose exec supacrm pnpm -s cli ask demo chloe@atelier-onze.example`. The two calls are in
`done`, newest first:

```json
"done": [
  "2026-12-24T12:13Z call talked: AI caller spoke with them: \"She confirmed Monday for the rollout and asked for the price of…\" [line l6041dab312]",
  "2026-12-24T12:13Z call talked: Called us (Ringover) (184 s) [line la22216b676]",
  "2026-12-23T11:30Z chat replied: The client loved the Loom, can we start the rollout on Monday? [line le9937913e9]"
]
```

## What happens when

| You send | What supacrm does |
| --- | --- |
| The same call twice (same `call_id` or `id`) | `"duplicate":true`. No second line. |
| `ringing`, then `hangup`, for one Ringover call | `ringing` is `skipped` (the mapping leaves it out). `hangup` lands. |
| `+33 1 99 00 11 42`, `0033199001142`, `+33 (0)1 99 00 11 42` | The same number. It lands. |
| `01 99 00 11 42`, with no country code | `stranger`: it waits under To confirm. supacrm does not guess the country. Set your tool to send `+33…`. |
| A number nobody in the book holds | `stranger`: it waits under To confirm. Nobody is added. |
| No number at all, or `anonymous` | `skipped`: there is nobody to put it on. |

On a workspace of your own that adds new people by itself (`OWNER_KEY`), an unknown number with its country code adds
that person instead of waiting.

Each door keeps its own call ids. If two tools report the very same conversation, you get one line from each.

To see what waits: `call '{"name":"supacrm_ask","arguments":{"lane":"channels"}}'`.
