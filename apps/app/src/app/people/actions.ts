"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { peopleAct } from "@gtmsync/core/http/people";
import type { PeopleAction, PeopleResult } from "@gtmsync/core/http/people";

/** Every change from the People page's selection: the book's own `peopleAct`, as the browser's session; it checks who may. */
export async function act(a: PeopleAction): Promise<PeopleResult> {
  const res = await peopleAct((await cookies()).toString(), a);
  if (res.ok) refresh();
  return res;
}
