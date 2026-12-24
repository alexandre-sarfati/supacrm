# Stripe (checkout)

A checkout completed, on the person the book already holds by that exact key. Event: `checkout.session.completed`. Keys read: email, phone when the checkout asks it.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Stripe (checkout) (or ask your assistant: "connect the stripe-checkout channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/stripe-checkout?key=<the channel's key>`.
2. In Stripe, open Workbench, then Webhooks, then Create an event destination, for your account.
3. Payload format: Snapshot. Select `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
4. Destination type: Webhook endpoint. Paste the channel's address as the endpoint URL.

## Good to know

- Snapshot, not Thin: a thin event carries an id only.
- Only a paid checkout counts as a payment. One paid later (a bank debit) is written as payment pending, then as paid when the money arrives.
- The amount is in the currency's smallest unit, as Stripe sends it (2198 usd is 21.98).
- This is a line in their story, not their billing state: what they pay is read from your product's own facts.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "data.object.customer_details.email | data.object.customer_email",
  "phone": "data.object.customer_details.phone",
  "name": "data.object.customer_details.name",
  "handle": "data.object.customer",
  "at": "created",
  "kind": "type + data.object.payment_status",
  "subject": "data.object.mode + data.object.amount_total + data.object.currency",
  "externalId": "id",
  "lines": {
    "checkout.session.completed paid": {
      "channel": "event",
      "outcome": "replied",
      "says": "Completed a Stripe checkout",
      "signal": "payment"
    },
    "checkout.session.completed unpaid": {
      "channel": "event",
      "outcome": "replied",
      "says": "Completed a Stripe checkout, payment pending"
    },
    "checkout.session.completed no_payment_required": {
      "channel": "event",
      "outcome": "replied",
      "says": "Completed a Stripe checkout, nothing to pay"
    },
    "checkout.session.async_payment_succeeded paid": {
      "channel": "event",
      "outcome": "replied",
      "says": "Paid a Stripe checkout",
      "signal": "payment"
    },
    "*": null
  }
}
```

The shape it reads is the one Stripe (checkout)'s documentation shows: https://docs.stripe.com/api/checkout/sessions/object

Checked against that documentation on 2026-12-07.
