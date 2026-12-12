import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  GUIDE_TOOL,
  INVESTOR_PART_NAMES,
  INVESTOR_TOOL,
  investorInstructions,
  investorMaterialText,
  listArticles,
  MAX_QUERY_CHARS,
  readArticle,
  searchArticles,
  SERVER_INSTRUCTIONS,
  workingWithSpaarke,
  type InvestorMaterialTexts,
  type InvestorPart,
} from "./tools";
import {
  APPROACH_TOOL,
  CURRENT_TOOL,
  RISKS_TOOL,
  WHAT_IF_TOOL,
  type ScenarioToolResult,
  approachChoices,
  leverIds,
  leverList,
  toolText,
  type CaseInfo,
  type ScenarioEdition,
} from "@/lib/insights/scenario-tools";

/**
 * The MCP server object for one request. The route is stateless (no session id,
 * a fresh server per POST), which is what a serverless function that may be a
 * different instance on every call can honestly offer, and all the tools are
 * pure reads, so nothing is lost.
 */

export const MCP_SERVER_NAME = "spaarke";
export const MCP_SERVER_VERSION = "0.2.0";

export type ToolName =
  | "list_articles"
  | "read_article"
  | "search_articles"
  | typeof GUIDE_TOOL
  | typeof INVESTOR_TOOL
  | typeof WHAT_IF_TOOL
  | typeof CURRENT_TOOL
  | typeof RISKS_TOOL
  | typeof APPROACH_TOOL;

/** What the route records about each call. No query text, nothing about the caller. */
export type ToolCallRecord = {
  tool: ToolName;
  outcome: "ok" | "not_found" | "no_match" | "truncated" | "rate_limited";
  slug?: string;
  resultChars: number;
  matches?: number;
  queryChars?: number;
};

/** The personal investor address's extra tool (investor raise FR-21). */
export type InvestorTools = {
  /** The investor page's absolute URL, which the material's citations point at. */
  pageUrl: string;
  /** The campaign's material, read when the tool is called. */
  material: () => Promise<InvestorMaterialTexts>;
  /**
   * The scenario tools (Engagement Method FR-40, task 031), when the program
   * has a published lab: the same runner as the page's assistant, on a copy
   * of the investor's own scenario. `labUrl` is the lab's absolute address.
   */
  scenario?: {
    run: (tool: string, input: unknown) => Promise<ScenarioToolResult>;
    labUrl: string;
    /** The model the program is served (BP-02 FR-81); absent means v4. */
    edition?: ScenarioEdition;
    cases?: CaseInfo[];
  };
};

export type ToolGate = (tool: ToolName) => Promise<{ allowed: true } | { allowed: false; message: string }>;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

function text(t: string, isError = false) {
  return { content: [{ type: "text" as const, text: t }], ...(isError ? { isError: true } : {}) };
}

export function buildMcpServer(opts: {
  /** Called before each tool runs; a refusal becomes an error result the assistant can relay. */
  gate: ToolGate;
  record: (r: ToolCallRecord) => void;
  /** Present on the personal investor address once its key checks out. */
  investor?: InvestorTools;
}): McpServer {
  const investor = opts.investor;
  const server = new McpServer(
    { name: MCP_SERVER_NAME, title: "Spaarke", version: MCP_SERVER_VERSION },
    { instructions: investor ? SERVER_INSTRUCTIONS + investorInstructions(investor.pageUrl, investor.scenario ? (investor.scenario.edition ?? "v4") : false) : SERVER_INSTRUCTIONS },
  );

  async function gated(tool: ToolName): Promise<ReturnType<typeof text> | null> {
    const decision = await opts.gate(tool);
    if (decision.allowed) return null;
    opts.record({ tool, outcome: "rate_limited", resultChars: 0 });
    return text(decision.message, true);
  }

  server.registerTool(
    "list_articles",
    {
      title: "List Spaarke articles",
      description:
        "Lists every article Spaarke has published on spaarke.com, newest first: slug, title, date, URL and a two-sentence summary. " +
        "Start here to decide which articles answer the question, then call read_article for each one you need.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => {
      const refused = await gated("list_articles");
      if (refused) return refused;
      const r = listArticles();
      opts.record({ tool: "list_articles", outcome: r.truncated ? "truncated" : "ok", resultChars: r.text.length });
      return text(r.text);
    },
  );

  server.registerTool(
    "read_article",
    {
      title: "Read a Spaarke article",
      description:
        "Returns the full text of one published Spaarke article with its canonical spaarke.com URL. Every heading is followed by " +
        "the URL of that section, so you can link the reader to the exact passage you used. Pass the slug from list_articles or search_articles.",
      inputSchema: {
        slug: z.string().min(1).max(300).describe("The article's slug as list_articles prints it. A spaarke.com article URL also works."),
      },
      annotations: READ_ONLY,
    },
    async ({ slug }) => {
      const refused = await gated("read_article");
      if (refused) return refused;
      const r = readArticle(slug);
      if (!r.found) {
        opts.record({ tool: "read_article", outcome: "not_found", slug: "unknown", resultChars: r.text.length });
        return text(r.text, true);
      }
      opts.record({
        tool: "read_article",
        outcome: r.truncated ? "truncated" : "ok",
        slug: r.article?.slug ?? "working-with-spaarke",
        resultChars: r.text.length,
      });
      return text(r.text);
    },
  );

  server.registerTool(
    "search_articles",
    {
      title: "Search Spaarke articles",
      description:
        "Keyword search over the titles, headings, tags and summaries of Spaarke's published articles. Returns up to eight matches " +
        "with slug, URL and summary. It is a simple word match, so use a few distinctive keywords, and fall back to list_articles when it finds nothing.",
      inputSchema: {
        query: z.string().min(1).max(MAX_QUERY_CHARS).describe("A few keywords, for example \"matter intake ontology\"."),
      },
      annotations: READ_ONLY,
    },
    async ({ query }) => {
      const refused = await gated("search_articles");
      if (refused) return refused;
      const r = searchArticles(query);
      opts.record({
        tool: "search_articles",
        outcome: r.matches > 0 ? "ok" : "no_match",
        resultChars: r.text.length,
        matches: r.matches,
        queryChars: query.length,
      });
      return text(r.text);
    },
  );

  server.registerTool(
    GUIDE_TOOL,
    {
      title: "Working with Spaarke",
      description:
        "How to buy and start with Spaarke, from Spaarke's own pages: the two ways to work with Spaarke (license the platform, or " +
        "Managed Legal Operations), how fees work, how an engagement starts, and the Design Partner Program. Call it for any question " +
        "about pricing, buying, pilots or getting started; the articles do not cover these. Each section carries the URL of the page to link.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => {
      const refused = await gated(GUIDE_TOOL);
      if (refused) return refused;
      const t = workingWithSpaarke();
      opts.record({ tool: GUIDE_TOOL, outcome: "ok", resultChars: t.length });
      return text(t);
    },
  );

  if (investor) {
    server.registerTool(
      INVESTOR_TOOL,
      {
        title: "Read Spaarke's investor material",
        description:
          "Spaarke's confidential investor material, prepared for the investor this connector belongs to: the overview, the founder's " +
          "background, the round, prepared questions and answers, and the deck as text. With no part it lists the parts and returns the " +
          "overview and the round. Call it for any question about Spaarke as an investment. Each part carries the investor page URL to cite.",
        inputSchema: {
          part: z
            .enum(INVESTOR_PART_NAMES as [InvestorPart, ...InvestorPart[]])
            .optional()
            .describe("One part to read: overview, bio, memo (the round), qa or deck_text. Leave it out to start."),
        },
        annotations: READ_ONLY,
      },
      async ({ part }) => {
        const refused = await gated(INVESTOR_TOOL);
        if (refused) return refused;
        const r = investorMaterialText(await investor.material(), part, investor.pageUrl);
        opts.record({ tool: INVESTOR_TOOL, outcome: r.found ? "ok" : "not_found", resultChars: r.text.length });
        return text(r.text, !r.found);
      },
    );
  }

  const scenario = investor?.scenario;
  if (scenario) {
    const edition = scenario.edition ?? "v4";
    /** The engine's result as text, with the lab link: a held change opens as unsaved changes after the investor signs in. */
    const run = async (tool: ToolName, input: unknown) => {
      const refused = await gated(tool);
      if (refused) return refused;
      const r = await scenario.run(tool, input);
      opts.record({ tool, outcome: r.isError ? "not_found" : "ok", resultChars: r.content.length });
      if (!r.card) return text(r.content, r.isError);
      const view = `view=${encodeURIComponent(r.card.view)}`;
      const link = r.holdId
        ? `Open this change in the Scenario Lab (it opens unsaved, after the investor signs in, for 24 hours): ${scenario.labUrl}?open=${r.holdId}&${view}`
        : `Scenario Lab: ${scenario.labUrl}?${view}`;
      return text(`${r.content}\n${link}`);
    };
    const change = z.object({
      lever: z.enum(leverIds(edition) as [string, ...string[]]).describe("The lever, from the list in the tool description."),
      value: z.number().optional().describe("The lever's main input, in the unit its description gives. Money is in thousands of dollars ($K): $1.2M is 1200."),
      year: z.number().int().min(1).max(5).optional().describe("For network-size (default 5) and launch-year."),
      fields: z.record(z.string(), z.number()).optional().describe("For the levers that take several named assumptions (firm-profile, firm-mix, workflow-time, funnel, and delivery-cost on v5): the names and values."),
    });
    server.registerTool(
      WHAT_IF_TOOL,
      {
        title: "Run a what-if on Spaarke's model",
        description:
          "Runs Spaarke's model on a copy of this investor's own Scenario Lab scenario with one or two changes, and returns the changed " +
          "assumptions and the headline figures before and after, with a link to open the change in the lab. Their saved scenario is not " +
          "changed. Only these levers exist:\n" +
          leverList(edition),
        inputSchema: { changes: z.array(change).min(1).max(2) },
        annotations: READ_ONLY,
      },
      async ({ changes }) => run(WHAT_IF_TOOL, { changes }),
    );
    server.registerTool(
      CURRENT_TOOL,
      { title: "This investor's scenario figures", description: "The headline figures of this investor's own Scenario Lab scenario as it stands. Changes nothing.", inputSchema: {}, annotations: READ_ONLY },
      async () => run(CURRENT_TOOL, {}),
    );
    server.registerTool(
      RISKS_TOOL,
      {
        title: edition === "v5" ? "What moves the lowest cash balance" : "What moves the financing need",
        description: toolText(edition, scenario.cases).risks,
        inputSchema: {},
        annotations: READ_ONLY,
      },
      async () => run(RISKS_TOOL, {}),
    );
    server.registerTool(
      APPROACH_TOOL,
      {
        title: "Spaarke's published cases",
        description: toolText(edition, scenario.cases).approach,
        inputSchema: { approach: z.enum(approachChoices(edition, scenario.cases) as [string, ...string[]]) },
        annotations: READ_ONLY,
      },
      async ({ approach }) => run(APPROACH_TOOL, { approach }),
    );
  }

  return server;
}
