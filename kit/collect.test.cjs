// The collector on another member's side, with the mailbox and the campaign tool stubbed: what arrives in copy (a
// booking notice, a calendar invitation) and what his campaign mailbox exchanged is written under HIS name.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

process.env.KIT_STATE = fs.mkdtempSync(path.join(os.tmpdir(), "kit-collect-"));
process.env.KIT_INSTANCE = path.join(process.env.KIT_STATE, "instance.json");
process.env.KIT_LOCAL = path.join(process.env.KIT_STATE, "local.json");
process.env.KIT_MEMBER = "ada";
process.env.INSTANTLY_API_KEY = "test";
fs.writeFileSync(process.env.KIT_LOCAL, "{}");
fs.writeFileSync(process.env.KIT_INSTANCE, JSON.stringify({ timezone: "Europe/Paris", inside_domains: ["ours.io"],
	members: { ada: { founder: "Ada Founder", mailbox: "ada@ours.io" }, ben: { founder: "Benjamin Second", alsoSigns: ["Ben"], follow: true, campaignMailboxes: "^ben" } } }));
const gmail = require("./mcp/gmail.cjs"), crm = require("./mcp/book.cjs");
const { meetings, campaignsSince, whatsappGist, gist } = require("./collect.cjs");
const b64 = s => Buffer.from(s).toString("base64url");
const mail = (headers, text) => ({ payload: { headers: Object.entries(headers).map(([name, value]) => ({ name, value })), mimeType: "text/plain", body: { data: b64(text) } } });

test("a booking notice and a calendar invitation in copy: the followed member's meeting is a line of his, once", async () => {
	const mails = {
		n1: mail({ From: "Booker <booker@vendor.example>", To: "ben@gmail.example", Cc: "ada@ours.io" }, "Salut Ben,\n\nTu as un rendez-vous booké lundi 7 décembre à 18 h 30 avec Jane Doe.\n\nSon adresse\njane@acme.example\n"),
		i1: mail({ From: "Benjamin Second <ben@gmail.example>", To: "ada@ours.io, jane@acme.example" }, "7 free leads with Ben"),
		n2: mail({ From: "Booker <booker@vendor.example>", To: "ada@ours.io" }, "Salut Ada,\n\nTu as un rendez-vous.\n\nSon adresse\nsam@acme.example\n"),
	};
	gmail.api = async p => mails[/\/messages\/(\w+)/.exec(p)[1]];
	crm.ask = async () => null; // the book holds none of them yet: the line goes by the address read in the notice
	const at = "2026-12-07T09:20:00.000Z";
	const event = (id, subject) => ({ externalId: `gmail:${id}`, gmailId: id, at, out: false, subject });
	const conversations = [
		{ handles: [{ kind: "email", value: "booker@vendor.example" }], events: [event("n1", "RDV avec Jane Doe (acme.example), lundi 7 décembre à 18 h 30"), event("n2", "RDV avec Sam Roe, mardi 8 décembre à 9 h")] },
		{ handles: [{ kind: "email", value: "ben@gmail.example" }], events: [event("i1", "Invitation: 7 free leads with Ben from Ours, 15min meeting betw... - lun. 7 déc. 2026 6:30pm - 7pm (UTC+1) (ada@ours.io)")] },
	];
	const got = await meetings(conversations, "ada@ours.io", 0, new Set());
	const lines = Object.fromEntries(got.map(c => [c.handles[0].value, c.events.filter(e => !e.skip)]));
	assert.deepEqual(lines["jane@acme.example"].map(e => [e.externalId, e.channel, e.outcome, e.owner, e.note]),
		[["meeting:jane@acme.example:2026-12-07T18:30", "meeting", "booked", "ben", "Booked: 2026-12-07 18:30 Europe/Paris with Ben; read in the booking notice from booker@vendor.example in ada@ours.io"]], "the notice and the invitation are one meeting, Ben's");
	assert.equal(lines["sam@acme.example"][0].owner, undefined, "this member's own meeting is signed by whoever holds the connection");
	assert.ok(conversations.every(c => c.events.length === 0), "a notice is never a mail line");
});

test("a thread of the followed member's campaign mailbox is his, a thread of this member's is not", async () => {
	const item = (id, eaccount, lead, type) => ({ id, eaccount, lead, ue_type: type, timestamp_email: "2026-12-07T10:00:00.000Z", subject: "Re: hello", content_preview: "Whoops missed our call" });
	const real = global.fetch;
	global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ items: [item("e1", "ben.b@oursmail.io", "mo@acme.example", 2), item("e2", "ben.b@oursmail.io", "mo@acme.example", 1), item("e3", "ada@oursmail.io", "zed@acme.example", 2), item("e4", "x@other.io", "no@acme.example", 2)] }) });
	try {
		const got = await campaignsSince(Date.parse("2026-12-06T00:00:00Z"));
		assert.deepEqual(got.map(c => [c.handles[0].value, c.events.map(e => [e.externalId, e.out, e.owner])]),
			[["mo@acme.example", [["instantly:e1", false, "ben"], ["instantly:e2", true, "ben"]]], ["zed@acme.example", [["instantly:e3", false, undefined]]]]);
	} finally { global.fetch = real; }
});

test("a WhatsApp line says who wrote, where, and the first words said, never the whole text", () => {
	const long = "Salut Ada, est-ce que ton API peut envoyer des messages depuis mon appli à moi sans passer par la tienne";
	assert.equal(whatsappGist({ out: false, text: long }), 'They wrote: "Salut Ada, est-ce que ton API peut envoyer des messages depuis mon…"');
	assert.equal(whatsappGist({ out: true, text: "Oui, je te montre demain" }), 'The founder wrote: "Oui, je te montre demain"');
	assert.equal(whatsappGist({ out: true, text: "[group Acme x Ours, teammate] On regarde" }), 'A teammate wrote in the group Acme x Ours: "On regarde"');
	assert.equal(whatsappGist({ out: false, text: "[voice note] Je te rappelle ce soir" }), 'They wrote, a voice note: "Je te rappelle ce soir"');
	assert.equal(whatsappGist({ out: false, text: "[voice note, not transcribed]" }), "They wrote, a voice note");
	assert.equal(whatsappGist({ out: false, text: "[image IMG_1.jpg]" }), "They wrote, an image");
	assert.equal(whatsappGist({ out: false, text: "" }), "They wrote");
});

test("a mail line says its subject and the first words written, ours or theirs, without the history quoted under them", () => {
	assert.equal(gist("gmail", { out: true, subject: "Re: your trial", preview: "Hello Ada,\n\nYour trial ends on Friday and nothing is charged before you say so.\n\nOn Mon, 3 Mar 2025 at 10:00, Ada <ada@acme.example> wrote:\n> When does it end?" }), 'Subject "Re: your trial": "Hello Ada, Your trial ends on Friday and nothing is charged before…"');
	assert.equal(gist("campaigns", { out: false, subject: "Re: the guide", mailbox: "max@ours.example", preview: "Let's do Tuesday On Sat, 1 Mar 2025 at 11:20 PM Max wrote: bet you did not" }), 'Subject "Re: the guide": "Let\'s do Tuesday"; mailbox max@ours.example');
	assert.equal(gist("gmail", { out: true, subject: "Re: your trial" }), 'Subject "Re: your trial"');
});
