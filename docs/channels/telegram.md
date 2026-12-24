# Telegram

A message to your bot, on the person the book already holds by that exact key. Event: `a bot's Update with a message`. Keys read: Telegram's user id; the phone when they share their contact.

## Connect it

1. In the app, open **Channels** and press **Connect** beside Telegram (or ask your assistant: "connect the telegram channel"). Copy the channel's address: `https://<your app>/in/<workspace>/any/telegram?key=<the channel's key>`.
2. Create a bot with @BotFather and keep its token.
3. Point the bot at the channel: POST https://api.telegram.org/bot<token>/setWebhook with `url` = the channel's address and `allowed_updates` = ["message"].

## Good to know

- Telegram names people by its own user id. Somebody who shares their contact with the bot is found by their phone number; anybody else waits under To confirm until their id is said theirs.

## What is read

The mapping this channel starts with. Edit it on the Channels page when your payload differs ([how a mapping is written](README.md#a-mapping)).

```json
{
  "handle": "message.from.id",
  "phone": "message.contact[user_id=@message.from.id].phone_number",
  "name": "message.from.first_name + message.from.last_name",
  "at": "message.date",
  "text": "message.text",
  "externalId": "update_id",
  "lines": {
    "*": {
      "channel": "chat",
      "outcome": "replied",
      "says": "Wrote on Telegram"
    }
  }
}
```

The shape it reads is the one Telegram's documentation shows: https://core.telegram.org/bots/api#update

Checked against that documentation on 2026-12-07.
