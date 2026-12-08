/** Tally, `FORM_RESPONSE`. Shape from https://tally.so/help/webhooks; the person is invented. */
export const source = "https://tally.so/help/webhooks";
export const sample = {
  eventId: "00000000-0000-4000-8000-000000000001",
  eventType: "FORM_RESPONSE",
  createdAt: "2026-12-07T10:15:00.889Z",
  data: {
    responseId: "2wgx4n",
    submissionId: "2wgx4n",
    respondentId: "dwQKYm",
    formId: "VwbNEw",
    formName: "Contact sales",
    createdAt: "2026-12-07T10:15:00.000Z",
    submissionPdfUrl: "https://api.tally.so/forms/VwbNEw/submissions/2wgx4n/pdf?accessToken=tok_example&signature=sig_example",
    submissionPreviewUrl: "https://tally.so/forms/VwbNEw/submissions/2wgx4n/preview?accessToken=tok_example&signature=sig_example",
    fields: [
      {
        key: "question_1",
        label: "Name",
        type: "INPUT_TEXT",
        value: "Maya Okafor",
      },
      {
        key: "question_2",
        label: "Email",
        type: "INPUT_EMAIL",
        value: "maya.okafor@northwind-labs.example",
      },
      {
        key: "question_3",
        label: "Phone number",
        type: "INPUT_PHONE_NUMBER",
        value: "+14155550134",
      },
      {
        key: "question_4",
        label: "Message",
        type: "TEXTAREA",
        value: "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
      },
    ],
  },
};
