"use client";

import { QUIET, useAdminRequest } from "@/components/admin/useAdminRequest";

/**
 * Close or reopen a campaign (investor raise, campaign close). A closed raise campaign
 * shows its investors a closed notice and stops shares, chat and new answers.
 */
export function CloseCampaign({ slug, closed }: { slug: string; closed: boolean }) {
  const { send, busy, error } = useAdminRequest();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        className={QUIET}
        disabled={busy}
        onClick={() => {
          if (!closed && !window.confirm("Close this campaign? Investors see a closed notice until you reopen it.")) return;
          void send(`/api/admin/campaigns/${slug}`, "PATCH", { closed: !closed });
        }}
      >
        {busy ? "Saving" : closed ? "Reopen campaign" : "Close campaign"}
      </button>
      {error ? (
        <span role="alert" className="text-sm text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </span>
  );
}
