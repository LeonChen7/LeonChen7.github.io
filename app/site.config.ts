import type { PresetName } from "./motion/presets";

/**
 * The one place that decides what the site shows.
 *
 * - `nav`: the links at the top right of every page.
 * - `modules`: the sections of the home page, in order. Remove a line (or set
 *   `enabled: false`) to hide one; reorder lines to reorder the page. Each
 *   section's title comes from app/modules/registry.ts.
 * - `motion`: a section's entrance animation, by preset name
 *   (see app/motion/presets.ts). "none" turns it off.
 */
export interface ModuleEntry {
  id: string;
  enabled?: boolean;
  motion?: PresetName;
}

export const siteConfig = {
  nav: [
    { label: "about", to: "/" },
    { label: "blogs", to: "/blogs" },
    { label: "projects", to: "/projects" },
  ],
  /** Sections with no content stay hidden. */
  showEmptyModules: false,
  /** ASCII sharks swimming behind the page; `opacity` sets how faint they are. */
  background: { sharks: false, opacity: 0.12 },
  modules: [
    { id: "about", motion: "fadeUp" },
    { id: "experience", motion: "fadeUp" },
    { id: "education", motion: "fadeUp" },
    // Kept for later; turn on when there is something to show.
    { id: "news", enabled: false, motion: "fadeUp" },
    { id: "publications", enabled: false, motion: "fadeUp" },
    { id: "gallery", enabled: false, motion: "fadeUp" },
    { id: "links", motion: "fadeUp" },
    { id: "opportunity", motion: "fadeUp" },
    { id: "visitors", enabled: false, motion: "fadeUp" },
  ] as ModuleEntry[],
};
