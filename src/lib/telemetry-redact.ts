/**
 * Keeps personal link keys out of Application Insights (investor raise NFR-01).
 *
 * A brief key is 32 URL-safe characters, and it travels in URLs: an investor's
 * /i/<key> and /brief/<key> links, the /mcp/i/<key> connector address, and the
 * Table Storage request that looks a key up by row key. Request and dependency
 * telemetry record those URLs. Application Insights 3.x has no telemetry
 * processors any more, so this is an OpenTelemetry span processor: it
 * overwrites any 32-character URL-safe token in a span's URL attributes and
 * name with [key] before the exporter sees the span.
 *
 * It is deliberately broad: a 32-character hex ID or a dashless GUID is
 * blanked too, which costs nothing in a URL.
 */

const KEY_TOKEN = /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{32}(?![A-Za-z0-9_-])/g;

export function redactKeys(value: string): string {
  return value.replace(KEY_TOKEN, "[key]");
}

/** Span attributes that can carry a URL or a path. */
const URL_ATTRIBUTES = [
  "url.full",
  "url.path",
  "url.query",
  "http.url",
  "http.target",
  "http.route",
  "next.route",
  "next.span_name",
  "server.address",
] as const;

type SpanLike = {
  name?: string;
  attributes?: Record<string, unknown>;
  setAttribute?: (key: string, value: unknown) => unknown;
  updateName?: (name: string) => unknown;
};

function scrub(span: SpanLike, live: boolean): void {
  const attrs = span.attributes ?? {};
  for (const k of URL_ATTRIBUTES) {
    const v = attrs[k];
    if (typeof v !== "string") continue;
    const r = redactKeys(v);
    if (r === v) continue;
    if (live && span.setAttribute) span.setAttribute(k, r);
    else attrs[k] = r;
  }
  if (typeof span.name === "string") {
    const n = redactKeys(span.name);
    if (n !== span.name) {
      if (live && span.updateName) span.updateName(n);
      else (span as { name: string }).name = n;
    }
  }
}

/**
 * Structurally an OpenTelemetry SpanProcessor, so this file needs no
 * dependency on the SDK's packages. onStart catches what instrumentation sets
 * when it opens a span; onEnd catches what it sets later (the Azure SDK adds
 * the request URL after the span starts) and runs before the exporter's batch
 * processor queues the span.
 */
export class RedactKeysSpanProcessor {
  onStart(span: unknown): void {
    scrub(span as SpanLike, true);
  }
  onEnd(span: unknown): void {
    scrub(span as SpanLike, false);
  }
  forceFlush(): Promise<void> {
    return Promise.resolve();
  }
  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}
