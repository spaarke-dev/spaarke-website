/**
 * The financial model workbook (Ralph, 2026-12-15): one Excel file, generated
 * from the campaign's current investor-v5 set when it is downloaded, that
 * holds the assumptions to edit and the results they produce.
 *
 * - Assumptions: every input, with the Plan Case (the base values: the
 *   official model), the Downside Case and the Upside Case side by side.
 * - Firm sizes: for each case, the Small and Large firm terms beside the
 *   Medium terms (the case's own values on the Assumptions sheet). A case's
 *   Small and Large cells follow the Plan Case until given values of their own.
 * - Results: every investor data table, for the three cases, calculated by the
 *   engine at download. Values only: editing an assumption in Excel changes no
 *   result until the workbook is uploaded and the set is published.
 *
 * Inputs the scenario's own modes leave unread (model review 2026-12-15, F7)
 * are greyed with a note saying why, per case and per firm size, and a change
 * to one is flagged in the upload check.
 *
 * Uploading reads only the blue cells back (`readModelWorkbook`), applies them
 * to the set the workbook came from (`applyModelWorkbook`), and lists every
 * change (`modelChanges`) for the person to confirm before anything is saved.
 *
 * Pure apart from exceljs: no storage and no request objects, so the route
 * decides who may download, check and publish. The figures come from the set;
 * none are written here (contract C4).
 */
import ExcelJS from "exceljs";
import { CATALOG, catalogEntry, keysOfAxis } from "@/lib/scenario/catalog";
import { calculate, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { INVESTOR_V5_INTEGER_KEYS } from "@/lib/scenario/investor-v5";
import { INVESTOR_V5_KEYS, MIX_KEYS, V5_0509_KEYS, V5_0510_KEYS, V5_0511_KEYS, V5_0512_KEYS, V5_0513_KEYS, V5_0514_KEYS, V5_0515_KEYS, V5_0517_KEYS, V5_0518_KEYS, V5_0519_KEYS, V5_0521_KEYS, V5_0523_KEYS, V5_0524_KEYS, type FirmSizeTerms, type InvestorV5Inputs, type InvestorV5Key } from "@/lib/scenario/commercial/types";
import type { AxisOption } from "@/lib/scenario/axis-options";
import { inactiveInputs } from "@/lib/scenario/inactive-inputs";
import { DATA_TABLES, dataTableById } from "@/lib/reports/data-tables";
import { evaluateTables, sheetNames, UNIT_FORMATS, UNIT_WORDS } from "@/lib/reports/table-export";

// The parts of an investor-v5 assumption set the workbook reads. Declared here because this library
// never imports the set store (registry.test.ts); a parsed AssumptionSet<InvestorV5Inputs> fits it.
type SetPreset = { id: string; label: string; inputs: Partial<InvestorV5Inputs>; investors?: boolean };
export type V5Set = {
  version: string;
  presets?: SetPreset[];
  scenarios?: AxisOption[];
  firmSizes?: FirmSizeTerms;
  inputs: InvestorV5Inputs;
};
type Numbers = Partial<Record<InvestorV5Key, number>>;

/** The cases the workbook edits. The Plan Case is the base values, so it has no column of its own. */
export const EDITABLE_CASES = ["downside", "upside"] as const;
export type EditableCase = (typeof EDITABLE_CASES)[number];
const CASE_LABEL: Record<"plan" | EditableCase, string> = { plan: "Plan Case (base)", downside: "Downside Case", upside: "Upside Case" };
const SIZES = ["small", "large"] as const;
type Size = (typeof SIZES)[number];

const SHEET = { readme: "Readme", assumptions: "Assumptions", sizes: "Firm sizes" } as const;
const FIRST_ROW = 6; // the first parameter row on the Assumptions and Firm sizes sheets
const VERSION_CELL = "B3"; // Readme: the set version the workbook was made from
const PLAN_COL = "D"; // Assumptions: the Plan Case (base) column
const CASE_SHORT: Record<"plan" | EditableCase, string> = { plan: "Plan", downside: "Downside", upside: "Upside" };
const SIZE_NAME: Record<Size | "medium", string> = { small: "Small", medium: "Medium", large: "Large" };
/** Firm sizes: the heading of a case's column for one size ("Downside Small"). */
const sizeHead = (c: "plan" | EditableCase, size: Size | "medium") => `${CASE_SHORT[c]} ${SIZE_NAME[size]}`;

const FONT = "Arial";
const BLUE = { argb: "FF0000FF" };
const GREY = { argb: "FF666666" };
const FOLLOW = { argb: "FF7A8CC2" }; // a formula that follows the plan: lighter than an own value
const INPUT_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF3FF" } };
const HEAD_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8ECF8" } };
// An input the case's modes leave unread: grey, with a note saying why (model review 2026-12-15, F7).
const UNUSED_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDEDED" } };
const UNUSED_FONT = { argb: "FF999999" };

/** Grey a cell the engine does not read under this case's modes, and say why. */
function markUnused(cell: ExcelJS.Cell, why: string | undefined): void {
  if (!why) return;
  cell.fill = UNUSED_FILL;
  cell.font = { name: FONT, color: UNUSED_FONT };
  cell.note = why;
}

/** Profile inputs a firm size may change (the engine's rule: no mix inputs). */
export const SIZE_KEYS: readonly InvestorV5Key[] = keysOfAxis("profile").filter((k) => !(MIX_KEYS as readonly string[]).includes(k));

const presetOf = (set: V5Set, id: string): SetPreset | undefined => (set.presets ?? []).find((p) => p.id === id);

/** The base numbers of a set, without the firm terms the parsed set carries in its inputs. */
export function baseNumbers(set: V5Set): Numbers {
  const { firmSizes: _drop, ...numbers } = set.inputs;
  void _drop;
  return numbers as Numbers;
}

/** A case's engine inputs: the base, the firm terms, then the case's preset (as the lab opens it). */
export function caseInputs(set: V5Set, caseId: "plan" | EditableCase): InvestorV5Inputs {
  return { ...set.inputs, ...(presetOf(set, caseId)?.inputs ?? {}) } as InvestorV5Inputs;
}

/** The set's own Small and Large terms (the Plan Case's). */
const setSizes = (set: V5Set): FirmSizeTerms => set.firmSizes ?? set.inputs.firmSizes ?? {};

/**
 * A case's own terms for one size: the terms in its preset's firm terms that
 * differ from the Plan Case's. The rest follow the Plan Case.
 */
export function caseOwnSize(set: V5Set, caseId: EditableCase, size: Size): Numbers {
  const terms = presetOf(set, caseId)?.inputs.firmSizes?.[size] as Numbers | undefined;
  if (!terms) return {};
  const plan = (setSizes(set)[size] ?? {}) as Numbers;
  const out: Numbers = {};
  for (const [k, v] of Object.entries(terms) as [InvestorV5Key, number][]) if (!(k in plan) || plan[k] !== v) out[k] = v;
  return out;
}

/** The values one size runs on in a case: the case's inputs with that size's terms over them. */
function sizeValues(set: V5Set, caseId: "plan" | EditableCase, size: Size): Numbers {
  const a = caseInputs(set, caseId);
  const { firmSizes, ...numbers } = a;
  return { ...(numbers as Numbers), ...((firmSizes?.[size] ?? {}) as Numbers) };
}

/** The cases a set holds, Plan first; a set without a Downside or Upside preset exports only what it has. */
export function casesOf(set: V5Set): ("plan" | EditableCase)[] {
  return ["plan", ...EDITABLE_CASES.filter((c) => presetOf(set, c))];
}

function nameOf(key: string): string {
  return catalogEntry(key)?.name ?? key;
}

function choiceNote(key: string): string {
  const choices = catalogEntry(key)?.builder?.choices;
  return choices?.length ? choices.map((c) => `${c.value} = ${c.label}`).join("; ") : "";
}

// ---------------------------------------------------------------------------
// Download
// ---------------------------------------------------------------------------

export type WorkbookMeta = { campaignName: string; versionLine: string; asOf: string };

/** The workbook for a set: assumptions to edit, firm sizes, and the results of each case. */
export async function buildModelWorkbook(set: V5Set, meta: WorkbookMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Spaarke";
  const at = new Date(meta.asOf);
  if (!Number.isNaN(at.getTime())) {
    wb.created = at;
    wb.modified = at;
  }
  const cases = casesOf(set);
  const editable = cases.filter((c): c is EditableCase => c !== "plan");
  const base = baseNumbers(set);

  // ----- Readme -----
  const rm = wb.addWorksheet(SHEET.readme);
  rm.getColumn(1).width = 26;
  rm.getColumn(2).width = 100;
  const title = rm.getCell("A1");
  title.value = "Spaarke financial model";
  title.font = { name: FONT, bold: true, size: 14 };
  const facts: [string, string][] = [
    ["Program", meta.campaignName],
    ["Set version", set.version],
    ["Model", meta.versionLine],
    ["Generated", meta.asOf],
  ];
  facts.forEach(([k, v], i) => {
    rm.getCell(`A${2 + i}`).value = k;
    rm.getCell(`A${2 + i}`).font = { name: FONT, bold: true };
    rm.getCell(`B${2 + i}`).value = v;
    rm.getCell(`B${2 + i}`).font = { name: FONT };
  });
  // VERSION_CELL must hold the version: the upload checks it against the live set.
  if (rm.getCell(VERSION_CELL).value !== set.version) throw new Error("Readme layout changed: the set version is not in " + VERSION_CELL);
  const guide = [
    "How to use this workbook",
    "1. Edit only the blue cells on the Assumptions and Firm sizes sheets. Every other cell is ignored on upload.",
    "2. The Plan Case column holds the base values: it is the official model used in the pitch deck and the Investment Opportunity.",
    `3. ${editable.map((c) => CASE_LABEL[c]).join(" and ") || "Other cases"}: dark blue numbers are the case's own values. Light blue cells are formulas that follow the Plan Case, so they change when you change the plan. Type a number to give the case its own value; put the formula back (for example =D7) to make it follow the plan again.`,
    "4. Firm sizes: each case has Small, Medium and Large columns. Medium is the case's own values from the Assumptions sheet. Plan Small and Large cells follow Plan Medium until you type a value; Downside and Upside Small and Large cells follow the Plan Case the same way.",
    "5. Units are those the model uses: money in USD thousands unless the Unit column says otherwise; percentages as points (8 means 8%).",
    "6. The Results sheets are values calculated when the workbook was generated. They do not recalculate in Excel.",
    "7. To apply changes: upload the workbook on the program's admin page, review the list of changes and their effect, then publish.",
    "8. Grey cells are inputs the case does not use under its current choices (for example the planned cost lines while the three levers are on). Each grey cell's note says why. A value typed there changes no result; the upload check flags it.",
    "Staff sensitivity cases (for example Neutral and Discount) are not in this workbook; they keep their own changes over the base values.",
  ];
  guide.forEach((line, i) => {
    const c = rm.getCell(`A${8 + i}`);
    c.value = line;
    c.font = { name: FONT, bold: i === 0 };
  });

  // ----- Assumptions -----
  const as = wb.addWorksheet(SHEET.assumptions, { views: [{ state: "frozen", xSplit: 2, ySplit: FIRST_ROW - 1 }] });
  as.getCell("A1").value = "Assumptions";
  as.getCell("A1").font = { name: FONT, bold: true, size: 14 };
  as.getCell("A2").value = "Blue cells are inputs; light blue cells follow the Plan Case. The Key column identifies each input on upload: do not change it, and do not add or remove rows.";
  as.getCell("A2").font = { name: FONT, italic: true, color: GREY };
  const caseCols = cases.map((c) => CASE_LABEL[c]);
  const head = as.getRow(FIRST_ROW - 1);
  head.values = ["Key", "Parameter", "Unit", ...caseCols, "Group", "Definition", "Choices"];
  head.font = { name: FONT, bold: true };
  head.eachCell((c) => (c.fill = HEAD_FILL));
  const order = orderedKeys();
  const planRow = new Map<string, number>();
  const unusedByCase = new Map(cases.map((c) => [c, inactiveInputs(caseInputs(set, c))]));
  order.forEach((key, i) => {
    const e = catalogEntry(key);
    const r = as.getRow(FIRST_ROW + i);
    r.values = [key, nameOf(key), e?.unit ?? ""];
    r.font = { name: FONT };
    planRow.set(key, r.number);
    cases.forEach((c, j) => {
      const cell = r.getCell(4 + j);
      const own = c === "plan" ? base[key] : (presetOf(set, c)?.inputs as Numbers | undefined)?.[key];
      // A case that does not set the input follows the plan: a live formula, so Excel updates it as the plan changes.
      cell.value = c === "plan" || own !== undefined ? (own ?? null) : { formula: `${PLAN_COL}${r.number}`, result: base[key] };
      cell.font = { name: FONT, color: c === "plan" || own !== undefined ? BLUE : FOLLOW };
      cell.fill = INPUT_FILL;
      markUnused(cell, unusedByCase.get(c)!.get(key));
    });
    r.getCell(4 + cases.length).value = e?.builder?.group ?? "";
    r.getCell(5 + cases.length).value = e?.definition ?? "";
    r.getCell(6 + cases.length).value = choiceNote(key);
  });
  as.getColumn(1).width = 22;
  as.getColumn(2).width = 44;
  as.getColumn(3).width = 18;
  cases.forEach((_, j) => (as.getColumn(4 + j).width = 16));
  as.getColumn(4 + cases.length).width = 22;
  as.getColumn(5 + cases.length).width = 80;
  as.getColumn(6 + cases.length).width = 40;

  // ----- Firm sizes -----
  // Per case: Small, Medium, Large. Medium is the case's own column on the Assumptions sheet, read live.
  // The Plan Case's Small and Large follow its Medium until given terms; a Downside or Upside cell follows
  // the Plan Case's term for that size, or the case's own Medium where the plan has none.
  const fs = wb.addWorksheet(SHEET.sizes, { views: [{ state: "frozen", xSplit: 3, ySplit: FIRST_ROW - 1 }] });
  fs.getCell("A1").value = "Firm sizes";
  fs.getCell("A1").font = { name: FONT, bold: true, size: 14 };
  fs.getCell("A2").value =
    "For each case, the Small and Large firm terms (blue) beside the Medium terms, which are that case's values on the Assumptions sheet. Light blue cells follow: a Plan Small or Large cell follows Plan Medium, and a Downside or Upside cell follows the Plan Case. Which firms are Small, Medium or Large is set by the firm mix rows on the Assumptions sheet.";
  fs.getCell("A2").font = { name: FONT, italic: true, color: GREY };
  const sh = fs.getRow(FIRST_ROW - 1);
  sh.values = ["Key", "Parameter", "Unit", ...cases.flatMap((c) => (["small", "medium", "large"] as const).map((z) => sizeHead(c, z)))];
  sh.font = { name: FONT, bold: true };
  sh.eachCell((c) => (c.fill = HEAD_FILL));
  const plan = setSizes(set);
  const sizeCol = (j: number, z: Size | "medium") => 4 + 3 * j + (z === "small" ? 0 : z === "medium" ? 1 : 2);
  const unusedBySize = new Map(cases.flatMap((c) => SIZES.map((z) => [`${c}-${z}`, inactiveInputs(sizeValues(set, c, z) as InvestorV5Inputs)] as const), ));
  SIZE_KEYS.forEach((key, i) => {
    const r = fs.getRow(FIRST_ROW + i);
    r.values = [key, nameOf(key), catalogEntry(key)?.unit ?? ""];
    r.font = { name: FONT };
    cases.forEach((c, j) => {
      const numbers = caseInputs(set, c) as Numbers;
      const medium = r.getCell(sizeCol(j, "medium"));
      medium.value = { formula: `${SHEET.assumptions}!$${colLetter(4 + j)}$${planRow.get(key)}`, result: numbers[key] };
      medium.font = { name: FONT, color: FOLLOW };
      markUnused(medium, unusedByCase.get(c)!.get(key));
      for (const size of SIZES) {
        const cell = r.getCell(sizeCol(j, size));
        const planOwn = plan[size]?.[key];
        const own = c === "plan" ? planOwn : caseOwnSize(set, c, size)[key];
        const follows = c === "plan" || planOwn === undefined ? `${colLetter(sizeCol(j, "medium"))}${r.number}` : `${colLetter(sizeCol(0, size))}${r.number}`;
        cell.value = own !== undefined ? own : { formula: follows, result: sizeValues(set, c, size)[key] };
        cell.font = { name: FONT, color: own !== undefined ? BLUE : FOLLOW };
        cell.fill = INPUT_FILL;
        markUnused(cell, unusedBySize.get(`${c}-${size}`)!.get(key));
      }
    });
  });
  fs.getColumn(1).width = 22;
  fs.getColumn(2).width = 44;
  fs.getColumn(3).width = 18;
  cases.forEach((_, j) => (["small", "medium", "large"] as const).forEach((z) => (fs.getColumn(sizeCol(j, z)).width = 16)));

  // ----- Results: every investor table, each case in turn -----
  const results = cases.map((c) => ({ id: c, tables: evaluateTables(DATA_TABLES, calculate(caseInputs(set, c)) as InvestorV5Outputs) }));
  const names = sheetNames(DATA_TABLES.map((t) => `Results - ${t.title}`));
  DATA_TABLES.forEach((t, ti) => {
    const ws = wb.addWorksheet(names[ti]);
    ws.getCell("A1").value = t.title;
    ws.getCell("A1").font = { name: FONT, bold: true, size: 14 };
    ws.getCell("A2").value = `Calculated ${meta.asOf.slice(0, 10)} from set ${set.version}. Values only: they do not recalculate in Excel.`;
    ws.getCell("A2").font = { name: FONT, italic: true, color: GREY };
    let width = 0;
    for (const { id, tables } of results) {
      const e = tables[ti];
      ws.addRow([]);
      const label = ws.addRow([CASE_LABEL[id]]);
      label.font = { name: FONT, bold: true, size: 12 };
      const h = ws.addRow(["Label", "Unit", ...e.columns]);
      h.font = { name: FONT, bold: true };
      h.eachCell((c) => (c.fill = HEAD_FILL));
      width = Math.max(width, e.columns.length);
      for (const row of e.rows) {
        const cells = e.columns.map((_, i) => {
          const v = row.cells[i];
          return v === null || v === undefined || (typeof v === "number" && !Number.isFinite(v)) ? null : v;
        });
        const r = ws.addRow([row.label, UNIT_WORDS[row.unit], ...cells]);
        r.font = { name: FONT, bold: Boolean(row.emphasis) };
        const fmt = UNIT_FORMATS[row.unit];
        cells.forEach((v, i) => {
          if (typeof v === "number" && fmt) r.getCell(3 + i).numFmt = fmt;
        });
      }
    }
    for (const n of t.notes) ws.addRow([`Note: ${n}`]).font = { name: FONT, italic: true, color: GREY };
    ws.getColumn(1).width = 48;
    ws.getColumn(2).width = 16;
    for (let c = 3; c < 3 + width; c++) ws.getColumn(c).width = 13;
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Inputs in catalog order, then any the catalog does not list. */
function orderedKeys(): InvestorV5Key[] {
  const listed = CATALOG.map((e) => e.id).filter((k) => (INVESTOR_V5_KEYS as readonly string[]).includes(k));
  const rest = INVESTOR_V5_KEYS.filter((k) => !listed.includes(k));
  return [...listed, ...rest];
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------

/** What an uploaded workbook says: the set it came from, and the blue cells. */
export type WorkbookValues = {
  sourceVersion: string;
  base: Numbers;
  /** Each case's own values; an input whose cell follows the plan is absent. */
  cases: Partial<Record<EditableCase, Numbers>>;
  /** The Plan Case's own Small and Large terms; a term whose cell follows Medium is absent. */
  sizes: Record<Size, Numbers>;
  /**
   * Each case's own Small and Large terms; a term whose cell follows is absent.
   * A case is absent when the workbook has no columns for it (one downloaded
   * before cases had their own firm terms).
   */
  caseSizes: Partial<Record<EditableCase, Record<Size, Numbers>>>;
};

export class WorkbookError extends Error {
  constructor(readonly problems: string[]) {
    super(problems.join("; "));
    this.name = "WorkbookError";
  }
}

const MAX_PROBLEMS = 20;

/** The formula of a cell, normalized ("D7"), or null for a plain value. */
function formulaOf(cell: ExcelJS.Cell): string | null {
  const v = cell.value as unknown;
  if (!v || typeof v !== "object") return null;
  const f = (v as { formula?: unknown; sharedFormula?: unknown }).formula ?? (v as { sharedFormula?: unknown }).sharedFormula;
  return typeof f === "string" ? f.replace(/[$\s=]/g, "").toUpperCase() : cell.type === ExcelJS.ValueType.Formula ? "" : null;
}

function numberAt(cell: ExcelJS.Cell): number | null | "bad" {
  let v = cell.value as unknown;
  // A formula cell: take its last calculated result.
  if (v && typeof v === "object" && ("formula" in (v as Record<string, unknown>) || "sharedFormula" in (v as Record<string, unknown>))) v = (v as { result?: unknown }).result;
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : "bad";
  if (typeof v === "string" && /^\s*-?\d+(\.\d+)?\s*$/.test(v)) return Number(v);
  return "bad";
}

const colLetter = (n: number): string => (n <= 26 ? String.fromCharCode(64 + n) : colLetter(Math.floor((n - 1) / 26)) + String.fromCharCode(65 + ((n - 1) % 26)));

/** Reads the blue cells of an uploaded workbook. Throws WorkbookError listing every problem found. */
export async function readModelWorkbook(data: ArrayBuffer | Buffer): Promise<WorkbookValues> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(data as ArrayBuffer);
  } catch {
    throw new WorkbookError(["This is not an Excel workbook (.xlsx)"]);
  }
  const problems: string[] = [];
  const rm = wb.getWorksheet(SHEET.readme);
  const as = wb.getWorksheet(SHEET.assumptions);
  const fs = wb.getWorksheet(SHEET.sizes);
  if (!rm || !as || !fs) throw new WorkbookError([`The workbook needs its ${Object.values(SHEET).join(", ")} sheets; download a fresh one`]);
  const sourceVersion = String(rm.getCell(VERSION_CELL).value ?? "").trim();
  if (!sourceVersion) problems.push(`The Readme sheet has lost its set version (cell ${VERSION_CELL})`);

  // Header row: which column holds which case.
  const head = as.getRow(FIRST_ROW - 1);
  const colOf = new Map<string, number>();
  head.eachCell((c, n) => colOf.set(String(c.value ?? "").trim(), n));
  const planCol = colOf.get(CASE_LABEL.plan);
  if (!planCol) problems.push(`The Assumptions sheet has lost its "${CASE_LABEL.plan}" column`);

  const base: Numbers = {};
  const cases: Partial<Record<EditableCase, Numbers>> = {};
  for (const c of EDITABLE_CASES) if (colOf.has(CASE_LABEL[c])) cases[c] = {};
  const seen = new Set<string>();
  // `follows`: the formulas that mean "the same as the base" for this cell; such a cell is left out of `into`.
  const read = (ws: ExcelJS.Worksheet, row: number, col: number, key: string, where: string, into: Numbers, follows: readonly string[] = []) => {
    const cell = ws.getRow(row).getCell(col);
    const f = formulaOf(cell);
    if (f !== null && follows.includes(f)) return;
    const v = numberAt(cell);
    if (v === null) problems.push(`${where} ${cell.address}: ${nameOf(key)} is empty`);
    else if (v === "bad") problems.push(`${where} ${cell.address}: ${nameOf(key)} is not a number`);
    else if ((INVESTOR_V5_INTEGER_KEYS as readonly string[]).includes(key) && !Number.isInteger(v)) problems.push(`${where} ${cell.address}: ${nameOf(key)} must be a whole number`);
    else into[key as InvestorV5Key] = v;
  };

  for (let r = FIRST_ROW; r <= as.rowCount; r++) {
    const key = String(as.getRow(r).getCell(1).value ?? "").trim();
    if (!key) continue;
    if (!(INVESTOR_V5_KEYS as readonly string[]).includes(key)) {
      problems.push(`Assumptions row ${r}: "${key}" is not a model input`);
      continue;
    }
    if (seen.has(key)) {
      problems.push(`Assumptions row ${r}: ${nameOf(key)} appears twice`);
      continue;
    }
    seen.add(key);
    if (planCol) read(as, r, planCol, key, "Assumptions", base);
    for (const c of EDITABLE_CASES) {
      const col = colOf.get(CASE_LABEL[c]);
      if (col && planCol) read(as, r, col, key, "Assumptions", cases[c]!, [`${colLetter(planCol)}${r}`]);
    }
  }
  // A workbook downloaded before engine 05.09 to 05.23 has no rows for that release's inputs: they keep the live set's values.
  const later: readonly string[] = [...V5_0509_KEYS, ...V5_0510_KEYS, ...V5_0511_KEYS, ...V5_0512_KEYS, ...V5_0513_KEYS, ...V5_0514_KEYS, ...V5_0515_KEYS, ...V5_0517_KEYS, ...V5_0518_KEYS, ...V5_0519_KEYS, ...V5_0521_KEYS, ...V5_0523_KEYS, ...V5_0524_KEYS];
  const missing = INVESTOR_V5_KEYS.filter((k) => !seen.has(k) && !later.includes(k));
  if (missing.length) problems.push(`The Assumptions sheet is missing ${missing.length === 1 ? "a row" : `${missing.length} rows`}: ${missing.slice(0, 5).map(nameOf).join(", ")}${missing.length > 5 ? " and more" : ""}`);

  // Firm sizes: columns by heading. A workbook from before per-case terms has "Small", "Medium (base)" and "Large".
  const sizeColOf = new Map<string, number>();
  fs.getRow(FIRST_ROW - 1).eachCell((c, n) => sizeColOf.set(String(c.value ?? "").trim(), n));
  const colFor = (c: "plan" | EditableCase, z: Size | "medium") =>
    sizeColOf.get(sizeHead(c, z)) ?? (c === "plan" ? sizeColOf.get(z === "medium" ? "Medium (base)" : SIZE_NAME[z]) : undefined);
  const sizes: Record<Size, Numbers> = { small: {}, large: {} };
  const caseSizes: Partial<Record<EditableCase, Record<Size, Numbers>>> = {};
  const sizeCases = EDITABLE_CASES.filter((c) => colFor(c, "small") && colFor(c, "large") && colFor(c, "medium"));
  for (const c of sizeCases) caseSizes[c] = { small: {}, large: {} };
  const planMedium = colFor("plan", "medium");
  if (!planMedium || !colFor("plan", "small") || !colFor("plan", "large")) problems.push("The Firm sizes sheet has lost its Plan Small, Medium or Large column; download a fresh workbook");
  const sizeSeen = new Set<string>();
  for (let r = FIRST_ROW; r <= fs.rowCount && planMedium; r++) {
    const key = String(fs.getRow(r).getCell(1).value ?? "").trim();
    if (!key) continue;
    if (!SIZE_KEYS.includes(key as InvestorV5Key)) {
      problems.push(`Firm sizes row ${r}: "${key}" is not a firm profile input`);
      continue;
    }
    if (sizeSeen.has(key)) continue;
    sizeSeen.add(key);
    for (const size of SIZES) {
      read(fs, r, colFor("plan", size)!, key, "Firm sizes", sizes[size], [`${colLetter(planMedium)}${r}`]);
      for (const c of sizeCases) {
        const follows = [`${colLetter(colFor("plan", size)!)}${r}`, `${colLetter(colFor(c, "medium")!)}${r}`];
        read(fs, r, colFor(c, size)!, key, "Firm sizes", caseSizes[c]![size], follows);
      }
    }
  }

  if (problems.length) throw new WorkbookError(problems.length > MAX_PROBLEMS ? [...problems.slice(0, MAX_PROBLEMS), `and ${problems.length - MAX_PROBLEMS} more`] : problems);
  return { sourceVersion, base, cases, sizes, caseSizes };
}

/**
 * The patch a case or size keeps over the new base: its own values. One that
 * equals the new base is dropped unless the case already set that input, so
 * typing the plan's value into a following cell changes nothing.
 */
function patchOver(newBase: Numbers, own: Numbers, pinned: readonly string[], allowed: readonly InvestorV5Key[]): Numbers {
  const out: Numbers = {};
  for (const k of allowed) {
    const v = own[k];
    if (v === undefined) continue;
    if (pinned.includes(k) || v !== newBase[k]) out[k] = v;
  }
  return out;
}

/**
 * The raw set to publish: the source set with the workbook's values applied,
 * under a new version and approval date. Staff-only presets and scenarios are
 * kept as they are; the Downside and Upside scenarios on the scenario bar keep
 * the keys they hold, set to the case's new values. The result still has to
 * pass `parseAssumptionSet` (the route runs it).
 */
export function applyModelWorkbook(source: V5Set, values: WorkbookValues, next: { version: string; approvedAt: string }): Record<string, unknown> {
  const newBase = { ...baseNumbers(source), ...values.base };
  const old = setSizes(source);
  const firmSizes: FirmSizeTerms = {};
  for (const size of SIZES) {
    const patch = patchOver(newBase, values.sizes[size], Object.keys(old[size] ?? {}), SIZE_KEYS);
    if (Object.keys(patch).length) firmSizes[size] = patch;
  }
  const presets = (source.presets ?? []).map((p): SetPreset => {
    if (p.id === "plan") return { ...p, inputs: {} };
    const c = p.id as EditableCase;
    const edited = values.cases[c];
    const { firmSizes: oldTerms, ...numbers } = p.inputs;
    const inputs: Partial<InvestorV5Inputs> = edited ? patchOver(newBase, edited, Object.keys(numbers), INVESTOR_V5_KEYS) : { ...numbers };
    const own = values.caseSizes[c];
    if (!own) {
      // No firm term columns for this case (an older workbook): its terms stay as they were.
      if (oldTerms) inputs.firmSizes = oldTerms;
      return { ...p, inputs };
    }
    // The case's own terms over the new Plan Case terms; a term equal to what the case would follow anyway is dropped.
    const caseNumbers = { ...newBase, ...inputs } as Numbers;
    const terms: FirmSizeTerms = {};
    let ownTerms = false;
    for (const size of SIZES) {
      const follows = { ...caseNumbers, ...((firmSizes[size] ?? {}) as Numbers) };
      const patch = patchOver(follows, own[size], Object.keys(caseOwnSize(source, c, size)), SIZE_KEYS);
      if (Object.keys(patch).length) ownTerms = true;
      const full = { ...(firmSizes[size] ?? {}), ...patch };
      if (Object.keys(full).length) terms[size] = full;
    }
    if (ownTerms) inputs.firmSizes = terms;
    return { ...p, inputs };
  });
  const resolved = (id: string): Numbers | null => {
    if (id === "plan") return newBase;
    if (!values.cases[id as EditableCase]) return null;
    const { firmSizes: _terms, ...numbers } = presets.find((p) => p.id === id)?.inputs ?? {};
    void _terms;
    return { ...newBase, ...(numbers as Numbers) };
  };
  const caseTerms = (id: string) => presets.find((p) => p.id === id)?.inputs.firmSizes;
  const scenarios = source.scenarios?.map((s) => {
    const caseValues = resolved(s.id);
    if (!caseValues) return s;
    const inputs: Partial<InvestorV5Inputs> = {};
    for (const k of Object.keys(s.inputs) as InvestorV5Key[]) if (k !== ("firmSizes" as string)) inputs[k] = caseValues[k] ?? newBase[k];
    // A scenario-axis key the case now changes is added, so the scenario bar matches the case.
    if (s.id !== "plan") for (const k of keysOfAxis("scenario")) if (caseValues[k] !== undefined && caseValues[k] !== newBase[k]) inputs[k] = caseValues[k];
    // The case's own firm terms ride on its scenario too, so the scenario bar and the Builder apply them.
    const terms = s.id === "plan" ? undefined : caseTerms(s.id);
    if (terms) inputs.firmSizes = terms;
    return { ...s, inputs };
  });
  const { firmSizes: _carried, ...rest } = source;
  void _carried;
  return {
    ...rest,
    version: next.version,
    status: "reconciled",
    approvedAt: next.approvedAt,
    presets,
    ...(scenarios ? { scenarios } : {}),
    ...(Object.keys(firmSizes).length ? { firmSizes } : {}),
    inputs: newBase,
  };
}

// ---------------------------------------------------------------------------
// The confirmation
// ---------------------------------------------------------------------------

/** `unused`: the change is to an input the case's modes leave unread, and why; it changes no result (F7). */
export type ModelChange = { area: string; key: string; name: string; unit: string; from: number | null; to: number | null; unused?: string; };

/** Every value that differs between two sets, as each case and firm size resolves it. */
export function modelChanges(before: V5Set, after: V5Set): ModelChange[] {
  const out: ModelChange[] = [];
  const push = (area: string, a: Numbers, b: Numbers, keys: readonly InvestorV5Key[]) => {
    const unused = inactiveInputs(b as InvestorV5Inputs);
    for (const k of keys) {
      const from = a[k] ?? null;
      const to = b[k] ?? null;
      if (from === to) continue;
      const why = unused.get(k);
      out.push({ area, key: k, name: nameOf(k), unit: catalogEntry(k)?.unit ?? "", from, to, ...(why ? { unused: why } : {}) });
    }
  };
  const keys = orderedKeys();
  push(CASE_LABEL.plan, baseNumbers(before), baseNumbers(after), keys);
  for (const c of EDITABLE_CASES) {
    if (!presetOf(before, c) || !presetOf(after, c)) continue;
    push(CASE_LABEL[c], caseInputs(before, c) as Numbers, caseInputs(after, c) as Numbers, keys);
  }
  for (const size of SIZES) push(`${SIZE_NAME[size]} firms`, sizeValues(before, "plan", size), sizeValues(after, "plan", size), SIZE_KEYS);
  for (const c of EDITABLE_CASES) {
    if (!presetOf(before, c) || !presetOf(after, c)) continue;
    for (const size of SIZES) push(`${SIZE_NAME[size]} firms, ${CASE_LABEL[c]}`, sizeValues(before, c, size), sizeValues(after, c, size), SIZE_KEYS);
  }
  return out;
}

export type HeadlineRow = { label: string; unit: string; from: number | string | null; to: number | string | null };

/** The headline metrics of a case before and after, from the Summary report's own table. */
export function headlineImpact(before: V5Set, after: V5Set, caseId: "plan" | EditableCase = "plan"): HeadlineRow[] {
  const table = dataTableById("summary.headline-metrics");
  if (!table) return [];
  const [a] = evaluateTables([table], calculate(caseInputs(before, caseId)));
  const [b] = evaluateTables([table], calculate(caseInputs(after, caseId)));
  return a.rows.map((r, i) => ({ label: r.label, unit: r.unit, from: r.cells[0] ?? null, to: b.rows[i]?.cells[0] ?? null }));
}

/** The next free version for today: "2026-12-16", then "2026-12-16b", "2026-12-16c" and on. */
export function nextSetVersion(today: string, taken: readonly string[]): string {
  if (!taken.includes(today)) return today;
  for (let i = 1; i < 26; i++) {
    const v = `${today}${String.fromCharCode(97 + i)}`;
    if (!taken.includes(v)) return v;
  }
  throw new Error("Too many versions today");
}
