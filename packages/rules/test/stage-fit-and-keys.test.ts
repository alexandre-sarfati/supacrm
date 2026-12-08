import { describe, expect, it } from "./expect.ts";
import { emailKindOf, fitOf, stageOf } from "./book.ts";
import { coldLead, daysBefore, signup } from "./facts.ts";

describe("stage: the furthest point reached", () => {
  it("walks the funnel", () => {
    expect(stageOf(signup({ usage: { searches: 0, saved: 0 } }))).toBe("signed_up");
    expect(stageOf(signup({ usage: { saved: 0 } }))).toBe("searched");
    expect(stageOf(signup())).toBe("saved");
    expect(stageOf(signup({ usage: { linkedinConnected: true } }))).toBe("connected");
    expect(stageOf(signup({ everTrial: true, inTrial: true }))).toBe("trial");
    expect(stageOf(signup({ everTrial: true }))).toBe("trial_ended");
    expect(stageOf(signup({ everTrial: true, everPaid: true, paying: true }))).toBe("paying");
    expect(stageOf(signup({ everTrial: true, everPaid: true }))).toBe("churned");
    expect(stageOf(coldLead())).toBe("cold");
  });

  it("an unpaid charge wins over everything else", () => {
    expect(stageOf(signup({ everPaid: true, money: { cardFailedAt: daysBefore(2) } }))).toBe("card_failed");
  });
});

describe("fit", () => {
  it("A: a French-speaking country, or a company address in a western one", () => {
    expect(fitOf(signup({ identity: { email: "a@gmail.com", country: "be" } })).fit).toBe("A");
    expect(fitOf(signup({ identity: { email: "a@acme.io", country: "us" } })).fit).toBe("A");
  });

  it("B: the rest, and the reason says what is missing", () => {
    expect(fitOf(signup({ identity: { email: "a@gmail.com", country: "us" } }))).toEqual({ fit: "B", why: ["country US", "personal mailbox", "profile not read"] });
    expect(fitOf(signup({ identity: { email: "a@acme.io", country: null } })).fit).toBe("B");
  });

  it("C: a throwaway inbox, one of the six countries, no AI at work, or a profile read that matched no buyer", () => {
    expect(fitOf(signup({ identity: { email: "a@yopmail.com" } })).fit).toBe("C");
    expect(fitOf(signup({ identity: { country: "pk" } })).fit).toBe("C");
    expect(fitOf(signup({ aiNone: true })).fit).toBe("C");
    expect(fitOf(signup({ identity: { persona: "none" } })).fit).toBe("C");
  });

  it("a persona label makes a cold lead from anywhere fit A", () => {
    expect(fitOf(coldLead({ identity: { email: null, country: "br", persona: "solo-consultant" } }))).toEqual({ fit: "A", why: ["persona solo-consultant"] });
  });

  it("the loader's own email kind wins over the address", () => {
    expect(fitOf(signup({ identity: { email: "qx81@oddhost.com", emailKind: "throwaway" } })).fit).toBe("C");
  });
});

describe("keys and addresses", () => {
  it("names the kind of address", () => {
    expect(emailKindOf("lea@acme.fr")).toBe("business");
    expect(emailKindOf("lea@gmail.com")).toBe("personal");
    expect(emailKindOf("lea@yopmail.com")).toBe("throwaway");
  });
});
