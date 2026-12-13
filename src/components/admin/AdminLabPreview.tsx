"use client";

import { useState } from "react";
import { InvestorLab, type InvestorPreset, type InvestorPresetV5 } from "@/components/scenario/investor/InvestorLab";
import { dilutionView } from "@/components/scenario/investor/InvestorDilution";
import type { InvestorReference } from "@/components/scenario/investor/Results";
import type { LabStatus } from "@/components/scenario/chrome";
import type { InvestorInputs } from "@/lib/scenario/investor";
import type { DilutionInputs } from "@/lib/scenario/investor-dilution";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { AxisOption } from "@/lib/scenario/axis-options";
import { UpdatePitchDeck } from "./UpdatePitchDeck";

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

/**
 * Staff only (BP-02 task 080): the investor lab on investor-v5, opened on the
 * set's default preset (premium). Staff see every preset; local state only.
 */
export function AdminLabPreviewV5({
  baseline,
  status,
  disclosure,
  presets,
  defaultPreset,
  reference,
  deck,
}: {
  baseline: InvestorV5Inputs;
  status: LabStatus;
  disclosure?: string;
  presets?: InvestorPresetV5[];
  defaultPreset?: string;
  reference?: InvestorReference;
  /** Update Pitch Deck (owner decision 2026-12-13): the campaign and the set's scenario-bar options. */
  deck?: { campaign: string; profiles?: AxisOption[]; scenarios?: AxisOption[]; investmentCases?: AxisOption[] };
}) {
  const opening = presets?.find((p) => p.id === defaultPreset);
  const [value, setValue] = useState<InvestorV5Inputs>({ ...baseline, ...opening?.inputs });
  const lab = (
    <InvestorLab
      edition="v5"
      value={value}
      baseline={baseline}
      onChange={setValue}
      status={status}
      disclosure={disclosure}
      presets={presets}
      initialPreset={opening?.id}
      reference={reference}
      audience="staff"
    />
  );
  if (!deck) return lab;
  const axisSet = { inputs: baseline, presets, profiles: deck.profiles, scenarios: deck.scenarios, investmentCases: deck.investmentCases };
  return (
    <div className="space-y-4">
      <UpdatePitchDeck campaign={deck.campaign} axisSet={axisSet} value={value} />
      {lab}
    </div>
  );
}
