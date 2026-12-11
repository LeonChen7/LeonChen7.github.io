import { MotionConfig } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import katexStylesheet from "katex/dist/katex.min.css?url";
import stylesheet from "./styles/global.css?url";
import { THEME_SCRIPT } from "./lib/blogTheme";
import { countPageview, goatcounterEndpoint } from "./lib/goatcounter";

const FONTS =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&family=IBM+Plex+Mono:wght@400&display=swap";

export const links = () => [
  { rel: "icon", href: "/favicon.png", type: "image/png" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" as const },
  { rel: "stylesheet", href: FONTS },
  { rel: "stylesheet", href: katexStylesheet },
  { rel: "stylesheet", href: stylesheet },
];

// Animated blocks start hidden in the static HTML; without JavaScript they
// would stay hidden, so show them outright in that case.
const NO_JS = "[data-reveal]{opacity:1!important;transform:none!important;clip-path:none!important}";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <Meta />
        <Links />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: NO_JS }} />
        </noscript>
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
        {goatcounterEndpoint && (
          <script
            async
            src="https://gc.zgo.at/count.js"
            data-goatcounter={goatcounterEndpoint}
            data-goatcounter-settings='{"no_onload": true}'
          />
        )}
      </body>
    </html>
  );
}

export default function App() {
  // Page views: counted on every route change (including the first load),
  // since client-side navigation never reloads the page.
  const { pathname } = useLocation();
  useEffect(() => {
    countPageview(pathname);
  }, [pathname]);

  // reducedMotion="user": people who ask their system for less motion get
  // fades only, no movement.
  return (
    <MotionConfig reducedMotion="user">
      <Outlet />
    </MotionConfig>
  );
}
