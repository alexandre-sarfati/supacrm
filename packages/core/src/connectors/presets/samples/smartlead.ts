/** Smartlead, `EMAIL_REPLY`. Shape from https://api.smartlead.ai/api-reference/webhooks/events; the person is invented. */
export const source = "https://api.smartlead.ai/api-reference/webhooks/events";
export const sample = {
  event_type: "EMAIL_REPLY",
  from_email: "sam@acme-test.example",
  subject: "Re: Quick question about Northwind Labs",
  to_email: "maya.okafor@northwind-labs.example",
  to_name: "Maya Okafor",
  time_replied: "2026-12-07T10:15:00Z",
  reply_body:
    "<html>Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.</html>",
  preview_text:
    "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
  campaign_name: "Q4 Outreach",
  campaign_id: 123,
  client_id: 456,
  sequence_number: 1,
  stats_id: "00000000-0000-4000-8000-000000000001",
  sl_email_lead_id: 7890,
  sl_email_lead_map_id: 4567,
  reply_source: "CAMPAIGN",
  sent_message: {
    message_id: "<sw-example-1@acme-test.example>",
    time: "2026-12-07T09:00:00Z",
  },
  reply_message: {
    message_id: "<reply-example-1@northwind-labs.example>",
    subject: "Re: Quick question about Northwind Labs",
    text: "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
    time: "2026-12-07T10:15:00Z",
    in_reply_to: "<sw-example-1@acme-test.example>",
    references: ["<sw-example-1@acme-test.example>"],
  },
};
