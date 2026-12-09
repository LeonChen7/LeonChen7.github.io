import { Entry } from "../components/Entry";
import profile from "../content/profile.json";
import data from "../content/publications.json";
import { Item } from "../motion/Reveal";

/**
 * app/content/publications.json holds `items` (the papers) and `note`, a
 * line shown while there are no papers yet. With neither, the section hides.
 *
 * One entry in `items`, e.g.
 * { "title": "…", "authors": ["Yiyu Chen", "…"], "venue": "NeurIPS", "year": 2027,
 *   "links": { "pdf": "https://…", "code": "https://…" } }
 */
interface Publication {
  title: string;
  authors: string[];
  venue: string;
  year?: number;
  links?: Record<string, string>;
}

const publications = data.items as Publication[];

export const isEmpty = () => publications.length === 0 && !data.note;

export function Publications() {
  if (publications.length === 0) return <p className="muted">{data.note}</p>;
  return (
    <div className="stack-y">
      {publications.map((pub) => (
        <Item key={pub.title}>
          <Entry title={<strong>{pub.title}</strong>} meta={[pub.venue, pub.year].filter(Boolean).join(" ")}>
            {pub.authors.map((author, i) => (
              <span key={author}>
                {i > 0 && ", "}
                {author === profile.name ? <span className="ink">{author}</span> : author}
              </span>
            ))}
            {Object.entries(pub.links ?? {}).map(([label, href]) => (
              <span key={label}>
                {" · "}
                <a href={href}>{label}</a>
              </span>
            ))}
          </Entry>
        </Item>
      ))}
    </div>
  );
}
