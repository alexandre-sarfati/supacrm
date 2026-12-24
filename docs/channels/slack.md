# Slack

A message in a shared channel, on the person the book already holds by that exact key. Event: `message (Events API)`. Keys read: Slack's user id.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Slack (or ask your assistant: "connect the slack channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/slack?key=<the channel's key>`.
2. On api.slack.com/apps, create or open an app.
3. Event Subscriptions: enable events and paste the channel's address as the request URL. Slack checks it at once; the channel answers by itself.
4. Subscribe to bot events: `message.channels` (and `message.groups` for private channels).
5. Install the app to the workspace and invite it to the channel shared with your customers.

## Good to know

- Slack names people by its own user id, never an email. The first message of each person waits under To confirm; once your assistant says whose id it is, their messages land, the earlier ones too.
- Your own team's messages come too: leave their ids unconfirmed.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "handle": "event.user",
  "at": "event.ts",
  "kind": "event.type + event.subtype",
  "text": "event.text",
  "externalId": "event_id",
  "lines": {
    "message": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Wrote in Slack"
    },
    "message file_share": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Shared a file in Slack"
    },
    "message thread_broadcast": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Wrote in Slack"
    },
    "message me_message": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Wrote in Slack"
    },
    "*": null
  }
}
```

The shape it reads is the one Slack's documentation shows: https://docs.slack.dev/reference/events/message.channels/

Also read: https://docs.slack.dev/reference/events/message

Checked against that documentation on 2026-12-07.
