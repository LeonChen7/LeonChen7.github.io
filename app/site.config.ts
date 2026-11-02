import type { PresetName } from "./motion/presets";

/**
 * The one place that decides what the home page shows.
 *
 * - `modules`: which sections appear and in what order. Remove a line (or set
 *   `enabled: false`) to hide one; reorder lines to reorder the page. The
 *   nav and the title-bar colours follow automatically.
 * - `motion`: the entrance animation for that section, by preset name
 *   (see app/motion/presets.ts). "none" turns it off.
 */
export interface ModuleEntry {
  id: string;
  enabled?: boolean;
  motion?: PresetName;
}

export const siteConfig = {
  accent: "#0a0a0a",
  /** Sections with no content (e.g. no publications yet) stay hidden. */
  showEmptyModules: false,
  /** ASCII sharks swimming behind the page; `opacity` sets how faint they are. */
  background: { sharks: true, opacity: 0.14 },
  /** Doodles draw themselves stroke by stroke when scrolled into view. */
  drawDoodles: true,
  /** The German Shepherd doodle that runs around the portrait. */
  portraitPet: false,
  /** Opening animation: the dog drags the portrait in from off-screen. */
  portraitIntro: false,
  hero: { motion: "stagger" as PresetName },
  modules: [
    { id: "news", motion: "fadeUp" },
    { id: "experience", motion: "stagger" },
    { id: "publications", motion: "stagger" },
    { id: "notes", motion: "stagger" },
    { id: "gallery", motion: "stagger" },
    { id: "visitors", motion: "fadeUp" },
  ] as ModuleEntry[],
};
