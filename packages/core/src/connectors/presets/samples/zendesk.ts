/** Zendesk, trigger `Notify webhook` on ticket created. The body is user-defined: this is what the template in the notes renders, placeholders from https://support.zendesk.com/hc/en-us/articles/4408886858138-Placeholder-reference-for-business-rules; the person is invented. */
export const source = "https://support.zendesk.com/hc/en-us/articles/4408886858138-Placeholder-reference-for-business-rules";
export const sample = {
  "event": "ticket.created",
  "ticket": {
    "id": "35436",
    "title": "Demo request for our sales team",
    "description": "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
    "created_at": "2026-12-07T10:15Z",
    "status": "New",
    "via": "Web form",
    "url": "acme-test.zendesk.com/agent/tickets/35436"
  },
  "requester": {
    "id": "1522",
    "name": "Maya Okafor",
    "email": "maya.okafor@northwind-labs.example",
    "phone": "+14155550134",
    "organization": "Northwind Labs"
  }
};
