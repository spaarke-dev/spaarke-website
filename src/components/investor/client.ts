"use client";

/**
 * Small helpers for the investor page's client parts. Every call goes to
 * /api/investor/*, which checks the session cookie again.
 */

export type ApiResult<T = Record<string, unknown>> = ({ ok: true } & T) | { ok: false; error: string };

export async function investorCall<T = Record<string, unknown>>(
  path: string,
  init: { method?: "GET" | "POST" | "DELETE"; body?: unknown } = {},
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || data.ok !== true) {
      return { ok: false, error: typeof data.error === "string" ? data.error : "Something went wrong. Please try again." };
    }
    return data as { ok: true } & T;
  } catch {
    return { ok: false, error: "The connection failed. Please try again." };
  }
}

const sent = new Set<string>();

/** Report a first view of the video, overview or deck, once per page load. */
export function trackView(event: "video" | "overview" | "deck") {
  if (sent.has(event)) return;
  sent.add(event);
  void investorCall("/api/investor/event", { body: { event } });
}

/** A short-lived link to the video or the deck. */
export async function fileUrl(f: "video" | "deck", download = false): Promise<ApiResult<{ url: string }>> {
  return investorCall<{ url: string }>(`/api/investor/file?f=${f}${download ? "&download=1" : ""}`);
}
