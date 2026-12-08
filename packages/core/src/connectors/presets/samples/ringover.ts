/** Ringover, `call.ended` (body `resource: "call"`, `event: "hangup"`). Shape from https://developer.ringover.com/ (schema `webhook_request_call_hangup` in the OpenAPI file); the person is invented. */
export const source = "https://developer.ringover.com/web/openapi_public.yml";
export const sample = {
  event: "hangup",
  resource: "call",
  timestamp: 1796638532.762305,
  data: {
    id: "00000000-0000-4000-8000-000000000001",
    call_id: 1234567890,
    channel_id: 123456789,
    start_time: 1796638500.762305,
    hangup_time: 1796638532.762305,
    duration_in_seconds: 32,
    record: "https://cdr.ringover.com/record/example.mp3",
    direction: "inbound",
    from_number: "14155550134",
    to_number: "14155550100",
    user_id: 12854321,
    is_internal: false,
    is_anonymous: false,
    is_ivr: true,
    ivr_data: {
      number: "14155550100",
      scenario_name: "Opened",
      ivr_name: "myIVR",
    },
    user: {
      user_id: 12854321,
      firstname: "Sam",
      lastname: "Rivera",
      email: "sam@acme-test.example",
      photo: "https://cdn.ringover.com/img/users/default.jpg",
    },
  },
  attempt: 1,
};
