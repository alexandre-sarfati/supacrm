# Intercom

A conversation started or answered by them, on the person the book already holds by that exact key. Event: `conversation.user.created, conversation.user.replied`. Keys read: email, Intercom's contact id.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Intercom (or ask your assistant: "connect the intercom channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/intercom?key=<the channel's key>`.
2. In Intercom's Developer Hub, open your app (or create one).
3. Configure, then Webhooks: paste the channel's address as the endpoint URL.
4. Add the topics `conversation.user.created` and `conversation.user.replied` (the app needs the Read conversations permission).
5. Save.

## Good to know

- A visitor with no email is known by Intercom's contact id only: they wait under To confirm until that id is said theirs.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "data.item.conversation_parts.conversation_parts[0].author[type=user].email | data.item.conversation_parts.conversation_parts[0].author[type=lead].email | data.item.source.author[type=user].email | data.item.source.author[type=lead].email",
  "name": "data.item.conversation_parts.conversation_parts[0].author[type=user].name | data.item.conversation_parts.conversation_parts[0].author[type=lead].name | data.item.source.author[type=user].name | data.item.source.author[type=lead].name",
  "handle": "data.item.conversation_parts.conversation_parts[0].author[type=user].id | data.item.conversation_parts.conversation_parts[0].author[type=lead].id | data.item.source.author[type=user].id | data.item.source.author[type=lead].id",
  "at": "created_at",
  "kind": "topic",
  "text": "data.item.conversation_parts.conversation_parts[0].body | data.item.source[author.type=user].body | data.item.source[author.type=lead].body",
  "subject": "data.item.source.subject",
  "externalId": "id",
  "lines": {
    "conversation.user.created": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Started a conversation in Intercom"
    },
    "conversation.user.replied": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Replied in Intercom"
    },
    "*": null
  }
}
```

The shape it reads is the one Intercom's documentation shows: https://developers.intercom.com/docs/references/webhooks/webhook-models

Also read: https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/conversation

Checked against that documentation on 2026-12-07.
