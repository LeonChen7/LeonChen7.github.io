import type { BlogLang } from "../lib/blogLang";

const COPY: Record<BlogLang, { line: string; tag: string }> = {
  en: { line: "Turning papers I don't get into sliders I can drag.", tag: "corrections welcome" },
  zh: { line: "把读不懂的论文，变成能拖的滑块。", tag: "错误请指正" },
};

/** The sign-off under every post and the blog list: a motto, and a disclaimer tag on the right. */
export function SignOff({ lang }: { lang: BlogLang }) {
  const t = COPY[lang];
  return (
    <footer className="post__sign">
      <span>{t.line}</span>
      <span className="post__disclaimer">{t.tag}</span>
    </footer>
  );
}
