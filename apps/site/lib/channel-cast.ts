import type { PersonId } from "@/lib/people";

// THE HOME'S CAST: who each painted face (lib/people.ts) is on the home, and the stack they live on. Every person a
// different world, so the page shows that ANY channel lands on the right person: a shop on Instagram and Stripe, a
// CTO on Discord and Loom, a support lead on Intercom and Zoom, an investor on Telegram and Notion. Invented people.
// A channel id is a symbol of public/channels.svg; its name and colour come from `markOf` (components/brand/ring.tsx).
export type CastPerson = {
  who: PersonId;
  name: string;
  role: string;
  org: string;
  /** the ring they wear, in order: each segment a channel, each with what it said (the hero's chip) */
  ring: readonly (readonly [string, string])[];
};

export const CAST = {
  maya: {
    who: "maya",
    name: "Maya Lindqvist",
    role: "Founder",
    org: "Harbor Studio, ceramics",
    ring: [
      ["instagram", "DMed you a photo of the glaze"],
      ["shopify", "ordered 40 mugs"],
      ["stripe", "paid invoice #204"],
      ["whatsapp", "“can you ship by March?”"],
      ["gmail", "replied to your quote"],
    ],
  },
  jon: {
    who: "jon",
    name: "Jon Baptiste",
    role: "CTO",
    org: "Fieldnote",
    ring: [
      ["discord", "joined your Discord"],
      ["loom", "watched your demo twice"],
      ["notion", "commented on the spec"],
      ["slack", "pinged #pilot at 1am"],
      ["gmail", "sent the security review"],
    ],
  },
  lena: {
    who: "lena",
    name: "Lena Okafor",
    role: "Head of Support",
    org: "Brightside",
    ring: [
      ["intercom", "opened a ticket"],
      ["zoom", "42 minutes on Zoom"],
      ["hubspot", "deal moved to Won"],
      ["zendesk", "rated you 5 out of 5"],
      ["call", "called back, 6 min"],
    ],
  },
  tomas: {
    who: "tomas",
    name: "Tomás Rivera",
    role: "Partner",
    org: "Norte Ventures",
    ring: [
      ["telegram", "read your deck at 11pm"],
      ["calcom", "booked Friday, 10am"],
      ["notion", "opened the data room"],
      ["linkedin", "shared your launch"],
      ["signal", "sent a voice note"],
    ],
  },
  ines: {
    who: "ines",
    name: "Inès Moreau",
    role: "Tech recruiter",
    org: "Kettle Talent",
    ring: [
      ["linkedin", "sent you a role"],
      ["gcal", "screening Thursday"],
      ["meet", "25 min on Meet"],
    ],
  },
  aiko: {
    who: "aiko",
    name: "Aiko Tanaka",
    role: "Head of Growth",
    org: "Loomly",
    ring: [
      ["typeform", "joined your waitlist"],
      ["x", "quoted your post"],
      ["gmail", "asked for a trial"],
    ],
  },
} as const satisfies Record<string, CastPerson>;

export type CastId = keyof typeof CAST;

/** The channels a cast member's ring is made of. */
export const ringOf = (p: CastPerson) => p.ring.map(([id]) => id);

/** The hero turns through these, one at a time. */
export const HERO_CAST = [CAST.maya, CAST.jon, CAST.lena, CAST.tomas] as const;

// The hero's corners: other people of the CRM, each in their own world.
export const CORNERS: readonly (readonly [PersonId, readonly string[]])[] = [
  ["rosa", ["paypal", "typeform", "gmail"]],
  ["dayo", ["aircall", "whatsapp", "teams"]],
  ["sam", ["discord", "x"]],
];

/** What supacrm holds on Lena in the home's comparison: each line from the channel it came from. */
export const LENA_FILLED = [
  ["hubspot", "Deal: Won, 48 seats"],
  ["intercom", "Ticket #881, open"],
  ["zoom", "42 minutes, Tuesday"],
  ["zendesk", "Rated you 5 out of 5"],
] as const;
