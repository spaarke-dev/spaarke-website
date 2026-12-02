import { HomePage } from "@/components/home/HomePage";
import { audienceLandingMetadata } from "@/lib/audience-landing";

/** The home page in its legal department version, with its own link preview. */
export const metadata = audienceLandingMetadata("corporate");

export default function Corporate() {
  return <HomePage initial="corporate" fromUrl />;
}
