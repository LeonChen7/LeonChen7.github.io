import profile from "../content/profile.json";
import { withLinks } from "../lib/format";
import { Item } from "../motion/Reveal";

/** A few short paragraphs from profile.json (`about`), then a quieter note. */
export const isEmpty = () => profile.about.length === 0;

export function About() {
  return (
    <div className="stack-y">
      {profile.about.map((text) => (
        <Item key={text}>
          <p>{withLinks(text)}</p>
        </Item>
      ))}
      {profile.aboutNote && (
        <Item>
          <p className="muted">{withLinks(profile.aboutNote)}</p>
        </Item>
      )}
    </div>
  );
}
