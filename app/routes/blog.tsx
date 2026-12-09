import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import profile from "../content/profile.json";
import { formatDate } from "../lib/format";
import { findNote } from "../lib/notes";
import NotFound from "./not-found";

export const meta = ({ params }: { params: { slug?: string } }) => {
  const note = findNote(params.slug);
  return [
    { title: note ? `${note.title} · ${profile.name}` : profile.name },
    ...(note?.summary ? [{ name: "description", content: note.summary }] : []),
  ];
};

export default function BlogPost() {
  const note = findNote(useParams().slug);
  if (!note) return <NotFound />;
  return (
    <Page>
      <article className="post">
        <Link to="/blogs" className="post__back">
          ← blogs
        </Link>
        <header>
          <h1>{note.title}</h1>
          <time dateTime={note.date} className="muted">
            {formatDate(note.date)}
          </time>
        </header>
        <div className="prose">
          <note.Body />
        </div>
      </article>
    </Page>
  );
}
