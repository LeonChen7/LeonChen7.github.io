import { Link } from "react-router";
import { Page } from "../components/Page";
import { Section } from "../components/Section";

export const meta = () => [{ title: "Page not found" }];

export default function NotFound() {
  return (
    <Page>
      <Section id="not-found" title="404">
        <p>
          There is nothing at this address. <Link to="/">Back to the home page</Link>.
        </p>
      </Section>
    </Page>
  );
}
