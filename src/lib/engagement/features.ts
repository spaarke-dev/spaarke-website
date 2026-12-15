/**
 * Workspace features an admin can show or hide (Ralph, 2026-12-15): the
 * Scenario Lab, its Scenario Builder and Investment Fit. Each campaign sets
 * Show or Hide; an engagement may override its campaign, or follow it. The
 * Builder lives inside the lab, so hiding the lab hides the Builder too.
 *
 * Stored as one short text field on the campaign and on the engagement,
 * "lab:show,builder:hide", so a table row needs no new columns per feature.
 */

export const WORKSPACE_FEATURES = ["lab", "builder", "fit"] as const;
export type WorkspaceFeature = (typeof WORKSPACE_FEATURES)[number];
export type FeatureSetting = "show" | "hide";
/** What a campaign or engagement sets; a feature it leaves out follows the level above. */
export type FeatureSettings = Partial<Record<WorkspaceFeature, FeatureSetting>>;
/** What a participant's workspace shows. */
export type WorkspaceFeatures = Record<WorkspaceFeature, boolean>;

/** A campaign that sets nothing: the lab and Fit show, the Builder stays hidden until it is turned on. */
export const FEATURE_DEFAULTS: Record<WorkspaceFeature, FeatureSetting> = { lab: "show", builder: "hide", fit: "show" };

export const FEATURE_LABELS: Record<WorkspaceFeature, string> = {
  lab: "Scenario Lab",
  builder: "Scenario Builder",
  fit: "Investment Fit",
};

/** Every feature shown: the staff preview, which always sees everything. */
export const ALL_FEATURES: WorkspaceFeatures = { lab: true, builder: true, fit: true };

export function isWorkspaceFeature(value: unknown): value is WorkspaceFeature {
  return typeof value === "string" && (WORKSPACE_FEATURES as readonly string[]).includes(value);
}

function isSetting(value: unknown): value is FeatureSetting {
  return value === "show" || value === "hide";
}

/** Read the stored text. Anything it cannot read is left out, so that feature follows the level above. */
export function parseFeatureText(text: string | undefined | null): FeatureSettings | undefined {
  if (!text) return undefined;
  const out: FeatureSettings = {};
  for (const part of text.split(",")) {
    const [key, value] = part.split(":");
    if (isWorkspaceFeature(key) && isSetting(value)) out[key] = value;
  }
  return Object.keys(out).length ? out : undefined;
}

/** The stored text, in a fixed order; undefined when nothing is set. */
export function featureText(settings: FeatureSettings | undefined): string | undefined {
  if (!settings) return undefined;
  const parts = WORKSPACE_FEATURES.filter((f) => isSetting(settings[f])).map((f) => `${f}:${settings[f]}`);
  return parts.length ? parts.join(",") : undefined;
}

/** The campaign's own setting for each feature, its defaults filled in. */
export function campaignFeatures(campaign: FeatureSettings | undefined): Record<WorkspaceFeature, FeatureSetting> {
  const out = { ...FEATURE_DEFAULTS };
  for (const f of WORKSPACE_FEATURES) {
    const v = campaign?.[f];
    if (isSetting(v)) out[f] = v;
  }
  return out;
}

/** What a participant sees: the engagement's override, else the campaign's setting, else the default. */
export function resolveFeatures(campaign: FeatureSettings | undefined, engagement?: FeatureSettings): WorkspaceFeatures {
  const base = campaignFeatures(campaign);
  const on = (f: WorkspaceFeature) => (isSetting(engagement?.[f]) ? engagement?.[f] : base[f]) === "show";
  const lab = on("lab");
  return { lab, builder: lab && on("builder"), fit: on("fit") };
}

/** The features for a signed-in participant: their campaign, then their engagement. */
export function participantFeatures(actor: {
  access: { campaign: { features?: FeatureSettings } };
  engagement: { features?: FeatureSettings };
}): WorkspaceFeatures {
  return resolveFeatures(actor.access.campaign.features, actor.engagement.features);
}

/**
 * Check a settings body: `{ lab: "show" | "hide" | null, ... }`. With
 * `allowDefault`, null (or "default") clears the feature so it follows the
 * level above; a campaign has no level above, so it takes show or hide only.
 * Returns the changes, or an error message.
 */
export function parseFeaturePatch(
  body: unknown,
  allowDefault: boolean,
): { ok: true; patch: Partial<Record<WorkspaceFeature, FeatureSetting | null>> } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Expected an object" };
  const patch: Partial<Record<WorkspaceFeature, FeatureSetting | null>> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (!isWorkspaceFeature(key)) return { ok: false, error: `${key} is not a workspace feature` };
    if (isSetting(value)) patch[key] = value;
    else if (allowDefault && (value === null || value === "default")) patch[key] = null;
    else return { ok: false, error: allowDefault ? `${key} must be show, hide or default` : `${key} must be show or hide` };
  }
  if (!Object.keys(patch).length) return { ok: false, error: "Nothing to change" };
  return { ok: true, patch };
}

/** Apply a patch: null removes the feature's setting. */
export function applyFeaturePatch(
  current: FeatureSettings | undefined,
  patch: Partial<Record<WorkspaceFeature, FeatureSetting | null>>,
): FeatureSettings | undefined {
  const next: FeatureSettings = { ...current };
  for (const f of WORKSPACE_FEATURES) {
    if (!(f in patch)) continue;
    const v = patch[f];
    if (v === null || v === undefined) delete next[f];
    else next[f] = v;
  }
  return Object.keys(next).length ? next : undefined;
}
