import { Link } from "react-router";
import { Entry } from "../components/Entry";
import { Page } from "../components/Page";
import { Section } from "../components/Section";
import settings from "../content/notes.json";
import profile from "../content/profile.json";
import { formatDate } from "../lib/format";
import { notes } from "../lib/notes";

export const meta = () => [{ title: `blogs · ${profile.name}` }];

/**
 * Every post in app/content/notes, newest first. With none yet, the line in
 * app/content/notes.json (`note`) is shown instead.
 */
export default function Blogs() {
  return (
    <Page>
      <Section id="blogs" title="Blogs" motion="fadeUp">
        {notes.length === 0 ? (
          <p className="muted">{settings.note}</p>
        ) : (
          <div className="stack-y">
            {notes.map((note) => (
              <Entry
                key={note.slug}
                title={<Link to={`/blogs/${note.slug}`}>{note.title}</Link>}
                meta={formatDate(note.date)}
              >
                {note.summary}
              </Entry>
            ))}
          </div>
        )}
      </Section>
    </Page>
  );
}
