/**
 * The phone's bottom bar (layout B): the two actions people come back for.
 * Hidden from a wide screen, where the rail stays in view.
 */
export function PhoneBar({ askHref, showBook }: { askHref?: string; showBook: boolean }) {
  if (!askHref && !showBook) return null;
  return (
    <nav
      aria-label="Quick actions"
      className="border-line fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t bg-white/95 px-4 py-3 backdrop-blur lg:hidden"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      {askHref && (
        <a href={askHref} className="border-line-strong inline-flex min-h-12 flex-1 items-center justify-center rounded-full border text-sm font-medium">
          Ask about Spaarke
        </a>
      )}
      {showBook && (
        <a href="#book" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-[#4060DC] text-sm font-medium text-white">
          Book a call
        </a>
      )}
    </nav>
  );
}
