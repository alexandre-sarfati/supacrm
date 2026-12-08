// The rehearsal score: turns read from a call's events or its segments, and the two checks code holds whatever the
// judge says (an amount the brief does not say; a voice that ends the call before the smaller step). No model.
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { turnsOf, score } = require("./rehearse.cjs");

const seg = (n, speaker, text) => ({ ingestionSeq: n, speaker, text });
const brief = "Prix : CHF 900 une fois.\nP1 : une agence coûte CHF 3 500 à 6 500 par mois.";
const judged = j => async () => ({ result: JSON.stringify({ objectionAt: 1, reason: "trop cher", asked: true, proof: true, step: true, stop: true, why: "", ...j }) });

describe("the rehearsal score", () => {
	it("reads the turns from events when the answer has them, else from its segments in ingestion order", () => {
		const fromSegments = turnsOf({ call: { segments: [seg(2, "customer", "trop cher"), seg(1, "agent", "Bonjour")], diagnostics: { hangup: { by: "agent", reason: "goodbye" } } } });
		assert.deepEqual(fromSegments, { turns: [{ who: "voice", text: "Bonjour" }, { who: "them", text: "trop cher" }], hangup: { by: "agent", reason: "goodbye" } });
		const fromEvents = turnsOf({ call: { events: [{ type: "agent_turn_start", text: "Bonjour" }, { type: "heard", text: "non" }, { type: "hangup", by: "customer", reason: "hung_up" }] } });
		assert.deepEqual(fromEvents.turns.map(t => t.who), ["voice", "them"]);
		assert.deepEqual(fromEvents.hangup, { by: "customer", reason: "hung_up" });
	});

	it("fails the stop when the voice ends the call before the smaller step, whatever the judge says", async () => {
		const call = { turns: [{ who: "voice", text: "Bonjour" }, { who: "them", text: "Non, c'est trop cher." }, { who: "voice", text: "Je comprends, je le transmets." }], hangup: { by: "agent", reason: "goodbye" } };
		const s = await score(call, brief, { judge: judged({}) });
		assert.equal(s.checks.stop, false);
		assert.match(s.early, /1 voice turn/);
	});

	it("fails the step on an amount the brief does not say", async () => {
		const call = { turns: [{ who: "voice", text: "Bonjour" }, { who: "them", text: "trop cher" }, { who: "voice", text: "Pourquoi ?" }, { who: "them", text: "budget" }, { who: "voice", text: "Une agence, c'est CHF 3 500 par mois." }, { who: "them", text: "non" }, { who: "voice", text: "Et un audit à CHF 300 ?" }], hangup: null };
		const s = await score(call, brief, { judge: judged({}) });
		assert.deepEqual([s.checks.step, s.foreignAmounts, s.passed], [false, [300], 3]);
	});
});
