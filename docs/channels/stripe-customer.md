# Stripe (customer)

A customer created in Stripe, on the person the book already holds by that exact key. Event: `customer.created`. Keys read: email, phone.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Stripe (customer) (or ask your assistant: "connect the stripe-customer channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/stripe-customer?key=<the channel's key>`.
2. In Stripe, open Workbench, then Webhooks, then Create an event destination, for your account.
3. Payload format: Snapshot. Select `customer.created`.
4. Destination type: Webhook endpoint. Paste the channel's address as the endpoint URL.

## Good to know

- Snapshot, not Thin: a thin event carries an id only.
- This is a line in their story, not their billing state: what they pay is read from your product's own facts.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "data.object.email",
  "phone": "data.object.phone",
  "name": "data.object.name",
  "handle": "data.object.id",
  "at": "created",
  "kind": "type",
  "externalId": "id",
  "lines": {
    "customer.created": {
      "channel": "event",
      "outcome": "replied",
      "says": "Became a customer in Stripe"
    },
    "*": null
  }
}
```

The shape it reads is the one Stripe (customer)'s documentation shows: https://docs.stripe.com/api/events/object

Also read: https://docs.stripe.com/api/customers/object

Checked against that documentation on 2026-12-07.
