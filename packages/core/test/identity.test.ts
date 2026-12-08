import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { properCompany, properName } from "../src/book/identity.ts";

describe("a name and a company as a person writes them", () => {
  it("puts a name's capitals where they go and keeps what is already right", () => {
    assert.equal(properName("JANE DUPONT-MARTIN"), "Jane Dupont-Martin");
    assert.equal(properName("jane o'neil"), "Jane O'Neil");
    assert.equal(properName("Jane dupont"), "Jane Dupont");
    assert.equal(properName("hugo de la tour"), "Hugo de la Tour");
    assert.equal(properName("AJ S."), "AJ S.");
    assert.equal(properName("Jean DE LA TOUR"), "Jean De La Tour");
    assert.equal(properName("Jane Dupont PhD MBA"), "Jane Dupont PhD MBA");
    assert.equal(properName("KIM LEE"), "Kim Lee");
    assert.equal(properName("Jane of x"), "Jane of x");
    assert.equal(properName("jane Dupont"), "Jane Dupont");
    assert.equal(properName("Jean-Luc McArthur"), "Jean-Luc McArthur");
    assert.equal(properName("足立健太朗"), "足立健太朗");
  });
  it("takes away what is not the name", () => {
    assert.equal(properName("Jane Dupont, PhD"), "Jane Dupont");
    assert.equal(properName("Jane Dupont (MBA IT)"), "Jane Dupont");
    assert.equal(properName("Jane (Jany) Dupont"), "Jane Dupont");
    assert.equal(properName("📌 Jane DUPONT 🎯"), "Jane Dupont");
    assert.equal(properName("Jane DUPONT ⚡ Automation and AI"), "Jane Dupont");
    assert.equal(properName("Jane Dupont | Growth advisor"), "Jane Dupont");
  });
  it("names nobody from an address or from signs", () => {
    assert.equal(properName("jane@acme.example"), null);
    assert.equal(properName("000"), null);
    assert.equal(properName(" "), null);
    assert.equal(properName(null), null);
    assert.equal(properName("jane_42"), "jane_42");
  });
  it("keeps a company's name and drops a profile's tagline", () => {
    assert.equal(properCompany("Acme | Replacing static surveys with conversations"), "Acme");
    assert.equal(properCompany("Acme - Growth engineering for B2B software scale-ups"), "Acme");
    assert.equal(properCompany("Acme - Lyon"), "Acme - Lyon");
    assert.equal(properCompany("ACME — Centre for Research"), "ACME");
    assert.equal(properCompany("Dat@safe SARL"), "Dat@safe SARL");
    assert.equal(properCompany("Managing Director | 30 years of experience"), null);
    assert.equal(properCompany("Director Films"), "Director Films");
    assert.equal(properCompany("jane@acme.example"), null);
    assert.equal(properCompany(""), null);
  });
});
