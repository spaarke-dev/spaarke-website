import { cookies } from "next/headers";
import { accessForClaim, accessForSession, CLAIM_COOKIE, SESSION_COOKIE, type InvestorAccess } from "@/lib/market/investor-access";

/** The signed-in investor for this request, from the `inv_s` cookie, or null (investor raise FR-02). */
export async function currentInvestor(): Promise<InvestorAccess | null> {
  try {
    return await accessForSession((await cookies()).get(SESSION_COOKIE)?.value);
  } catch (err) {
    console.error("[investor] session check failed:", (err as Error).message);
    return null;
  }
}

/** The shared inbox whose link this browser opened in the last two hours (FR-27), or null. */
export async function currentClaim(): Promise<InvestorAccess | null> {
  try {
    return await accessForClaim((await cookies()).get(CLAIM_COOKIE)?.value);
  } catch (err) {
    console.error("[investor] claim check failed:", (err as Error).message);
    return null;
  }
}
