/** Telegram Bot API, `Update` carrying a `message`. Shape from https://core.telegram.org/bots/api#update (field tables of Update, Message, User, Chat; the docs print no JSON example); the person is invented. */
export const source = "https://core.telegram.org/bots/api#update";
export const sample = {
  update_id: 100000001,
  message: {
    message_id: 42,
    from: {
      id: 5550134,
      is_bot: false,
      first_name: "Maya",
      last_name: "Okafor",
      username: "maya_okafor",
      language_code: "en",
    },
    chat: {
      id: 5550134,
      type: "private",
      first_name: "Maya",
      last_name: "Okafor",
      username: "maya_okafor",
    },
    date: 1796638500,
    text: "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
  },
};
