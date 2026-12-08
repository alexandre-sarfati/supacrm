import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sideOf } from "../src/index.ts";

describe("a followed member's side", () => {
  it("a person is his while their next action is his, or with none, while the last line is", () => {
    assert.equal(sideOf({ by: "ben" }, { by: "alexandre" }), "ben");
    assert.equal(sideOf({ by: "alexandre" }, { by: "ben" }), "alexandre", "taken over: the next action is Alexandre's");
    assert.equal(sideOf(null, { by: "ben" }), "ben");
    assert.equal(sideOf(null, undefined), null);
  });
});
