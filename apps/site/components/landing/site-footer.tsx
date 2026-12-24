import { Container } from "@/components/primitives/layout";
import { FR_GUIDE } from "@/lib/fr";
import { GUIDES } from "@/lib/guides";
import { Wordmark } from "@/components/landing/wordmark";
import { LIVE } from "@/lib/channels";
import { channelPath } from "@/lib/channel-pages";
import { CHANNELS_PAGE, COMPARE_PAGE } from "@/lib/pages";
import { UNANSWERED_PAGE } from "@/lib/unanswered";
import { APP_URL, BOOK_CALL_URL, FOUNDER, FOUNDER_GUIDE_URL, FOUNDER_URL, ISSUES_URL, LICENSE, REPO_PUBLIC, REPO_URL } from "@/lib/site";

const LINK = "inline-flex min-h-11 min-w-11 items-center text-ink-2 hover:text-rule-ink";

// THE HOME PAGE'S PLACES: the bar's links on the home page, and the footer's Product group on every page (from another
// page they lead to the home page's part).
export const PLACES = [
  ["#story", "How it works"],
  ["#pipeline", "Pipeline"],
  ["#ask", "Ask it"],
  ["#channels", "Channels"],
  ["#faq", "Questions"],
] as const;

// THE DIRECTORIES THAT LIST SUPACRM, linked from every page's footer: some list a free project only while it links back.
const LISTED_ON = [
  ["https://aiagentsdirectory.com", "AI Agents Directory"],
  ["https://altern.ai", "Altern"],
  ["https://dang.ai", "Dang.ai"],
  ["https://launchigniter.com", "LaunchIgniter"],
  ["https://stackshare.io/tools/supacrm", "StackShare"],
  ["https://twelve.tools", "Twelve Tools"],
] as const;

// THE FOOTER, on every page: the lockup and its line, then the links in three groups, side by side from 640px; then the
// quiet line to the founder.
export function SiteFooter({ home = false }: { home?: boolean }) {
  const groups = [
    { id: "footer-product", title: "Product", links: [...PLACES.map(([href, text]) => [home ? href : `/${href}`, text] as const), [home ? "#install" : "/#install", "Install the MCP"] as const, [APP_URL, "Open the app"] as const] },
    { id: "footer-channels", title: "Channels", links: [...LIVE.map((c) => [channelPath(c.page), c.name] as const), [channelPath("webhook"), "Any webhook"] as const, [CHANNELS_PAGE.path, "All channels"] as const] },
    {
      id: "footer-learn",
      title: "Learn",
      links: [["/docs", "Docs"], ["/case", "Who killed the deal?"], [COMPARE_PAGE.page.path, "Compare CRMs"], ...GUIDES.map((g) => [g.path, g.name] as const), [UNANSWERED_PAGE.path, UNANSWERED_PAGE.name] as const, [FR_GUIDE.path, "Guide en français"], [FOUNDER_GUIDE_URL, "What is an AI-native CRM?"], ["/llms.txt", "llms.txt"], ...(REPO_PUBLIC ? [[REPO_URL, "GitHub"] as const, [ISSUES_URL, "Report a bug"] as const] : [])],
    },
    { id: "footer-legal", title: "Legal", links: [["/privacy", "Privacy"], ["/terms", "Terms"]] },
  ] as const;
  return (
    <footer className="border-t border-line">
      <Container className="grid gap-8 py-10 md:grid-cols-[280px_minmax(0,1fr)] md:gap-16 md:py-12">
        <div>
          <Wordmark />
          <p className="m-0 mt-3 t-small text-ink-2">The CRM that fills itself. Just ask your AI. Free and open source.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
          {groups.map((g) => (
            <div key={g.id} className="min-w-0">
              <p id={g.id} className="m-0 t-small font-semibold text-ink">{g.title}</p>
              <ul aria-labelledby={g.id} className="m-0 mt-2 list-none p-0 t-small">
                {g.links.map(([href, text]) => (
                  <li key={href}>
                    <a href={href} className={LINK}>{text}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </Container>
      <Container>
        <p className="m-0 border-t border-line py-5 t-small text-ink-3">
          © 2026 supacrm · Open source under {LICENSE} · Built by{" "}
          <a href={FOUNDER_URL} className="-my-3 inline-block py-3 text-ink-2 underline underline-offset-4 hover:text-rule-ink">{FOUNDER}</a>
          {" · "}
          <a href={BOOK_CALL_URL} className="-my-3 inline-block py-3 underline underline-offset-4 hover:text-rule-ink">book a call</a>
          <span className="mt-1 block">
            Listed on{" "}
            {LISTED_ON.map(([href, name], i) => (
              <span key={href}>
                {i > 0 ? " · " : ""}
                <a href={href} className="-my-3 inline-block py-3 underline underline-offset-4 hover:text-rule-ink">{name}</a>
              </span>
            ))}
          </span>
          <span className="mt-1 block">Names and logos belong to their owners.</span>
        </p>
      </Container>
    </footer>
  );
}
