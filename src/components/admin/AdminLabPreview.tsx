"use client";

import { useState } from "react";
import { InvestorLab, type InvestorPreset } from "@/components/scenario/investor/InvestorLab";
import { dilutionView } from "@/components/scenario/investor/InvestorDilution";
import type { InvestorReference } from "@/components/scenario/investor/Results";
import type { LabStatus } from "@/components/scenario/chrome";
import type { InvestorInputs } from "@/lib/scenario/investor";
import type { DilutionInputs } from "@/lib/scenario/investor-dilution";

/**
 * Staff only (Engagement Method FR-27): the investor lab with the dilution
 * illustration added as an extra view. Local state only; nothing is saved or
 * shared. Imported by the admin area alone, never by an investor route.
 */
export function AdminLabPreview({
  baseline,
  status,
  disclosure,
  presets,
  reference,
  dilution,
}: {
  baseline: InvestorInputs;
  status: LabStatus;
  disclosure?: string;
  presets?: InvestorPreset[];
  reference?: InvestorReference;
  dilution: DilutionInputs | null;
}) {
  const [value, setValue] = useState(baseline);
  const [d, setD] = useState<DilutionInputs | null>(dilution);
  return (
    <InvestorLab
      value={value}
      baseline={baseline}
      onChange={setValue}
      status={status}
      disclosure={disclosure}
      presets={presets}
      reference={reference}
      extraViews={dilution && d ? [dilutionView({ value: d, baseline: dilution, onChange: setD })] : []}
    />
  );
}
