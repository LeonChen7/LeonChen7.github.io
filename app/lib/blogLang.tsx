import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type BlogLang = "en" | "zh";

interface BlogLangContextValue {
  lang: BlogLang;
  setLang: (next: BlogLang) => void;
}

const STORAGE_KEY = "blog-lang";

const BlogLangContext = createContext<BlogLangContextValue>({
  lang: "en",
  setLang: () => {},
});

export function BlogLangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<BlogLang>("en");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("lang");
    if (fromQuery === "zh" || fromQuery === "en") {
      setLangState(fromQuery);
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "zh" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // Ignore storage access errors in private browsing modes.
    }
  }, []);

  const setLang = useCallback((next: BlogLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors.
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "zh") {
        url.searchParams.set("lang", "zh");
      } else {
        url.searchParams.delete("lang");
      }
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, []);

  return (
    <BlogLangContext.Provider value={{ lang, setLang }}>
      {children}
    </BlogLangContext.Provider>
  );
}

export function useBlogLang(): BlogLangContextValue {
  return useContext(BlogLangContext);
}
