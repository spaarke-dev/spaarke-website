/**
 * SendGrid settings for every email the site sends: no click tracking.
 *
 * With click tracking on, SendGrid rewrites each link to go through the
 * account's tracking address (url8925.spaarke.com), which has no valid HTTPS
 * certificate, so the link fails to open. It would also pass private links
 * (personal keys, download links) through SendGrid. Links go straight to the
 * site instead. The /meet emails set the same thing in `meet/emails.ts`.
 */
export const NO_CLICK_TRACKING = { clickTracking: { enable: false, enableText: false } };
