/**
 * Gives every h2/h3 in a note a stable id, so the table of contents and
 * shared links can point at sections. Ids are slugs of the heading text
 * (letters of any script are kept, so Chinese headings work), made unique
 * within the note.
 */

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const textOf = (node: HastNode): string =>
  node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join("");

export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "section";
}

export default function rehypeHeadingIds() {
  return (tree: HastNode) => {
    const seen = new Map<string, number>();
    const walk = (node: HastNode) => {
      if (node.type === "element" && (node.tagName === "h2" || node.tagName === "h3")) {
        node.properties ??= {};
        if (!node.properties.id) {
          const base = slugify(textOf(node));
          const count = seen.get(base) ?? 0;
          seen.set(base, count + 1);
          node.properties.id = count ? `${base}-${count}` : base;
        }
      }
      node.children?.forEach(walk);
    };
    walk(tree);
  };
}
