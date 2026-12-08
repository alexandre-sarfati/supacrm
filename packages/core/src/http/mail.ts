/**
 * THE SIGN-IN LETTER'S WAY OUT, one of two, whichever is set:
 * - `RESEND_API_KEY` and `MAIL_FROM` (`Name <login@your.domain>`): sent through Resend's HTTP API from that address;
 * - `MAIL_URL` and `MAIL_SECRET`: one POST of `{to, subject, text}` to any service of yours that sends it, with
 *   `Authorization: Bearer <MAIL_SECRET>` (an SMTP bridge, a worker, another provider).
 * Without either there is no email link: Google and a key stay the ways in.
 */
import { failed } from "./errors.ts";

const resend = () => (process.env.RESEND_API_KEY && process.env.MAIL_FROM ? { key: process.env.RESEND_API_KEY, from: process.env.MAIL_FROM } : null);
const relay = () => (process.env.MAIL_URL && process.env.MAIL_SECRET ? { url: process.env.MAIL_URL, secret: process.env.MAIL_SECRET } : null);

export const mailOn = () => Boolean(resend() || relay());

/** True when the service took the letter. */
export async function sendMail(m: { to: string; subject: string; text: string }): Promise<boolean> {
  const r = resend();
  const out = r
    ? { url: "https://api.resend.com/emails", auth: r.key, body: { from: r.from, to: [m.to], subject: m.subject, text: m.text } }
    : relay() && { url: relay()!.url, auth: relay()!.secret, body: m };
  if (!out) return false;
  try {
    const res = await fetch(out.url, { method: "POST", headers: { authorization: `Bearer ${out.auth}`, "content-type": "application/json" }, body: JSON.stringify(out.body), signal: AbortSignal.timeout(8000) });
    if (!res.ok) await failed("mail", `not sent: ${res.status} ${await res.text().catch(() => "")}`);
    return res.ok;
  } catch (err) {
    await failed("mail", `not sent: ${err}`);
    return false;
  }
}
