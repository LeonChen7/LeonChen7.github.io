import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Entry } from "../components/Entry";
import { Page } from "../components/Page";
import { ProjectPreview, type PreviewId } from "../components/ProjectPreview";
import { Section } from "../components/Section";
import profile from "../content/profile.json";
import projects from "../content/projects.json";
import tools from "../content/tools.json";
import { countEvent } from "../lib/goatcounter";

export const meta = () => [{ title: `projects · ${profile.name}` }];

/**
 * Two lists on one page: projects (app/content/projects.json:
 * { name, href, status?, meta, description, preview? }) and the tools beside
 * them (app/content/tools.json: { name, href, meta, description, install? }).
 */
export default function Projects() {
  const [openName, setOpenName] = useState<string | null>(null);

  return (
    <Page>
      <Section id="projects" title="Projects" motion="fadeUp">
        <div className="stack-y">
          {projects.map((p) => {
            const isOpen = openName === p.name;
            const previewId = "preview" in p ? (p.preview as PreviewId | undefined) : undefined;
            const status =
              "status" in p && typeof p.status === "string" ? p.status : undefined;

            return (
              <Entry
                key={p.name}
                title={
                  <span className="project__title">
                    <a href={p.href} onClick={() => countEvent(`project-${p.name}`)}>
                      {p.name}
                    </a>
                    {status && <span className="project__status">{status}</span>}
                  </span>
                }
                meta={p.meta}
              >
                <p>{p.description}</p>
                {previewId && (
                  <div className="project__preview">
                    <button
                      type="button"
                      className="fold__toggle"
                      aria-expanded={isOpen}
                      aria-controls={`preview-${p.name}`}
                      onClick={() => {
                        if (!isOpen) countEvent(`preview-${p.name}`);
                        setOpenName(isOpen ? null : p.name);
                      }}
                    >
                      <span aria-hidden="true">{isOpen ? "[−]" : "[+]"}</span>
                      {isOpen ? "hide preview" : "preview"}
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={`preview-${p.name}`}
                          className="fold__body"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <ProjectPreview
                            previewId={previewId}
                            title={p.name}
                            meta={p.meta}
                            status={status}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </Entry>
            );
          })}
        </div>
      </Section>
      {tools.length > 0 && (
        <Section id="tools" title="Tools" motion="fadeUp">
          <div className="stack-y">
            {tools.map((t) => (
              <Entry
                key={t.name}
                title={
                  <a href={t.href} onClick={() => countEvent(`tool-${t.name}`)}>
                    {t.name}
                  </a>
                }
                meta={t.meta}
              >
                <p>{t.description}</p>
                {t.install && (
                  <code className="tool__install" onCopy={() => countEvent(`copy-install-${t.name}`)}>
                    $ {t.install}
                  </code>
                )}
              </Entry>
            ))}
          </div>
        </Section>
      )}
    </Page>
  );
}
