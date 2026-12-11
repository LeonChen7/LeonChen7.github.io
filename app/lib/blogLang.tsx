import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type BlogLang = "en" | "zh";

interface BlogLangContextValue {
  lang: BlogLang;
  setLang: (next: BlogLang) => void;
}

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
    }
  }, []);

  const setLang = useCallback((next: BlogLang) => {
    setLangState(next);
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
