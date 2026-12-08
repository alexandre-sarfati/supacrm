/** Typeform, `form_response`. Shape from https://www.typeform.com/developers/webhooks/example-payload/; the person is invented. */
export const source = "https://www.typeform.com/developers/webhooks/example-payload/";
export const sample = {
  event_id: "LtWXD3example",
  event_type: "form_response",
  form_response: {
    form_id: "lT4Z3j",
    token: "resp0example0id01",
    response_url: "https://admin.typeform.com/form/lT4Z3j/results?responseId=resp0example0id01#responses",
    submitted_at: "2026-12-07T10:15:00Z",
    landed_at: "2026-12-07T10:12:00Z",
    calculated: {
      score: 9,
    },
    variables: [
      {
        key: "score",
        type: "number",
        number: 4,
      },
      {
        key: "name",
        type: "text",
        text: "typeform",
      },
    ],
    hidden: {
      user_id: "abc123456",
    },
    definition: {
      id: "lT4Z3j",
      title: "Webhooks example",
      fields: [
        {
          id: "JwWggjAKtOkA",
          title: "What is your name?",
          type: "short_text",
          ref: "readable_ref_short_text",
          allow_multiple_selections: false,
          allow_other_choice: false,
        },
        {
          id: "SMEUb7VJz92Q",
          title: "What is your email address?",
          type: "email",
          ref: "readable_ref_email",
          allow_multiple_selections: false,
          allow_other_choice: false,
        },
        {
          id: "Ph0neNumb3rX",
          title: "What is your phone number?",
          type: "phone_number",
          ref: "readable_ref_phone_number",
          allow_multiple_selections: false,
          allow_other_choice: false,
        },
        {
          id: "DlXFaesGBpoF",
          title: "Thanks, {{answer_60906475}}! How can we help? Tell us in a few sentences.",
          type: "long_text",
          ref: "readable_ref_long_text",
          allow_multiple_selections: false,
          allow_other_choice: false,
        },
      ],
      endings: [
        {
          id: "dN5FLyFpCMFo",
          ref: "01EXAMPLEENDINGREF",
          title: "Bye!",
          type: "thankyou_screen",
          properties: {
            button_text: "Create a typeform",
            show_button: true,
            share_icons: true,
            button_mode: "default_redirect",
          },
        },
      ],
    },
    answers: [
      {
        type: "text",
        text: "Maya Okafor",
        answer_url: "https://admin.typeform.com/form/lT4Z3j/results?responseId=resp0example0id01&fieldId=JwWggjAKtOkA#responses",
        field: {
          id: "JwWggjAKtOkA",
          type: "short_text",
          ref: "readable_ref_short_text",
        },
      },
      {
        type: "email",
        email: "maya.okafor@northwind-labs.example",
        answer_url: "https://admin.typeform.com/form/lT4Z3j/results?responseId=resp0example0id01&fieldId=SMEUb7VJz92Q#responses",
        field: {
          id: "SMEUb7VJz92Q",
          type: "email",
          ref: "readable_ref_email",
        },
      },
      {
        type: "phone_number",
        phone_number: "+14155550134",
        answer_url: "https://admin.typeform.com/form/lT4Z3j/results?responseId=resp0example0id01&fieldId=Ph0neNumb3rX#responses",
        field: {
          id: "Ph0neNumb3rX",
          type: "phone_number",
          ref: "readable_ref_phone_number",
        },
      },
      {
        type: "text",
        text: "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
        answer_url: "https://admin.typeform.com/form/lT4Z3j/results?responseId=resp0example0id01&fieldId=DlXFaesGBpoF#responses",
        field: {
          id: "DlXFaesGBpoF",
          type: "long_text",
          ref: "readable_ref_long_text",
        },
      },
    ],
    ending: {
      id: "dN5FLyFpCMFo",
      ref: "01EXAMPLEENDINGREF",
    },
  },
};
