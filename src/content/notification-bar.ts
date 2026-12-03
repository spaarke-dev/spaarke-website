/**
 * Top notification bar: dismissible thin strip. The text follows the
 * site-wide Law Firm | Corporate switch; the whole line links to the access
 * request.
 */
import type { ByAudience } from "@/components/services/audience-types";

export type NotificationBarContent = {
  text: ByAudience<string>;
  href: string;
};

export const notificationBarContent: NotificationBarContent = {
  text: {
    firm: "Now selecting founding members for Managed Legal Operations.",
    corporate: "Now selecting design clients.",
  },
  href: "/access-request",
};
