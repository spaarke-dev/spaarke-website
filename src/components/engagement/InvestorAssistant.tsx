import { headers } from "next/headers";
import { siteBase } from "@/lib/market/investor-api";
import { ASK_PROVIDER_LABEL, ASK_PROVIDERS, askLink } from "@/lib/ask-ai";
import type { InvestorView } from "@/lib/market/investor-page";
import { AiPane } from "@/components/investor/AiPane";
import { ChatPanel } from "@/components/investor/ChatPanel";
import { ConnectorCard } from "@/components/investor/ConnectorCard";
import type { Shown } from "./investor-workspace";

/** The host this page was asked for, so a preview environment's page gives its own connector address. */
export async function connectorBase(): Promise<string> {
  return siteBase(new Request("http://localhost/", { headers: await headers() }));
}

/**
 * The connector address with the member's own connector key, never the
 * personal link's key (Engagement Method FR-07); null when turned off.
 */
async function connectorUrl(view: InvestorView): Promise<string | null> {
  return view.connectorKey ? `${await connectorBase()}/mcp/i/${view.connectorKey}` : null;
}

/**
 * The links that open the visitor's own assistant with the material, and the
 * personal connector. In the AI pane when the page's own chat is off; a
 * section of the page when the chat fills the pane.
 */
export async function OwnAi({ view, inPane }: { view: InvestorView; inPane: boolean }) {
  return (
    <div className={inPane ? "min-h-0 flex-1 overflow-y-auto overscroll-contain p-5" : "mt-6"}>
      {inPane && (
        <p className="text-fg-mid text-[15px] leading-relaxed">
          Ask your own assistant about Spaarke. Each link opens it with a
          prompt that reads the investor material, prepared for you.
        </p>
      )}
      <div className={inPane ? "mt-4 flex flex-col gap-2.5" : "border-line rounded-2xl border bg-white p-6"}>
        {!inPane && <h3 className="text-[17px] font-semibold">Ask your assistant</h3>}
        <div className={inPane ? "flex flex-col gap-2.5" : "mt-4 flex flex-wrap gap-3"}>
          {ASK_PROVIDERS.map((p) => (
            <a
              key={p}
              href={askLink(p, "investor-page", view.key)}
              target="_blank"
              rel="noopener noreferrer"
              className="border-line-strong inline-flex min-h-12 items-center justify-center rounded-full border px-6 text-sm font-medium hover:border-black"
            >
              Ask {ASK_PROVIDER_LABEL[p]}
            </a>
          ))}
        </div>
      </div>
      <ConnectorCard url={await connectorUrl(view)} />
    </div>
  );
}

/** Whether the investor workspace has an assistant to show. */
export function hasAssistant(shown: Shown): boolean {
  return shown.chat || shown.ai;
}

/**
 * The investor workspace's companion: Spaarke's chat when it is on, else the
 * links to the visitor's own assistant. `#ask` opens it on a phone.
 */
export function InvestorAssistant({ view, shown }: { view: InvestorView; shown: Shown }) {
  if (!hasAssistant(shown)) return null;
  return (
    <div className="contents" id="ask">
      <AiPane title={shown.chat ? "Ask Spaarke" : "Ask your own AI"}>
        {shown.chat ? <ChatPanel questions={view.questions} questionsByView={view.questionsByView} variant="pane" /> : <OwnAi view={view} inPane />}
      </AiPane>
    </div>
  );
}
