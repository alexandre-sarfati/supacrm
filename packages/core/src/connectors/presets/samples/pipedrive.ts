/** Pipedrive, webhooks v2 `create` `person`. Shape from https://pipedrive.readme.io/docs/webhooks-v2-migration-guide (Person, Create person); the person is invented. */
export const source = "https://pipedrive.readme.io/docs/webhooks-v2-migration-guide";
export const sample = {
  "data": {
    "add_time": "2026-12-07T10:15:00Z",
    "custom_fields": {},
    "emails": [
      {
        "value": "maya.okafor@northwind-labs.example",
        "primary": true,
        "label": "work"
      }
    ],
    "first_name": "Maya",
    "id": 8,
    "label": null,
    "last_name": "Okafor",
    "name": "Maya Okafor",
    "org_id": 1,
    "owner_id": 1241,
    "phones": [
      {
        "value": "+14155550134",
        "primary": true,
        "label": "work"
      }
    ],
    "update_time": "2026-12-07T10:15:00Z",
    "visible_to": "3"
  },
  "previous": null,
  "meta": {
    "action": "create",
    "company_id": "8087",
    "correlation_id": "00000000-0000-4000-8000-000000000001",
    "entity_id": "8",
    "entity": "person",
    "id": "00000000-0000-4000-8000-000000000002",
    "is_bulk_edit": false,
    "timestamp": "2026-12-07T10:15:00.665Z",
    "type": "general",
    "user_id": "1241",
    "version": "2.0",
    "webhook_id": "4710",
    "webhook_owner_id": "1241",
    "change_source": "app",
    "permitted_user_ids": [
      "1241",
      "1242"
    ],
    "attempt": 1,
    "host": "acme-test.pipedrive.com"
  }
};
