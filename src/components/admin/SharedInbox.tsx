"use client";

import { useState } from "react";
import { useAdminRequest } from "@/components/admin/useAdminRequest";

/**
 * Give a raise member a new personal key (Engagement Method FR-08): one click
 * and a confirm. The old link stops and the new one goes by email.
 */
export function NewKeyButton({ slug, contactId, who }: { slug: string; contactId: string; who: string }) {
  const { send, busy, error } = useAdminRequest();
  const [done, setDone] = useState<string | null>(null);
  async function reset() {
    if (!window.confirm(`Give ${who} a new personal link? Their current link, sessions and connector address stop working, and the new link is emailed to them.`)) return;
    setDone(null);
    const r = await send<{ emailed?: boolean }>(`/api/admin/campaigns/${slug}/members/${contactId}/new-key`, "POST", {});
    if (r) setDone(r.emailed ? "New link emailed" : "New key made, but the email was not sent");
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => void reset()}
        aria-label={`Give ${who} a new personal link`}
        className="min-h-9 rounded-md border border-line px-3 text-xs font-medium hover:border-fg disabled:opacity-60"
      >
        New key
      </button>
      {done ? <span className="text-xs text-fg-muted">{done}</span> : null}
      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Mark a raise member as a shared inbox, or not (investor raise FR-27). */
export function SharedInboxToggle({ slug, contactId, shared, who }: { slug: string; contactId: string; shared: boolean; who: string }) {
  const { send, busy, error } = useAdminRequest();
  return (
    <div className="flex flex-col gap-1">
      <label className="inline-flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={shared}
          disabled={busy}
          aria-label={`${who} is a shared inbox`}
          onChange={(e) =>
            void send(`/api/admin/campaigns/${slug}/members/${contactId}/shared-inbox`, "POST", { shared: e.target.checked })
          }
          className="h-4 w-4"
        />
        Shared inbox
      </label>
      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Approve or decline one access request (investor raise FR-27). */
export function AccessRequestActions({ slug, id, who }: { slug: string; id: string; who: string }) {
  const { send, busy, error } = useAdminRequest();
  const decide = (approve: boolean) => void send(`/api/admin/campaigns/${slug}/access-requests/${id}`, "POST", { approve });
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => decide(true)}
          aria-label={`Approve ${who} and email their link`}
          className="min-h-9 rounded-md bg-spaarke-blue px-3 text-xs font-medium text-white disabled:opacity-60"
        >
          Approve
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => decide(false)}
          aria-label={`Decline ${who}`}
          className="min-h-9 rounded-md border border-line px-3 text-xs font-medium hover:border-fg disabled:opacity-60"
        >
          Decline
        </button>
      </div>
      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
