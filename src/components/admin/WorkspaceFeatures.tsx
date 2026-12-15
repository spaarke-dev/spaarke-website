"use client";

import { useState } from "react";
import { FIELD, useAdminRequest } from "@/components/admin/useAdminRequest";
import {
  FEATURE_LABELS,
  WORKSPACE_FEATURES,
  type FeatureSetting,
  type FeatureSettings,
  type WorkspaceFeature,
} from "@/lib/engagement/features";

/**
 * Show or hide the investor workspace's Scenario Lab, Scenario Builder and
 * Investment Fit (Ralph, 2026-12-15). On a campaign each is Show or Hide; on
 * an engagement each is Campaign (follow the campaign), Show or Hide. Each
 * change saves at once and is audited. The staff lab preview always shows all three.
 */
export function WorkspaceFeatures(
  props:
    | { level: "campaign"; slug: string; settings: Record<WorkspaceFeature, FeatureSetting> }
    | {
        level: "engagement";
        slug: string;
        id: string;
        name: string;
        /** The engagement's own overrides. */
        settings: FeatureSettings | undefined;
        /** The campaign's setting for each feature, named in the "Campaign" option. */
        campaign: Record<WorkspaceFeature, FeatureSetting>;
      },
) {
  const { send, busy, error } = useAdminRequest();
  // The choice shows at once; the page's refresh then brings the saved value. A failed save puts the old one back.
  const [chosen, setChosen] = useState<Partial<Record<WorkspaceFeature, string>>>({});
  const word = (s: FeatureSetting) => (s === "show" ? "Show" : "Hide");

  async function change(f: WorkspaceFeature, value: string) {
    setChosen((c) => ({ ...c, [f]: value }));
    const ok =
      props.level === "campaign"
        ? await send(`/api/admin/campaigns/${props.slug}`, "PATCH", { features: { [f]: value } })
        : await send(`/api/admin/campaigns/${props.slug}/engagements/${props.id}/features`, "POST", { [f]: value === "campaign" ? null : value });
    if (!ok)
      setChosen((c) => {
        const { [f]: _dropped, ...rest } = c;
        void _dropped;
        return rest;
      });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-3">
        {WORKSPACE_FEATURES.map((f) => {
          const id = `wf-${props.level === "engagement" ? props.id : props.slug}-${f}`;
          const value = chosen[f] ?? (props.level === "campaign" ? props.settings[f] : (props.settings?.[f] ?? "campaign"));
          return (
            <label key={f} htmlFor={id} className="grid gap-1 text-xs text-fg-mid">
              {FEATURE_LABELS[f]}
              <select id={id} className={`${FIELD} w-auto min-w-[9rem]`} value={value} disabled={busy} onChange={(e) => void change(f, e.target.value)}>
                {props.level === "engagement" ? <option value="campaign">Campaign ({word(props.campaign[f])})</option> : null}
                <option value="show">Show</option>
                <option value="hide">Hide</option>
              </select>
            </label>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-[#c42b1c]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
