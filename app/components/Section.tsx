import type { ReactNode } from "react";
import { Reveal } from "../motion/Reveal";
import type { PresetName } from "../motion/presets";

interface Props {
  id: string;
  title: string;
  motion?: PresetName;
  children: ReactNode;
}

/** A section: a small "# title" on the left, its content on the right. */
export function Section({ id, title, motion, children }: Props) {
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="section__label">
        {title}
      </h2>
      <Reveal preset={motion} className="section__body">
        {children}
      </Reveal>
    </section>
  );
}
