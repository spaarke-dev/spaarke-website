import type { Metadata } from "next";
import { readOptOutToken } from "@/lib/market/opt-out";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Email preferences",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * "Don't email me about this" (investor raise FR-16). The link opens this
 * page; the button opts out. Opening the link alone changes nothing, so a
 * mail scanner that follows links cannot opt anyone out.
 */
export default async function OptOutPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const t = typeof sp.t === "string" ? sp.t : "";
  const done = sp.done;
  const valid = Boolean(readOptOutToken(t));

  let body: React.ReactNode;
  if (done === "1") {
    body = <p className="text-fg-mid mt-4 text-lg leading-relaxed">Done. We will not email you about this again.</p>;
  } else if (done === "0" || (t && !valid)) {
    body = (
      <p className="text-fg-mid mt-4 text-lg leading-relaxed">
        This link did not work. Reply to the email you received and we will take you off the list.
      </p>
    );
  } else if (!t) {
    body = <p className="text-fg-mid mt-4 text-lg leading-relaxed">Open the link in the email you received.</p>;
  } else {
    body = (
      <form method="post" action="/api/email/opt-out" className="mt-6">
        <input type="hidden" name="t" value={t} />
        <p className="text-fg-mid text-lg leading-relaxed">Press the button and we will not email you about this again.</p>
        <button type="submit" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white">
          Don&rsquo;t email me about this
        </button>
      </form>
    );
  }

  return (
    <div data-tone="light" className="bg-bg text-fg">
      <div className="mx-auto max-w-2xl px-6 py-20 sm:py-28">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">Email preferences</h1>
        {body}
      </div>
    </div>
  );
}
