/** Zoom, `meeting.participant_joined` (chosen because `meeting.ended` carries no participant, only the host). Shape from https://developers.zoom.us/docs/api/meetings/events/; the person is invented. */
export const source = "https://developers.zoom.us/docs/api/meetings/events/";
export const sample = {
  "event": "meeting.participant_joined",
  "event_ts": 1796638502000,
  "payload": {
    "account_id": "acct_example_1",
    "object": {
      "id": "1234567890",
      "uuid": "uuidExample0001==",
      "host_id": "host_example_1",
      "topic": "Demo with Northwind Labs",
      "type": 2,
      "start_time": "2026-12-07T10:14:30Z",
      "timezone": "America/Los_Angeles",
      "duration": 30,
      "custom_keys": [
        {
          "key": "crm_deal",
          "value": "deal_example_1"
        }
      ],
      "participant": {
        "user_id": "16778240",
        "user_name": "Maya Okafor",
        "id": "",
        "participant_uuid": "00000000-0000-4000-8000-000000000003",
        "join_time": "2026-12-07T10:15:00Z",
        "email": "maya.okafor@northwind-labs.example",
        "registrant_id": "reg_example_1",
        "participant_user_id": "",
        "customer_key": "",
        "phone_number": ""
      }
    }
  }
};
