declare global {
  interface Window {
    plausible?: PlausibleFn & { q?: unknown[]; o?: Record<string, unknown> };
  }
}

export type PlausibleEventName =
  | "Take Tour Submit"
  | "Get Access Submit"
  | "Demo Request Submit"
  | "Contact Submit"
  | "Tour Started"
  | "Tour Completed"
  | "Tour Abandoned at Section"
  | "Tour CTA Click"
  | "Article Read"
  | "CTA Click — Get Access"
  | "CTA Click — Contact Us"
  | "CTA Click — See Platform"
  | "Outbound Click — LinkedIn"
  | "AI Source Visit"
  // The design partner page. "Overview Download" carries `location` (hero or
  // strip) so the two download links can be compared.
  | "Overview Download"
  | "Design Partner Submit"
  // /meet. Bookings runs in an iframe, so the new-tab link is the only
  // booking signal beyond the pageview.
  | "Meeting Booking New Tab"
  // The Graph booking flow on /meet. "Meeting Booked" carries the attribution
  // properties; "Meeting Slot Taken" counts lost races and stale pickers.
  | "Meeting Booked"
  | "Meeting Rescheduled"
  | "Meeting Cancelled"
  | "Meeting Slot Taken"
  | "Meeting Guests Updated"
  // /meet opened from the link in a Text MEET reply. Carries `source: sms`
  // and `code`, the placement code ("none" when the text had none).
  | "Meeting Link Opened"
  // LetsMeetPanel. `src` is the page, `where` is "rail" (wide screens) or
  // "sheet" (the phone bar).
  | "Lets Meet Opened"
  // The investor overview email gate on /tltf-2026.
  | "Investor Overview Requested"
  // The article assistant. Task 040. The question these exist to answer is
  // whether the assistant deepens engagement with the articles or replaces it,
  // which is why "Article Engagement" carries an `assistant` property rather
  // than living in a separate funnel.
  | "Assistant Opened"
  | "Assistant Question"
  | "Assistant Answer"
  | "Assistant Error"
  | "Assistant Citation"
  | "Article Engagement"
  // Node telemetry (website v4, 2026-12-08; src/lib/nodes.ts). Props: node,
  // path, audience; Expand adds kind, Action adds intent. No personal data.
  | "Node View"
  | "Node Expand"
  | "Node Action"
  // The estimates: which control moved (never its value), and completion
  // (a change plus "How the estimate works" seen).
  | "Estimate Changed"
  | "Estimate Completed"
  // A contact request with a reason that starts qualification (MLO,
  // platform evaluation, design partner, accelerator). Props: reason, node,
  // audience. The disposition is recorded in review, not on the site.
  | "Qualification Requested"
  // The legal fee calculator. `view` is the view's name, `type` a configured
  // matter type id. Never an input, a result, a name or a note.
  | "Fee Calculator View Opened"
  | "Fee Calculator Matter Type Selected"
  | "Fee Calculator Scenario Saved"
  | "Fee Calculator CTA";

export type PlausibleProps = Record<string, string | number | boolean>;

export type PlausibleFn = (
  event: PlausibleEventName,
  options?: { props?: PlausibleProps; callback?: () => void },
) => void;

export {};
