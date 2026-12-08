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

const SIGN: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };
const PER: [RegExp, string][] = [[/^ a month$/, "/mo"], [/^ a year$/, "/yr"], [/^ for the first month$/, " first mo"]];

/** Every amount in one form, whatever wrote it ("99 EUR", "EUR 1,440 a month", "CHF 900 for the first month"): "€99", "€1,440/mo", "CHF 900 first mo". */
export function shortAmount(text: string): string {
  const m = /^([A-Z]{3}) ([\d.,\s]+?)( .*)?$/.exec(text) ?? /^([\d.,\s]+?) ([A-Z]{3})( .*)?$/.exec(text);
  if (!m) return text;
  const [code, figure] = /^[A-Z]/.test(m[1]!) ? [m[1]!, m[2]!] : [m[2]!, m[1]!];
  const rest = m[3] ?? "";
  return `${SIGN[code] ?? `${code} `}${figure.trim()}${PER.find(([re]) => re.test(rest))?.[1] ?? rest}`;
}

/** On a card: the figure and its rhythm, nothing else ("CHF 900"); what it is for is in the person's panel. */
export const cardAmount = (text: string): string => /^\S+?[\d.,]+(?:\/(?:mo|yr))?|^[A-Z]{3} [\d.,]+(?:\/(?:mo|yr))?/.exec(shortAmount(text))?.[0] ?? shortAmount(text);
