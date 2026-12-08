# Typeform

A form filled, on the person the book already holds by that exact key. Event: `form_response`. Keys read: email and phone, from the form's email and phone questions.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Typeform (or ask your assistant: "connect the typeform channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/typeform?key=<the channel's key>`.
2. Open the form, then Connect, then Webhooks.
3. Add a webhook, paste the channel's address as the destination URL, save.
4. Turn the webhook on (a new one is off).
5. View deliveries, then Send test request.

## Good to know

- The form needs an Email question (or a hidden field named `email`): a response without one names nobody.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "form_response.answers[type=email].email | form_response.hidden.email",
  "phone": "form_response.answers[type=phone_number].phone_number",
  "at": "form_response.submitted_at",
  "kind": "event_type",
  "subject": "form_response.definition.title",
  "text": "form_response.answers[field.type=long_text].text",
  "externalId": "form_response.token",
  "lines": {
    "form_response": {
      "channel": "event",
      "outcome": "replied",
      "says": "Filled a Typeform"
    },
    "*": null
  }
}
```

The shape it reads is the one Typeform's documentation shows: https://www.typeform.com/developers/webhooks/example-payload/

Also read: https://www.typeform.com/developers/responses/JSON-response-explanation/

Checked against that documentation on 2026-12-07.
