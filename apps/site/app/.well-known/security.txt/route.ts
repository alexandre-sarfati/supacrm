import { CONTACT, SITE_URL } from "@/lib/site";

// RFC 9116: where to report a security problem. Expires a year after the page's date; move it on with the contact.
export const dynamic = "force-static";

export function GET() {
  const body = [`Contact: ${CONTACT}`, "Expires: 2027-12-07T00:00:00.000Z", "Preferred-Languages: en, fr", `Canonical: ${SITE_URL}/.well-known/security.txt`, `Policy: ${SITE_URL}/terms`, ""].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
