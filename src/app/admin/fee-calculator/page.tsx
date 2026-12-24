import type { Metadata } from "next";
import { EmptyState } from "@/components/admin/EmptyState";
import { FeeAdmin } from "@/components/fee-calculator/admin/FeeAdmin";
import { feeAdminState } from "@/lib/fee-calculator/api";
import { requireAdmin } from "@/lib/market/auth";
import { isMarketConfigured } from "@/lib/market/tables";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Fee calculator", robots: { index: false, follow: false } };

/** Edit and publish the legal fee calculator's figures. Any admin (owner, 2026-12-24). */
export default async function FeeCalculatorAdminPage() {
  const access = await requireAdmin("/admin/fee-calculator");
  if (access.status !== "ok") return null;
  if (!isMarketConfigured()) {
    return <EmptyState title="Storage is not configured">Set STORAGE_ACCOUNT_CONNECTION to edit the fees.</EmptyState>;
  }
  return <FeeAdmin initial={await feeAdminState()} />;
}
