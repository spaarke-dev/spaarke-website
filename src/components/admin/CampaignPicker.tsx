"use client";

import { useRouter } from "next/navigation";
import { FIELD } from "@/components/admin/useAdminRequest";

/**
 * A labeled dropdown of raise campaigns for the investor material editor
 * (owner request, 2026-12-14: the earlier row of links did not read as a
 * control). Choosing one reloads the editor for that campaign.
 */
export function CampaignPicker({ campaigns, current, basePath }: { campaigns: { slug: string; name: string }[]; current: string; basePath: string }) {
  const router = useRouter();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor="campaign-picker" className="mt-0 font-medium">
        Campaign
      </label>
      <div className="w-full sm:w-96">
      <select
        id="campaign-picker"
        className={FIELD}
        value={current}
        onChange={(e) => router.push(`${basePath}?campaign=${encodeURIComponent(e.target.value)}`)}
      >
        {campaigns.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </select>
      </div>
    </div>
  );
}
