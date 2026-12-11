import { useEffect, useRef, useState } from "react";

interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

/** Plain text of a heading, without KaTeX's hidden MathML copy. */
function headingText(h: HTMLElement): string {
  const clone = h.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(".katex-mathml").forEach((n) => n.remove());
  // Non-breaking hyphens, so names like "Harness-S" do not split across lines.
  return (clone.textContent ?? "").replace(/\s+/g, " ").trim().replace(/-/g, "‑");
}

/**
 * Table of contents for a blog post, built from the h2/h3 headings of the
 * rendered `.prose` inside `root`. It stays on screen wherever the reader is:
 * fixed in the left margin on wide screens, and a sticky bar naming the
 * current section on narrow ones. Remount it (via `key`) when the body changes.
 */
export function Toc({ rootId, label }: { rootId: string; label: string }) {
  const [items, setItems] = useState<TocItem[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const barRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const headings = Array.from(root.querySelectorAll<HTMLElement>(".prose h2[id], .prose h3[id]"));
    setItems(headings.map((h) => ({ id: h.id, text: headingText(h), level: h.tagName === "H3" ? 3 : 2 })));

    let frame = 0;
    const update = () => {
      frame = 0;
      let current: string | null = null;
      for (const h of headings) {
        if (h.getBoundingClientRect().top < 120) current = h.id;
        else break;
      }
      // At the very bottom, short last sections never reach the top: mark the last one.
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom && headings.length) current = headings[headings.length - 1].id;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [rootId]);

  if (items.length < 2) return null;

  const current = items.find((item) => item.id === active);
  const list = (onPick?: () => void) => (
    <ol className="toc__list">
      {items.map((item) => (
        <li key={item.id} className={item.level === 3 ? "toc__item toc__item--sub" : "toc__item"}>
          <a href={`#${encodeURIComponent(item.id)}`} className={item.id === active ? "is-active" : undefined} onClick={onPick}>
            {item.text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <details className="toc toc--bar" ref={barRef}>
        <summary>
          <span className="toc__label">{label}</span>
          {current && <span className="toc__current">{current.text}</span>}
        </summary>
        {list(() => {
          if (barRef.current) barRef.current.open = false;
        })}
      </details>
      <nav className="toc toc--side" aria-label={label}>
        <div className="toc__label">{label}</div>
        {list()}
      </nav>
    </>
  );
}
