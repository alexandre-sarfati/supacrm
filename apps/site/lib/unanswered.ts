import data from "@/public/unanswered/grouped.json";
import type { SitePage } from "@/lib/pages";
import { PRODUCT_NAME, REPO_URL } from "@/lib/site";

// THE ARTICLE ON ISSUES THAT GET NO REPLY (/github-issues-unanswered). Every number below is read from
// public/unanswered/grouped.json, which public/unanswered/unanswered.py writes (`count`): none is typed here.
// The words live here so llms-full.txt carries the same ones (lib/llms.ts).

const { all, bands, features, silent, checked } = data;
const acted = data.features_replied_or_closed;
const mute = data.project_silent;
const five = data.projects_with_5;

const n = (x: number) => x.toLocaleString("en-US");
/** a share, as "60" in "60 of 100" */
const of100 = (part: number, whole: number) => Math.round((100 * part) / whole);
const r = (x: number) => Math.round(x);
const signed = (x: number) => (r(x) > 0 ? `+${r(x)}` : r(x) < 0 ? `−${-r(x)}` : "0");
const span = ([lo, hi]: number[]) => `${signed(lo!)} to ${signed(hi!)}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const weeks = data.window_days / 7;
const median = r(all.median_hours);
const tens = r(all.no_project.pct / 10);
const small = bands[0]!;
const big = bands[bands.length - 1]!;

export const FILES = "/unanswered";

export const ARTICLE = {
  h1: `${tens} in 10 GitHub issues from outsiders get no reply from the project`,
  accent: "no reply",
  answer: `We followed ${n(all.issues)} issues that people from outside opened in ${all.projects} GitHub projects between ${day(data.opened_from).replace(/ \d{4}$/, "")} and ${day(data.opened_to)}. After ${r(weeks)} weeks, ${of100(all.no_project.n, all.issues)} of 100 had no reply from anybody at the project (${n(all.no_project.n)}; the likely range is ${r(all.no_project.range[0]!)} to ${r(all.no_project.range[1]!)}). ${of100(all.no_person.n, all.issues)} of 100 had no reply from any person at all. When a project did reply, half of its replies came within ${median} hours.`,
  tldr: [
    `Silence is not always neglect: ${mute.closed_by_other} of the ${n(mute.issues)} issues with no reply were still closed by somebody other than the asker.`,
    "How the issue was written changed the chance of a reply very little: none of five things held up inside the same project.",
    `The project counts far more: ${five.none} of ${five.of} projects replied to none of their issues. Chance alone would give about ${five.none_by_chance}.`,
  ],
} as const;

export const UNANSWERED_PAGE: SitePage = {
  path: "/github-issues-unanswered",
  title: `GitHub issues: ${tens} in 10 get no reply from the project`,
  description: `${n(all.issues)} issues opened by outsiders in ${all.projects} GitHub projects, followed for ${r(weeks)} weeks: how many got no reply, what made little difference, and what to do.`,
  name: "GitHub issues with no reply",
  published: "2026-12-24",
  updated: "2026-12-24",
  card: {
    pill: `${n(all.issues)} issues, ${all.projects} projects`,
    lines: [`${tens} in 10 issues`, "from outsiders"],
    accent: "get no reply.",
    alt: `${tens} in 10 GitHub issues from outsiders get no reply from the project.`,
  },
  changeFrequency: "monthly",
  priority: 0.7,
};

// ── the chart: every issue once, per size of project ──

export const PARTS = [
  { label: "Reply the first day", fill: "var(--color-ink)" },
  { label: "Reply on day 2 to 7", fill: "var(--color-ink-2)" },
  { label: `Reply in week 2 to ${r(weeks)}`, fill: "color-mix(in srgb, var(--color-ink) 30%, var(--color-surface))" },
  { label: "No reply, but closed by somebody else", fill: "color-mix(in srgb, var(--color-rule) 40%, var(--color-surface))" },
  { label: "No reply, not closed that way", fill: "var(--color-rule)" },
] as const;

export const CHART = [{ name: "All projects", ...all }, ...bands.map((b) => ({ ...b, name: `Projects with ${b.name}` }))].map((g) => ({
  name: g.name,
  note: `${of100(g.no_project.n, g.issues)} of 100 got no reply (${n(g.no_project.n)} of ${n(g.issues)})`,
  parts: g.parts.map((x) => ({ share: x / g.issues, of100: of100(x, g.issues) })),
}));

export const WHEN = [
  `A project that replies usually does it quickly. A quarter of all project replies came within ${r(data.quartile_hours[0]!)} hours, half within ${median} hours, three quarters within ${r(data.quartile_hours[2]! / 24)} days.`,
  `After a week of silence the odds are low. ${n(data.after_a_week.of)} issues had no reply from the project after seven days. Only ${data.after_a_week.n} of them, ${of100(data.after_a_week.n, data.after_a_week.of)} of 100, got one before the ${r(weeks)} weeks ended.`,
  `${data.person_not_project} issues had a reply from a person who does not run the project, and none from the project itself.`,
] as const;

// ── what the asker wrote ──

const FEATURE_NAMES = {
  repro: "Says how to reproduce it",
  repro_bugs: "The same, on issues that read like a bug",
  code: "Has a code block",
  long: "150 words or more, code aside",
  question_title: "Question mark in the title",
  weekend: "Opened on a weekend (UTC)",
} as const;

export const FEATURES = (Object.keys(FEATURE_NAMES) as (keyof typeof FEATURE_NAMES)[]).map((key) => {
  const f = features[key];
  const [lo, hi] = f.inside_range;
  return [
    FEATURE_NAMES[key],
    `${r(f.with.pct)} of 100 (${f.with.n} of ${n(f.with.of)})`,
    `${r(f.without.pct)} of 100 (${f.without.n} of ${n(f.without.of)})`,
    `${signed(f.inside_gap)} (${span(f.inside_range)}): ${lo! > 0 ? "more replies" : hi! < 0 ? "fewer replies" : "no clear difference"}`,
  ];
});

export const FEATURE_HEAD = ["What the issue had", "Got a reply with it", "Without it", "Gap inside the same project"] as const;

export const WHAT = [
  `We checked five things a person can see or choose before pressing Submit. The last column is the one to read: it compares issues with and without the thing inside the same project, so that a project with a strict form or a fast team does not pass for the effect of the form. A range that crosses zero means we cannot tell the gap from luck.`,
  `The question mark shows why that matters. Across all projects, titles with one got more replies: ${r(features.question_title.with.pct)} of 100 against ${r(features.question_title.without.pct)}. Inside the same project the gap shrinks to ${signed(features.question_title.inside_gap)}, with a range of ${span(features.question_title.inside_range)}. Only ${features.question_title.with.of} titles had one.`,
  `Count a silent closing too, as the project doing something, and one thing moves. Issues that say how to reproduce were replied to or closed more often than others in the same project: ${signed(acted.repro.inside_gap)} of 100 (${span(acted.repro.inside_range)}). For weekend issues the gap was ${signed(acted.weekend.inside_gap)} (${span(acted.weekend.inside_range)}). Both ranges stop close to zero, and with a dozen comparisons one or two can clear zero by luck.`,
  "All of this is correlation, not cause. People who write reproduction steps may also pick better moments, know the project, or report worse bugs. Nothing here says that adding a paragraph will get you a reply.",
] as const;

// ── the project itself ──

export const WHERE = [
  `Take the ${five.of} projects where we read at least five issues (${n(five.issues)} issues). In ${five.none} of them not one got a reply. In ${five.most}, three quarters or more did. If replies fell on issues by chance, each at the overall rate, we would expect about ${five.none_by_chance} projects of the first kind and ${five.most_by_chance} of the second. Projects really do differ, far more than issues do.`,
  `Size plays a part, and not the friendly way. Without a reply from the project: ${bands.map((b) => `${r(b.no_project.pct)} of 100 with ${b.name}`).join(", ")}. The gap between the biggest and the smallest is ${r(data.big_minus_small.gap)} of 100 (likely range ${r(data.big_minus_small.range[0]!)} to ${r(data.big_minus_small.range[1]!)}). One likely reason, which we did not check: more stars bring more issues than there are people to read them.`,
] as const;

export const ASKERS = [
  { h: "Look before you write", p: "Open the project’s recent issues from people outside it. If most have no answer after a week, expect the same, and ask whether there is a forum, a chat or a discussions tab where people do answer." },
  { h: "Say how to reproduce it anyway", p: "It did not clearly bring more replies. It went with more issues being answered or closed, and it saves whoever reads you from asking." },
  { h: "Do not read silence as no", p: "Check whether the issue was closed, labelled or linked to a change. A fix can land without a word to you." },
  { h: "After a week, change something", p: `A reply becomes unlikely: ${of100(data.after_a_week.n, data.after_a_week.of)} of 100 got one later. A short follow-up with new facts, or the project’s other channel, is a better use of your time than waiting. We did not check whether a follow-up helps.` },
] as const;

export const MAINTAINERS = [
  { h: "Write one line when you close", p: `${mute.closed_by_other} issues here were closed by somebody else with no reply from the project. “Fixed in the next release” or “we will not do this, because” costs a few seconds and tells a stranger they were read.` },
  { h: "Say where to ask", p: "If questions belong in a forum or a chat, say it in the issue form. A stranger cannot guess." },
  { h: "Know who is waiting", p: "gh waiting, our free extension for GitHub’s command line, lists the people who spoke last in your project and got nothing back." },
] as const;

export const WAITING_INSTALL = "gh extension install alexandre-sarfati/gh-waiting && gh waiting -R owner/repo";

// ── how it was counted ──

export const METHOD = [
  { h: "Projects", p: `Drawn at random in three size bands by stars, ${small.projects} projects in each: public, not a fork, not archived, pushed since November 2026, with at least one issue from outside in the two weeks. It took ${n(data.projects_drawn)} draws.` },
  { h: "Issues", p: `Opened from ${day(data.opened_from)} to ${day(data.opened_to)}, read on ${day(data.read)}. Up to ${data.per_project} per project, drawn at random, so one busy project cannot take over.` },
  { h: "Who is outside", p: "Not an owner, a member, a collaborator or a bot as GitHub labels them, and not anybody who merged one of the first or latest 100 pull requests. GitHub shows a member who hides the membership as a mere contributor." },
  { h: "What a reply is", p: `A comment within ${data.window_days} days by somebody on the project’s side, as above. A label, an emoji, a commit or a closing is not a reply. “Said how to reproduce” means the text has words such as “steps to reproduce” or “repro”, an empty heading of a form included.` },
  { h: "Ranges", p: "Where a range is given, we drew the projects again 2,000 times and kept the middle 95 in 100. Issues of one project behave alike, so whole projects are drawn." },
] as const;

export const CHECKED = `${checked.of} issues drawn at random were read one by one, with their history, by the AI agent that helped write this page. The script’s answer, replied or not, broke its own rule in ${checked.wrong} of ${checked.of}; with so few cases the true error rate could still be up to ${r(checked.wrong_up_to_pct)} in 100. In ${checked.arguable} of ${checked.of}, a regular contributor who never merged anything wrote back: you could call that the project. Counting every contributor as the project, ${r(data.no_project_or_contributor.pct)} of 100 had no reply instead of ${r(all.no_project.pct)}. Of the ${checked.project_silent} with no reply from the project, ${checked.acted} showed it had done something without writing: a fix merged, the issue closed, labelled or taken. ${checked.not_a_request} of ${checked.of} was an advert rather than a request.`;

export const LIMITS = [
  `These are ${n(all.issues)} issues from projects with 100 stars or more, in equal numbers of projects per band. That is not a picture of all of GitHub.`,
  "Replies in Discussions, chats, mailing lists or other trackers are not seen. Issues deleted as spam are not seen either.",
  "A reply is not an answer: we did not judge whether it helped.",
  `Of the ${n(silent.issues)} issues with no word from any person, ${silent.bot_only} had one from a bot and ${silent.closed} were closed: ${silent.closed_by_other} by somebody else, ${silent.closed_by_author} by the asker, ${silent.closed_by_bot} by a bot.`,
] as const;

export const EARLIER = `${REPO_URL.replace(/[^/]+$/, "")}gh-waiting/tree/main/study`;

export const DOWNLOADS = [
  { href: `${FILES}/unanswered.py`, label: "The script: draws, reads and counts (Python and GitHub’s gh)" },
  { href: `${FILES}/grouped.json`, label: "Every number on this page, grouped" },
  { href: `${FILES}/rows.csv`, label: "One line per issue, projects numbered, no names and no text" },
  { href: `${FILES}/checked.json`, label: "What the reading by hand found" },
] as const;

export const SUPACRM = `We care about this because ${PRODUCT_NAME}, our open-source CRM for AI assistants, is built so that people you deal with are not forgotten.`;

export function unansweredText(site: string): string {
  const titled = (xs: readonly { h: string; p: string }[]) => xs.map((x) => `- ${x.h}: ${x.p}`);
  return [
    `## ${ARTICLE.h1} (${site}${UNANSWERED_PAGE.path})`,
    "", ARTICLE.answer, "", ...ARTICLE.tldr.map((x) => `- ${x}`),
    "", "### When the reply came", "", ...CHART.map((g) => `- ${g.name}: ${g.note}. ${g.parts.map((p, i) => `${PARTS[i]!.label}: ${p.of100} of 100`).join("; ")}.`), "", ...WHEN,
    "", "### What you write", "", ...WHAT, "", ...FEATURES.map((row) => `- ${row.map((c, i) => `${FEATURE_HEAD[i]}: ${c}`).join(". ")}`),
    "", "### Where you ask", "", ...WHERE,
    "", "### If you ask", "", ...titled(ASKERS),
    "", "### If you maintain", "", ...titled(MAINTAINERS),
    "", "### How it was counted", "", ...titled(METHOD), "", CHECKED, "", ...LIMITS,
  ].join("\n");
}
