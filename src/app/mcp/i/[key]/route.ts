import { siteBase } from "@/lib/market/investor-api";
import { handleMcpPost, mcpGet, mcpMethodNotAllowed, mcpOptions } from "@/lib/mcp/http";
import { investorConnectorFor } from "@/lib/mcp/investor";

/**
 * spaarke.com/mcp/i/<key>: an invited investor's personal connector address
 * (investor raise FR-21). The public tools of /mcp, plus their campaign's
 * material through read_investor_material. A key that does not check out gets
 * the public tools only, with no error that says why. See src/lib/mcp/investor.ts.
 */

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ key: string }> };

export async function POST(request: Request, ctx: Ctx): Promise<Response> {
  const { key } = await ctx.params;
  const base = siteBase(request);
  return handleMcpPost(request, { route: "mcp-investor", investor: () => investorConnectorFor(key, base) });
}

export async function GET(request: Request): Promise<Response> {
  return mcpGet(
    request,
    "This is a personal Spaarke connector address, for an AI assistant rather than a browser.\n\n" +
      "Add it as a custom connector in Claude or ChatGPT, with no sign-in. The steps are on your investor page.\n" +
      "The address is personal to you: please do not share it.\n",
  );
}

export async function DELETE(): Promise<Response> {
  return mcpMethodNotAllowed();
}

export async function OPTIONS(): Promise<Response> {
  return mcpOptions();
}
