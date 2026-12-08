/** HubSpot, workflow `Send a webhook` action (POST, Include all contact properties). HubSpot's current page says what the body holds (every contact property with its past values, form submissions, list memberships) and prints no sample; the field names are the ones of its earlier developer page `Using webhooks in workflows`, cut to a few properties. The person is invented. */
export const source = "https://knowledge.hubspot.com/workflows/how-do-i-use-webhooks-with-hubspot-workflows";
const said = (value: string, sourceType = "MIGRATION") => ({ value, versions: [{ value, "source-type": sourceType, "source-id": null, "source-label": null, timestamp: 1796638500000 }] });
export const sample = {
  vid: 7101,
  "canonical-vid": 7101,
  "portal-id": 62515,
  properties: {
    createdate: said("1796638500000"),
    lastmodifieddate: said("1796638560000", "CALCULATED"),
    firstname: said("Maya"),
    lastname: said("Okafor"),
    email: said("maya.okafor@northwind-labs.example"),
    phone: said("+14155550134"),
    company: said("Northwind Labs"),
    lifecyclestage: said("lead"),
    hs_analytics_source: said("DIRECT_TRAFFIC", "ANALYTICS"),
    recent_conversion_event_name: said("Demo request: Demo request", "CALCULATED"),
    num_conversion_events: said("1", "CALCULATED"),
  },
  "form-submissions": [{ "conversion-id": "conv_example_1", timestamp: 1796638500000, "form-id": "form_example_1", "portal-id": 62515, "page-title": "Demo request", title: "Demo request" }],
  "list-memberships": [],
  "identity-profiles": [{ vid: 7101, identities: [{ type: "LEAD_GUID", value: "guid_example_1", timestamp: 1796638500000 }, { type: "EMAIL", value: "maya.okafor@northwind-labs.example", timestamp: 1796638500000 }] }],
};
