import { cookies } from "next/headers";
import { accessForSession, SESSION_COOKIE, type InvestorAccess } from "@/lib/market/investor-access";

/** The signed-in investor for this request, from the `inv_s` cookie, or null (investor raise FR-02). */
export async function currentInvestor(): Promise<InvestorAccess | null> {
  try {
    return await accessForSession((await cookies()).get(SESSION_COOKIE)?.value);
  } catch (err) {
    console.error("[investor] session check failed:", (err as Error).message);
    return null;
  }
}
