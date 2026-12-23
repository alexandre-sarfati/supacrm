import answers from "./answers.json";

// THE NORRGATE CASE: an invented company's CRM, closed on Monday 16 November 2026. `answers.json` is what supacrm itself
// answered about each person (instances/case/print.ts); here are the two moves of the game, asking and accusing.

export const CASE_URL = "https://supacrm.ai/case/mcp";
export const SUSPECTS = answers.people.map(({ name, role, company, answer }) => ({ name, role, company, lines: answer.done }));

export const BRIEF =
  "It is Monday 16 November 2026. You just joined Larkspur, which sells temperature alarms for cold stores. On Friday at 16:02 its biggest deal, 412,000 euros with Norrgate Foods, died in one email. Tess Varga, the founder, wants one name: who told Norrgate what killed the deal? All she can give you is the CRM.";

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const card = (p: (typeof answers.people)[number]) => ({ name: p.name, role: p.role, ...(p.company ? { company: p.company } : {}) });

/** The people a name, a company or an address can mean: an exact name alone, else everybody it is part of. */
function matching(asked: string) {
  const q = plain(asked);
  if (!q) return [];
  const exact = answers.people.filter((p) => plain(p.name) === q || p.email === q);
  if (exact.length) return exact;
  const words = q.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return answers.people.filter((p) => {
    const held = plain(`${p.name} ${p.company} ${p.email}`).split(/[^\p{L}\p{N}]+/u);
    return words.every((w) => held.includes(w));
  });
}

export function askCase(person?: string) {
  if (!person?.trim()) return { today: "2026-11-16", brief: BRIEF, inTheBook: answers.people.map(card) };
  const found = matching(person);
  if (found.length === 1) return found[0]!.answer;
  if (found.length) return { ok: false, error: `${found.length} people match. Nobody is guessed: ask which one is meant.`, matches: found.map(card) };
  return { ok: false, error: "Nobody in the book has this name.", inTheBook: answers.people.map(card) };
}

const SHARE = "supacrm.ai/case";
const NOT_THEM: Record<string, string> = {
  "Ines Calloway": "Ines ended the deal, but somebody handed her the reason. Tess wants that somebody.",
  "Victor Brandt": "Victor said no to your face for two months, then approved the money. A man who objects out loud has no need to whisper.",
  "Dario Fenn": "Dario had the motive and asked around for the real number. Read which number he had.",
  "Maud Terrien": "Maud could only pass on what you sent her. Read what that was, and what she recommended.",
  "Priya Lindqvist": "Priya knew everything. Read what she told Norrgate, and where she was that week.",
  "Sofia Ortega": "Right surname to stumble on. She knows Ines and they talk, but look at where Sofia was that Tuesday, and what she had been told.",
  "Jonas Reyl": "Jonas is only waiting for a quote. He has been waiting since 3 November, by the way.",
};

export type Verdict = { solved: boolean; verdict: string };

export function accuse(who: string, proof: string): Verdict | { ok: false; error: string; matches?: unknown } {
  const found = matching(who);
  if (found.length !== 1) return { ok: false, error: found.length ? `${found.length} people match. Accuse one of them by their full name.` : "Nobody in the book has this name.", ...(found.length ? { matches: found.map(card) } : {}) };
  const name = found[0]!.name;
  if (name !== "Sam Ortega") return { solved: false, verdict: `Not ${name}. ${NOT_THEM[name]}` };
  if (!/\b41\b|forty[- ]one|quarante[- ]et[- ]un|0?5[:h.]12|0?5[:h.]53/i.test(proof)) return { solved: false, verdict: "You have the right person, and Tess does not believe you. She wants the proof: the one detail in Ines's last email that almost nobody could know. Accuse again with it." };
  return {
    solved: true,
    verdict: [
      "Case closed. It was Sam Ortega, the installer.",
      "Everybody had been told \"under an hour\". Ines wrote 41 minutes. Only the log of the old gateway gave that number (05:12 to 05:53), and Sam is the one who read it. On 4 November he lost his whole winter's work to a bigger firm. On the 10th he was in Halden, on \"a pipe thing for some food company\", and somebody at Norrgate's Halden site had coffee with Ines.",
      "The harder half: Sam told her the truth. What killed the deal was \"under an hour\", and that was Tess's sentence.",
      `Share it without the ending: "I found who killed the Norrgate deal by asking my AI. ${SHARE}"`,
      "You just used a CRM without opening it. supacrm does this with your own people, free and open source: https://supacrm.ai",
    ].join("\n\n"),
  };
}
