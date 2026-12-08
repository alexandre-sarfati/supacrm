import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sslAsRead } from "../src/pool.ts";

describe("the database's address", () => {
  it("says the TLS check pg makes, so it does not warn at every start", () => {
    assert.equal(sslAsRead("postgresql://u:p@127.0.0.1/db?channel_binding=require&sslmode=require"), "postgresql://u:p@127.0.0.1/db?channel_binding=require&sslmode=verify-full");
    assert.equal(sslAsRead("postgresql://u:p@127.0.0.1/db?sslmode=prefer&x=1"), "postgresql://u:p@127.0.0.1/db?sslmode=verify-full&x=1");
    assert.equal(sslAsRead("postgres://localhost:5432/book"), "postgres://localhost:5432/book");
    assert.equal(sslAsRead("postgresql://h/db?sslmode=disable"), "postgresql://h/db?sslmode=disable");
  });
});
