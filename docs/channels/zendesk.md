# Zendesk

A ticket opened, on the person the book already holds by that exact key. Event: `a trigger on ticket created`. Keys read: email, phone.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Zendesk (or ask your assistant: "connect the zendesk channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/zendesk?key=<the channel's key>`.
2. In Admin Center, open Apps and integrations, then Webhooks, then Create webhook, for a trigger or automation.
3. Endpoint URL: the channel's address without its `?key=…` part. Method POST, format JSON. Authentication: Bearer token, the key.
4. In Objects and rules, then Triggers, create a trigger with the condition Ticket is Created.
5. Action: Notify webhook, this webhook, and paste the body below.

### The trigger's JSON body

```json
{
  "event": "ticket.created",
  "ticket": {
    "id": "{{ticket.id}}",
    "title": "{{ticket.title}}",
    "description": "{{ticket.verbatim_description}}",
    "created_at": "{{ticket.created_at_with_timestamp}}",
    "status": "{{ticket.status}}",
    "via": "{{ticket.via}}",
    "url": "{{ticket.url}}"
  },
  "requester": {
    "id": "{{ticket.requester.id}}",
    "name": "{{ticket.requester.name}}",
    "email": "{{ticket.requester.email}}",
    "phone": "{{ticket.requester.phone}}",
    "organization": "{{ticket.organization.name}}"
  }
}
```

## Good to know

- Zendesk sends the body you write: keep the names of this one, the mapping reads them.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "requester.email",
  "phone": "requester.phone",
  "name": "requester.name",
  "at": "ticket.created_at",
  "kind": "event",
  "subject": "ticket.title",
  "text": "ticket.description",
  "externalId": "event + ticket.id",
  "lines": {
    "*": {
      "channel": "email",
      "outcome": "replied",
      "says": "Opened a Zendesk ticket"
    }
  }
}
```

The shape it reads is the one Zendesk's documentation shows: https://support.zendesk.com/hc/en-us/articles/4408886858138-Placeholder-reference-for-business-rules

Checked against that documentation on 2026-12-07.
