/**
 * THE READY MAPPINGS: a vendor's webhook as a mapping (`any.ts`), with the sample its public documentation shows
 * (`presets/samples/`, the person invented) and how its webhook is pointed at a door. A preset holds no code: a
 * tool that is not here is the same door with a mapping the workspace saves itself. `docs/channels/<slug>.md` is
 * written from this file (`presetDoc`).
 */
import type { Mapping } from "./any.ts";
import { sample as aircall, source as aircallDocs } from "./presets/samples/aircall.ts";
import { sample as bereach, source as bereachDocs } from "./presets/samples/bereach.ts";
import { sample as calendly, source as calendlyDocs } from "./presets/samples/calendly.ts";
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
   * The tool signs each call with a secret of its own, the Standard Webhooks way (`webhook-id`, `webhook-timestamp`,
   * `webhook-signature`). Once that secret is saved on the door (the Channels page), a call it did not sign, or signed
   * more than five minutes away from our clock, is refused, whatever key it carries.
   */
  signature?: "standard-webhooks";
  /** The vendor's page the sample's shape was read on. */
  docs: string;
  /** Other pages of the vendor a part of the shape was read on. */
  also?: string[];
  mapping: Mapping;
  sample: unknown;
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
      at: "created_at",
      kind: "event",
      subject: "payload.scheduled_event.name + payload.scheduled_event.start_time",
      text: "payload.questions_and_answers[0].answer",
      externalId: "payload.uri + event",
      lines: { "invitee.created": { channel: "meeting", outcome: "booked", says: "Booked on Calendly", signal: "call_booked" }, "invitee.canceled": { channel: "meeting", outcome: "replied", says: "Cancelled on Calendly" }, "*": null },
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
    setup: ["In Stripe, open Workbench, then Webhooks, then Create an event destination, for your account.", "Payload format: Snapshot. Select `checkout.session.completed`.", "Destination type: Webhook endpoint. Paste ADDRESS as the endpoint URL."],
    notes: ["Snapshot, not Thin: a thin event carries an id only.", "The amount is in the currency's smallest unit, as Stripe sends it (2198 usd is 21.98).", "This is a line in their story, not their billing state: what they pay is read from your product's own facts."],
    docs: stripeCheckoutDocs,
    mapping: {
      email: "data.object.customer_details.email | data.object.customer_email",
      phone: "data.object.customer_details.phone",
      name: "data.object.customer_details.name",
      handle: "data.object.customer",
      at: "created",
      kind: "type",
      subject: "data.object.mode + data.object.amount_total + data.object.currency",
      externalId: "id",
      lines: { "checkout.session.completed": { channel: "event", outcome: "replied", says: "Completed a Stripe checkout", signal: "payment" }, "*": null },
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
      email: "data.item.source.author.email",
      name: "data.item.source.author.name",
      handle: "data.item.source.author.id",
      at: "created_at",
      kind: "topic",
      text: "data.item.conversation_parts.conversation_parts[0].body | data.item.source.body",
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
      externalId: "event + data.session_id + data.fingerprint | event + data.session_id",
      lines: { "message:send": { channel: "chat", outcome: "replied", says: "Wrote in the Crisp chat" }, "session:set_email": { channel: "chat", outcome: "replied", says: "Gave their email in the Crisp chat" }, "session:set_phone": { channel: "chat", outcome: "replied", says: "Gave their phone in the Crisp chat" }, "*": null },
    },
    sample: crisp,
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
    event: "invitation.accepted, reply.received, message.sent",
    lands: "An invitation accepted, a reply received or a message sent on LinkedIn with BeReach",
    keys: "LinkedIn address, LinkedIn member id",
    setup: [
      "In BeReach, create an API key: Settings, then API keys, then Manage keys, then Create key.",
      "Set the workspace's webhook: PUT https://api.bereach.ai/workspace/webhook with the key as the bearer and the body {\"url\": \"ADDRESS\", \"events\": [\"invitation.accepted\", \"reply.received\", \"message.sent\"]}. Only a workspace admin can set it.",
      "The first answer shows the signing secret once (it starts with whsec_). Paste it on this channel's card, under The tool's own secret. Lost it? POST https://api.bereach.ai/workspace/webhook/secret makes a new one and shows it once.",
      "Check the address: POST https://api.bereach.ai/workspace/webhook/test with the same key. The test event names nobody, so it is answered and nothing is written.",
    ],
    notes: [
      "Once the secret is saved, every call must carry BeReach's Standard Webhooks signature: one it did not sign, or signed more than five minutes ago, is refused.",
      "A BeReach workspace has one webhook. Read it first with GET https://api.bereach.ai/workspace/webhook: setting it again moves it to this address and keeps its secret.",
      "The person is found by their LinkedIn address, then by LinkedIn's member id, which stays the same when they change their address. A name alone never places an event.",
      "Several LinkedIn accounts in one BeReach workspace share its webhook: each event says its account (`data.account.id`). Tell your assistant whose each account is and it saves `owners` in the mapping; an account not named is the workspace's own.",
      "BeReach finds an acceptance at its scheduled check of the account, so that line can come hours after the click. A reply's text is not sent: the line says they replied, and when.",
    ],
    signature: "standard-webhooks",
    docs: bereachDocs,
    mapping: {
      linkedin: "data.contact.linkedinUrl",
      handle: "data.contact.profileUrn",
      name: "data.contact.name",
      at: "data.acceptedAt | data.repliedAt | data.sentAt | timestamp",
      kind: "type",
      text: "data.text",
      externalId: "id",
      account: "data.account.id",
      lines: {
        "invitation.accepted": { channel: "linkedin", outcome: "replied", says: "Accepted your invitation on LinkedIn", signal: "invitation_accepted", from: "them" },
        "reply.received": { channel: "linkedin", outcome: "replied", says: "Replied on LinkedIn" },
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
    setup: ["Take your API key in lemlist: Settings, then Integrations.", "Create the webhook: POST https://api.lemlist.com/api/hooks, basic auth with an empty login and the API key as the password, body {\"targetUrl\": \"ADDRESS\"}.", "With no `type` in the body, every campaign event is sent; the mapping keeps the replies and the interests."],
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
    notes: ["A call is on whoever the book holds by that phone number, whichever way it went.", "A missed call reads as a call all the same: the line says who called and the seconds."],
    docs: aircallDocs,
    mapping: {
      phone: "data.raw_digits",
      email: "data.contact.emails[0].value",
      name: "data.contact.first_name + data.contact.last_name",
      at: "data.started_at",
      kind: "event + data.direction",
      subject: "data.duration + \"s\"",
      externalId: "data.id",
      lines: { "call.ended inbound": { channel: "call", outcome: "talked", says: "Called us (Aircall)", from: "them" }, "call.ended outbound": { channel: "call", outcome: "talked", says: "We called them (Aircall)", from: "us" }, "*": null },
    },
    sample: aircall,
  },
  {
    slug: "ringover",
    vendor: "Ringover",
    event: "call.ended (hangup)",
    lands: "A call, with its length",
    keys: "phone",
    setup: ["Create an API key in the Ringover dashboard: Developer, then API keys.", "Create the webhook: POST https://public-api.ringover.com/v2/webhooks with the header `Authorization: <the API key>` and the body {\"target_url\": \"ADDRESS\", \"events\": [\"call.ended\"]}."],
    notes: ["The person is the caller of an inbound call and the number dialled of an outbound one."],
    docs: ringoverDocs,
    mapping: {
      phone: "data[direction=inbound].from_number | data.to_number",
      at: "data.start_time",
      kind: "event + data.direction",
      subject: "data.duration_in_seconds + \"s\"",
      externalId: "data.call_id",
      lines: {
        "hangup inbound": { channel: "call", outcome: "talked", says: "Called us (Ringover)", from: "them" },
        "hangup outbound": { channel: "call", outcome: "talked", says: "We called them (Ringover)", from: "us" },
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
      lines: { message: { channel: "chat", outcome: "replied", says: "Wrote in Slack" }, "*": null },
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
      phone: "message.contact.phone_number",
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
export const DOCS_CHECKED = "2026-12-07";

export const presetOf = (slug: string): Preset | undefined => PRESETS.find((p) => p.slug === slug);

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
    `Checked against that documentation on ${DOCS_CHECKED}.`,
    "",
  ].join("\n");
}
