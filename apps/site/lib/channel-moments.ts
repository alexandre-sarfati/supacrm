import type { PersonId } from "@/lib/people";

// WHAT LANDS, DRAWN: each channel page's picture and its three moments (app/channels/[channel]/page.tsx). The hero is an
// invented painted person (lib/people.ts) wearing a ring whose first segment is this tool; the moments are three lines as
// they land on a row, in the words the channel really writes (lib/channel-pages.ts `whatLands`, the presets' `says`):
// a tool that keeps no text shows none, a tool that keeps the first words shows a few. Every person is invented.
export type Moment = {
  who: PersonId;
  /** what the row says happened, in the channel's own words */
  says: string;
  /** what came with it: the first words they wrote (quoted), an id kept, a length */
  detail: string;
  /** true when `detail` is the person's own first words */
  quote?: true;
  when: string;
};
export type ChannelScene = { hero: PersonId; /** the other channels of the hero's ring (public/channels.svg ids) */ ring: readonly string[]; moments: readonly [Moment, Moment, Moment] };

export const SCENES: Record<string, ChannelScene> = {
  gmail: {
    hero: "rosa",
    ring: ["calcom", "linkedin"],
    moments: [
      { who: "rosa", says: "Replied: Re: Atelier Nord, the quote", detail: "Looks good. Can we start the 12th instead of the", quote: true, when: "Today 8:41" },
      { who: "tomas", says: "Wrote: Data room for Monday", detail: "Send it tonight and I bring it to the partners", quote: true, when: "Yesterday 23:02" },
      { who: "jon", says: "You sent: Security review, signed", detail: "Attached, and the SSO question answered at the end", quote: true, when: "Mon 17:20" },
    ],
  },
  whatsapp: {
    hero: "dayo",
    ring: ["call", "gmail"],
    moments: [
      { who: "dayo", says: "Wrote you on WhatsApp", detail: "Matched by +233 24 555 0142", when: "Today 9:12" },
      { who: "piet", says: "Sent a voice note", detail: "In the group Kade × you", when: "Yesterday 18:05" },
      { who: "sam", says: "You wrote on WhatsApp", detail: "Third message this week, all on the same row", when: "Tue 11:47" },
    ],
  },
  linkedin: {
    hero: "ines",
    ring: ["calcom", "gmail", "coldemail"],
    moments: [
      { who: "ines", says: "Accepted your invitation", detail: "Member id kept, so a new profile address still finds her", when: "Today 10:03" },
      { who: "nilo", says: "Replied on LinkedIn", detail: "Second touch, eleven days after the first", when: "Yesterday 16:30" },
      { who: "piet", says: "You sent a message", detail: "Saw your post on Kade's launch, and the part about", quote: true, when: "Mon 9:15" },
    ],
  },
  bereach: {
    hero: "piet",
    ring: ["linkedin", "gmail", "calcom"],
    moments: [
      { who: "piet", says: "Accepted your invitation on LinkedIn", detail: "Found by his member id, three weeks after he changed his address", when: "Today 9:12" },
      { who: "lena", says: "Replied on LinkedIn", detail: "On the same row as her email of last month and Thursday's call", when: "Yesterday 18:05" },
      { who: "nilo", says: "You messaged them on LinkedIn", detail: "Thanks for connecting, Nilo. Your post on Quay's new", quote: true, when: "Mon 11:40" },
    ],
  },
  "cal-com": {
    hero: "lena",
    ring: ["gmail", "call"],
    moments: [
      { who: "lena", says: "Booked a call", detail: "Thu 3pm Europe/London, 30 min intro", when: "Today 7:58" },
      { who: "tomas", says: "Moved the meeting", detail: "From Wed 10am to Fri 10am, same link", when: "Yesterday 21:14" },
      { who: "aiko", says: "Cancelled the demo", detail: "Both lines kept, in order, on her row", when: "Mon 12:40" },
    ],
  },
  instantly: {
    hero: "aiko",
    ring: ["gmail", "linkedin"],
    moments: [
      { who: "aiko", says: "Marked interested", detail: "Campaign Growth leads Q1, from your second mailbox", when: "Today 11:20" },
      { who: "nilo", says: "Replied to your cold email", detail: "Head of Sales at Quay, LinkedIn address kept", when: "Yesterday 15:02" },
      { who: "sam", says: "Clicked your link", detail: "Opens never count, a click does", when: "Tue 8:33" },
    ],
  },
  calls: {
    hero: "nilo",
    ring: ["calcom", "gmail", "linkedin"],
    moments: [
      { who: "nilo", says: "You talked, 24 min", detail: "Wants the pilot for two teams, budget signed in March", when: "Today 14:10" },
      { who: "lena", says: "You talked, 9 min", detail: "Renews if SSO ships, transcript kept with the call", when: "Yesterday 17:45" },
      { who: "dayo", says: "No answer", detail: "Matched by his number, nothing else written", when: "Mon 10:02" },
    ],
  },
  webhook: {
    hero: "sam",
    ring: ["shopify", "discord", "notion"],
    moments: [
      { who: "sam", says: "Signed up on your backend", detail: "Plan Team, invited two colleagues", quote: true, when: "Today 9:47" },
      { who: "maya", says: "Ordered on your shop", detail: "Phone number kept: the row did not have it yet", when: "Yesterday 19:20" },
      { who: "jon", says: "Joined your community", detail: "Waits under To confirm until you say who he is", when: "Sun 22:11" },
    ],
  },
  calendly: {
    hero: "piet",
    ring: ["linkedin", "whatsapp"],
    moments: [
      { who: "piet", says: "Booked on Calendly", detail: "We want to move Kade off spreadsheets before", quote: true, when: "Today 8:15" },
      { who: "rosa", says: "Cancelled on Calendly", detail: "The booking and the cancel, one row, in order", when: "Yesterday 13:30" },
      { who: "ines", says: "Booked on Calendly", detail: "Phone kept from the text reminders", when: "Mon 16:48" },
    ],
  },
  typeform: {
    hero: "aiko",
    ring: ["x", "gmail"],
    moments: [
      { who: "aiko", says: "Filled a Typeform", detail: "Need it for 40 reps by April, starting with", quote: true, when: "Today 10:32" },
      { who: "sam", says: "Filled a Typeform", detail: "Already on your row from two Gmail threads", when: "Yesterday 9:05" },
      { who: "nilo", says: "Filled a Typeform", detail: "Phone kept from the form's phone question", when: "Fri 15:26" },
    ],
  },
  tally: {
    hero: "rosa",
    ring: ["gmail", "calcom"],
    moments: [
      { who: "rosa", says: "Filled a Tally form", detail: "Studio of six, we sell prints and want to", quote: true, when: "Today 7:40" },
      { who: "piet", says: "Filled a Tally form", detail: "Second answer in a month, same row", when: "Yesterday 20:12" },
      { who: "lena", says: "Filled a Tally form", detail: "Her number was new: kept on her row", when: "Wed 11:09" },
    ],
  },
  "stripe-customer": {
    hero: "maya",
    ring: ["instagram", "gmail"],
    moments: [
      { who: "maya", says: "Became a customer in Stripe", detail: "Same Maya who DMed you on Instagram", when: "Today 9:58" },
      { who: "sam", says: "Became a customer in Stripe", detail: "Phone kept: the row only had his email", when: "Yesterday 18:31" },
      { who: "jon", says: "Became a customer in Stripe", detail: "Six weeks after his first Discord message", when: "Mon 12:02" },
    ],
  },
  "stripe-checkout": {
    hero: "maya",
    ring: ["shopify", "instagram", "whatsapp"],
    moments: [
      { who: "maya", says: "Completed a Stripe checkout", detail: "Three days after her WhatsApp about March", when: "Today 10:14" },
      { who: "rosa", says: "Completed a Stripe checkout", detail: "Phone kept from the checkout form", when: "Yesterday 16:55" },
      { who: "aiko", says: "Completed a Stripe checkout", detail: "Her trial began with a Typeform last month", when: "Sat 9:21" },
    ],
  },
  intercom: {
    hero: "lena",
    ring: ["zoom", "gmail"],
    moments: [
      { who: "lena", says: "Started a conversation in Intercom", detail: "Our SSO login loops on Safari since this", quote: true, when: "Today 8:52" },
      { who: "jon", says: "Replied in Intercom", detail: "Works now, thanks. Can you also check the", quote: true, when: "Yesterday 22:40" },
      { who: "sam", says: "Started a conversation in Intercom", detail: "Intercom's contact id kept on his row", when: "Tue 14:18" },
    ],
  },
  crisp: {
    hero: "sam",
    ring: ["gmail", "whatsapp"],
    moments: [
      { who: "sam", says: "Wrote in the Crisp chat", detail: "Do you import from a spreadsheet? We have", quote: true, when: "Today 11:03" },
      { who: "sam", says: "Gave their email in the Crisp chat", detail: "The anonymous visitor is Sam now, one row", when: "Today 11:05" },
      { who: "dayo", says: "Gave their phone in the Crisp chat", detail: "Joins his WhatsApp on the same row", when: "Yesterday 17:37" },
    ],
  },
  zendesk: {
    hero: "lena",
    ring: ["intercom", "call"],
    moments: [
      { who: "lena", says: "Opened a Zendesk ticket", detail: "Invoices since November show the wrong VAT", quote: true, when: "Today 9:30" },
      { who: "nilo", says: "Opened a Zendesk ticket", detail: "Third ticket this quarter, all on his row", when: "Yesterday 12:15" },
      { who: "rosa", says: "Opened a Zendesk ticket", detail: "Can we add two seats before the workshop on", quote: true, when: "Thu 16:02" },
    ],
  },
  hubspot: {
    hero: "nilo",
    ring: ["gmail", "linkedin", "call"],
    moments: [
      { who: "nilo", says: "Entered a HubSpot workflow", detail: "Already on your row from a call and two emails", when: "Today 10:41" },
      { who: "aiko", says: "Entered a HubSpot workflow", detail: "Phone kept: the row did not have it", when: "Yesterday 14:27" },
      { who: "tomas", says: "Entered a HubSpot workflow", detail: "His Telegram and his email, one person", when: "Mon 9:50" },
    ],
  },
  pipedrive: {
    hero: "tomas",
    ring: ["gmail", "whatsapp", "calcom"],
    moments: [
      { who: "tomas", says: "Created in Pipedrive", detail: "He already wrote you twice on WhatsApp", when: "Today 8:20" },
      { who: "ines", says: "Created in Pipedrive", detail: "Joins her LinkedIn thread on one row", when: "Yesterday 11:34" },
      { who: "piet", says: "Created in Pipedrive", detail: "Phone kept from the deal's contact", when: "Wed 15:45" },
    ],
  },
  lemlist: {
    hero: "ines",
    ring: ["linkedin", "gmail"],
    moments: [
      { who: "ines", says: "Replied on LinkedIn (lemlist)", detail: "Happy to talk, but not before the 20th", quote: true, when: "Today 9:06" },
      { who: "aiko", says: "Marked interested in lemlist", detail: "Her LinkedIn address kept beside her email", when: "Yesterday 16:12" },
      { who: "nilo", says: "Replied to a lemlist email", detail: "Send me the case study and a slot next", quote: true, when: "Tue 10:48" },
    ],
  },
  smartlead: {
    hero: "nilo",
    ring: ["gmail", "linkedin"],
    moments: [
      { who: "nilo", says: "Replied to a Smartlead email", detail: "Interesting timing. We just lost our ops lead", quote: true, when: "Today 13:22" },
      { who: "sam", says: "Replied to a Smartlead email", detail: "Not now, ask me again in Q2 please", quote: true, when: "Yesterday 10:09" },
      { who: "dayo", says: "Replied to a Smartlead email", detail: "Already on your row from WhatsApp", when: "Fri 8:57" },
    ],
  },
  aircall: {
    hero: "dayo",
    ring: ["whatsapp", "gmail"],
    moments: [
      { who: "dayo", says: "Called us (Aircall)", detail: "Matched by his number, beside his WhatsApp", when: "Today 15:40" },
      { who: "lena", says: "We called them (Aircall)", detail: "Found by the email of a saved contact", when: "Yesterday 11:18" },
      { who: "tomas", says: "Called us (Aircall)", detail: "Two days after he booked Friday", when: "Wed 18:03" },
    ],
  },
  ringover: {
    hero: "piet",
    ring: ["whatsapp", "linkedin"],
    moments: [
      { who: "piet", says: "Called us (Ringover)", detail: "Matched by +31 6 1234 5678", when: "Today 10:55" },
      { who: "dayo", says: "We called them (Ringover)", detail: "Same number as his WhatsApp, one row", when: "Yesterday 16:21" },
      { who: "rosa", says: "Called us (Ringover)", detail: "Right after your quote email", when: "Thu 9:12" },
    ],
  },
  slack: {
    hero: "jon",
    ring: ["discord", "gmail", "notion"],
    moments: [
      { who: "jon", says: "Wrote in Slack", detail: "Pilot is live on staging. Two questions on the", quote: true, when: "Today 1:04" },
      { who: "sam", says: "Wrote in Slack", detail: "His Slack id is Sam now: you said who once", when: "Yesterday 14:50" },
      { who: "lena", says: "Wrote in Slack", detail: "Can we move the review to Thursday, the team", quote: true, when: "Mon 9:31" },
    ],
  },
  telegram: {
    hero: "tomas",
    ring: ["calcom", "notion", "gmail"],
    moments: [
      { who: "tomas", says: "Wrote on Telegram", detail: "Read the deck. Send the data room and I", quote: true, when: "Yesterday 23:02" },
      { who: "piet", says: "Wrote on Telegram", detail: "Shared his contact: phone kept on his row", when: "Mon 19:44" },
      { who: "aiko", says: "Wrote on Telegram", detail: "Quick one: does it read Telegram groups", quote: true, when: "Sun 12:10" },
    ],
  },
  zoom: {
    hero: "lena",
    ring: ["calcom", "intercom"],
    moments: [
      { who: "lena", says: "Joined a Zoom meeting", detail: "Found by the email Zoom shows", when: "Today 15:01" },
      { who: "nilo", says: "Joined a Zoom meeting", detail: "Booked on Cal.com the day before", when: "Yesterday 10:00" },
      { who: "ines", says: "Joined a Zoom meeting", detail: "Third meeting with Kettle this month", when: "Tue 16:30" },
    ],
  },
  "google-forms": {
    hero: "rosa",
    ring: ["gmail", "calcom"],
    moments: [
      { who: "rosa", says: "Filled a Google Form", detail: "Workshop for eight, any Friday in February", quote: true, when: "Today 9:44" },
      { who: "ines", says: "Filled a Google Form", detail: "Already on your row from LinkedIn", when: "Yesterday 18:26" },
      { who: "maya", says: "Filled a Google Form", detail: "Can you do custom glazes for a hotel of", quote: true, when: "Mon 7:53" },
    ],
  },
  import: {
    hero: "tomas",
    ring: ["hubspot", "pipedrive", "attio"],
    moments: [
      { who: "tomas", says: "Imported from your CRM export", detail: "Email and LinkedIn address kept, one person", when: "Today 9:00" },
      { who: "maya", says: "Already here, left as she was", detail: "An import never overwrites a person", when: "Today 9:00" },
      { who: "ines", says: "Imported, then she wrote on LinkedIn", detail: "Her first message landed on the imported row", when: "Today 11:36" },
    ],
  },
};

/** The scene of a channel page; a page without one is a build error, never a thin page. */
export function sceneOf(slug: string): ChannelScene {
  const s = SCENES[slug];
  if (!s) throw new Error(`lib/channel-moments.ts has no scene for the channel page "${slug}"`);
  return s;
}
