/**
 * Night mode for blog posts only. The choice is kept in localStorage and
 * applied as `data-theme="dark"` on <html> while a post (/blogs/<slug>) is
 * open; the blog list and every other page stay light.
 */

export type Theme = "light" | "dark";

const KEY = "blog-theme";

export const isBlogPath = (pathname: string) => /^\/blogs\/[^/]+/.test(pathname);

/** Runs in <head> before first paint, so a dark post never flashes white. */
export const THEME_SCRIPT = `try{if(/^\\/blogs\\/[^/]+/.test(location.pathname)&&localStorage.getItem("${KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

export function readTheme(): Theme {
  try {
    return window.localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function saveTheme(theme: Theme) {
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    // Ignore storage access errors in private browsing modes.
  }
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
}
