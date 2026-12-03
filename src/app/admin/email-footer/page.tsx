import type { Metadata } from "next";
import { requireAdmin } from "@/lib/market/auth";
import { siteUrl } from "@/lib/ask-ai";
import { EmailFooterBuilder } from "@/components/admin/EmailFooterBuilder";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Email footer" };

/** The "Questions about Spaarke?" footer for outgoing email. See src/lib/email-footer.ts. */
export default async function EmailFooterPage() {
  const access = await requireAdmin("/admin/email-footer");
  if (access.status !== "ok") return null;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Email footer</h1>
        <p className="mt-1 max-w-3xl text-sm text-fg-mid">
          Two cards for the end of an email: questions that open the Spaarke library on spaarke.com, and links that brief
          the reader&apos;s own Claude or ChatGPT. Every click is counted, by place or by member code.
        </p>
      </div>
      <EmailFooterBuilder site={siteUrl()} />
    </section>
  );
}
