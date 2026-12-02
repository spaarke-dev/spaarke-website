import { HomePage } from "@/components/home/HomePage";
import { audienceLandingMetadata } from "@/lib/audience-landing";

/** The home page in its law firm version, with its own link preview. */
export const metadata = audienceLandingMetadata("firm");

export default function LawFirm() {
  return <HomePage initial="firm" fromUrl />;
}
