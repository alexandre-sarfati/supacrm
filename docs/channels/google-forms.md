# Google Forms

A form filled, on the person the book already holds by that exact key. Event: `a form response, posted by an Apps Script`. Keys read: email.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Google Forms (or ask your assistant: "connect the google-forms channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/google-forms?key=<the channel's key>`.
2. Open the form in edit mode, then the three dots, then Apps Script.
3. Paste the script below, with the channel's address in its first line.
4. Run `installTrigger` once and allow what it asks.
5. Submit the form once.

### The Apps Script

```js
/** Where each form response is posted: the channel's address, key included. */
const WEBHOOK_URL = 'https://<your app>/in/<workspace>/any/google-forms?key=<the channel's key>';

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
}
```

## Good to know

- Google Forms has no webhook of its own: the script posts each response.
- The form collects the respondent's email, or has a question whose title contains "email".

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "email": "email",
  "phone": "answers[title=Phone].answer | answers[title=Phone number].answer",
  "name": "answers[title=Name].answer | answers[title=Full name].answer",
  "at": "submittedAt",
  "subject": "formTitle",
  "text": "answers[title=Message].answer",
  "externalId": "responseId",
  "lines": {
    "*": {
      "channel": "event",
      "outcome": "replied",
      "says": "Filled a Google Form"
    }
  }
}
```

The shape it reads is the one Google Forms's documentation shows: https://developers.google.com/apps-script/guides/triggers/events#google_forms_events

Also read: https://developers.google.com/apps-script/reference/forms/form-response

Checked against that documentation on 2026-12-07.
