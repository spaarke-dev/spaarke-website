/**
 * Save Scenario from the Builder's last stage (design addendum v02): the
 * draft is saved as one of the investor's named scenarios through the same
 * route the lab's Save menu uses, so it appears under "Your scenarios". A
 * name already in use updates that scenario, as the Save menu does.
 * Resolves to an error message in plain language, or null when saved.
 */
const API = "/api/engagement/scenarios/named";

type Named = { id: string; name: string };

async function body(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function saveNamedScenario(engine: string, name: string, inputs: object): Promise<string | null> {
  try {
    const list = await fetch(`${API}?engine=${encodeURIComponent(engine)}`, { cache: "no-store" });
    const listed = await body(list);
    const named = list.ok && Array.isArray(listed.scenarios) ? (listed.scenarios as Named[]) : [];
    const existing = named.find((x) => x.name.toLowerCase() === name.toLowerCase());
    const res = await fetch(API, {
      method: existing ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(existing ? { engine, id: existing.id, inputs } : { engine, name, inputs }),
    });
    if (res.ok) return null;
    const out = await body(res);
    return typeof out.error === "string" ? out.error : "The scenario could not be saved. Please try again.";
  } catch {
    return "The scenario could not be saved. Check your connection.";
  }
}
