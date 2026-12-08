/** BeReach, `reply.received`. Shape from BeReach's API reference, operation `PUT /workspace/webhook` (the body `{ id, type, timestamp, data }` and each event's `data`); the person is invented. */
export const source = "https://registry.scalar.com/@bereach/apis/bereach-api/latest#tag/webhooks";
export const sample = {
  id: "evt_0f3c9a1b2d4e5f60718293a4b5c6d7e8",
  type: "reply.received",
  timestamp: "2026-12-07T10:15:00.000Z",
  data: {
    account: { id: "acc_example_1" },
    contact: {
      id: "ctc_example_1",
      name: "Maya Okafor",
      linkedinUrl: "https://www.linkedin.com/in/maya-okafor-northwind",
      profileUrn: "urn:li:fsd_profile:ACoAAExample0000000000001",
    },
    campaignId: "lst_example_1",
    repliedAt: "2026-12-07T10:15:00.000Z",
    messageSentAt: "2026-12-06T16:40:00.000Z",
    conversationUrn: "urn:li:msg_conversation:example-1",
  },
};
