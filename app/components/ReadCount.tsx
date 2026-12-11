import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { fetchCount, goatcounterActive, isOptedOut } from "../lib/goatcounter";

/**
 * "1,234 reads" under a post's title. Rendered only in the browser (the site
 * is prerendered, so the number is fetched after the page loads), and only
 * when GoatCounter is set up; otherwise it renders nothing.
 */
export function ReadCount({ lang }: { lang: "en" | "zh" }) {
  const { pathname } = useLocation();
  const [count, setCount] = useState<string | null>(null);
  const [optedOut, setOptedOut] = useState(false);

  useEffect(() => {
    // Under `npm run dev` GoatCounter is off (localhost is never counted), so
    // show a sample number to see where the count sits.
    if (import.meta.env.DEV) {
      setCount("128");
      return;
    }
    if (!goatcounterActive()) return;
    setOptedOut(isOptedOut());
    let alive = true;
    fetchCount(pathname).then((c) => {
      if (alive) setCount(c);
    });
    return () => {
      alive = false;
    };
  }, [pathname]);

  if (count === null) return null;
  const label = lang === "zh" ? `${count} 次阅读` : `${count} ${count === "1" ? "read" : "reads"}`;
  const sample = import.meta.env.DEV ? (lang === "zh" ? " · 本地示例" : " · dev sample") : "";
  const note = optedOut ? (lang === "zh" ? "（不计入你）" : " (not counting you)") : "";
  return (
    <span className="muted">
      {label}
      {note}
      {sample}
    </span>
  );
}
