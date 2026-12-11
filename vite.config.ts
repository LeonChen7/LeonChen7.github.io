import mdx from "@mdx-js/rollup";
import { reactRouter } from "@react-router/dev/vite";
import rehypeKatex from "rehype-katex";
import remarkFrontmatter from "remark-frontmatter";
import remarkMath from "remark-math";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import { defineConfig } from "vite";
import rehypeHeadingIds from "./app/lib/rehypeHeadingIds";

export default defineConfig({
  plugins: [
    // Notes are written in MDX; YAML frontmatter is exposed as `frontmatter`.
    mdx({
      remarkPlugins: [remarkFrontmatter, remarkMdxFrontmatter, remarkMath],
      rehypePlugins: [rehypeHeadingIds, rehypeKatex],
    }),
    reactRouter(),
  ],
});
