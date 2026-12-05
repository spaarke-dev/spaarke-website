import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  accessForSession,
  clearedCookie,
  logVisit,
  sealSession,
  SESSION_COOKIE,
  sessionCookie,
} from "@/lib/market/investor-access";

export const dynamic = "force-dynamic";

/**
 * Renew the session on a visit (investor raise FR-02): the page calls this
 * once when it loads. It resets the 90 days and logs the day's visit. A
 * session that no longer works (member removed, key off, campaign closed) is
 * cleared.
 */
export async function POST() {
  const access = await accessForSession((await cookies()).get(SESSION_COOKIE)?.value).catch(() => null);
  if (!access) {
    const res = NextResponse.json({ ok: false }, { status: 401 });
    res.cookies.set(clearedCookie());
    return res;
  }
  const token = sealSession({ slug: access.campaign.slug, contactId: access.member.contactId, key: access.key });
  await logVisit(access);
  const res = NextResponse.json({ ok: true });
  if (token) res.cookies.set(sessionCookie(token));
  return res;
}

/** Sign out on this browser. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(clearedCookie());
  return res;
}
