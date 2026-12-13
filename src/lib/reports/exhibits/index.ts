/**
 * Built-in exhibits, in registration order. Add new exhibits here; the
 * registry loads this list once.
 */
import type { ExhibitDef } from "../types";
import { networkAnnualRevenue } from "./network-annual-revenue";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BUILT_IN_EXHIBITS: ExhibitDef<any>[] = [networkAnnualRevenue];
