# Pipedrive

A person created in Pipedrive, on the person the book already holds by that exact key. Event: `create person (webhooks v2)`. Keys read: email, phone.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Pipedrive (or ask your assistant: "connect the pipedrive channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/pipedrive?key=<the channel's key>`.
2. In Pipedrive, open Settings, then Tools and apps, then Webhooks.
3. Create new webhook: event action `create`, event object `person`, endpoint URL the channel's address.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "data.emails[primary=true].value | data.emails[0].value",
  "phone": "data.phones[primary=true].value | data.phones[0].value",
  "name": "data.name",
  "at": "meta.timestamp",
  "kind": "meta.action + meta.entity",
  "externalId": "meta.id",
  "lines": {
    "create person": {
      "channel": "event",
      "outcome": "replied",
      "says": "Created in Pipedrive"
    },
    "*": null
  }
}
```

The shape it reads is the one Pipedrive's documentation shows: https://pipedrive.readme.io/docs/webhooks-v2-migration-guide

Checked against that documentation on 2026-12-07.
