import type { ReactNode } from "react";
import type { BlogLang } from "../lib/blogLang";

const LINE: Record<BlogLang, string> = {
  en: "Turning papers I don't get into sliders I can drag.",
  zh: "把读不懂的论文，变成能拖的滑块。",
};

/** The one-line sign-off under every post and the blog list, with an optional note on the right. */
export function SignOff({ lang, aside }: { lang: BlogLang; aside?: ReactNode }) {
  return (
    <footer className="post__sign">
      <span>{LINE[lang]}</span>
      {aside && <span className="post__sign-aside">{aside}</span>}
    </footer>
  );
}
