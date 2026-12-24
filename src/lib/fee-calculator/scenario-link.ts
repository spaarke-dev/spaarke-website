import { SCENARIO_PREFIX } from "./link";
import { coreSchema, newScenario, type FeeScenario } from "./scenario";
import type { FeeConfig } from "./engine";

/**
 * A scenario in a link, compressed, in the URL fragment: browsers never send
 * that to the server, and the page takes it out before analytics load. Notes
 * are left out. `z` marks a compressed link, `j` plain text for a browser that
 * cannot compress.
 */
export const LINK_MAX = 2_000;
/** Far above any real scenario, so a crafted link cannot fill the memory. */
const TEXT_MAX = 300_000;

async function through(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > TEXT_MAX) {
      await reader.cancel();
      throw new Error("Too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const toText = (b: Uint8Array): string => btoa(Array.from(b, (c) => String.fromCharCode(c)).join("")).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const fromText = (t: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(t.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

export async function encodeScenario(s: FeeScenario): Promise<string> {
  // The schema keeps only what a link carries: no notes, id or dates.
  const bytes = new TextEncoder().encode(JSON.stringify(coreSchema.parse(s)));
  const small = typeof CompressionStream === "undefined" ? null : await through(bytes, new CompressionStream("deflate-raw"));
  return SCENARIO_PREFIX + (small ? `z${toText(small)}` : `j${toText(bytes)}`);
}

/** Null when it is not a scenario. It keeps the version of the figures it was made with. */
export async function decodeScenario(hash: string, config: FeeConfig): Promise<FeeScenario | null> {
  if (!hash.startsWith(SCENARIO_PREFIX)) return null;
  try {
    const body = hash.slice(SCENARIO_PREFIX.length);
    const bytes = fromText(body.slice(1));
    const plain = body[0] === "z" ? await through(bytes, new DecompressionStream("deflate-raw")) : bytes;
    const core = coreSchema.safeParse(JSON.parse(new TextDecoder().decode(plain)));
    return core.success ? { ...newScenario(config, core.data.name), ...core.data } : null;
  } catch {
    return null;
  }
}
