/** Slack, Events API `message` (`message.channels`) in the `event_callback` envelope. Shape from https://docs.slack.dev/reference/events/message.channels/; the person is invented. */
export const source = "https://docs.slack.dev/reference/events/message.channels/";
export const sample = {
  token: "tok_example",
  team_id: "T123ABC456",
  api_app_id: "A123ABC456",
  event: {
    type: "message",
    channel: "C123ABC456",
    user: "U123ABC456",
    text: "Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.",
    ts: "1796638500.000005",
    event_ts: "1796638500.000005",
    channel_type: "channel",
  },
  type: "event_callback",
  authorizations: [
    {
      team_id: "T123ABC456",
      user_id: "U456DEF789",
      is_bot: false,
      is_enterprise_install: false,
    },
  ],
  event_id: "Ev123ABC456",
  event_time: 1796638500,
};
