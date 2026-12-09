// WHAT A CARD SHOWS OF A LINE: the words a person would read, without what a machine wrote into it.

/** A line without its ids ("(thread 1a24ffdb…, message 19ae…)", a long hex or number), and a mail's subject without the word Subject. */
export function tidyLine(text: string): string {
  return text
    .replace(/\s*\((?:thread|message|id|ref)\b[^)]*\)?/gi, "")
    .replace(/\b(?:thread|message|id)\s+[0-9a-f]{10,}\b,?/gi, "")
    .replace(/\b[0-9a-f]{14,}\b/gi, "")
    .replace(/^Subject:?\s+["“]([^"”]*)["”]\s*:?\s*/i, (_, subject: string) => (subject ? `${subject}: ` : ""))
    .replace(/[;,.]?\s*\bgist:\s[\s\S]*$/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/[:,]\s*$/, "")
    .trim();
}

/** What stands under a name: a company. An email is not one, and of a profile headline ("Acme | Replacing…") only what comes first. */
export function tidySub(sub: string | null): string | null {
  if (!sub || sub.includes("@")) return null;
  return sub.split(/\s[|•–—]\s/)[0]!.trim() || null;
}
