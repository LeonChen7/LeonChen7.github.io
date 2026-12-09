import { Page } from "../components/Page";
import { Section } from "../components/Section";
import profile from "../content/profile.json";
import { plainText } from "../lib/format";
import { activeModules } from "../modules/registry";

export const meta = () => [
  { title: profile.name },
  { name: "description", content: plainText(profile.about[0] ?? "") },
];

export default function Home() {
  return (
    <Page>
      {activeModules().map(({ id, title, motion, Component }) => (
        <Section key={id} id={id} title={title} motion={motion}>
          <Component />
        </Section>
      ))}
    </Page>
  );
}
