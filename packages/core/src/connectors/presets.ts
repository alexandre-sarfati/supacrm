/**
 * THE READY MAPPINGS: a vendor's webhook as a mapping (`any.ts`), with the sample its public documentation shows
 * (`presets/samples/`, the person invented) and how its webhook is pointed at a door. A preset holds no code: a
 * tool that is not here is the same door with a mapping the workspace saves itself. `docs/channels/<slug>.md` is
 * written from this file (`presetDoc`).
 */
import type { Mapping } from "./any.ts";
import { EARLIER } from "./presets/earlier.ts";
import { sample as aircall, source as aircallDocs } from "./presets/samples/aircall.ts";
import { sample as bereach, source as bereachDocs } from "./presets/samples/bereach.ts";
import { sample as calendly, source as calendlyDocs } from "./presets/samples/calendly.ts";
import { sample as chatwoot, source as chatwootDocs } from "./presets/samples/chatwoot.ts";
import { sample as crisp, source as crispDocs } from "./presets/samples/crisp.ts";
import { sample as googleForms, source as googleFormsDocs } from "./presets/samples/google-forms.ts";
import { sample as hubspot, source as hubspotDocs } from "./presets/samples/hubspot.ts";
import { sample as intercom, source as intercomDocs } from "./presets/samples/intercom.ts";
import { sample as lemlist, source as lemlistDocs } from "./presets/samples/lemlist.ts";
import { sample as pipedrive, source as pipedriveDocs } from "./presets/samples/pipedrive.ts";
import { sample as ringover, source as ringoverDocs } from "./presets/samples/ringover.ts";
import { sample as slack, source as slackDocs } from "./presets/samples/slack.ts";
import { sample as smartlead, source as smartleadDocs } from "./presets/samples/smartlead.ts";
import { sample as stripeCheckout, source as stripeCheckoutDocs } from "./presets/samples/stripe-checkout.ts";
import { sample as stripeCustomer, source as stripeCustomerDocs } from "./presets/samples/stripe-customer.ts";
import { sample as tally, source as tallyDocs } from "./presets/samples/tally.ts";
import { sample as telegram, source as telegramDocs } from "./presets/samples/telegram.ts";
import { sample as typeform, source as typeformDocs } from "./presets/samples/typeform.ts";
import { sample as zendesk, source as zendeskDocs } from "./presets/samples/zendesk.ts";
import { sample as zoom, source as zoomDocs } from "./presets/samples/zoom.ts";

export type Preset = {
  slug: string;
  vendor: string;
  /** The vendor's event the sample is, in its own words. */
  event: string;
  /** What lands in the book, in a few words. */
  lands: string;
  /** The keys of the person the payload carries. */
  keys: string;
  /** How its webhook is pointed at the door, step by step; `ADDRESS` stands for the door's address. */
  setup: string[];
  /** Something to paste in the tool (a body template, a script), with its language. */
  paste?: { title: string; language: string; text: string };
  /** What to know before counting on it. */
  notes?: string[];
  /** The tool asks to be answered before it sends: Slack's challenge (answered by itself), Zoom's validation (needs the Zoom app's Secret Token). */
  handshake?: "slack" | "zoom";
  /**
   * The tool signs each call with a secret of its own (`connectors/signed.ts`): the Standard Webhooks way, or
   * Chatwoot's (`X-Chatwoot-Timestamp`, `X-Chatwoot-Signature`). Once that secret is saved on the door (the Channels
   * page), a call it did not sign, or signed more than five minutes away from our clock, is refused, whatever key it
   * carries.
   */
  signature?: "standard-webhooks" | "chatwoot";
  /** The vendor's page the sample's shape was read on. */
  docs: string;
  /** Other pages of the vendor a part of the shape was read on. */
  also?: string[];
  /** A copy of the tool that was really run and pointed at the door: what it was, and the day. */
  tried?: string;
  mapping: Mapping;
  sample: unknown;
  /**
   * An event the tool has to be told to send that a door connected earlier was not: its name in the tool, the line of
   * the mapping that reads it, and how the kind of such an event starts.
   */
  added?: { event: string; line: string; kind: string };
};

const ZENDESK_BODY = `{
  "event": "ticket.created",
  "ticket": {
    "id": "{{ticket.id}}",
    "title": "{{ticket.title}}",
    "description": "{{ticket.verbatim_description}}",
    "created_at": "{{ticket.created_at_with_timestamp}}",
    "status": "{{ticket.status}}",
    "via": "{{ticket.via}}",
    "url": "{{ticket.url}}"
  },
  "requester": {
    "id": "{{ticket.requester.id}}",
    "name": "{{ticket.requester.name}}",
    "email": "{{ticket.requester.email}}",
    "phone": "{{ticket.requester.phone}}",
    "organization": "{{ticket.organization.name}}"
  }
}`;

const GOOGLE_FORMS_SCRIPT = `/** Where each form response is posted: the channel's address, key included. */
const WEBHOOK_URL = 'ADDRESS';

/** Run once from the script editor: makes the form-submit trigger of this form, replacing any earlier one. */
function installTrigger() {
  const form = FormApp.getActiveForm();
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'onFormSubmit') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('onFormSubmit').forForm(form).onFormSubmit().create();
}

function onFormSubmit(e) {
  const form = e.source;
  const response = e.response;
  const answers = response.getItemResponses().map(function (itemResponse) {
    const value = itemResponse.getResponse(); // string, string[] or string[][]
    return {
      title: itemResponse.getItem().getTitle(),
      answer: Array.isArray(value) ? value.map(function (v) { return Array.isArray(v) ? v.join(', ') : v; }).join(', ') : value,
    };
  });
  // The respondent's email when the form collects it, else the first question whose title contains "email".
  let email = response.getRespondentEmail() || '';
  if (!email) {
    const asked = answers.find(function (a) { return a.title.toLowerCase().indexOf('email') !== -1; });
    email = asked ? asked.answer : '';
  }
  const result = UrlFetchApp.fetch(WEBHOOK_URL, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ responseId: response.getId(), formId: form.getId(), formTitle: form.getTitle(), submittedAt: response.getTimestamp().toISOString(), email: email, answers: answers }),
    muteHttpExceptions: true,
  });
  const status = result.getResponseCode();
  if (status < 200 || status >= 300) throw new Error('The channel answered ' + status + ': ' + result.getContentText().slice(0, 200));
}`;

export const PRESETS: Preset[] = [
  {
    slug: "calendly",
    vendor: "Calendly",
    event: "invitee.created, invitee.canceled",
    lands: "A meeting booked or cancelled",
    keys: "email, phone when text reminders are on",
    setup: [
      "Create a personal access token in Calendly: Integrations & apps, then API and webhooks.",
      "Read your organization's address: GET https://api.calendly.com/users/me with the token as the bearer; keep `resource.current_organization`.",
      "Create the subscription: POST https://api.calendly.com/webhook_subscriptions with the body {\"url\": \"ADDRESS\", \"events\": [\"invitee.created\", \"invitee.canceled\"], \"organization\": \"<your organization's address>\", \"scope\": \"organization\"}.",
      "Book a meeting with an address the book holds: the line shows on the Channels page within seconds.",
    ],
    notes: ["Calendly has no screen for webhooks: the subscription is made with its API, once.", "A rescheduled meeting is a cancellation and a new booking."],
    docs: calendlyDocs,
    mapping: {
      email: "payload.email",
      phone: "payload.text_reminder_number",
      name: "payload.name",
      at: "payload.cancellation.created_at | created_at",
      kind: "event + payload.cancellation.canceler_type",
      subject: "payload.scheduled_event.name + payload.scheduled_event.start_time",
      text: "payload.cancellation.reason | payload[status=active].questions_and_answers[0].answer",
      externalId: "payload.uri + event",
      lines: { "invitee.created": { channel: "meeting", outcome: "booked", says: "Booked on Calendly", signal: "call_booked" }, "invitee.canceled invitee": { channel: "meeting", outcome: "replied", says: "Cancelled on Calendly" }, "invitee.canceled host": { channel: "meeting", outcome: "sent", says: "We cancelled on Calendly", from: "us" }, "*": null },
    },
    sample: calendly,
  },
  {
    slug: "typeform",
    vendor: "Typeform",
    event: "form_response",
    lands: "A form filled",
    keys: "email and phone, from the form's email and phone questions",
    setup: ["Open the form, then Connect, then Webhooks.", "Add a webhook, paste ADDRESS as the destination URL, save.", "Turn the webhook on (a new one is off).", "View deliveries, then Send test request."],
    notes: ["The form needs an Email question (or a hidden field named `email`): a response without one names nobody."],
    docs: typeformDocs,
    also: ["https://www.typeform.com/developers/responses/JSON-response-explanation/"],
    mapping: {
      email: "form_response.answers[type=email].email | form_response.hidden.email",
      phone: "form_response.answers[type=phone_number].phone_number",
      at: "form_response.submitted_at",
      kind: "event_type",
      subject: "form_response.definition.title",
      text: "form_response.answers[field.type=long_text].text",
      externalId: "form_response.token",
      lines: { form_response: { channel: "event", outcome: "replied", says: "Filled a Typeform" }, "*": null },
    },
    sample: typeform,
  },
  {
    slug: "tally",
    vendor: "Tally",
    event: "FORM_RESPONSE",
    lands: "A form filled",
    keys: "email and phone, from the form's email and phone fields",
    setup: ["Publish the form.", "Open its Integrations tab, then Webhooks, then Connect.", "Paste ADDRESS as the endpoint URL and save.", "Submit the form once."],
    docs: tallyDocs,
    mapping: {
      email: "data.fields[type=INPUT_EMAIL].value",
      phone: "data.fields[type=INPUT_PHONE_NUMBER].value",
      name: "data.fields[label=Name].value | data.fields[label=Full name].value",
      at: "createdAt",
      kind: "eventType",
      subject: "data.formName",
      text: "data.fields[type=TEXTAREA].value",
      externalId: "eventId",
      lines: { FORM_RESPONSE: { channel: "event", outcome: "replied", says: "Filled a Tally form" }, "*": null },
    },
    sample: tally,
  },
  {
    slug: "stripe-customer",
    vendor: "Stripe (customer)",
    event: "customer.created",
    lands: "A customer created in Stripe",
    keys: "email, phone",
    setup: ["In Stripe, open Workbench, then Webhooks, then Create an event destination, for your account.", "Payload format: Snapshot. Select `customer.created`.", "Destination type: Webhook endpoint. Paste ADDRESS as the endpoint URL."],
    notes: ["Snapshot, not Thin: a thin event carries an id only.", "This is a line in their story, not their billing state: what they pay is read from your product's own facts."],
    docs: stripeCustomerDocs,
    also: ["https://docs.stripe.com/api/customers/object"],
    mapping: {
      email: "data.object.email",
      phone: "data.object.phone",
      name: "data.object.name",
      handle: "data.object.id",
      at: "created",
      kind: "type",
      externalId: "id",
      lines: { "customer.created": { channel: "event", outcome: "replied", says: "Became a customer in Stripe" }, "*": null },
    },
    sample: stripeCustomer,
  },
  {
    slug: "stripe-checkout",
    vendor: "Stripe (checkout)",
    event: "checkout.session.completed",
    lands: "A checkout completed",
    keys: "email, phone when the checkout asks it",
    setup: ["In Stripe, open Workbench, then Webhooks, then Create an event destination, for your account.", "Payload format: Snapshot. Select `checkout.session.completed` and `checkout.session.async_payment_succeeded`.", "Destination type: Webhook endpoint. Paste ADDRESS as the endpoint URL."],
    notes: ["Snapshot, not Thin: a thin event carries an id only.", "Only a paid checkout counts as a payment. One paid later (a bank debit) is written as payment pending, then as paid when the money arrives.", "The amount is in the currency's smallest unit, as Stripe sends it (2198 usd is 21.98).", "This is a line in their story, not their billing state: what they pay is read from your product's own facts."],
    docs: stripeCheckoutDocs,
    added: { event: "checkout.session.async_payment_succeeded", line: "checkout.session.async_payment_succeeded paid", kind: "checkout.session.async_payment_succeeded" },
    mapping: {
      email: "data.object.customer_details.email | data.object.customer_email",
      phone: "data.object.customer_details.phone",
      name: "data.object.customer_details.name",
      handle: "data.object.customer",
      at: "created",
      kind: "type + data.object.payment_status",
      subject: "data.object.mode + data.object.amount_total + data.object.currency",
      externalId: "id",
      lines: {
        "checkout.session.completed paid": { channel: "event", outcome: "replied", says: "Completed a Stripe checkout", signal: "payment" },
        "checkout.session.completed unpaid": { channel: "event", outcome: "replied", says: "Completed a Stripe checkout, payment pending" },
        "checkout.session.completed no_payment_required": { channel: "event", outcome: "replied", says: "Completed a Stripe checkout, nothing to pay" },
        "checkout.session.async_payment_succeeded paid": { channel: "event", outcome: "replied", says: "Paid a Stripe checkout", signal: "payment" },
        "*": null,
      },
    },
    sample: stripeCheckout,
  },
  {
    slug: "intercom",
    vendor: "Intercom",
    event: "conversation.user.created, conversation.user.replied",
    lands: "A conversation started or answered by them",
    keys: "email, Intercom's contact id",
    setup: ["In Intercom's Developer Hub, open your app (or create one).", "Configure, then Webhooks: paste ADDRESS as the endpoint URL.", "Add the topics `conversation.user.created` and `conversation.user.replied` (the app needs the Read conversations permission).", "Save."],
    notes: ["A visitor with no email is known by Intercom's contact id only: they wait under To confirm until that id is said theirs."],
    docs: intercomDocs,
    also: ["https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/conversation"],
    mapping: {
      // The customer, never the teammate: a conversation your team opened has you as `source.author`, so their reply names them in its part.
      email: "data.item.conversation_parts.conversation_parts[0].author[type=user].email | data.item.conversation_parts.conversation_parts[0].author[type=lead].email | data.item.source.author[type=user].email | data.item.source.author[type=lead].email",
      name: "data.item.conversation_parts.conversation_parts[0].author[type=user].name | data.item.conversation_parts.conversation_parts[0].author[type=lead].name | data.item.source.author[type=user].name | data.item.source.author[type=lead].name",
      handle: "data.item.conversation_parts.conversation_parts[0].author[type=user].id | data.item.conversation_parts.conversation_parts[0].author[type=lead].id | data.item.source.author[type=user].id | data.item.source.author[type=lead].id",
      at: "created_at",
      kind: "topic",
      text: "data.item.conversation_parts.conversation_parts[0].body | data.item.source[author.type=user].body | data.item.source[author.type=lead].body",
      subject: "data.item.source.subject",
      externalId: "id",
      lines: { "conversation.user.created": { channel: "chat", outcome: "replied", says: "Started a conversation in Intercom" }, "conversation.user.replied": { channel: "chat", outcome: "replied", says: "Replied in Intercom" }, "*": null },
    },
    sample: intercom,
  },
  {
    slug: "crisp",
    vendor: "Crisp",
    event: "message:send, session:set_email, session:set_phone",
    lands: "A chat message from a visitor",
    keys: "Crisp's session id; the email or phone once the visitor gives it",
    setup: ["In Crisp, open Settings, then Website settings, then your website.", "Advanced configuration, then Web Hooks: add a web hook with ADDRESS as its endpoint.", "Tick `message:send`, `session:set_email` and `session:set_phone`."],
    notes: ["A chat message carries no email: Crisp sends the email once, when the visitor gives it (`session:set_email`). From then on the session is theirs and its messages land, the earlier ones too."],
    docs: crispDocs,
    mapping: {
      email: "data.email",
      phone: "data.phone",
      handle: "data.session_id",
      name: "data.user.nickname",
      at: "data.timestamp | timestamp",
      kind: "event",
      text: "data.content",
      externalId: "event + data.session_id + data.fingerprint + data.email + data.phone",
      lines: { "message:send": { channel: "chat", outcome: "replied", says: "Wrote in the Crisp chat" }, "session:set_email": { channel: "chat", outcome: "replied", says: "Gave their email in the Crisp chat" }, "session:set_phone": { channel: "chat", outcome: "replied", says: "Gave their phone in the Crisp chat" }, "*": null },
    },
    sample: crisp,
  },
  {
    slug: "chatwoot",
    vendor: "Chatwoot",
    event: "message_created, message_updated",
    lands: "A chat message from a contact, and your team's answer",
    keys: "email, phone and Chatwoot's contact id",
    setup: [
      "In Chatwoot, open Settings, then Integrations, then Webhooks (Configure), then Add new webhook.",
      "Webhook URL: paste ADDRESS. Events: tick `Message created` and `Message updated`, nothing else. Create webhook.",
      "Chatwoot shows the webhook's secret (also in its edit form). Copy it, open the Chatwoot channel on the Channels page and save it under The tool's own secret: from then on a call Chatwoot did not sign is refused.",
      "Write in a chat as a contact with an email or a phone number: the line shows on the Channels page within seconds, on the person the book holds by it (somebody new is added or waits under To confirm, as your New people setting says).",
    ],
    notes: [
      "Left out: private notes (their payload is not kept either), bot messages, Chatwoot's own messages (the email box, out of office), a conversation resolved or assigned. A bot's answer is not your answer, so the person still waits for one.",
      "An agent's answer is a line of yours. To say which member each agent is, add to the mapping `\"owners\": { \"nadia@your.domain\": \"<member key>\" }`.",
      "A website visitor with no email and no phone waits under To confirm with the nickname Chatwoot gave them. Once they type their email in the chat's email box, they are found by it and the earlier messages land too. An email that reaches Chatwoot another way (an agent types it, your site sets it) is read with their next message.",
      "Self-hosted Chatwoot refuses to call a private address: to reach supacrm on your own machine or network, set `SAFE_FETCH_ALLOW_PRIVATE_NETWORK=true` in Chatwoot's environment and restart it. Its webhook form also refused a private IP address: give supacrm a host name.",
      "On Chatwoot Cloud, webhooks are on paid plans. Chatwoot does not send a failed delivery again.",
    ],
    signature: "chatwoot",
    docs: chatwootDocs,
    also: ["https://github.com/chatwoot/chatwoot/blob/v4.21.0/app/listeners/webhook_listener.rb", "https://github.com/chatwoot/chatwoot/blob/v4.21.0/lib/webhooks/trigger.rb"],
    tried: "Tried with Chatwoot 4.21.0, self-hosted from its official Docker image, on 2026-12-24: a website inbox and an API inbox.",
    mapping: {
      // The contact of the conversation, whoever wrote: `sender` is your agent on an answer.
      email: "conversation.meta.sender.email",
      phone: "conversation.meta.sender.phone_number",
      handle: "conversation.meta.sender.id",
      name: "conversation.meta.sender.name",
      account: "[sender.type=user].sender.email",
      at: "created_at",
      kind: "event + message_type + private + sender.type + [content_type=input_email].content_type",
      text: "[message_type=incoming].content | [message_type=outgoing].content",
      externalId: "event + id",
      lines: {
        "message_created incoming false": { channel: "chat", outcome: "replied", says: "Wrote in Chatwoot" },
        "message_created outgoing false user": { channel: "chat", outcome: "sent", says: "We answered in Chatwoot" },
        "message_updated template false input_email": { channel: "chat", outcome: "replied", says: "Gave their email in Chatwoot" },
        "*": null,
      },
    },
    sample: chatwoot,
  },
  {
    slug: "zendesk",
    vendor: "Zendesk",
    event: "a trigger on ticket created",
    lands: "A ticket opened",
    keys: "email, phone",
    setup: [
      "In Admin Center, open Apps and integrations, then Webhooks, then Create webhook, for a trigger or automation.",
      "Endpoint URL: ADDRESS without its `?key=…` part. Method POST, format JSON. Authentication: Bearer token, the key.",
      "In Objects and rules, then Triggers, create a trigger with the condition Ticket is Created.",
      "Action: Notify webhook, this webhook, and paste the body below.",
    ],
    paste: { title: "The trigger's JSON body", language: "json", text: ZENDESK_BODY },
    notes: ["Zendesk sends the body you write: keep the names of this one, the mapping reads them."],
    docs: zendeskDocs,
    mapping: {
      email: "requester.email",
      phone: "requester.phone",
      name: "requester.name",
      at: "ticket.created_at",
      kind: "event",
      subject: "ticket.title",
      text: "ticket.description",
      externalId: "event + ticket.id",
      lines: { "*": { channel: "email", outcome: "replied", says: "Opened a Zendesk ticket" } },
    },
    sample: zendesk,
  },
  {
    slug: "hubspot",
    vendor: "HubSpot",
    event: "a workflow's Send a webhook action, on a contact",
    lands: "A contact enrolled in a HubSpot workflow",
    keys: "email, phone",
    setup: ["In HubSpot, open Automation, then Workflows, and a contact-based workflow with the trigger you want (a form submitted, a lifecycle stage).", "Add an action: in the Data ops section, Send a webhook, method POST, webhook URL ADDRESS.", "Request body: Include all contact properties.", "Test the action, then turn the workflow on."],
    notes: ["The Send a webhook action is part of HubSpot's Data Hub Professional and above.", "HubSpot's page says what the body holds (every contact property with its past values, form submissions, list memberships) and prints no sample: run the action once and look at the payload on the Channels page.", "With Customize request body instead, name the keys `email`, `firstname`, `lastname` and `phone`: they are read too.", "HubSpot's app webhooks (`contact.creation`) carry an id and no email: they name nobody here. Use the workflow action."],
    docs: hubspotDocs,
    mapping: {
      email: "properties.email.value | email",
      phone: "properties.phone.value | properties.mobilephone.value | phone",
      name: "properties.firstname.value + properties.lastname.value | firstname + lastname",
      at: "properties.lastmodifieddate.value",
      subject: "properties.recent_conversion_event_name.value | properties.lifecyclestage.value",
      externalId: "vid + properties.lastmodifieddate.value",
      lines: { "*": { channel: "event", outcome: "replied", says: "Entered a HubSpot workflow" } },
    },
    sample: hubspot,
  },
  {
    slug: "pipedrive",
    vendor: "Pipedrive",
    event: "create person (webhooks v2)",
    lands: "A person created in Pipedrive",
    keys: "email, phone",
    setup: ["In Pipedrive, open Settings, then Tools and apps, then Webhooks.", "Create new webhook: event action `create`, event object `person`, endpoint URL ADDRESS."],
    docs: pipedriveDocs,
    mapping: {
      email: "data.emails[primary=true].value | data.emails[0].value",
      phone: "data.phones[primary=true].value | data.phones[0].value",
      name: "data.name",
      at: "meta.timestamp",
      kind: "meta.action + meta.entity",
      externalId: "meta.id",
      lines: { "create person": { channel: "event", outcome: "replied", says: "Created in Pipedrive" }, "*": null },
    },
    sample: pipedrive,
  },
  {
    slug: "bereach",
    vendor: "BeReach",
    event: "invitation.accepted, message.received, message.sent",
    lands: "An invitation accepted, a reply received or a message sent on LinkedIn with BeReach",
    keys: "LinkedIn address, LinkedIn member id",
    setup: [
      "In BeReach, create an API key: Settings, then API keys, then Manage keys, then Create key.",
      "Set the workspace's webhook: PUT https://api.bereach.ai/workspace/webhook with the key as the bearer and the body {\"url\": \"ADDRESS\", \"events\": [\"invitation.accepted\", \"message.received\", \"message.sent\"]}. Only a workspace admin can set it.",
      "The first answer shows the signing secret once (it starts with whsec_). Paste it on this channel's card, under The tool's own secret. Lost it? POST https://api.bereach.ai/workspace/webhook/secret makes a new one and shows it once.",
      "Check the address: POST https://api.bereach.ai/workspace/webhook/test with the same key. The test event names nobody, so it is answered and nothing is written.",
    ],
    notes: [
      "Once the secret is saved, every call must carry BeReach's Standard Webhooks signature: one it did not sign, or signed more than five minutes ago, is refused.",
      "A BeReach workspace has one webhook. Read it first with GET https://api.bereach.ai/workspace/webhook: setting it again moves it to this address and keeps its secret.",
      "The person is found by their LinkedIn address, then by LinkedIn's member id, which stays the same when they change their address. A name alone never places an event.",
      "Several LinkedIn accounts in one BeReach workspace share its webhook: each event says its account (`data.account.id`). Tell your assistant whose each account is and it saves `owners` in the mapping; an account not named is the workspace's own.",
      "BeReach finds an acceptance at its scheduled check of the account, so that line can come hours after the click.",
      "`message.received` is every message they write, with its first words. Do not add `reply.received` beside it (an empty `events` list sends both): their first answer would be written twice.",
    ],
    signature: "standard-webhooks",
    docs: bereachDocs,
    added: { event: "message.received", line: "message.received", kind: "message.received" },
    mapping: {
      linkedin: "data.contact.linkedinUrl",
      handle: "data.contact.profileUrn",
      name: "data.contact.name",
      at: "data.acceptedAt | data.repliedAt | data.receivedAt | data.sentAt | timestamp",
      kind: "type",
      text: "data.text",
      externalId: "id",
      account: "data.account.id",
      lines: {
        "invitation.accepted": { channel: "linkedin", outcome: "replied", says: "Accepted your invitation on LinkedIn", signal: "invitation_accepted", from: "them" },
        "reply.received": { channel: "linkedin", outcome: "replied", says: "Replied on LinkedIn" },
        "message.received": { channel: "linkedin", outcome: "replied", says: "Wrote to you on LinkedIn" },
        "message.sent": { channel: "linkedin", outcome: "sent", says: "You messaged them on LinkedIn" },
        "*": null,
      },
    },
    sample: bereach,
  },
  {
    slug: "lemlist",
    vendor: "lemlist",
    event: "a reply or an interest, by email or on LinkedIn",
    lands: "A reply or an interest in a lemlist campaign",
    keys: "email, phone, LinkedIn profile",
    setup: ["Take your API key in lemlist: Settings, then Integrations.", "Create the webhook: POST https://api.lemlist.com/api/hooks, basic auth with an empty login and the API key as the password, body {\"targetUrl\": \"ADDRESS\"}.", "With no `type` in the body, every campaign event is sent; the mapping keeps the replies (email, LinkedIn, WhatsApp, SMS) and the interests."],
    docs: lemlistDocs,
    mapping: {
      email: "leadEmail | email",
      phone: "leadPhone | phone",
      linkedin: "linkedinUrl",
      name: "leadFirstName + leadLastName | firstName + lastName",
      at: "createdAt",
      kind: "type",
      subject: "campaignName",
      text: "text",
      externalId: "_id",
      lines: {
        emailsReplied: { channel: "email", outcome: "replied", says: "Replied to a lemlist email", signal: "cold_email_replied" },
        linkedinReplied: { channel: "linkedin", outcome: "replied", says: "Replied on LinkedIn (lemlist)" },
        emailsInterested: { channel: "email", outcome: "replied", says: "Marked interested in lemlist", signal: "cold_interested" },
        linkedinInterested: { channel: "linkedin", outcome: "replied", says: "Marked interested in lemlist", signal: "cold_interested" },
        whatsappReplied: { channel: "whatsapp", outcome: "replied", says: "Replied on WhatsApp (lemlist)" },
        smsReplied: { channel: "chat", outcome: "replied", says: "Replied by SMS (lemlist)" },
        aircallInterested: { channel: "event", outcome: "replied", says: "Marked interested in lemlist", signal: "cold_interested" },
        manualInterested: { channel: "event", outcome: "replied", says: "Marked interested in lemlist", signal: "cold_interested" },
        apiInterested: { channel: "event", outcome: "replied", says: "Marked interested in lemlist", signal: "cold_interested" },
        "*": null,
      },
    },
    sample: lemlist,
  },
  {
    slug: "smartlead",
    vendor: "Smartlead",
    event: "EMAIL_REPLY",
    lands: "A reply to a Smartlead campaign",
    keys: "email",
    setup: ["In Smartlead, open Settings, then Webhook, then Add Webhook.", "Pick the campaign, tick Email Reply, paste ADDRESS as the webhook URL.", "Send Test, then save."],
    docs: smartleadDocs,
    mapping: {
      email: "to_email",
      name: "to_name",
      at: "time_replied",
      kind: "event_type",
      subject: "campaign_name",
      text: "preview_text | reply_message.text",
      externalId: "reply_message.message_id | stats_id",
      lines: { EMAIL_REPLY: { channel: "email", outcome: "replied", says: "Replied to a Smartlead email", signal: "cold_email_replied" }, "*": null },
    },
    sample: smartlead,
  },
  {
    slug: "aircall",
    vendor: "Aircall",
    event: "call.ended",
    lands: "A call, with its length",
    keys: "phone, the email of a saved contact",
    setup: ["In the Aircall Dashboard, open Integrations & API.", "Install the Webhook integration.", "Name it, paste ADDRESS as its URL, tick `call.ended`, then Add Webhook."],
    notes: ["A call is on whoever the book holds by that phone number, whichever way it went.", "A call nobody answered is written as no answer, not as a conversation. The seconds count from the start, ringing included."],
    docs: aircallDocs,
    mapping: {
      phone: "data.raw_digits",
      email: "data.contact.emails[0].value",
      name: "data.contact.first_name + data.contact.last_name",
      at: "data.started_at",
      // A third word, the call's status, when nobody answered.
      kind: "event + data.direction + data[answered_at=null].status",
      subject: "data.duration + \"s\"",
      externalId: "data.id",
      lines: {
        "call.ended inbound": { channel: "call", outcome: "talked", says: "Called us (Aircall)", from: "them" },
        "call.ended outbound": { channel: "call", outcome: "talked", says: "We called them (Aircall)", from: "us" },
        "call.ended inbound done": { channel: "call", outcome: "no_answer", says: "They called, no answer (Aircall)", from: "them" },
        "call.ended outbound done": { channel: "call", outcome: "no_answer", says: "We called them, no answer (Aircall)", from: "us" },
        "*": null,
      },
    },
    sample: aircall,
  },
  {
    slug: "ringover",
    vendor: "Ringover",
    event: "call.ended (hangup), call.missed (missed)",
    lands: "A call, with its length",
    keys: "phone",
    setup: ["Create an API key in the Ringover dashboard: Developer, then API keys.", "Create the webhook: POST https://public-api.ringover.com/v2/webhooks with the header `Authorization: <the API key>` and the body {\"target_url\": \"ADDRESS\", \"events\": [\"call.ended\", \"call.missed\"]}."],
    notes: ["The person is the caller of an inbound call and the number dialled of an outbound one.", "A missed incoming call is written as no answer. If Ringover also sends its hangup, the event that arrives first is the line. An outgoing call nobody picked up reads as a call: the seconds say how long."],
    docs: ringoverDocs,
    added: { event: "call.missed", line: "missed inbound", kind: "missed" },
    mapping: {
      phone: "data[direction=inbound].from_number | data.to_number",
      at: "data.start_time",
      kind: "event + data.direction",
      subject: "data.duration_in_seconds + \"s\"",
      externalId: "data.call_id",
      lines: {
        "hangup inbound": { channel: "call", outcome: "talked", says: "Called us (Ringover)", from: "them" },
        "hangup outbound": { channel: "call", outcome: "talked", says: "We called them (Ringover)", from: "us" },
        "missed inbound": { channel: "call", outcome: "no_answer", says: "They called, no answer (Ringover)", from: "them" },
        "*": null,
      },
    },
    sample: ringover,
  },
  {
    slug: "slack",
    vendor: "Slack",
    event: "message (Events API)",
    lands: "A message in a shared channel",
    keys: "Slack's user id",
    setup: ["On api.slack.com/apps, create or open an app.", "Event Subscriptions: enable events and paste ADDRESS as the request URL. Slack checks it at once; the channel answers by itself.", "Subscribe to bot events: `message.channels` (and `message.groups` for private channels).", "Install the app to the workspace and invite it to the channel shared with your customers."],
    notes: ["Slack names people by its own user id, never an email. The first message of each person waits under To confirm; once your assistant says whose id it is, their messages land, the earlier ones too.", "Your own team's messages come too: leave their ids unconfirmed."],
    handshake: "slack",
    docs: slackDocs,
    also: ["https://docs.slack.dev/reference/events/message"],
    mapping: {
      handle: "event.user",
      at: "event.ts",
      kind: "event.type + event.subtype",
      text: "event.text",
      externalId: "event_id",
      lines: { message: { channel: "chat", outcome: "replied", says: "Wrote in Slack" }, "message file_share": { channel: "chat", outcome: "replied", says: "Shared a file in Slack" }, "message thread_broadcast": { channel: "chat", outcome: "replied", says: "Wrote in Slack" }, "message me_message": { channel: "chat", outcome: "replied", says: "Wrote in Slack" }, "*": null },
    },
    sample: slack,
  },
  {
    slug: "telegram",
    vendor: "Telegram",
    event: "a bot's Update with a message",
    lands: "A message to your bot",
    keys: "Telegram's user id; the phone when they share their contact",
    setup: ["Create a bot with @BotFather and keep its token.", "Point the bot at the channel: POST https://api.telegram.org/bot<token>/setWebhook with `url` = ADDRESS and `allowed_updates` = [\"message\"]."],
    notes: ["Telegram names people by its own user id. Somebody who shares their contact with the bot is found by their phone number; anybody else waits under To confirm until their id is said theirs."],
    docs: telegramDocs,
    mapping: {
      handle: "message.from.id",
      // Their own number only: a contact card of somebody else carries that person's.
      phone: "message.contact[user_id=@message.from.id].phone_number",
      name: "message.from.first_name + message.from.last_name",
      at: "message.date",
      text: "message.text",
      externalId: "update_id",
      lines: { "*": { channel: "chat", outcome: "replied", says: "Wrote on Telegram" } },
    },
    sample: telegram,
  },
  {
    slug: "zoom",
    vendor: "Zoom",
    event: "meeting.participant_joined",
    lands: "Somebody joined a Zoom meeting",
    keys: "email, when Zoom shows it",
    setup: [
      "Connect the channel here first, and paste your Zoom app's Secret Token on its page: Zoom checks the address with it before it sends anything.",
      "On marketplace.zoom.us, open (or build) your app, then Features: enable Event Subscriptions and add one.",
      "Event notification endpoint URL: ADDRESS. Press Validate.",
      "Add the event Participant/Host joined meeting, and save.",
    ],
    notes: ["Zoom's `meeting.ended` names the host only, so the line is written when a guest joins.", "Zoom shows a guest's email only when they joined signed in or registered; a guest without one names nobody and is left out."],
    handshake: "zoom",
    docs: zoomDocs,
    mapping: {
      email: "payload.object.participant.email",
      name: "payload.object.participant.user_name",
      at: "payload.object.participant.join_time | event_ts",
      kind: "event",
      subject: "payload.object.topic",
      externalId: "event + payload.object.uuid + payload.object.participant.participant_uuid",
      lines: { "meeting.participant_joined": { channel: "meeting", outcome: "talked", says: "Joined a Zoom meeting", from: "them" }, "*": null },
    },
    sample: zoom,
  },
  {
    slug: "google-forms",
    vendor: "Google Forms",
    event: "a form response, posted by an Apps Script",
    lands: "A form filled",
    keys: "email",
    setup: ["Open the form in edit mode, then the three dots, then Apps Script.", "Paste the script below, with the channel's address in its first line.", "Run `installTrigger` once and allow what it asks.", "Submit the form once."],
    paste: { title: "The Apps Script", language: "js", text: GOOGLE_FORMS_SCRIPT },
    notes: ["Google Forms has no webhook of its own: the script posts each response.", "The form collects the respondent's email, or has a question whose title contains \"email\"."],
    docs: googleFormsDocs,
    also: ["https://developers.google.com/apps-script/reference/forms/form-response"],
    mapping: {
      email: "email",
      phone: "answers[title=Phone].answer | answers[title=Phone number].answer",
      name: "answers[title=Name].answer | answers[title=Full name].answer",
      at: "submittedAt",
      subject: "formTitle",
      text: "answers[title=Message].answer",
      externalId: "responseId",
      lines: { "*": { channel: "event", outcome: "replied", says: "Filled a Google Form" } },
    },
    sample: googleForms,
  },
];

/** The day every preset's sample was last read against its vendor's public page. */
const DOCS_CHECKED = "2026-12-07";

export const presetOf = (slug: string): Preset | undefined => PRESETS.find((p) => p.slug === slug);

/** A mapping as its separate settings: each path, `owners`, and each kind of `lines`, by name, written one way. */
function settingsOf(mapping: Mapping): Map<string, string> {
  const { lines, ...paths } = mapping;
  const one = (v: unknown) => JSON.stringify(v, (_, x: unknown) => (x && typeof x === "object" ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
  return new Map([...Object.entries(paths), ...Object.entries(lines ?? {}).map(([kind, spec]) => [`lines.${kind}`, spec] as const)].map(([name, v]) => [name, one(v)]));
}

export type Following = {
  preset: Preset;
  /** The mapping the door is read with. */
  mapping: Mapping;
  /** What is saved is an earlier release of the preset (with or without settings added to it), read as today's. */
  earlier: boolean;
  /** An edited mapping, kept as saved: the settings the preset changed since that the edit did not touch. */
  behind: string[];
};

/**
 * THE DOOR FOLLOWS ITS PRESET. A door holds a copy of the mapping its preset had the day it was saved. While nobody
 * edited it, that copy is one of the preset's releases (`presets/earlier.ts`, or today's) and it is read as today's.
 * Settings added beside a whole release (BeReach's `owners`, a kind of event of one's own) are kept on top of
 * today's. Anything else is a hand edit and is read as saved. Read-time only: the saved mapping is never rewritten.
 * `slug` is the preset the door was made from; a hand-saved door has none and is known by its name, or, renamed, by
 * holding a release whole. Null for a mapping of no preset.
 */
export function followPreset(saved: Mapping, slug: string | null, name: string): Following | null {
  const named = presetOf(slug ?? name);
  const mine = settingsOf(saved);
  for (const preset of named ? [named] : slug === null ? PRESETS : []) {
    const releases = [...(EARLIER[preset.slug] ?? []), preset.mapping].map(settingsOf);
    // The release it holds whole, the one that leaves the fewest settings over.
    let base: { i: number; over: string[] } | null = null;
    for (let i = releases.length - 1; i >= 0; i--) {
      const release = releases[i]!;
      if (![...release].every(([k, v]) => mine.get(k) === v)) continue;
      const over = [...mine.keys()].filter((k) => !release.has(k));
      if (!base || over.length < base.over.length) base = { i, over };
    }
    if (!base) continue;
    const { i, over } = base;
    // A setting left over that a later release wrote: this is that release with something taken out, a hand edit.
    if (over.some((k) => releases.slice(i + 1).some((later) => later.get(k) === mine.get(k)))) continue;
    if (i === releases.length - 1) return { preset, mapping: saved, earlier: false, behind: [] };
    const kinds = over.filter((k) => k.startsWith("lines.")).map((k) => k.slice("lines.".length));
    // Kinds of one's own are written the way `kind` read them then: where it reads otherwise now, they would be lost.
    const today = releases.at(-1)!;
    if (kinds.length && ["kind", "each"].some((k) => releases[i]!.get(k) !== today.get(k))) continue;
    const added = Object.fromEntries(Object.entries(saved).filter(([k]) => over.includes(k)));
    const lines = { ...preset.mapping.lines, ...Object.fromEntries(kinds.map((k) => [k, saved.lines![k]!])) };
    return { preset, mapping: { ...preset.mapping, ...added, lines }, earlier: true, behind: [] };
  }
  if (!named) return null;
  const releases = [...(EARLIER[named.slug] ?? []), named.mapping].map(settingsOf);
  const today = releases.at(-1)!;
  const apart = (release: Map<string, string>) => [...new Set([...release.keys(), ...mine.keys()])].filter((k) => release.get(k) !== mine.get(k)).length;
  // The release the edit was made from: the nearest one, the newest of equals.
  const from = releases.reduceRight((best, release) => (apart(release) < apart(best) ? release : best));
  // A mapping written from nothing shares little with any release: the preset has nothing to tell it.
  const kin = [...from].filter(([k, v]) => mine.get(k) === v).length * 2 >= from.size;
  const behind = kin ? [...new Set([...from.keys(), ...today.keys()])].filter((k) => from.get(k) !== today.get(k) && mine.get(k) === from.get(k)) : [];
  return { preset: named, mapping: saved, earlier: false, behind };
}

/** A preset's page (`docs/channels/<slug>.md`). */
export function presetDoc(p: Preset): string {
  const address = "`https://<your app>/in/<workspace>/any/" + p.slug + "?key=<the channel's key>`";
  return [
    `# ${p.vendor}`,
    "",
    `${p.lands}, on the person the book already holds by that exact key. Event: \`${p.event}\`. Keys read: ${p.keys}.`,
    "",
    "## Connect it",
    "",
    `1. In the app, open **Channels** and press **Connect** beside ${p.vendor} (or ask your assistant: "connect the ${p.slug} channel"). Copy the channel's address: ${address}.`,
    ...p.setup.map((step, i) => `${i + 2}. ${step.replaceAll("ADDRESS", "the channel's address")}`),
    "",
    ...(p.paste ? [`### ${p.paste.title}`, "", "```" + p.paste.language, p.paste.text.replaceAll("ADDRESS", "https://<your app>/in/<workspace>/any/" + p.slug + "?key=<the channel's key>"), "```", ""] : []),
    ...(p.notes?.length ? ["## Good to know", "", ...p.notes.map((note) => `- ${note}`), ""] : []),
    "## What is read",
    "",
    "The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).",
    "",
    "```json",
    JSON.stringify(p.mapping, null, 2),
    "```",
    "",
    `The shape it reads is the one ${p.vendor}'s documentation shows: ${p.docs}`,
    ...(p.also?.length ? ["", `Also read: ${p.also.join(", ")}`] : []),
    "",
    p.tried ?? `Checked against that documentation on ${DOCS_CHECKED}.`,
    "",
  ].join("\n");
}
