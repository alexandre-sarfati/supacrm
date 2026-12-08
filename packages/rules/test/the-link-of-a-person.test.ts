import { describe, expect, it } from "./expect.ts";
import { boardPath, boardUrl, personPath, personUrl, standingWords } from "./book.ts";

const ORIGIN = "https://book.example.com";

describe("the link of a person", () => {
  it("is the board with their panel open", () => {
    expect(personUrl(ORIGIN, "p_1")).toBe("https://book.example.com/pipeline?p=p_1");
    expect(personPath("u:usr_1")).toBe("/pipeline?p=u%3Ausr_1");
  });

  it("the board takes its filters", () => {
    expect(boardUrl(ORIGIN)).toBe("https://book.example.com/pipeline");
    expect(boardPath({ e: "cold" })).toBe("/pipeline?e=cold");
  });

  it("a standing says the score and whether they are on the short list", () => {
    expect(standingWords({ score: 62, focus: "planned" }, "en")).toBe("score 62 · on the short list");
    expect(standingWords({ score: 40, focus: null }, "fr")).toBe("score 40 · hors liste courte");
    expect(standingWords(null, "fr")).toBeNull();
  });
});
