import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import { SignOff } from "../components/SignOff";
import { Toc } from "../components/Toc";
import profile from "../content/profile.json";
import { BlogLangProvider, useBlogLang } from "../lib/blogLang";
import { formatDate } from "../lib/format";
import { findNote, type Note } from "../lib/notes";
import NotFound from "./not-found";

export const meta = ({ params }: { params: { slug?: string } }) => {
  const note = findNote(params.slug);
  return [
    { title: note ? `${note.title} · ${profile.name}` : profile.name },
    ...(note?.summary ? [{ name: "description", content: note.summary }] : []),
  ];
};

function BlogPostContent({ note }: { note: Note }) {
  const { lang, setLang } = useBlogLang();
  const activeLang = lang === "zh" && note.zh ? "zh" : "en";
  const title = activeLang === "zh" && note.zh ? note.zh.title : note.title;
  const Body = activeLang === "zh" && note.zh ? note.zh.Body : note.Body;

  return (
    <article id="post" className="post" lang={activeLang === "zh" ? "zh-Hans" : "en"}>
      <div className="post__top">
        <Link to="/blogs" className="post__back">
          ← blogs
        </Link>
        {note.zh && (
          <div className="post__lang" role="group" aria-label="Language">
            <button
              type="button"
              className={activeLang === "en" ? "post__lang-btn is-active" : "post__lang-btn"}
              aria-pressed={activeLang === "en"}
              onClick={() => setLang("en")}
            >
              EN
            </button>
            <span className="muted">/</span>
            <button
              type="button"
              className={activeLang === "zh" ? "post__lang-btn is-active" : "post__lang-btn"}
              aria-pressed={activeLang === "zh"}
              onClick={() => setLang("zh")}
            >
              中文
            </button>
          </div>
        )}
      </div>
      <header>
        <h1>{title}</h1>
        <div className="post__meta">
          <time dateTime={note.date} className="muted">
            {formatDate(note.date)}
          </time>
          {note.status && <span className="project__status">{note.status}</span>}
        </div>
      </header>
      <Toc key={activeLang} rootId="post" label={activeLang === "zh" ? "目录" : "Contents"} />
      <div className="prose">
        <Body />
      </div>
      <SignOff lang={activeLang} />
    </article>
  );
}

export default function BlogPost() {
  const note = findNote(useParams().slug);
  if (!note) return <NotFound />;
  return (
    <Page className="page--toc">
      <BlogLangProvider>
        <BlogPostContent note={note} />
      </BlogLangProvider>
    </Page>
  );
}
