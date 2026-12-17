import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  accessForSession,
  clearedCookie,
  sealSession,
  SESSION_COOKIE,
  sessionCookie,
} from "@/lib/market/investor-access";
import { countryOf, DEVICE_COOKIE, deviceCookie, isDeviceId, newDeviceId, recordDevice } from "@/lib/engagement/sharing";

export const dynamic = "force-dynamic";

/**
 * Renew the session on a visit (investor raise FR-02): the page calls this
 * once when it loads. It resets the 90 days. The visit itself is logged by
 * /api/investor/track once the person uses the page. A
 * session that no longer works (member removed, key off, campaign closed) is
 * cleared. It also records the device for the sharing alert.
 */
export async function POST(request: Request) {
  const access = await accessForSession((await cookies()).get(SESSION_COOKIE)?.value).catch(() => null);
  if (!access) {
    const res = NextResponse.json({ ok: false }, { status: 401 });
    res.cookies.set(clearedCookie());
    return res;
  }
  const token = sealSession({ slug: access.campaign.slug, contactId: access.member.contactId, key: access.key });
  // The device record behind the sharing alert (Engagement Method FR-08).
  const jar = await cookies();
  const known = jar.get(DEVICE_COOKIE)?.value;
  const deviceId = isDeviceId(known) ? known : newDeviceId();
  await recordDevice(access, deviceId, countryOf(request.headers));
  const res = NextResponse.json({ ok: true });
  if (token) res.cookies.set(sessionCookie(token));
  if (deviceId !== known) res.cookies.set(deviceCookie(deviceId));
  return res;
}

/** Sign out on this browser. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(clearedCookie());
  return res;
}
