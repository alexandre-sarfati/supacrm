# Chatwoot

A chat message from a contact, and your team's answer, on the person the book already holds by that exact key. Event: `message_created, message_updated`. Keys read: email, phone and Chatwoot's contact id.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Chatwoot (or ask your assistant: "connect the chatwoot channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/chatwoot?key=<the channel's key>`.
2. In Chatwoot, open Settings, then Integrations, then Webhooks (Configure), then Add new webhook.
3. Webhook URL: paste the channel's address. Events: tick `Message created` and `Message updated`, nothing else. Create webhook.
4. Chatwoot shows the webhook's secret (also in its edit form). Copy it, open the Chatwoot channel on the Channels page and save it under The tool's own secret: from then on a call Chatwoot did not sign is refused.
5. Write in a chat as a contact with an email or a phone number: the line shows on the Channels page within seconds, on the person the book holds by it (somebody new is added or waits under To confirm, as your New people setting says).

## Good to know

- Left out: private notes (their payload is not kept either), bot messages, Chatwoot's own messages (the email box, out of office), a conversation resolved or assigned. A bot's answer is not your answer, so the person still waits for one.
- An agent's answer is a line of yours. To say which member each agent is, add to the mapping `"owners": { "nadia@your.domain": "<member key>" }`.
- A website visitor with no email and no phone waits under To confirm with the nickname Chatwoot gave them. Once they type their email in the chat's email box, they are found by it and the earlier messages land too. An email that reaches Chatwoot another way (an agent types it, your site sets it) is read with their next message.
- Self-hosted Chatwoot refuses to call a private address: to reach supacrm on your own machine or network, set `SAFE_FETCH_ALLOW_PRIVATE_NETWORK=true` in Chatwoot's environment and restart it. Its webhook form also refused a private IP address: give supacrm a host name.
- On Chatwoot Cloud, webhooks are on paid plans. Chatwoot does not send a failed delivery again.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "conversation.meta.sender.email",
  "phone": "conversation.meta.sender.phone_number",
  "handle": "conversation.meta.sender.id",
  "name": "conversation.meta.sender.name",
  "account": "[sender.type=user].sender.email",
  "at": "created_at",
  "kind": "event + message_type + private + sender.type + [content_type=input_email].content_type",
  "text": "[message_type=incoming].content | [message_type=outgoing].content",
  "externalId": "event + id",
  "lines": {
    "message_created incoming false": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Wrote in Chatwoot"
    },
    "message_created outgoing false user": {
      "channel": "chat",
      "outcome": "sent",
      "says": "We answered in Chatwoot"
    },
    "message_updated template false input_email": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Gave their email in Chatwoot"
    },
    "*": null
  }
}
```

The shape it reads is the one Chatwoot's documentation shows: https://www.chatwoot.com/hc/user-guide/articles/1677693021-how-to-use-webhooks

Also read: https://github.com/chatwoot/chatwoot/blob/v4.21.0/app/listeners/webhook_listener.rb, https://github.com/chatwoot/chatwoot/blob/v4.21.0/lib/webhooks/trigger.rb

Tried with Chatwoot 4.21.0, self-hosted from its official Docker image, on 2026-12-24: a website inbox and an API inbox.
