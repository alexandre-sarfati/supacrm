/** Google Forms, `form submit` (no native webhook: body posted by our Apps Script, see notes). Script built on https://developers.google.com/apps-script/guides/triggers/events#google_forms_events; the person is invented. */
export const source = "https://developers.google.com/apps-script/guides/triggers/events#google_forms_events";
export const sample = {
  responseId: "2_ABaOnueExample0001",
  formId: "1ExampleFormFileId0001",
  formTitle: "Contact sales",
  submittedAt: "2026-12-07T10:15:00.000Z",
  email: "maya.okafor@northwind-labs.example",
  answers: [
    { title: "Name", answer: "Maya Okafor" },
    { title: "Email", answer: "maya.okafor@northwind-labs.example" },
    { title: "Phone", answer: "+14155550134" },
    {
      title: "Message",
      answer: "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
    },
  ],
};
