/**
 * THE ONE NAME MATCHER of the pipeline: the words somebody says, each found in a person's name, company or email
 * address. The ask tool's lookup by name (`core/book/ask.ts`) and the pipeline's search box (`/pipeline?q=`) both use
 * it. Accents and case never count. Pure.
 */
type Named = { name: string | null; company: string | null; email: string | null };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The test for one saying: true for a person every word of it is found in. Nothing said matches nobody. */
export function namedBy(said: string): (person: Named) => boolean {
  const words = fold(said).split(/\s+/).filter(Boolean);
  if (words.length === 0) return () => false;
  return (p) => {
    const held = fold([p.name, p.company, p.email].filter(Boolean).join(" "));
    return words.every((w) => held.includes(w));
  };
}
