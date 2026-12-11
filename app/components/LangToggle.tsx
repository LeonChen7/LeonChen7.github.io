import type { BlogLang } from "../lib/blogLang";

/** The EN / 中文 switch shown on posts and on the blog list. */
export function LangToggle({ lang, onChange }: { lang: BlogLang; onChange: (next: BlogLang) => void }) {
  const button = (value: BlogLang, label: string) => (
    <button
      type="button"
      className={lang === value ? "post__lang-btn is-active" : "post__lang-btn"}
      aria-pressed={lang === value}
      onClick={() => onChange(value)}
    >
      {label}
    </button>
  );
  return (
    <div className="post__lang" role="group" aria-label="Language">
      {button("en", "EN")}
      <span className="muted">/</span>
      {button("zh", "中文")}
    </div>
  );
}
