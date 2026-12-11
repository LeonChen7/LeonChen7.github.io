import { countEvent } from "../lib/goatcounter";
import profile from "../content/profile.json";
import { withLinks } from "../lib/format";
import { Item } from "../motion/Reveal";

/** High-contrast callout for upcoming availability from profile.json (`opportunity`). */
export const isEmpty = () => !profile.opportunity;

export function Opportunity() {
  if (!profile.opportunity) return null;

  return (
    <Item>
      <div className="callout">
        <div className="callout__top">
          <span className="callout__dot" aria-hidden="true" />
          <span className="callout__tag">{profile.opportunity.tag}</span>
        </div>
        <p className="callout__text">{withLinks(profile.opportunity.text)}</p>
        {profile.email && (
          <a className="callout__cta" href={`mailto:${profile.email}`} onClick={() => countEvent("cta-get-in-touch")}>
            {profile.opportunity.cta} →
          </a>
        )}
      </div>
    </Item>
  );
}
