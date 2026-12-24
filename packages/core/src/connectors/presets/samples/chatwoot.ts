/** Chatwoot 4.21.0, `message_created` (a message from a visitor), as a self-hosted copy sent it, cut to what a payload holds of the message and its contact; the person is invented. */
export const source = "https://www.chatwoot.com/hc/user-guide/articles/1677693021-how-to-use-webhooks";
export const sample = {
  account: { id: 1, name: "Lumen Test" },
  content_type: "text",
  content: "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
  content_attributes: {},
  conversation: {
    id: 12,
    inbox_id: 1,
    channel: "Channel::WebWidget",
    status: "open",
    meta: {
      sender: {
        id: 34,
        name: "Maya Okafor",
        email: "maya.okafor@northwind-labs.example",
        phone_number: null,
        identifier: null,
        additional_attributes: {},
        type: "contact",
      },
    },
  },
  created_at: "2026-12-07T10:15:00.000Z",
  id: 5012,
  inbox: { id: 1, name: "Website" },
  message_type: "incoming",
  private: false,
  sender: { id: 34, name: "Maya Okafor", email: "maya.okafor@northwind-labs.example", phone_number: null },
  source_id: null,
  event: "message_created",
};
