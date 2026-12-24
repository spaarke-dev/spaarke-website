import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ audience?: string | string[] }> };

/**
 * The tool's main address. It forwards to the Calculator, with a temporary
 * redirect, until the Dashboard view exists and takes this place.
 */
export default async function LegalFeeCalculator({ searchParams }: Props) {
  const { audience } = await searchParams;
  const q = typeof audience === "string" ? `?${new URLSearchParams({ audience })}` : "";
  redirect(`/tools/legal-fee-calculator/calculator${q}`);
}
