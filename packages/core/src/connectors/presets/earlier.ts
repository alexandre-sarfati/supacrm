/**
 * Every mapping a preset had before today's, oldest first, as the commit named beside it wrote it. A door saved then
 * still holds that copy: `followPreset` knows it by these, and reads it as today's. When a preset's mapping changes,
 * add the one it replaces here; an entry is never edited or removed.
 */
import type { Mapping } from "../any.ts";

export const EARLIER: Record<string, Mapping[]> = {
  "calendly": [
    // 25254da
    {"email":"payload.email","phone":"payload.text_reminder_number","name":"payload.name","at":"created_at","kind":"event","subject":"payload.scheduled_event.name + payload.scheduled_event.start_time","text":"payload.questions_and_answers[0].answer","externalId":"payload.uri + event","lines":{"invitee.created":{"channel":"meeting","outcome":"booked","says":"Booked on Calendly","signal":"call_booked"},"invitee.canceled":{"channel":"meeting","outcome":"replied","says":"Cancelled on Calendly"},"*":null}},
  ],
  "stripe-checkout": [
    // 25254da
    {"email":"data.object.customer_details.email | data.object.customer_email","phone":"data.object.customer_details.phone","name":"data.object.customer_details.name","handle":"data.object.customer","at":"created","kind":"type","subject":"data.object.mode + data.object.amount_total + data.object.currency","externalId":"id","lines":{"checkout.session.completed":{"channel":"event","outcome":"replied","says":"Completed a Stripe checkout"},"*":null}},
    // 535c55d
    {"email":"data.object.customer_details.email | data.object.customer_email","phone":"data.object.customer_details.phone","name":"data.object.customer_details.name","handle":"data.object.customer","at":"created","kind":"type","subject":"data.object.mode + data.object.amount_total + data.object.currency","externalId":"id","lines":{"checkout.session.completed":{"channel":"event","outcome":"replied","says":"Completed a Stripe checkout","signal":"payment"},"*":null}},
  ],
  "intercom": [
    // 25254da
    {"email":"data.item.source.author.email","name":"data.item.source.author.name","handle":"data.item.source.author.id","at":"created_at","kind":"topic","text":"data.item.conversation_parts.conversation_parts[0].body | data.item.source.body","subject":"data.item.source.subject","externalId":"id","lines":{"conversation.user.created":{"channel":"chat","outcome":"replied","says":"Started a conversation in Intercom"},"conversation.user.replied":{"channel":"chat","outcome":"replied","says":"Replied in Intercom"},"*":null}},
  ],
  "crisp": [
    // 25254da
    {"email":"data.email","phone":"data.phone","handle":"data.session_id","name":"data.user.nickname","at":"data.timestamp | timestamp","kind":"event","text":"data.content","externalId":"event + data.session_id + data.fingerprint | event + data.session_id","lines":{"message:send":{"channel":"chat","outcome":"replied","says":"Wrote in the Crisp chat"},"session:set_email":{"channel":"chat","outcome":"replied","says":"Gave their email in the Crisp chat"},"session:set_phone":{"channel":"chat","outcome":"replied","says":"Gave their phone in the Crisp chat"},"*":null}},
  ],
  "hubspot": [
    // 25254da
    {"email":"properties.email.value","phone":"properties.phone.value | properties.mobilephone.value","name":"properties.firstname.value + properties.lastname.value","at":"properties.lastmodifieddate.value","subject":"properties.recent_conversion_event_name.value | properties.lifecyclestage.value","externalId":"vid + properties.lastmodifieddate.value","lines":{"*":{"channel":"event","outcome":"replied","says":"Entered a HubSpot workflow"}}},
  ],
  "bereach": [
    // 591ec16
    {"linkedin":"data.contact.linkedinUrl","handle":"data.contact.profileUrn","name":"data.contact.name","at":"data.acceptedAt | data.repliedAt | data.sentAt | timestamp","kind":"type","text":"data.text","externalId":"id","lines":{"invitation.accepted":{"channel":"linkedin","outcome":"replied","says":"Accepted your invitation on LinkedIn","signal":"invitation_accepted","from":"them"},"reply.received":{"channel":"linkedin","outcome":"replied","says":"Replied on LinkedIn"},"message.sent":{"channel":"linkedin","outcome":"sent","says":"You messaged them on LinkedIn"},"*":null}},
    // fc75ded
    {"linkedin":"data.contact.linkedinUrl","handle":"data.contact.profileUrn","name":"data.contact.name","at":"data.acceptedAt | data.repliedAt | data.sentAt | timestamp","kind":"type","text":"data.text","externalId":"id","account":"data.account.id","lines":{"invitation.accepted":{"channel":"linkedin","outcome":"replied","says":"Accepted your invitation on LinkedIn","signal":"invitation_accepted","from":"them"},"reply.received":{"channel":"linkedin","outcome":"replied","says":"Replied on LinkedIn"},"message.sent":{"channel":"linkedin","outcome":"sent","says":"You messaged them on LinkedIn"},"*":null}},
  ],
  "lemlist": [
    // 25254da
    {"email":"leadEmail | email","phone":"leadPhone | phone","linkedin":"linkedinUrl","name":"leadFirstName + leadLastName | firstName + lastName","at":"createdAt","kind":"type","subject":"campaignName","text":"text","externalId":"_id","lines":{"emailsReplied":{"channel":"email","outcome":"replied","says":"Replied to a lemlist email","signal":"cold_email_replied"},"linkedinReplied":{"channel":"linkedin","outcome":"replied","says":"Replied on LinkedIn (lemlist)"},"emailsInterested":{"channel":"email","outcome":"replied","says":"Marked interested in lemlist","signal":"cold_interested"},"linkedinInterested":{"channel":"linkedin","outcome":"replied","says":"Marked interested in lemlist","signal":"cold_interested"},"*":null}},
  ],
  "aircall": [
    // 25254da
    {"phone":"data.raw_digits","email":"data.contact.emails[0].value","name":"data.contact.first_name + data.contact.last_name","at":"data.started_at","kind":"event","subject":"data.direction + data.duration + \"s\"","externalId":"data.id","lines":{"call.ended":{"channel":"call","outcome":"talked","says":"Aircall call"},"*":null}},
    // 469a174
    {"phone":"data.raw_digits","email":"data.contact.emails[0].value","name":"data.contact.first_name + data.contact.last_name","at":"data.started_at","kind":"event + data.direction","subject":"data.duration + \"s\"","externalId":"data.id","lines":{"call.ended inbound":{"channel":"call","outcome":"talked","says":"Called us (Aircall)","from":"them"},"call.ended outbound":{"channel":"call","outcome":"talked","says":"We called them (Aircall)","from":"us"},"*":null}},
  ],
  "ringover": [
    // 25254da
    {"phone":"data[direction=inbound].from_number | data[direction=in].from_number | data.to_number","at":"data.start_time","kind":"event","subject":"data.direction + data.duration_in_seconds + \"s\"","externalId":"data.call_id","lines":{"hangup":{"channel":"call","outcome":"talked","says":"Ringover call"},"*":null}},
    // 469a174
    {"phone":"data[direction=inbound].from_number | data.to_number","at":"data.start_time","kind":"event + data.direction","subject":"data.duration_in_seconds + \"s\"","externalId":"data.call_id","lines":{"hangup inbound":{"channel":"call","outcome":"talked","says":"Called us (Ringover)","from":"them"},"hangup outbound":{"channel":"call","outcome":"talked","says":"We called them (Ringover)","from":"us"},"*":null}},
  ],
  "slack": [
    // 25254da
    {"handle":"event.user","at":"event.ts","kind":"event.type + event.subtype","text":"event.text","externalId":"event_id","lines":{"message":{"channel":"chat","outcome":"replied","says":"Wrote in Slack"},"*":null}},
  ],
  "telegram": [
    // 25254da
    {"handle":"message.from.id","phone":"message.contact.phone_number","name":"message.from.first_name + message.from.last_name","at":"message.date","text":"message.text","externalId":"update_id","lines":{"*":{"channel":"chat","outcome":"replied","says":"Wrote on Telegram"}}},
  ],
  "zoom": [
    // 25254da
    {"email":"payload.object.participant.email","name":"payload.object.participant.user_name","at":"payload.object.participant.join_time | event_ts","kind":"event","subject":"payload.object.topic","externalId":"event + payload.object.uuid + payload.object.participant.participant_uuid","lines":{"meeting.participant_joined":{"channel":"meeting","outcome":"talked","says":"Joined a Zoom meeting"},"*":null}},
  ],
};
