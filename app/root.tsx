import { MotionConfig } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { SharkBackground } from "./components/SharkBackground";
import { siteConfig } from "./site.config";
import stylesheet from "./styles/global.css?url";

const FONTS = "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Major+Mono+Display&display=swap";

export const links = () => [
  { rel: "icon", href: "/favicon.png", type: "image/png" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" as const },
  { rel: "stylesheet", href: FONTS },
  { rel: "stylesheet", href: stylesheet },
];

// Animated blocks start hidden in the static HTML; without JavaScript they
// would stay hidden, so show them outright in that case.
const NO_JS = "[data-reveal]{opacity:1!important;transform:none!important;clip-path:none!important}";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={{ "--accent": siteConfig.accent, "--ocean-opacity": siteConfig.background.opacity } as CSSProperties}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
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
      </body>
    </html>
  );
}

export default function App() {
  // reducedMotion="user": people who ask their system for less motion get
  // fades only, no movement.
  return (
    <MotionConfig reducedMotion="user">
      {siteConfig.background.sharks && <SharkBackground />}
      <Outlet />
    </MotionConfig>
  );
}
