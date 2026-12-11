import type { BlogLang } from "../lib/blogLang";

const LINE: Record<BlogLang, string> = {
  en: "Turning papers I don't get into sliders I can drag.",
  zh: "把读不懂的论文，变成能拖的滑块。",
};

/** The one-line sign-off under every post and the blog list. */
export function SignOff({ lang }: { lang: BlogLang }) {
  return <footer className="post__sign">{LINE[lang]}</footer>;
}
