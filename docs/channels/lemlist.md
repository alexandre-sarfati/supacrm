# lemlist

A reply or an interest in a lemlist campaign, on the person the book already holds by that exact key. Event: `a reply or an interest, by email or on LinkedIn`. Keys read: email, phone, LinkedIn profile.

## Connect it

1. In the app, open **Channels** and press **Connect** beside lemlist (or ask your assistant: "connect the lemlist channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/lemlist?key=<the channel's key>`.
2. Take your API key in lemlist: Settings, then Integrations.
3. Create the webhook: POST https://api.lemlist.com/api/hooks, basic auth with an empty login and the API key as the password, body {"targetUrl": "the channel's address"}.
4. With no `type` in the body, every campaign event is sent; the mapping keeps the replies (email, LinkedIn, WhatsApp, SMS) and the interests.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "leadEmail | email",
  "phone": "leadPhone | phone",
  "linkedin": "linkedinUrl",
  "name": "leadFirstName + leadLastName | firstName + lastName",
  "at": "createdAt",
  "kind": "type",
  "subject": "campaignName",
  "text": "text",
  "externalId": "_id",
  "lines": {
    "emailsReplied": {
      "channel": "email",
      "outcome": "replied",
      "says": "Replied to a lemlist email",
      "signal": "cold_email_replied"
    },
    "linkedinReplied": {
      "channel": "linkedin",
      "outcome": "replied",
      "says": "Replied on LinkedIn (lemlist)"
    },
    "emailsInterested": {
      "channel": "email",
      "outcome": "replied",
      "says": "Marked interested in lemlist",
      "signal": "cold_interested"
    },
    "linkedinInterested": {
      "channel": "linkedin",
      "outcome": "replied",
      "says": "Marked interested in lemlist",
      "signal": "cold_interested"
    },
    "whatsappReplied": {
      "channel": "whatsapp",
      "outcome": "replied",
      "says": "Replied on WhatsApp (lemlist)"
    },
    "smsReplied": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Replied by SMS (lemlist)"
    },
    "aircallInterested": {
      "channel": "event",
      "outcome": "replied",
      "says": "Marked interested in lemlist",
      "signal": "cold_interested"
    },
    "manualInterested": {
      "channel": "event",
      "outcome": "replied",
      "says": "Marked interested in lemlist",
      "signal": "cold_interested"
    },
    "apiInterested": {
      "channel": "event",
      "outcome": "replied",
      "says": "Marked interested in lemlist",
      "signal": "cold_interested"
    },
    "*": null
  }
}
```

The shape it reads is the one lemlist's documentation shows: https://developer.lemlist.com/api-reference/endpoints/webhooks/add-webhook

Checked against that documentation on 2026-12-07.
