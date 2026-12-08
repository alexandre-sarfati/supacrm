# Tally

A form filled, on the person the book already holds by that exact key. Event: `FORM_RESPONSE`. Keys read: email and phone, from the form's email and phone fields.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Tally (or ask your assistant: "connect the tally channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/tally?key=<the channel's key>`.
2. Publish the form.
3. Open its Integrations tab, then Webhooks, then Connect.
4. Paste the channel's address as the endpoint URL and save.
5. Submit the form once.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "data.fields[type=INPUT_EMAIL].value",
  "phone": "data.fields[type=INPUT_PHONE_NUMBER].value",
  "name": "data.fields[label=Name].value | data.fields[label=Full name].value",
  "at": "createdAt",
  "kind": "eventType",
  "subject": "data.formName",
  "text": "data.fields[type=TEXTAREA].value",
  "externalId": "eventId",
  "lines": {
    "FORM_RESPONSE": {
      "channel": "event",
      "outcome": "replied",
      "says": "Filled a Tally form"
    },
    "*": null
  }
}
```

The shape it reads is the one Tally's documentation shows: https://tally.so/help/webhooks

Checked against that documentation on 2026-12-07.
