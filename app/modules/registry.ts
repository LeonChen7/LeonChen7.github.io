import type { ComponentType } from "react";
import type { PresetName } from "../motion/presets";
import { siteConfig } from "../site.config";
import * as about from "./About";
import * as education from "./Education";
import * as experience from "./Experience";
import * as gallery from "./Gallery";
import * as links from "./Links";
import * as news from "./News";
import * as opportunity from "./Opportunity";
import * as publications from "./Publications";

// Modules that live only on this machine (gitignored, e.g. the visitor map).
// When the file is not there, as in a fresh clone or on CI, it is skipped.
const local = import.meta.glob<{ Visitors: ComponentType; isEmpty?: () => boolean }>(
  "./Visitors.tsx",
  { eager: true },
);
const visitors = local["./Visitors.tsx"];

/**
 * Every section the home page can show. To add one: write a component in this
 * folder, register it here, then list its id in site.config.ts. The title is
 * shown in lower case as "# title".
 */
export interface SiteModule {
  title: string;
  Component: ComponentType;
  /** When true the section is skipped (unless showEmptyModules is on). */
  isEmpty?: () => boolean;
}

export const registry: Record<string, SiteModule> = {
  about: { title: "About", Component: about.About, isEmpty: about.isEmpty },
  education: { title: "Education", Component: education.Education, isEmpty: education.isEmpty },
  experience: { title: "Experience", Component: experience.Experience, isEmpty: experience.isEmpty },
  news: { title: "News", Component: news.News, isEmpty: news.isEmpty },
  publications: {
    title: "Publications",
    Component: publications.Publications,
    isEmpty: publications.isEmpty,
  },
  gallery: { title: "Offhours", Component: gallery.Gallery, isEmpty: gallery.isEmpty },
  links: { title: "Links", Component: links.Links, isEmpty: links.isEmpty },
  opportunity: {
    title: "Status",
    Component: opportunity.Opportunity,
    isEmpty: opportunity.isEmpty,
  },
  ...(visitors && {
    visitors: { title: "Visitors", Component: visitors.Visitors, isEmpty: visitors.isEmpty },
  }),
};

export interface ActiveModule extends SiteModule {
  id: string;
  motion: PresetName;
}

/** The modules to render, in config order, with unknown/hidden ones dropped. */
export function activeModules(): ActiveModule[] {
  return siteConfig.modules.flatMap((entry) => {
    const mod = registry[entry.id];
    if (!mod || entry.enabled === false) return [];
    if (!siteConfig.showEmptyModules && mod.isEmpty?.()) return [];
    return [{ ...mod, id: entry.id, motion: entry.motion ?? "none" }];
  });
}
