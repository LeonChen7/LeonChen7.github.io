import { useLayoutEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import profile from "../content/profile.json";
import { applyTheme, isBlogPath, readTheme, saveTheme, type Theme } from "../lib/blogTheme";
import { siteConfig } from "../site.config";

/** Name on the left, a few plain links on the right; on blog pages, a night-mode switch. */
export function Header() {
  const blog = isBlogPath(useLocation().pathname);
  const [theme, setTheme] = useState<Theme>("light");

  // Before paint, so leaving the blog never shows a dark frame of another page.
  useLayoutEffect(() => {
    const next = blog ? readTheme() : "light";
    setTheme(next);
    applyTheme(next);
  }, [blog]);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
    applyTheme(next);
  };

  return (
    <header className="header">
      <Link to="/" className="header__name">
        {profile.name}
      </Link>
      <nav aria-label="Primary" className="header__nav">
        {siteConfig.nav.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === "/"}>
            {item.label}
          </NavLink>
        ))}
        {blog && (
          <button
            type="button"
            className="header__theme"
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to night mode"}
            title={theme === "dark" ? "light" : "night"}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
        )}
      </nav>
    </header>
  );
}
