import type { Metadata } from "next";
import { HomePage } from "@/components/home/HomePage";
import { isAudience } from "@/components/services/audience-types";

// Rendered per request: `?audience=` is read for the first paint.
export const dynamic = "force-dynamic";

const description =
  "Spaarke delivers managed legal operations on its Legal Operations Intelligence platform: the agreed business operations behind legal work, for law firms and corporate legal departments, in the AI platform your organization chooses.";

export const metadata: Metadata = {
  title: { absolute: "Spaarke: Legal Operations Intelligence and managed legal operations" },
  description,
};

type Props = { searchParams: Promise<{ audience?: string | string[] }> };

/**
 * Home, release 2 (2026-11-30). Copy: src/content/home/r2.ts. The audience
 * versions have their own links with their own previews: /lawfirm and
 * /corporate (src/app/lawfirm, src/app/corporate).
 */
export default async function Home({ searchParams }: Props) {
  const raw = (await searchParams).audience;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const fromUrl = isAudience(value);
  return <HomePage initial={fromUrl ? value : "firm"} fromUrl={fromUrl} />;
}
