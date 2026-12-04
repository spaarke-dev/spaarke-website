# Text MEET: booking and cancellation texts

> **Status:** Scope for owner decisions, 2026-12-03. Not yet a spec.
> **Builds on:** [Text MEET](../text-to-meet/spec.md), live since 2026-12-03.
> **Next:** owner answers the decisions below, counsel reviews the new
> wording, then `design-to-spec` turns this into `spec.md`.

## What the owner asked

After the go-live test the owner asked for two more texts, for people who
booked through a Text MEET link: a confirmation when the meeting is booked,
and a notice when it is canceled. Today both arrive by email only.

## The rule: one reply for each thing the person does

The program today answers each text with one reply. The owner's framing
extends that to the person's own actions on the site: texting MEET gets the
link, booking gets one confirmation, canceling gets one notice. Each text
answers something the person just did; nothing is sent on Spaarke's own
initiative. Reminders, follow-ups, and marketing stay out.

The current wording does not say that, so it has to change. The /sms terms
say "You get one reply for each text you send. We do not send other
messages, reminders, or marketing by text", and the verification and the
approved Compliance section say the same.

## What has to change, and in what order

1. **Wording.** One change in `src/lib/sms/messages.ts`, which feeds /sms,
   the opt-in image, and the consent statement. Draft:

   > You get one reply for each text you send, and, if you book through the
   > link, one text when the meeting is booked and one if it is canceled or
   > moved. We do not send reminders or marketing by text.

   The privacy paragraph changes too (see "Keeping the number").
2. **Counsel** reviews the new wording, the privacy change, and the two new
   texts. Their 2026-11-23 approval covered one reply per text only.
3. **Twilio.** Add the two texts as sample messages and update the message
   flow in the Toll-Free Verification. How an approved verification is
   edited, and whether the number keeps sending during review, was not in
   Twilio's public docs; check the Console's Regulatory Information tab
   before submitting.
4. **Build**, behind its own switch, `SMS_BOOKING_TEXTS`, so it ships dark.
5. **Switch on** after counsel and Twilio, then test from the owner's phone.

## Keeping the number (the main design decision)

The site keeps no phone number. The sender is a keyed one-way code
(FR-13), and the privacy policy says "we do not store your phone number in
readable form." A confirmation text needs the number, so something must
change. Options:

| Option | What is kept | Privacy wording | Notes |
|---|---|---|---|
| A. Encrypted on the conversation (recommended) | The number, encrypted with a key in Key Vault, on the `SmsConversations` row of that link only | Changes: "kept encrypted until your meeting has passed, then deleted" | Deleted the day after the meeting, or after 30 days with no booking. Never logged, never in email |
| B. Encrypted on the sender | The number on `SmsSenders` | Changes, and kept longer | Simpler lookups, but held for 12 months; more to explain |
| C. Ask Twilio | Nothing | No change | Twilio has no way to text "the number behind this message" later without the number itself; ruled out |

Option A keeps the number only while a text could still be owed. The
encryption key (`SMS_PHONE_ENC_KEY`) is separate from the hash key, so the
hashes stay as they are.

## The texts (drafts, one segment each where possible)

- **Booked:** "Spaarke: You're booked for Tue, Dec 9, 2:00 PM ET. Details
  are in your email. Reply STOP to opt out."
- **Canceled:** "Spaarke: Your meeting on Tue, Dec 9, 2:00 PM ET is
  canceled. To book again: spaarke.com/meet. Reply STOP to opt out."
- **Moved (decision 2):** "Spaarke: Your meeting is now Wed, Dec 10, 3:00
  PM ET. Details are in your email. Reply STOP to opt out."

Times in the visitor's time zone, as the emails show. No manage link in the
text: the email has it, and a token link would push the text to two
segments.

## How it works

- **Where:** the book, cancel, and reschedule routes already call
  `sendBookingEmails`. The text goes at the same point, only when the
  booking row has `smsConversationId` and the switch is on.
- **Sending:** the first outbound send. A POST to Twilio's Messages API with
  the Messaging Service, so the same number sends it. It authenticates with
  a **Restricted API key** limited to sending messages
  (`TWILIO_API_KEY_SID` and `TWILIO_API_KEY_SECRET` in Key Vault), not the
  auth token. This is where an API key is needed after all.
- **STOP is honored by Twilio:** with Advanced Opt-Out on, a send to a
  number that texted STOP fails with error 21610. The site also skips the
  send when the sender row says opted out.
- **Never blocks the booking:** a failed text is logged (`sms.notice_failed`)
  and the booking, cancel, or move goes through as today.
- **One per action:** a row field (`bookedTextAt`, `canceledTextAt`) stops a
  retried request from texting twice.
- **Who canceled:** only cancels and moves made through the site's manage
  link are seen. A meeting the host deletes in Outlook sends no text; that
  matches the emails today.
- **Events:** `sms.notice_sent` and `sms.notice_failed`, with the kind and
  never the number.
- **Cost:** one or two more outbound segments per booking, a few cents a
  month at the expected volume.

## Owner decisions

1. **Keeping the number:** option A, B, or none (which ends the idea)?
2. **Moved meetings:** also text when the meeting is moved? The owner asked
   for booked and canceled; moved is the same kind of change.
3. **Wording:** is the draft sentence for /sms right, before counsel sees it?
4. **Host cancels:** fine that a meeting the host deletes in Outlook sends
   no text (as with email today)?

## Rough size

About two days of build once the decisions and counsel are in: number
encryption and deletion, the send client, three hook points, check cases,
the wording change, and a live test. Counsel and Twilio's review set the
calendar, not the build.
