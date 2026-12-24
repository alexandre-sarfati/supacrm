# Ringover

A call, with its length, on the person the book already holds by that exact key. Event: `call.ended (hangup), call.missed (missed)`. Keys read: phone.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Ringover (or ask your assistant: "connect the ringover channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/ringover?key=<the channel's key>`.
2. Create an API key in the Ringover dashboard: Developer, then API keys.
3. Create the webhook: POST https://public-api.ringover.com/v2/webhooks with the header `Authorization: <the API key>` and the body {"target_url": "the channel's address", "events": ["call.ended", "call.missed"]}.

## Good to know

- The person is the caller of an inbound call and the number dialled of an outbound one.
- A missed incoming call is written as no answer. If Ringover also sends its hangup, the event that arrives first is the line. An outgoing call nobody picked up reads as a call: the seconds say how long.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "phone": "data[direction=inbound].from_number | data.to_number",
  "at": "data.start_time",
  "kind": "event + data.direction",
  "subject": "data.duration_in_seconds + \"s\"",
  "externalId": "data.call_id",
  "lines": {
    "hangup inbound": {
      "channel": "call",
      "outcome": "talked",
      "says": "Called us (Ringover)",
      "from": "them"
    },
    "hangup outbound": {
      "channel": "call",
      "outcome": "talked",
      "says": "We called them (Ringover)",
      "from": "us"
    },
    "missed inbound": {
      "channel": "call",
      "outcome": "no_answer",
      "says": "They called, no answer (Ringover)",
      "from": "them"
    },
    "*": null
  }
}
```

The shape it reads is the one Ringover's documentation shows: https://developer.ringover.com/web/openapi_public.yml

Checked against that documentation on 2026-12-07.
