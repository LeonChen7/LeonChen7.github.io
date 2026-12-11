import { Link } from "react-router";
import { Entry } from "../components/Entry";
import { Page } from "../components/Page";
import { Section } from "../components/Section";
import { SignOff } from "../components/SignOff";
import settings from "../content/notes.json";
import profile from "../content/profile.json";
import { BlogLangProvider, useBlogLang } from "../lib/blogLang";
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
                title={
                  <span className="blog-title">
                    <Link to={`/blogs/${note.slug}`}>{note.title}</Link>
                    {note.status && <span className="project__status">{note.status}</span>}
                  </span>
                }
                meta={formatDate(note.date)}
              >
                {note.summary}
                {note.children.length > 0 && (
                  <div className="blog-sublist">
                    {note.children.map((child) => (
                      <div key={child.slug} className="blog-subentry">
                        <span className="muted" aria-hidden="true">
                          ↳
                        </span>
                        <Link to={`/blogs/${child.slug}`}>{child.title}</Link>
                      </div>
                    ))}
                  </div>
                )}
              </Entry>
            ))}
          </div>
        )}
      </Section>
      <BlogLangProvider>
        <BlogsSignOff />
      </BlogLangProvider>
    </Page>
  );
}

/** Follows the language the reader last picked on a post. */
function BlogsSignOff() {
  return <SignOff lang={useBlogLang().lang} />;
}
