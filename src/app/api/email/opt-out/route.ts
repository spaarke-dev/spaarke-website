import { NextResponse } from "next/server";
import { getIpHash } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { applyOptOut } from "@/lib/market/opt-out";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

/**
 * The opt-out itself (investor raise FR-16): the button on /email/opt-out, or
 * a mail client's one-click unsubscribe (RFC 8058), which POSTs to the
 * address in the List-Unsubscribe header. The token is in `t`, in the query
 * or the form. No sign-in; the token is the proof.
 */
export async function POST(request: Request) {
  const ipHash = await getIpHash();
  if (!checkRateLimit(ipHash, { bucket: "email-opt-out", max: 10 }).allowed) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429, headers: HEADERS });
  }
  let token = new URL(request.url).searchParams.get("t");
  const type = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!token && (type.startsWith("application/x-www-form-urlencoded") || type.startsWith("multipart/form-data"))) {
    const t = (await request.formData()).get("t");
    token = typeof t === "string" ? t : null;
  }
  let ok = false;
  try {
    ok = Boolean(await applyOptOut(token));
  } catch (err) {
    console.error("[opt-out] failed:", (err as Error).message);
    return NextResponse.json({ ok: false, error: "Not saved" }, { status: 500, headers: HEADERS });
  }
  // The page's form posts here; send it back to the confirmation.
  if (type.startsWith("application/x-www-form-urlencoded") && request.headers.get("sec-fetch-mode") === "navigate") {
    return new NextResponse(null, { status: 303, headers: { ...HEADERS, Location: `/email/opt-out?done=${ok ? "1" : "0"}` } });
  }
  return NextResponse.json({ ok }, { status: ok ? 200 : 400, headers: HEADERS });
}
