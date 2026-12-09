import { Entry } from "../components/Entry";
import { Page } from "../components/Page";
import { Section } from "../components/Section";
import profile from "../content/profile.json";
import projects from "../content/projects.json";

export const meta = () => [{ title: `projects · ${profile.name}` }];

/** app/content/projects.json: { name, href, meta (e.g. the language), description }. */
export default function Projects() {
  return (
    <Page>
      <Section id="projects" title="Projects" motion="fadeUp">
        <div className="stack-y">
          {projects.map((p) => (
            <Entry key={p.name} title={<a href={p.href}>{p.name}</a>} meta={p.meta}>
              {p.description}
            </Entry>
          ))}
        </div>
      </Section>
    </Page>
  );
}
