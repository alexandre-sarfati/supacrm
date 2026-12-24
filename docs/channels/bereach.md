# BeReach

An invitation accepted, a reply received or a message sent on LinkedIn with BeReach, on the person the book already holds by that exact key. Event: `invitation.accepted, message.received, message.sent`. Keys read: LinkedIn address, LinkedIn member id.

## Connect it

1. In the app, open **Channels** and press **Connect** beside BeReach (or ask your assistant: "connect the bereach channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/bereach?key=<the channel's key>`.
2. In BeReach, create an API key: Settings, then API keys, then Manage keys, then Create key.
3. Set the workspace's webhook: PUT https://api.bereach.ai/workspace/webhook with the key as the bearer and the body {"url": "the channel's address", "events": ["invitation.accepted", "message.received", "message.sent"]}. Only a workspace admin can set it.
4. The first answer shows the signing secret once (it starts with whsec_). Paste it on this channel's card, under The tool's own secret. Lost it? POST https://api.bereach.ai/workspace/webhook/secret makes a new one and shows it once.
5. Check the address: POST https://api.bereach.ai/workspace/webhook/test with the same key. The test event names nobody, so it is answered and nothing is written.

## Good to know

- Once the secret is saved, every call must carry BeReach's Standard Webhooks signature: one it did not sign, or signed more than five minutes ago, is refused.
- A BeReach workspace has one webhook. Read it first with GET https://api.bereach.ai/workspace/webhook: setting it again moves it to this address and keeps its secret.
- The person is found by their LinkedIn address, then by LinkedIn's member id, which stays the same when they change their address. A name alone never places an event.
- Several LinkedIn accounts in one BeReach workspace share its webhook: each event says its account (`data.account.id`). Tell your assistant whose each account is and it saves `owners` in the mapping; an account not named is the workspace's own.
- BeReach finds an acceptance at its scheduled check of the account, so that line can come hours after the click.
- `message.received` is every message they write, with its first words. Do not add `reply.received` beside it (an empty `events` list sends both): their first answer would be written twice.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "linkedin": "data.contact.linkedinUrl",
  "handle": "data.contact.profileUrn",
  "name": "data.contact.name",
  "at": "data.acceptedAt | data.repliedAt | data.receivedAt | data.sentAt | timestamp",
  "kind": "type",
  "text": "data.text",
  "externalId": "id",
  "account": "data.account.id",
  "lines": {
    "invitation.accepted": {
      "channel": "linkedin",
      "outcome": "replied",
      "says": "Accepted your invitation on LinkedIn",
      "signal": "invitation_accepted",
      "from": "them"
    },
    "reply.received": {
      "channel": "linkedin",
      "outcome": "replied",
      "says": "Replied on LinkedIn"
    },
    "message.received": {
      "channel": "linkedin",
      "outcome": "replied",
      "says": "Wrote to you on LinkedIn"
    },
    "message.sent": {
      "channel": "linkedin",
      "outcome": "sent",
      "says": "You messaged them on LinkedIn"
    },
    "*": null
  }
}
```

The shape it reads is the one BeReach's documentation shows: https://registry.scalar.com/@bereach/apis/bereach-api/latest#tag/webhooks

Checked against that documentation on 2026-12-07.
