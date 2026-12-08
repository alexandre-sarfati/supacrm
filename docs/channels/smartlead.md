# Smartlead

A reply to a Smartlead campaign, on the person the book already holds by that exact key. Event: `EMAIL_REPLY`. Keys read: email.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Smartlead (or ask your assistant: "connect the smartlead channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/smartlead?key=<the channel's key>`.
2. In Smartlead, open Settings, then Webhook, then Add Webhook.
3. Pick the campaign, tick Email Reply, paste the channel's address as the webhook URL.
4. Send Test, then save.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "to_email",
  "name": "to_name",
  "at": "time_replied",
  "kind": "event_type",
  "subject": "campaign_name",
  "text": "preview_text | reply_message.text",
  "externalId": "reply_message.message_id | stats_id",
  "lines": {
    "EMAIL_REPLY": {
      "channel": "email",
      "outcome": "replied",
      "says": "Replied to a Smartlead email",
      "signal": "cold_email_replied"
    },
    "*": null
  }
}
```

The shape it reads is the one Smartlead's documentation shows: https://api.smartlead.ai/api-reference/webhooks/events

Checked against that documentation on 2026-12-07.
