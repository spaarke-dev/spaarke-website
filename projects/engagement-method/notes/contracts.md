# Contracts between tracks

Task 001, 2026-12-08. The interfaces every Engagement Method task builds to. A change to this file is agreed by message between the tracks before code changes. Names follow the existing code (`Campaign`, `Member`, `InvestorAccess`, `MaterialName`, `investorRequest`). No figures, names or keys here.

## File ownership (for parallel work)

| Area | Owner | Files |
|---|---|---|
| Engines and lab components | Track B, website-update-r3 (task 007) | `src/lib/scenario/investor.ts`, `investor-dilution.ts`, `member.ts`, `src/lib/scenario/types.ts`, `src/components/scenario/**` |
| Records, access, entry, content | Track A (tasks 002 to 006) | `src/lib/engagement/**` except the scenario store, `src/lib/market/**`, `src/app/api/investor/**`, `src/app/i/**`, `src/app/mcp/i/**`, admin pages |
| Assumption sets and scenario store | Track A (task 008) | `src/lib/scenario/store.ts`, `assumption-sets.ts`, `src/app/api/engagement/scenarios/**`, `scripts/engagement-upload.mjs` |
| Workspace shell | Track A (task 010) | `src/app/investor/layout.tsx`, `src/components/engagement/**`, `src/components/investor/AiPane.tsx` |
| Acceptance suite | Track A (task 009); every task adds a section | `scripts/check-engagement.mts` |

Shared by agreement only: `src/lib/market/tables.ts` (each task adds its own table line), `package.json` (scripts; Track B adds no dependencies without saying so).

## C1 Engagement records (task 002)

```ts
// src/lib/market/campaigns.ts
export const CAMPAIGN_KINDS = ["outreach", "event", "linkedin", "website", "raise", "member", "corporate", "other"] as const;

// src/lib/engagement/records.ts
export type ProgramType = "investor" | "member" | "corporate";
export function programType(c: Pick<Campaign, "kind">): ProgramType | null; // raise -> investor; member; corporate; else null

export type Disposition = "aligned" | "potentially-aligned" | "deferred" | "not-aligned";
export type Engagement = {
  programSlug: string;          // the campaign
  id: string;                   // 12 random hex, never derived from a name or domain
  type: ProgramType;
  organizationId?: string;      // MaOrganizations, when known
  domain?: string;              // the grouping key when there is no organization; absent for a personal address
  soloContactId?: string;       // set for an engagement of one (personal email service)
  name: string;                 // display: organization name, else domain, else the person's name
  stage?: string;               // stage ID from MaStages
  owner?: string;               // Spaarke owner (admin principal name)
  disposition?: { state: Disposition; rationale: string; nextAction?: string; by: string; at: string };
  diligence?: { openedAt: string; openedBy: string; reason: string; closedAt?: string; closedBy?: string };
  mloAccess?: ("law" | "corporate")[]; // FR-35, Phase 2
  createdAt: string;
  updatedAt: string;
};
// Table MaEngagements: partition = programSlug, row key = id.
// Index rows in the same table: partition "by-key:<programSlug>", row key = organizationId | "d:<domain>" | "c:<contactId>" -> { id }.

export async function getEngagement(programSlug: string, id: string): Promise<Engagement | null>;
export async function listEngagements(programSlug: string): Promise<Engagement[]>;
export async function engagementFor(campaign: Campaign, contact: Contact, now?: Date): Promise<Engagement>; // find or create by the grouping rule
export type Participant = { contactId: string; name: string; initials: string; active: boolean };
export async function participantsOf(e: Engagement): Promise<Participant[]>;
export function initialsFor(c: Pick<Contact, "name" | "email">): string; // "Ada Lovelace" -> "AL"; else first letter of the email, upper case
```

- **Grouping rule:** the contact's `organizationId`, else the email domain via `organizationIdForDomain` unless the domain is a personal email service (`shared-inbox.ts` / `keys.ts` helpers), in which case an engagement of one.
- `Member` gains `engagementId?: string`. Every path that creates a member sets it. A backfill sets it for existing members (idempotent).
- Every change to stage, disposition, diligence or MLO access writes an activity (`activity.ts`) and, for disposition and diligence, an audit entry.

## C2 Access (task 003)

```ts
// src/lib/engagement/authorize.ts
export type Actor =
  | { kind: "participant"; access: InvestorAccess; engagement: Engagement }
  | { kind: "staff"; principal: Principal };            // the admin principal from src/lib/market/principal.ts
export type ResourceClass = "public" | "introductory" | "diligence" | "organization" | "private-draft" | "internal";
export type Resource =
  | { class: "introductory"; programSlug: string }
  | { class: "diligence"; programSlug: string; engagementId: string }
  | { class: "organization"; programSlug: string; engagementId: string }
  | { class: "private-draft"; programSlug: string; engagementId: string; ownerContactId: string }
  | { class: "internal"; programSlug: string }          // for example the dilution view
  | { class: "public" };
export type Action = "read" | "write" | "share";
export function authorize(actor: Actor, action: Action, resource: Resource): boolean;
export async function actorFromRequest(request: Request): Promise<Actor | null>;
```

- `investorRequest` (`src/lib/market/investor-api.ts`) builds the `Actor` and is the only way an investor API route gets one. Its options require `action` and `resource: (actor) => Resource`, and it calls `authorizeAudited` before the handler runs; a refusal is `investorFail(404, "NOT_FOUND")`. A route that touches a finer resource (a diligence file, a draft) calls `authorize` again for it. The page and the connector call `actorFor(access)` and `authorize` themselves. Helpers: `introductory(access)`, `ownOrganization(actor)`, `isDiligenceOpen(e)`. (Task 003, 2026-12-08.)
- A member from before engagements is given one by `actorFor` on first use, and by the daily backfill.
- Rules: a participant reads introductory resources of their program; organization resources of their own engagement only; diligence only when `engagement.diligence` is open; private drafts only their own; never internal. Staff with the investor role read everything; write per admin route.
- A stage never grants access. Audit: refusals and grants for `diligence` and `internal`.

## Entry (tasks 004, 005)

- **Transfer code:** `/i/t/<code>`; 24 random bytes base64url (32 characters, the length `telemetry-redact.ts` blanks), stored as a SHA-256 hash in `MaInvestorAlerts` partition `transfer` with expiry (10 minutes) and `usedAt` (ETag update, so a race opens one session); redeems once into `inv_s`. `src/lib/engagement/transfer.ts`; purged daily. (Task 004.)
- **Connector key:** `/mcp/i/<connectorKey>`; per participant, derived rather than stored: HMAC-SHA256 under `INVESTOR_SESSION_SECRET` of campaign, contact and `connectorGen`, cut to 32 characters, so the page can show it on every load without keeping it. The member keeps `connectorKeyHash`, `connectorGen`, `connectorKeyOff`; index `MaInvestorAlerts` partition `connector`, row key = key hash -> member. New key: generation + 1, old index row removed. The personal key no longer opens the connector. `src/lib/engagement/connector-keys.ts`, route `POST /api/investor/connector {action: "off" | "new"}`. (Task 004.)
- **Key reset (amended 2026-12-08, task 005):** no session generation number. The sealed `inv_s` already carries the personal key, and every request checks it against the brief row and `Member.briefKeyHash`. A reset writes a new brief row with a new key, moves `briefKeyHash` to it and deletes the old row, so the old link, its sessions, its transfer codes (which carry `keyHash`) and its connector address (generation + 1, old index row removed; an "off" connector stays off) all stop at once. The new link goes by email. `resetMemberKey` in `src/lib/engagement/sharing.ts`; admin route `POST /api/admin/campaigns/<slug>/members/<contactId>/new-key`; "New key" on the campaign page's member row; audit `member.key_reset`.
- **Sharing record:** `MaInvestorAlerts`, partition `seen:<keyHash>`, row key `<deviceHash>`; holds the countries, first and last seen. Written by `POST /api/investor/session` (the renewal on each page load), at most once an hour per device unless the country is new. Kept 7 days, purged by the daily report. Device cookie `inv_d` (random, 32 characters, 1 year, httpOnly). Country from `x-azure-clientipcountry`, `cf-ipcountry` or `x-country` when a proxy sends one; Static Web Apps sends none, so until then only the device count applies. Alert `sharing` (more than 3 devices, or 2 countries, in 7 days) once per key per week, guard row in partition `sharing`.

## C3 Workspace shell (task 010)

```tsx
// src/components/engagement/Shell.tsx
type ShellProps = {
  type: ProgramType;
  engagementName: string;
  participants: Participant[];
  stage: { label: string; next?: { label: string; href: string } } | null;
  nav: { id: string; label: string; href: string }[];  // per program type; Phase 1 investor: overview, thesis, lab, fit, diligence, meet
  secondary: { id: string; label: string; href?: string; onClickId?: string }[]; // Share, Use your own AI
  assistant: React.ReactNode;                            // the companion (AiPane)
  children: React.ReactNode;
};
```

- `src/app/investor/layout.tsx` renders `Shell` and not the site header, announcement bar or audience toggle; the footer is `src/components/engagement/Footer.tsx` (privacy, terms).
- Views are routes under `/investor`: `/investor` (overview), `/investor/thesis`, `/investor/lab`, `/investor/fit`, `/investor/diligence`, `/investor/meet`. Phase 2 adds `/member/**` and `/legal/**` with the same shell.
- The assistant companion keeps its conversation across views (state in the layout, not the page).

## C4 Scenarios (tasks 007 and 008)

### Engines (Track B)

```ts
// src/lib/scenario/types.ts
export type EngineId = "investor" | "member";
export type EngineModule<I, O> = {
  ENGINE_VERSION: string;                                   // "investor-v4", "mlo-v3"
  validate(inputs: I): void;                                // throws Error with a readable message
  calculate(inputs: I): O;                                  // pure; all views' outputs the server stores
  migrate(fromVersion: string, inputs: unknown, baseline: I): I; // merge over baseline, validate; throws on unknown version
};
// src/lib/scenario/investor.ts   exports an EngineModule<InvestorInputs, InvestorOutputs> as `investorEngine` plus the per-view functions
// src/lib/scenario/investor-dilution.ts  the dilution calculation; imported only by internal code
// src/lib/scenario/member.ts     exports `memberEngine` (EngineModule<MemberInputs, MemberOutputs>); never imports investor code
```

- No default figures in any module or test fixture in git. Tests use synthetic fixtures. The parity test reads the private v07 package from `SCENARIO_PARITY_PACKAGE` (a local path) and skips when unset.

### Assumption sets (Track A, task 008)

```ts
// blob: private-investor/<programSlug>/assumptions/<engine>/<version>.json, pointer .../<engine>/current.json { version }
export type AssumptionSet<I> = {
  engine: EngineId;
  engineVersion: string;               // must equal the engine's ENGINE_VERSION, or be migrated on load
  version: string;                     // "2026-12-08", "2026-12-08b"
  status: "unreconciled" | "reconciled";
  audience?: "law" | "corporate";      // member sets only; one set per audience
  activationCase?: "immediate" | "phased"; // investor sets only
  disclosure?: string;                 // text shown when phased
  inputs: I;
};
export async function currentSet<I>(programSlug: string, engine: EngineId, audience?: "law" | "corporate"): Promise<AssumptionSet<I> | null>;
```

### Components (Track B)

```tsx
<InvestorLab
  value={inputs} baseline={set.inputs} onChange={(next) => ...}
  status={set.status}                    // banner when "unreconciled"
  disclosure={set.activationCase === "phased" ? set.disclosure : undefined} // generic fallback when phased and absent
  views={[...]}                          // host-only allow-list; no UI to choose views
  extraViews={staff ? [<InvestorDilution .../>] : undefined}
  readOnly={false}
  onShareRequest={(snapshot) => ...}     // optional; button hidden when absent
/>
<MemberLab audience="law" | "corporate" value baseline onChange status readOnly onShareRequest />  // audience fixed; remount on change
```

- Reset returns to `baseline`. Validation messages show in the component. CSV and JSON downloads are client-side.
- `snapshot` is `{ schemaVersion: 1; engineVersion; engine; audience?; inputs; createdAt }` (the package's `shared/scenario.ts`, renamed field `modelVersion` to `engineVersion`).

### Scenario store (Track A, task 008)

```ts
// Table MaScenarios: partition = "<programSlug>:<engagementId>"
//   row "work:<contactId>:<engine>"  { engineVersion, inputs (JSON), updatedAt }   private working copy, ETag concurrency
//   row "snap:<id>"                  { engine, engineVersion, audience?, inputs, outputs (server recompute), author, visibility: "engagement", createdAt }  immutable
// Routes (all through investorRequest + authorize):
//   GET  /api/engagement/scenarios/work?engine=investor        -> working copy (migrated if older engine)
//   PUT  /api/engagement/scenarios/work  { engine, inputs, etag } -> saved; 409 on stale etag
//   POST /api/engagement/scenarios/share { engine, inputs }     -> snapshot (outputs recomputed on the server)
//   GET  /api/engagement/scenarios/shared?engine=investor       -> the engagement's snapshots
```

- Inputs and outputs never go to logs or telemetry.

As built (task 008, 2026-12-08):
- Sets: `src/lib/scenario/assumption-sets.ts`. The `<engine>` folder is `investor`, `investor-dilution` (staff only) or `member-law` / `member-corporate`. A set must carry the engine version the site runs; one for another version does not load (re-upload it) rather than being migrated, since a set has no baseline to migrate over. `parseAssumptionSet` checks every input with the engine, presets merged over the set, and the reference tables; its errors name fields, never figures. `scripts/engagement-upload.mts` (`npm run engagement:upload -- <program> assumptions <file> [--check]`) is TypeScript, not `.mjs`, so it can use the engines.
- Store: `src/lib/scenario/store.ts`; routes `src/app/api/engagement/scenarios/{work,share,shared}`. The engine a request names must be the program's own (`engineForProgram`: raise to investor, member to MLO law, corporate to MLO corporate); anything else is 404. Working copy resource: `private-draft` owned by the participant (`ownDraft`); share and list: `organization` (`ownOrganization`). Inputs are merged over the current set with the engine's `migrate`, so unknown fields drop and a set must be published before saving (409 `NO_SET`). JSON over 30,000 characters goes in numbered properties. `listShared` returns each snapshot as stored plus `openInputs` (its inputs over today's set) and `olderEngine`.

## C5 Assistant (task 016; tools in Phase 3)

```ts
// sent with each chat request from the shell
type ViewContext = { view: "overview" | "thesis" | "lab" | "fit" | "diligence" | "meet"; slide?: number; labView?: string };
```

- The chat route validates the context with `authorize` (for example, no `diligence` context before diligence opens) and adds it to the system prompt. Citations carry `{ href }` within the workspace.
- Phase 3 tools: `get_context`, `preview_change`, `run_model`, `go_to_view`. Each is authorized, validates field names and ranges, and returns a diff; changes apply only after the user confirms.

## C6 Content approval (task 006)

```ts
// MaInvestorMaterial rows gain:
status: "draft" | "approved";          // existing rows: approved
audience: { program: ProgramType; class: "introductory" | "diligence" | "organization" };  // existing rows: investor, introductory
export async function approvedMaterial(programSlug: string, cls: ResourceClass): Promise<Record<MaterialName, MaterialText>>;
```

- Pages, `materialBrief` (the chat) and the connector read only `approvedMaterial`.

### C4 amendments agreed 2026-12-08 (task 007, PR 283)

1. `extraViews` takes objects `{ id, title, description, content }`, not elements; staff pages pass `dilutionView({ value, baseline, onChange })` from `src/components/scenario/investor/InvestorDilution.tsx`. Dilution has its own inputs (`DilutionInputs`: investorOwnership, memberEquityPool), not in `InvestorInputs`. They live in a separate staff-only assumption set (engine id `investor-dilution`, resource class `internal`), never in the investor set.
2. `InvestorLab` gains optional `presets?: { id; label; inputs: Partial<InvestorInputs> }[]` (applied over the baseline), `reference?: { roles; indirect }` (staffing tables in the central budget view), and `view` / `onViewChange` (assistant context, C5). `MemberLab` gains `view` / `onViewChange`. `AssumptionSet` gains optional `presets` and `reference` for the investor engine; both hidden when absent. They are figures, so they come from the private set only.
3. Disclosure: the component treats `activationRamp > 1` as phased; it shows the set's `disclosure` when given, else a generic line, and shows a given disclosure even when not phased.

Notes: `MemberInputs.kind` mirrors the engine; `MemberLab` forces it to `audience`, and `migrate` takes it from the baseline. Each lab root sets `data-tone="light"`. Track B's checks are `npm run test:scenario` (synthetic fixtures, import-graph test, parity with `SCENARIO_PARITY_PACKAGE`); task 009 calls it from the engagement suite.

### Amendments for the shared report library (2026-12-13, BP-03)

The shared financial report library ([scenario-lab-reporting/notes/contracts.md](../../scenario-lab-reporting/notes/contracts.md), L1 to L8) extends C4, C5 and C6. Existing behavior is unchanged until each piece lands.

1. **C4 snapshots.** `Snapshot<T>` and the `snap:<id>` row gain the L2 fields: snapshot id, parent id, lifecycle, set id and model version, axis selections with versions, overrides, input and output hashes, as-of, approval and disclosures. Existing rows stay readable and are treated as exploratory with no parent.
2. **C4 components.** `InvestorLab` (and later `MemberLab`) take a report and exhibit selection; the eleven investor view ids stay as evidence ids.
3. **C5 view context.** `ViewContext` gains `report` and `exhibit` beside `labView`; the assistant cites exhibit ids.
4. **C6 audience.** Material audience classes become inputs to the library's audience policy (L5). Approved material may reference an exhibit id in place of typing a figure; `plan:revenue` is the first such binding.
5. **File ownership.** `src/lib/reports/` and `src/components/reports/` belong to BP-03; other projects add exhibits through a registry change.
## Acknowledgements

- Track B (website-update-r3): C4 acknowledged 2026-12-08 with the three amendments above; task 007 in PR 283 (feat/scenario-engines, b5adb24), open against main, merge is Ralph's call.
