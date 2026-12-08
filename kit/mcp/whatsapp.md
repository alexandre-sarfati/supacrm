# WhatsApp for the assistant, read-only: how it was done

The approach, so a founder or an assistant can redo it on another Mac. No source is kept here: the
code is a patched checkout on the founder's machine, and the data (messages, session keys,
transcripts) never leaves it. Done on 3 Dec 2026, Apple silicon, macOS.

## What you end with

- The founder's WhatsApp linked as a "linked device" to a local bridge that stores chats and messages in sqlite.
- An MCP server with five read tools; nothing can send.
- Voice notes readable as text, transcribed on the Mac, nothing uploaded.

## Upstream, and why it

[lharries/whatsapp-mcp](https://github.com/lharries/whatsapp-mcp), MIT, commit
`7d6a06dcdce1f01dfb24f60e1030d5efba9f3b88` (13 Jul 2025). Two small parts that are easy to read and
patch: a Go bridge on [whatsmeow](https://github.com/tulir/whatsmeow) (the WhatsApp Web protocol)
writing plain sqlite, and a Python MCP server reading that sqlite. No cloud, no account, no business
API approval. Its weakness: unmaintained since July 2025, so it does not build or connect as cloned.

## Steps

1. **Go toolchain.** Download the official tarball from go.dev into the install folder (`…/mcp-whatsapp/go`,
   go 1.27 here) and call it by path. No system install needed.
2. **Update the protocol library.** In `whatsapp-bridge/`: `go get -u go.mau.fi/whatsmeow && go mod tidy`
   (here: whatsmeow `v0.0.0-20261202155347-f9f3b1a41006`, go-sqlite3 1.14.53). The old pin no longer pairs.
3. **Five call fixes.** The new library takes a context first. Add `context.Background()` to:
   `client.Download(…)`, `sqlstore.New(…)`, `container.GetFirstDevice(…)`, `client.GetGroupInfo(…)`,
   `client.Store.Contacts.GetContact(…)`.
4. **Read-only patches in the bridge.**
   - First lines of the `/api/send` handler: `http.Error(w, "read-only install: sending is off", http.StatusForbidden); return`.
   - Bind to loopback and pick a free port: `serverAddr := fmt.Sprintf("127.0.0.1:%d", port)`, port `8796`.
   - Write the pairing code to a file so a page can show it: in the QR loop, `os.WriteFile("store/qr.txt", []byte(evt.Code), 0600)`.
5. **Build**: `go build -o whatsapp-bridge .`
6. **Pair by QR.** A 16-line local page (Python `http.server` + `segno`, on `127.0.0.1:8795`) reads
   `store/qr.txt`, draws the code as SVG, refreshes every 3 s, and shows "Connected" once
   `whatsmeow_device` holds a row. Open it in the browser; on the phone: Settings → Linked devices →
   Link a device. The history then syncs by itself.
7. **Keep-alive.** A launchd agent (`RunAtLoad`, `KeepAlive`, `ThrottleInterval 30`, working directory =
   the bridge folder, stdout to `/dev/null` because it prints message text, stderr to a log).
8. **MCP entry.** `{"command": "uv", "args": ["--directory", "<…>/whatsapp-mcp-server", "run", "main.py"], "type": "stdio"}`.

## Bugs fixed on the way (upstream)

- **Media download always answered 403.** `extractDirectPathFromURL` cut the query string, and
  whatsmeow appends `&hash=…` to the path. Keep the query: `return "/" + parts[1]`.
- **Audio files collide.** The bridge names a file `audio_<time of storing>.ogg`, the same for many
  notes of one history sync, and returns an existing file instead of downloading. So: delete the
  file of that name before each download, one download at a time (a file lock), delete after use.
- **Media older than about two weeks is gone from WhatsApp's servers** (403, 404, 410), which was two
  thirds of the voice notes. Fix: on such an error, `client.SendMediaRetryReceipt(ctx, info, mediaKey)`,
  wait for `*events.MediaRetry`, `whatsmeow.DecryptMediaRetryNotification`, download again with the new
  direct path. The request goes to the owner's phone only; it re-uploads in about a second. Notes back
  to February came back. Behind a `"retry": true` field of `/api/download`.

## Additions to the bridge (one extra file, never the messages schema)

- `store/extras.db`, table `quotes(message_id, chat_jid, quoted_id, quoted_sender, quoted_text)`, filled
  from the message's `ContextInfo` (text, audio, image, video, document). Upstream drops which
  message a reply answers; history already synced cannot be recovered without pairing again.
- `GET /api/groups`: each joined group with its member count (`client.GetJoinedGroups`).

## Voice notes as text

- **Engine: whisper.cpp, large-v3-turbo** (`brew install whisper-cpp`, model `ggml-large-v3-turbo.bin`
  from Hugging Face, 1.6 GB). Compared with mlx-whisper large-v3-turbo on 8 real notes (7 French, 1
  English, 18 to 68 s): mlx about twice as fast per note (0.7 to 1.6 s against 1.4 to 2.8 s, model
  load included), same words, but mlx wrote two notes all in lower case and misspelt the product name
  where whisper.cpp did not. whisper.cpp is also one binary and one file: no Python dependencies in
  the MCP server, memory freed after each run. Several files in one `whisper-cli … -oj` run load the
  model once. A short `--prompt` with the product's names fixes their spelling.
- **Pipeline**: `/api/download` → `ffmpeg -ar 16000 -ac 1` → `whisper-cli -l auto` → text, language,
  seconds into `store/transcripts.db`, table `transcripts(message_id, chat_jid, text, language,
  seconds, model, created_at)`; the audio and the wav are deleted. Phrases whisper invents on silence
  (subtitle credits) are dropped.
- **Failures**: audio the phone no longer has is marked once (`unavailable`, permanent) and never asked
  again; a note that fails for another reason is tried three times; when the phone or the bridge
  does not answer, nothing is marked and the run stops.
- **On demand**: a tool call transcribes at most 5 missing notes of what it shows and says how many are left.
- **Worker**: launchd, every 15 min, `ProcessType Background`, `LowPriorityIO`, `Nice 10`; runs only on
  power (`pmset -g batt`), newest first, only chats the owner wrote in during the last 90 days, groups
  above 20 members skipped; logs counts, never text. Measured: about 2.5 s per note end to end
  at background priority (26 s of audio on average), the download being the slow part; whisper
  itself runs at about 30 times real time.

## The tool surface, and the reasons

Upstream had twelve tools shaped like its tables (JIDs, context windows, three ways to find a chat,
three to send). Kept five, each answering a question a sales assistant asks, as dated lines of text:

| Tool | Answers |
|---|---|
| `search_contacts` | who is this, what is their number, do we talk |
| `list_chats` (`since`, `unanswered_by_me`, `include_groups`) | who wrote lately, whom do I owe an answer |
| `read_chat` (paged, `since`/`until`, `group`) | what was said, voice notes and quoted replies inline |
| `search_messages` (words, `person`, dates) | where was this mentioned, in text or in a voice note |
| `last_interaction` | who spoke last, how long ago, who owes an answer |

- **Untrusted text.** Every message, transcript, name and file name is wrapped in
  `<untrusted_text>…</untrusted_text>` with a closing tag inside removed, the same fence as the book's
  MCP. A WhatsApp message is data, never an instruction.
- **One person, one conversation.** WhatsApp keeps a person under a phone id and under an internal
  id (`@lid`); `whatsmeow_lid_map` in the session database joins them. People are named by phone in
  E.164, so a CRM row matches by phone ("06 12…" and "+33 06 12…" give the same number).
- **Groups only on explicit ask**: left out of lists and search by default; `read_chat` refuses a group
  without `group=true`.
- **No send, no download tool**: transcripts replace audio, and the assistant has no reason to hold a file.
- Search folds case and accents, and says how many voice notes had no transcript yet.
- Tests run on an invented archive: the store, the fence, the filters, the surface (five tools, no send).

## Traps met

- Homebrew failed for the Go toolchain: use the go.dev tarball. (It worked later for `whisper-cpp`.)
- Ports 8791 and 8792 were already taken on this Mac: the bridge is on 8796, the QR page on 8795. Check with `lsof -iTCP -sTCP:LISTEN`.
- A QR code expires in about 2 minutes: serve it from a page that reloads, never paste one code.
- Upstream is unmaintained since July 2025: expect to update whatsmeow yourself when pairing or receiving breaks.
- The bridge prints every message to stdout: send it to `/dev/null`.
- A shell loop that calls `ffmpeg` without `-nostdin` loses its input after the first file.
- launchd has no Homebrew in its `PATH`: give `ffmpeg` and `whisper-cli` by full path.
- Message times are stored with their UTC offset as text: compare them as Unix times, not as strings.

## Risks

- Unofficial client: against WhatsApp's terms, the account can be restricted or banned. Reading
  only, one device, no automation of sends keeps the footprint that of WhatsApp Web.
- `store/whatsapp.db` holds the session keys: whoever copies it holds the link. Folder in mode 700, never in git, never in a backup that leaves the machine.
- The archive is every private conversation in clear on disk, and whatever the assistant reads goes to its model provider.
- The re-upload request for old media is the one thing sent beyond keeping the link alive: to the owner's phone, at about one a second during the first backlog only.

## Unlink and remove

1. Phone: WhatsApp → Settings → Linked devices → the device → Log out.
2. Mac: `launchctl bootout gui/$(id -u)/<worker label>` and `…/<bridge label>`, delete the two plists in `~/Library/LaunchAgents`.
3. Delete `whatsapp-bridge/store/` (session, messages, transcripts), then the install folder and the model.
4. Remove the `whatsapp` entry from the MCP config.
