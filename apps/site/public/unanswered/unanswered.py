#!/usr/bin/env python3
"""How many issues people from outside open on GitHub never get a reply, and what goes with a reply.

  python3 unanswered.py collect        draw projects and issues with `gh api`, into raw.json (resumes)
  python3 unanswered.py sample         40 issues drawn at random, with their threads, to check by hand
  python3 unanswered.py count [dir]    every number, with its range, into grouped.json and rows.csv,
                                       copied with this script into dir

Needs `gh` signed in and Python 3.9 or later. Nothing else. `count` reads only the saved files.
raw.json holds names and words of real people and projects: keep it, never publish it. grouped.json and
rows.csv hold neither. checked.json holds what the reading by hand found.
"""
import csv, json, pathlib, random, re, shutil, subprocess, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

HERE = pathlib.Path(__file__).resolve().parent
RAW = HERE / "raw.json"

SEED = 2026
FIRST_DAY, LAST_DAY = date(2026, 10, 29), date(2026, 11, 11)  # issues opened 6 to 8 weeks before the read
WINDOW_DAYS = 42  # every issue had at least this long: a reply after it does not count
ACTIVE_SINCE = "2026-11-01"
PER_PROJECT = 10
PROJECTS_PER_BAND = 150
# band: (stars query, days in one drawn creation window)
BANDS = {"100 to 999 stars": ("100..999", 1), "1,000 to 9,999 stars": ("1000..9999", 7), "10,000 stars or more": (">=10000", 30)}
TEAM = {"OWNER", "MEMBER", "COLLABORATOR"}


# ── reading GitHub ──

def gql(query):
    for attempt in range(6):
        r = subprocess.run(["gh", "api", "graphql", "-f", "query=" + query], capture_output=True, text=True)
        try:
            d = json.loads(r.stdout)
        except ValueError:
            d = {}
        data = d.get("data")
        # a repository renamed or closed since the search answers NOT_FOUND: its alias is null, the rest stands
        if data and all(e.get("type") == "NOT_FOUND" for e in d.get("errors", [])):
            time.sleep(0.5)
            return data
        wait = 90 if "rate limit" in (r.stdout + r.stderr).lower() else 5 * (attempt + 1)
        print("retry in", wait, (r.stderr or r.stdout)[:160], file=sys.stderr, flush=True)
        time.sleep(wait)
    raise SystemExit("GitHub did not answer; run `collect` again, it resumes")


def aliased(parts):
    return gql("query{" + " ".join(f"a{i}:{p}" for i, p in enumerate(parts)) + "}")


def is_bot(author):
    if not author:
        return False  # a deleted account is shown without an author: a person who left
    login = author["login"].lower()
    return author["__typename"] == "Bot" or bool(re.search(r"\[bot\]$|[-_]bot$|bot$|^(github-actions|claassistant|codecov-commenter|coderabbitai|copilot)$", login))


def draw_windows(rng, days, n):
    start, end = date(2008, 1, 1), date(2026, 9, 1)
    for _ in range(n):
        a = start + timedelta(days=rng.randrange((end - start).days))
        yield f"{a}..{a + timedelta(days=days - 1)}" if days > 1 else str(a)


def draw_projects(rng, stars, days, seen):
    """Projects drawn close to evenly: a random creation window, kept in proportion to how many projects
    it holds (at most 100), then one of them at random."""
    out = []
    windows = list(draw_windows(rng, days, 8))
    q = 'search(type:REPOSITORY,first:100,query:"stars:{} created:{} pushed:>{} archived:false fork:false"){{repositoryCount nodes{{... on Repository{{nameWithOwner stargazerCount hasIssuesEnabled}}}}}}'
    found = aliased([q.format(stars, w, ACTIVE_SINCE) for w in windows])
    for i in range(len(windows)):
        s = found[f"a{i}"]
        nodes = [n for n in s["nodes"] if n]
        # "in proportion": each project a window holds is one chance in 20 of a draw from that window
        for _ in range(len(nodes)):
            if rng.random() < 1 / 20:
                n = rng.choice(nodes)
                if n["nameWithOwner"] not in seen and n["hasIssuesEnabled"]:
                    seen.add(n["nameWithOwner"])
                    out.append(n)
    return out


def outsiders_issues(projects):
    """The issues opened in the two weeks, per project, by neither a bot nor somebody GitHub labels as the project."""
    q = 'search(type:ISSUE,first:100,query:"repo:{} is:issue created:{}..{} sort:created-asc"){{issueCount nodes{{... on Issue{{number authorAssociation author{{__typename login}}}}}}}}'
    found = aliased([q.format(p["nameWithOwner"], FIRST_DAY, LAST_DAY) for p in projects])
    for i, p in enumerate(projects):
        s = found[f"a{i}"]
        yield p, s["issueCount"], [n for n in s["nodes"] if n and n["authorAssociation"] not in TEAM and not is_bot(n["author"])]


def mergers(repo):
    """Who merged the first 100 and the latest 100 pull requests: they have, or had, write access."""
    owner, name = repo.split("/")
    d = gql(f'query{{repository(owner:"{owner}",name:"{name}"){{early:pullRequests(states:MERGED,first:100){{nodes{{mergedBy{{login}}}}}} late:pullRequests(states:MERGED,last:100){{nodes{{mergedBy{{login}}}}}}}}}}')
    r = d["repository"]
    return sorted({n["mergedBy"]["login"] for k in ("early", "late") for n in r[k]["nodes"] if n["mergedBy"]}) if r else []


def threads(repo, numbers):
    owner, name = repo.split("/")
    fields = ("number title body createdAt closedAt authorAssociation author{__typename login} "
              "comments(first:60){totalCount nodes{createdAt body authorAssociation author{__typename login}}} "
              "timelineItems(last:1,itemTypes:[CLOSED_EVENT]){nodes{... on ClosedEvent{actor{__typename login}}}}")
    parts = " ".join(f"i{n}:issue(number:{n}){{{fields}}}" for n in numbers)
    r = gql(f'query{{repository(owner:"{owner}",name:"{name}"){{{parts}}}}}')["repository"]
    return [r[f"i{n}"] for n in numbers if r and r.get(f"i{n}")]


def collect_band(raw, lock, band):
    stars, days = BANDS[band]
    b = raw["bands"][band]
    round_ = 0
    while len(b["projects"]) < PROJECTS_PER_BAND:
        round_ += 1
        rng = random.Random(f"{SEED} {band} {b['drawn']} {round_}")
        drawn = draw_projects(rng, stars, days, set(b["seen"]))
        for at in range(0, len(drawn), 10):
            if len(b["projects"]) >= PROJECTS_PER_BAND:
                break
            for p, total, issues in list(outsiders_issues(drawn[at:at + 10])):
                if len(b["projects"]) >= PROJECTS_PER_BAND:
                    break
                project = None
                if issues:
                    team = mergers(p["nameWithOwner"])
                    issues = [n for n in issues if not (n["author"] and n["author"]["login"] in team)]
                if issues:
                    pick = random.Random(f"{SEED} {p['nameWithOwner']}").sample(issues, min(PER_PROJECT, len(issues)))
                    project = {"repo": p["nameWithOwner"], "stars": p["stargazerCount"], "opened": total,
                               "mergers": team, "issues": threads(p["nameWithOwner"], [n["number"] for n in pick])}
                with lock:
                    b["drawn"] += 1
                    b["seen"].append(p["nameWithOwner"])
                    if project and project["issues"]:
                        b["projects"].append(project)
                    RAW.write_text(json.dumps(raw))
            print(band, len(b["projects"]), "projects of", b["drawn"], "drawn,", sum(len(p["issues"]) for p in b["projects"]), "issues", flush=True)


def collect():
    raw = json.loads(RAW.read_text()) if RAW.exists() else {"read": datetime.now(timezone.utc).isoformat(timespec="minutes"), "bands": {}}
    for band in BANDS:
        raw["bands"].setdefault(band, {"seen": [], "drawn": 0, "projects": []})
    lock = threading.Lock()
    with ThreadPoolExecutor(len(BANDS)) as pool:
        list(pool.map(lambda band: collect_band(raw, lock, band), BANDS))


# ── counting ──

T = lambda s: datetime.fromisoformat(s.replace("Z", "+00:00"))
REPRO = re.compile(r"steps? (to|for) reproduc|to reproduce\b|\breproduc(tion|er|ible)\b|\brepro\b|how to reproduce", re.I)
BUGLIKE = re.compile(r"\b(bug|error|crash(es|ed)?|fail(s|ed|ure)?|exception|broken|traceback|not work(ing)?|doesn.t work)\b", re.I)


def words_of(body):
    return re.sub(r"<!--.*?-->", " ", body or "", flags=re.S)


def row(project, issue):
    """One issue as the numbers see it: who replied within the window, how fast, and what the asker wrote."""
    author = (issue["author"] or {}).get("login")
    opened = T(issue["createdAt"])
    replies = []  # (hours, is the project, is a bot)
    helped = False  # somebody with code in the project wrote
    for c in issue["comments"]["nodes"]:
        who = c["author"]
        hours = (T(c["createdAt"]) - opened).total_seconds() / 3600
        if hours > WINDOW_DAYS * 24 or (who and who["login"] == author):
            continue
        bot = is_bot(who)
        ours = not bot and (c["authorAssociation"] in TEAM or bool(who and who["login"] in project["mergers"]))
        contributor = not bot and c["authorAssociation"] == "CONTRIBUTOR"
        replies.append((hours, ours, bot))
        helped = helped or contributor
    project_h = min((h for h, ours, _ in replies if ours), default=None)
    person_h = min((h for h, _, bot in replies if not bot), default=None)
    closed = bool(issue["closedAt"]) and (T(issue["closedAt"]) - opened).days < WINDOW_DAYS
    closer = next((n["actor"] for n in issue["timelineItems"]["nodes"] if n), None)
    body = words_of(issue["body"])
    return {
        "project_hours": project_h,
        "person_hours": person_h,
        "contributor_replied": helped,
        "bot_replied": any(bot for _, _, bot in replies),
        "closed_by": "" if not closed else "unknown" if not closer else "author" if closer["login"] == author else "bot" if is_bot(closer) else "other person",
        "repro": bool(REPRO.search(body)),
        "code": "```" in body,
        "words": len(re.sub(r"```.*?```", " ", body, flags=re.S).split()),
        "question_title": "?" in issue["title"] or "？" in issue["title"],
        "weekend": opened.weekday() >= 5,
        "buglike": bool(BUGLIKE.search(issue["title"] + " " + body)),
    }


def quantile(xs, q):
    xs = sorted(xs)
    at = (len(xs) - 1) * q
    lo = int(at)
    return xs[lo] + (xs[min(lo + 1, len(xs) - 1)] - xs[lo]) * (at - lo)


def resample(projects, stat, rounds=2000):
    """95% range: draw whole projects again with replacement (issues of one project behave alike)."""
    rng = random.Random(SEED)
    values = []
    for _ in range(rounds):
        v = stat([projects[rng.randrange(len(projects))] for _ in projects])
        if v is not None:
            values.append(v)
    return [round(quantile(values, 0.025), 1), round(quantile(values, 0.975), 1)]


def share(projects, hit):
    """(hits, out of, percent)"""
    rows = [r for p in projects for r in p]
    n = sum(1 for r in rows if hit(r))
    return n, len(rows), 100 * n / len(rows) if rows else 0


def measure(projects, hit):
    n, of, pct = share(projects, hit)
    return {"n": n, "of": of, "pct": round(pct, 1), "range": resample(projects, lambda ps: share(ps, hit)[2])}


answered = lambda r: r["project_hours"] is not None


def acted(r):
    return answered(r) or r["closed_by"] == "other person"


FEATURES = [
    ("repro", lambda r: r["repro"], lambda r: True),
    ("repro_bugs", lambda r: r["repro"], lambda r: r["buglike"]),
    ("code", lambda r: r["code"], lambda r: True),
    ("long", lambda r: r["words"] >= 150, lambda r: True),
    ("question_title", lambda r: r["question_title"], lambda r: True),
    ("weekend", lambda r: r["weekend"], lambda r: True),
]


def split(projects, has, among=lambda r: True, answered=answered):
    """The outcome (a reply by the project, unless said otherwise) with the feature and without it:
    across all projects, then inside each project."""
    kept = [k for k in ([r for r in p if among(r)] for p in projects) if k]

    def pooled(ps):
        a = share(ps, lambda r: has(r) and answered(r))[0], share(ps, has)[0]
        rows = sum(len(p) for p in ps)
        b = share(ps, lambda r: not has(r) and answered(r))[0], rows - a[1]
        return 100 * (a[0] / a[1] - b[0] / b[1]) if a[1] and b[1] else None

    def inside(ps):
        # Mantel-Haenszel difference: only projects holding both kinds say anything, each by its size
        top = bottom = 0.0
        for p in ps:
            w = [answered(r) for r in p if has(r)]
            wo = [answered(r) for r in p if not has(r)]
            if w and wo:
                weight = len(w) * len(wo) / len(p)
                top += weight * (sum(w) / len(w) - sum(wo) / len(wo))
                bottom += weight
        return 100 * top / bottom if bottom else None

    def side(yes):
        n, of, pct = share([[r for r in p if has(r) == yes] for p in kept], answered)
        return {"n": n, "of": of, "pct": round(pct, 1)}

    both = [p for p in kept if any(has(r) for r in p) and any(not has(r) for r in p)]
    return {
        "with": side(True), "without": side(False),
        "gap": round(pooled(kept), 1), "gap_range": resample(kept, pooled),
        "inside_gap": round(inside(kept), 1), "inside_range": resample(kept, inside),
        "inside_projects": len(both), "inside_issues": sum(len(p) for p in both),
    }


def count(out_dir=None):
    raw = json.loads(RAW.read_text())
    bands = {band: [[row(p, i) for i in p["issues"]] for p in b["projects"]] for band, b in raw["bands"].items()}
    every = [p for ps in bands.values() for p in ps]
    rows = [r for p in every for r in p]
    hours = [r["project_hours"] for r in rows if answered(r)]

    def group(ps):
        rs = [r for p in ps for r in p]
        hs = [r["project_hours"] for r in rs if answered(r)]
        return {
            "projects": len(ps), "issues": len(rs),
            "no_project": measure(ps, lambda r: not answered(r)),
            "no_person": measure(ps, lambda r: r["person_hours"] is None),
            "median_hours": round(quantile(hs, 0.5), 1),
            # every issue once: reply on day 1, days 2 to 7, later; no reply but closed by somebody else; nothing
            "parts": [
                sum(h <= 24 for h in hs), sum(24 < h <= 168 for h in hs), sum(h > 168 for h in hs),
                sum(not answered(r) and acted(r) for r in rs), sum(not acted(r) for r in rs),
            ],
        }

    def by_day(day):
        return measure(every, lambda r: answered(r) and r["project_hours"] <= day * 24)

    silent = [r for r in rows if r["person_hours"] is None]
    words = [("under 50 words", 0, 50), ("50 to 149", 50, 150), ("150 to 399", 150, 400), ("400 or more", 400, 10 ** 9)]
    mute = [r for r in rows if not answered(r)]
    out = {
        "read": raw["read"][:10], "opened_from": str(FIRST_DAY), "opened_to": str(LAST_DAY),
        "window_days": WINDOW_DAYS, "per_project": PER_PROJECT,
        "projects_drawn": sum(b["drawn"] for b in raw["bands"].values()),
        "all": group(every),
        "bands": [{"name": band, "drawn": raw["bands"][band]["drawn"], **group(ps)} for band, ps in bands.items()],
        "answered_by": [{"day": d, **by_day(d)} for d in (1, 2, 7, 14, 28, WINDOW_DAYS)],
        "after_a_week": {"n": sum(1 for h in hours if h > 7 * 24), "of": sum(1 for r in rows if not answered(r) or r["project_hours"] > 7 * 24)},
        "quartile_hours": [round(quantile(hours, q), 1) for q in (0.25, 0.5, 0.75)],
        "silent": {
            "issues": len(silent),
            "bot_only": sum(r["bot_replied"] for r in silent),
            "closed": sum(bool(r["closed_by"]) for r in silent),
            "closed_by_author": sum(r["closed_by"] == "author" for r in silent),
            "closed_by_bot": sum(r["closed_by"] == "bot" for r in silent),
            "closed_by_other": sum(r["closed_by"] == "other person" for r in silent),
        },
        "project_silent": {"issues": len(mute), "closed_by_other": sum(r["closed_by"] == "other person" for r in mute), "person_replied": sum(r["person_hours"] is not None for r in mute)},
        # anybody with code in the project counted as the project, merged or not
        "no_project_or_contributor": measure(every, lambda r: not answered(r) and not r["contributor_replied"]),
        "person_not_project": sum(1 for r in rows if r["person_hours"] is not None and not answered(r)),
        "features": {name: split(every, has, among) for name, has, among in FEATURES},
        # the same five, counting a silent closing by somebody else as the project doing something
        "features_replied_or_closed": {name: split(every, has, among, acted) for name, has, among in FEATURES},
        "replied_or_closed": measure(every, acted),
        "length": [{"name": name, **measure([[r for r in p if lo <= r["words"] < hi] for p in every], answered)} for name, lo, hi in words],
    }
    per = [sum(map(answered, p)) / len(p) for p in every if len(p) >= 5]
    out["projects_with_5"] = {"of": len(per), "none": sum(x == 0 for x in per), "most": sum(x >= 0.75 for x in per)}

    # how many such projects chance alone would give: the same replies dealt again across all projects
    flags = [answered(r) for p in every if len(p) >= 5 for r in p]
    sizes = [len(p) for p in every if len(p) >= 5]
    rng, none, most = random.Random(SEED), 0, 0
    for _ in range(2000):
        rng.shuffle(flags)
        at = 0
        for size in sizes:
            x = sum(flags[at:at + size]) / size
            at += size
            none += x == 0
            most += x >= 0.75
    out["projects_with_5"].update(issues=len(flags), none_by_chance=round(none / 2000), most_by_chance=round(most / 2000))

    # the biggest projects against the smallest, each band drawn again on its own
    small, big = list(bands.values())[0], list(bands.values())[-1]
    rng, gaps = random.Random(SEED), []
    for _ in range(2000):
        a, b = ([ps[rng.randrange(len(ps))] for _ in ps] for ps in (big, small))
        gaps.append(share(a, lambda r: not answered(r))[2] - share(b, lambda r: not answered(r))[2])
    out["big_minus_small"] = {"gap": round(share(big, lambda r: not answered(r))[2] - share(small, lambda r: not answered(r))[2], 1),
                              "range": [round(quantile(gaps, 0.025), 1), round(quantile(gaps, 0.975), 1)]}

    checked = HERE / "checked.json"
    if checked.exists():
        c = json.loads(checked.read_text())["issues"]
        out["checked"] = {"of": len(c), **{k: sum(x[k] for x in c) for k in ("wrong", "arguable", "project_silent", "acted", "not_a_request")}}
        if not out["checked"]["wrong"]:  # none seen: the error rate that would still show none 1 time in 20
            out["checked"]["wrong_up_to_pct"] = round(100 * (1 - 0.05 ** (1 / len(c))), 1)
    (HERE / "grouped.json").write_text(json.dumps(out, indent=1) + "\n")

    with open(HERE / "rows.csv", "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        head = ["band", "project"] + list(rows[0])
        w.writerow(head)
        n = 0
        for band, ps in bands.items():
            for p in ps:
                n += 1
                for r in p:
                    w.writerow([band, n] + [round(v, 1) if isinstance(v, float) else int(v) if isinstance(v, bool) else v for v in r.values()])
    if out_dir:
        to = pathlib.Path(out_dir)
        to.mkdir(parents=True, exist_ok=True)
        for name in ("unanswered.py", "grouped.json", "rows.csv", "checked.json"):
            if (HERE / name).exists():
                shutil.copy(HERE / name, to / name)


def sample():
    raw = json.loads(RAW.read_text())
    every = [(p, i) for b in raw["bands"].values() for p in b["projects"] for i in p["issues"]]
    for k, (p, i) in enumerate(random.Random(SEED).sample(every, 40), 1):
        r = row(p, i)
        who = lambda a: a["login"] if a else "(deleted)"
        print(f"\n=== {k} {p['repo']}#{i['number']} by {who(i['author'])} [{i['authorAssociation']}] project_h={r['project_hours']} person_h={r['person_hours']} closed_by={r['closed_by']!r}")
        print("T:", i["title"])
        print("B:", " ".join(words_of(i["body"]).split())[:350])
        for c in i["comments"]["nodes"][:8]:
            print(f"  - {c['createdAt'][:10]} {who(c['author'])} [{c['authorAssociation']}{' merger' if who(c['author']) in p['mergers'] else ''}]: {' '.join(c['body'].split())[:220]}")


if __name__ == "__main__":
    {"collect": collect, "count": count, "sample": sample}[sys.argv[1]](*sys.argv[2:])
