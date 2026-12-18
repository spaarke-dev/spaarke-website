import type { Metadata } from "next";
import { compileMDX } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import type { ReactNode } from "react";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { readGuide, resolveShots, sections, shotNames, signShots, slugify } from "@/lib/admin-help";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin help", robots: { index: false, follow: false } };

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node as { props: { children?: ReactNode } }).props.children);
  }
  return "";
}

export default async function AdminHelpPage() {
  // The guide covers the investor area and its screenshots show investor
  // material, so it has the same gate as the investor pages.
  const access = await requireAdmin("/admin/help");
  if (access.status !== "ok" || !canSeeInvestor(access.principal)) {
    return (
      <main className="max-w-3xl">
        <h1 className="text-2xl font-semibold">Not available</h1>
        <p className="mt-4 text-fg-mid">The admin guide needs the investor role.</p>
      </main>
    );
  }
  const raw = readGuide();
  if (raw === null) {
    return (
      <main className="max-w-3xl">
        <h1 className="text-2xl font-semibold">Admin help</h1>
        <p className="mt-4 text-fg-mid">The guide file is missing from this build (content/admin-help/guide.md).</p>
      </main>
    );
  }

  const urls = await signShots(shotNames(raw));
  const source = resolveShots(raw, urls);
  const toc = sections(raw);

  const { content } = await compileMDX({
    source,
    components: {
      h2: ({ children }) => (
        <h2 id={slugify(textOf(children))} className="scroll-mt-28">
          {children}
        </h2>
      ),
      h3: ({ children }) => (
        <h3 id={slugify(textOf(children))} className="scroll-mt-28">
          {children}
        </h3>
      ),
      img: ({ src, alt }) => (
        <a href={typeof src === "string" ? src : undefined} target="_blank" rel="noopener noreferrer" className="not-prose block">
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links, not optimizable */}
          <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" className="my-4 w-full rounded-lg border border-line-strong shadow-sm" />
          {alt ? <span className="-mt-2 mb-6 block text-xs text-fg-mid">{alt}</span> : null}
        </a>
      ),
      a: ({ href, children }) =>
        typeof href === "string" && href.startsWith("/") ? (
          <a href={href}>{children}</a>
        ) : (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ),
    },
    options: { parseFrontmatter: false, mdxOptions: { format: "md", remarkPlugins: [remarkGfm] } },
  });

  return (
    <div className="grid gap-10 lg:grid-cols-[13rem_1fr]">
      <nav aria-label="Help contents" className="text-sm lg:sticky lg:top-28 lg:self-start">
        <p className="mb-2 font-semibold">Contents</p>
        <ol className="space-y-1.5">
          {toc.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="text-fg-mid hover:text-fg hover:underline">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <article className="prose prose-neutral max-w-3xl prose-headings:font-display prose-headings:font-medium prose-headings:tracking-tight prose-a:text-cta-blue prose-table:text-sm prose-code:before:content-none prose-code:after:content-none">
        {content}
      </article>
    </div>
  );
}
