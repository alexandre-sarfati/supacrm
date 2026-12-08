// THE PEOPLE DRAWN ON THE SITE: invented, each a painted portrait (components/brand/avatar.tsx, public/brand/people)
// on their own colour (`bg`), with the channels they are reached on (the segments of the ring they wear:
// components/brand/ring.tsx).
export type Person = { id: string; name: string; role: string; org: string; bg: string; channels: readonly string[] };

export const PEOPLE = {
  maya: { id: "maya", name: "Maya Lindqvist", role: "Head of Ops", org: "Harbor Studio", bg: "#F7D9C4", channels: ["whatsapp", "gmail", "linkedin", "calcom", "coldemail", "call"] },
  tomas: { id: "tomas", name: "Tomás Rivera", role: "Founder", org: "Norte Labs", bg: "#CFE4DA", channels: ["gmail", "whatsapp", "call"] },
  ines: { id: "ines", name: "Inès Moreau", role: "Sales lead", org: "Kettle", bg: "#E3DAF3", channels: ["linkedin", "calcom"] },
  jon: { id: "jon", name: "Jon Baptiste", role: "CTO", org: "Fieldnote", bg: "#F4E4B0", channels: ["gmail"] },
  lena: { id: "lena", name: "Lena Okafor", role: "COO", org: "Brightside", bg: "#D7E6F5", channels: ["gmail", "calcom", "whatsapp", "linkedin"] },
  aiko: { id: "aiko", name: "Aiko Tanaka", role: "Head of Growth", org: "Loomly", bg: "#F5D3D8", channels: ["coldemail", "gmail"] },
  piet: { id: "piet", name: "Piet de Vries", role: "Founder", org: "Kade", bg: "#DDEBC8", channels: ["linkedin", "whatsapp"] },
  rosa: { id: "rosa", name: "Rosa Blum", role: "Partner", org: "Atelier Nord", bg: "#D5ECEC", channels: ["gmail", "calcom"] },
  dayo: { id: "dayo", name: "Dayo Mensah", role: "VP Sales", org: "Tallis", bg: "#F2DCEB", channels: ["whatsapp"] },
  nilo: { id: "nilo", name: "Nilo Farah", role: "Head of Sales", org: "Quay", bg: "#E8E0D0", channels: ["call", "gmail", "linkedin"] },
  sam: { id: "sam", name: "Sam Whitlow", role: "Founder", org: "Pilot Bay", bg: "#DCE8E0", channels: ["calcom", "whatsapp", "gmail"] },
} as const satisfies Record<string, Person>;

export type PersonId = keyof typeof PEOPLE;
