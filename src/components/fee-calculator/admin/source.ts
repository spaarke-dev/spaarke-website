import type { FeeDoc, FeeSource } from "@/lib/fee-calculator/fees";

export function withSource(doc: FeeDoc, key: string, source: FeeSource | null): FeeDoc {
  const sources = { ...doc.sources };
  if (source) sources[key] = source;
  else delete sources[key];
  return { ...doc, sources };
}
