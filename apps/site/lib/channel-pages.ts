// THE CHANNEL PAGES (/channels and /channels/<slug>), one record each: adding a record adds a page, a sitemap entry
// (lib/pages.ts) and its words in llms.txt (lib/llms.ts). Every sentence says what the code does today:
// packages/core/src/connectors/*.ts (the pushes and the read-only API), kit/collect.cjs and kit/INSTALL.md (what the
// kit reads on a Mac), docs/architecture.md ("Connectors"). Change a record when that code changes, and bump `updated`.

import { FILES, MAPPED } from "@/lib/channels";
import { IMPORT_PAGE, READY_PAGES } from "@/lib/channel-ready";

export type ChannelPage = {
  slug: string;
  /** the mark's id in public/channels.svg (lib/channels.ts) */
  channel: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  /** the direct answer, two or three sentences, under the H1 */
  answer: string;
  /** when this channel is worth connecting: two or three sentences only this page says */
  why?: string;
  /** the page in short: three self-contained facts the answer does not already say (the "In short" box) */
  tldr: readonly string[];
  how: "webhook" | "your computer" | "read-only API" | "ready mapping" | "file";
  /** what ends on the person's row: which ids, which events */
  whatLands: string[];
  /** a step with no title of its own is one sentence */
  steps: { h: string; p: string }[];
  /** something to paste in the tool (a body, a script), shown under the steps */
  paste?: { title: string; text: string };
  /** the vendor's page the mapping's shape was read on */
  source?: string;
  /** three things to ask the assistant once it is connected */
  asks: string[];
  /** what it does not do */
  limits: string[];
  faq: { q: string; a: string }[];
  /** slugs of the pages to read next */
  related: string[];
  /** the day the page first went live (2026-12-07 when not said) */
  published?: string;
  updated: string;
};

const INSTALL_STEP = {
  h: "Add supacrm to your assistant",
  p: "Paste the setup line from the home page in a new chat. Your assistant adds the MCP server and opens the sign-in. Sign in with Google or an email link.",
};
const ANY_ADDRESS = "https://app.supacrm.ai/in/<workspace>/any/<channel>?key=<the channel's key>";
const PUSH_ADDRESS = "https://app.supacrm.ai/in/<workspace>/<source name>";

/** The one line that pairs the two: said on the BeReach guide and in the docs. */
export const BEREACH_PAIRING = "Use BeReach to find and reach people, supacrm to remember them.";

const LIVE_PAGES: readonly ChannelPage[] = [
  {
    slug: "gmail",
    channel: "gmail",
    name: "Gmail",
    title: "Connect Gmail to your AI assistant's CRM · supacrm",
    description: "A small kit on your Mac reads your Gmail every five minutes and puts one line per message on the right person's row. The mail itself stays in your mailbox.",
    h1: "Connect Gmail to the CRM your AI assistant reads",
    answer:
      "supacrm reads Gmail from your own Mac, not from a server. A small kit checks your mailbox every five minutes and writes one line per message on the right person's row: who, when, sent or received, the subject and the first words. The mail itself stays in Gmail.",
    how: "your computer",
    tldr: [
      "Every mail you send or get is one line on the right person, so your AI knows who wrote, when and about what.",
      "A new mail shows within about five minutes, and one command brings in the past 12 months.",
      "Gmail is read on your own Mac and the mail stays in Gmail. A sender supacrm does not know waits for your yes: nobody is added or guessed.",
    ],
    whatLands: [
      "One line per message, sent or received, at the message's own time.",
      "On each line: the subject, and for a mail they wrote, its first 12 words. Never the whole mail.",
      "The line goes on the person whose email address the CRM already holds, for one person only.",
      "A sender the CRM does not know goes on a list to confirm. Nobody is added or guessed without you.",
      "Each line carries Gmail's own message id, so a mail read twice is written once.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Put the kit on your Mac", p: "The kit comes with the repo. Run kit/install.sh with your workspace and your name. It asks for your key and keeps it in the Mac's Keychain, never in a file." },
      { h: "Sign in to Google", p: "Put your team's Google sign-in file (gmail.client.json) in the kit's tokens folder. Run the sign-in command that the kit's doctor prints, open the address it shows, and approve. The token stays on your Mac." },
      { h: "Check before anything is written", p: "Run kit/run.sh doctor until no line is red. Then run node kit/collect.cjs --dry: it shows what is new in your mailbox and writes nothing." },
      { h: "Turn the listening on", p: "Run kit/run.sh collect-on. The kit now reads the mailbox every five minutes. The first read goes back 96 hours. For the past, node kit/history.cjs --write reads 12 months of mail once." },
    ],
    asks: ["Who is Maya Lindqvist?", "What was said with Norte Labs by email?", "When did Tomás Rivera last write to me?"],
    limits: [
      "The kit runs on a Mac today. There is no hosted Gmail connection.",
      "It does not copy your mail to the CRM. A line holds the subject and a few first words.",
      "It does not send mail. supacrm never sends anything.",
      "It skips mail between people of your own company's domains.",
      "It is not live to the second: a new mail shows within about five minutes, while your Mac is on.",
    ],
    faq: [
      { q: "Does supacrm store my emails?", a: "No. The CRM keeps one line per message: who, when, the subject and the first words. The full mail stays in Gmail, and the Google token stays on your Mac." },
      { q: "Why does Gmail connect from my computer and not by webhook?", a: "Gmail only pushes new mail through Google's Pub/Sub, which needs a cloud project. Reading from your Mac every five minutes needs none, and your token never leaves your machine." },
      { q: "What happens with a sender supacrm does not know?", a: "They go on a list to confirm. The kit never adds a person by itself and never guesses that two addresses are the same person." },
      { q: "Can it read old mail?", a: "Yes. One command reads the last 12 months once. Running it a second time writes nothing new." },
    ],
    related: ["whatsapp", "cal-com", "instantly"],
    updated: "2026-12-07",
  },
  {
    slug: "whatsapp",
    channel: "whatsapp",
    name: "WhatsApp",
    title: "WhatsApp CRM without the Business API, for your AI · supacrm",
    description: "supacrm reads your WhatsApp chats on your own Mac and notes who wrote and when on each person's row, found by phone number. No text leaves your Mac.",
    h1: "Put your WhatsApp chats in your CRM, without the Business API",
    answer:
      "WhatsApp lives on your phone and your Mac, so supacrm reads it there. A WhatsApp bridge on your Mac keeps a local copy of your chats, and the kit reads that copy, read-only. Each message becomes one line on the person's row: who wrote, when, and whether it was a voice note. No message text is written to the CRM.",
    how: "your computer",
    tldr: [
      "Your AI knows who wrote you on WhatsApp and when, beside the same person's emails and calls.",
      "No WhatsApp Business account and no Business API: a bridge links to your own WhatsApp, like WhatsApp Web, and no message text leaves your Mac.",
      "Direct chats are read, and a small group made for one customer. A number supacrm does not know waits for your yes.",
    ],
    whatLands: [
      "One line per message: you wrote or they wrote, at the message's own time.",
      "A voice note is marked as a voice note. The words are not copied.",
      "The line goes on the person whose phone number or WhatsApp id the CRM holds.",
      "Direct chats are read. A small group made for one customer is read too, and the line says which group.",
      "A number the CRM does not know goes on a list to confirm.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Put the kit on your Mac", p: "The kit comes with the repo. Run kit/install.sh with your workspace and your name. Your key goes in the Mac's Keychain." },
      { h: "Link WhatsApp to the bridge", p: "Start the WhatsApp bridge on your Mac and link it to your account, the way you link WhatsApp Web. It keeps your chats in a folder on your Mac." },
      { h: "Tell the kit where the chats are", p: "Add the bridge's folder to your local settings file: \"whatsapp\": { \"store\": \"<folder>\" }. The kit opens it read-only." },
      { h: "Check, then turn it on", p: "node kit/collect.cjs --dry shows what is new and writes nothing. kit/run.sh collect-on then reads every five minutes. node kit/history.cjs --write reads every direct chat of the past once." },
    ],
    asks: ["What was said with Norte Labs?", "When did Maya Lindqvist last write to me on WhatsApp?", "Brief me before I call Tomás Rivera."],
    limits: [
      "It needs a Mac that stays on, with the bridge linked to your WhatsApp.",
      "It does not use the WhatsApp Business API, and it cannot send a message.",
      "Broadcast lists and ordinary groups are left out.",
      "The CRM holds no message text from WhatsApp, only who wrote and when.",
    ],
    faq: [
      { q: "Is my WhatsApp text sent to the cloud?", a: "No. The CRM gets one line per message: who wrote, when, and whether it was a voice note. The chats stay in the bridge's folder on your Mac." },
      { q: "How does it know a WhatsApp number and an email are the same person?", a: "The row holds every id of a person: emails, phone numbers, WhatsApp, LinkedIn. A message is put on a row only when its number is already on that row. When supacrm is not sure, it asks you." },
      { q: "Does it read group chats?", a: "Only a small group made for one customer, named with their company. Broadcasts and other groups are left out." },
      { q: "Do I need a WhatsApp Business account?", a: "No. The bridge links to your own WhatsApp, like WhatsApp Web does." },
    ],
    related: ["gmail", "calls", "linkedin"],
    updated: "2026-12-07",
  },
  {
    slug: "linkedin",
    channel: "linkedin",
    name: "LinkedIn",
    title: "LinkedIn replies and invitations in your AI's CRM · supacrm",
    description: "The outreach tool your LinkedIn account runs on pushes accepted invitations, replies and sent messages to supacrm. Each lands on the person's row.",
    h1: "Connect LinkedIn to your AI assistant's CRM",
    answer:
      "supacrm does not log in to LinkedIn. The outreach tool your account already runs on tells it, by a signed webhook, when an invitation is accepted, a reply comes in or a message goes out. The kit on your Mac reads the older one-to-one threads through that same tool, so the history is there too.",
    how: "webhook",
    tldr: [
      "The moment someone accepts your invitation or replies on LinkedIn, your AI knows, on the right person.",
      "A message you sent lands too, and each person keeps LinkedIn's member id, so a new profile address is still the same person.",
      "supacrm never logs in to LinkedIn and never sends an invitation or a message.",
    ],
    whatLands: [
      "An accepted invitation, as a dated signal on the person.",
      "A reply received: one line with its time. The push does not carry the reply's text.",
      "A message sent: one line with its first 300 characters.",
      "Two ids for the person: LinkedIn's member id, which never changes, and their profile address, which can.",
      "From the kit's read of past threads: one line per message with its first 12 words.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Add a LinkedIn source to your workspace", p: "In your workspace's sources file, add: { \"type\": \"linkedin\", \"webhook\": true, \"tokenEnv\": \"LINKEDIN_WEBHOOK_SECRET\", \"owner\": \"<you>\" }. The owner is the teammate whose account it is." },
      { h: "Point the outreach tool at supacrm", p: `In the outreach tool, add a webhook to ${PUSH_ADDRESS} for three events: invitation accepted, reply received, message sent.` },
      { h: "Save the signing secret", p: "Copy the webhook's signing secret (it starts with whsec_) into your workspace's secrets, under the name you gave in tokenEnv. supacrm refuses any call that is not signed with it, or that is more than five minutes old." },
      { h: "Read the past threads", p: "In the kit's local settings, name your LinkedIn account, and put the outreach tool's key in the Mac's Keychain. The kit then reads your one-to-one threads, every 30 minutes at most." },
    ],
    asks: ["Who accepted my invitation this week?", "What did I last send Inès Moreau on LinkedIn?", "Who is Tomás Rivera, and where did we first talk?"],
    limits: [
      "It needs an outreach tool that signs its webhooks the Standard Webhooks way and sends these three events. supacrm has no LinkedIn login of its own.",
      "A push only adds a line to a person the CRM already holds. It never creates a person.",
      "It never sends an invitation or a message.",
      "Company pages and group threads are left out.",
      "Sources are set in a file today, not from a settings screen.",
    ],
    faq: [
      { q: "Does supacrm log in to my LinkedIn account?", a: "No. It only receives signed calls from the outreach tool your account runs on, and reads past threads through that tool's read access." },
      { q: "What if someone changes their LinkedIn profile address?", a: "The row also holds LinkedIn's member id, which never changes. A push that names the member id still finds the person." },
      { q: "Can supacrm send LinkedIn messages?", a: "No. supacrm keeps the record. A message goes out only from your own account, by your own hand or your own tool." },
    ],
    related: ["bereach", "instantly", "gmail", "webhook"],
    updated: "2026-12-07",
  },
  {
    slug: "bereach",
    channel: "bereach",
    name: "BeReach",
    title: "BeReach to CRM: LinkedIn invitations and replies · supacrm",
    description: "Every LinkedIn invitation accepted, reply received and message sent with BeReach lands on the right person's row in supacrm, signed, and written once.",
    h1: "Connect BeReach: every LinkedIn reply on the right person",
    answer:
      "BeReach is the AI SDR for LinkedIn: it finds the right people and the reason to write to each, and your invitations and messages go out under your name. supacrm remembers what happens next. BeReach's signed webhook tells it when an invitation is accepted, a reply comes in or a message goes out, and each lands on the person's row, beside their emails, calls and bookings.",
    why: `${BEREACH_PAIRING} BeReach works from your assistant through its own MCP connector, and supacrm is the memory that same assistant reads: a LinkedIn reply sits on the same row as the email they sent last month and the call they booked for next week.`,
    how: "webhook",
    tldr: [
      "The moment someone accepts or replies on LinkedIn, your AI knows: it lands on the right person, beside their emails, calls and bookings.",
      "Three BeReach events land: an invitation accepted, a reply received, a message sent. The person is found by their LinkedIn address or member id, never by a name.",
      "Nobody is created without you, and every call is signed: one BeReach did not sign, or signed more than five minutes ago, is refused.",
    ],
    whatLands: [
      "An invitation accepted: one line, \"Accepted your invitation on LinkedIn\", and a dated signal on the person.",
      "A reply received: one line, \"Replied on LinkedIn\", at the time they replied. BeReach does not send the reply's text.",
      "A message sent with BeReach: one line, \"You messaged them on LinkedIn\", with the first twelve words of the message.",
      "LinkedIn's member id, kept beside the profile address, so a person who changes their address is still found.",
      "Nothing twice: each event carries BeReach's own id, and a retry is written once.",
      "Somebody supacrm does not hold waits under \"To confirm\". Add them, and what waited lands by itself.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Create the BeReach channel", p: "In the app (app.supacrm.ai/channels), open Channels and press Connect beside BeReach, or tell your assistant \"connect the bereach channel\". Copy the channel's address: https://app.supacrm.ai/in/<workspace>/any/bereach?key=<the channel's key>." },
      { h: "Make a BeReach API key", p: "In BeReach, open Settings, then API keys, then Manage keys, and create a key. Setting the webhook needs a workspace admin of BeReach." },
      { h: "Point BeReach's webhook at supacrm", p: "BeReach's webhook is set through its API, with the call below: PUT https://api.bereach.ai/workspace/webhook, the key as the bearer token, the channel's address as the url and the three events. A BeReach workspace has one webhook, so read it first with a GET on the same address: setting it moves it here." },
      { h: "Save the signing secret", p: "The first answer shows the signing secret once; it starts with whsec_. Paste it on the BeReach channel in supacrm, under The tool's own secret. From then on, only the calls BeReach signed get in. Lost it? POST https://api.bereach.ai/workspace/webhook/secret makes a new one and shows it once." },
      { h: "See the first line", p: "The next invitation accepted, reply or message sent with BeReach shows on the Channels page within seconds, on the person's row. An acceptance is found at BeReach's scheduled check of your account, so its line can come a few hours after the click." },
    ],
    paste: {
      title: "The call that points BeReach at supacrm",
      text: 'curl -X PUT https://api.bereach.ai/workspace/webhook \\\n  -H "Authorization: Bearer <your BeReach API key>" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"url": "<the BeReach channel\'s address>", "events": ["invitation.accepted", "reply.received", "message.sent"]}\'',
    },
    source: "https://registry.scalar.com/@bereach/apis/bereach-api/latest#tag/webhooks",
    asks: ["Who accepted my LinkedIn invitation this week?", "Who replied on LinkedIn and has not heard back from me?", "Brief me on Inès Moreau before I answer her on LinkedIn."],
    limits: [
      "supacrm never sends an invitation or a message. BeReach sends them, under your name.",
      "BeReach's reply event carries no text: the line says they replied, and when.",
      "An event only adds a line to somebody supacrm already holds. It never creates a person.",
      "A name alone never places an event: two people can share one.",
      "A BeReach workspace has one webhook address. Pointing it here moves it from wherever it was.",
    ],
    faq: [
      { q: "Does supacrm have a BeReach integration?", a: "Yes, a ready one. Create the BeReach channel, point BeReach's workspace webhook at its address and paste BeReach's signing secret. Invitations accepted, replies and messages sent then land on the person's row." },
      { q: "How is a call from BeReach checked?", a: "BeReach signs every call the Standard Webhooks way, with a secret that starts with whsec_. Once that secret is saved on the channel, supacrm checks the signature and the time of every call, and refuses one that fails either." },
      { q: "Do I need both BeReach and supacrm in my assistant?", a: `They do different jobs. ${BEREACH_PAIRING} With both connected, your assistant finds a lead with BeReach and reads in supacrm what was already said with them, on every channel.` },
      { q: "What if someone changes their LinkedIn address?", a: "BeReach sends LinkedIn's member id with every event, and supacrm keeps it on the person. The member id stays the same, so the next event still finds them." },
      { q: "What happens to a BeReach event from somebody supacrm does not know?", a: "Nothing is written and nobody is created. The event waits under \"To confirm\" on the Channels page; add the person and what waited lands by itself." },
    ],
    related: ["linkedin", "lemlist", "instantly", "webhook"],
    updated: "2026-12-07",
  },
  {
    slug: "cal-com",
    channel: "calcom",
    name: "Cal.com",
    title: "Cal.com bookings in your AI assistant's CRM · supacrm",
    description: "A signed Cal.com webhook tells supacrm when a meeting is booked, moved or cancelled. The booking lands on your guest's row, found by their email address.",
    h1: "Connect Cal.com bookings to your AI assistant's CRM",
    answer:
      "Add one webhook in Cal.com and every booking reaches supacrm as it happens. A meeting booked, moved or cancelled becomes a dated line on your guest's row, found by the exact email they booked with. Each call is signed with a secret only you and Cal.com hold.",
    how: "webhook",
    tldr: [
      "The moment someone books, moves or cancels a meeting, your AI knows who they are and what was said before.",
      "A cancelled meeting deletes nothing: it is one more line, and the history keeps both.",
      "Three Cal.com triggers (created, cancelled, rescheduled), each checked against your secret in the X-Cal-Signature-256 header.",
    ],
    whatLands: [
      "Booked: the day, the hour and time zone, the host's first name and the event type.",
      "Cancelled: a line that says which meeting was cancelled.",
      "Moved: the new booking, and a line on the old one that says where it moved.",
      "A dated signal that this person booked a call.",
      "Each line carries Cal.com's booking id, so the same booking is never written twice.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Add a Cal.com source to your workspace", p: "In your workspace's sources file, add: { \"type\": \"calcom\", \"webhook\": true, \"tokenEnv\": \"CALCOM_WEBHOOK_SECRET\", \"owner\": \"<you>\" }. Add \"exclude\": [\"internal\"] to leave out event types whose name holds a word." },
      { h: "Choose a secret", p: "Pick a long random secret and save it in your workspace's secrets under the name you gave in tokenEnv." },
      { h: "Create the webhook in Cal.com", p: `In Cal.com, open Settings, Developer, Webhooks. Add ${PUSH_ADDRESS} with the same secret, and tick three triggers: booking created, booking cancelled, booking rescheduled.` },
      { h: "Book a slot yourself", p: "Book a meeting from an address the CRM already holds, then ask your assistant about that person. The booking is on their row." },
    ],
    asks: ["Who booked a call with me this week?", "Brief me before my 3pm call.", "Did Maya Lindqvist move our meeting?"],
    limits: [
      "A booking from an address the CRM does not hold is not written by the webhook. The kit on your Mac reads bookings too and puts such a guest on the list to confirm.",
      "It never creates, moves or cancels a booking.",
      "A booking with no outside guest is skipped.",
      "Sources are set in a file today, not from a settings screen.",
    ],
    faq: [
      { q: "Which Cal.com events does supacrm read?", a: "Three: booking created, booking cancelled and booking rescheduled. Cal.com's ping writes nothing." },
      { q: "How does supacrm know a webhook call really comes from Cal.com?", a: "Cal.com signs each call with your secret, in the X-Cal-Signature-256 header. supacrm computes the same signature and refuses a call that does not match." },
      { q: "What if the guest booked with a different email?", a: "The webhook only writes on an exact address the CRM holds. An unknown address is picked up by the kit's own read of your bookings and waits for you to confirm who it is." },
      { q: "Does a cancelled meeting delete anything?", a: "No. A cancellation is one more line on the person's row. The history keeps both." },
    ],
    related: ["calls", "gmail", "webhook", "zoom"],
    updated: "2026-12-07",
  },
  {
    slug: "instantly",
    channel: "coldemail",
    name: "Instantly",
    title: "Instantly replies in your AI assistant's CRM · supacrm",
    description: "supacrm reads your Instantly campaigns with a read-only API key and keeps who clicked, who answered and who was marked interested. It changes nothing there.",
    h1: "See who answered your Instantly campaigns, from your assistant",
    answer:
      "supacrm reads Instantly through its API with a key that can only read. It keeps the people who did something in a cold email campaign: clicked, answered, or were marked interested. It never creates, changes or deletes anything in Instantly.",
    how: "read-only API",
    tldr: [
      "Your AI knows who clicked, who answered and who was marked interested, on the same person as their other channels.",
      "Opens are never counted; bounces, unsubscribes and out-of-office replies write nothing.",
      "The key can only read (campaigns:read and leads:read). The first read looks back 90 days.",
    ],
    whatLands: [
      "A person enters only when they clicked, answered or were marked interested. The list a campaign mails does not.",
      "Three dated signals: clicked, replied, interested.",
      "Their email, name, company, job title, and the LinkedIn address when the list has that column.",
      "The mailbox of yours that last wrote to them.",
      "No reply text is read through the API.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Make a read-only API key in Instantly", p: "Create an API v2 key with two scopes only: campaigns:read and leads:read. Save it in your workspace's secrets, for example as INSTANTLY_API_KEY." },
      { h: "Add the source to your workspace", p: "In your workspace's sources file, add: { \"type\": \"instantly\", \"tokenEnv\": \"INSTANTLY_API_KEY\" }." },
      { h: "Choose which campaigns are read", p: "Add \"include\": [\"acme\"] to read only campaigns whose name holds a word, and \"exclude\": [\"partner\"] to leave some out. Exclude wins. A campaign with no name is never read." },
      { h: "Let a pass run", p: "The app reads each source on its regular pass, 3,000 leads at most each time, and goes on where it stopped. The first read looks back 90 days." },
    ],
    asks: ["Who answered my cold emails this week?", "Who was marked interested and has no meeting yet?", "Who is Tomás Rivera, and which campaign reached him?"],
    limits: [
      "An open is not counted: mail apps open mail by themselves.",
      "Not interested, bounced, unsubscribed and out-of-office replies write nothing.",
      "It never sends an email and never edits a campaign or a lead.",
      "It is not live: a click shows after the next pass. Instantly can also push replies and interest by webhook, as they happen.",
      "Sources are set in a file today, not from a settings screen.",
    ],
    faq: [
      { q: "Can supacrm change my Instantly campaigns?", a: "No. It makes two calls only: list the campaigns and list their leads. Give it a key with the campaigns:read and leads:read scopes and it cannot do more." },
      { q: "Does every lead of a campaign land in the CRM?", a: "No. Only a person who clicked, answered or was marked interested. The CRM holds people who did something, not the list you mailed." },
      { q: "Why are opens not counted?", a: "Because many mail apps open a mail by themselves. An open says little about the person, so it is never a signal." },
      { q: "Can I get replies as they happen?", a: "Yes. Add a second source with \"webhook\": true and point Instantly's reply and interest webhooks at it. A reply then lands as one line, with the subject and its first words." },
    ],
    related: ["linkedin", "gmail", "smartlead", "lemlist"],
    updated: "2026-12-07",
  },
  {
    slug: "calls",
    channel: "call",
    name: "Calls",
    title: "Log recorded calls in your AI assistant's CRM · supacrm",
    description: "Your call recorder pushes each finished call to supacrm by webhook. The summary, the length and the transcript land on the row of the person you talked to.",
    h1: "Log every recorded call in your CRM, on the person you talked to",
    answer:
      "When a call ends, your call recorder sends it to supacrm by webhook. The call lands on each participant the CRM holds by an exact email or phone number: one line that says you talked, with the summary's gist and the length. The transcript and the recording's link are kept with it.",
    how: "webhook",
    tldr: [
      "Every call lands on the person you talked to, so your AI can say what was agreed, weeks later.",
      "The transcript is kept with the call, and the recording stays where your recorder keeps it.",
      "Any recorder that can POST the finished call as JSON works. A call with nobody supacrm knows, or among your own team, is dropped whole.",
    ],
    whatLands: [
      "One line per call: talked, with the gist of the summary and the length. Or no answer.",
      "The call itself: title, summary, transcript and the recording's https link.",
      "It lands on each participant found by an exact email or phone number. Never by a name alone.",
      "The recorder's own call id, so a call sent twice is one line.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Add a calls source to your workspace", p: "In your workspace's sources file, add: { \"type\": \"calls\", \"name\": \"calls\", \"webhook\": true, \"tokenEnv\": \"CALLS_WEBHOOK_SECRET\", \"owner\": \"<you>\" }. The owner is the teammate whose recorder it is." },
      { h: "Choose a secret", p: "Pick a long random secret and save it in your workspace's secrets under that name. The recorder sends it as a bearer token with every call." },
      { h: "Point the recorder at supacrm", p: `Set the recorder's webhook to POST ${PUSH_ADDRESS} when a call is finished.` },
      { h: "Send the call in this shape", p: "{ \"calls\": [{ \"id\", \"at\", \"durationS\", \"answered\", \"title\", \"summary\", \"transcript\", \"recording\", \"by\", \"participants\": [{ \"name\", \"email\", \"phone\" }] }] }. Only id and at are required." },
    ],
    asks: ["What did Maya Lindqvist say on our last call?", "Who did I call this week that did not pick up?", "Brief me before my call with Norte Labs."],
    limits: [
      "supacrm does not record calls and does not place them. It takes what your recorder sends.",
      "A call that matches nobody in the CRM is not kept at all. Neither is a call among your own team.",
      "A group call and a failed recording are not kept.",
      "A participant known only by a name is not matched.",
      "Sources are set in a file today, not from a settings screen.",
    ],
    faq: [
      { q: "Which call recorders work with supacrm?", a: "Any recorder or automation that can POST the finished call as JSON, with a secret as a bearer token. The shape is short: an id, a time, and who took part." },
      { q: "Is the transcript stored?", a: "Yes, when the recorder sends one. It is kept with the call so a brief can point to what was really said. The recording stays where the recorder keeps it: supacrm holds its link." },
      { q: "What happens to a private call?", a: "A call with somebody the CRM does not hold is dropped. Nothing of it is kept." },
    ],
    related: ["cal-com", "whatsapp", "webhook", "ringover", "aircall"],
    updated: "2026-12-07",
  },
  {
    slug: "webhook",
    channel: "webhook",
    name: "Any webhook",
    title: "CRM webhook: connect any tool to your AI's CRM · supacrm",
    description: `Any tool that can send a webhook plugs into supacrm. One address per tool, a ready mapping for ${MAPPED.length} tools, and your assistant writes the mapping for any other.`,
    h1: "Connect any tool to your CRM with a webhook",
    answer:
      `Any tool that can send a webhook plugs into supacrm. Each tool gets its own address: POST /in/<workspace>/any/<channel>. A mapping says where the person is in what the tool sends. There is a ready mapping for ${MAPPED.length} tools, and your assistant writes one for any other tool.`,
    how: "webhook",
    tldr: [
      "If a tool can send a webhook, your AI can remember what happened there, on the right person.",
      `${MAPPED.length} tools have a ready mapping; for any other, your assistant reads one event and writes the mapping.`,
      "A person is found by an exact id only, never by a name, and nobody is created without you. Each channel has its own key.",
    ],
    whatLands: [
      "One line on the person's row: what happened, when, and on which tool.",
      "The first twelve words of what they wrote, never the whole message.",
      "The ids the event carried that the row did not have yet: an email, a phone number, a LinkedIn address.",
      "Nothing twice: an event the tool sends again is written once.",
    ],
    steps: [
      INSTALL_STEP,
      { h: "Create the channel", p: "Open the Channels page of the app (app.supacrm.ai/channels), or ask your assistant: \"connect the typeform channel\". Pick a name in lower case. A channel named like a ready mapping starts with it." },
      { h: "Copy its address into the tool", p: `Copy the whole address from the Channels page: ${ANY_ADDRESS}. Paste it where the tool asks for a webhook URL. A tool that cannot put a key in the address can send it as a bearer token, a basic-auth password or an X-Channel-Key header, or sign the body with it.` },
      { h: "Let it send one event", p: "With a ready mapping, the event lands on the right person at once. With no mapping yet, it waits in the channel's inbox." },
      { h: "For any other tool, ask your assistant to map it", p: "Say: \"map my new channel\". Your assistant reads the waiting event, proposes where the email, the phone and the date are, and saves the mapping. What waited is read at once." },
    ],
    asks: ["Connect the typeform channel.", "Map the event that is waiting on my-backend.", "Who filled the contact form this week?"],
    limits: [
      "It finds a person by an exact id only: an email, a phone number, a LinkedIn address or the tool's own id. Never by a name.",
      "It never creates a person. Somebody supacrm does not know waits under \"To confirm\" until you add them.",
      "A tool that names people by its own id, like a chat tool, waits once until you say who that id is.",
      "A request without the channel's key is refused.",
      "The ready mappings follow each tool's public documentation. Send one real event and check the line it writes.",
    ],
    faq: [
      { q: "Does supacrm have a generic webhook?", a: `Yes. Every tool gets its own address under /in/<workspace>/any/<channel>, and takes any JSON or form. A mapping says where the person is in it. ${MAPPED.length} tools have a ready mapping.` },
      { q: "Which tools have a ready mapping?", a: `${MAPPED.map((c) => c.name).join(", ")}.` },
      { q: "What if my tool is not in the list?", a: "It works the same way. Point its webhook at a new channel, let it send one event, and ask your assistant to map it. You can also write the mapping yourself on the Channels page." },
      { q: "What happens to somebody supacrm does not know?", a: "Nothing is written and nobody is created. They wait under \"To confirm\" on the Channels page. Add them, and what waited lands by itself." },
      { q: "How is a webhook call checked?", a: "Each channel has its own key. It travels in the address, as a bearer token, as a basic-auth password, in an X-Channel-Key header, or as an HMAC SHA-256 signature of the body." },
      { q: "Can I import a file instead?", a: `Yes. The Channels page takes a CSV of your own, or the people export of HubSpot, Pipedrive, ${FILES.map((c) => c.name).join(", ")}. A row needs an email or a LinkedIn address.` },
    ],
    related: ["calls", "cal-com", "stripe-customer", "stripe-checkout", "telegram"],
    updated: "2026-12-07",
  },
];

/** The channels with a guide of their own (the six that connect today, and the door for any webhook). */
export const GUIDE_PAGES = LIVE_PAGES;
export { IMPORT_PAGE, READY_PAGES };
/** Every channel page: adding a record, or a preset (lib/channel-presets.generated.ts), adds a page. */
export const CHANNEL_PAGES: readonly ChannelPage[] = [...LIVE_PAGES, ...READY_PAGES, IMPORT_PAGE];

export const channelPath = (slug: string) => `/channels/${slug}`;

export const channelPage = (slug: string) => CHANNEL_PAGES.find((c) => c.slug === slug);

/** "2026-12-07" as "Last updated 7 December 2026", the line every page shows. */
export function updatedLine(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `Last updated ${d} ${months[(m ?? 1) - 1]} ${y}`;
}

/** How a channel connects, as the pages word it. */
export const HOW_WORDS: Record<ChannelPage["how"], string> = {
  webhook: "By signed webhook",
  "your computer": "From your own Mac",
  "read-only API": "By read-only API",
  "ready mapping": "By webhook",
  file: "By file",
};

/** THE WHOLE STACK, as the hub, llms.txt and the metadata name it: every tool connects. A tool with a page
 *  links its guide; any other sends its own webhook to a channel the assistant maps, or is read by the assistant through
 *  that tool's own MCP server, which then notes what matters on the right person here. */
export type StackTool = { name: string; slug?: string; via?: "webhook" | "mcp" };
export const STACK: readonly { group: string; tools: readonly StackTool[] }[] = [
  { group: "Email and calendar", tools: [{ name: "Gmail", slug: "gmail" }, { name: "Outlook", via: "webhook" }, { name: "Google Calendar", via: "mcp" }, { name: "Cal.com", slug: "cal-com" }, { name: "Calendly", slug: "calendly" }] },
  { group: "Chat and support", tools: [{ name: "WhatsApp", slug: "whatsapp" }, { name: "LinkedIn", slug: "linkedin" }, { name: "Slack", slug: "slack" }, { name: "Microsoft Teams", via: "webhook" }, { name: "Telegram", slug: "telegram" }, { name: "Intercom", slug: "intercom" }, { name: "Crisp", slug: "crisp" }, { name: "Zendesk", slug: "zendesk" }, { name: "Front", via: "webhook" }] },
  { group: "Calls and meetings", tools: [{ name: "Recorded calls", slug: "calls" }, { name: "Aircall", slug: "aircall" }, { name: "Ringover", slug: "ringover" }, { name: "Zoom", slug: "zoom" }, { name: "Google Meet", via: "mcp" }, { name: "Gong", via: "webhook" }, { name: "Fireflies", via: "webhook" }] },
  { group: "CRMs and data", tools: [{ name: "HubSpot", slug: "hubspot" }, { name: "Pipedrive", slug: "pipedrive" }, { name: "Salesforce", via: "webhook" }, { name: "Attio", slug: "import" }, { name: "Notion", via: "mcp" }, { name: "Airtable", via: "webhook" }] },
  { group: "Outbound", tools: [{ name: "BeReach", slug: "bereach" }, { name: "Instantly", slug: "instantly" }, { name: "lemlist", slug: "lemlist" }, { name: "Smartlead", slug: "smartlead" }, { name: "Apollo", slug: "import" }, { name: "Clay", via: "webhook" }] },
  { group: "Payments and shop", tools: [{ name: "Stripe customers", slug: "stripe-customer" }, { name: "Stripe Checkout", slug: "stripe-checkout" }, { name: "Shopify", via: "webhook" }] },
  { group: "Forms", tools: [{ name: "Typeform", slug: "typeform" }, { name: "Tally", slug: "tally" }, { name: "Google Forms", slug: "google-forms" }] },
  { group: "Automation", tools: [{ name: "Zapier", via: "webhook" }, { name: "Make", via: "webhook" }, { name: "n8n", via: "webhook" }, { name: "Any webhook", slug: "webhook" }] },
];
export const STACK_VIA: Record<NonNullable<StackTool["via"]>, string> = { webhook: "by webhook", mcp: "through its MCP" };
/** A short roll call for a description: the names a buyer looks for first. */
export const STACK_ROLL = "Gmail, Outlook, WhatsApp, Slack, HubSpot, Salesforce, Stripe, Shopify, Zapier, n8n";

/** The hub's words (/channels). */
export const CHANNELS_HUB = {
  h1: "Every channel you have. One memory for people.",
  description: `${STACK_ROLL} and anything else with an MCP or a webhook. It all lands on one person.`,
  answer:
    "Anything with an MCP or a webhook plugs into supacrm. Every email, chat, call, booking, form and payment lands on the person it's about, whichever address, number or profile they used. So your AI knows the customer who just paid, the candidate who went quiet and the investor who asked for the deck. A tool with a guide below takes a few clicks; any other takes one address, or one ask to your assistant.",
  tldr: [
    "Every tool you have feeds one memory: a person is one row, whichever email, phone number or LinkedIn address they wrote from.",
    "Any tool plugs in by webhook, with one address, or through its own MCP server, read by your assistant.",
    `${CHANNEL_PAGES.length} step-by-step guides, from Gmail and WhatsApp to Stripe, HubSpot and a CRM import.`,
  ],
  stackTitle: "Does my stack plug in?",
  stackText: "Yes. A name with a link has its own guide. Any tool that sends a webhook plugs in with one address. Any tool your assistant reaches through its own MCP server, it reads there and notes what matters here, on the right person.",
  gridTitle: "Guides, tool by tool",
  elseTitle: "What about a tool that is not here?",
  elseText:
    "It plugs in the same way. Point its webhook at a new channel, let it send one event, and ask your assistant to map it. Coming from another CRM? Import your people from a CSV or an export file. And your assistant can always note what happened, in your own words.",
} as const;

/** The words of one channel page, as plain text (llms-full.txt). */
export function channelText(c: ChannelPage, siteUrl: string): string {
  return [
    `## ${c.h1} (${siteUrl}${channelPath(c.slug)})`,
    "",
    `${updatedLine(c.updated)}. ${HOW_WORDS[c.how]}.`,
    "",
    c.answer,
    "",
    "In short:",
    ...c.tldr.map((x) => `- ${x}`),
    ...(c.why ? ["", c.why] : []),
    "",
    `### What lands on the person's row from ${c.name}?`,
    "",
    ...c.whatLands.map((x) => `- ${x}`),
    "",
    `### How do I connect ${c.name}?`,
    "",
    ...c.steps.map((s, i) => `${i + 1}. ${s.h ? `${s.h}. ` : ""}${s.p}`),
    ...(c.paste ? ["", `${c.paste.title}:`, "", "```", c.paste.text, "```"] : []),
    "",
    "### What can I ask my assistant after?",
    "",
    ...c.asks.map((x) => `- "${x}"`),
    "",
    "### What does it not do?",
    "",
    ...c.limits.map((x) => `- ${x}`),
    "",
    "### Questions",
    "",
    ...c.faq.flatMap((f) => [`**${f.q}** ${f.a}`, ""]),
  ].join("\n").trimEnd();
}
