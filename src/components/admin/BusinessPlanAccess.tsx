"use client";

import { useAdminRequest } from "@/components/admin/useAdminRequest";

/** Grant or withdraw a contact's Business Plan access by hand (2026-12-12). */
export function BusinessPlanAccess({ contactId, granted }: { contactId: string; granted: boolean }) {
  const { send, busy, error } = useAdminRequest();
  return (
    <div className="flex flex-col gap-1">
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={granted}
          disabled={busy}
          onChange={(e) => void send(`/api/admin/contacts/${contactId}`, "PATCH", { businessPlanAccess: e.target.checked })}
          className="h-4 w-4"
        />
        Business plan access
      </label>
      <span className="text-xs text-fg-mid">Can read the business plan: in the Lab when signed in as staff, or read-only in the investor workspace.</span>
      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
