import profile from "../content/profile.json";
import { countEvent } from "../lib/goatcounter";
import { Item } from "../motion/Reveal";

/** Email first, then the links in profile.json. */
export const isEmpty = () => !profile.email && profile.links.length === 0;

export function Links() {
  return (
    <Item className="links">
      {profile.email && <a href={`mailto:${profile.email}`} onClick={() => countEvent("link-email")}>
          email
        </a>}
      {profile.links.map((link) => (
        <a key={link.href} href={link.href} onClick={() => countEvent(`link-${link.label}`)}>
          {link.label}
        </a>
      ))}
    </Item>
  );
}
