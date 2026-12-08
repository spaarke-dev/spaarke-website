import type { Participant } from "@/lib/engagement/records";

/** More than this many people: the first four and a "+N" circle. */
const MAX_SHOWN = 5;

const CIRCLE =
  "flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-semibold ring-2 ring-[#f6f6f4] focus-visible:outline-none focus-visible:ring-[#4060DC]";

/** A name in a short line: "Ada", "Ada and Bo", "Ada, Bo and Cy". */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="bg-fg text-bg pointer-events-none absolute top-full left-0 z-40 mt-2 hidden w-max max-w-[16rem] rounded-md px-2.5 py-1.5 text-[13px] leading-snug font-medium shadow-lg group-hover:block group-focus-within:block"
    >
      {children}
    </span>
  );
}

/**
 * The people with access to an engagement, as initials at the top left of the
 * workspace (Engagement Method FR-03). Hover or focus shows the full name; a
 * screen reader hears "People with access: ...". Someone invited who has not
 * opened the workspace yet shows as an outline.
 */
export function Avatars({ participants }: { participants: Participant[] }) {
  if (participants.length === 0) return null;
  const over = participants.length > MAX_SHOWN;
  const shown = over ? participants.slice(0, MAX_SHOWN - 1) : participants;
  const rest = over ? participants.slice(MAX_SHOWN - 1) : [];
  const label = `People with access: ${joinNames(participants.map((p) => p.name))}`;

  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center -space-x-1.5">
      {shown.map((p) => {
        const name = p.active ? p.name : `${p.name}, invited`;
        return (
          <span key={p.contactId} className="group relative">
            <span
              role="img"
              aria-label={name}
              tabIndex={0}
              className={`${CIRCLE} ${
                p.active
                  ? "bg-[#4060DC] text-white"
                  : "border border-dashed border-[#4060DC] bg-white text-[#2f4bc0]"
              }`}
            >
              {p.initials}
            </span>
            <Tip>{name}</Tip>
          </span>
        );
      })}
      {over && (
        <span className="group relative">
          <span
            role="img"
            aria-label={`${rest.length} more: ${joinNames(rest.map((p) => p.name))}`}
            tabIndex={0}
            className={`${CIRCLE} bg-white text-fg border-line-strong border`}
          >
            +{rest.length}
          </span>
          <Tip>
            {rest.map((p) => (
              <span key={p.contactId} className="block">
                {p.active ? p.name : `${p.name}, invited`}
              </span>
            ))}
          </Tip>
        </span>
      )}
    </div>
  );
}
