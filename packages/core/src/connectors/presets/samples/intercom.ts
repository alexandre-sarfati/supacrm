/** Intercom, `conversation.user.created`. Shape from https://developers.intercom.com/docs/references/webhooks/webhook-models (notification envelope) with `data.item` = the Conversation model (API 2.18 on 2026-12-07; the envelope is the one that page shows: type, topic, id, app_id, created_at, delivery_attempts, first_sent_at, data); the person is invented. */
export const source = "https://developers.intercom.com/docs/references/webhooks/webhook-models";
export const sample = {
  "type": "notification_event",
  "app_id": "app_example",
  "data": {
    "type": "notification_event_data",
    "item": {
      "type": "conversation",
      "id": "1295",
      "title": null,
      "created_at": 1796638500,
      "updated_at": 1796638500,
      "waiting_since": 1796638500,
      "snoozed_until": null,
      "open": true,
      "state": "open",
      "read": false,
      "priority": "not_priority",
      "admin_assignee_id": null,
      "team_assignee_id": null,
      "tags": {
        "type": "tag.list",
        "tags": []
      },
      "conversation_rating": null,
      "source": {
        "type": "conversation",
        "id": "403918",
        "delivered_as": "customer_initiated",
        "subject": "",
        "body": "<p>Hi, we are comparing tools for our sales team of eight and would like a demo next week if possible.</p>",
        "author": {
          "type": "user",
          "id": "65a0000000000000000000a1",
          "name": "Maya Okafor",
          "email": "maya.okafor@northwind-labs.example"
        },
        "attachments": [],
        "url": "https://northwind-labs.example/pricing",
        "redacted": false
      },
      "contacts": {
        "type": "contact.list",
        "contacts": [
          {
            "type": "contact",
            "id": "65a0000000000000000000a1",
            "external_id": "70"
          }
        ]
      },
      "teammates": {
        "type": "admin.list",
        "teammates": []
      },
      "custom_attributes": {},
      "first_contact_reply": {
        "created_at": 1796638500,
        "type": "conversation",
        "url": "https://northwind-labs.example/pricing"
      },
      "sla_applied": null,
      "statistics": {
        "type": "conversation_statistics",
        "time_to_assignment": null,
        "time_to_admin_reply": null,
        "time_to_first_close": null,
        "time_to_last_close": null,
        "median_time_to_reply": null,
        "first_contact_reply_at": "2026-12-07T10:15:00.000Z",
        "first_assignment_at": null,
        "first_admin_reply_at": null,
        "first_close_at": null,
        "last_assignment_at": null,
        "last_assignment_admin_reply_at": null,
        "last_contact_reply_at": "2026-12-07T10:15:00.000Z",
        "last_admin_reply_at": null,
        "last_close_at": null,
        "last_closed_by_id": null,
        "count_reopens": 0,
        "count_assignments": 0,
        "count_conversation_parts": 1
      },
      "conversation_parts": {
        "type": "conversation_part.list",
        "conversation_parts": [],
        "total_count": 0
      },
      "linked_objects": {
        "type": "list",
        "total_count": 0,
        "has_more": false,
        "data": []
      },
      "ai_agent_participated": false,
      "ai_agent": null
    }
  },
  "id": "notif_example_0001",
  "topic": "conversation.user.created",
  "delivery_attempts": 1,
  "first_sent_at": 1796638501,
  "created_at": 1796638501
};
