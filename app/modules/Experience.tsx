import { Entry } from "../components/Entry";
import experience from "../content/experience.json";
import { Item } from "../motion/Reveal";

/**
 * app/content/experience.json, newest first. Each entry:
 * { org, at (where, optional), period, role, focus (optional) }
 */
export const isEmpty = () => experience.length === 0;

export function Experience() {
  return (
    <div className="stack-y">
      {experience.map((e) => (
        <Item key={e.org + e.period}>
          <Entry
            title={
              <>
                <strong>{e.org}</strong>
                {e.at && <span className="muted"> @ {e.at}</span>}
              </>
            }
            meta={e.period}
          >
            {[e.role, e.focus].filter(Boolean).join(" · ")}
          </Entry>
        </Item>
      ))}
    </div>
  );
}
