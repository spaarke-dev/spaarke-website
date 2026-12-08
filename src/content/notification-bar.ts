/**
 * Top notification bar: dismissible thin strip. The text follows the
 * site-wide Law Firm | Corporate switch.
 *
 * 2026-12-08 (website strategy revision): founding members and design
 * clients are Managed Legal Operations conversations, so the line opens the
 * contact form with that reason, the audience and the bar as the entry point.
 * It used to link to /access-request, which is platform evaluation access.
 */
import type { ByAudience } from "@/components/services/audience-types";

export type NotificationBarContent = {
  text: ByAudience<string>;
  href: ByAudience<string>;
};

export const notificationBarContent: NotificationBarContent = {
  text: {
    firm: "Now selecting founding members for Managed Legal Operations.",
    corporate: "Now selecting design clients for Managed Legal Operations.",
  },
  href: {
    firm: "/contact?reason=mlo&audience=firm&from=notification-bar",
    corporate: "/contact?reason=mlo&audience=corporate&from=notification-bar",
  },
};
