"use client";

import { useAdminRequest } from "@/components/admin/useAdminRequest";

/** Set or clear a contact's email opt-out by hand (investor raise FR-16). */
export function EmailOptOut({ contactId, optedOut }: { contactId: string; optedOut: boolean }) {
  const { send, busy, error } = useAdminRequest();
  return (
    <div className="flex flex-col gap-1">
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={optedOut}
          disabled={busy}
          onChange={(e) => void send(`/api/admin/contacts/${contactId}`, "PATCH", { emailOptOut: e.target.checked })}
          className="h-4 w-4"
        />
        No email from the site
      </label>
      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
