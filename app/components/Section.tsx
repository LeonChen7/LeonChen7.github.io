import type { ReactNode } from "react";
import { Reveal } from "../motion/Reveal";
import type { PresetName } from "../motion/presets";
import { Doodle, type DoodleDef } from "./Doodle";

interface Props {
  id: string;
  index: number;
  title: string;
  doodle?: DoodleDef;
  motion?: PresetName;
  children: ReactNode;
}

/** The shell every module sits in: a small title and an animated body. */
export function Section({ id, title, doodle, motion, children }: Props) {
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <div className="section__label">
        <h2 id={`${id}-title`}>
          {title}
        </h2>
        {doodle && <Doodle def={doodle} scale={0.62} />}
      </div>
      <Reveal preset={motion} className="section__body">
        {children}
      </Reveal>
    </section>
  );
}
