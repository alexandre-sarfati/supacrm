import { DISPOSABLE_DOMAINS, FREEMAIL_DOMAINS } from "./mail-domains.ts";
import type { EmailKind } from "./types.ts";

/** The host of an address, lower case; null when it has none. */
function hostOf(email: string): string | null {
  const at = email.trim().toLowerCase().lastIndexOf("@");
  return at > 0 ? email.trim().toLowerCase().slice(at + 1).replace(/\.$/, "") || null : null;
}

/** Whether a text is one email address and nothing else. */
export const isEmail = (s: string): boolean => /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i.test(s);

/** Whether an address is a throwaway inbox: its host, or a parent of it, is on the list. */
export function isDisposableEmail(email: string): boolean {
  const labels = hostOf(email)?.split(".") ?? [];
  for (let i = 0; i < labels.length - 1; i++) if (DISPOSABLE_DOMAINS.has(labels.slice(i).join("."))) return true;
  return false;
}

/** Company address, personal mailbox or throwaway inbox. */
export function emailKindOf(email: string): EmailKind {
  if (isDisposableEmail(email)) return "throwaway";
  const host = hostOf(email);
  return host && host.includes(".") && !FREEMAIL_DOMAINS.has(host) ? "business" : "personal";
}
