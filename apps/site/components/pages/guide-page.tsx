import { InstallButton } from "@/components/landing/site-bar";
import { SeoPage } from "@/components/landing/seo-page";
import { CodeBlock } from "@/components/pages/code-block";
import { GuideHalo } from "@/components/pages/channel-halo";
import { Head } from "@/components/pages/parts";
import { SignInVideo } from "@/components/pages/sign-in-video";
import { Container } from "@/components/primitives/layout";
import { CAST, ringOf, type CastPerson } from "@/lib/channel-cast";
import { updatedLine } from "@/lib/channel-pages";
import { guideOf, guideSitePage, type Guide, type GuideSection } from "@/lib/guides";
import { ASSISTANTS } from "@/lib/install";
import { CHANNELS_PAGE, COMPARE_PAGE, DOCS_PAGE } from "@/lib/pages";
import { PEOPLE, type PersonId } from "@/lib/people";
import { MCP_URL } from "@/lib/site";

// A GUIDE (lib/guides.ts), at a channel page's level: the hero answers first beside its picture (the person the
// guide's exchange is about on her ring, the assistants the guide is about beside her, the exchange arriving as two
// lines), In short, then one band per section (its heading beside its words; a list ticked or numbered, a line to paste
// with its Copy; the exchange as it reads in the chat), the two closest guides, the page that shows it and the docs to read next, the questions, the
// close. Every word comes from lib/guides.ts.

// the assistants each guide is about, by their ids in lib/install.ts
const ABOUT: Record<string, readonly string[]> = {
  "mcp-crm": ["claude", "chatgpt"],
  "claude-crm": ["claude", "claude-code"],
  "chatgpt-contacts-memory": ["chatgpt"],
  "mcp-connector-safety": ["claude", "chatgpt"],
  "claude-shared-memory": ["claude", "chatgpt"],
  "open-source-crm-mcp": ["claude"],
};

const chatOf = (g: Guide) => g.sections.find((s) => s.chat)?.chat;

// the person an exchange asks about, by her first name, else the guide's own
function subjectOf(g: Guide): PersonId {
  const ask = chatOf(g)?.ask ?? "";
  const hit = (Object.keys(PEOPLE) as PersonId[]).find((id) => ask.includes(PEOPLE[id].name.split(" ")[0]!));
  return hit ?? g.who;
}

// the lines a reader pastes, found in the words that carry them: the connector's address, an assistant's command
function pastesOf(words: readonly string[], address = "The connector's address"): { code: string; label: string }[] {
  const text = words.join(" ");
  const out: { code: string; label: string }[] = [];
  if (text.includes(MCP_URL)) out.push({ code: MCP_URL, label: address });
  for (const a of ASSISTANTS) if (a.kind === "command" && text.includes(a.line)) out.push({ code: a.line, label: `${a.name}, in a terminal` });
  // a command that carries the address is the line to paste, not the address beside it
  return out.length > 1 ? out.filter((x) => x.code !== MCP_URL) : out;
}

/** The words a section draws around the guide's own. */
type SectionWords = { you: string; address: string; copy: string; copied: string };
const EN: SectionWords = { you: "You", address: "The connector's address", copy: "Copy", copied: "Copied" };

export function Section({ s, wash, ai, words = EN }: { s: GuideSection; wash: boolean; ai: string; words?: SectionWords }) {
  const pastes = pastesOf([...s.p, ...(s.list?.items.map((x) => x.p) ?? [])], words.address);
  return (
    <section id={s.id} className={wash ? "band-y2 pg-wash" : "band-y"}>
      <Container>
        <div className="pg-split">
          <Head title={s.h} accent={s.accent} />
          <div className="min-w-0">
            {s.p.map((x, j) => <p key={j} className={j === 0 ? "pg-body t-lead" : "pg-body"}>{x}</p>)}
            {s.paste ? <CodeBlock code={s.paste.text} label={s.paste.label} words={words} /> : null}
            {s.table ? (
              <table className="pg-table">
                <thead>
                  <tr>{s.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {s.table.rows.map((r) => (
                    <tr key={r.join()}>{r.map((c, j) => <td key={j} data-label={s.table!.head[j]}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            {s.chat ? (
              <figure className="pg-chat">
                <p className="pg-chat-you"><b>{words.you}</b>{s.chat.ask}</p>
                <p className="pg-chat-ai"><b>{ai}</b>{s.chat.answer}</p>
              </figure>
            ) : null}
            {s.list?.kind === "steps" ? (
              <ol className="pg-steps">
                {s.list.items.map((x) => {
                  const paste = pastesOf([x.p], words.address)[0];
                  return (
                    <li key={x.p}>
                      {x.h ? <h3>{x.h}</h3> : null}
                      <p>{x.p}</p>
                      {paste ? <CodeBlock code={paste.code} label={paste.label} words={words} /> : null}
                    </li>
                  );
                })}
              </ol>
            ) : s.list ? (
              <ul className="pg-checks">
                {s.list.items.map((x) => (
                  <li key={x.p}>{x.h ? <><b>{x.h}.</b> </> : null}{x.p}</li>
                ))}
              </ul>
            ) : null}
            {s.list?.kind !== "steps" ? pastes.map((x) => <CodeBlock key={x.code} code={x.code} label={x.label} words={words} />) : null}
            {s.more ? (
              <ul className="pg-more">
                {s.more.map((m) => <li key={m.href}><a href={m.href} className="pg-a">{m.label}</a></li>)}
              </ul>
            ) : null}
            {s.video ? <SignInVideo /> : null}
          </div>
        </div>
      </Container>
    </section>
  );
}

export function GuidePage({ g }: { g: Guide }) {
  const page = guideSitePage(g);
  // The close wears the guide's own person when the cast has her ring, else Maya's.
  const closer = (CAST as Record<string, CastPerson>)[g.who] ?? CAST.maya;
  const chat = chatOf(g);
  const assistants = (ABOUT[g.slug] ?? ["claude"]).map((id) => ASSISTANTS.find((a) => a.id === id)!);
  const steps = g.sections.find((s) => s.list?.kind === "steps");
  const next = [
    ...g.near!.guides.map((slug) => guideOf(slug)).map((x) => ({ href: x.path, title: x.name, line: x.description })),
    g.near!.proof,
    { href: DOCS_PAGE.path, title: "Setup, assistant by assistant", line: DOCS_PAGE.description },
    { href: COMPARE_PAGE.page.path, title: "Compared with a classic CRM", line: COMPARE_PAGE.page.description },
    { href: CHANNELS_PAGE.path, title: "Every channel that connects", line: CHANNELS_PAGE.description },
  ];
  return (
    <SeoPage
      page={page}
      article
      howTo={g.howTo}
      h1={g.h1}
      accent={g.accent}
      pill={{ b: g.pill }}
      updated={updatedLine(g.updated)}
      tldr={g.tldr}
      answer={g.answer}
      picture={chat ? <GuideHalo who={subjectOf(g)} assistants={assistants} ask={chat.ask} answer={chat.answer} /> : undefined}
      after={
        <div className="pg-actions">
          <InstallButton className="h-12 px-5" />
          <a href={`#${(steps ?? g.sections[0]!).id}`} className="pg-a">{steps?.list ? `See the ${steps.list.items.length} steps` : "Read the guide"}</a>
        </div>
      }
      faq={g.faq}
      close={{ who: closer.who, channels: ringOf(closer) }}
    >
      {g.sections.map((s, i) => <Section key={s.id} s={s} wash={i % 2 === 0} ai={assistants[0]!.name} />)}

      <section id="read-next" className="band-y">
        <Container>
          <Head title="Read" accent="next" />
          <ul className="pg-grid" data-cols="3">
            {next.map((r) => (
              <li key={r.href}>
                <a href={r.href} className="pg-card h-full p-6">
                  <b className="t-lead font-semibold">{r.title}</b>
                  <span className="pg-body">{r.line}</span>
                  <span className="pg-card-go">Read →</span>
                </a>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </SeoPage>
  );
}
