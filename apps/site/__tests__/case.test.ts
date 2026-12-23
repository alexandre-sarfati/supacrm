import { expect, test } from "vitest";
import { accuse, askCase } from "@/lib/case/game";

test("the case is won with the right person and the number only he read, in digits, words or the log's times", () => {
  for (const proof of ["he knew it was 41 minutes", "forty-one minutes", "the log said 05:12 to 05:53"]) expect(accuse("sam ortega", proof)).toMatchObject({ solved: true });
  for (const proof of ["he was angry", "he knew it was 410 minutes", ""]) expect(accuse("Sam Ortega", proof)).toMatchObject({ solved: false });
});

test("every other person is refused with their own words, and a shared surname is asked about, never guessed", () => {
  const book = (askCase() as { inTheBook: { name: string }[] }).inTheBook;
  for (const { name } of book.filter((p) => p.name !== "Sam Ortega")) {
    const said = accuse(name, "41 minutes");
    expect(said).toMatchObject({ solved: false });
    expect(JSON.stringify(said)).not.toMatch(/undefined|Sam /);
  }
  expect(accuse("Ortega", "41 minutes")).toMatchObject({ ok: false });
  expect(askCase("ortega")).toMatchObject({ ok: false });
});
