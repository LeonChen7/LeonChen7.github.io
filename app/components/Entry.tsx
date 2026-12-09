import type { ReactNode } from "react";

interface Props {
  title: ReactNode;
  /** Shown on the right of the title line, e.g. a year. */
  meta?: ReactNode;
  /** A quieter line under the title. */
  children?: ReactNode;
}

/** One line of a list: title on the left, meta on the right, detail below. */
export function Entry({ title, meta, children }: Props) {
  return (
    <div className="entry">
      <div className="entry__line">
        <span className="entry__title">{title}</span>
        {meta && <span className="entry__meta">{meta}</span>}
      </div>
      {children && <div className="entry__detail">{children}</div>}
    </div>
  );
}
