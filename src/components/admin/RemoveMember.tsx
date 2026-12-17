"use client";

import { useAdminRequest } from "@/components/admin/useAdminRequest";

/**
 * Take one member out of one campaign. The contact stays, with its timeline,
 * and can be added again; unlike "Delete contact", nothing is blocked.
 */
export function RemoveMember({
  slug,
  contactId,
  who,
  campaignName,
}: {
  slug: string;
  contactId: string;
  /** The member's name, or the campaign's on a contact page, for the accessible name. */
  who: string;
  campaignName: string;
}) {
  const { send, busy, error } = useAdminRequest();
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        aria-label={`Remove ${who} from ${campaignName}`}
        onClick={() => {
          if (
            !window.confirm(
              `Remove ${who} from ${campaignName}? Their personal link stops working and they leave this campaign's counts and engagement. The contact and its timeline stay, and they can be added again.`,
            )
          )
            return;
          void send(`/api/admin/campaigns/${slug}/members/${contactId}`, "DELETE");
        }}
        className="text-left text-xs text-[#c42b1c] hover:underline disabled:opacity-50"
      >
        {busy ? "Removing…" : "Remove from campaign"}
      </button>
      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
