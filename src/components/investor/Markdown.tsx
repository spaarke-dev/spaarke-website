import { compileMDX } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";

/**
 * Ralph's material, written in the admin area, shown as plain Markdown (not
 * MDX, so no components or code run). Links open in a new tab.
 */
export async function Markdown({ text, className = "" }: { text: string; className?: string }) {
  const { content } = await compileMDX({
    source: text,
    components: {
      a: (props) => <a {...props} target="_blank" rel="noopener noreferrer" />,
    },
    options: { parseFrontmatter: false, mdxOptions: { format: "md", remarkPlugins: [remarkGfm] } },
  });
  return (
    <div
      className={`prose prose-neutral max-w-none prose-headings:font-display prose-headings:font-medium prose-headings:tracking-tight prose-a:text-cta-blue ${className}`}
    >
      {content}
    </div>
  );
}
