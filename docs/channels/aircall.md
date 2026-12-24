# Aircall

A call, with its length, on the person the book already holds by that exact key. Event: `call.ended`. Keys read: phone, the email of a saved contact.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Aircall (or ask your assistant: "connect the aircall channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/aircall?key=<the channel's key>`.
2. In the Aircall Dashboard, open Integrations & API.
3. Install the Webhook integration.
4. Name it, paste the channel's address as its URL, tick `call.ended`, then Add Webhook.

## Good to know

- A call is on whoever the book holds by that phone number, whichever way it went.
- A call nobody answered is written as no answer, not as a conversation. The seconds count from the start, ringing included.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "phone": "data.raw_digits",
  "email": "data.contact.emails[0].value",
  "name": "data.contact.first_name + data.contact.last_name",
  "at": "data.started_at",
  "kind": "event + data.direction + data[answered_at=null].status",
  "subject": "data.duration + \"s\"",
  "externalId": "data.id",
  "lines": {
    "call.ended inbound": {
      "channel": "call",
      "outcome": "talked",
      "says": "Called us (Aircall)",
      "from": "them"
    },
    "call.ended outbound": {
      "channel": "call",
      "outcome": "talked",
      "says": "We called them (Aircall)",
      "from": "us"
    },
    "call.ended inbound done": {
      "channel": "call",
      "outcome": "no_answer",
      "says": "They called, no answer (Aircall)",
      "from": "them"
    },
    "call.ended outbound done": {
      "channel": "call",
      "outcome": "no_answer",
      "says": "We called them, no answer (Aircall)",
      "from": "us"
    },
    "*": null
  }
}
```

The shape it reads is the one Aircall's documentation shows: https://developers.aircall.io/api-references

Checked against that documentation on 2026-12-07.
