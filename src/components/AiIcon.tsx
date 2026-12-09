import { SpaarkeMark } from "@/components/SpaarkeMark";

/**
 * The site's assistant icon: the Spaarke mark on a black rounded square, as on
 * the floating Ask Spaarke button. It heads every chat panel (the article and
 * library assistant and the investor pane) so they read as one Spaarke resource.
 */
export function AiIcon({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-7 w-7 rounded-lg" : "h-9 w-9 rounded-xl";
  return (
    <span className={`flex shrink-0 items-center justify-center bg-black ring-1 ring-white/15 ${box}`} aria-hidden="true">
      <SpaarkeMark className={size === "sm" ? "h-auto w-[18px]" : "h-auto w-[22px]"} />
    </span>
  );
}
