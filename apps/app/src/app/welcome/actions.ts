"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { welcomeAct } from "@gtmsync/core/http/welcome";

/** Step 3 of `/welcome`: the book's own `welcomeAct`, as the browser's session. What came of it comes back in the address. */
export async function addPerson(form: FormData) {
  const v = (k: string) => String(form.get(k) ?? "");
  const res = await welcomeAct((await cookies()).toString(), { do: "person", name: v("name"), email: v("email"), company: v("company"), linkedin: v("linkedin"), next: v("next") });
  redirect(`/welcome?said=${encodeURIComponent(res.ok ? (res.known ? "You already have them. Nothing changed." : "Added. Your AI knows them now.") : res.message)}#add`);
}

export async function importCsv(form: FormData) {
  const file = form.get("file");
  const csv = file instanceof File && file.size ? await file.text() : String(form.get("csv") ?? "");
  const res = await welcomeAct((await cookies()).toString(), { do: "import", csv });
  redirect(`/welcome?said=${encodeURIComponent(res.ok ? `Done: ${res.added} added, ${res.known} you already had, ${res.skipped} left out (no email or LinkedIn profile).` : res.message)}#add`);
}
