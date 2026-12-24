// THE SCHEMA, as numbered steps applied once each, in order (`pool.ts`, `migrate`). A step is never edited after it ran
// somewhere: a change is a new step.
//
//   workspace, member      a team and the people who work its book (a founder is a member; two founders, two members)
//   api_key                a member's personal key (acts as them: tools, views, screens) or a workspace's read key
//                          (views only: what a customer's own admin holds). Only its SHA-256 is kept.
//   oauth_*                the MCP connector's OAuth 2.1 (clients that registered themselves, one-use codes, tokens)
//   secret                 a workspace's tokens for its sources and channels, encrypted (AES-256-GCM, `secrets.ts`)
//   asset                  a workspace's own small files (the members' photos, and a person's own under `people/<random>`)
//   record … list_row      THE BOOK, one per workspace: every row carries `workspace_id`, every key starts with it
//
// Instants are ISO 8601 text in UTC (`2026-12-03T10:00:00.000Z`), compared as text in the C collation: the same order
// in SQL and in the rules, to the millisecond, with no zone to get wrong. Outside JSON is `json`, kept as written.
//
// THE SQL DOOR (`Store.query`): the assistant's own SELECT runs on another connection, as the role `book_reader`,
// which holds SELECT on the book tables and nothing else. Row-level security shows it the rows of ONE workspace:
// the one named by the setting `book.scope`, which is the workspace id and a hash of it with a secret only the
// table owner reads (`door`). A statement may change the setting; it cannot sign another workspace's id.
export const READER = "book_reader";
export const BOOK_TABLES = ["person", "alias", "record", "signal", "touch", "brief", "fact", "sync", "contact", "call", "history", "list", "list_row", "persona"] as const;
const readable = (t: string) => `ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY; CREATE POLICY one_workspace ON ${t} FOR SELECT TO ${READER} USING (workspace_id = book_scope()); GRANT SELECT ON ${t} TO ${READER};`;

const T = `TEXT COLLATE "C"`;

export const STEPS: string[] = [
  `
CREATE TABLE workspace (id ${T} PRIMARY KEY, slug ${T} NOT NULL UNIQUE, name TEXT NOT NULL, config JSON NOT NULL, created_at ${T} NOT NULL);
CREATE TABLE member (workspace_id ${T} NOT NULL REFERENCES workspace(id), key ${T} NOT NULL, name TEXT NOT NULL, emails TEXT[] NOT NULL DEFAULT '{}', avatar TEXT, position INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (workspace_id, key));
CREATE INDEX member_emails ON member USING gin (emails);
CREATE TABLE api_key (hash ${T} PRIMARY KEY, workspace_id ${T} NOT NULL REFERENCES workspace(id), member ${T}, label TEXT NOT NULL, hint TEXT NOT NULL, created_at ${T} NOT NULL, revoked_at ${T});
CREATE TABLE secret (workspace_id ${T} NOT NULL REFERENCES workspace(id), name ${T} NOT NULL, cipher TEXT NOT NULL, PRIMARY KEY (workspace_id, name));
CREATE TABLE asset (workspace_id ${T} NOT NULL REFERENCES workspace(id), path ${T} NOT NULL, type TEXT NOT NULL, bytes BYTEA NOT NULL, PRIMARY KEY (workspace_id, path));
CREATE TABLE oauth_client (id ${T} PRIMARY KEY, name TEXT NOT NULL, redirect_uris TEXT[] NOT NULL, secret_hash TEXT, created_at ${T} NOT NULL);
CREATE TABLE oauth_code (hash ${T} PRIMARY KEY, client_id ${T} NOT NULL, workspace_id ${T} NOT NULL, member ${T} NOT NULL, redirect_uri TEXT NOT NULL, code_challenge TEXT NOT NULL, resource TEXT, expires_at ${T} NOT NULL, used_at ${T}, created_at ${T} NOT NULL);
CREATE TABLE oauth_token (hash ${T} PRIMARY KEY, kind TEXT NOT NULL, client_id ${T} NOT NULL, workspace_id ${T} NOT NULL, member ${T} NOT NULL, resource TEXT, expires_at ${T} NOT NULL, revoked_at ${T}, created_at ${T} NOT NULL);
CREATE INDEX oauth_token_grant ON oauth_token(client_id, workspace_id, member);
CREATE TABLE door (secret TEXT NOT NULL);
INSERT INTO door VALUES (md5(random()::text) || md5(random()::text) || md5(clock_timestamp()::text));

CREATE TABLE meta (workspace_id ${T} NOT NULL, key ${T} NOT NULL, value TEXT NOT NULL, PRIMARY KEY (workspace_id, key));
CREATE TABLE person (workspace_id ${T} NOT NULL, id ${T} NOT NULL, created_at ${T} NOT NULL, PRIMARY KEY (workspace_id, id));
CREATE TABLE alias (workspace_id ${T} NOT NULL, alias ${T} NOT NULL, person ${T} NOT NULL, PRIMARY KEY (workspace_id, alias));
CREATE TABLE record (
  seq BIGSERIAL NOT NULL, workspace_id ${T} NOT NULL, source ${T} NOT NULL, source_id ${T} NOT NULL, person ${T} NOT NULL, kind TEXT NOT NULL, email ${T}, linkedin ${T},
  account_ref ${T}, data JSON NOT NULL, hash TEXT, first_seen_at ${T} NOT NULL, updated_at ${T} NOT NULL, read_at ${T} NOT NULL,
  PRIMARY KEY (workspace_id, source, source_id));
CREATE INDEX record_person ON record(workspace_id, person);
CREATE INDEX record_email ON record(workspace_id, email);
CREATE INDEX record_linkedin ON record(workspace_id, linkedin);
CREATE TABLE signal (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, person ${T} NOT NULL, kind TEXT NOT NULL, source ${T} NOT NULL, at ${T} NOT NULL,
  count INTEGER, detail TEXT, external_id ${T} NOT NULL, actor TEXT NOT NULL, logged_at ${T} NOT NULL, UNIQUE (workspace_id, source, external_id));
CREATE INDEX signal_person ON signal(workspace_id, person, at);
CREATE TABLE touch (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, key ${T} NOT NULL, person ${T} NOT NULL, play TEXT NOT NULL, channel TEXT NOT NULL,
  outcome TEXT NOT NULL, note TEXT, owner TEXT NOT NULL, actor TEXT NOT NULL, by TEXT NOT NULL, at ${T} NOT NULL, written_at ${T},
  external_id ${T}, supersedes BIGINT, removed INTEGER NOT NULL DEFAULT 0, logged_at ${T} NOT NULL, UNIQUE (workspace_id, key));
CREATE INDEX touch_person ON touch(workspace_id, person, at);
CREATE INDEX touch_supersedes ON touch(supersedes) WHERE supersedes IS NOT NULL;
CREATE TABLE brief (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, person ${T} NOT NULL, blocks JSON NOT NULL, actor TEXT NOT NULL, by TEXT NOT NULL,
  model TEXT, at ${T} NOT NULL);
CREATE INDEX brief_person ON brief(workspace_id, person, seq);
CREATE TABLE fact (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, person ${T} NOT NULL, field TEXT NOT NULL, value TEXT, source TEXT, actor TEXT NOT NULL,
  by TEXT NOT NULL, at ${T} NOT NULL);
CREATE INDEX fact_person ON fact(workspace_id, person, seq);
CREATE TABLE episode (workspace_id ${T} NOT NULL, id ${T} NOT NULL, person ${T} NOT NULL, family TEXT NOT NULL, held INTEGER NOT NULL, scored INTEGER NOT NULL,
  started_at ${T} NOT NULL, drawn_at ${T} NOT NULL, closed_at ${T}, state_at_close TEXT, PRIMARY KEY (workspace_id, id));
CREATE INDEX episode_person ON episode(workspace_id, person);
CREATE TABLE sync (seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, source ${T} NOT NULL, at ${T} NOT NULL, people INTEGER, ms INTEGER, error TEXT);
CREATE INDEX sync_source ON sync(workspace_id, source, seq);
CREATE TABLE visit (workspace_id ${T} NOT NULL, actor ${T} NOT NULL, at ${T} NOT NULL, PRIMARY KEY (workspace_id, actor));

CREATE FUNCTION book_scope() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
  SELECT CASE WHEN encode(sha256(convert_to((SELECT secret FROM door) || ':' || split_part(s, '.', 1), 'UTF8')), 'hex') = split_part(s, '.', 2) THEN split_part(s, '.', 1) END
  FROM (SELECT current_setting('book.scope', true) AS s) x
$$;
DO $$ BEGIN CREATE ROLE ${READER} LOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER ROLE ${READER} SET statement_timeout = '5s';
ALTER ROLE ${READER} SET default_transaction_read_only = on;
REVOKE ALL ON door FROM PUBLIC;
${["person", "alias", "record", "signal", "touch", "brief", "fact", "episode", "sync"].map(readable).join("\n")}
`,
  // A phone number is a third way to know two records are one person (E.164, `+` and digits).
  `
ALTER TABLE record ADD COLUMN phone ${T};
CREATE INDEX record_phone ON record(workspace_id, phone) WHERE phone IS NOT NULL;
UPDATE record SET phone = '+' || regexp_replace(coalesce(data->'extra'->>'phone', data->>'phone'), '\\D', '', 'g')
  WHERE coalesce(data->'extra'->>'phone', data->>'phone') ~ '^\\s*\\+[\\d .()-]{8,22}$' AND length(regexp_replace(coalesce(data->'extra'->>'phone', data->>'phone'), '\\D', '', 'g')) BETWEEN 8 AND 15;
`,
  // Settings: who runs the workspace (`owner`: its team, caps, name and time zone), when a member's assistant last
  // called /mcp, when a key was last used. The owner of a workspace that has none is its `actor`, else its first member.
  `
ALTER TABLE member ADD COLUMN role TEXT NOT NULL DEFAULT 'member';
ALTER TABLE member ADD COLUMN mcp_at ${T};
ALTER TABLE api_key ADD COLUMN used_at ${T};
UPDATE member m SET role = 'owner' FROM workspace w WHERE w.id = m.workspace_id
  AND m.key = coalesce((SELECT x.key FROM member x WHERE x.workspace_id = w.id AND x.key = w.config->>'actor'), (SELECT x.key FROM member x WHERE x.workspace_id = w.id ORDER BY x.position, x.key LIMIT 1));
`,
  // A way to reach somebody as a source saw it (`book/contacts.ts`): a phone, an email, a LinkedIn profile, a site, with
  // where it was seen (`source`, the message or event `external_id`, `seen_at`) and how sure the match is. Append-only
  // like the ledger; a founder's verdict is a new row. It never merges two people: that stays `fact` phone or an email.
  `
CREATE TABLE contact (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, key ${T} NOT NULL, person ${T} NOT NULL, kind TEXT NOT NULL, value ${T} NOT NULL, source ${T} NOT NULL,
  external_id ${T} NOT NULL, confidence TEXT NOT NULL, detail TEXT, seen_at ${T} NOT NULL, actor TEXT NOT NULL, by TEXT NOT NULL, logged_at ${T} NOT NULL, UNIQUE (workspace_id, key));
CREATE INDEX contact_person ON contact(workspace_id, person);
CREATE INDEX contact_value ON contact(workspace_id, kind, value);
${readable("contact")}
`,
  // A recorded call as its recorder gave it (`book/calls.ts`): when, how long, the title, the summary, the transcript,
  // the recording's address and who took part. The evidence behind the `call` line whose `external_id` it shares; a
  // call no line names yet is one to match. Kept as given, never changed.
  `
CREATE TABLE call (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, source ${T} NOT NULL, external_id ${T} NOT NULL, at ${T} NOT NULL, duration_s INTEGER,
  answered INTEGER NOT NULL, title TEXT, summary TEXT, transcript TEXT, recording TEXT, participants JSON NOT NULL, logged_at ${T} NOT NULL,
  UNIQUE (workspace_id, external_id));
CREATE INDEX call_at ON call(workspace_id, at);
${readable("call")}
`,
  // How far one person's conversation on one account of a channel (a WhatsApp number, a mailbox) was read: the last
  // message read (`checkpoint`, that message's external id); its summary and register were dropped below. A row
  // per checkpoint: read again with no new message, it is the same row; a new message read gives a new row, the newest
  // stands. A channel may hold several accounts (`account`: `gmail:<address>`, `whatsapp:<number>`).
  `
CREATE TABLE history (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, person ${T} NOT NULL, channel ${T} NOT NULL, account ${T} NOT NULL, checkpoint ${T} NOT NULL, through ${T} NOT NULL,
  since ${T}, messages INTEGER NOT NULL, summary TEXT NOT NULL, register TEXT NOT NULL, model TEXT, actor TEXT NOT NULL, by TEXT NOT NULL, logged_at ${T} NOT NULL,
  UNIQUE (workspace_id, person, account, checkpoint));
CREATE INDEX history_person ON history(workspace_id, person, account, seq);
${readable("history")}
`,
  // A founder's cards of one day, as his assistant prepared them (`next.cjs --due`), and what he pressed on his phone
  // (`/today`): `action` (go, edit, sent, not_sent, done, answer, skip) with what he typed (`said`), then the moment his
  // assistant carried it out (`picked_at`) and how (`outcome`). A queue, not the ledger: what was done is the `touch`
  // the assistant logs. A push replaces the day's cards nothing was pressed on; a pressed card is kept as it was.
  // `kind` info: a read-only line of the day (`why`), nothing to press.
  `
CREATE TABLE card (
  workspace_id ${T} NOT NULL, owner ${T} NOT NULL, day ${T} NOT NULL, person ${T} NOT NULL, n INTEGER NOT NULL, who TEXT NOT NULL, kind TEXT NOT NULL,
  why TEXT, text TEXT, reach TEXT, options JSON, doubts TEXT, pushed_at ${T} NOT NULL,
  action TEXT, said TEXT, acted_at ${T}, picked_at ${T}, outcome TEXT,
  PRIMARY KEY (workspace_id, owner, day, person));
CREATE INDEX card_acted ON card(workspace_id) WHERE action IS NOT NULL AND picked_at IS NULL;
`,
  // `history` keeps the checkpoint alone: what was said is read raw at use (the brief), never from a stored summary.
  `
ALTER TABLE history DROP COLUMN summary, DROP COLUMN register, DROP COLUMN model;
`,
  // The holdout of the prepared card (the kit's `next.cjs --due`): one row a person a month, the arm their assistant drew
  // when they first came due that month (`card`: their card is prepared; `withheld`: no card is prepared, a founder may
  // still act on his own), by a hash of their key and the month. Drawn once, never changed. Not the `episode` holdout,
  // which nobody contacts at all. `/results` reads it beside the lines: who answered within 14 days, who booked within 21.
  `
CREATE TABLE arm (
  workspace_id ${T} NOT NULL, person ${T} NOT NULL, month ${T} NOT NULL, arm TEXT NOT NULL, owner ${T} NOT NULL, day ${T} NOT NULL, drawn_at ${T} NOT NULL,
  PRIMARY KEY (workspace_id, person, month));
${readable("arm")}
`,
  // The next action left the product (7 Dec 2026): the day's cards, `/today`, `/results` and the card's holdout are the
  // founder's own assistant's, on his machine (the kit keeps its arms in its state folder). The book keeps people, ids,
  // lines and signals; `next` stays a line the assistant writes. A workspace's rows were backed up before this step ran.
  `
DROP TABLE card;
DROP TABLE arm;
`,
  // ANY CHANNEL (`core/book/any.ts`): a workspace's generic doors, `POST /in/<workspace>/any/<channel>`. `channel` is a
  // door with its mapping (JSON paths into the vendor's payload: who, when, what); none yet: what arrives waits.
  // `inbox` is what arrived, one row an event (`external_id`: the same event twice is one row) and what became of it:
  // `landed` on `person`, `stranger` (nobody holds its keys: to confirm), `unmapped`, `skipped`. `mapped` is what the
  // mapping read (ids, name, moment, the line; never the message). `payload` is the body as sent, kept for a channel's
  // newest few only. Neither is a book table: the assistant's SELECT does not reach them.
  `
CREATE TABLE channel (workspace_id ${T} NOT NULL, name ${T} NOT NULL, preset TEXT, mapping JSON, created_by TEXT NOT NULL, created_at ${T} NOT NULL, updated_at ${T} NOT NULL, PRIMARY KEY (workspace_id, name));
CREATE TABLE inbox (
  seq BIGSERIAL PRIMARY KEY, workspace_id ${T} NOT NULL, channel ${T} NOT NULL, external_id ${T} NOT NULL, received_at ${T} NOT NULL, status TEXT NOT NULL,
  person ${T}, mapped JSON, payload TEXT, UNIQUE (workspace_id, channel, external_id));
CREATE INDEX inbox_channel ON inbox(workspace_id, channel, seq);
CREATE INDEX inbox_waiting ON inbox(workspace_id, status) WHERE status IN ('stranger','unmapped');
`,
  // THE EMAIL LINK (`core/http/login.ts`): a sign-in by a link mailed to the address, one use, fifteen minutes. Only the
  // SHA-256 of the link's token is kept, with the address it proves and where the browser goes once signed in.
  `
CREATE TABLE login_link (hash ${T} PRIMARY KEY, email TEXT NOT NULL, next TEXT NOT NULL, expires_at ${T} NOT NULL, used_at ${T}, created_at ${T} NOT NULL);
`,
  // A PAYMENT'S MONEY (8 Dec): a signal of any kind may carry an amount in its currency's main unit and the currency's
  // code, so "who paid this week" is read from what was logged or pushed, with no billing source connected.
  `
ALTER TABLE signal ADD COLUMN amount NUMERIC, ADD COLUMN currency TEXT;
`,
  // A WORKSPACE'S OLD SHORT NAMES (9 Dec): a short name changed in Settings keeps answering, so a tool's webhook
  // (`/in/<old>/…`), an invitation link or a saved photo address still reaches the workspace. A short name is held by
  // one workspace, as its own or as an old one; deleting the workspace frees both.
  `
CREATE TABLE workspace_alias (slug ${T} PRIMARY KEY, workspace_id ${T} NOT NULL, created_at ${T} NOT NULL);
CREATE INDEX workspace_alias_workspace ON workspace_alias(workspace_id);
`,
  // THE SERVER HOLDOUT'S REMAINS (9 Dec): its engine left the code (docs/cleanup-2026-12-08.md); `episode` had no
  // writer and no reader (none of its rows was ever held), nor the two `meta` rows it kept per workspace, nor the
  // `holdout` section of a workspace's settings.
  `
DROP TABLE episode;
DELETE FROM meta WHERE key IN ('holdout_salt', 'installed_at');
UPDATE workspace SET config = (config::jsonb - 'holdout')::json WHERE config::jsonb -> 'holdout' IS NOT NULL;
`,
  // THE BOOKS' REVISION (9 Dec): every statement that writes a book table moves one number (`Store.revision`), from a
  // trigger, so no writer can forget it: a book read once is read again only when something was written since.
  `
CREATE SEQUENCE book_rev;
CREATE FUNCTION book_changed() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM nextval('book_rev'); RETURN NULL; END $$;
${["person", "alias", "record", "signal", "touch", "brief", "fact", "sync", "contact", "call", "history"].map((t) => `CREATE TRIGGER book_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON ${t} FOR EACH STATEMENT EXECUTE FUNCTION book_changed();`).join("\n")}
`,
  // WHAT WAS READ WITHOUT AN INDEX (9 Dec): a new person's full name was looked for in every record of the workspace
  // (`Store.twinOf`: once a person written, so a file of 2,000 people read 2,000 times 2,000 records); the name as it
  // is compared there (lower case, the usual Latin accents dropped) is now an index. And Settings listed a member's keys
  // and connected assistants by reading every workspace's (`api_key` had its hash alone, `oauth_token` its client first).
  `
CREATE INDEX record_name ON record(workspace_id, lower(translate(coalesce(data->'identity'->>'name', data->>'name'), 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ', 'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY')));
CREATE INDEX api_key_member ON api_key(workspace_id, member);
CREATE INDEX oauth_token_member ON oauth_token(workspace_id, member);
`,
  // LISTS (22 Dec): who may be written to, or is in a campaign, held beside the book and never in it. A `list` is a list
  // of the user's or a campaign of an outside tool with its steps; a `list_row` is one human on it, where they are in it
  // (`state`) and, once the book holds them, their `person`. The book reads every person at once; it never reads these.
  `
CREATE TABLE list (workspace_id ${T} NOT NULL, id ${T} NOT NULL, name TEXT NOT NULL, source ${T} NOT NULL, status TEXT, steps JSON, created_at ${T} NOT NULL, updated_at ${T} NOT NULL, PRIMARY KEY (workspace_id, id));
CREATE TABLE list_row (workspace_id ${T} NOT NULL, list ${T} NOT NULL, id ${T} NOT NULL, email ${T}, linkedin ${T}, name TEXT, role TEXT, company TEXT, country TEXT, persona TEXT, person ${T}, state ${T} NOT NULL, step INTEGER, first_at ${T}, last_at ${T}, mailbox TEXT, data JSONB NOT NULL, added_at ${T} NOT NULL, updated_at ${T} NOT NULL, PRIMARY KEY (workspace_id, list, id));
CREATE INDEX list_row_email ON list_row(workspace_id, email);
CREATE INDEX list_row_person ON list_row(workspace_id, person);
CREATE INDEX list_row_linkedin ON list_row(workspace_id, linkedin) WHERE person IS NULL;
${readable("list")}
${readable("list_row")}
CREATE TRIGGER book_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON list FOR EACH STATEMENT EXECUTE FUNCTION book_changed();
CREATE TRIGGER book_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON list_row FOR EACH STATEMENT EXECUTE FUNCTION book_changed();
`,
  // CONTRACT (22 Dec): a line was written at each question asked, and nothing read them. The code before this step stopped.
  `
DROP TABLE visit;
`,
  // PERSONAS (22 Dec): the card of one kind of person lists are written to (`core/book/persona.ts`), `list_row.persona`
  // naming it. Written whole, signed; never a person of the book.
  `
CREATE TABLE persona (workspace_id ${T} NOT NULL, id ${T} NOT NULL, name TEXT NOT NULL, data JSONB NOT NULL, updated_at ${T} NOT NULL, updated_by TEXT NOT NULL, PRIMARY KEY (workspace_id, id));
${readable("persona")}
CREATE TRIGGER book_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON persona FOR EACH STATEMENT EXECUTE FUNCTION book_changed();
`,
  // PERSONAL IS PRIVATE, AND A MEMBER CAN LEAVE (24 Dec). What a member said is personal left the story, but its rows
  // stayed readable by every teammate (`SELECT note FROM touch`). WHO MAY READ A ROW is now decided here, for both doors:
  // the reader's policies (the assistant's SELECT) and the app's own queries (`Store`) call the same `book_sees_*`.
  //   - what a mark covers that was written before it was lifted stays hidden from the others, for good ("taken out
  //     stays out"); taking it back shows nobody anything older;
  //   - the member whose line it is (or who wrote it) keeps reading it; what arrived on a covered conversation after the
  //     mark (a connector's line, filed under a default member) is for whoever set the mark, or what was typed by hand;
  //   - a brief and a merge's note quote everybody's lines: under a mark, only whoever set it and wrote it reads them;
  //   - a support line is never hidden.
  // Nothing is rewritten: rows written before this step are judged by the same rule. A column added (no default), two
  // small indexes, functions and policies: brief locks, given up after `lock_timeout` rather than queueing the writers.
  `
SET LOCAL lock_timeout = '5s';
ALTER TABLE member ADD COLUMN removed_at ${T};
CREATE INDEX fact_personal ON fact(workspace_id, person) WHERE field = 'personal';
CREATE INDEX touch_external ON touch(workspace_id, external_id) WHERE external_id IS NOT NULL;

CREATE FUNCTION book_viewer() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
  SELECT CASE WHEN encode(sha256(convert_to((SELECT secret FROM door) || ':' || book_scope() || ':' || left(s, -65), 'UTF8')), 'hex') = right(s, 64) THEN left(s, -65) END
  FROM (SELECT current_setting('book.viewer', true) AS s) x WHERE length(s) > 65
$$;

-- The marks of a workspace, each with the moment it stopped standing (NULL: it stands). The reader is told its own only.
CREATE FUNCTION book_marks(w text) RETURNS TABLE (person text, channels text[], actor text, at text, until text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
  SELECT f.person::text, string_to_array(coalesce(f.value, ''), ' '), f.actor, f.at::text, lead(f.at::text) OVER (PARTITION BY f.person ORDER BY f.seq)
  FROM fact f WHERE f.workspace_id = w COLLATE "C" AND f.field = 'personal' AND (session_user <> '${READER}' OR w = book_scope())
$$;
-- A channel as a source or a reader names it, as the story's lines do. NULL asks of any channel.
CREATE FUNCTION book_covers(channels text[], ch text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT cardinality(channels) > 0 AND (ch IS NULL OR 'all' = ANY(channels) OR (CASE ch WHEN 'gmail' THEN 'email' WHEN 'campaigns' THEN 'email' WHEN 'instantly' THEN 'email' WHEN 'calls' THEN 'call' WHEN 'calendar' THEN 'meeting' WHEN 'bereach' THEN 'linkedin' ELSE ch END) = ANY(channels))
$$;
-- Under a mark: what was written before it was lifted (\`written\` NULL: under a mark that stands).
CREATE FUNCTION book_hidden(w text, p text, ch text, written text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM book_marks(w) m WHERE m.person = p COLLATE "C" AND book_covers(m.channels, ch) AND (m.until IS NULL OR written COLLATE "C" < m.until))
$$;
CREATE FUNCTION book_marker(w text, p text, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM book_marks(w) m WHERE m.person = p COLLATE "C" AND m.actor = v COLLATE "C" AND cardinality(m.channels) > 0)
$$;
-- Whether a member reads a row of their own under a mark: whoever set one reads all of theirs; the others what was
-- written before it, or typed by hand.
CREATE FUNCTION book_own(w text, p text, ch text, v text, by_hand boolean, written text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT by_hand OR book_marker(w, p, v) OR NOT EXISTS (SELECT 1 FROM book_marks(w) m WHERE m.person = p COLLATE "C" AND book_covers(m.channels, ch) AND written COLLATE "C" > m.at AND (m.until IS NULL OR written COLLATE "C" < m.until))
$$;

CREATE FUNCTION book_sees_touch(t touch, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN t.play = 'support' THEN true
    WHEN t.play = 'merge' THEN NOT book_hidden(t.workspace_id, t.person, NULL, t.logged_at) OR coalesce(v = t.actor AND book_marker(t.workspace_id, t.person, v), false)
    ELSE NOT book_hidden(t.workspace_id, t.person, t.channel, t.logged_at)
      OR (coalesce(v = t.owner OR (v = t.actor AND t.removed = 0 AND t.supersedes IS NULL), false) AND book_own(t.workspace_id, t.person, t.channel, v, t.by = 'human', t.logged_at))
  END
$$;
CREATE FUNCTION book_sees_brief(b brief, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT EXISTS (SELECT 1 FROM book_marks(b.workspace_id) m WHERE m.person = b.person AND cardinality(m.channels) > 0 AND (b.at <= m.at COLLATE "C" OR ('all' = ANY(m.channels) AND (m.until IS NULL OR b.at < m.until COLLATE "C"))))
    OR coalesce(v = b.actor AND book_marker(b.workspace_id, b.person, v), false)
$$;
CREATE FUNCTION book_sees_signal(s signal, v text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
  SELECT NOT (book_hidden(s.workspace_id, s.person, s.source, s.logged_at)
      OR EXISTS (SELECT 1 FROM touch t WHERE t.workspace_id = s.workspace_id AND t.external_id = s.external_id AND t.person = s.person AND NOT book_sees_touch(t, v)))
    OR (coalesce(v = s.actor, false) AND book_own(s.workspace_id, s.person, s.source, v, false, s.logged_at))
$$;
CREATE FUNCTION book_sees_contact(c contact, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT book_hidden(c.workspace_id, c.person, c.source, c.logged_at) OR (coalesce(v = c.actor, false) AND book_own(c.workspace_id, c.person, c.source, v, c.by = 'human', c.logged_at))
$$;
CREATE FUNCTION book_sees_history(h history, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT book_hidden(h.workspace_id, h.person, h.channel, h.logged_at) OR (coalesce(v = h.actor, false) AND book_own(h.workspace_id, h.person, h.channel, v, false, h.logged_at))
$$;
-- The deal a fact describes may be read from the conversation; who somebody is stays.
CREATE FUNCTION book_sees_fact(f fact, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT (f.field IN ('quote', 'stance', 'decider') OR starts_with(f.field, 'offer:')) OR NOT book_hidden(f.workspace_id, f.person, 'all', f.at) OR coalesce(book_marker(f.workspace_id, f.person, v), false)
$$;
-- A recorded call: by the lines it stands behind, and by who took part.
CREATE FUNCTION book_sees_call(c "call", v text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
  SELECT NOT EXISTS (SELECT 1 FROM touch t WHERE t.workspace_id = c.workspace_id AND t.external_id = c.external_id AND NOT book_sees_touch(t, v))
    AND (EXISTS (SELECT 1 FROM touch t WHERE t.workspace_id = c.workspace_id AND t.external_id = c.external_id AND t.owner = v COLLATE "C")
      OR NOT EXISTS (SELECT 1 FROM book_marks(c.workspace_id) m JOIN record r ON r.workspace_id = c.workspace_id AND r.person = m.person COLLATE "C" CROSS JOIN LATERAL json_array_elements(c.participants) p
        WHERE m.actor IS DISTINCT FROM v AND (book_covers(m.channels, 'call') OR book_covers(m.channels, 'meeting')) AND (m.until IS NULL OR c.logged_at < m.until COLLATE "C")
          AND (lower(p->>'email') = r.email COLLATE "C" OR regexp_replace(p->>'phone', '\\D', '', 'g') = ltrim(r.phone, '+') COLLATE "C")))
$$;
-- A row of a campaign carries what was written to them and what they answered: under a mark that stands on mail or LinkedIn.
CREATE FUNCTION book_sees_list_row(l list_row, v text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
  SELECT NOT EXISTS (SELECT 1 FROM book_marks(l.workspace_id) m WHERE m.until IS NULL AND m.actor IS DISTINCT FROM v AND (book_covers(m.channels, 'email') OR book_covers(m.channels, 'linkedin'))
    AND (m.person = l.person COLLATE "C" OR EXISTS (SELECT 1 FROM record r WHERE r.workspace_id = l.workspace_id AND r.person = m.person COLLATE "C" AND (r.email = l.email OR r.linkedin = l.linkedin))))
$$;
-- What a channel received about them (never readable by the reader): the body as sent and what was read in it.
CREATE FUNCTION book_sees_inbox(i inbox, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT EXISTS (SELECT 1 FROM book_marks(i.workspace_id) m WHERE m.actor IS DISTINCT FROM v AND (m.person = i.person COLLATE "C" OR coalesce(i.mapped::jsonb->'candidates' ? m.person, false))
    AND book_covers(m.channels, i.mapped::jsonb->'line'->>'channel') AND (m.until IS NULL OR i.received_at < m.until COLLATE "C"))
$$;

${["touch", "brief", "signal", "contact", "history", "fact"].map((t) => `ALTER POLICY one_workspace ON ${t} USING (workspace_id = book_scope() AND (person NOT IN (SELECT m.person COLLATE "C" FROM book_marks(book_scope()) m) OR book_sees_${t}(${t}, book_viewer())));`).join("\n")}
${["call", "list_row"].map((t) => `ALTER POLICY one_workspace ON ${t} USING (workspace_id = book_scope() AND (NOT EXISTS (SELECT 1 FROM book_marks(book_scope())) OR book_sees_${t}(${t === "call" ? `"call"` : t}, book_viewer())));`).join("\n")}
`,
  // EACH MARK IS ITS AUTHOR'S (26 Dec). A mark is now what one member holds on one person: their newest row, not the
  // newest row of anybody. What stands is the union, so nobody's word ends another's, whether by `all`, by a merge or
  // by the order things were said. Rows written before are read the same way, so a mark a teammate had lifted or a
  // merge had signed again stands again. And holding a mark opens nothing that another member's mark closes.
  `
CREATE OR REPLACE FUNCTION book_marks(w text) RETURNS TABLE (person text, channels text[], actor text, at text, until text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
  SELECT f.person::text, string_to_array(coalesce(f.value, ''), ' '), f.actor, f.at::text, lead(f.at::text) OVER (PARTITION BY f.person, f.actor ORDER BY f.seq)
  FROM fact f WHERE f.workspace_id = w COLLATE "C" AND f.field = 'personal' AND (session_user <> '${READER}' OR w = book_scope())
$$;
-- Whether a member other than \`v\` holds a mark on them that covers \`ch\` (NULL: any mark).
CREATE FUNCTION book_others(w text, p text, ch text, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM book_marks(w) m WHERE m.person = p COLLATE "C" AND m.actor IS DISTINCT FROM v AND book_covers(m.channels, ch))
$$;
CREATE OR REPLACE FUNCTION book_own(w text, p text, ch text, v text, by_hand boolean, written text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT by_hand OR NOT EXISTS (SELECT 1 FROM book_marks(w) m WHERE m.person = p COLLATE "C" AND m.actor IS DISTINCT FROM v AND book_covers(m.channels, ch) AND written COLLATE "C" > m.at AND (m.until IS NULL OR written COLLATE "C" < m.until))
$$;
CREATE OR REPLACE FUNCTION book_sees_touch(t touch, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN t.play = 'support' THEN true
    WHEN t.play = 'merge' THEN NOT book_hidden(t.workspace_id, t.person, NULL, t.logged_at) OR coalesce(v = t.actor AND book_marker(t.workspace_id, t.person, v) AND NOT book_others(t.workspace_id, t.person, NULL, v), false)
    ELSE NOT book_hidden(t.workspace_id, t.person, t.channel, t.logged_at)
      OR (coalesce(v = t.owner OR (v = t.actor AND t.removed = 0 AND t.supersedes IS NULL), false) AND book_own(t.workspace_id, t.person, t.channel, v, t.by = 'human', t.logged_at))
  END
$$;
CREATE OR REPLACE FUNCTION book_sees_brief(b brief, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT EXISTS (SELECT 1 FROM book_marks(b.workspace_id) m WHERE m.person = b.person AND cardinality(m.channels) > 0 AND (b.at <= m.at COLLATE "C" OR ('all' = ANY(m.channels) AND (m.until IS NULL OR b.at < m.until COLLATE "C"))))
    OR coalesce(v = b.actor AND book_marker(b.workspace_id, b.person, v) AND NOT book_others(b.workspace_id, b.person, NULL, v), false)
$$;
CREATE OR REPLACE FUNCTION book_sees_fact(f fact, v text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NOT (f.field IN ('quote', 'stance', 'decider') OR starts_with(f.field, 'offer:')) OR NOT book_hidden(f.workspace_id, f.person, 'all', f.at)
    OR coalesce(book_marker(f.workspace_id, f.person, v) AND (v = f.actor OR NOT book_others(f.workspace_id, f.person, 'all', v)), false)
$$;
`,
  // THE SIGN-IN CODE (24 Dec): a letter carries six digits beside its link, typed where the link was asked for when it
  // is read somewhere else. The tries are counted on the link, so nobody guesses their way in.
  `
ALTER TABLE login_link ADD COLUMN tries INTEGER NOT NULL DEFAULT 0;
`,
];
