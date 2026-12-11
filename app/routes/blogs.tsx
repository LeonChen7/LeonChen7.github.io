import { useId, useState } from "react";
import { Link } from "react-router";
import { Entry } from "../components/Entry";
import { Page } from "../components/Page";
import { Section } from "../components/Section";
import { SignOff } from "../components/SignOff";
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
      <BlogList />
    </Page>
  );
}

/** The list is always in English; only a post can switch to 中文. */
function BlogList() {

  return (
    <>
      <Section id="blogs" title="Blogs" motion="fadeUp">
        {notes.length === 0 ? (
          <p className="muted">{settings.note}</p>
        ) : (
          <div className="stack-y blogs__list">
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
                {note.summary && <Tldr text={note.summary} />}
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
      <SignOff lang="en" />
    </>
  );
}

/** A post's summary, folded behind a "[+] tl;dr" toggle like the project previews. A leading "TL;DR:" in the text is dropped. */
function Tldr({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="tldr">
      <button type="button" className="fold__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">{open ? "[−]" : "[+]"}</span>
        tl;dr
      </button>
      <p id={id} hidden={!open}>
        {text.replace(/^TL;DR\s*[:：]\s*/i, "")}
      </p>
    </div>
  );
}
