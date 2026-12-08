# Crisp

A chat message from a visitor, on the person the book already holds by that exact key. Event: `message:send, session:set_email, session:set_phone`. Keys read: Crisp's session id; the email or phone once the visitor gives it.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Crisp (or ask your assistant: "connect the crisp channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/crisp?key=<the channel's key>`.
2. In Crisp, open Settings, then Website settings, then your website.
3. Advanced configuration, then Web Hooks: add a web hook with the channel's address as its endpoint.
4. Tick `message:send`, `session:set_email` and `session:set_phone`.

## Good to know

- A chat message carries no email: Crisp sends the email once, when the visitor gives it (`session:set_email`). From then on the session is theirs and its messages land, the earlier ones too.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "data.email",
  "phone": "data.phone",
  "handle": "data.session_id",
  "name": "data.user.nickname",
  "at": "data.timestamp | timestamp",
  "kind": "event",
  "text": "data.content",
  "externalId": "event + data.session_id + data.fingerprint | event + data.session_id",
  "lines": {
    "message:send": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Wrote in the Crisp chat"
    },
    "session:set_email": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Gave their email in the Crisp chat"
    },
    "session:set_phone": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Gave their phone in the Crisp chat"
    },
    "*": null
  }
}
```

The shape it reads is the one Crisp's documentation shows: https://docs.crisp.chat/references/web-hooks/v1/

Checked against that documentation on 2026-12-07.
