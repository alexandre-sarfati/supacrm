"use client";

import { useState, useTransition } from "react";
import { Bell, Check } from "lucide-react";
import type { PeopleAction, PeopleResult } from "@gtmsync/core/http/people";
import { cn } from "@/lib/utils";
import { buttonVariants } from "../ui/button";
import { Said } from "./move";

type Act = (a: PeopleAction) => Promise<PeopleResult>;

/** The days a reminder can be put off to in one press. */
const LATER: [number, string][] = [[1, "Tomorrow"], [3, "In 3 days"], [7, "In a week"]];
const after = (today: string, days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);

/**
 * DONE OR LATER, on the person the panel shows: one press writes a line in their story, signed by the member (the same
 * actions as Move and Set reminder). Nothing here sends a message.
 */
export function NowActions({ act, on, k, channel, today, what }: { act: Act; /** Something is owed or planned: with nothing, only what the last press answered stays. */ on: boolean; k: string; channel: string; /** The team's day, yyyy-mm-dd. */ today: string; /** What a reminder says. */ what: string }) {
  const [said, setSaid] = useState<PeopleResult | null>(null);
  const [later, setLater] = useState(false);
  const [busy, start] = useTransition();
  // `told`: what happened, said about this person rather than as a bulk count.
  const run = (a: PeopleAction, told: string) => start(async () => { const res = await act(a); setSaid(res.ok ? { ...res, said: told } : res); if (res.ok) setLater(false); });
  const button = cn(buttonVariants({ variant: "outline", size: "sm" }));
  // A reminder is planned on fewer channels than a thing is done on: a meeting or a chat is followed up by email.
  const remindOn = channel === "meeting" || channel === "chat" ? "email" : channel;
  if (!on && !said) return null;
  return (
    <div className="today-acts">
      {on && <>
      <button type="button" className={button} disabled={busy} onClick={() => run({ do: "move", keys: [k], to: "contacted", channel }, "Noted: you wrote to them.")}><Check aria-hidden="true" />Done, I wrote</button>
      <button type="button" className={button} disabled={busy} aria-expanded={later} onClick={() => setLater(!later)}><Bell aria-hidden="true" />Remind me</button>
      {later && LATER.map(([days, label]) => (
        <button key={days} type="button" className={button} disabled={busy} onClick={() => run({ do: "remind", keys: [k], channel: remindOn, due: after(today, days), what, owner: null }, `Reminder set: ${label.toLowerCase()}.`)}>{label}</button>
      ))}
      </>}
      {said && <Said said={said} />}
    </div>
  );
}
