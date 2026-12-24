// THE TOOLS WITH A READY MAPPING, one part each of /channels (/channels#<slug>), and the file import's part. What a tool sends, which
// keys are read, how its webhook is pointed and what to know first come from the product's own presets
// (lib/channel-presets.generated.ts, written by scripts/site-channels.ts from packages/core/src/connectors/presets.ts),
// so a page never says more than the mapping does. What is written here is what only a person can say: who the page is
// for, what to ask after, and the question people really have about that tool.

import type { ChannelPage } from "@/lib/channel-pages";
import { PRESET_FACTS, type PresetFacts } from "@/lib/channel-presets.generated";

type Words = {
  /** the mark's id in public/channels.svg */
  mark: string;
  name: string;
  h1: string;
  description: string;
  /** the direct answer under the H1 */
  answer: string;
  asks: [string, string, string];
  faq: { q: string; a: string };
  related: [string, string, string];
};

const WORDS: Record<string, Words> = {
  calendly: {
    mark: "calendly",
    name: "Calendly",
    h1: "Put every Calendly booking on the right person's row",
    description: "Point Calendly's webhook at supacrm. Each meeting booked or cancelled lands on the person who booked it, beside their emails and chats, for your AI assistant to read.",
    answer:
      "When somebody books you on Calendly, supacrm writes it on that person's row, next to their emails, their WhatsApp and their LinkedIn. Before the call, ask your assistant who they are: it already knows they booked, when, and what they answered on the form. The mapping is ready, you paste one address.",
    asks: ["Who booked a call with me this week?", "Brief me on Maya Lindqvist before our Thursday call.", "Who cancelled, and did anyone write to them since?"],
    faq: { q: "Does a rescheduled Calendly meeting show twice?", a: "It shows as it happened: a cancellation, then a new booking. Both lines are on the same person, in order." },
    related: ["cal-com", "zoom", "stripe-checkout"],
  },
  typeform: {
    mark: "typeform",
    name: "Typeform",
    h1: "Send Typeform answers to the CRM your AI assistant reads",
    description: "A Typeform response lands on the row of the person who filled it, found by the form's email or phone question. Your assistant knows who asked what, without an export.",
    answer:
      "A Typeform response is a person raising their hand. supacrm puts it on that person's row the moment it is sent: which form, when, and the first words of their long answer. If they already emailed you or booked a call, the form joins that history instead of starting a new contact.",
    asks: ["Who filled the contact form this week?", "What did Tomás Rivera write in the form?", "Which form answers did nobody reply to yet?"],
    faq: { q: "What if my Typeform has no email question?", a: "Then a response names nobody, and nothing is written. Add an Email question, or pass the address in a hidden field named email." },
    related: ["tally", "google-forms", "calendly"],
  },
  tally: {
    mark: "tally",
    name: "Tally",
    h1: "Connect Tally forms to your AI assistant's CRM",
    description: "Each Tally form response lands on the right person's row in supacrm, found by the form's email or phone field. One address to paste, the mapping is ready.",
    answer:
      "Tally sends each response to a webhook, and supacrm has the mapping for it. A response lands on the row of the person who filled the form, found by the email or phone field, with the form's name and the first words of what they wrote. Your assistant can then tell you who asked, and what else you know about them.",
    asks: ["Who filled my Tally form today?", "What do I know about the last person who asked for a demo?", "Did Inès Moreau fill the form before she wrote on LinkedIn?"],
    faq: { q: "Which Tally fields does supacrm read?", a: "The email field, the phone field, a field labelled Name or Full name, and the first long-text field. The form's name becomes the subject of the line." },
    related: ["typeform", "google-forms", "webhook"],
  },
  "stripe-customer": {
    mark: "stripe",
    name: "Stripe customers",
    h1: "Know the moment a lead becomes a Stripe customer",
    description: "When Stripe creates a customer, supacrm writes it on that person's row, found by email or phone. Your assistant sees who became a customer, in the same history as their messages.",
    answer:
      "The day somebody becomes a customer belongs in their story. Point Stripe's customer.created event at supacrm and the line \"Became a customer in Stripe\" lands on that person, after the emails, the call and the proposal that led there. Your assistant can tell a customer from a lead without opening Stripe.",
    asks: ["Who became a customer this month?", "Is Tomás Rivera a customer yet?", "Which new customers did I never speak to?"],
    faq: { q: "Does supacrm read my revenue or invoices from Stripe?", a: "No. It keeps one dated line: this person became a customer. Amounts, invoices and plans stay in Stripe." },
    related: ["stripe-checkout", "hubspot", "intercom"],
  },
  "stripe-checkout": {
    mark: "stripe",
    name: "Stripe Checkout",
    h1: "Put every Stripe checkout on the buyer's row",
    description: "A completed Stripe Checkout lands on the buyer's row in supacrm, found by the email they paid with. Your assistant knows who bought, right after who they talked to.",
    answer:
      "A completed checkout is the best signal a person can send. supacrm writes it on the buyer's row, found by the email they paid with, with the mode, the amount and the currency as Stripe sent them. Ask your assistant who bought this week and what was said with them before.",
    asks: ["Who completed a checkout this week?", "What did we say to Maya Lindqvist before she bought?", "Which buyers came from a LinkedIn conversation?"],
    faq: { q: "How is the amount written?", a: "As Stripe sends it: in the currency's smallest unit, with the currency beside it. 2198 usd is 21.98 dollars." },
    related: ["stripe-customer", "typeform", "crisp"],
  },
  intercom: {
    mark: "intercom",
    name: "Intercom",
    h1: "Bring Intercom conversations into your AI assistant's CRM",
    description: "When a person starts or answers an Intercom conversation, supacrm writes it on their row, found by email. Sales and support read the same history, through your assistant.",
    answer:
      "Support talks to the same people sales does. With Intercom connected, a conversation started or answered by a person lands on their row, with its first words. Before a renewal call, your assistant can tell you they wrote to support twice last week, and about what.",
    asks: ["Who wrote to support this week?", "Did Maya Lindqvist open a conversation before our call?", "What was the last thing Norte Labs asked in chat?"],
    faq: { q: "What about a visitor who gave no email in Intercom?", a: "Intercom knows them by its own contact id only. They wait under \"To confirm\" until you say whose id it is. From then on their conversations land by themselves." },
    related: ["crisp", "zendesk", "slack"],
  },
  crisp: {
    mark: "crisp",
    name: "Crisp",
    h1: "Put Crisp chats on the right person's row",
    description: "A visitor writes in your Crisp chat: supacrm puts the message on their row once they give an email or phone. The earlier messages of that chat land too.",
    answer:
      "A chat on your site often starts before you know who is writing. supacrm follows the Crisp session: the moment the visitor gives an email or a phone number, the session is theirs, and every message of it lands on their row, the earlier ones too. Your assistant then knows the chat and the emails are the same person.",
    asks: ["Who wrote in the chat today?", "What did the visitor from Harbor Studio ask?", "Has anyone from the chat booked a call?"],
    faq: { q: "Why does a Crisp message wait at first?", a: "A chat message carries no email. Crisp sends the email once, when the visitor gives it. Until then the session waits; after, all of it lands on the person." },
    related: ["intercom", "zendesk", "telegram"],
  },
  chatwoot: {
    mark: "chatwoot",
    name: "Chatwoot",
    h1: "Put Chatwoot chats on the right person's row",
    description: "A message in Chatwoot and your agent's answer land on the contact's row in supacrm, found by email or phone. Private notes stay in Chatwoot.",
    answer:
      "Your chat inbox knows what a person asked and what your team answered; your CRM usually does not. Point Chatwoot's webhook at supacrm: each message of a contact and each answer of an agent becomes a dated line on that person, with its first words, so your assistant can tell who is still waiting. Tried with Chatwoot 4.21.0, self-hosted, on 24 December 2026.",
    asks: ["Who wrote in Chatwoot and got no answer?", "What did Priya Nair ask us in the chat?", "What did we answer Marc Duval before his call?"],
    faq: { q: "Do Chatwoot private notes reach supacrm?", a: "Chatwoot sends them with every other message. supacrm writes no line for a private note, reads none of its words and does not keep its payload. Bot messages are left out too." },
    related: ["crisp", "intercom", "zendesk"],
  },
  zendesk: {
    mark: "zendesk",
    name: "Zendesk",
    h1: "Show Zendesk tickets in your AI assistant's CRM",
    description: "A Zendesk trigger tells supacrm when a ticket is opened. The ticket lands on the requester's row, found by email or phone, with its title and first words.",
    answer:
      "A ticket is part of the relationship. A Zendesk trigger posts each new ticket to supacrm, which writes it on the requester's row with the ticket's title and the first words of the request. Before you call a customer, your assistant can warn you that they opened a ticket yesterday.",
    asks: ["Who opened a ticket this week?", "Does Tomás Rivera have a ticket open before our call?", "Which customers wrote to support and to sales the same week?"],
    faq: { q: "Why do I paste a JSON body in Zendesk?", a: "Zendesk sends exactly the body you write in the trigger. The page gives one whose names the ready mapping reads: paste it as it is." },
    related: ["intercom", "crisp", "slack"],
  },
  hubspot: {
    mark: "hubspot",
    name: "HubSpot",
    h1: "Keep HubSpot, and let your AI assistant read who is who",
    description: "A HubSpot workflow sends a webhook to supacrm when a contact enters it. The event lands on that person's row, found by email or phone. Or import your contacts from a file.",
    answer:
      "You do not have to leave HubSpot. A workflow's \"Send a webhook\" action tells supacrm when a contact fills a form or changes stage, and the event lands on that person's row beside their WhatsApp, LinkedIn and calls, which HubSpot never saw. To bring your existing contacts, import HubSpot's export file once.",
    asks: ["Who entered the demo workflow this week?", "What else do I know about the last HubSpot lead?", "Which HubSpot contacts also wrote to me on WhatsApp?"],
    faq: { q: "Can I import my HubSpot contacts?", a: "Yes. Export your contacts from HubSpot and drop the file on the Channels page: supacrm reads HubSpot's own column names. A row needs an email or a LinkedIn address." },
    related: ["pipedrive", "import", "stripe-customer"],
  },
  pipedrive: {
    mark: "pipedrive",
    name: "Pipedrive",
    h1: "Connect Pipedrive to the CRM your AI assistant reads",
    description: "Pipedrive tells supacrm when a person is created. The event lands on that person's row, found by email or phone. Import your existing people from Pipedrive's export.",
    answer:
      "Pipedrive holds your deals; supacrm holds what was said. When a person is created in Pipedrive, a webhook writes it on their row in supacrm, next to the conversations Pipedrive does not see. Bring the people you already have with Pipedrive's export file, once.",
    asks: ["Who was added to Pipedrive this week?", "What was said with Norte Labs before the deal was opened?", "Which Pipedrive people never got a reply?"],
    faq: { q: "Does supacrm sync deals with Pipedrive?", a: "No. It reads one event, a person created, and it never writes to Pipedrive. Deals and stages stay there." },
    related: ["hubspot", "import", "lemlist"],
  },
  lemlist: {
    mark: "lemlist",
    name: "lemlist",
    h1: "Put lemlist replies on the right person's row",
    description: "A reply or an interest in a lemlist campaign lands on the person's row in supacrm, by email, phone or LinkedIn profile. Your assistant briefs you before you answer.",
    answer:
      "A reply to a campaign is the start of a conversation, and it should not live in the sending tool alone. supacrm writes each lemlist reply and each \"interested\" on the person's row, by email or on LinkedIn, with the campaign's name and the first words of the reply. When they book a call a week later, it is the same person.",
    asks: ["Who replied to my campaigns this week?", "Who was marked interested and did not book yet?", "What did Inès Moreau answer to my first email?"],
    faq: { q: "Does supacrm log every lemlist email sent?", a: "No. lemlist sends every campaign event, and the mapping keeps four: a reply and an interest, each by email or on LinkedIn. Opens, clicks and sends are left out." },
    related: ["smartlead", "instantly", "linkedin"],
  },
  smartlead: {
    mark: "smartlead",
    name: "Smartlead",
    h1: "Send Smartlead replies to your AI assistant's CRM",
    description: "Each reply to a Smartlead campaign lands on the person's row in supacrm, found by email, with the campaign's name and the reply's first words.",
    answer:
      "Smartlead tells supacrm the moment somebody answers a campaign. The reply lands on that person's row with the campaign's name and its first words, so the cold email, the WhatsApp that followed and the call are one history. Tick \"Email Reply\" on a campaign and paste one address.",
    asks: ["Who replied to my cold emails today?", "Which replies did I not answer yet?", "What do I know about the person who just replied from Kettle?"],
    faq: { q: "Is the Smartlead webhook set per campaign?", a: "Yes. In Smartlead you pick the campaign when you add the webhook. Add it to each campaign whose replies you want, with the same address." },
    related: ["lemlist", "instantly", "gmail"],
  },
  aircall: {
    mark: "aircall",
    name: "Aircall",
    h1: "Log every Aircall call on the right person's row",
    description: "When an Aircall call ends, supacrm writes it on the row of the person behind that number: the direction and the length. Your assistant knows who you spoke to.",
    answer:
      "A call leaves no trace unless somebody types a note. With Aircall connected, every ended call lands on the person supacrm holds by that phone number, inbound or outbound, with its length. Ask your assistant when you last spoke to someone: it answers with the day and the minutes.",
    asks: ["Who did I call today?", "When did I last speak to Tomás Rivera, and for how long?", "Who called and never got a call back?"],
    faq: { q: "Is a missed call written too?", a: "Yes, as no answer and not as a conversation, whether they called or you did. The line says which way it went and how many seconds it rang." },
    related: ["ringover", "calls", "zoom"],
  },
  ringover: {
    mark: "ringover",
    name: "Ringover",
    h1: "Put Ringover calls in the CRM your AI assistant reads",
    description: "Each call ended in Ringover lands on the person's row in supacrm, found by phone number, with its direction and length. No note to type after you hang up.",
    answer:
      "You hang up, and the call is already on the person's row. supacrm reads Ringover's call.ended and call.missed events and finds the person by phone number: the caller of an inbound call, the number dialled of an outbound one. The line holds the direction and the length, next to their emails and messages.",
    asks: ["Who did I speak to this week?", "How long was my last call with Maya Lindqvist?", "Which leads did I call twice with no answer?"],
    faq: { q: "How is the Ringover webhook created?", a: "With one call to Ringover's API, using an API key from its dashboard. The page gives the exact request. There is nothing to install." },
    related: ["aircall", "calls", "whatsapp"],
  },
  slack: {
    mark: "slack",
    name: "Slack",
    h1: "Bring shared Slack channels into your AI assistant's CRM",
    description: "A customer writes in a Slack channel you share: supacrm puts the message on their row, with its first words. One confirmation per person, then it follows them.",
    answer:
      "Your best customers write to you in a shared Slack channel, and no CRM sees it. supacrm reads those messages and puts each one on the person who wrote it. Slack names people by its own id, so the first message of each person waits for one confirmation; after that their messages land by themselves, the earlier ones too.",
    asks: ["Who wrote in our shared channels this week?", "What did Harbor Studio last ask on Slack?", "Which customers went quiet on Slack this month?"],
    faq: { q: "Does supacrm read all of my Slack?", a: "No. It reads only the channels you invite the app to, and it keeps the first twelve words of a message. Leave your own team's ids unconfirmed and their messages go nowhere." },
    related: ["telegram", "intercom", "whatsapp"],
  },
  telegram: {
    mark: "telegram",
    name: "Telegram",
    h1: "Connect a Telegram bot to your AI assistant's CRM",
    description: "A message to your Telegram bot lands on the right person's row in supacrm, found by Telegram id or by the phone number they share. Two steps to connect.",
    answer:
      "If your customers write to you on Telegram, a bot can hand those messages to supacrm. Each message lands on the person who wrote it, with its first words. Somebody who shares their contact with the bot is found by phone number at once; anybody else waits for one confirmation of whose id it is.",
    asks: ["Who wrote to the bot today?", "What did Tomás Rivera last say on Telegram?", "Who writes on Telegram and by email?"],
    faq: { q: "Does it read my personal Telegram chats?", a: "No. It reads the messages people send to your bot, and nothing else. Your own chats are not reachable by a bot." },
    related: ["slack", "whatsapp", "crisp"],
  },
  zoom: {
    mark: "zoom",
    name: "Zoom",
    h1: "Know who joined your Zoom meeting, in your AI assistant's CRM",
    description: "When a guest joins a Zoom meeting, supacrm writes it on their row, found by the email Zoom shows. Your assistant knows who really showed up.",
    answer:
      "A booking says somebody planned to come. Zoom says they came. supacrm writes \"Joined a Zoom meeting\" on the row of each guest whose email Zoom shows, so your assistant can tell who showed up, who did not, and what was said with them before and after.",
    asks: ["Who joined my meetings this week?", "Did Maya Lindqvist show up on Thursday?", "Who booked and never joined?"],
    faq: { q: "Why is a Zoom guest sometimes missing?", a: "Zoom shows a guest's email only when they joined signed in, or registered. A guest without one names nobody, and is left out rather than guessed." },
    related: ["calendly", "cal-com", "ringover"],
  },
  "google-forms": {
    mark: "googleforms",
    name: "Google Forms",
    h1: "Send Google Forms responses to your AI assistant's CRM",
    description: "An Apps Script posts each Google Forms response to supacrm, which puts it on the row of the person who answered, found by email, for your assistant to read.",
    answer:
      "Google Forms has no webhook, so a few lines of Apps Script do the job: on each response, the script posts the answers to supacrm. The response lands on the row of the person who filled the form, found by their email, with the form's title. You paste the script once and run one function.",
    asks: ["Who answered the form this week?", "What do I know about the last person who signed up?", "Who filled the form and also wrote to me?"],
    faq: { q: "Do I need to write the Apps Script myself?", a: "No. The page gives the whole script. You paste it, put your channel's address in its first line, and run installTrigger once." },
    related: ["typeform", "tally", "webhook"],
  },
};

// WHAT ONLY THIS TOOL'S PAGE SAYS, beside WORDS: a shorter description where the first ran past a results page's width, when the
// channel is worth connecting, and a second question people have about that tool's own webhook. Every fact is the
// preset's (lib/channel-presets.generated.ts): its events, its keys, its notes.
type More = { description?: string; why: string; faq: { q: string; a: string } };

const MORE: Record<string, More> = {
  calendly: {
    description: "Point Calendly's webhook at supacrm. Each meeting booked or cancelled lands on the person who booked it, beside their emails and chats, for your AI to read.",
    why: "Use it when Calendly is where a stranger first becomes a meeting: a lead, a candidate, a founder pitching you. The booking, the first words they wrote when booking and a later cancellation sit on one row, so the person who booked on Tuesday and the person who emailed you on Monday are not two contacts.",
    faq: { q: "Where do I add the webhook in Calendly?", a: "Calendly has no screen for webhooks. You create the subscription once with Calendly's API, using a personal access token, for two events: invitee.created and invitee.canceled." },
  },
  typeform: {
    description: "A Typeform response lands on the row of the person who filled it, found by the form's email or phone question. Your assistant knows who asked what.",
    why: "Use it for a contact form, a demo request, a job application or an intake form. The answer is on the person's row before you reply, so the first thing your assistant tells you is whether you already know them, and from which channel.",
    faq: { q: "Is a new Typeform webhook on by default?", a: "No. Typeform creates a webhook switched off. Turn it on in the form's Connect tab, under Webhooks, then press Send test request under View deliveries." },
  },
  tally: {
    why: "Use it when a Tally form is your sign-up, waitlist or contact form. A waitlist entry from somebody you spoke to last month shows up in that same history, not as a new name on a list.",
    faq: { q: "Does the Tally form have to be published?", a: "Yes. Tally sends the responses of a published form. Publish it, connect the webhook in its Integrations tab, then submit the form once to see the first line." },
  },
  "stripe-customer": {
    description: "When Stripe creates a customer, supacrm writes it on that person's row, found by email or phone, in the same history as their messages and calls.",
    why: "Use it to close the loop between selling and paying. The line is written the moment Stripe creates the customer, so a brief before a renewal call starts from a fact, not from memory.",
    faq: { q: "Which Stripe payload format does supacrm need?", a: "Snapshot. A thin event carries only an id, so it names nobody. When you create the event destination in Stripe's Workbench, pick the Snapshot format and the customer.created event." },
  },
  "stripe-checkout": {
    description: "A completed Stripe Checkout lands on the buyer's row in supacrm, found by the email they paid with. Your assistant knows who bought, and what they said first.",
    why: "Use it when people pay through a Stripe Checkout page. The purchase lands on the buyer within seconds, so you thank the right person and see which conversation came before the payment.",
    faq: { q: "Does a Stripe checkout create a new person in supacrm?", a: "No. The checkout is written on a person supacrm already holds by the email they paid with. A buyer it does not know waits under \"To confirm\" until you add them." },
  },
  intercom: {
    description: "When a person starts or answers an Intercom conversation, supacrm writes it on their row, found by email. Sales and support read one history.",
    why: "Use it when the people who buy from you also write to your support inbox. Sales then never calls a customer in the middle of an open problem without knowing about it.",
    faq: { q: "Which Intercom topics does supacrm listen to?", a: "Two: conversation.user.created and conversation.user.replied. The Intercom app that sends them needs the Read conversations permission." },
  },
  crisp: {
    why: "Use it when your website chat is where strangers become leads. Nothing is written while the visitor is anonymous. Once they type their email or phone into the chat, the whole session becomes part of their row.",
    faq: { q: "Which Crisp events do I tick?", a: "Three: message:send, session:set_email and session:set_phone. The first carries what the visitor wrote, the other two say who they are." },
  },
  chatwoot: {
    why: "Use it when Chatwoot is your shared inbox for the website chat, WhatsApp or email. The person who chatted on your pricing page, then booked a call, is one row, and an answer sent by a colleague in Chatwoot counts as answered.",
    faq: { q: "How are Chatwoot's webhook calls checked?", a: "Chatwoot signs each call with the webhook's secret. Once that secret is saved on the channel, a call it did not sign, or signed more than five minutes ago, is refused." },
  },
  zendesk: {
    why: "Use it when support runs in Zendesk and sales runs somewhere else. An account manager hears about the problem from the assistant, not from the customer during the call.",
    faq: { q: "Does supacrm follow a Zendesk ticket's replies and status?", a: "No. The trigger fires when a ticket is created, and that is the one line written. Replies, status changes and solved tickets stay in Zendesk." },
  },
  hubspot: {
    description: "A HubSpot workflow sends a webhook to supacrm when a contact enters it. The event lands on that person's row. Or import your contacts from a file.",
    why: "Use it when the company keeps HubSpot for marketing and reporting, and you want your assistant to know the whole person. HubSpot says when a contact entered a workflow; supacrm adds it to what was said on the channels HubSpot does not read.",
    faq: { q: "Which HubSpot plan has the Send a webhook action?", a: "The action is part of HubSpot's Data Hub Professional and above. HubSpot's app webhooks are not used here: they carry an id and no email, so they name nobody." },
  },
  pipedrive: {
    description: "Pipedrive tells supacrm when a person is created. The event lands on that person's row, found by email or phone. Import the rest from its export.",
    why: "Use it when deals live in Pipedrive and conversations live everywhere else. Your assistant can say who is already in the pipeline before you write to them.",
    faq: { q: "Which Pipedrive webhook do I create?", a: "One, in Settings, then Tools and apps, then Webhooks: event action create, event object person, with the channel's address as the endpoint." },
  },
  lemlist: {
    description: "A reply or an interest in a lemlist campaign lands on the person's row in supacrm, by email, phone or LinkedIn profile, for your assistant to read.",
    why: "Use it when lemlist runs your outbound by email and on LinkedIn. Only the moments a person answers or is marked interested are kept, so your CRM holds the people who reacted, not the list you contacted.",
    faq: { q: "How do I create the lemlist webhook?", a: "With one call to lemlist's API, using the API key from Settings, then Integrations. Send no event type: lemlist then posts every campaign event, and the mapping keeps the replies and the interests." },
  },
  smartlead: {
    why: "Use it when Smartlead sends your cold email. A reply is the moment a campaign turns into a conversation: everything after it, the call, the chat, the booking, joins the same row.",
    faq: { q: "Does supacrm keep the people who did not reply in Smartlead?", a: "No. The webhook sends replies only, and a reply is written on a person supacrm already holds by email. Sends, opens and clicks are not logged." },
  },
  aircall: {
    why: "Use it when your team calls from Aircall and nobody types call notes. Every ended call is dated and timed on the person, so \"did anyone call them back?\" has an answer.",
    faq: { q: "How does supacrm find the person behind an Aircall call?", a: "By the phone number of the call, and by the email of the contact saved in Aircall when there is one. The call is on whoever supacrm holds by that number, whichever way the call went." },
  },
  ringover: {
    why: "Use it when Ringover is your team's phone. Calls are the channel a CRM misses most often, because a call writes nothing down by itself. Here each one is a dated line with its direction and its length.",
    faq: { q: "Which number does supacrm match on a Ringover call?", a: "The other side's: the caller of an inbound call, and the number dialled of an outbound one. It is matched to a phone number supacrm already holds." },
  },
  slack: {
    why: "Use it when you run shared Slack channels with customers. What a customer asks there is part of the account's history, and it usually never reaches a CRM. After one confirmation per person, it does.",
    faq: { q: "Why does a Slack message wait before it lands?", a: "Slack names people by a user id, never by an email. The first message of each person waits under \"To confirm\" until you or your assistant say whose id it is. Then their messages land by themselves." },
  },
  telegram: {
    why: "Use it when customers reach you through a Telegram bot, for support or for sales. Each message to the bot is a dated line on the person, next to what they wrote by email or elsewhere.",
    faq: { q: "How do I point a Telegram bot at supacrm?", a: "Create the bot with @BotFather, then call Telegram's setWebhook once with the channel's address and allowed_updates set to message. Telegram then posts each message to supacrm." },
  },
  zoom: {
    why: "Use it to tell a booked meeting from a held one. A no-show and a real conversation look the same in a calendar. With Zoom connected, your assistant knows which guests joined.",
    faq: { q: "Why does Zoom ask for a Secret Token first?", a: "Zoom validates the address before it sends any event. Connect the channel in supacrm first, paste your Zoom app's Secret Token on its page, then press Validate in Zoom." },
  },
  "google-forms": {
    why: "Use it when a Google Form is your sign-up sheet, event registration or survey. The response is tied to the person by email, so your assistant can tell you who registered and what you already know about them.",
    faq: { q: "What does the Google Form need for supacrm to find the person?", a: "An email. Either the form collects the respondent's email address, or it has a question whose title contains the word email." },
  },
};

const INSTALL = { h: "Add supacrm to your assistant", p: "Paste the setup line from the home page in a new chat. Your assistant adds the MCP server and opens the sign-in. Sign in with Google or an email link." };
const UPDATED = "2026-12-07";

const KEY_WORDS: Record<PresetFacts["reads"][number], string> = { email: "an email address", phone: "a phone number", linkedin: "a LinkedIn address", handle: "the tool's own id" };
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`);

function readyPage(f: PresetFacts): ChannelPage {
  const w = WORDS[f.slug];
  const m = MORE[f.slug];
  if (!w || !m) throw new Error(`lib/channel-ready.ts has no words for the preset "${f.slug}"`);
  const says = list(f.says.map((s) => `"${s}"`));
  const n = w.name;
  return {
    slug: f.slug,
    channel: w.mark,
    name: n,
    description: m.description ?? w.description,
    h1: w.h1,
    answer: w.answer,
    why: m.why,
    how: "ready mapping",
    tldr: [
      `The moment something happens in ${n} (${f.lands.toLowerCase()}), your AI knows, on the right person.`,
      `${n} plugs in with a ready mapping: one webhook address to paste, nothing to map by hand. The person is found by ${f.keys}; nobody is created without you.`,
      f.keepsText ? `Only the first twelve words of what they wrote are kept; the rest stays in ${n}.` : `No text is copied from ${n}: the line says what happened and when.`,
    ],
    whatLands: [
      `Each ${n} event (${f.lands.toLowerCase()}) is one line on the person's row, at the time it happened.`,
      `The ${n} line reads ${says}.`,
      `The person behind a ${n} event is found by ${f.keys}.`,
      f.keepsText ? `The first twelve words of what they wrote are kept with the line, and the rest stays in ${n}.` : `No text is copied from ${n}; the line only says what happened and when.`,
      `An id a ${n} event carries that supacrm did not have yet (${list(f.reads.map((k) => KEY_WORDS[k]))}) is kept on the person.`,
      `When ${n} sends the same event twice, it is written once.`,
      `What ${n} sends, in its own words, is ${f.event}.`,
    ],
    steps: [
      INSTALL,
      { h: `Create the ${n} channel`, p: `In the app (app.supacrm.ai/channels), open Channels and press Connect beside ${f.vendor}, or tell your assistant "connect the ${f.slug} channel". Then copy the ${n} channel's address, https://app.supacrm.ai/in/<workspace>/any/${f.slug}?key=<the channel's key>.` },
      ...f.setup.map((p) => ({ h: "", p })),
      { h: `Check the first ${n} line`, p: `Send one real event from ${n} and its line shows on the Channels page within seconds, on a person supacrm already holds.` },
    ],
    paste: f.paste ?? undefined,
    source: f.docs,
    asks: [...w.asks],
    limits: [
      ...f.notes,
      `${n} only adds to a person supacrm already holds by an exact id, and somebody new waits under "To confirm" until you add them.`,
      `supacrm never writes to ${n}, and it never sends anything.`,
      `The ready mapping follows ${n}'s public documentation, so if your account sends something else, edit the mapping on the Channels page or ask your assistant to.`,
    ],
    faq: [
      { q: `Does supacrm have a ${n} integration?`, a: `Yes, through ${n}'s own webhook: supacrm gives the channel an address, ${n} posts to it, and a ready mapping says where the person is.` },
      w.faq,
      m.faq,
      { q: `What does supacrm keep from ${n}?`, a: `One line per ${n} event, reading ${says}, with its time${f.keepsText ? " and the first twelve words of what the person wrote" : ""}. The person is found by ${f.keys}.` },
      { q: `What happens to a ${n} event from somebody supacrm does not know?`, a: `Nothing from ${n} is written and nobody is created; the event waits under "To confirm" on the Channels page, and once you add the person, what waited lands by itself.` },
    ],
    related: [...w.related],
    updated: UPDATED,
  };
}

// The presets whose guide is written whole in lib/channel-pages.ts (LIVE_PAGES), not drawn from their facts here.
const OWN_GUIDE = new Set(["bereach"]);
export const READY_PAGES: readonly ChannelPage[] = PRESET_FACTS.filter((f) => !OWN_GUIDE.has(f.slug)).map(readyPage);

/** The file import: the people of another CRM, brought in once. */
export const IMPORT_PAGE: ChannelPage = {
  slug: "import",
  channel: "salesforce",
  name: "Import from another CRM",
  description: "Bring your people into supacrm from a CSV or the export of HubSpot, Pipedrive, Salesforce, Attio or Apollo. A row needs an email or a LinkedIn address.",
  h1: "Import your contacts from another CRM",
  why: "Use it on day one. Channels only add to people supacrm already holds, so an import is the fastest way to give every later message, booking and call a row to land on.",
  answer:
    "You do not start from zero. Export your people from HubSpot, Pipedrive, Salesforce, Attio or Apollo and drop the file on the Channels page: supacrm reads the column names those tools write. Your own CSV works too. Each row becomes one person, and from then on every message, booking and call lands on them.",
  how: "file",
  tldr: [
    "You do not start from zero: on day one your AI knows everyone your old CRM held.",
    "It reads the people export of HubSpot, Pipedrive, Salesforce, Attio and Apollo, or any CSV of your own, up to 1,000 rows a file. Each row needs an email or a LinkedIn address.",
    "An import never overwrites a person supacrm already holds, so the same file twice adds nobody.",
  ],
  whatLands: [
    "One person per row, with the name, the company and the role the file gives.",
    "Their ids: the email address, the LinkedIn address, and the phone number when it is written with its country code.",
    "A row needs an email or a LinkedIn address. A row with neither is left out.",
    "A file holds up to 1,000 rows. Cut a longer one in parts.",
    "Somebody supacrm already holds is left as they are: an import never overwrites a person.",
    "People only. Deals, tasks, notes and custom fields are not imported.",
  ],
  steps: [
    INSTALL,
    { h: "Export your people", p: "In your current CRM, export your contacts (or people, or leads) as a CSV. Keep the tool's own column names: supacrm knows them." },
    { h: "Drop the file on the Channels page", p: "In the app (app.supacrm.ai/channels), open Channels and choose the file. A CSV of your own works when it has a column for the email or the LinkedIn address." },
    { h: "Connect your channels", p: "Now that supacrm knows your people, connect the channels you talk to them on. Each new message lands on the right one." },
  ],
  asks: ["How many people do I have at Norte Labs?", "Who is Maya Lindqvist?", "Which imported people did I never talk to?"],
  limits: [
    "It imports people, not deals, tasks or pipelines.",
    "It does not sync: a contact added to your old CRM later is not copied. Import again, or connect that CRM's webhook.",
    "It never writes to the CRM you came from.",
    "A person with no email and no LinkedIn address cannot be matched to a message, so the row is left out.",
  ],
  faq: [
    { q: "Which CRM exports does supacrm read?", a: "The people export of HubSpot, Pipedrive, Salesforce, Attio and Apollo, with the column names those tools write, and any CSV of your own." },
    { q: "Will an import create duplicates?", a: "No. A row whose email or LinkedIn address supacrm already holds is left as it is. Importing the same file twice adds nobody." },
    { q: "Can I keep my old CRM and use supacrm too?", a: "Yes. Many teams keep their CRM for the pipeline and the reports, and use supacrm for who is who and what was said. HubSpot and Pipedrive can also send their new contacts by webhook." },
    { q: "Does the import bring my notes and deals?", a: "No. It brings the people. What was said with them comes from your channels once they are connected, and the kit can read the past of your mail and chats." },
  ],
  related: ["hubspot", "pipedrive", "webhook"],
  updated: UPDATED,
};
