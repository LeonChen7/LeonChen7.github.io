import profile from "../content/profile.json";
import { withLinks } from "../lib/format";
import { Item } from "../motion/Reveal";

/** Bio paragraphs from profile.json (`about`). */
export const isEmpty = () => profile.about.length === 0;

export function About() {
  return (
    <div className="stack-y">
      {profile.about.map((text) => (
        <Item key={text}>
          <p>{withLinks(text)}</p>
        </Item>
      ))}
    </div>
  );
}
