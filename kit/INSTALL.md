# Install: five steps

For another member of the team, on his own Mac, the day he starts working the book himself (a member the team only follows needs none of this). You end with: your assistant knowing three skills (`crm-listen`, `crm-brief`, `crm-next-action`), reading and writing the book under your name, and drafting in your mailbox. Nothing is sent without your go. About 15 minutes.

## 1. Get the kit and your key

You need Node 24, pnpm, Python 3, and an assistant (omp or Claude Code) you are signed in to.

```bash
git clone <the repo's address> ~/.gtmsync-kit
```

Ask whoever runs the workspace for two things: your own key of the book (it starts with `bk_`, and is shown once), and the file `gmail.client.json` (the team's Google sign-in app).

## 2. Run the installer

```bash
~/.gtmsync-kit/kit/install.sh <workspace> <you>      # for example: install.sh acme sam
```

It asks for your key and keeps it in the Mac's Keychain, never in a file. It writes your settings to `~/.gtmsync/instance.json`, gives your assistant the three skills, and prepares two background jobs that stay off until step 5. Then it runs the doctor, which lists what is left to connect. You can run it again at any time: it changes nothing that is right.

On omp with a profile: add `--omp-profile <profile>`.

## 3. Connect your accounts

The doctor prints each command with your own paths. Copy them from there; they look like this:

- **Gmail.** Put `gmail.client.json` in `~/.gtmsync/tokens/`. Run the `google-login gmail` command of the doctor's `gmail token` line. It prints `OPEN <address>`: open it, approve, wait for `SAVED`.
- **cal.com.** Run the `login calcom` command of the doctor's `calcom token` line, the same way.
- **WhatsApp.** Link WhatsApp to the bridge on this Mac (`mcp/whatsapp.md`), then add the bridge's store folder to `~/.gtmsync/instance.json`: `"whatsapp": { "store": "<folder>" }`.
- **Your signature.** Send the workspace's owner the signature your mails end with. It goes under your name in `kit/instances/<workspace>.json`. Until then, no draft can be signed.

## 4. Check

```bash
~/.gtmsync-kit/kit/run.sh doctor
```

You are done when it says `CONNECTED: every account answers` and no line is RED. Then try the three skills, in your assistant or by hand; `--dry` writes nothing:

```bash
cd ~/.gtmsync-kit/kit
node collect.cjs --dry             # listen: what is new on your channels
node brief.cjs "<a person>" --dry  # brief: what was said with one person
node next.cjs --due --dry          # next action: who is due today, and what to do
```

## 5. Turn it on

```bash
~/.gtmsync-kit/kit/run.sh enable    # the collector every 5 minutes, the hourly run Monday to Saturday 08:00 to 19:00
~/.gtmsync-kit/kit/run.sh status    # what is on, the last pass, the last report
```

The hourly run prepares briefs, next actions and your cards. It sends nothing, ever: everything that waits for you is in `today.md`, which your assistant reads to you in chat, and an email leaves only when you say go for that card (`next.cjs --go`). `node kit/next.cjs --results` shows what the cards add against the people withheld. First week: read `run.sh digest` each evening.

**Stop everything:** `touch ~/.local/state/gtmsync/STOP` (no run starts, at once), then `run.sh disable`. Start again: remove the STOP file, `run.sh doctor`, `run.sh enable`.

**Update:** `git -C ~/.gtmsync-kit pull`, then `run.sh doctor`. A sign-in that expired: the doctor's red line gives the command.

**Uninstall:** `install.sh --uninstall` takes away the skills, the jobs, the key and your settings. Add `--purge` to delete the run history and the sign-ins too.

Where things live, every setting and known failures: `README.md`.
