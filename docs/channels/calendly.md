# Calendly

A meeting booked or cancelled, on the person the book already holds by that exact key. Event: `invitee.created, invitee.canceled`. Keys read: email, phone when text reminders are on.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Calendly (or ask your assistant: "connect the calendly channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/calendly?key=<the channel's key>`.
2. Create a personal access token in Calendly: Integrations & apps, then API and webhooks.
3. Read your organization's address: GET https://api.calendly.com/users/me with the token as the bearer; keep `resource.current_organization`.
4. Create the subscription: POST https://api.calendly.com/webhook_subscriptions with the body {"url": "the channel's address", "events": ["invitee.created", "invitee.canceled"], "organization": "<your organization's address>", "scope": "organization"}.
5. Book a meeting with an address the book holds: the line shows on the Channels page within seconds.

## Good to know

- Calendly has no screen for webhooks: the subscription is made with its API, once.
- A rescheduled meeting is a cancellation and a new booking.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "payload.email",
  "phone": "payload.text_reminder_number",
  "name": "payload.name",
  "at": "payload.cancellation.created_at | created_at",
  "kind": "event + payload.cancellation.canceler_type",
  "subject": "payload.scheduled_event.name + payload.scheduled_event.start_time",
  "text": "payload.cancellation.reason | payload[status=active].questions_and_answers[0].answer",
  "externalId": "payload.uri + event",
  "lines": {
    "invitee.created": {
      "channel": "meeting",
      "outcome": "booked",
      "says": "Booked on Calendly",
      "signal": "call_booked"
    },
    "invitee.canceled invitee": {
      "channel": "meeting",
      "outcome": "replied",
      "says": "Cancelled on Calendly"
    },
    "invitee.canceled host": {
      "channel": "meeting",
      "outcome": "sent",
      "says": "We cancelled on Calendly",
      "from": "us"
    },
    "*": null
  }
}
```

The shape it reads is the one Calendly's documentation shows: https://developer.calendly.com/api-docs/calendly-api/webhooks/get-sample-webhook-data

Checked against that documentation on 2026-12-07.
