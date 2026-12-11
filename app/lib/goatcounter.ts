/**
 * GoatCounter (https://www.goatcounter.com): page views and per-post read
 * counts without a backend of our own.
 *
 * Setup: create a site on goatcounter.com, put its code below, and in its
 * settings turn on "Allow adding visitor counts on your website" (needed for
 * the read counts under each post). Leave CODE empty to switch it all off.
 *
 * Your own views: open  https://leonchen7.github.io/#toggle-goatcounter  once
 * in each browser you use; open it again to undo. Localhost is never counted.
 */
export const GOATCOUNTER_CODE = "leonchen7";

const code = GOATCOUNTER_CODE.trim();
export const goatcounterEndpoint = code ? `https://${code}.goatcounter.com/count` : "";

declare global {
  interface Window {
    goatcounter?: { count?: (vars: { path?: string; title?: string; event?: boolean }) => void };
  }
}

/** One path per page: no trailing slash, no query or hash. */
export function normalizePath(pathname: string): string {
  const p = pathname.replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

function isLocal(): boolean {
  if (typeof window === "undefined") return true;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".local");
}

export const goatcounterActive = () => Boolean(code) && !isLocal();

/**
 * Record a page view. count.js loads asynchronously, so wait for it briefly.
 * count.js itself skips browsers that opted out via #toggle-goatcounter.
 */
export function countPageview(pathname: string) {
  if (!goatcounterActive()) return;
  const path = normalizePath(pathname);
  let tries = 0;
  const attempt = () => {
    const gc = window.goatcounter;
    if (gc?.count) {
      gc.count({ path });
    } else if (tries++ < 40) {
      window.setTimeout(attempt, 250);
    }
  };
  attempt();
}

/**
 * Record a click or other action as a GoatCounter event (shown under
 * "Events" in the dashboard), e.g. countEvent("link-github").
 */
export function countEvent(name: string) {
  if (!goatcounterActive()) return;
  window.goatcounter?.count?.({ path: name, title: name, event: true });
}

/** Total views of one path, formatted by GoatCounter (e.g. "1,234"). Null if unknown. */
export async function fetchCount(pathname: string): Promise<string | null> {
  if (!goatcounterActive()) return null;
  const path = normalizePath(pathname);
  try {
    const res = await fetch(`https://${code}.goatcounter.com/counter/${encodeURIComponent(path)}.json`);
    if (res.status === 404) return "0";
    if (!res.ok) return null;
    const data = (await res.json()) as { count?: string };
    return data.count ?? null;
  } catch {
    return null;
  }
}

/** True when this browser has opted out of being counted (set by #toggle-goatcounter). */
export function isOptedOut(): boolean {
  try {
    return window.localStorage.getItem("skipgc") === "t";
  } catch {
    return false;
  }
}
