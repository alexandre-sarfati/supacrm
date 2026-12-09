import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { closestTo, dayFromWords, daysBetween, named, namedBy, weekdayOf } from "../src/index.ts";

const person = (name: string, company: string | null = null, email: string | null = null) => ({ name, company, email });
const BOOK = [
  person("Jane Roe", "Acme", "jane.roe@acme.example"),
  person("Jane Doyle", "Finch Labs"),
  person("José Núñez", "Brightside", "jose@brightside.example"),
  person("Zoë Müller", "Acme", "zoe@acme.example"),
  person("Hans Mueller", "Nord"),
  person("Søren Weiß", "Fjord"),
  person("Omar Haddad", "Finch Labs", "omar@finch.example"),
];
const names = (found: { name: string }[]) => found.map((p) => p.name);

describe("the words that name a person", () => {
  it("accents, case, word order and the punctuation around a word never count", () => {
    assert.deepEqual(names(named("jose nunez", BOOK)), ["José Núñez"]);
    assert.deepEqual(names(named("Roe, Jane", BOOK)), ["Jane Roe"]);
    assert.deepEqual(names(named("Dr. José Nuñez (Brightside)", BOOK)), ["José Núñez"]);
    assert.deepEqual(names(named("Omar's", BOOK)), ["Omar Haddad"]);
    assert.deepEqual(names(named("Omar’s", BOOK)), ["Omar Haddad"]);
    assert.deepEqual(names(named("JANE.ROE@acme", BOOK)), ["Jane Roe"]);
  });

  it("a letter typed without its key reads alike, both ways", () => {
    assert.deepEqual(names(named("Zoe Mueller", BOOK)), ["Zoë Müller"]);
    assert.deepEqual(names(named("zoe muller", BOOK)), ["Zoë Müller"]);
    assert.deepEqual(names(named("Hans Müller", BOOK)), ["Hans Mueller"]);
    assert.deepEqual(names(named("soren weiss", BOOK)), ["Søren Weiß"]);
  });

  it("linking words are left out only when the whole saying names nobody", () => {
    assert.deepEqual(names(named("Jane from Acme", BOOK)), ["Jane Roe"]);
    assert.deepEqual(names(named("Omar at Finch Labs", BOOK)), ["Omar Haddad"]);
    const house = [person("Ana Lima", "House of Tea"), person("Ana Lima", "Tea Works")];
    assert.deepEqual(named("Ana of Tea", house).map((p) => p.company), ["House of Tea"], "a word the book holds counts");
    assert.deepEqual(named("from the", BOOK), [], "linking words alone name nobody");
    assert.deepEqual(names(named("everyone at Acme", BOOK)), ["Jane Roe", "Zoë Müller"]);
    assert.deepEqual(names(named("all the people working at Finch Labs", BOOK)), ["Jane Doyle", "Omar Haddad"]);
  });

  it("several people under the words are all returned, and nothing said names nobody", () => {
    assert.deepEqual(names(named("jane", BOOK)), ["Jane Roe", "Jane Doyle"]);
    assert.deepEqual(names(named("acme", BOOK)), ["Jane Roe", "Zoë Müller"]);
    assert.deepEqual(named(" , ", BOOK), []);
    assert.equal(BOOK.filter(namedBy("")).length, 0);
  });

  it("a near spelling is only ever a list to choose from", () => {
    assert.deepEqual(named("Jane Row", BOOK), [], "never taken for Jane Roe");
    assert.deepEqual(names(closestTo("Jane Row", BOOK)), ["Jane Roe"], "both words near beat one");
    assert.deepEqual(names(closestTo("Omar Hadad", BOOK)), ["Omar Haddad"]);
    assert.deepEqual(names(closestTo("Brigthside", BOOK)), ["José Núñez"]);
    assert.deepEqual(closestTo("Paul Unknown", BOOK), []);
    assert.equal(closestTo("jane", [...BOOK, ...Array.from({ length: 9 }, (_, i) => person(`Jane ${i}`))]).length, 5, "five at most");
  });
});

describe("a day said in words", () => {
  // A Wednesday in Paris.
  const NOW = new Date("2026-12-09T10:00:00Z");
  const day = (said: string, now = NOW, zone = "Europe/Paris") => dayFromWords(said, now, zone);

  it("reads a day of the calendar, and refuses one the calendar does not hold", () => {
    assert.equal(day("2026-12-15"), "2026-12-15");
    assert.equal(day("2026-02-30"), null);
    assert.equal(day("15/12/2026"), null, "two different days on two continents: never guessed");
    assert.equal(day("soon"), null);
    assert.equal(day("in some days"), null);
  });

  it("counts from today in the team's time zone", () => {
    assert.equal(day("today"), "2026-12-09");
    assert.equal(day("Tomorrow"), "2026-12-10");
    assert.equal(day("yesterday"), "2026-12-08");
    assert.equal(day("in 3 days"), "2026-12-12");
    assert.equal(day("in two weeks"), "2026-12-23");
    assert.equal(day("next week"), "2026-12-16");
    assert.equal(day("next month"), "2027-01-09");
    assert.equal(day("in a month", new Date("2027-01-31T10:00:00Z")), "2027-02-28", "the month's last day when it has no 31st");
    // 23:30 in Paris on the 9th is already the 10th in Auckland.
    const late = new Date("2026-12-09T22:30:00Z");
    assert.equal(day("tomorrow", late), "2026-12-10");
    assert.equal(day("tomorrow", late, "Pacific/Auckland"), "2026-12-11");
  });

  it("a weekday is the first one after today; next <weekday> is next week's", () => {
    assert.equal(day("friday"), "2026-12-11");
    assert.equal(day("on Fri."), "2026-12-11");
    assert.equal(day("wednesday"), "2026-12-16", "said on a Wednesday: the one to come");
    assert.equal(day("this wednesday"), "2026-12-09");
    assert.equal(day("next Tuesday"), "2026-12-15");
    assert.equal(day("next friday"), "2026-12-18");
    assert.equal(day("next monday"), "2026-12-14");
    assert.equal(day("next sunday"), "2026-12-20");
    assert.equal(day("next monday", new Date("2026-12-13T10:00:00Z")), "2026-12-14", "said on a Sunday: tomorrow");
  });

  it("a date without its year is the next one to come", () => {
    assert.equal(day("15 december"), "2026-12-15");
    assert.equal(day("Dec 15th"), "2026-12-15");
    assert.equal(day("the 3rd of January"), "2027-01-03");
    assert.equal(day("december 1"), "2027-12-01");
    assert.equal(day("15 Dec 2027"), "2027-12-15");
    assert.equal(day("31 february"), null);
  });

  it("reads the ends and starts of a week, a month, a quarter and a year", () => {
    assert.equal(day("end of week"), "2026-12-11", "its Friday");
    assert.equal(day("end of the week", new Date("2026-12-11T10:00:00Z")), "2026-12-11", "said on the Friday: today");
    assert.equal(day("end of week", new Date("2026-12-12T10:00:00Z")), "2026-12-18", "said on a Saturday: the Friday to come");
    assert.equal(day("end of next week"), "2026-12-18");
    assert.equal(day("start of next week"), "2026-12-14");
    assert.equal(day("end of month"), "2026-12-31");
    assert.equal(day("EOM", new Date("2027-02-10T10:00:00Z")), "2027-02-28");
    assert.equal(day("by the end of the month"), "2026-12-31");
    assert.equal(day("end of next month"), "2027-01-31");
    assert.equal(day("beginning of next month"), "2027-01-01");
    assert.equal(day("end of quarter", new Date("2027-02-10T10:00:00Z")), "2027-03-31");
    assert.equal(day("end of year"), "2026-12-31");
  });

  it("reads a month by its part, and a day of the month alone", () => {
    assert.equal(day("January"), "2027-01-01");
    assert.equal(day("early January"), "2027-01-01");
    assert.equal(day("mid-January"), "2027-01-15");
    assert.equal(day("end of January"), "2027-01-31");
    assert.equal(day("end of february 2028"), "2028-02-29");
    assert.equal(day("end of december"), "2026-12-31", "this one is still to come");
    assert.equal(day("early december"), "2027-12-01", "this one is past");
    assert.equal(day("the 15th"), "2026-12-15");
    assert.equal(day("on the 3rd"), "2027-01-03");
    assert.equal(day("the 31st", new Date("2027-02-10T10:00:00Z")), "2027-03-31", "February holds none");
    assert.equal(day("the 32nd"), null);
  });

  it("reads a span said other ways, and leaves out the part of the day", () => {
    assert.equal(day("in 10 days"), "2026-12-19");
    assert.equal(day("in a fortnight"), "2026-12-23");
    assert.equal(day("two weeks from now"), "2026-12-23");
    assert.equal(day("in a couple of days"), "2026-12-11");
    assert.equal(day("in 3 working days"), "2026-12-14", "Saturday and Sunday are not counted");
    assert.equal(day("monday morning"), "2026-12-14");
    assert.equal(day("by Friday"), "2026-12-11");
    assert.equal(day("this afternoon"), "2026-12-09");
    assert.equal(day("end of day"), "2026-12-09");
    assert.equal(day("tomorrow morning"), "2026-12-10");
    assert.equal(day("after the holidays"), null, "no day is said: never guessed");
    assert.equal(day("in a few days"), null);
    assert.equal(day("2 weeks"), null, "a span alone may be how long it took, not when");
  });

  it("says a day's weekday and how far it is", () => {
    assert.equal(weekdayOf("2026-12-15"), "Tuesday");
    assert.equal(daysBetween("2026-12-09", "2026-12-15"), 6);
    assert.equal(daysBetween("2026-12-09", "2025-12-15"), -359);
  });
});
