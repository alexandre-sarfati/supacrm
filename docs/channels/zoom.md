# Zoom

Somebody joined a Zoom meeting, on the person the book already holds by that exact key. Event: `meeting.participant_joined`. Keys read: email, when Zoom shows it.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Zoom (or ask your assistant: "connect the zoom channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/zoom?key=<the channel's key>`.
2. Connect the channel here first, and paste your Zoom app's Secret Token on its page: Zoom checks the address with it before it sends anything.
3. On marketplace.zoom.us, open (or build) your app, then Features: enable Event Subscriptions and add one.
4. Event notification endpoint URL: the channel's address. Press Validate.
5. Add the event Participant/Host joined meeting, and save.

## Good to know

- Zoom's `meeting.ended` names the host only, so the line is written when a guest joins.
- Zoom shows a guest's email only when they joined signed in or registered; a guest without one names nobody and is left out.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "payload.object.participant.email",
  "name": "payload.object.participant.user_name",
  "at": "payload.object.participant.join_time | event_ts",
  "kind": "event",
  "subject": "payload.object.topic",
  "externalId": "event + payload.object.uuid + payload.object.participant.participant_uuid",
  "lines": {
    "meeting.participant_joined": {
      "channel": "meeting",
      "outcome": "talked",
      "says": "Joined a Zoom meeting",
      "from": "them"
    },
    "*": null
  }
}
```

The shape it reads is the one Zoom's documentation shows: https://developers.zoom.us/docs/api/meetings/events/

Checked against that documentation on 2026-12-07.
