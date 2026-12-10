import { Entry } from "../components/Entry";
import education from "../content/education.json";
import { Item } from "../motion/Reveal";

/**
 * app/content/education.json, newest first. Each entry:
 * { school, period, degree, honors (optional) }
 */
export const isEmpty = () => education.length === 0;

export function Education() {
  return (
    <div className="stack-y">
      {education.map((e) => (
        <Item key={e.school + e.period}>
          <Entry title={<strong>{e.school}</strong>} meta={e.period}>
            {[e.degree, e.honors].filter(Boolean).join(" · ")}
          </Entry>
        </Item>
      ))}
    </div>
  );
}
