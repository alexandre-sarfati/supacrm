# HubSpot

A contact enrolled in a HubSpot workflow, on the person the book already holds by that exact key. Event: `a workflow's Send a webhook action, on a contact`. Keys read: email, phone.

## Connect it

1. In the app, open **Channels** and press **Connect** beside HubSpot (or ask your assistant: "connect the hubspot channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/hubspot?key=<the channel's key>`.
2. In HubSpot, open Automation, then Workflows, and a contact-based workflow with the trigger you want (a form submitted, a lifecycle stage).
3. Add an action: in the Data ops section, Send a webhook, method POST, webhook URL the channel's address.
4. Request body: Include all contact properties.
5. Test the action, then turn the workflow on.

## Good to know

- The Send a webhook action is part of HubSpot's Data Hub Professional and above.
- HubSpot's page says what the body holds (every contact property with its past values, form submissions, list memberships) and prints no sample: run the action once and look at the payload on the Channels page.
- With Customize request body instead, name the keys `email`, `firstname`, `lastname` and `phone`: they are read too.
- HubSpot's app webhooks (`contact.creation`) carry an id and no email: they name nobody here. Use the workflow action.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "properties.email.value | email",
  "phone": "properties.phone.value | properties.mobilephone.value | phone",
  "name": "properties.firstname.value + properties.lastname.value | firstname + lastname",
  "at": "properties.lastmodifieddate.value",
  "subject": "properties.recent_conversion_event_name.value | properties.lifecyclestage.value",
  "externalId": "vid + properties.lastmodifieddate.value",
  "lines": {
    "*": {
      "channel": "event",
      "outcome": "replied",
      "says": "Entered a HubSpot workflow"
    }
  }
}
```

The shape it reads is the one HubSpot's documentation shows: https://knowledge.hubspot.com/workflows/how-do-i-use-webhooks-with-hubspot-workflows

Checked against that documentation on 2026-12-07.
