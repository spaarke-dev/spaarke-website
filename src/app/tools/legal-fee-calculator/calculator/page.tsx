import type { Metadata } from "next";
import { Calculator } from "@/components/fee-calculator/Calculator";
import { Frame } from "@/components/fee-calculator/Frame";
import { AudienceProvider } from "@/components/services/audience";
import { isAudience } from "@/components/services/audience-types";
import { page } from "@/content/fee-calculator";
import { LINK_CAPTURE_SCRIPT } from "@/lib/fee-calculator/link";
import { readPublishedFees } from "@/lib/fee-calculator/published";
import { trackException } from "@/lib/logger";

export const metadata: Metadata = {
  title: page.title,
  description: page.intro.firm,
  // Not in the menu, the sitemap or search until the owner approves the launch.
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ audience?: string | string[] }> };

export default async function CalculatorPage({ searchParams }: Props) {
  const raw = (await searchParams).audience;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const fromUrl = isAudience(value);
  const { config, inHouse } = await readPublishedFees((error, source) =>
    trackException(error, { area: "fee-calculator-config", source }),
  );
  return (
    <AudienceProvider initial={fromUrl ? value : "firm"} fromUrl={fromUrl}>
      <script dangerouslySetInnerHTML={{ __html: LINK_CAPTURE_SCRIPT }} />
      <Frame view="calculator">
        <Calculator config={config} inHouseStart={inHouse} />
      </Frame>
    </AudienceProvider>
  );
}
