// The call brief: ten parts, one ladder per objection of the card, and the gate that refuses an amount neither quoted
// nor approved, any card, source or tool name, and an opening without the founder's full name. The model is played by a function. No network.
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { callBrief, amountsIn } = require("./call.cjs");

const F = (fr, en) => ({ fr, en });
const objection = (id, step, kinds) => ({ id, heard: F(`non ${id}`, `no ${id}`), acknowledge: F("Je comprends.", "I see."), question: F(`Pourquoi ${id} ?`, `Why ${id}?`), proofKinds: kinds, smallerStepKind: step });
const instance = {
	founder: "Ada Founder",
	cards: [{ id: "agency_owner", offer: "tool", name: "Owner of a small agency", label: "Owner of an agency of 2 to 30", stance: "champion", objections: [objection("price", "approved_offer", ["price_benchmark"]), objection("timing", "date", ["scope"]), objection("decider", "half_page", ["scope"])] }],
};
const person = (over = {}) => ({
	key: "u:1",
	seenIn: ["shop"],
	identity: { name: "Ann Lee", company: "Acme", language: "fr" },
	done: ["2026-11-24 call talked: Ada phoned her. What was said is not written anywhere. [line 9]", "2026-11-23 email proposed: Proposal Q-1. [line 8]"],
	buyer: { persona: { value: "agency_owner", source: "acme study" }, stance: { value: "champion", source: "brief hypothesis, to confirm" }, decider: { value: { name: "Bob Boss", role: "CEO" }, source: "brief hypothesis, to confirm" } },
	deal: {
		quote: { reference: "Q-1", currency: "CHF", total: 900, amounts: [{ what: "audit", amount: 600, per: "once" }, { what: "outil, 3 mois", amount: 300, per: "once" }], options: [{ name: "A", what: "seuls", amounts: [] }, { name: "C", what: "au forfait", amounts: [{ what: "forfait", amount: 1500, per: "month" }] }], proofs: [{ kind: "price_benchmark", says: "Une agence coûte CHF 3 500 à 6 500 par mois." }, { kind: "scope", says: "Un mois, rien ne part sans votre accord." }], validUntil: "2026-12-23", source: "proposal mail" },
		offers: [],
	},
	...over,
});
const prose = (extra = "") => async () => ({ who: [`Ann Lee, Acme.${extra}`], knows: ["Le 23 novembre, elle a reçu la proposition."], whyNow: ["Pas de réponse depuis."], intent: ["Savoir où en est la décision."], flow: ["Ouverture.", "Écoute."] });

describe("the call brief", () => {
	it("writes the ten parts, one ladder per objection, the stance and the unknown call, in the person's language", async () => {
		const { text, failures } = await callBrief(person(), { instance, write: prose() });
		assert.deepEqual(failures, []);
		assert.equal((text.match(/^## \d+\. /gm) ?? []).length, 10);
		assert.equal((text.match(/^### [A-G]\. /gm) ?? []).length, 3);
		assert.match(text, /Bob Boss \(CEO\)/);
		assert.match(text, /hypothèse, à confirmer/);
		assert.match(text, /Contenu de l'appel du 24 novembre : inconnu, Ada doit le dire avant d'appeler/);
		assert.match(text, /« Ada peut l'ajuster avec vous en 20 minutes\. Quel jour vous irait \? » Aucun montant\./, "no approved offer: time, no amount");
		assert.match(text, /Un non avec une raison = une objection : partie 8, deux réponses \(la preuve, puis le plus petit pas\)/);
	});

	it("introduces the voice with the founder's full name and the signature the person was written under, and answers who", async () => {
		const signatures = { studio: { seen: "studio\\.example", spoken: F("studio.example, l'atelier de facturation", "studio.example, the invoicing studio") }, product: { seen: "Founder,\\s+acme\\.example", spoken: F("acme.example", "acme.example") } };
		const done = ["2026-11-25T09:00Z email sent: Follow-up (studio.example signature). [line 10]", ...person().done];
		const { text, failures } = await callBrief(person({ done }), { instance: { ...instance, product: "Acme", signatures }, write: prose() });
		assert.deepEqual(failures, []);
		assert.match(text, /## 1\. [^\n]+\n(?:- [^\n]+\n)*- Tu appelles de la part d'Ada Founder, de studio\.example, l'atelier de facturation\./);
		assert.match(text, /- S'il demande « qui \? » ou « quel Ada \? » : « Ada Founder, de studio\.example, l'atelier de facturation\. Il vous a envoyé une proposition le 23 novembre\. »/);
		assert.match(text, /## 7\. [^\n]+\n1\. Après ton bonjour, mot pour mot : « Je suis l'assistant IA d'Ada Founder, de studio\.example, l'atelier de facturation\. »\n2\. Ouverture\./);
		const product = await callBrief(person(), { instance: { ...instance, product: "Acme", signatures }, write: prose() });
		assert.match(product.text, /« Je suis l'assistant IA d'Ada Founder, d'Acme\. »/, "no signature seen in their lines: the product's name");
	});

	it("refuses a brief whose founder is a first name alone", async () => {
		const { failures } = await callBrief(person(), { instance: { ...instance, founder: "Ada" }, write: prose() });
		assert.ok(failures.some(f => f.includes("is not a full name")), failures.join("; "));
	});

	it("says an approved offer's amount on its objection, and refuses one the owner did not approve", async () => {
		const offer = { name: "audit seul", amount: 300, currency: "CHF", floor: 300, forObjections: ["price"] };
		const ok = await callBrief(person({ deal: { ...person().deal, offers: [{ ...offer, approved: true }] } }), { instance, write: prose() });
		assert.deepEqual(ok.failures, []);
		assert.match(ok.text, /« audit seul : CHF 300\. Ça vous irait \? » \(offre approuvée par Ada\)/);
		const draft = { ...offer, name: "audit court", amount: 450, floor: 400 };
		const no = await callBrief(person({ deal: { ...person().deal, offers: [{ ...draft, approved: false }] } }), { instance, write: prose(" Elle peut avoir un audit court à CHF 450.") });
		assert.ok(no.failures.some(f => /amount 450 is in neither/.test(f)), no.failures.join("; "));
	});

	it("refuses a card id, a persona name, a source or a tool name in the text, even after a second try", async () => {
		let tries = 0;
		const leaky = async () => { tries++; return { ...(await prose()()), knows: ["Lue dans acme study, carte agency_owner."] }; };
		const { failures } = await callBrief(person(), { instance, write: leaky });
		assert.equal(tries, 2, "refused once, written again once");
		assert.ok(failures.some(f => f.includes('"agency owner"')) && failures.some(f => f.includes('"acme study"')), failures.join("; "));
	});

	it("refuses a line of the model that tells the voice to accept a no, and says the proof before the step", async () => {
		const { text, failures } = await callBrief(person(), { instance, write: async () => ({ ...(await prose()()), intent: ["Savoir où en est la décision.", "S'il refuse : l'accepter, ne pas insister."] }) });
		assert.ok(failures.some(f => f.includes("says what to do with a no")), failures.join("; "));
		assert.match(text, /3\. Sa raison donnée : la preuve : « Une agence coûte CHF 3 500 à 6 500 par mois\. »/);
	});

	it("readies one proof sentence per likely reason of the card, then one for any other reason", async () => {
		const withReasons = { ...instance, cards: [{ ...instance.cards[0], objections: instance.cards[0].objections.map(o => o.id === "price" ? { ...o, proofKinds: ["price_benchmark", "scope"], reasons: [{ when: F("que c'est trop long", "it takes too long"), proofKind: "scope" }] } : o) }] };
		const { text, failures } = await callBrief(person(), { instance: withReasons, write: prose() });
		assert.deepEqual(failures, []);
		assert.match(text, /\n   - S'il dit que c'est trop long : « Un mois, rien ne part sans votre accord\. »\n   - Autre raison, ou aucune : « Une agence coûte CHF 3 500 à 6 500 par mois\. »\n4\. Encore non après la preuve : le pas/);
	});

	it("refuses without a card holding 3 objections, or in a language it has no words for", async () => {
		assert.match((await callBrief(person({ buyer: { persona: { value: "none" } } }), { instance, write: prose() })).refused, /no card "none"/);
		assert.match((await callBrief(person({ identity: { name: "A", language: "de" } }), { instance, write: prose() })).refused, /no words for language "de"/);
	});

	it("reads every amount said with a currency, ranges both ends", () => {
		assert.deepEqual(amountsIn("CHF 900, puis CHF 1 500 par mois ; une agence CHF 3 500 à 6 500 ; 120 décideurs ; 800 €"), [900, 1500, 3500, 6500, 800]);
	});
});
