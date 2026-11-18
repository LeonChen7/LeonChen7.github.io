import type { CSSProperties, ReactNode } from "react";
import entities from "../content/entities.json";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-08-24" → "Aug 24, 2026" (no Date object, so no timezone drift). */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

/**
 * Places with their own colour (app/content/entities.json). In running text a
 * link to one (its address contains `match`) gets an underline in that colour;
 * in an experience entry the place's name (any of `names`) becomes a badge.
 * `logo` is a path under public/, or "" for none.
 */
const entityStyle = (color: string) => ({ "--entity": color }) as CSSProperties;

function Link({ href, label }: { href: string; label: string }) {
  const entity = entities.find((e) => href.includes(e.match));
  if (!entity) return <a href={href}>{label}</a>;
  return (
    <a href={href} className="entity-underline" style={entityStyle(entity.color)}>
      {label}
    </a>
  );
}

/**
 * A place's name as a badge: a pill in the place's colour, with its logo,
 * that glows on hover.
 */
function Badge({ entity, label }: { entity: (typeof entities)[number]; label: string }) {
  return (
    <em className="entity" style={entityStyle(entity.color)}>
      {entity.logo && <img src={entity.logo} alt="" className="entity__logo" />}
      {label}
    </em>
  );
}

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = entities.flatMap((e) => e.names.map((name) => ({ name, entity: e })));
// Longest first, so the full name wins over its abbreviation.
names.sort((x, y) => y.name.length - x.name.length);
const namePattern = new RegExp(`(${names.map((n) => escape(n.name)).join("|")})`, "g");

/** Plain text with every known place name turned into a badge. */
export function withBadges(text: string): ReactNode[] {
  if (names.length === 0) return [text];
  return text.split(namePattern).map((part, i) => {
    const hit = names.find((n) => n.name === part);
    return hit ? <Badge key={i} entity={hit.entity} label={part} /> : part;
  });
}

/**
 * Renders text containing Markdown-style [label](url) links and **bold**.
 * `renderBold` swaps in a custom element for the bold parts. It gets the
 * text, that part's position among the bold parts (0, 1, 2…), and any
 * punctuation that directly follows it, which it should keep attached.
 */
export function withLinks(
  text: string,
  renderBold?: (text: string, index: number, trailing: string) => ReactNode,
): ReactNode[] {
  let boldCount = 0;
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  if (renderBold) {
    // Hand the punctuation after each bold part to that part.
    for (let i = 0; i < parts.length - 1; i++) {
      if (!/^\*\*[^*]+\*\*$/.test(parts[i])) continue;
      const punct = /^[,.;:!?)]+/.exec(parts[i + 1])?.[0] ?? "";
      parts[i] += `\u0000${punct}`;
      parts[i + 1] = parts[i + 1].slice(punct.length);
    }
  }
  return parts.map((raw, i) => {
    const [part, trailing = ""] = raw.split("\u0000");
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      return <Link key={i} href={link[2]} label={link[1]} />;
    }
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    if (!bold) return part;
    if (renderBold) return <span key={i}>{renderBold(bold[1], boldCount++, trailing)}</span>;
    return <strong key={i}>{bold[1]}</strong>;
  });
}

/** The same text with the link and bold markup removed. */
export function plainText(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1");
}
