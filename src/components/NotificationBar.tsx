"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { notificationBarContent } from "@/content/notification-bar";
import { useAudienceMaybe } from "@/components/services/audience";

/** v3 (2026-12-03): new message, so an earlier dismissal does not hide it. */
const STORAGE_KEY = "spaarke-notification-dismissed-v3";

export default function NotificationBar() {
  // Render visible by default on SSR. Hydration-time check hides for users
  // who've dismissed previously (1-frame flash for returning users; new
  // visitors see no flash).
  const [dismissed, setDismissed] = useState(false);
  const audience = useAudienceMaybe() ?? "firm";

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "1") {
        setDismissed(true);
      }
    } catch {
      // localStorage unavailable — keep visible
    }
  }, []);

  function onDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  }

  if (dismissed) return null;

  return (
    <div className="bg-surface-2 border-line text-fg-mid relative border-b">
      <div className="px-[var(--spacing-shell-x)] py-2 text-center text-xs sm:text-sm">
        <Link
          href={notificationBarContent.href[audience]}
          className="text-fg underline-offset-4 hover:underline"
        >
          {notificationBarContent.text[audience]}
        </Link>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-fg-low hover:text-fg focus-visible:ring-spaarke-blue absolute right-3 top-1/2 -translate-y-1/2 rounded-sm p-1 text-lg leading-none transition-colors focus-visible:outline-none focus-visible:ring-2"
        >
          ×
        </button>
      </div>
    </div>
  );
}
