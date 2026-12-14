/**
 * SERVER-ONLY. Update Pitch Deck (owner decision 2026-12-13): a staff lab
 * scenario becomes a staged deck version.
 *
 * The inputs come from the staff lab preview and are checked and recalculated
 * here; outputs are never taken from the browser. The run is recorded as a
 * snapshot (makeSnapshot) and stored write-once beside the releases'
 * snapshots, each mapped slide is rendered from it as a slide-sized exhibit
 * export (variant "exhibit", 1600 x 900) carrying the scenario label and the
 * snapshot id, and deck-versions.ts writes the new version without moving the
 * published pointer.
 */
import { buildExhibitExport, exhibitPng } from "@/components/reports/export";
import { RENDERER_VERSION } from "@/components/reports/ExhibitView";
import { axisChoices } from "@/components/scenario/investor/shell-state";
import type { StaffActor } from "@/lib/engagement/authorize";
import type { AxisSet } from "@/lib/scenario/axis-options";
import { sanitizeSelection, type Selection } from "@/lib/scenario/axis-options";
import { calculate, investorV5Engine, INVESTOR_V5_ENGINE_VERSION, type InvestorV5Inputs, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { versionLabel } from "@/lib/scenario/versions";
import { assertCanSee, ReportNotFoundError } from "./audience";
import { DeckError, slideAlt } from "./deck-map";
import { stageDeckVersion, type DeckDeps, type RenderedSlide, type StagedDeck } from "./deck-versions";
import { printSelections } from "./print-selections";
import { exhibitById } from "./registry";
import { snapshotBlobName } from "./release-admin";
import { makeSnapshot, type SnapshotRecord } from "./snapshot";
import type { ExhibitDef, ExhibitIdentity } from "./types";

/** The thumbnail width the upload script uses (scripts/investor-upload.mjs). */
export const DEFAULT_THUMB_WIDTH = 480;

/** The v5 set the staff lab runs on: its inputs, options and version fields. */
export type DeckSet = AxisSet & { version: string; modelVersion?: string };

export type DeckScenario = {
  inputs: InvestorV5Inputs;
  result: InvestorV5Outputs;
  selection: Selection;
  scenarioLabel: string;
  snapshot: SnapshotRecord<InvestorV5Inputs, InvestorV5Outputs>;
  versionLine: string;
  asOf: string;
};

/**
 * Check the lab's inputs over the set (the engine's own merge and
 * validation), keep only selections staff may choose, recalculate, and record
 * the run as an exploratory snapshot. Throws a DeckError for bad inputs.
 */
export function prepareDeckScenario(input: { slug: string; set: DeckSet; rawInputs: unknown; rawSelection: unknown; staff: string; now?: Date }): DeckScenario {
  const now = input.now ?? new Date();
  let inputs: InvestorV5Inputs;
  try {
    inputs = investorV5Engine.migrate(INVESTOR_V5_ENGINE_VERSION, input.rawInputs, input.set.inputs);
  } catch (err) {
    throw new DeckError(`The scenario's inputs are not valid: ${(err as Error).message}`.slice(0, 200));
  }
  const selection = sanitizeSelection(input.rawSelection, input.set, "staff");
  // The case, as the lab names it; the firm mix option is not named (owner, 2026-12-14).
  const chosen = printSelections(axisChoices(input.set, "staff").filter((c) => c.axis !== "profile"), selection).selections;
  const scenarioLabel = chosen.map((s) => s.label).join(" · ") || "Scenario Lab scenario";
  const result = calculate(inputs);
  const snapshot = makeSnapshot(
    { engine: "investor-v5", engineVersion: INVESTOR_V5_ENGINE_VERSION, inputs, outputs: result },
    {
      tenant: { program: input.slug },
      owner: input.staff,
      setId: input.set.version,
      ...(input.set.modelVersion ? { modelVersion: input.set.modelVersion } : {}),
      label: scenarioLabel,
    },
    now,
  );
  return { inputs, result, selection, scenarioLabel, snapshot, versionLine: versionLabel(INVESTOR_V5_ENGINE_VERSION, input.set), asOf: now.toISOString().slice(0, 10) };
}

/** The width of a stored thumbnail, or the upload script's default. */
export async function thumbWidthOf(thumb: Buffer | null): Promise<number> {
  if (!thumb) return DEFAULT_THUMB_WIDTH;
  try {
    const sharp = (await import("sharp")).default;
    const w = (await sharp(thumb).metadata()).width ?? DEFAULT_THUMB_WIDTH;
    return Math.min(800, Math.max(120, w));
  } catch {
    return DEFAULT_THUMB_WIDTH;
  }
}

/** One deck slide from an exhibit: the PNG (1600 x 900), the slide and thumbnail as WebP, and the alt text. */
export async function renderDeckSlide<R>(input: {
  exhibit: ExhibitDef<R>;
  result: R;
  identity: Omit<ExhibitIdentity, "exhibitId" | "exhibitVersion" | "rendererVersion">;
  inputHash: string;
  outputHash: string;
  thumbWidth: number;
}): Promise<RenderedSlide & { png: Buffer; svg: string }> {
  const { svg, sidecar } = await buildExhibitExport({
    exhibit: input.exhibit,
    result: input.result,
    variant: "exhibit",
    identity: { ...input.identity, exhibitId: input.exhibit.exhibitId, exhibitVersion: input.exhibit.version, rendererVersion: "" },
    inputHash: input.inputHash,
    outputHash: input.outputHash,
  });
  const png = await exhibitPng(svg);
  const sharp = (await import("sharp")).default;
  // The upload script's settings: full size at quality 88, thumbnails at 76.
  const full = await sharp(png).webp({ quality: 88 }).toBuffer();
  const thumb = await sharp(png).resize({ width: input.thumbWidth }).webp({ quality: 76 }).toBuffer();
  return { png, svg, full, thumb, alt: slideAlt(input.exhibit.title, sidecar.conclusion), exhibitVersion: input.exhibit.version };
}

/**
 * The whole step: prepare the scenario, store its snapshot (write-once, where
 * the release page can pin it later), render the mapped slides and stage the
 * version. `actor` is checked against each exhibit's audience policy.
 */
export async function stageDeckFromScenario(
  deps: DeckDeps,
  input: { slug: string; set: DeckSet; rawInputs: unknown; rawSelection: unknown; staff: string; actor?: StaffActor; now?: Date },
): Promise<{ record: StagedDeck; scenario: DeckScenario }> {
  const scenario = prepareDeckScenario(input);
  const { snapshot } = scenario;
  if (!(await deps.store.putIfAbsent(snapshotBlobName(input.slug, snapshot.snapshotId), Buffer.from(JSON.stringify(snapshot), "utf8"), "application/json"))) {
    throw new DeckError("A snapshot with this id is already stored; run Update Pitch Deck again", 409);
  }
  const identity = { scenarioLabel: scenario.scenarioLabel, snapshotId: snapshot.snapshotId, asOf: scenario.asOf, versionLine: scenario.versionLine };
  const { record } = await stageDeckVersion(deps, {
    slug: input.slug,
    snapshot: { snapshotId: snapshot.snapshotId, inputHash: snapshot.inputHash, outputHash: snapshot.outputHash },
    scenarioLabel: scenario.scenarioLabel,
    rendererVersion: RENDERER_VERSION,
    by: input.staff,
    render: async ({ exhibitId, oldThumb }) => {
      const exhibit = exhibitById(exhibitId);
      if (!exhibit) throw new DeckError(`Exhibit ${exhibitId} is not registered`, 409);
      if (input.actor) {
        try {
          await assertCanSee(input.actor, exhibit, "exhibit");
        } catch (err) {
          if (err instanceof ReportNotFoundError) throw new DeckError(`Exhibit ${exhibitId} cannot be placed on the deck`, 403);
          throw err;
        }
      }
      return renderDeckSlide({ exhibit, result: scenario.result, identity, inputHash: snapshot.inputHash, outputHash: snapshot.outputHash, thumbWidth: await thumbWidthOf(oldThumb) });
    },
  });
  return { record, scenario };
}
