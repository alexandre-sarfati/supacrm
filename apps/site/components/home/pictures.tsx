import type { CSSProperties } from "react";
import { Ringed, Tile, markOf } from "@/components/brand/ring";
import { AgentSays } from "@/components/brand/agent";
import { MAPPED } from "@/lib/channels";
import { HaloCycle } from "@/components/home/halo-cycle";
import { HaloPerson } from "@/components/home/halo-person";
import { HaloRest } from "@/components/home/halo-rest";
import { CAST, CORNERS, HERO_CAST, LENA_FILLED, ringOf, type CastId } from "@/lib/channel-cast";

// THE HOME'S PICTURES, each drawn from the ring (components/brand/ring.tsx). Every person is invented (lib/people.ts),
// and each lives on a different stack (components/home/cast.ts).
const MAYA = CAST.maya;

// The tools that plug in by webhook, on the orbit around the ring.
const ORBIT = MAPPED.filter((_, i) => i % 3 !== 2).slice(0, 12);

// THE PICTURE'S CANVAS, in units (`--u`, app/globals.css: the column's width over 660, capped): the big ring in the
// middle (halo-person.tsx), the orbit around it, a person in three corners and your AI in the fourth, all inside 660 by 640.
const CORNER_AT: readonly (readonly [number, number, number])[] = [
  [86, 86, 96],
  [574, 84, 80],
  [572, 556, 100],
];

/** THE HERO: one person after the other wears their ring, a tile on each segment saying what came in, the tools that plug in turning around, others in the corners, and your AI reading whoever is in the middle. */
export function Halo() {
  const who = HERO_CAST.map((p) => `${p.name}, ${p.role} at ${p.org}, on ${p.ring.map(([id]) => markOf(id).name).join(", ")}`).join("; ");
  return (
    <HaloCycle className="halo-wrap" every={10000}>
      <div className="halo" role="img" aria-label={`One person at a time in the middle of a ring, each part of the ring a channel they are reached on: ${who}. Around the ring, the marks of other tools that plug in, and other people, each in their own ring. In a corner, your AI, wearing the ring of the person in the middle: it reads them.`}>
        <div className="halo-orbit">
          {ORBIT.map((c, i) => (
            <span key={c.id} className="halo-orbit-slot" style={{ "--a": `${(i * 360) / ORBIT.length}deg` } as CSSProperties}>
              <Tile id={c.id} size={40} />
            </span>
          ))}
        </div>
        {CORNERS.map(([id, channels], k) => (
          <Ringed key={id} who={id} size={CORNER_AT[k]![2]} channels={channels} className={`halo-side halo-corner-${k}`} style={{ "--cx": CORNER_AT[k]![0], "--cy0": CORNER_AT[k]![1], "--sz": CORNER_AT[k]![2], "--k": k } as CSSProperties} />
        ))}
        <HaloPerson p={HERO_CAST[0]} pi={0} />
        <HaloRest />
      </div>
    </HaloCycle>
  );
}

function Mark({ id }: { id: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" style={{ color: markOf(id).color }}><use href={`/channels.svg#${id}`} /></svg>;
}

function Id({ id, text, className = "" }: { id: string; text: string; className?: string }) {
  return (
    <li className={`id ${className}`}>
      <Mark id={id} />
      {text}
    </li>
  );
}

// Maya's ids: one person, four ways in. The Instagram handle is the one the story's message comes from (.s2).
const MAYA_IDS = [
  ["instagram", "@harbor.studio"],
  ["gmail", "maya@harbor.studio"],
  ["shopify", "customer #1182"],
] as const;

/** A person as the CRM holds them: the portrait in its ring, the name, every id. */
function PersonHead({ size = 56 }: { size?: number }) {
  return (
    <>
      <div className="sp-who">
        <Ringed who="maya" size={size} channels={ringOf(MAYA)} />
        <span>
          <b>{MAYA.name}</b>
          <span>{MAYA.role} · {MAYA.org}</span>
        </span>
      </div>
      <ul className="ids" aria-label="Her ids">
        {MAYA_IDS.map(([id, text]) => (
          <Id key={id} id={id} text={text} className={id === "instagram" ? "s2" : ""} />
        ))}
      </ul>
    </>
  );
}

const TOUCHES = [
  ["instagram", "Sent you a DM on Instagram", "Today 9:12", "s2"],
  ["stripe", "Paid invoice #204 on Stripe", "Yesterday", ""],
  ["shopify", "Ordered 40 mugs on Shopify", "2 Dec", "sp-wide"],
  ["gmail", "Replied to your quote", "26 Nov", "sp-wide"],
] as const;

/** THE STORY'S PICTURE: a message comes in, lands on the person, and the assistant can answer. */
export function StoryPicture() {
  return (
    <div className="sp" role="img" aria-label={`An Instagram message comes in from @harbor.studio. supacrm knows that handle is ${MAYA.name}'s and adds the message to her history, with her Stripe invoice, her Shopify order and her emails. Asked for a brief, the assistant answers from that history.`}>
      <p className="sp-in s1" aria-hidden="true">
        <Tile id="instagram" size={36} />
        <span>
          <b>New Instagram DM</b>
          <span>@harbor.studio</span>
        </span>
      </p>
      <div className="sp-card" aria-hidden="true">
        <PersonHead />
        <ul className="touches">
          {TOUCHES.map(([id, text, when, cls]) => (
            <li key={id} className={cls}>
              <Tile id={id} size={26} />
              <span>{text}</span>
              <time>{when}</time>
            </li>
          ))}
        </ul>
      </div>
      <div className="sp-chat s3" aria-hidden="true">
        <p className="ask-q">Brief me on Maya before my 3pm.</p>
        <p className="sp-a">She DMed this morning: 40 more mugs by March? Invoice #204 is paid. Nobody answered her yet.</p>
      </div>
    </div>
  );
}

// The comparison's person is Lena (the story's is Maya): a classic CRM's view of her, a form, most of it still to type.
const LENA = CAST.lena;
const FORM = [["Name", LENA.name], ["Email", "lena@bright"], ["Ticket", ""], ["Deal", ""], ["Last talked", ""]] as const;

/** A CLASSIC CRM: the form you fill by hand, one field typed, the rest waiting; all your AI can read of her. */
export function ByHand() {
  return (
    <>
      <div className="form" aria-hidden="true">
        {FORM.map(([label, value], i) => (
          <p key={label} data-typing={i === 1 ? "" : undefined}>
            <span>{label}</span>
            <b>{value}</b>
          </p>
        ))}
        <i>Save contact</i>
      </div>
      <AgentSays>I have her name and half an email. No idea her deal just closed.</AgentSays>
    </>
  );
}

// What filled her row, and where it came from.
const FILLED = LENA_FILLED;

/** SUPACRM: her ring, every line of her row with the channel that filled it, and what your AI reads from it. */
export function ByItself() {
  return (
    <>
      <div className="filled" aria-hidden="true">
        <Ringed who={LENA.who} size={132} channels={ringOf(LENA)} />
        <ul>
          {FILLED.map(([id, text], i) => (
            <li key={id} data-arrive="" style={{ "--arrive": i * 3 } as CSSProperties}>
              <Mark id={id} />
              <span>{text}</span>
              <em>from {markOf(id).name}</em>
            </li>
          ))}
        </ul>
      </div>
      <AgentSays reads={ringOf(LENA)}>Her deal closed Won, but ticket #881 is still open. Answer it before the kickoff.</AgentSays>
    </>
  );
}

/** The people the demo knows, each in their ring. */
export function Cast({ who }: { who: readonly CastId[] }) {
  return (
    <ul className="cast" aria-hidden="true">
      {who.map((id) => (
        <li key={id}>
          <Ringed who={CAST[id].who} size={64} channels={ringOf(CAST[id])} />
          <span>{CAST[id].name.split(" ")[0]}</span>
        </li>
      ))}
    </ul>
  );
}

// THE BOOK: a few rows of it. Who, the stack they live on, and the last thing that happened, each somewhere else.
const ROWS: readonly (readonly [CastId, string, string, string])[] = [
  ["maya", "instagram", "Sent you a DM", "Today 9:12"],
  ["jon", "discord", "Joined your Discord", "Today 8:40"],
  ["lena", "intercom", "Opened a ticket", "Yesterday"],
  ["tomas", "calcom", "Booked Friday, 10am", "Tuesday"],
  ["ines", "linkedin", "Sent you a role", "Monday"],
  ["aiko", "x", "Quoted your launch post", "2 Dec"],
];

/** A page of the CRM: one row per person, each wearing their ring. */
export function Book() {
  return (
    <ul className="book" aria-label="A few people, one row each: who they are, where you talk, and the last thing that happened">
      {ROWS.map(([id, ch, what, when], i) => {
        const p = CAST[id];
        const ring = ringOf(p);
        return (
          <li key={id} data-arrive="" style={{ "--arrive": i } as CSSProperties}>
            <Ringed who={p.who} size={52} channels={ring} />
            <span className="book-who">
              <b>{p.name}</b>
              <span>{p.role} · {p.org}</span>
            </span>
            <span className="book-ids" aria-hidden="true">
              {ring.slice(0, 3).map((c) => (
                <Mark key={c} id={c} />
              ))}
            </span>
            <span className="book-last">
              <span style={{ color: markOf(ch).color }}><i /></span>
              {what}
              <time>{when}</time>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
